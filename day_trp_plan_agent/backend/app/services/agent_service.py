import json
import logging
import sys
import uuid
from pathlib import Path
from typing import AsyncIterator

from langchain.agents import create_agent
from langchain.chat_models import init_chat_model
from langchain_mcp_adapters.client import MultiServerMCPClient
from langchain_core.messages import AIMessage, HumanMessage
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import AsyncSessionLocal
from app.services.conversation_service import add_message, get_messages

logger = logging.getLogger(__name__)

PROJECT_ROOT = Path(__file__).parent.parent.parent.parent
sys.path.insert(0, str(PROJECT_ROOT))
from prompt import TRAVEL_PLANNER_PROMPT  # noqa: E402

_mcp_client: MultiServerMCPClient | None = None
_tools: list = []
_model = None

# baidu_search_script = str(
#         PROJECT_ROOT / "mcp" / "baidu_search" / "baidu_news_mcp.py"
#     )
# print(f"Baidu search script path: {baidu_search_script}")


def _get_mcp_config() -> dict:
    baidu_search_script = str(
        PROJECT_ROOT / "mcp" / "baidu_search" / "baidu_news_mcp.py"
    )
    return {
        "12306": {
            "command": "npx.cmd" if sys.platform == "win32" else "npx",
            "args": ["-y", "12306-mcp"],
            "transport": "stdio",
        },
        "amap": {
            "transport": "http",
            "url": f"https://mcp.amap.com/mcp?key={settings.AMAP_API_KEY}",
        },
        "baiduSearch": {
            "command": sys.executable,
            "args": [baidu_search_script],
            "transport": "stdio",
        },
        "baidu-maps": {
            "command": "npx.cmd" if sys.platform == "win32" else "npx",
            "args": [
                "-y",
                "@baidumap/mcp-server-baidu-map"  # ✅ 更正为官方npm包名
            ],
            "env": {
                "BAIDU_MAP_API_KEY": settings.BAIDU_MAPS_API_KEY
            },
            "transport": "stdio"
        }
    }


async def init_agent() -> None:
    global _mcp_client, _tools, _model
    logger.info("Initializing model...")
    _model = init_chat_model(
        model="glm-4-7-251222",
        model_provider="openai",
        api_key=settings.DOUBAO_API_KEY,
        base_url=settings.DOUBAO_BASE_URL,
    )
    logger.info("Initializing MCP client...")
    _mcp_client = MultiServerMCPClient(_get_mcp_config())
    _tools = await _mcp_client.get_tools()
    logger.info(f"MCP tools loaded: {len(_tools)} tools available")


async def shutdown_agent() -> None:
    global _mcp_client, _tools, _model
    _mcp_client = None
    _tools = []
    _model = None
    logger.info("Agent shutdown complete")


async def stream_chat(
    db: AsyncSession,
    conversation_id: uuid.UUID,
    user_message: str,
) -> AsyncIterator[str]:
    if _model is None or not _tools:
        await init_agent()

    history_messages = await get_messages(db, conversation_id)

    lc_messages = []
    for msg in history_messages:
        if msg.role == "user":
            lc_messages.append(HumanMessage(content=msg.content))
        elif msg.role == "assistant":
            lc_messages.append(AIMessage(content=msg.content))

    lc_messages.append(HumanMessage(content=user_message))

    agent = create_agent(
        model=_model,
        tools=_tools,
        system_prompt=TRAVEL_PLANNER_PROMPT,
    )

    await add_message(db, conversation_id, "user", user_message)

    full_response = ""
    assistant_saved = False

    try:
        async for event in agent.astream_events(
            {"messages": lc_messages}, version="v2"
        ):
            event_type = event.get("event")

            if event_type == "on_chat_model_stream":
                chunk = event["data"]["chunk"]
                if hasattr(chunk, "content") and chunk.content:
                    content = chunk.content
                    if isinstance(content, list):
                        for item in content:
                            text = _extract_text(item)
                            if text:
                                full_response += text
                                yield _sse("token", {"content": text})
                    elif isinstance(content, str):
                        full_response += content
                        yield _sse("token", {"content": content})

            elif event_type == "on_tool_start":
                tool_name = event.get("name", "unknown")
                tool_input = event["data"].get("input")
                yield _sse(
                    "tool_start",
                    {"name": tool_name, "input": _safe_str(tool_input)},
                )

            elif event_type == "on_tool_end":
                tool_name = event.get("name", "unknown")
                tool_output = event["data"].get("output")
                output_str = _safe_str(tool_output)
                await add_message(
                    db,
                    conversation_id,
                    "tool",
                    content=output_str[:5000],
                    tool_name=tool_name,
                    tool_input=event["data"].get("input"),
                )
                yield _sse(
                    "tool_end",
                    {"name": tool_name, "output": output_str[:1000]},
                )

        if full_response:
            saved_msg = await add_message(
                db, conversation_id, "assistant", full_response
            )
            assistant_saved = True
            yield _sse("done", {"message_id": str(saved_msg.id)})
        else:
            yield _sse("done", {"message_id": ""})

    except Exception as e:
        logger.error(f"Agent streaming error: {e}", exc_info=True)
        yield _sse("error", {"message": f"处理请求时出错: {str(e)}"})

    finally:
        if not assistant_saved and full_response:
            logger.warning(
                f"Stream interrupted for conversation {conversation_id}, "
                f"saving partial response ({len(full_response)} chars)"
            )
            try:
                async with AsyncSessionLocal() as fresh_db:
                    await add_message(
                        fresh_db,
                        conversation_id,
                        "assistant",
                        full_response + "\n\n> ⚠️ 回复被中断，请重新发送消息",
                    )
            except Exception as save_err:
                logger.error(f"Failed to save partial response: {save_err}")


def _extract_text(item) -> str:
    if isinstance(item, str):
        return item
    if isinstance(item, dict):
        if "text" in item:
            return item["text"]
    return ""


def _safe_str(value) -> str:
    try:
        return json.dumps(value, ensure_ascii=False, default=str)
    except Exception:
        return str(value)


def _sse(event_type: str, data: dict) -> str:
    payload = {"type": event_type, **data}
    return f"data: {json.dumps(payload, ensure_ascii=False)}\n\n"

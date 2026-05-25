import asyncio
from langchain_mcp_adapters.client import MultiServerMCPClient
from langchain.agents import create_agent
from langchain.chat_models import init_chat_model
from pprint import pprint
import sys
import os
from dotenv import load_dotenv
load_dotenv(override=True)   

model = init_chat_model(
    model="deepseek-v3-2-251201",
    model_provider="openai",
    api_key=os.getenv("DOUBAO_API_KEY"),
    base_url=os.getenv("DOUBAO_BASE_URL")
)

async def main():
    # 1. 配置MCP客户端，连接到已启动的12306服务
    client = MultiServerMCPClient(
        {
            "12306": {
                "command": "npx",
                "args": ["-y", "12306-mcp"],
                "transport": "stdio",
            },
            "amap": {
                "transport": "http",
                "url": f"https://mcp.amap.com/mcp?key={os.getenv('AMAP_API_KEY')}"
            },
            "EnhancedBing": {
                "command": "npx",
                "args": ["bing-cn-mcp-enhanced"],
                "transport": "stdio"  # 核心！必须加
            }
        }
    )
    
    # 2. 加载12306提供的所有MCP工具
    tools = await client.get_tools()
    
    # 3. 创建一个Agent，并配置好大模型（这里以OpenAI为例）
    agent = create_agent(model=model, tools=tools)
    
    # 4. 使用自然语言向Agent提问
    # messages = [
    #     (
    #         "system", 
    #         "你是一个小红书运营助手。你现在已经连接了小红书的MCP工具集（包含 login, search_notes 等）。"
    #         "当用户要求搜索时，你【必须】调用搜索工具，绝对不能回答说你没有搜索功能或无法直接搜索。"
    #         "如果调用工具提示需要登录，请主动调用 login 工具。"
    #     ),
    #     ("human", "请帮我查询一下北京到上海的火车票，并且帮我在小红书上搜索一下相关的旅行攻略。")
    # ]
    response = await agent.ainvoke({"messages": "请帮我用bing MCP搜索今天的热点新闻"})
    pprint(response)

if __name__ == "__main__":
    asyncio.run(main())

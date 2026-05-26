from langchain.chat_models import init_chat_model
from langchain_mcp_adapters.client import MultiServerMCPClient
from langchain.agents import create_agent
from langchain.tools import tool
from prompt import TRAVEL_PLANNER_PROMPT
from pprint import pprint
import sys
import os
from dotenv import load_dotenv
load_dotenv()

model = init_chat_model(
    model="deepseek-v3-2-251201",
    model_provider="openai",
    api_key=os.getenv("DOUBAO_API_KEY"),
    base_url=os.getenv("DOUBAO_BASE_URL")
)

async def main():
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
            "baiduSearch": {
            "command": "python", 
            "args": [r"mcp\baidu_search\baidu_news_mcp.py"], 
            "transport": "stdio"
        }
        }
    )
    
    tools = await client.get_tools()
    # print("已加载的工具：", tools)
    
    agent = create_agent(
        model=model,
        tools=tools,
        system_prompt=TRAVEL_PLANNER_PROMPT
        )
    
    response = await agent.ainvoke({"messages": "帮我用高德地图MCP查询一下 沈阳到 北京的 距离，并且帮我用12306 MCP查询一下 沈阳到 北京的 火车票信息"})
    pprint(response)

if __name__ == "__main__":
    import asyncio
    asyncio.run(main())
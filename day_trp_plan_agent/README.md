# 旅行规划 Agent（小游）

基于 LangChain + MCP 的全栈多轮对话旅行规划助手，提供类 ChatGPT 的 Web 体验。

## 功能特性

- **智能旅行规划**：集成 12306 火车票查询、高德地图路线规划、百度新闻搜索三大 MCP 工具，由 LLM 自动编排调用
- **多轮对话**：每个对话独立线程，完整历史上下文带入 Agent
- **流式输出**：通过 SSE 实时推送模型生成的 token，支持工具调用过程可视化
- **用户系统**：支持注册/登录 + 游客模式，JWT 鉴权
- **对话管理**：创建、切换、删除对话线程，自动生成标题
- **Markdown 渲染**：回复支持 Markdown 格式 + 代码语法高亮
- **零幻觉约束**：Agent 被系统提示词严格约束，所有车次、时间、票价必须来自工具返回，不得编造

## 系统架构

```
┌─────────────────────────┐     SSE (EventSource)     ┌──────────────────────┐
│   React + TypeScript    │ ◄──────────────────────► │   FastAPI (async)    │
│   Vite + Tailwind CSS   │     REST (fetch)          │   Python 3.12        │
│   Port: 5173 (dev)      │                           │   Port: 8000          │
└─────────────────────────┘                           └──────┬───────────────┘
                                                            │
                                                    ┌───────┴───────────────┐
                                                    │  LangChain Agent      │
                                                    │  - deepseek-v3-2      │
                                                    │  - 豆包 API (OpenAI)   │
                                                    │  - create_agent        │
                                                    └───────┬───────────────┘
                                                            │
                                            ┌───────────────┼───────────────┐
                                            │               │               │
                                     12306 (npx)   高德 (HTTP)    百度 (Python)
                                            │               │               │
                                    ┌───────────────┐                       │
                                    │  PostgreSQL   │                       │
                                    │  users        │                       │
                                    │  conversations│                       │
                                    │  messages     │                       │
                                    └───────────────┘
```

## 技术栈

| 层 | 技术 | 说明 |
|----|------|------|
| LLM 框架 | LangChain 1.x | `init_chat_model` + `create_agent` |
| MCP 适配 | `langchain-mcp-adapters` | `MultiServerMCPClient` 管理多 MCP 服务器 |
| 模型 | deepseek-v3-2-251201 | 通过豆包（火山引擎）OpenAI 兼容接口 |
| 后端 | FastAPI + SQLAlchemy 2.0 async | 异步 Web 框架 + ORM |
| 数据库 | PostgreSQL + asyncpg | 持久化用户、对话、消息 |
| 鉴权 | JWT (python-jose) + bcrypt | 注册/登录/游客 |
| 前端 | React 18 + TypeScript | Vite 构建 |
| 样式 | Tailwind CSS 3 | 响应式布局 |
| Markdown | react-markdown + remark-gfm | GFM 渲染 |
| 代码高亮 | react-syntax-highlighter (Prism) | One Dark 主题 |
| MCP 工具 | 12306-mcp / 高德 MCP / 百度新闻 MCP | 火车票 + 地图 + 搜索 |

## 前置依赖

| 软件 | 版本要求 | 用途 |
|------|----------|------|
| Python | 3.12+ | 后端运行环境（已配置 conda 环境 `agent`） |
| Node.js | 18+ | 前端构建 + 12306 MCP 服务（npx） |
| PostgreSQL | 14+ | 数据持久化 |
| npm | 9+ | 前端包管理 |

## 快速启动

### 1. 克隆项目 & 进入目录

```bash
cd D:\LLM\Agent\旅行规划agent\day_trp_plan_agent
```

### 2. 配置环境变量

项目根目录已有 `.env` 文件，包含以下关键变量（请按需修改）：

```env
# 豆包 API（必填 — 模型调用）
DOUBAO_API_KEY=ark-xxxxxxxxx
DOUBAO_BASE_URL=https://ark.cn-beijing.volces.com/api/v3

# 高德地图 API（必填 — 地图/路线 MCP 工具）
AMAP_API_KEY=xxxxxxxxx

# PostgreSQL 连接（必填 — 格式: postgresql+asyncpg://用户:密码@主机:端口/数据库）
DATABASE_URL=postgresql+asyncpg://postgres:yourpassword@localhost:5432/travel_planner

# JWT 密钥（必填 — 生产环境请换成随机字符串）
JWT_SECRET=your-random-secret-here

# 调试模式（可选）
DEBUG=True
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

### 3. 创建 PostgreSQL 数据库

```bash
# 方式一：psql 命令行
psql -U postgres -c "CREATE DATABASE travel_planner;"

# 方式二：如果 PostgreSQL 在 Docker 中
docker exec -i <容器名> psql -U postgres -c "CREATE DATABASE travel_planner;"
```

### 4. 安装后端依赖

确保已激活 `agent` conda 环境：

```bash
conda activate agent

# 安装依赖
pip install -r backend/requirements.txt
```

### 5. 运行数据库迁移

```bash
cd backend
alembic upgrade head
```

迁移文件位于 `backend/alembic/versions/`，会创建 `users`、`conversations`、`messages` 三张表。

### 6. 启动后端

```bash
# 确保在 backend/ 目录下
uvicorn app.main:app --reload --port 8000
```

启动日志中应看到：
```
Initializing model...
Initializing MCP client...
MCP tools loaded: XX tools available
```

验证：访问 `http://localhost:8000/api/health` 返回 `{"status":"ok"}`

### 7. 安装前端依赖 & 启动

打开新终端：

```bash
cd frontend
npm install
npm run dev
```

### 8. 访问应用

打开浏览器访问 **http://localhost:5173**

你会看到登录页面，可以选择：
- **注册** — 输入用户名和密码创建账号
- **登录** — 已有账号直接登录
- **以游客身份进入** — 无需注册，自动创建临时账号

登录后进入聊天界面，左侧是对话列表，右侧是对话区域。输入旅行需求即可开始规划。

### 9. 验证端到端流程

1. 点击「新建对话」
2. 输入规划需求，例如：`帮我规划北京三日游，从上海出发`
3. 观察：
   - Agent 依次调用工具（百度搜索 → 12306 查票 → 高德路线）—— 每个调用都会在聊天区以**可折叠卡片**展示
   - 最终回复以流式输出，渲染为 Markdown 格式的旅行攻略
4. 刷新页面 — 对话历史完整保留
5. 创建新对话 — 上下文完全隔离

## 项目目录结构

```
day_trp_plan_agent/
├── .env                          # 环境变量（API 密钥、数据库、JWT）
├── prompt.py                     # 系统提示词（不可修改）
├── main.py                       # 原始单文件脚本（保留参考）
├── mcp/                          # MCP 服务器
│   ├── baidu_search/             #   百度新闻搜索 MCP
│   ├── Redbook-Search-Comment-MCP2.0/  # 小红书 MCP（暂未启用）
│   └── 12306-mcp/               #   12306 火车票 MCP（TypeScript）
├── backend/
│   ├── requirements.txt
│   ├── alembic.ini
│   ├── alembic/
│   │   ├── env.py                #   迁移环境配置（异步）
│   │   ├── script.py.mako
│   │   └── versions/             #   迁移版本文件
│   └── app/
│       ├── main.py               #   FastAPI 入口 + lifespan 事件
│       ├── config.py             #   Pydantic Settings（读取 .env）
│       ├── database.py           #   异步 SQLAlchemy 引擎 + Base
│       ├── models/               #   ORM 模型（User, Conversation, Message）
│       ├── schemas/              #   Pydantic 请求/响应模型
│       ├── api/                  #   路由（auth, conversations, chat）
│       ├── services/             #   业务逻辑（auth, conversation, agent）
│       └── middleware/           #   中间件（JWT 依赖）
└── frontend/
    ├── package.json
    ├── vite.config.ts            #   Vite 配置 + API 代理
    ├── tailwind.config.js
    ├── index.html
    └── src/
        ├── App.tsx               #   路由 + AuthProvider
        ├── types/index.ts        #   共享类型定义
        ├── services/api.ts       #   fetch + SSE 流式请求
        ├── context/AuthContext.tsx # 认证状态管理
        ├── hooks/                #   useAuth, useSSE
        ├── pages/                #   LoginPage, GuestPage, ChatPage
        └── components/           #   Layout, Sidebar, ChatArea, MessageBubble,
                                  #   MarkdownView, ToolCallCard, ChatInput 等
```

## API 端点

### 认证 `/api/auth`

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/auth/register` | 注册 `{username, password, email?}` → JWT |
| POST | `/api/auth/login` | 登录 `{username, password}` → JWT |
| POST | `/api/auth/guest` | 游客登录 → JWT + guest_token |
| GET | `/api/auth/me` | 获取当前用户信息（需 Bearer Token） |

### 对话 `/api/conversations`

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/conversations` | 列出用户所有对话 |
| POST | `/api/conversations` | 创建新对话 `{title?}` |
| GET | `/api/conversations/{id}` | 获取对话详情（含消息列表） |
| PATCH | `/api/conversations/{id}` | 更新对话标题 `{title}` |
| DELETE | `/api/conversations/{id}` | 删除对话及所有消息 |

### 聊天 `/api/conversations/{id}/chat`

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/conversations/{id}/chat` | 发送消息 `{content}` → SSE 流式响应 |

SSE 事件类型：

```json
{"type":"token","content":"你好"}
{"type":"tool_start","name":"search_news","input":"{...}"}
{"type":"tool_end","name":"search_news","output":"[结果...]"}
{"type":"error","message":"错误描述"}
{"type":"done","message_id":"uuid"}
```

## 数据库模型

### users
| 列 | 类型 | 说明 |
|----|------|------|
| id | UUID PK | |
| username | VARCHAR(50), UNIQUE | 游客为 NULL |
| email | VARCHAR(255) | 可选 |
| password_hash | VARCHAR(255) | 游客为 NULL, bcrypt |
| is_guest | BOOLEAN | 默认 false |
| guest_token | VARCHAR(64), UNIQUE | 游客唯一标识 |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | |

### conversations
| 列 | 类型 | 说明 |
|----|------|------|
| id | UUID PK | |
| user_id | UUID FK → users | CASCADE 删除 |
| title | VARCHAR(255) | 默认"新对话" |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | 每条新消息时更新 |

### messages
| 列 | 类型 | 说明 |
|----|------|------|
| id | UUID PK | |
| conversation_id | UUID FK → conversations | CASCADE 删除 |
| role | VARCHAR(20) | user / assistant / tool |
| content | TEXT | 消息文本或工具结果 |
| tool_name | VARCHAR(100) | 仅 role=tool 时有值 |
| tool_input | JSONB | 工具调用参数 |
| created_at | TIMESTAMPTZ | |

## MCP 工具说明

| 工具 | 传输方式 | 用途 |
|------|----------|------|
| **12306** | stdio (`npx -y 12306-mcp`) | 查询火车票余票、车次、站点 |
| **高德地图** | HTTP (`mcp.amap.com`) | 地理编码、POI 搜索、路径规划 |
| **百度搜索** | stdio (`python baidu_news_mcp.py`) | 景点攻略、美食推荐、天气查询 |

所有 MCP 工具通过 `MultiServerMCPClient` 统一管理，在 FastAPI 启动时初始化并缓存，请求间共享。

## 常见问题

**Q: 启动后端时提示 `could not translate host name "localhost" to address`**
A: 确保 PostgreSQL 服务已启动。Windows 可在服务管理器中找到 `postgresql-x64-xx` 服务。

**Q: 12306 MCP 无法启动**
A: 确保已安装 Node.js，且 `npx` 可用。首次运行会自动下载 `12306-mcp` 包。

**Q: 百度搜索 MCP 脚本找不到**
A: 后端使用相对路径 `mcp/baidu_search/baidu_news_mcp.py`，自动基于项目根目录解析，无需手动配置。

**Q: 如何切换模型或 API 提供商**
A: 修改 `.env` 中的 `DOUBAO_API_KEY`、`DOUBAO_BASE_URL`，并在 `agent_service.py` 中修改 `init_chat_model` 的 `model` 参数。只要是 OpenAI 兼容接口即可。

**Q: 游客数据清理**
A: 游客用户 `is_guest=True`，`created_at` 记录了创建时间。可通过 SQL 定期清理：
```sql
DELETE FROM users WHERE is_guest = true AND created_at < NOW() - INTERVAL '7 days';
```

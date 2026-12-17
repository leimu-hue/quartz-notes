---
创建日期: 2026-12-17
更新时间: 2026-12-17
title: 02 - MCP
标签:
  - MCP
---
# 02 - MCP

> MCP 是给到 Agent 使用的标准协议。它将其中封装的内容给到客户端，让客户端可以发现、使用内部的工具、资源数据。下面仅以工具作为例子进行讲解，绝大部分情况下，也只需要注册工具

## 为什么需要 MCP

从上面的 Function Calling 介绍中可以了解到，为了使大模型能够执行外部函数调用，我们需要为其提供相应的工具（即所谓的 tools）。这些工具是实现特定功能的关键，比如访问数据库、发送电子邮件等。

如果没有采用模块化或插件化的架构设计（如 MCP），那么每当需要添加新的工具时，开发者就必须手动将这些新工具的信息编码到现有的程序代码中。这不仅意味着每次新增功能都要经历写代码—测试—部署这样一个完整的开发周期，而且随着工具数量的增长，代码库会越来越庞大和复杂。

更进一步地说，当发现其他团队或个人开发了一些非常有用的软件，并希望将其集成进自己的项目以增强 LLM 的能力时，传统方法要求我们对现有系统做出相应调整，确保新加入的功能可以被正确地识别和使用。这样做不仅增加了项目的复杂度，还可能导致潜在的兼容性问题，尤其是在频繁更新的情况下。

> 如何解决？

基于这种场景，我们能不能基于类似插件的方式，只要插入一个符合标准的工具组件，系统就能**自动将其能力描述注入到 LLM 的上下文中**，使其可被调用，从而将 AI 应用和工具解耦。

这就像前后端对接需要约定一种接口文档，而 MCP 就类似这种协议，能够约定 **AI 应用**与**工具服务**之间的**通信协议**和**通信格式**，双方都去遵循这种格式。

## MCP 是什么

> MCP (Model Context Protocol) is an open-source standard for connecting AI applications to external systems. Using MCP, AI applications like Claude or ChatGPT can connect to data sources (e.g. local files, databases), tools (e.g. search engines, calculators) and workflows (e.g. specialized prompts)—enabling them to access key information and perform tasks. Think of MCP like a USB-C port for AI applications. Just as USB-C provides a standardized way to connect electronic devices, MCP provides a standardized way to connect AI applications to external systems.

MCP 主要的参与者有三个：

- **MCP Host**：协调和管理一个或多个 MCP 客户端的 AI 应用（比如 Claude Code、Kiro 这些）。
- **MCP 客户端**：一个组件，负责维护与 MCP 服务器的连接，并从该 MCP 服务器获取上下文提供给 MCP 主机使用。此由 AI 应用创建并维护，去连接 MCP 服务器
- **MCP 服务器**：为 MCP 客户端提供上下文的程序，本地进程或远程服务。

主要组成可以看下面的 MCP 架构图：

![MCP 架构：Host、Client、Server 与 Stdio / HTTP 两种连接方式](../images/mcp-architecture.png)

## MCP 的定位

MCP 不负责“要不要调用工具”的决策，它解决的是**接入方式**的问题：把工具如何被发现、如何描述、如何调用、结果如何返回固化成一套协议，使工具能以插件形式接入 AI 应用。

- **与 Function Calling 的分工**：Function Calling 决定“调不调、调哪个、传什么参数”；MCP 决定“AI 应用与工具服务之间按什么协议连接和通信”。
- **解耦**：工具由 MCP Server 侧独立实现和演进，AI 应用（Host）只要遵循协议即可接入；新增工具不必改动应用代码，也不必重走“写—测—部署”的完整周期。
- **复用**：同一个 MCP Server 可以被不同的 AI 应用复用，无需为每个应用单独适配。

一句话概括：MCP 的价值不在于让模型更聪明，而在于把“工具接入”这件事标准化、可插拔。

## MCP 的落地形态：以百度地图 MCP 为例

可以看一下 TRAE 中的 MCP 配置格式，以百度地图举例：

```json
{
  "mcpServers": {
    "百度地图": {
      "command": "npx",
      "args": [
        "-y",
        "@baidumap/mcp-server-baidu-map"
      ],
      "env": {
        "BAIDU_MAP_API_KEY": ""
      }
    }
  }
}
```

实际上，当我们下载百度地图的 MCP 时，就是在本地运行了一个服务，后续 TRAE 会通过一定的协议来查询 / 请求相关数据。整体流程如下：

![TRAE 通过 MCP 协议访问本地百度地图服务](../images/mcp-client-server-flow.svg)

我们来下载百度地图的 MCP 包，看看发生了什么：

```powershell
pnpm install @baidumap/mcp-server-baidu-map
```

可以看到如下目录结构：

![百度地图 MCP 包的目录结构](../images/mcp-server-package-structure.png)

最主要的就是三个方法：

- `const server = new Server({....})`：注册一个 MCP Server，用于和 AI Client 进行交互。
- `server.setRequestHandler(ListToolsRequestSchema, ...)`：返回可以使用的工具列表。
- `server.setRequestHandler(CallToolRequestSchema, ...)`：大模型决定要调用什么方法时，AI Client 就会调用此方法，由 MCP Server 调用到最终的实现方。

## MCP 传输协议

MCP 支持两种传输机制：

- **Stdio 传输**：使用标准输入 / 输出流实现同一机器上本地进程之间的直接进程通信，提供最佳性能且无网络开销。
- **Streamable HTTP 传输**：使用 HTTP POST 处理客户端到服务器的消息，并可选地支持服务器发送事件（SSE）以实现流式传输。该传输支持远程服务器通信，并支持标准的 HTTP 认证方法，包括承载令牌、API 密钥和自定义头部。MCP 建议使用 OAuth 来获取认证令牌。

实际上，如果我们实现了自己的 MCP Client 和 MCP Server，甚至可以采用 WebSocket 作为通信协议。

> 强烈建议通过官方文档来学习 MCP 相关概念，官网文档已经把概念和例子讲得很清晰了。

## 引用

- 【MCP 介绍】[Architecture overview - Model Context Protocol](https://modelcontextprotocol.io/docs/learn/architecture)
- 【MCP 广场】[ModelScope - MCP 广场](https://modelscope.cn/mcp)
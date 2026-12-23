---
title: "Vite"
created: 2026-12-23
updated: 2026-12-23
tags:
  - 构建工具
  - vite
  - 前端工程化
status: 已完成
---

> 介绍 Vite 是什么、能做什么，以及构建产物在 Nginx 或后端中的部署方式。

## 背景

在开发前端项目时通常会使用`TS`、`JSX`、`scss`等语法，但是浏览器并不认识这类语法，所以就需要框架将其转化为浏览器可以识别的`js`、`css`语法。

当然 vite 还有很多其他作用，比如：
- 解析并重写模块导入路径，让浏览器能够加载到正确的文件
- 作为开发服务器，可以让开发者方便的调试、预览代码效果

## Vite 是什么

Vite 是一个前端构建工具和开发服务器，主要包含两部分[^1]：

1. **开发服务器**：基于浏览器原生 ES 模块，按需转换源码，支持模块热替换（HMR）。启动时不需要打包整个应用，项目再大也能快速启动。
2. **生产构建命令**：提供一套预配置好的构建流程，使用 Rolldown 打包代码（Vite 8 起统一使用 Rolldown），输出可直接部署的静态资源。

可以把 Vite 理解为“开发服务器 + 打包工具”的组合。它不负责下载依赖，依赖安装仍由 [[pnpm]] 完成。

## Vite 能做什么

### 开发阶段

- **按需编译**：浏览器请求哪个模块就编译哪个模块，不需要在启动时处理整个项目。
- **模块热替换（HMR）**：修改代码后只更新变化的模块，页面状态尽量保留，不用整页刷新。
- **依赖预构建**：把 `node_modules` 中的依赖转换为浏览器可用的 ESM，并将零散文件合并，减少请求数量。通过转发请求到`node_modules/.vite`下构建好的第三方依赖脚本实现。
- **语法支持**：内置支持 TypeScript、JSX/TSX 转译，以及通过插件支持 Vue、React、Svelte、Solid 等框架。注意 Vite 只做转译，不做 TypeScript 类型检查。
- **样式与静态资源**：支持 CSS、CSS Modules，安装对应预处理器后可使用 Sass、Less、Stylus；图片、字体等资源可通过 `import` 引入并返回 URL。
- **接口代理**：在开发服务器中把 `/api` 请求转发到后端，避免本地跨域。
- **环境变量**：通过 `.env` 文件管理不同环境的配置。

### 构建阶段

- 以项目根目录的 `index.html` 为入口，也可以配置多页面或库模式。
	- 多页面模式需要结合其他库来进行路由跳转（推荐）。
- 自动完成代码压缩、tree-shaking、代码拆分、CSS 提取、静态资源哈希等优化。
- 输出到 `dist` 目录，产物是一组静态文件，可以直接交给 Nginx 或后端托管[^2]。
- 通过插件 API 扩展能力，生态中有大量框架插件和工具插件。

## 快速开始

### 环境要求

Vite 8 需要 Node.js `20.19+` 或 `22.12+`。Node 版本管理可参考 [[NVM - 版本管理]]，也可以在 `package.json` 中声明版本，由 pnpm 自动下载。

### 创建项目

```bash
pnpm create vite
```

按提示选择框架和语言模板后，选择界面如下：

```bash
> pnpm create vite
dependencies:
+ create-vite 9.4.2

create-vite v9.4.2


To create in one go, run: create-vite <DIRECTORY> --no-interactive --template <TEMPLATE>

|
o  Project name:   # 填写项目名称
|  my-app
|
o  Select a framework:  # 选择框架，这里选择 React
|  React
|
o  Select a variant:    # 选择语言
|  TypeScript + React Compiler
|
o  Which linter to use?  # 选择代码检查器
|  ESLint
|
o  Add Vite DevTools?    # 此工具可以可视化的检查 vite 开发服务器和内部构建的过程
|  Yes
```


进入项目目录安装依赖并启动：

```bash
cd my-app
pnpm install
pnpm dev
```

### 项目结构

```text
my-app/
├── index.html          # 应用入口，必须放在项目根目录
├── public/             # 原样复制到 dist 的静态资源
├── src/                # 源码
├── vite.config.ts      # Vite 配置文件
└── package.json
```

`index.html` 是 Vite 的入口文件，Vite 会解析其中的 `<script type="module" src="/src/main.tsx">` 并继续处理它引用的模块。

### 基本配置

下面以 React 项目为例：

```ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],

  // 部署在域名根路径用 '/'，部署在子路径时改成 '/app/' 之类
  base: '/',

  server: {
    port: 5173,
    proxy: {
      '/api': {  // 只有是此前缀的才会被转发到后端
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },

  build: {
    outDir: 'dist',  // 构建后输出目录
  },
})
```

### base

我们更改了`base`之后，`vite`会更改构建后的 index.html 中的资源引用路径。比如改为`base: '/app/'`，那么构建后的`index.html`就为：
```html
<!doctype html>

<html lang="zh-CN">
  // ...
    <link rel="icon" type="image/svg+xml" href="/app/favicon.svg" />
    <script type="module" crossorigin src="/app/assets/index-DlpdOfxv.js"></script>
    <link rel="stylesheet" crossorigin href="/app/assets/index-9VFQlCD8.css">
  // ...
</html>
```


## 常用命令

| 场景          | 命令                      | 说明                                |
| ----------- | ----------------------- | --------------------------------- |
| 启动开发服务器     | `pnpm dev`              | 对应 `vite`，默认 `http://localhost:5173` |
| 局域网访问       | `pnpm dev --host`       | 暴露给同一局域网的其他设备访问                   |
| 生产构建        | `pnpm build`            | 对应 `vite build`，产物输出到 `dist`        |
| 本地预览构建产物    | `pnpm preview`          | 启动静态服务器预览 `dist`，默认端口 `4173`       |
| 指定构建模式      | `pnpm build --mode staging` | 加载 `.env.staging`                 |

>`vite preview` 只是用来在本地验证构建结果，不能当作生产服务器使用。
> 并非一定是这些命令，具体有哪些命令需要查看`package.json`的`scripts`字段内容

## 环境变量

Vite 从项目根目录的 `.env` 文件中读取环境变量，常用文件有：

```text
.env                 # 所有模式都会加载
.env.local           # 所有模式都会加载，通常不提交到 Git
.env.production      # 仅 production 模式加载
.env.staging         # 仅 staging 模式加载
```

默认情况下，只有以 `VITE_` 开头的变量才会暴露给客户端代码（可通过 `envPrefix` 修改前缀），通过 `import.meta.env` 访问：

```ini
VITE_API_BASE_URL=/api
```

```ts
const apiBase = import.meta.env.VITE_API_BASE_URL
```

注意两点：

- 只有以 `VITE_` 开头的变量才会被注入到客户端，其他变量不会出现在浏览器中。
- 不要在前端环境变量里放密钥或敏感信息，这些内容最终会被打包进 JS 文件，任何人都能看到。

## 构建产物

执行 `pnpm build` 后，默认输出到 `dist` 目录：

```text
dist/
├── index.html                  # 注入构建后的资源引用
├── icon.svg                    # 打包后 public 目录资源原样复制到此
├── a.js                        # 打包后 public 目录资源原样复制到此
└── assets/
    ├── index-a1b2c3d4.js       # 带内容的哈希，便于长期缓存
    └── index-e5f6g7h8.css
public/
├── icon.svg
└── a.js
```

- 文件名中的哈希用于缓存控制：内容不变时文件名不变，可以直接设置长期缓存。
- `public/` 目录下的文件会原样复制到 `dist` 根目录，不会经过打包处理，引用时使用绝对路径（如 `/favicon.ico`）。
- `base` 决定静态资源 URL 的前缀。部署到 `https://example.com/app/` 这类子路径时，需要将 `base` 设置为 `/app/`。

## 部署

部署前先在本地或 CI 中执行 `pnpm build` 生成 `dist`，然后选择下面两种方式之一。生产环境不需要运行 Vite，只需要托管构建后的静态文件并让接口请求能到达后端。

部署前先确认几件事：

1. `base` 是否与实际访问路径一致，根路径部署用 `/`，子路径部署用 `/app/` 这类值。
2. 前端路由如果是 history 模式，是否配置了回退到 `index.html`。
3. 接口请求地址是否与部署环境一致，同源部署推荐直接使用相对路径 `/api/...`。
4. 是否需要修改 `VITE_*` 环境变量，修改后必须重新构建。

### 方式一：Nginx 托管（推荐）

前后端分离项目最常见的做法：Nginx 负责托管静态文件，并把 `/api` 请求反向代理到后端服务[^3]。

把 `dist` 上传到服务器，例如 `/var/www/app/dist`，然后配置 Nginx：

```nginx
server {
    listen 80;
    server_name example.com;

	# 表示部署的路径
    root /var/www/app/dist;  
    index index.html;

    # 前端路由回退，防止刷新子路由 404
    location / {
        try_files $uri $uri/ /index.html;
    }

    # 带哈希的静态资源可以长期强缓存
    location /assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable";
        try_files $uri =404;
    }

    # 入口文件不要缓存，保证发布后能拿到新的资源引用
    location = /index.html {
        add_header Cache-Control "no-cache";
    }

    # 接口反向代理到后端
    location /api/ {
        proxy_pass http://127.0.0.1:8080;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

如果前端和后端部署在不同域名下，也可以让 Nginx 只托管静态文件，由前端通过环境变量配置完整接口地址，此时后端需要配置 CORS。

### 方式二：后端托管（Spring Boot）

如果希望只部署一个应用，可以把 Vite 构建出的 `dist` 交给 Spring Boot 直接托管，由 Spring Boot 同时提供接口和前端页面。

#### 1. 放置构建产物

有两种放置方式：

- 打包进 jar：把 `dist` 中的文件复制到 `src/main/resources/static/`。
- 使用外部目录：把 `dist` 放到服务器目录，例如 `/var/www/app/dist/`，再通过配置指定资源目录，修改前端产物时不需要重新打包后端。

在 `application.yml` 中配置资源目录：

```yaml
app:
  web:
    # 打包进 jar 用 classpath:/static/
    # 使用外部目录用 file:/var/www/app/dist/（末尾的 / 不能省略）
    static-dir: classpath:/static/
```

#### 2. 配置静态资源和 SPA 回退

直接使用默认静态资源配置时，访问前端子路由（如 `/user/list`）会返回 404。需要自定义资源解析器：文件存在就返回文件，否则把页面路由回退到 `index.html`。

```java
@Configuration
public class WebConfig implements WebMvcConfigurer {

    @Value("${app.web.static-dir:classpath:/static/}")
    private String staticDir;

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/**")
                .addResourceLocations(staticDir)
                .resourceChain(true)
                .addResolver(new PathResourceResolver() {
                    @Override
                    protected Resource getResource(String resourcePath, Resource location) throws IOException {
                        Resource requested = location.createRelative(resourcePath);
                        if (!resourcePath.isEmpty() && requested.exists() && requested.isReadable()) {
                            return requested;
                        }

                        // 接口、静态资源目录和带后缀的文件不做页面回退
                        if (resourcePath.startsWith("api/")
                                || resourcePath.startsWith("assets/")
                                || resourcePath.contains(".")) {
                            return null;
                        }

                        // 页面路由回退到 index.html，交给前端路由处理
                        return location.createRelative("index.html");
                    }
                });
    }
}
```

> 此时前端接口请求使用相对路径即可，比如`/api/...`。并且前后端同源，就不需要配置 CORS

前端本地开发时仍使用 `pnpm dev`，通过 `server.proxy` 把 `/api` 转发到 Spring Boot；生产环境则由 Spring Boot 直接托管构建产物。


[^1]: [开始 | Vite 官方中文文档](https://cn.vite.dev/guide/)
[^2]: [构建生产版本 | Vite 官方中文文档](https://cn.vite.dev/guide/build)
[^3]: [部署静态站点 | Vite 官方中文文档](https://cn.vite.dev/guide/static-deploy)

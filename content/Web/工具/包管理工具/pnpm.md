---
title: "pnpm"
created: 2026-12-07
updated: 2026-12-22
tags:
  - 构建工具
  - pnpm
  - 包管理器
status: 已完成
---

> 介绍 pnpm 的基本用法、核心机制、常用配置，以及 Monorepo 场景下的实践。

## 背景

如果没有包管理工具，我们就需要手动下载依赖并放在项目的`node_modules`目录，才可以在项目中使用第三方依赖。并且想要给协作者使用，就必须将其提交到 Git 仓库。这样会造成两个问题：

1. “查询 - 下载 - 放入”这个过程十分繁琐，并且需要执行很多步。
2. 提交`node_modules`目录会让仓库变得很大，从而拖慢克隆和拉取速度。

此时就需要有包管理工具帮助我们自动添加、下载依赖，并锁定版本让其他协作者也可以正常使用。
它类似于`Java`中的`maven`，自动下载依赖并解析到项目能发现的位置。

## pnpm 是什么

pnpm 是 Node.js 的包管理器，读取 `package.json`并下载依赖。主打两点：**节省磁盘空间**和**依赖管理更严格**。

## 安装

### 直接安装

```bash
npm install -g pnpm

# 验证版本
pnpm --version
```

### 版本切换

pnpm 自带版本管理，不需要额外的版本管理工具。在 `package.json` 中声明 `packageManager` 字段后，运行 pnpm 命令时如果当前版本与声明不一致，pnpm 会自动下载并使用声明的精确版本：

```json
{
  "packageManager": "pnpm@12.26.0"
}
```

如果希望使用版本范围，可以改用 `devEngines.packageManager`，解析出的版本会记录在 `pnpm-lock.yaml` 的 `packageManagerDependencies` 中：

```json
{
  "devEngines": {
    "packageManager": {
      "name": "pnpm",
      "version": ">=12.0.0 <13.0.0",
      "onFail": "download"
    }
  }
}
```

版本不匹配时的行为由 `pmOnFail` 控制，默认是 `download`（自动下载并运行声明的版本），还支持：

- `error`：版本不匹配直接失败
- `warn`：打印警告后继续运行
- `ignore`：跳过版本检查

可在 `pnpm-workspace.yaml` 中配置：

```yaml
pmOnFail: warn
```

## 常用命令

pnpm 的命令与 npm 基本对应，习惯 npm 的话上手成本很低。

| 场景        | 命令                  | 说明                    |
| --------- | ------------------- | --------------------- |
| 安装全部依赖    | `pnpm install`      | 简写 `pnpm i`           |
| 新增生产依赖    | `pnpm add <pkg>`    | 默认安装到 `dependencies`  |
| 新增开发依赖    | `pnpm add -D <pkg>` | 安装到 `devDependencies` |
| 新增全局依赖    | `pnpm add -g <pkg>` | 全局安装                  |
| 移除依赖      | `pnpm remove <pkg>` | 简写 `pnpm rm`          |
| 更新依赖      | `pnpm update <pkg>` | 简写 `pnpm up`          |
| 运行 script | `pnpm run <script>` | 简写 `pnpm <script>`    |

## 核心机制

### 全局存储与硬链接

pnpm 在磁盘上维护一个全局存储区，所有版本的包文件只存一份。项目安装依赖时，不会把包文件复制到 `node_modules`，而是通过硬链接指向存储区里的文件。

这样做的效果是：多个项目使用同一个包时，磁盘上只有一份文件；下次安装命中存储区，速度也快很多。

```bash
# 查看全局存储位置
pnpm store path
```

> 硬链接要求项目与全局存储位于同一个文件系统。跨盘符或跨分区时，pnpm 会退回复制文件，这时不再节省磁盘空间。

### node_modules 结构

pnpm 的 `node_modules` 和 npm 不一样：

```text
node_modules/
├── .pnpm/          # 所有包的真实文件，按 包名@版本 存放
├── lodash -> .pnpm/lodash@4.17.21/node_modules/lodash
└── react -> .pnpm/react@19.0.0/node_modules/react
```

- 根目录下只放 `package.json` 里直接声明的依赖，并且都是指向 `.pnpm` 的符号链接。
- 每个包自己的依赖放在 `.pnpm/<pkg>@<version>/node_modules` 下，互不打扰。
- 代码只能引用声明过的包，引用未声明的「幽灵依赖」会直接报错，问题在开发早期就能暴露。

### 锁文件

`pnpm-lock.yaml` 记录依赖树的精确版本和下载来源，需要提交到 Git。

- 本地安装依赖后自动更新。
- CI 环境中使用 `pnpm install --frozen-lockfile`，锁文件和 `package.json` 不一致时直接失败，保证部署环境可复现。

## 镜像配置

临时指定镜像源：

```bash
pnpm install --registry=https://registry.npmmirror.com
```

长期生效有两种方式：

```bash
pnpm config set registry https://registry.npmmirror.com
```

或者在项目根目录新建 `.npmrc`（它会覆盖用户级配置）：

```ini
registry=https://registry.npmmirror.com
```

## Workspace 与 Monorepo

pnpm 内置 workspace 能力，可以在一个仓库中管理多个子包。

### 基础配置

项目根目录新建 `pnpm-workspace.yaml`：

```yaml
packages:
  - packages/*
  - apps/*
```

子包之间通过 `workspace:` 协议引用，pnpm 会直接把本地子包链接过去，不需要发布到 registry：

```json
{
  "dependencies": {
    "@myorg/utils": "workspace:*"
  }
}
```

### 常用命令

| 命令                                | 说明                  |
| --------------------------------- | ------------------- |
| `pnpm install`                    | 安装整个 workspace 的依赖  |
| `pnpm -r <script>`                | 在所有子包中递归执行该 script  |
| `pnpm add <pkg> -w`               | 给 workspace 根目录添加依赖 |
| `pnpm -r publish`                 | 发布所有子包              |

### Catalogs（版本目录）

多个子包依赖同一个库时，用 Catalogs 在 `pnpm-workspace.yaml` 中集中管理版本，避免版本漂移：

```yaml
catalogs:
  react:
    react: ^19.0.0
    react-dom: ^19.0.0
```

子包中通过 `catalog:` 引用：

```json
{
  "dependencies": {
    "react": "catalog:react",
    "react-dom": "catalog:react"
  }
}
```

修改 `pnpm-workspace.yaml` 中的版本后，所有引用该 catalog 的子包都会同步更新。

## 常用配置

pnpm 10 起推荐把配置集中写在 `pnpm-workspace.yaml` 中，项目里没有 workspace 时也可以单独使用这个文件。其他配置可查看官方网站[^2]

### 依赖版本覆盖

需要强制所有依赖使用某个版本时，使用 `overrides`：

```yaml
overrides:
  lodash: ^4.17.21
```

适合修复传递依赖中的漏洞或版本冲突。

### 检测依赖版本

需要强制检测下载依赖版本是否符合要求时，使用如下配置：
```yaml
nodeVersion: 20.0.0  # 此处必须写到精确版本
engineStrict: true  # 表示是否严格检测, true 只要失败就报错
```

它会检测`package.json`的`engines.node`配置来判断是否满足条件。如果第三方依赖为：

```
{
  "engines": {
    "node": "<=18.0.0"
  }
}
```

那么`pnpm`下载依赖就会直接报错，拒绝安装。

## Node 版本管理

在`pnpm` 中已内置了`Node`版本管理，可根据配置动态下载或切换版本。配置如下[^1]：
```json
{  
	"devEngines": {  
		"runtime": {  
			"name": "node",  
			"version": "^24.4.0",  
			// 如果不存在就进行下载
			"onFail": "download"  // 支持 download, error, warn, ignore 参数
		}  
	}  
}
```
使用 pnpm 作为包管理工具的话就可以不需要额外采用[[NVM - 版本管理|nvm]]管理`Node`版本了。
> 目前我查询到的资料，`npm` 并不支持`download`参数，而`yarn`则是完全不支持此参数。所以如果使用`npm`或`yarn`的话还是需要采用[[NVM - 版本管理|nvm]]进行版本管理的。

[^1]: [package.json | pnpm中文文档 | pnpm中文网](https://www.pnpm.cn/package_json#devenginesruntime)
[^2]: [设置（pnpm-workspace.yaml） | pnpm中文文档 | pnpm中文网](https://www.pnpm.cn/settings)
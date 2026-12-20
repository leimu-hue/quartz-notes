---
创建日期: 2026-12-15
更新时间: 2026-12-15
title: Whistle
标签:
  - 代理
  - 前后端联调
---
![[ZeroOmega.png]]
# Whistle

> 核心功能就是进行请求代理。我主要用它来进行前后端联调。
> 安装：[Whistle](https://wproxy.org/docs/)

## 背景

前后端开发时常见：
1. 前端写好了，后端未开发完毕；
2. 需求只涉及前端或只涉及后端；
3. 需要切换测试/线上环境，或解决本地跨域。

使用 Whistle 可以：

- 通过本地文件或 `mock://` 规则轻松 Mock 数据，先进行简单前端测试；
- 将接口请求代理到测试/线上后端，无需等待后端本地启动；
- 将线上页面请求代理到本地开发服务，方便调试；
- 抓包分析请求响应，辅助定位线上问题。


## 安装与启动

> 实际上大部分情况我们只需要安装然后启动就可以了，其他的都可以在图形界面配置。所以有需要使用到其他命令行可以查看官网。

### 安装

```bash
npm i -g whistle
```
> 如果是带图形界面系统可以直接安装官方客户端

## 启动

```bash
--->w2 start
[i] Whistle@2.10.16 started
[i] 1. Use your device to visit these URLs and note which one works:
       http://127.0.0.1:8899/
       http://192.168.43.8:8899/
       http://172.29.112.1:8899/
       Note: If none are accessible, check your firewall settings
             For help, see https://github.com/avwo/whistle
[i] 2. Set your device's HTTP PROXY to the working IP & PORT(8899)
[i] 3. Open Chrome and visit http://local.whistlejs.com/ to begin
```

这样就是正常启动了，我们在使用的时候可以使用一些代理转发工具，将请求给转发到`8899`端口。

## 规则与值

> 我们输入 http://127.0.0.1:8899/ 就可以进入 Whistle 界面了。

![[Whistle界面.png]]

我们在日常使用中，只需要关注`Rules`标签页和`Values`标签页就可以了。

### Rules

```md
# 接口代理到本地，只匹配 HTTPS
https://api.example.com http://127.0.0.1:3000

# 只代理某一类接口，只匹配 HTTPS
# 这时候 auth/login、auth/register 都会被代理到本地接口
https://api.example.com/auth/ http://127.0.0.1:3000/auth/

# Mock 数据，会匹配 HTTP、HTTPS
api.example.com/user file://{user.json}
```

`Rules`的规则配置有很多。但我们经常使用的就是上面几种，无需记忆太多，无法满足自己需求时再去官网查看即可（或者直接询问 AI）。

### Values

用于存储键值对的模块，我们可以将 Mock 数据或者重复的内容放入，然后在规则中采用`{}`引用
![[Whistle-Values.png]]

然后我们就可以在规则中写：
```md
# Mock 数据，会匹配 HTTP、HTTPS
api.example.com/user file://{a.json}
```


## HTTPS

仅完成上述配置还不够。初次使用 Whistle 时，需要让浏览器（或操作系统）信任其根证书，Whistle 才能正常解密并抓取 HTTPS 请求（除非你只需要做域名转发）
![[Whistle HTTPS.png]]

点击弹窗顶部的 **Download RootCA** 下载证书文件，并在浏览器或系统中安装、信任该根证书即可。若需在移动端抓包，可先配置好代理，再扫描图中的二维码访问 `http://rootca.pro` 安装证书。


## ZeroOmega

> 除上述配置，还有 ZeroOmega 比较重要的代理转发软件（当然也可以采用其他的进行转发）

在浏览器的插件扩展市场搜索到下面软件来安装
![[ZeroOmega.png]]

### 使用

首先在 ZeroOmega 中配置一个指向 Whistle 的代理服务器（Whistle 默认监听 `127.0.0.1:8899`）。
![[ZeroOmega-proxy.png]]

接着切换到 `auto switch` 情景模式，配置按顺序匹配的分流规则：（我们可以新建多个情景模式）
![[ZeroOmega 情景模式.png]]
- internal.example.com：不进行拦截，直接连接
- \*.example.com：拦截，并将流量路由到 Whistle 中。



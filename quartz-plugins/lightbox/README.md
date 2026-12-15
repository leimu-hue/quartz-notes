# Lightbox (local plugin)

点按文章内图片即可放大查看的插件，基于 [Viewer.js](https://fengyuanchen.github.io/viewerjs/)。

## 为什么是本地插件

上游 `@quartz-plugins/quartz-lightbox` 声明的插件类型是 `transformer`，但实例没有实现任何 transformer 方法，Quartz 5.5.0 加载时会直接跳过并报错：

```
✗ quartz-lightbox@0.1.0 was skipped: it declares category "transformer" but its instance lacks the required methods
```

另外它从 jsDelivr CDN 动态加载 Viewer.js。这里改成自托管，构建产物不依赖外部 CDN。

## 结构

- `dist/index.js` — 插件实现，输出 CSS 和一段在 `nav` / `render` 时初始化 Viewer 的脚本
- `dist/index.d.ts` — 类型声明
- `quartz/static/viewerjs/viewer.min.{js,css}` — 自托管的 Viewer.js 1.11.7

脚本从自身的 `<script src=".../static/resource-*.js">` 推导 `/static/` 路径，因此自定义 `baseUrl` 和子目录页面都能正确定位 Viewer.js。

## 配置

在 `quartz.config.yaml` 中：

```yaml
plugins:
  - source: ./quartz-plugins/lightbox
    enabled: true
    options:
      selector: article img
```

`selector` 决定哪些图片启用灯箱。`quartz.lock.json` 里该条目是 `"commit": "local"`，`resolved` 使用相对路径，便于在 CI 中重新链接。

单张图片不想启用灯箱时，给它加 `data-no-viewer` 属性即可。没有图片的页面不会加载 Viewer.js。

## 升级 Viewer.js

```powershell
Invoke-WebRequest https://cdn.jsdelivr.net/npm/viewerjs@1.11.7/dist/viewer.min.js -OutFile quartz/static/viewerjs/viewer.min.js
Invoke-WebRequest https://cdn.jsdelivr.net/npm/viewerjs@1.11.7/dist/viewer.min.css -OutFile quartz/static/viewerjs/viewer.min.css
```

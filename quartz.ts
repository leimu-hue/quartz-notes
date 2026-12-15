import * as ExternalPlugin from "./.quartz/plugins"
import { loadQuartzConfig, loadQuartzLayout } from "./quartz/plugins/loader/config-loader"

// 文件夹页与左侧探索栏保持一致的排序：文件夹在前，标题按自然数字顺序升序
ExternalPlugin.FolderPage({
  sort: (a, b) => {
    const aIsFolder = typeof a.slug === "string" && a.slug.endsWith("/index")
    const bIsFolder = typeof b.slug === "string" && b.slug.endsWith("/index")
    if (aIsFolder !== bIsFolder) return aIsFolder ? -1 : 1

    const aTitle = a.frontmatter?.title ?? ""
    const bTitle = b.frontmatter?.title ?? ""
    const byTitle = aTitle.localeCompare(bTitle, "zh-CN", {
      numeric: true,
      sensitivity: "base",
    })
    if (byTitle !== 0) return byTitle
    return (a.slug ?? "").localeCompare(b.slug ?? "", "zh-CN", { numeric: true })
  },
})

const config = await loadQuartzConfig()
export default config
export const layout = await loadQuartzLayout()

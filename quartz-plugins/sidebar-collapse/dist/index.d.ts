export declare function SidebarCollapse(userOpts?: Record<string, never>): {
  name: string
  markdownPlugins(): unknown[]
  externalResources(): {
    css: { content: string; inline: boolean }[]
    js: { script: string; loadTime: "beforeDOMReady"; contentType: "inline" }[]
  }
}

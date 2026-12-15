export interface LightboxOptions {
  /** CSS selector for the images to enable the lightbox on. Defaults to "article img". */
  selector: string
}

export declare const Lightbox: (options?: Partial<LightboxOptions>) => {
  name: string
  markdownPlugins(): never[]
  externalResources(): {
    css: { content: string; inline: boolean }[]
    js: {
      script: string
      loadTime: "afterDOMReady"
      contentType: "inline"
    }[]
  }
}

export default Lightbox

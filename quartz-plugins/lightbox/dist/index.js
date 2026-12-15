// Click-to-zoom image lightbox for Quartz 5.
// Viewer.js is self-hosted under quartz/static/viewerjs and served from the site.

const defaultOptions = { selector: "article img" }

const lightboxScript = `
(function () {
  // Derive the site's /static/ directory from the resource script itself so
  // nested pages and custom baseUrls resolve the same way.
  var scriptEl =
    document.currentScript || document.querySelector('script[src*="/static/resource-"]');
  var base = window.quartzStaticUrl;
  if (!base && scriptEl && scriptEl.src) base = new URL("./", scriptEl.src).href;
  if (!base) base = new URL("static/", document.baseURI).href;
  var currentViewer = null;

  function ensureAssets(done) {
    if (window.Viewer) return done();

    var cssId = "quartz-viewer-css";
    if (!document.getElementById(cssId)) {
      var link = document.createElement("link");
      link.id = cssId;
      link.rel = "stylesheet";
      link.href = new URL("viewerjs/viewer.min.css", base).href;
      document.head.appendChild(link);
    }

    var jsId = "quartz-viewer-js";
    var existing = document.getElementById(jsId);
    if (existing) {
      var timer = setInterval(function () {
        if (window.Viewer) {
          clearInterval(timer);
          done();
        }
      }, 50);
      return;
    }

    var script = document.createElement("script");
    script.id = jsId;
    script.src = new URL("viewerjs/viewer.min.js", base).href;
    script.onload = done;
    script.onerror = function () {
      console.warn("[lightbox] could not load Viewer.js");
    };
    document.head.appendChild(script);
  }

  function setup() {
    var article = document.querySelector("article");
    if (!article || !window.Viewer) return;

    if (currentViewer) {
      try { currentViewer.destroy(); } catch (e) {}
      currentViewer = null;
    }

    currentViewer = new window.Viewer(article, {
      inline: false,
      button: true,
      navbar: false,
      title: false,
      tooltip: false,
      movable: true,
      zoomable: true,
      rotatable: true,
      scalable: true,
      minZoomRatio: 0.1,
      maxZoomRatio: 10,
      zoomRatio: 0.2,
      transition: true,
      keyboard: true,
      backdrop: true,
      loading: true,
      className: "quartz-viewer",
      filter: function (image) {
        return !!image.closest("article") && !image.hasAttribute("data-no-viewer");
      },
      toolbar: {
        zoomIn: true,
        zoomOut: true,
        oneToOne: true,
        reset: true,
        prev: false,
        play: false,
        next: false,
        rotateLeft: true,
        rotateRight: true,
        flipHorizontal: true,
        flipVertical: true
      }
    });
  }

  function boot() {
    var article = document.querySelector("article");
    if (!article || !article.querySelector("img")) {
      if (currentViewer) {
        try { currentViewer.destroy(); } catch (e) {}
        currentViewer = null;
      }
      return;
    }
    ensureAssets(function () { setTimeout(setup, 0); });
  }

  document.addEventListener("nav", boot);

  if (window.addCleanup) {
    window.addCleanup(function () {
      if (currentViewer) {
        try { currentViewer.destroy(); } catch (e) {}
        currentViewer = null;
      }
    });
  }
})();
`

export const Lightbox = (userOpts = {}) => {
  const opts = { ...defaultOptions, ...userOpts }
  const selector = opts.selector

  return {
    name: "Lightbox",
    // A transformer must implement at least one hook; this plugin only ships resources.
    markdownPlugins() {
      return []
    },
    externalResources() {
      return {
        css: [
          {
            content: `
              ${selector} {
                cursor: zoom-in;
                transition: opacity 0.15s ease;
              }
              ${selector}:hover {
                opacity: 0.85;
              }
              .viewer-toolbar li {
                margin: 0 2px;
              }
            `,
            inline: true,
          },
        ],
        js: [
          {
            script: lightboxScript,
            loadTime: "afterDOMReady",
            contentType: "inline",
          },
        ],
      }
    },
  }
}

export default Lightbox

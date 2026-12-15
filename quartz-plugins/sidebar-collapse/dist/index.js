// Collapsible left sidebar for Quartz 5.
// Adds a fixed toggle button and remembers the collapsed state in localStorage.

const STORAGE_KEY = "quartz-sidebar-left-collapsed"

const sidebarCollapseScript = `
(function () {
  var KEY = ${JSON.stringify(STORAGE_KEY)};
  var root = document.documentElement;

  function readSaved() {
    try {
      return localStorage.getItem(KEY) === "1";
    } catch (e) {
      return false;
    }
  }

  function save(collapsed) {
    try {
      localStorage.setItem(KEY, collapsed ? "1" : "0");
    } catch (e) {}
  }

  function isCollapsed() {
    return root.classList.contains("sidebar-left-collapsed");
  }

  function sync() {
    var btn = document.getElementById("sidebar-collapse-toggle");
    if (!btn) return;
    var collapsed = isCollapsed();
    btn.classList.toggle("is-collapsed", collapsed);
    btn.setAttribute("aria-expanded", String(!collapsed));
    var label = collapsed ? "展开左侧栏" : "收起左侧栏";
    btn.setAttribute("aria-label", label);
    btn.title = label;
  }

  function setCollapsed(collapsed) {
    root.classList.toggle("sidebar-left-collapsed", collapsed);
    save(collapsed);
    sync();
  }

  function toggle() {
    setCollapsed(!isCollapsed());
  }

  function ensureButton() {
    if (!document.body) return;
    var btn = document.getElementById("sidebar-collapse-toggle");
    if (!btn) {
      btn = document.createElement("button");
      btn.id = "sidebar-collapse-toggle";
      btn.type = "button";
      btn.className = "sidebar-collapse-toggle";
      btn.innerHTML =
        '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<rect width="18" height="18" x="3" y="3" rx="2"></rect>' +
        '<path d="M9 3v18"></path>' +
        '<path d="m16 15-3-3 3-3"></path>' +
        "</svg>";
      btn.addEventListener("click", toggle);
      document.body.appendChild(btn);
    }
    sync();
  }

  // Apply the saved state before first paint to avoid a layout jump.
  if (readSaved()) root.classList.add("sidebar-left-collapsed");

  document.addEventListener("nav", ensureButton);
  document.addEventListener("render", sync);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", ensureButton);
  } else {
    ensureButton();
  }
})();
`

const sidebarCollapseCss = `
.sidebar-collapse-toggle {
  position: fixed;
  top: 1.25rem;
  left: max(1rem, calc((100vw - 1500px) / 2 + 2rem));
  z-index: 20;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1px solid var(--lightgray);
  border-radius: 6px;
  background: var(--light);
  color: var(--darkgray);
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}
.sidebar-collapse-toggle:hover {
  background: var(--lightgray);
  color: var(--dark);
}
.sidebar-collapse-toggle svg {
  transition: transform 0.15s ease;
}
.sidebar-collapse-toggle.is-collapsed svg {
  transform: rotate(180deg);
}
.sidebar-collapse-toggle:focus-visible {
  outline: 2px solid var(--secondary);
  outline-offset: 2px;
}

@media (max-width: 800px) {
  .sidebar-collapse-toggle {
    display: none;
  }
}

@media (min-width: 801px) {
  html.sidebar-left-collapsed .left.sidebar {
    display: none;
  }

  html.sidebar-left-collapsed .page > #quartz-body {
    grid-template-columns: minmax(0, 1fr) 320px;
    grid-template-rows: auto auto auto;
    grid-template-areas:
      "grid-header grid-sidebar-right"
      "grid-center grid-sidebar-right"
      "grid-footer grid-sidebar-right";
  }

  @media (max-width: 1200px) {
    html.sidebar-left-collapsed .page > #quartz-body {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto auto auto auto;
      grid-template-areas:
        "grid-header"
        "grid-center"
        "grid-sidebar-right"
        "grid-footer";
    }
  }
}
`

export const SidebarCollapse = (_userOpts = {}) => {
  return {
    name: "SidebarCollapse",
    markdownPlugins() {
      return []
    },
    externalResources() {
      return {
        css: [
          {
            content: sidebarCollapseCss,
            inline: true,
          },
        ],
        js: [
          {
            script: sidebarCollapseScript,
            loadTime: "beforeDOMReady",
            contentType: "inline",
          },
        ],
      }
    },
  }
}

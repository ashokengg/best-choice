const React = require("react");

// The `@mui/icons-material` barrel re-exports thousands of icon modules, which
// makes Jest spend minutes transforming them. Expose a Proxy so any named icon
// import resolves to a lightweight component instead.
const iconCache = new Map();

function getIcon(name) {
  if (!iconCache.has(name)) {
    const Icon = React.forwardRef(function MockIcon(props, ref) {
      return React.createElement("svg", { "data-icon": name, ref, ...props });
    });
    Icon.displayName = name;
    iconCache.set(name, Icon);
  }
  return iconCache.get(name);
}

module.exports = new Proxy(
  { __esModule: true },
  {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (typeof prop !== "string") return undefined;
      return getIcon(prop);
    },
  },
);

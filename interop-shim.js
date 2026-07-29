// interop-shim.js
//
// Restores esModuleInterop:false runtime semantics for namespace imports,
// process-wide, without touching any source file.
//
// How: with `importHelpers: true`, every compiled file fetches its helpers
// from the shared `tslib` package (`tslib_1.__importStar(require("x"))`).
// This shim loads tslib first, replaces `__importStar` with the identity
// function, and swaps the patched copy into Node's require cache. Every
// subsequent `require('tslib')` receives the patched module, so namespace
// imports resolve to the raw `module.exports` — exactly what
// `esModuleInterop: false` used to emit (`const x = require("x")`).
//
// Usage: preload BEFORE any application code runs:
//   node -r ./interop-shim.js dist/app.js
//   NODE_OPTIONS="--require /path/to/interop-shim.js"
//   jest: { setupFiles: ["<rootDir>/interop-shim.js"] }
const path = require.resolve('tslib');
const orig = require('tslib');
const patched = Object.assign(Object.create(null), orig, {
  __importStar: (mod) => mod, // old behavior: namespace import === module.exports
});
require.cache[path].exports = patched;

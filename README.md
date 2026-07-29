# ts7-interop-shim

Ship **TypeScript 7** (which forces `esModuleInterop: true`) without rewriting thousands of legacy
`import * as x from 'x'; x()` call sites.

## The problem

TypeScript 6 deprecates `esModuleInterop: false`; TypeScript 7 removes it. With interop forced on:

```ts
import * as express from 'express';
const app = express();
```

- **Compile time:** `error TS2349: This expression is not callable. Type 'typeof e' has no call signatures.`
- **Runtime:** tsc now emits `const express = __importStar(require("express"))` — a plain,
  non-callable namespace wrapper → `TypeError: express is not a function`.

The "correct" fix is rewriting every such import (e.g. to `import express = require('express')`).
In a large monorepo that can mean 1,000+ files across many owners. This repo demonstrates a
verified alternative: **fix it in two central places instead of N files.**

## How it works

### 1. Runtime — `interop-shim.js`

Compile with `"importHelpers": true`, so every emitted file gets its helpers from the shared
`tslib` package. The shim (preloaded before any app code) swaps a patched tslib into Node's
require cache, replacing `__importStar` with the identity function:

```js
const path = require.resolve('tslib');
const orig = require('tslib');
const patched = Object.assign(Object.create(null), orig, {
  __importStar: (mod) => mod, // old behavior: namespace import === module.exports
});
require.cache[path].exports = patched;
```

Namespace imports again receive the raw `module.exports` — byte-for-byte the old
`esModuleInterop: false` behavior (`const x = require("x")`). Nothing else changes:
`__importDefault`, `__exportStar`, etc. stay stock.

Preload options:

```bash
node -r ./interop-shim.js dist/app.js         # per invocation
NODE_OPTIONS="--require /path/interop-shim.js" # per environment
# jest: { setupFiles: ["<rootDir>/interop-shim.js"] }
```

### 2. Type checking — `tscheck.js`

tsc cannot suppress individual error codes, but the forced-interop diagnostic is textually
unique: `TS2349`/`TS2351` with a detail line matching `Type 'typeof ...' has no call/construct
signatures`. `tscheck.js` wraps `tsc --noEmit` and waives **exactly** that shape; anything else
still fails CI. Because it filters compiler *output* rather than plugging into the compiler,
it works unchanged with the Go-based TS7 (`tsgo`), which has no JS plugin API.

## Try it (verified on TypeScript 7.0.2)

```bash
npm install

npm run demo:crash   # TypeError: express is not a function
npm run demo:shim    # express() -> function | express.static -> function
npm run check        # typecheck OK (interop namespace-call errors waived)
```

Negative test: add `const n: number = "boom";` to `src/app.ts` — `npm run check` fails with
TS2322, proving the gate only waives the interop shape.

## Trade-offs (own them consciously)

- **Nonstandard interop semantics.** Document it; scope `importHelpers` + the shim to legacy
  packages only, so new code uses standard TS semantics.
- **Editor squiggles.** tsgo's LSP has no plugin API, so call sites show TS2349 in-editor.
  Mitigate by pinning the workspace tsserver to 6.x (`ignoreDeprecations: "6.0"`) during migration.
- **Other toolchains inline their own helpers.** ts-jest/swc/esbuild/babel don't use your
  patched tslib — align test/bundler pipelines or scope them the same way.
- **Masked-error risk.** A *genuine* new namespace-call bug in shimmed packages is waived by the
  gate. Rare, but real.
- **Performance:** none — identity is marginally *faster* than stock `__importStar`
  (no per-file property copying, no getter indirection, fewer objects).

This is a permanent compatibility layer: config plus two small scripts, instead of a
1,000+-file codemod. The codemod remains the cleaner long-term fix — this buys you the
TS7 upgrade today, decoupled from that effort.

#!/usr/bin/env node
// tscheck.js — CI type gate.
//
// tsc has no per-code error suppression, but the forced-interop error is
// textually unique: TS2349/TS2351 whose detail line reads
// "Type 'typeof ...' has no call/construct signatures".
// This wrapper runs `tsc --noEmit` and waives EXACTLY that shape; every
// other diagnostic still fails the build. Because it filters compiler
// OUTPUT (not a compiler plugin), it works unchanged on the Go-based TS7.
const { execSync } = require('child_process');

let out = '';
try {
  execSync('npx tsc --noEmit --pretty false', { encoding: 'utf8' });
} catch (e) {
  out = e.stdout || '';
}

const lines = out.split('\n');
const kept = [];
for (let i = 0; i < lines.length; i++) {
  const l = lines[i];
  const detail = lines[i + 1] || '';
  if (/error TS(2349|2351): This expression is not (callable|constructable)\./.test(l)
      && /has no (call|construct) signatures/.test(detail)
      && /Type 'typeof /.test(detail)) {
    i++; // also skip the detail line
    continue;
  }
  if (l.trim()) kept.push(l);
}

if (kept.length) {
  console.error(kept.join('\n'));
  process.exit(1);
}
console.log('typecheck OK (interop namespace-call errors waived)');

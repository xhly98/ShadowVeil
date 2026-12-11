/**
 * Smoke-test the built Worker bundle outside a browser.
 *
 * The static site runs `public/js/obfuscator-worker.js` in a Web Worker.
 * This script evaluates that exact bundle in a bare vm context that only
 * provides the Worker globals (`self`, postMessage, addEventListener,
 * TextEncoder, crypto…), so a broken bundle — a `window` reference left by
 * a dependency, a missing polyfill, a bad esbuild target — fails here
 * instead of only in production.
 *
 *   node scripts/test-worker-bundle.mjs
 */
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';
import os from 'node:os';
import path from 'node:path';

const bundle = readFileSync('public/js/obfuscator-worker.js', 'utf8');

const messageHandlers = [];
const outbox = [];

const workerGlobal = {
  console,
  TextEncoder,
  TextDecoder,
  performance,
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
  crypto: globalThis.crypto,
  URL,
  URLSearchParams,
  atob: (s) => Buffer.from(s, 'base64').toString('binary'),
  btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
  addEventListener(type, fn) {
    if (type === 'message') messageHandlers.push(fn);
  },
  removeEventListener() {},
  postMessage(msg) {
    outbox.push(msg);
  },
};
workerGlobal.self = workerGlobal;

const context = vm.createContext(workerGlobal);
vm.runInContext(bundle, context, { filename: 'obfuscator-worker.js' });

let seq = 0;

/** Send one job to the worker and wait for its reply. */
function request(language, level, code) {
  const id = ++seq;
  const promise = new Promise((resolve, reject) => {
    const started = Date.now();
    const tick = () => {
      const hit = outbox.findIndex((m) => m && m.id === id);
      if (hit !== -1) {
        const msg = outbox.splice(hit, 1)[0];
        resolve(msg);
        return;
      }
      if (Date.now() - started > 120000) {
        reject(new Error('worker reply timeout'));
        return;
      }
      setTimeout(tick, 20);
    };
    tick();
  });
  const event = { data: { id, language, level, code } };
  for (const handler of messageHandlers) handler(event);
  return promise;
}

const failure = (msg) => {
  console.log('  FAIL  ' + msg);
  process.exitCode = 1;
};

console.log('== Worker bundle ==');
console.log(`  bundle ${(bundle.length / 1024).toFixed(0)} KB, ${messageHandlers.length} message listener(s)`);
if (messageHandlers.length === 0) failure('bundle registered no message listener');

const checks = [
  ['javascript/standard', 'javascript', 'standard', 'function f(n){ const s = "hi"; return s + n; }\nconsole.log(f(2));\n', 'node', 'js'],
  ['python/high', 'python', 'high', 'def greet(name):\n    print("hello", name)\n\ngreet("world")\n', 'python3', 'py'],
  ['shell/base64', 'shell', 'base64', '#!/bin/bash\necho "hello from bundle"\n', 'bash', 'sh'],
];

for (const [label, language, level, source, runtime, ext] of checks) {
  const reply = await request(language, level, source);
  if (!reply.ok) {
    failure(`${label}: ${reply.error && reply.error.code}: ${reply.error && reply.error.message}`);
    continue;
  }
  const file = path.join(os.tmpdir(), `sv-worker-${label.replace('/', '-')}.${ext}`);
  const fs = await import('node:fs');
  fs.writeFileSync(file, reply.data.code);
  try {
    execFileSync(runtime, [file], { cwd: os.tmpdir(), stdio: 'pipe' });
    console.log(`  ok    ${label} → runs on ${runtime} (${reply.data.code.length} B, ${reply.data.stats.duration} ms)`);
  } catch (err) {
    failure(`${label}: ${runtime} rejected the output — ${String(err.stderr || err).slice(0, 300)}`);
  }
}

// Error path: the page relies on the structured error for the toast.
const bad = await request('python', 'high', 'def f(:\n  pass\n');
if (bad.ok || !bad.error || bad.error.code !== 'INVALID_SYNTAX') {
  failure(`expected INVALID_SYNTAX for broken Python, got ${JSON.stringify(bad)}`);
} else {
  console.log('  ok    invalid Python → INVALID_SYNTAX');
}

console.log(process.exitCode ? '\nWORKER BUNDLE TEST FAILED' : '\nWORKER BUNDLE OK');

/**
 * ShadowVeil — browser engine entry point.
 *
 * Bundled by build.mjs into `public/js/obfuscator-worker.js` and loaded as
 * a Web Worker by public/js/app.js. Every obfuscation therefore runs on the
 * visitor's own machine: no request, no upload, no server, no per-request
 * CPU limit to hit.
 *
 * Protocol:
 *   in : { id, language, code, level?, options? }
 *   out: { id, ok: true,  data: { code, stats } }
 *        { id, ok: false, error: { code, message } }
 */
import { obfuscate } from '../core/index.js';

self.addEventListener('message', async (event) => {
  const payload = event.data || {};
  const id = payload.id;
  if (typeof id !== 'number') return;

  try {
    const data = await obfuscate(payload.code, payload.language, payload.level, payload.options || {});
    self.postMessage({ id, ok: true, data });
  } catch (err) {
    self.postMessage({
      id,
      ok: false,
      error: {
        code: err && err.code ? err.code : 'INTERNAL_ERROR',
        message: err && err.message ? err.message : String(err),
      },
    });
  }
});

// Tell the page the engines are loaded and the worker can take work.
self.postMessage({ type: 'ready' });

import { JS_PRESETS, JS_OPTION_KEYS } from './presets.js';
import JavaScriptObfuscator from 'javascript-obfuscator';
import { ObfuscationError } from './errors.js';

/**
 * Map frontend advanced switches onto javascript-obfuscator options.
 * @param {Record<string, unknown>} options raw advanced options from the request
 * @returns {Record<string, unknown>} sanitized overrides
 */
export function sanitizeJsOptions(options = {}) {
  const out = {};
  for (const key of JS_OPTION_KEYS) {
    if (typeof options[key] === 'boolean') out[key] = options[key];
  }
  if (
    typeof options.identifierNamesGenerator === 'string' &&
    ['hexadecimal', 'mangled', 'mangled-shuffled'].includes(options.identifierNamesGenerator)
  ) {
    out.identifierNamesGenerator = options.identifierNamesGenerator;
  }
  return out;
}

/**
 * Obfuscate JavaScript source with javascript-obfuscator.
 *
 * The transformation is CPU-bound and synchronous; callers run it inside a
 * Web Worker (static site) or a worker thread (Node harness) so the UI and
 * the event loop stay responsive.
 * @param {string} code
 * @param {'light'|'standard'|'max'} level
 * @param {Record<string, unknown>} options advanced overrides (validated)
 * @returns {Promise<string>} obfuscated code
 */
export async function obfuscateJavaScript(code, level, options = {}) {
  const presetOptions = { ...JS_PRESETS[level], ...options, sourceMap: false, sourceMapBaseUrl: '' };
  try {
    return JavaScriptObfuscator.obfuscate(code, presetOptions).getObfuscatedCode();
  } catch (err) {
    // javascript-obfuscator reports parser failures as plain Errors
    // ("Line 2: Unexpected token ..."), so give them the shared code.
    throw new ObfuscationError('INVALID_SYNTAX', err instanceof Error ? err.message : String(err));
  }
}

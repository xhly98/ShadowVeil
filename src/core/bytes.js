/**
 * Platform-neutral byte helpers.
 *
 * The engines run in two places: the Node test harness and the browser
 * Web Worker that ships with the static site. Both of them provide
 * `TextEncoder`, so encoding is identical; base64 is done here by hand
 * instead of relying on `Buffer` (Node) or `btoa` (browser) so the output
 * is byte-for-byte the same everywhere.
 */

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** UTF-8 encode a string. */
export function utf8Bytes(text) {
  return new TextEncoder().encode(text);
}

/** UTF-8 byte length of a string. */
export function byteLength(text) {
  return utf8Bytes(text).length;
}

/**
 * Standard (RFC 4648) base64 of a byte array, with padding.
 * @param {Uint8Array} bytes
 * @returns {string}
 */
export function base64FromBytes(bytes) {
  let out = '';
  let i = 0;
  for (; i + 2 < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    out += ALPHABET[(n >> 18) & 63] + ALPHABET[(n >> 12) & 63] + ALPHABET[(n >> 6) & 63] + ALPHABET[n & 63];
  }
  const rest = bytes.length - i;
  if (rest === 1) {
    const n = bytes[i] << 16;
    out += ALPHABET[(n >> 18) & 63] + ALPHABET[(n >> 12) & 63] + '==';
  } else if (rest === 2) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8);
    out += ALPHABET[(n >> 18) & 63] + ALPHABET[(n >> 12) & 63] + ALPHABET[(n >> 6) & 63] + '=';
  }
  return out;
}

/** base64 of a string's UTF-8 bytes. */
export function base64FromText(text) {
  return base64FromBytes(utf8Bytes(text));
}

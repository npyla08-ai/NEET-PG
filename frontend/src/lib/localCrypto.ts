const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const SHA256_INIT = new Uint32Array([
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
]);

function rotr(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

function sha256Compress(state: Uint32Array, block: Uint8Array, offset: number, w: Uint32Array): void {
  for (let i = 0; i < 16; i++) {
    const j = offset + i * 4;
    w[i] = (block[j] << 24) | (block[j + 1] << 16) | (block[j + 2] << 8) | block[j + 3];
  }
  for (let i = 16; i < 64; i++) {
    const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
    const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
    w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
  }

  let a = state[0];
  let b = state[1];
  let c = state[2];
  let d = state[3];
  let e = state[4];
  let f = state[5];
  let g = state[6];
  let h = state[7];

  for (let i = 0; i < 64; i++) {
    const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
    const ch = (e & f) ^ (~e & g);
    const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) | 0;
    const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
    const maj = (a & b) ^ (a & c) ^ (b & c);
    const temp2 = (S0 + maj) | 0;

    h = g;
    g = f;
    f = e;
    e = (d + temp1) | 0;
    d = c;
    c = b;
    b = a;
    a = (temp1 + temp2) | 0;
  }

  state[0] = (state[0] + a) | 0;
  state[1] = (state[1] + b) | 0;
  state[2] = (state[2] + c) | 0;
  state[3] = (state[3] + d) | 0;
  state[4] = (state[4] + e) | 0;
  state[5] = (state[5] + f) | 0;
  state[6] = (state[6] + g) | 0;
  state[7] = (state[7] + h) | 0;
}

function sha256Pure(data: Uint8Array, out = new Uint8Array(32)): Uint8Array {
  const state = new Uint32Array(SHA256_INIT);
  const w = new Uint32Array(64);
  const totalLen = data.length;
  const fullBlocks = totalLen - (totalLen % 64);

  for (let offset = 0; offset < fullBlocks; offset += 64) {
    sha256Compress(state, data, offset, w);
  }

  const rem = totalLen - fullBlocks;
  const tail = new Uint8Array(rem + 9 <= 64 ? 64 : 128);
  tail.set(data.subarray(fullBlocks));
  tail[rem] = 0x80;
  const bitLenHi = Math.floor(totalLen / 0x20000000);
  const bitLenLo = (totalLen << 3) >>> 0;
  const lenPos = tail.length - 8;
  tail[lenPos] = (bitLenHi >>> 24) & 0xff;
  tail[lenPos + 1] = (bitLenHi >>> 16) & 0xff;
  tail[lenPos + 2] = (bitLenHi >>> 8) & 0xff;
  tail[lenPos + 3] = bitLenHi & 0xff;
  tail[lenPos + 4] = (bitLenLo >>> 24) & 0xff;
  tail[lenPos + 5] = (bitLenLo >>> 16) & 0xff;
  tail[lenPos + 6] = (bitLenLo >>> 8) & 0xff;
  tail[lenPos + 7] = bitLenLo & 0xff;

  for (let offset = 0; offset < tail.length; offset += 64) {
    sha256Compress(state, tail, offset, w);
  }

  for (let i = 0; i < 8; i++) {
    const word = state[i];
    out[i * 4] = (word >>> 24) & 0xff;
    out[i * 4 + 1] = (word >>> 16) & 0xff;
    out[i * 4 + 2] = (word >>> 8) & 0xff;
    out[i * 4 + 3] = word & 0xff;
  }
  return out;
}

/**
 * Pure-JS PBKDF2-HMAC-SHA256 (32-byte key output) used when Web Crypto `crypto.subtle`
 * is unavailable on non-HTTPS origins. Precomputes ipad/opad states for speed.
 */
function pbkdf2Sha256Pure(passwordBytes: Uint8Array, saltBytes: Uint8Array, iterations: number): Uint8Array {
  const keyBlock = new Uint8Array(64);
  if (passwordBytes.length > 64) {
    keyBlock.set(sha256Pure(passwordBytes));
  } else {
    keyBlock.set(passwordBytes);
  }

  const ipad = new Uint8Array(64);
  const opad = new Uint8Array(64);
  for (let i = 0; i < 64; i++) {
    ipad[i] = keyBlock[i] ^ 0x36;
    opad[i] = keyBlock[i] ^ 0x5c;
  }

  const w = new Uint32Array(64);
  const ipadState = new Uint32Array(SHA256_INIT);
  sha256Compress(ipadState, ipad, 0, w);
  const opadState = new Uint32Array(SHA256_INIT);
  sha256Compress(opadState, opad, 0, w);

  const firstMsg = new Uint8Array(saltBytes.length + 4);
  firstMsg.set(saltBytes);
  firstMsg[saltBytes.length] = 0;
  firstMsg[saltBytes.length + 1] = 0;
  firstMsg[saltBytes.length + 2] = 0;
  firstMsg[saltBytes.length + 3] = 1;

  const hmacBlock = new Uint8Array(64);
  hmacBlock[32] = 0x80;
  hmacBlock[62] = 0x03;
  hmacBlock[63] = 0x00;

  const workState = new Uint32Array(8);
  const u = new Uint8Array(32);
  const out = new Uint8Array(32);

  const fullInner = new Uint8Array(64 + firstMsg.length);
  fullInner.set(ipad);
  fullInner.set(firstMsg, 64);
  sha256Pure(fullInner, u);
  hmacBlock.set(u, 0);
  workState.set(opadState);
  sha256Compress(workState, hmacBlock, 0, w);
  for (let i = 0; i < 8; i++) {
    const word = workState[i];
    u[i * 4] = (word >>> 24) & 0xff;
    u[i * 4 + 1] = (word >>> 16) & 0xff;
    u[i * 4 + 2] = (word >>> 8) & 0xff;
    u[i * 4 + 3] = word & 0xff;
  }
  out.set(u);

  for (let iter = 1; iter < iterations; iter++) {
    hmacBlock.set(u, 0);
    workState.set(ipadState);
    sha256Compress(workState, hmacBlock, 0, w);
    for (let i = 0; i < 8; i++) {
      const word = workState[i];
      hmacBlock[i * 4] = (word >>> 24) & 0xff;
      hmacBlock[i * 4 + 1] = (word >>> 16) & 0xff;
      hmacBlock[i * 4 + 2] = (word >>> 8) & 0xff;
      hmacBlock[i * 4 + 3] = word & 0xff;
    }

    workState.set(opadState);
    sha256Compress(workState, hmacBlock, 0, w);
    for (let i = 0; i < 8; i++) {
      const word = workState[i];
      const b0 = (word >>> 24) & 0xff;
      const b1 = (word >>> 16) & 0xff;
      const b2 = (word >>> 8) & 0xff;
      const b3 = word & 0xff;
      const idx = i * 4;
      u[idx] = b0;
      u[idx + 1] = b1;
      u[idx + 2] = b2;
      u[idx + 3] = b3;
      out[idx] ^= b0;
      out[idx + 1] ^= b1;
      out[idx + 2] ^= b2;
      out[idx + 3] ^= b3;
    }
  }

  return out;
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.length % 2 === 0 ? hex : `0${hex}`;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function randomBytes(length: number): Uint8Array {
  const out = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(out);
    return out;
  }
  for (let i = 0; i < length; i++) {
    out[i] = Math.floor(Math.random() * 256);
  }
  return out;
}

export async function derivePbkdf2Sha256Hex(
  password: string,
  saltBytes: Uint8Array,
  iterations: number,
): Promise<string> {
  const passBytes = new TextEncoder().encode(password);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const keyMaterial = await crypto.subtle.importKey('raw', passBytes, 'PBKDF2', false, ['deriveBits']);
    const derived = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: saltBytes.buffer as ArrayBuffer, iterations, hash: 'SHA-256' },
      keyMaterial,
      256,
    );
    return bytesToHex(new Uint8Array(derived));
  }
  return bytesToHex(pbkdf2Sha256Pure(passBytes, saltBytes, iterations));
}

export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return bytesToHex(new Uint8Array(digest));
  }
  return bytesToHex(sha256Pure(bytes));
}

// Small bzip2 decompressor (no dependencies), enough for .StormReplay files.
// Format: "BZh" + level, then blocks (Huffman -> MTF/RLE2 -> inverse BWT -> RLE1).

class Bits {
  constructor(bytes) {
    this.b = bytes;
    this.pos = 0; // byte position
    this.buf = 0; // bit buffer
    this.n = 0; // bits in buffer
  }
  read(count) {
    // up to 24 bits at once
    while (this.n < count) {
      if (this.pos >= this.b.length) throw new Error("bzip2: unexpected end");
      this.buf = ((this.buf << 8) | this.b[this.pos++]) & 0xffffffff;
      this.n += 8;
    }
    this.n -= count;
    return (this.buf >>> this.n) & ((1 << count) - 1);
  }
  bit() {
    return this.read(1);
  }
}

const MAX_GROUPS = 6;
const GROUP_SIZE = 50;

export function bunzip2(input) {
  const bits = new Bits(input);
  if (bits.read(8) !== 0x42 || bits.read(8) !== 0x5a || bits.read(8) !== 0x68) throw new Error("bzip2: bad magic");
  const level = bits.read(8) - 0x30;
  if (level < 1 || level > 9) throw new Error("bzip2: bad level");
  const blockMax = level * 100000;
  const tt = new Int32Array(blockMax);
  let out = new Uint8Array(Math.max(1024, input.length * 6));
  let outLen = 0;
  const put = (byte) => {
    if (outLen >= out.length) {
      const bigger = new Uint8Array(out.length * 2);
      bigger.set(out);
      out = bigger;
    }
    out[outLen++] = byte;
  };

  for (;;) {
    const m1 = bits.read(24),
      m2 = bits.read(24);
    if (m1 === 0x177245 && m2 === 0x385090) break; // end of stream
    if (m1 !== 0x314159 || m2 !== 0x265359) throw new Error("bzip2: bad block magic");
    bits.read(16);
    bits.read(16); // block CRC (not checked)
    if (bits.bit()) throw new Error("bzip2: randomised blocks are not supported");
    const origPtr = bits.read(24);

    // Which byte values are used
    const symToByte = new Uint8Array(256);
    let symTotal = 0;
    const used = bits.read(16);
    for (let i = 0; i < 16; i++) {
      if (used & (1 << (15 - i))) {
        const row = bits.read(16);
        for (let j = 0; j < 16; j++) if (row & (1 << (15 - j))) symToByte[symTotal++] = i * 16 + j;
      }
    }
    const nGroups = bits.read(3);
    if (nGroups < 2 || nGroups > MAX_GROUPS) throw new Error("bzip2: bad group count");
    const nSelectors = bits.read(15);
    if (!nSelectors) throw new Error("bzip2: no selectors");
    const mtfGroups = [0, 1, 2, 3, 4, 5].slice(0, nGroups);
    const selectors = new Uint8Array(nSelectors);
    for (let i = 0; i < nSelectors; i++) {
      let j = 0;
      while (bits.bit()) if (++j >= nGroups) throw new Error("bzip2: bad selector");
      const g = mtfGroups[j];
      mtfGroups.splice(j, 1);
      mtfGroups.unshift(g);
      selectors[i] = g;
    }
    const alphaSize = symTotal + 2;
    const tables = [];
    for (let g = 0; g < nGroups; g++) {
      const lengths = new Uint8Array(alphaSize);
      let len = bits.read(5);
      for (let s = 0; s < alphaSize; s++) {
        for (;;) {
          if (len < 1 || len > 20) throw new Error("bzip2: bad code length");
          if (!bits.bit()) break;
          len += bits.bit() ? -1 : 1;
        }
        lengths[s] = len;
      }
      let minLen = 32,
        maxLen = 0;
      for (const l of lengths) {
        if (l < minLen) minLen = l;
        if (l > maxLen) maxLen = l;
      }
      const count = new Int32Array(maxLen + 2);
      for (const l of lengths) count[l]++;
      const perm = new Int32Array(alphaSize);
      let p = 0;
      for (let l = minLen; l <= maxLen; l++) for (let s = 0; s < alphaSize; s++) if (lengths[s] === l) perm[p++] = s;
      const limit = new Int32Array(maxLen + 2),
        base = new Int32Array(maxLen + 2);
      let code = 0,
        idx = 0;
      for (let l = minLen; l <= maxLen; l++) {
        base[l] = idx - code;
        code += count[l];
        idx += count[l];
        limit[l] = code - 1;
        code <<= 1;
      }
      tables.push({ minLen, maxLen, perm, limit, base });
    }

    // Huffman + RUNA/RUNB + move-to-front
    const mtf = new Uint8Array(256);
    for (let i = 0; i < 256; i++) mtf[i] = i;
    const byteCount = new Int32Array(256);
    let n = 0,
      run = 0,
      runPos = 1,
      groupLeft = 0,
      selector = 0,
      table = null;
    const eob = symTotal + 1;
    for (;;) {
      if (!groupLeft) {
        if (selector >= nSelectors) throw new Error("bzip2: out of selectors");
        table = tables[selectors[selector++]];
        groupLeft = GROUP_SIZE;
      }
      groupLeft--;
      let len = table.minLen;
      let code = bits.read(len);
      while (code > table.limit[len]) {
        if (++len > table.maxLen) throw new Error("bzip2: bad code");
        code = (code << 1) | bits.bit();
      }
      const sym = table.perm[code + table.base[len]];
      if (sym <= 1) {
        // RUNA = 0 adds runPos, RUNB = 1 adds 2 * runPos
        run += (sym + 1) * runPos;
        runPos <<= 1;
        continue;
      }
      if (run) {
        const byte = symToByte[mtf[0]];
        if (n + run > blockMax) throw new Error("bzip2: block too big");
        byteCount[byte] += run;
        while (run--) tt[n++] = byte;
        run = 0;
        runPos = 1;
      }
      if (sym === eob) break;
      const i = sym - 1;
      const m = mtf[i];
      mtf.copyWithin(1, 0, i);
      mtf[0] = m;
      const byte = symToByte[m];
      if (n >= blockMax) throw new Error("bzip2: block too big");
      byteCount[byte]++;
      tt[n++] = byte;
    }
    if (origPtr >= n) throw new Error("bzip2: bad origPtr");

    // Inverse BWT
    let sum = 0;
    for (let i = 0; i < 256; i++) {
      const c = byteCount[i];
      byteCount[i] = sum;
      sum += c;
    }
    for (let i = 0; i < n; i++) {
      const b = tt[i] & 0xff;
      tt[byteCount[b]++] |= i << 8;
    }
    // Undo the first run-length step while writing out
    let pos = tt[origPtr] >> 8;
    let last = -1,
      same = 0;
    for (let k = 0; k < n; k++) {
      pos = tt[pos];
      const byte = pos & 0xff;
      pos >>= 8;
      if (same === 4) {
        for (let r = 0; r < byte; r++) put(last);
        same = 0;
        last = -1;
        continue;
      }
      if (byte === last) same++;
      else {
        last = byte;
        same = 1;
      }
      put(byte);
    }
    tt.fill(0, 0, n);
  }
  return out.subarray(0, outLen);
}

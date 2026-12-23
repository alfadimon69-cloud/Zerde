// Little-endian byte writer and Android string pools shared by the APK pieces (team MB, tools/android).

export class Out {
  constructor() { this.parts = []; this.length = 0; }
  bytes(b) { const buf = Buffer.isBuffer(b) ? b : Buffer.from(b); this.parts.push(buf); this.length += buf.length; return this; }
  u8(v) { return this.bytes([v & 0xff]); }
  u16(v) { const b = Buffer.alloc(2); b.writeUInt16LE(v & 0xffff); return this.bytes(b); }
  u32(v) { const b = Buffer.alloc(4); b.writeUInt32LE(v >>> 0); return this.bytes(b); }
  uleb(v) { const a = []; do { let x = v & 0x7f; v >>>= 7; if (v) x |= 0x80; a.push(x); } while (v); return this.bytes(a); }
  align(n) { while (this.length % n) this.u8(0); return this; }
  done() { return Buffer.concat(this.parts, this.length); }
}

// Chunk = { u16 type, u16 headerSize, u32 size } followed by the header rest and the body
export function chunk(type, headerRest, body) {
  const head = Buffer.isBuffer(headerRest) ? headerRest : Buffer.from(headerRest);
  const o = new Out().u16(type).u16(8 + head.length).u32(8 + head.length + body.length);
  return o.bytes(head).bytes(body).done();
}

// ResStringPool in UTF-16 (valid for binary XML and resource tables alike)
export function stringPool(strings) {
  const data = new Out(), offsets = [];
  for (const s of strings) {
    offsets.push(data.length);
    const n = s.length; // UTF-16 code units
    if (n > 0x7fff) data.u16(0x8000 | (n >>> 16)).u16(n & 0xffff); else data.u16(n);
    for (let i = 0; i < n; i++) data.u16(s.charCodeAt(i));
    data.u16(0);
  }
  data.align(4);
  const head = new Out().u32(strings.length).u32(0).u32(0).u32(28 + 4 * strings.length).u32(0);
  const body = new Out(); for (const off of offsets) body.u32(off); body.bytes(data.done());
  return chunk(0x0001, head.done(), body.done());
}

// Readers for the APK pieces (team MB, QA): unpack the ZIP, decode DEX, binary XML and resources.arsc, so tests and
// `node tools/android/inspect.mjs file.apk` can check what a phone will see. Independent of the writers' code paths.
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

export function readZip(buf) {
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error('no end of central directory');
  const count = buf.readUInt16LE(eocd + 10); let p = buf.readUInt32LE(eocd + 16);
  const entries = new Map();
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('bad central directory');
    const method = buf.readUInt16LE(p + 10), crc = buf.readUInt32LE(p + 16), csize = buf.readUInt32LE(p + 20), usize = buf.readUInt32LE(p + 24);
    const n = buf.readUInt16LE(p + 28), x = buf.readUInt16LE(p + 30), c = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + n);
    if (buf.readUInt32LE(off) !== 0x04034b50) throw new Error(`bad local header for ${name}`);
    const start = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28);
    const raw = buf.subarray(start, start + csize);
    const data = method === 0 ? raw : zlib.inflateRawSync(raw);
    if (data.length !== usize || (zlib.crc32(data) >>> 0) !== crc) throw new Error(`size or CRC mismatch in ${name}`);
    if (entries.has(name)) throw new Error(`duplicate entry ${name}`);
    entries.set(name, { name, method, data, dataOffset: start });
    p += 46 + n + x + c;
  }
  return entries;
}

function uleb(buf, pos) { let v = 0, s = 0, b; do { b = buf[pos.i++]; v |= (b & 0x7f) << s; s += 7; } while (b & 0x80); return v >>> 0; }

function adler32(buf) { let a = 1, b = 0; for (const x of buf) { a = (a + x) % 65521; b = (b + a) % 65521; } return ((b << 16) | a) >>> 0; }

export function parseDex(buf) {
  const u32 = o => buf.readUInt32LE(o), u16 = o => buf.readUInt16LE(o);
  const h = {
    magic: buf.toString('latin1', 0, 8), checksum: u32(8), fileSize: u32(32), headerSize: u32(36), endian: u32(40), mapOff: u32(52),
    strings: [u32(56), u32(60)], types: [u32(64), u32(68)], protos: [u32(72), u32(76)], fields: [u32(80), u32(84)],
    methods: [u32(88), u32(92)], classes: [u32(96), u32(100)], data: [u32(104), u32(108)],
  };
  const checks = {
    checksum: adler32(buf.subarray(12)) === h.checksum,
    signature: crypto.createHash('sha1').update(buf.subarray(32)).digest().equals(buf.subarray(12, 32)),
    size: h.fileSize === buf.length, dataEnds: h.data[1] + h.data[0] === buf.length, dataAligned: h.data[0] % 4 === 0,
  };
  const strings = [];
  for (let i = 0; i < h.strings[0]; i++) {
    const pos = { i: u32(h.strings[1] + 4 * i) }; const n = uleb(buf, pos);
    let s = '', j = pos.i;
    while (s.length < n) { const b = buf[j]; if (b < 0x80) { s += String.fromCharCode(b); j++; } else if ((b & 0xe0) === 0xc0) { s += String.fromCharCode(((b & 0x1f) << 6) | (buf[j + 1] & 0x3f)); j += 2; } else { s += String.fromCharCode(((b & 0x0f) << 12) | ((buf[j + 1] & 0x3f) << 6) | (buf[j + 2] & 0x3f)); j += 3; } }
    if (buf[j] !== 0) throw new Error('string not terminated');
    strings.push(s);
  }
  const types = []; for (let i = 0; i < h.types[0]; i++) types.push(strings[u32(h.types[1] + 4 * i)]);
  const typeList = off => { if (!off) return []; const n = u32(off); return Array.from({ length: n }, (_, k) => types[u16(off + 4 + 2 * k)]); };
  const protos = []; for (let i = 0; i < h.protos[0]; i++) { const o = h.protos[1] + 12 * i; protos.push({ shorty: strings[u32(o)], ret: types[u32(o + 4)], params: typeList(u32(o + 8)) }); }
  const methods = []; for (let i = 0; i < h.methods[0]; i++) { const o = h.methods[1] + 8 * i; methods.push({ cls: types[u16(o)], proto: protos[u16(o + 2)], name: strings[u32(o + 4)] }); }
  const map = []; { const n = u32(h.mapOff); for (let i = 0; i < n; i++) { const o = h.mapOff + 4 + 12 * i; map.push({ type: u16(o), size: u32(o + 4), off: u32(o + 8) }); } }
  const classes = [];
  for (let i = 0; i < h.classes[0]; i++) {
    const o = h.classes[1] + 32 * i;
    const c = { name: types[u32(o)], access: u32(o + 4), superName: types[u32(o + 8)], methods: [] };
    const pos = { i: u32(o + 24) };
    const sf = uleb(buf, pos), inf = uleb(buf, pos), dm = uleb(buf, pos), vm = uleb(buf, pos);
    if (sf || inf) throw new Error('fields not expected');
    for (const [count, direct] of [[dm, true], [vm, false]]) {
      let idx = 0;
      for (let k = 0; k < count; k++) {
        idx += uleb(buf, pos); const access = uleb(buf, pos), codeOff = uleb(buf, pos);
        const m = methods[idx];
        const code = { registers: u16(codeOff), ins: u16(codeOff + 2), outs: u16(codeOff + 4), tries: u16(codeOff + 6), insns: [] };
        const n = u32(codeOff + 12); for (let q = 0; q < n; q++) code.insns.push(u16(codeOff + 16 + 2 * q));
        c.methods.push({ ...m, idx, direct, access, codeOff, code, ops: decode(code.insns, { methods, types, strings }) });
      }
    }
    classes.push(c);
  }
  return { header: h, checks, strings, types, protos, methods, map, classes };
}

// Decoder for the handful of opcodes the shell uses; anything else is reported as unknown
function decode(insns, t) {
  const out = []; let i = 0;
  const sig = m => `${m.cls}->${m.name}(${m.proto.params.join('')})${m.proto.ret}`;
  while (i < insns.length) {
    const u = insns[i], code = u & 0xff;
    if (code >= 0x6e && code <= 0x72) {
      const n = u >> 12, regsWord = insns[i + 2];
      const regs = [regsWord & 0xf, (regsWord >> 4) & 0xf, (regsWord >> 8) & 0xf, (regsWord >> 12) & 0xf, (u >> 8) & 0xf].slice(0, n);
      out.push({ op: ['invoke-virtual', 'invoke-super', 'invoke-direct', 'invoke-static', 'invoke-interface'][code - 0x6e], method: sig(t.methods[insns[i + 1]]), regs }); i += 3;
    } else if (code === 0x12) { out.push({ op: 'const/4', reg: (u >> 8) & 0xf, value: (u >> 12) << 28 >> 28 }); i += 1; }
    else if (code === 0x0c) { out.push({ op: 'move-result-object', reg: u >> 8 }); i += 1; }
    else if (code === 0x22) { out.push({ op: 'new-instance', reg: u >> 8, type: t.types[insns[i + 1]] }); i += 2; }
    else if (code === 0x1a) { out.push({ op: 'const-string', reg: u >> 8, value: t.strings[insns[i + 1]] }); i += 2; }
    else if (code === 0x0e) { out.push({ op: 'return-void' }); i += 1; }
    else { out.push({ op: 'unknown', code }); i += 1; }
  }
  return out;
}

function readPool(buf, o) {
  if (buf.readUInt16LE(o) !== 0x0001) throw new Error('expected a string pool');
  const count = buf.readUInt32LE(o + 8), flags = buf.readUInt32LE(o + 16), start = o + buf.readUInt32LE(o + 20);
  const utf8 = !!(flags & 0x100), out = [];
  for (let i = 0; i < count; i++) {
    let p = start + buf.readUInt32LE(o + 28 + 4 * i);
    if (utf8) { p += buf[p] & 0x80 ? 2 : 1; let n = buf[p++]; if (n & 0x80) n = ((n & 0x7f) << 8) | buf[p++]; out.push(buf.toString('utf8', p, p + n)); }
    else { let n = buf.readUInt16LE(p); p += 2; if (n & 0x8000) { n = ((n & 0x7fff) << 16) | buf.readUInt16LE(p); p += 2; } let s = ''; for (let k = 0; k < n; k++) s += String.fromCharCode(buf.readUInt16LE(p + 2 * k)); if (buf.readUInt16LE(p + 2 * n) !== 0) throw new Error('unterminated string'); out.push(s); }
  }
  return { strings: out, size: buf.readUInt32LE(o + 4) };
}

export function parseXml(buf) {
  if (buf.readUInt16LE(0) !== 0x0003 || buf.readUInt32LE(4) !== buf.length) throw new Error('not a binary XML file');
  let p = buf.readUInt16LE(2); const { strings, size } = readPool(buf, p); p += size;
  let resIds = [];
  const root = { children: [] }, stack = [root];
  while (p < buf.length) {
    const type = buf.readUInt16LE(p), hs = buf.readUInt16LE(p + 2), csize = buf.readUInt32LE(p + 4), b = p + hs;
    if (type === 0x0180) resIds = Array.from({ length: (csize - 8) / 4 }, (_, i) => buf.readUInt32LE(p + 8 + 4 * i));
    else if (type === 0x0102) {
      const name = strings[buf.readUInt32LE(b + 4)], aStart = buf.readUInt16LE(b + 8), aSize = buf.readUInt16LE(b + 10), n = buf.readUInt16LE(b + 12);
      const attrs = [];
      for (let i = 0; i < n; i++) {
        const a = b + aStart + i * aSize, nsIdx = buf.readUInt32LE(a), nameIdx = buf.readUInt32LE(a + 4), raw = buf.readUInt32LE(a + 8);
        attrs.push({ ns: nsIdx === 0xffffffff ? null : strings[nsIdx], name: strings[nameIdx], resId: resIds[nameIdx] || 0, raw: raw === 0xffffffff ? null : strings[raw],
          type: buf[a + 15], data: buf.readUInt32LE(a + 16) });
      }
      const node = { tag: name, attrs, children: [] }; stack.at(-1).children.push(node); stack.push(node);
    } else if (type === 0x0103) stack.pop();
    p += csize;
  }
  return { strings, resIds, root: root.children[0] };
}

export function parseArsc(buf) {
  if (buf.readUInt16LE(0) !== 0x0002 || buf.readUInt32LE(4) !== buf.length) throw new Error('not a resource table');
  let p = buf.readUInt16LE(2); const values = readPool(buf, p); p += values.size;
  const pkgs = [];
  while (p < buf.length) {
    if (buf.readUInt16LE(p) !== 0x0200) throw new Error('expected a package');
    const end = p + buf.readUInt32LE(p + 4), id = buf.readUInt32LE(p + 8);
    let name = ''; for (let i = 0; i < 128; i++) { const c = buf.readUInt16LE(p + 12 + 2 * i); if (!c) break; name += String.fromCharCode(c); }
    const typeNames = readPool(buf, p + buf.readUInt32LE(p + 268)).strings, keys = readPool(buf, p + buf.readUInt32LE(p + 276)).strings;
    const resources = {};
    let q = p + buf.readUInt16LE(p + 2);
    q += readPool(buf, q).size; q += readPool(buf, q).size;
    while (q < end) {
      const type = buf.readUInt16LE(q), hs = buf.readUInt16LE(q + 2), csize = buf.readUInt32LE(q + 4);
      if (type === 0x0201) {
        const tid = buf[q + 8], count = buf.readUInt32LE(q + 12), entriesStart = q + buf.readUInt32LE(q + 16), cfg = q + 20;
        const density = buf.readUInt16LE(cfg + 14);
        for (let i = 0; i < count; i++) {
          const off = buf.readUInt32LE(q + hs + 4 * i); if (off === 0xffffffff) continue;
          const e = entriesStart + off, key = keys[buf.readUInt32LE(e + 4)], v = e + buf.readUInt16LE(e);
          const dataType = buf[v + 3], data = buf.readUInt32LE(v + 4);
          resources[((id << 24) | (tid << 16) | i) >>> 0] = { type: typeNames[tid - 1], key, density, dataType, value: dataType === 0x03 ? values.strings[data] : data };
        }
      }
      q += csize;
    }
    pkgs.push({ id, name, resources });
    p = end;
  }
  return { values: values.strings, packages: pkgs };
}

// CLI: node tools/android/inspect.mjs dist/zerde-x.apk — prints the manifest, the resource table and the shell's code
if (import.meta.url === `file://${process.argv[1]}`) {
  const zip = readZip(fs.readFileSync(process.argv[2]));
  console.log([...zip.keys()].join('\n'));
  const show = (n, d = 0) => { console.log(`${'  '.repeat(d)}<${n.tag} ${n.attrs.map(a => `${a.ns ? 'android:' : ''}${a.name}=${a.raw ?? `0x${a.data.toString(16)}`}`).join(' ')}>`); n.children.forEach(c => show(c, d + 1)); };
  show(parseXml(zip.get('AndroidManifest.xml').data).root);
  console.log(JSON.stringify(parseArsc(zip.get('resources.arsc').data).packages, null, 1));
  const dex = parseDex(zip.get('classes.dex').data);
  console.log(dex.checks);
  for (const c of dex.classes) for (const m of c.methods) { console.log(`${c.name}->${m.name}`); for (const o of m.ops) console.log('   ', JSON.stringify(o)); }
}

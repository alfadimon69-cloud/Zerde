// Minimal DEX writer for the Android shell: one class, hand-assembled Dalvik bytecode, no SDK needed (team MB).
// Format: https://source.android.com/docs/core/runtime/dex-format — sections are sorted exactly as the verifier demands.
import crypto from 'node:crypto';
import { Out } from './bytes.mjs';

export const ACC = { PUBLIC: 0x1, PROTECTED: 0x4, CONSTRUCTOR: 0x10000 };
const NO_INDEX = 0xffffffff;

// Dalvik instructions used by the shell (16-bit code units)
export const op = {
  // format 35c: A|G|op BBBB F|E|D|C
  invoke: (code, idx, regs) => [code | (regs.length << 12) | ((regs[4] || 0) << 8), idx, (regs[0] || 0) | ((regs[1] || 0) << 4) | ((regs[2] || 0) << 8) | ((regs[3] || 0) << 12)],
  const4: (a, lit) => [0x12 | (a << 8) | ((lit & 0xf) << 12)], // 11n
  moveResultObject: a => [0x0c | (a << 8)], // 11x
  newInstance: (a, type) => [0x22 | (a << 8), type], // 21c
  constString: (a, str) => [0x1a | (a << 8), str], // 21c
  returnVoid: () => [0x000e],
  VIRTUAL: 0x6e, SUPER: 0x6f, DIRECT: 0x70,
};

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const shortyOf = d => (d.length === 1 ? d : 'L');

function mutf8(s) {
  const out = [];
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 1 && c <= 0x7f) out.push(c);
    else if (c <= 0x7ff) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
  }
  return out;
}

function adler32(buf) {
  let a = 1, b = 0;
  for (let i = 0; i < buf.length; i++) { a = (a + buf[i]) % 65521; b = (b + a) % 65521; }
  return ((b << 16) | a) >>> 0;
}

// spec = { cls, superCls, access, methods: [{ name, ret, params, access, direct, registers, ins, outs, code(ref) }] }
// code(ref) returns code units; ref.method(cls, name, ret, params), ref.type(desc), ref.string(text) give indices.
export function buildDex(spec) {
  const strings = new Set(), types = new Set(), protos = new Map(), methods = new Map();
  const addType = t => { types.add(t); strings.add(t); };
  const protoKey = (ret, params) => `${ret}(${params.join('')})`;
  const addProto = (ret, params) => { addType(ret); params.forEach(addType); strings.add(shortyOf(ret) + params.map(shortyOf).join('')); protos.set(protoKey(ret, params), { ret, params }); };
  const methodKey = (cls, name, ret, params) => `${cls}->${name}${protoKey(ret, params)}`;
  const addMethod = (cls, name, ret, params) => { addType(cls); strings.add(name); addProto(ret, params); methods.set(methodKey(cls, name, ret, params), { cls, name, ret, params }); };

  // Pass 1: collect every reference
  const collect = { method: (...a) => (addMethod(...a), 0), type: t => (addType(t), 0), string: s => (strings.add(s), 0) };
  addType(spec.cls); addType(spec.superCls);
  for (const m of spec.methods) { addMethod(spec.cls, m.name, m.ret, m.params); m.code(collect); }

  // Sort sections as the format requires
  const S = [...strings].sort(cmp), sIdx = new Map(S.map((s, i) => [s, i]));
  const T = [...types].sort((a, b) => sIdx.get(a) - sIdx.get(b)), tIdx = new Map(T.map((t, i) => [t, i]));
  const lexTypes = (a, b) => { for (let i = 0; i < Math.min(a.length, b.length); i++) { const d = tIdx.get(a[i]) - tIdx.get(b[i]); if (d) return d; } return a.length - b.length; };
  const P = [...protos.values()].sort((a, b) => (tIdx.get(a.ret) - tIdx.get(b.ret)) || lexTypes(a.params, b.params));
  const pIdx = new Map(P.map((p, i) => [protoKey(p.ret, p.params), i]));
  const M = [...methods.values()].sort((a, b) => (tIdx.get(a.cls) - tIdx.get(b.cls)) || (sIdx.get(a.name) - sIdx.get(b.name)) || (pIdx.get(protoKey(a.ret, a.params)) - pIdx.get(protoKey(b.ret, b.params))));
  const mIdx = new Map(M.map((m, i) => [methodKey(m.cls, m.name, m.ret, m.params), i]));

  // Pass 2: real indices
  const ref = {
    method: (cls, name, ret, params) => { const i = mIdx.get(methodKey(cls, name, ret, params)); if (i === undefined) throw new Error('unknown method'); return i; },
    type: t => tIdx.get(t), string: s => { const i = sIdx.get(s); if (i > 0xffff) throw new Error('string index too large for const-string'); return i; },
  };

  // Layout: header, ids, class_defs, then data: type_lists, code_items, string_data, class_data, map_list
  const HEADER = 0x70;
  const stringIdsOff = HEADER, typeIdsOff = stringIdsOff + 4 * S.length, protoIdsOff = typeIdsOff + 4 * T.length;
  const methodIdsOff = protoIdsOff + 12 * P.length, classDefsOff = methodIdsOff + 8 * M.length, dataOff = classDefsOff + 32;

  const data = new Out(); const at = () => dataOff + data.length;
  const typeLists = new Map(); let typeListCount = 0, typeListsOff = 0;
  for (const p of P) {
    if (!p.params.length) continue;
    const key = p.params.join(''); if (typeLists.has(key)) continue;
    data.align(4); if (!typeListCount) typeListsOff = at();
    typeLists.set(key, at()); typeListCount++;
    data.u32(p.params.length); for (const t of p.params) data.u16(tIdx.get(t));
  }
  const ordered = (direct) => spec.methods.filter(m => !!m.direct === direct).map(m => ({ m, idx: mIdx.get(methodKey(spec.cls, m.name, m.ret, m.params)) })).sort((a, b) => a.idx - b.idx);
  const directs = ordered(true), virtuals = ordered(false);
  let codeOff = 0;
  for (const e of [...directs, ...virtuals]) {
    data.align(4); if (!codeOff) codeOff = at(); e.off = at();
    const insns = e.m.code(ref);
    data.u16(e.m.registers).u16(e.m.ins).u16(e.m.outs).u16(0).u32(0).u32(insns.length);
    for (const u of insns) data.u16(u);
  }
  const stringDataOff = at(), stringOffs = [];
  for (const s of S) { stringOffs.push(at()); data.uleb(s.length).bytes(mutf8(s)).u8(0); }
  const classDataOff = at();
  data.uleb(0).uleb(0).uleb(directs.length).uleb(virtuals.length);
  for (const list of [directs, virtuals]) { let prev = 0; for (const e of list) { data.uleb(e.idx - prev).uleb(e.m.access).uleb(e.off); prev = e.idx; } }
  data.align(4);
  const mapOff = at();
  const mapItems = [[0x0000, 1, 0], [0x0001, S.length, stringIdsOff], [0x0002, T.length, typeIdsOff], [0x0003, P.length, protoIdsOff],
    [0x0005, M.length, methodIdsOff], [0x0006, 1, classDefsOff], ...(typeListCount ? [[0x1001, typeListCount, typeListsOff]] : []),
    [0x2001, directs.length + virtuals.length, codeOff], [0x2002, S.length, stringDataOff], [0x2000, 1, classDataOff], [0x1000, 1, mapOff]];
  data.u32(mapItems.length); for (const [type, size, off] of mapItems) data.u16(type).u16(0).u32(size).u32(off);
  const dataBytes = data.done();
  const fileSize = dataOff + dataBytes.length;

  const o = new Out();
  o.bytes(Buffer.from('dex\n035\0', 'latin1')).u32(0).bytes(Buffer.alloc(20));
  o.u32(fileSize).u32(HEADER).u32(0x12345678).u32(0).u32(0).u32(mapOff);
  o.u32(S.length).u32(stringIdsOff).u32(T.length).u32(typeIdsOff).u32(P.length).u32(protoIdsOff).u32(0).u32(0);
  o.u32(M.length).u32(methodIdsOff).u32(1).u32(classDefsOff).u32(dataBytes.length).u32(dataOff);
  for (const off of stringOffs) o.u32(off);
  for (const t of T) o.u32(sIdx.get(t));
  for (const p of P) o.u32(sIdx.get(shortyOf(p.ret) + p.params.map(shortyOf).join(''))).u32(tIdx.get(p.ret)).u32(p.params.length ? typeLists.get(p.params.join('')) : 0);
  for (const m of M) o.u16(tIdx.get(m.cls)).u16(pIdx.get(protoKey(m.ret, m.params))).u32(sIdx.get(m.name));
  o.u32(tIdx.get(spec.cls)).u32(spec.access).u32(tIdx.get(spec.superCls)).u32(0).u32(NO_INDEX).u32(0).u32(classDataOff).u32(0);
  o.bytes(dataBytes);
  const dex = o.done();
  if (dex.length !== fileSize) throw new Error('dex layout mismatch');
  crypto.createHash('sha1').update(dex.subarray(32)).digest().copy(dex, 12);
  dex.writeUInt32LE(adler32(dex.subarray(12)), 8);
  return dex;
}

export { adler32 };

// Binary XML writer for AndroidManifest.xml (team MB). Layout follows aapt2's XmlFlattener: string pool with
// resource-bound attribute names first, a resource map, then namespace/element chunks; attributes sorted by resource id.
import { Out, chunk, stringPool } from './bytes.mjs';

export const ANDROID_NS = 'http://schemas.android.com/apk/res/android';

// Platform attribute ids (android.R.attr), checked against AOSP aapt/aapt2 DumpManifest.cpp; configChanges follows
// screenOrientation in the public table
export const ATTR = {
  label: 0x01010001, icon: 0x01010002, name: 0x01010003, exported: 0x01010010, screenOrientation: 0x0101001e,
  configChanges: 0x0101001f, minSdkVersion: 0x0101020c, versionCode: 0x0101021b, versionName: 0x0101021c, targetSdkVersion: 0x01010270,
};

const TYPE = { REFERENCE: 0x01, STRING: 0x03, INT_DEC: 0x10, INT_HEX: 0x11, BOOLEAN: 0x12 };
const NONE = 0xffffffff;

// Value helpers for attributes: str('x'), int(1), hex(0x10), bool(true), ref(0x7f010000)
export const str = v => ({ type: TYPE.STRING, v });
export const int = v => ({ type: TYPE.INT_DEC, v });
export const hex = v => ({ type: TYPE.INT_HEX, v });
export const bool = v => ({ type: TYPE.BOOLEAN, v: v ? 0xffffffff : 0 });
export const ref = v => ({ type: TYPE.REFERENCE, v });

// el(tag, { 'android:name': str(...), package: str(...) }, ...children)
export const el = (tag, attrs = {}, ...children) => ({ tag, attrs, children });

export function buildXml(root) {
  const attrList = node => Object.entries(node.attrs).map(([k, val]) => {
    const android = k.startsWith('android:'); const name = android ? k.slice(8) : k;
    if (android && !ATTR[name]) throw new Error(`no resource id for android:${name}`);
    return { android, name, id: android ? ATTR[name] : 0, val };
  });
  // String pool: resource-bound names first (index == position in the resource map), then everything else
  const bound = [], other = [];
  const walk = (n, f) => { f(n); n.children.forEach(c => walk(c, f)); };
  walk(root, n => attrList(n).forEach(a => { if (a.id && !bound.includes(a.name)) bound.push(a.name); }));
  const addOther = s => { if (!bound.includes(s) && !other.includes(s)) other.push(s); };
  addOther('android'); addOther(ANDROID_NS);
  walk(root, n => { addOther(n.tag); attrList(n).forEach(a => { if (!a.id) addOther(a.name); if (a.val.type === TYPE.STRING) addOther(a.val.v); }); });
  const strings = [...bound, ...other], idx = s => strings.indexOf(s);

  const out = new Out();
  out.bytes(stringPool(strings));
  const map = new Out(); for (const n of bound) map.u32(ATTR[n]);
  out.bytes(chunk(0x0180, Buffer.alloc(0), map.done()));
  let line = 1;
  const node = (type, body) => chunk(type, new Out().u32(line++).u32(NONE).done(), body);
  const nsBody = () => new Out().u32(idx('android')).u32(idx(ANDROID_NS)).done();
  out.bytes(node(0x0100, nsBody()));
  const emit = n => {
    const attrs = attrList(n).sort((a, b) => (a.id && b.id ? a.id - b.id : a.id ? -1 : b.id ? 1 : (a.android - b.android) || (a.name < b.name ? -1 : 1)));
    const b = new Out().u32(NONE).u32(idx(n.tag)).u16(20).u16(20).u16(attrs.length).u16(0).u16(0).u16(0);
    for (const a of attrs) {
      const isStr = a.val.type === TYPE.STRING;
      b.u32(a.android ? idx(ANDROID_NS) : NONE).u32(idx(a.name)).u32(isStr ? idx(a.val.v) : NONE);
      b.u16(8).u8(0).u8(a.val.type).u32(isStr ? idx(a.val.v) : a.val.v);
    }
    out.bytes(node(0x0102, b.done()));
    n.children.forEach(emit);
    out.bytes(node(0x0103, new Out().u32(NONE).u32(idx(n.tag)).done()));
  };
  emit(root);
  out.bytes(node(0x0101, nsBody()));
  return chunk(0x0003, Buffer.alloc(0), out.done());
}

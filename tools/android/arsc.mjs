// resources.arsc writer for the shell's only resource: the launcher icon file (team MB).
// One package (id 0x7f), one type, one configuration (a density), entries that point at files inside the APK.
import { Out, chunk, stringPool } from './bytes.mjs';

export const DENSITY = { MDPI: 160, XXXHDPI: 640 };

// ResTable_config of 64 bytes: only density and sdkVersion are set (the mipmap-<density>-v4 folder)
function config(density) {
  const c = Buffer.alloc(64);
  c.writeUInt32LE(64, 0);
  c.writeUInt16LE(density, 14);
  c.writeUInt16LE(4, 24);
  return c;
}

// buildTable({ pkg, type: 'mipmap', density, entries: [{ key, file }] }) → { bytes, ids: { key: 0x7f01xxxx } }
export function buildTable({ pkg, type, density, entries }) {
  const values = stringPool(entries.map(e => e.file));
  const typeStrings = stringPool([type]), keyStrings = stringPool(entries.map(e => e.key));

  const spec = new Out(); for (let i = 0; i < entries.length; i++) spec.u32(0x0100); // varies by density
  const specChunk = chunk(0x0202, new Out().u8(1).u8(0).u16(0).u32(entries.length).done(), spec.done());

  const headerSize = 20 + 64;
  const body = new Out();
  for (let i = 0; i < entries.length; i++) body.u32(i * 16);
  entries.forEach((e, i) => body.u16(8).u16(0).u32(i).u16(8).u8(0).u8(0x03).u32(i)); // ResTable_entry + Res_value (string)
  const typeChunk = chunk(0x0201, new Out().u8(1).u8(0).u16(0).u32(entries.length).u32(headerSize + 4 * entries.length).bytes(config(density)).done(), body.done());

  const name = Buffer.alloc(256); for (let i = 0; i < pkg.length && i < 127; i++) name.writeUInt16LE(pkg.charCodeAt(i), i * 2);
  const PKG_HEADER = 288;
  const pkgHead = new Out().u32(0x7f).bytes(name).u32(PKG_HEADER).u32(1).u32(PKG_HEADER + typeStrings.length).u32(entries.length).u32(0);
  const pkgChunk = chunk(0x0200, pkgHead.done(), Buffer.concat([typeStrings, keyStrings, specChunk, typeChunk]));

  const bytes = chunk(0x0002, new Out().u32(1).done(), Buffer.concat([values, pkgChunk]));
  return { bytes, ids: Object.fromEntries(entries.map((e, i) => [e.key, 0x7f010000 + i])) };
}

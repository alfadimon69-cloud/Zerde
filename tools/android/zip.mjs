// Deterministic ZIP writer for the APK (team MB): fixed timestamps, stored or deflated entries, no extras.
import zlib from 'node:zlib';
import { Out } from './bytes.mjs';

const DOS_TIME = 0, DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1; // 2026-01-01 00:00, so builds are reproducible

// entries: [{ name, data: Buffer, store?: true }]
export function writeZip(entries) {
  const out = new Out(), central = new Out();
  for (const e of entries) {
    const name = Buffer.from(e.name, 'utf8');
    const crc = zlib.crc32(e.data) >>> 0;
    const body = e.store ? e.data : zlib.deflateRawSync(e.data, { level: 9 });
    const method = e.store ? 0 : 8, offset = out.length;
    out.u32(0x04034b50).u16(20).u16(0).u16(method).u16(DOS_TIME).u16(DOS_DATE).u32(crc).u32(body.length).u32(e.data.length).u16(name.length).u16(0).bytes(name).bytes(body);
    central.u32(0x02014b50).u16(20).u16(20).u16(0).u16(method).u16(DOS_TIME).u16(DOS_DATE).u32(crc).u32(body.length).u32(e.data.length)
      .u16(name.length).u16(0).u16(0).u16(0).u16(0).u32(0).u32(offset).bytes(name);
  }
  const cd = central.done(), cdOffset = out.length;
  out.bytes(cd).u32(0x06054b50).u16(0).u16(0).u16(entries.length).u16(entries.length).u32(cd.length).u32(cdOffset).u16(0);
  return out.done();
}

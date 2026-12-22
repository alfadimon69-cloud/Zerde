// Calendar reminder (team RT, task RT-3): an .ics file with a recurring event.
// Works without a server or browser notifications. Time is "floating" (no time zone) —
// the event is at 19:00 local time wherever the phone is.
import { pad } from '../shared/util.js';

const BYDAY = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']; // index 0 = Monday

// Text escaping per RFC 5545
export const icsText = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// Line folding: at most 75 bytes, continuation lines start with a space
export function fold(line) {
  const enc = new TextEncoder(), out = [];
  let cur = '', bytes = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (bytes + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; bytes = 0; }
    cur += ch; bytes += b;
  }
  out.push(cur);
  return out.join('\r\n ');
}

const stamp = d => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
const local = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;

// days — weekday indexes (0 = Monday), time — 'HH:MM'
export function makeIcs({ days, time = '19:00', title, text, url = '', now = new Date(), uid }) {
  if (!days || !days.length) throw new Error('нужен хотя бы один день');
  const [hh, mm] = time.split(':').map(Number);
  const sorted = [...new Set(days)].sort((a, b) => a - b);
  // first occurrence — the nearest selected day starting today
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm, 0);
  for (let i = 0; i < 8; i++) {
    const wd = (start.getDay() + 6) % 7;
    if (sorted.includes(wd) && (i > 0 || start > now)) break;
    start.setDate(start.getDate() + 1);
  }
  const end = new Date(start.getTime() + 10 * 60000);
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Zerde//Reminder//RU', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid || 'zerde-' + now.getTime() + '@zerde.app'}`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${local(start)}`,
    `DTEND:${local(end)}`,
    `RRULE:FREQ=WEEKLY;BYDAY=${sorted.map(i => BYDAY[i]).join(',')}`,
    `SUMMARY:${icsText(title)}`,
    `DESCRIPTION:${icsText(text + (url ? '\n' + url : ''))}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(title)}`, 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}

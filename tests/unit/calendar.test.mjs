// Файл календаря .ics (команда RT)
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeIcs, fold, icsText } from '../../src/shell/calendar.js';

const now = new Date(2026, 11, 22, 20, 0, 0); // вторник 22.12, 20:00

test('структура, CRLF, повтор по выбранным дням', () => {
  const s = makeIcs({ days: [3, 0, 2], time: '19:30', title: 'Зерде: тренировка ума', text: 'Тренировка, 5–10 минут; всё', now, uid: 'u1' });
  assert.ok(s.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'));
  assert.ok(s.endsWith('END:VCALENDAR\r\n'));
  assert.ok(!/[^\r]\n/.test(s), 'только CRLF');
  assert.match(s, /RRULE:FREQ=WEEKLY;BYDAY=MO,WE,TH\r\n/);
  // сегодня вторник — не выбран, ближайший — среда 23.12
  assert.match(s, /DTSTART:20261223T193000\r\n/); assert.match(s, /DTEND:20261223T194000\r\n/);
  assert.match(s, /SUMMARY:Зерде: тренировка ума/);
  assert.match(s, /DESCRIPTION:Тренировка\\, 5–10 минут\\; всё/);
});

test('сегодняшний день, если время ещё не прошло; иначе через неделю', () => {
  assert.match(makeIcs({ days: [1], time: '21:00', title: 'a', text: 'b', now }), /DTSTART:20261222T210000/);
  assert.match(makeIcs({ days: [1], time: '19:00', title: 'a', text: 'b', now }), /DTSTART:20261229T190000/);
  assert.throws(() => makeIcs({ days: [], title: 'a', text: 'b', now }));
});

test('длинные строки складываются по 75 байт и не рвут символы', () => {
  const long = 'DESCRIPTION:' + 'Қазақша мәтін '.repeat(20);
  const folded = fold(long), enc = new TextEncoder();
  for (const line of folded.split('\r\n')) assert.ok(enc.encode(line).length <= 75);
  assert.equal(folded.split('\r\n').map((l, i) => (i ? l.slice(1) : l)).join(''), long);
  assert.equal(icsText('a,b;c\\d\ne'), 'a\\,b\\;c\\\\d\\ne');
});

test('ссылка Google Календаря — тот же повтор и время', async () => {
  const { googleCalendarUrl } = await import('../../src/shell/calendar.js');
  const u = new URL(googleCalendarUrl({ days: [3, 0], time: '19:30', title: 'Зерде', text: '5–10 минут', now }));
  assert.equal(u.hostname, 'calendar.google.com');
  assert.equal(u.searchParams.get('action'), 'TEMPLATE');
  assert.equal(u.searchParams.get('recur'), 'RRULE:FREQ=WEEKLY;BYDAY=MO,TH');
  assert.equal(u.searchParams.get('dates'), '20261224T193000/20261224T194000');
  assert.equal(u.searchParams.get('text'), 'Зерде');
});

test('календарь отвергает неверные дни и время', () => {
  for (const bad of [{ days: [7] }, { days: [-1] }, { days: ['1'] }, { days: [1.5] }, { days: [1], time: '24:00' }, { days: [1], time: '7:5' }, { days: [1], time: '<b>' }, { days: null }])
    assert.throws(() => makeIcs({ time: '19:00', title: 'a', text: 'b', now, ...bad }), JSON.stringify(bad));
  const long = makeIcs({ days: [1], time: '21:00', title: 'x'.repeat(5000), text: 'y', now });
  assert.ok(long.length < 2000, 'длинный текст обрезается');
});

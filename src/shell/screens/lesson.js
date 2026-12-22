// Courses screen (teams ME and AC): course cards on the home screen, lesson page, lesson practice.
// Course structure comes from src/courses/*, texts from content/*.json → courses.<id>.
import { app } from '../ctx.js';
import { $, esc } from '../../shared/util.js';
import { t, C } from '../../shared/i18n.js';
import { COURSES, courseById } from '../../courses/index.js';
import { track } from '../analytics.js';

export const lessonKey = (course, n) => `${course}.${n}`;
export const lessonDone = (S, course, n) => !!S.course[lessonKey(course, n)];
export const courseDone = (S, c) => c.lessons.every((_, i) => lessonDone(S, c.id, i + 1));

export function startLesson(course, n) {
  const c = courseById(course), l = c.lessons[n - 1];
  track('lesson_start', { course, n });
  app.start(l.game, { course, lesson: n, fixLv: l.lv, rounds: l.rounds });
}

export function renderCourseCard(el) {
  const S = app.S;
  el.innerHTML = COURSES.map(c => {
    const T = C('courses.' + c.id);
    return `<div class="chead"><h2>${esc(T.title)}</h2><p>${esc(T.sub)}</p></div><div class="lessons">${c.lessons.map((_, i) => {
      const done = lessonDone(S, c.id, i + 1);
      return `<button class="les${done ? ' done' : ''}" data-course="${c.id}" data-l="${i + 1}"><span>${esc(t('lesson', { n: i + 1 }))}</span><b>${esc(T.lessons[i].title)}</b><em>${done ? '✓ ' + esc(t('lessonDone')) : esc(t('practice')) + ' →'}</em></button>`;
    }).join('')}</div>`;
  }).join('');
}

export function openLesson(course, n) {
  const c = courseById(course), T = C('courses.' + course), L = T.lessons[n - 1];
  app.show('lesson');
  $('#lesson').innerHTML = `<button class="ghost" id="lesBack">← ${esc(t('back'))}</button><p class="sub">${esc(T.title)} · ${esc(t('lesson', { n }))}</p><h1>${esc(L.title)}</h1>${L.text.map(x => `<p>${esc(x)}</p>`).join('')}<p class="sub">${esc(t('lessonPass', { p: c.pass }))}</p><button class="big" id="lesGo">${esc(t('practice'))}</button>`;
  $('#lesBack').onclick = () => app.show('home');
  $('#lesGo').onclick = () => startLesson(course, n);
}

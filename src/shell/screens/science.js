// "Science" page (team CT): what research says and what we honestly promise.
import { $, esc } from '../../shared/util.js';
import { C } from '../../shared/i18n.js';
import { SOURCES } from '../sources.js';

export function renderSci() {
  const sc = C('science');
  $('#sci').innerHTML = `<h1>${esc(sc.title)}</h1><div class="scards">${sc.items.map(x => `<article class="sc ${esc(x.v)}"><span class="verd">${esc(sc.verdicts[x.v])}</span><h2>${esc(x.title)}</h2><p>${esc(x.text)}</p>${x.src.length ? `<p class="srcs">${x.src.map(k => `<a href="${esc(SOURCES[k][1])}" target="_blank" rel="noopener noreferrer">${esc(SOURCES[k][0])}</a>`).join('')}</p>` : ''}</article>`).join('')}</div>`;
}

// Shared shell screen helpers (teams DS + AC): segmented controls, toasts, file downloads.
import { h, esc } from '../shared/util.js';

// Segmented control: opts = [[value, label], ...]
export function seg(name, opts, cur) {
  return `<div class="seg" role="group" data-seg="${esc(name)}">${opts.map(([v, lbl]) =>
    `<button type="button" data-v="${esc(v)}" aria-pressed="${String(v) === String(cur)}">${esc(lbl)}</button>`).join('')}</div>`;
}

// Short toast at the bottom of the screen (badges, "copied", errors)
export function toast(text, kind = '') {
  const box = document.getElementById('toasts'); if (!box) return;
  const el = h('div', 'toast' + (kind ? ' toast--' + kind : ''), esc(text));
  box.append(el);
  setTimeout(() => el.classList.add('out'), 3200);
  setTimeout(() => el.remove(), 3700);
}

// Inside the Claude artifact viewer pages cannot download directly: the host's "downloads" capability saves the file
// after the viewer confirms. Elsewhere (file://, hosted site) a plain download link is used.
let hostDownloads = null;
// Set by builds that wrap the page into a native shell (dist/android: "android")
const SHELL = (typeof document !== 'undefined' && document.querySelector('meta[name="zerde-shell"]')?.content) || '';
export function initHostDownloads() {
  try {
    if (window.claude && typeof window.claude.use === 'function') window.claude.use('downloads').then(ns => { hostDownloads = ns; }, () => {});
  } catch (e) { /* not inside the host */ }
}

// Save text as a file. Resolves to 'saved' | 'started' | 'declined' | 'unavailable'.
export async function download(name, text, type = 'text/plain') {
  if (hostDownloads) {
    try { await hostDownloads.save({ filename: name, data: text }); return 'saved'; } catch (e) {
      const code = e && e.code;
      if (code === 'declined' || code === 'rate_limited') return 'declined';
      return 'unavailable'; // the host cannot save here; callers show their fallback
    }
  }
  if (SHELL === 'android') return 'unavailable'; // a WebView without a download handler silently drops the file
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a'); a.href = url; a.download = name; document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
  return 'started';
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* fallback below */ }
  try {
    const ta = h('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.append(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok;
  } catch (e) { return false; }
}

// Two-step "tap again" confirmation for destructive actions
export function armed(btn, sureText, onConfirm, ms = 4000) {
  if (btn.dataset.armed === '1') { btn.dataset.armed = ''; onConfirm(); return; }
  const was = btn.textContent;
  btn.dataset.armed = '1'; btn.textContent = sureText;
  setTimeout(() => { if (btn.isConnected && btn.dataset.armed === '1') { btn.dataset.armed = ''; btn.textContent = was; } }, ms);
}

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

// Download text as a file (works from file:// and from the artifact)
export function download(name, text, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a'); a.href = url; a.download = name; document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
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

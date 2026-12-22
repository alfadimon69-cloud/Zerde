// Progress sync (team ID, task ID-4): pull → merge → push with a revision check.
// Lossless merge rules are in state.js (merge). On a revision conflict — retry, at most 3 times.
import { merge, publicCopy } from '../state.js';

export async function syncProgress(S, server, token) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const got = await server.getProgress(token);
    if (!got.ok) return { ok: false, error: got.error };
    const merged = got.data ? merge(S, got.data) : merge(S, S);
    const put = await server.putProgress(token, publicCopy(merged), got.rev);
    if (put.ok) return { ok: true, state: merged, rev: put.rev };
    if (put.error !== 'conflict') return { ok: false, error: put.error };
  }
  return { ok: false, error: 'conflict' };
}

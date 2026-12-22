// Game registry (team PL). A new game is connected with one import line and one GAME_LIST entry.
// Order matters: "Today's workout" is picked from it (compatibility with v2 — do not reorder without a PL decision).
// visible: false — the game is hidden from the catalog and the daily workout; its progress is kept.
import corsi from './memory/corsi.js';
import digits from './memory/digits.js';
import pairs from './memory/pairs.js';
import changed from './memory/changed.js';
import nback from './memory/nback.js';
import chain from './math/chain.js';
import speed from './math/speed.js';
import make from './math/make.js';
import pct from './math/pct.js';
import schulte from './attention/schulte.js';
import stroop from './attention/stroop.js';
import gonogo from './attention/gonogo.js';
import seq from './logic/seq.js';
import sudoku from './logic/sudoku.js';
import cmp from './math/cmp.js';
import anag from './words/anag.js';
import ufov from './attention/ufov.js';
import sw from './attention/sw.js';
import loci from './memory/loci.js';

export const GAME_LIST = [
  { game: corsi, visible: true },
  { game: digits, visible: true },
  { game: pairs, visible: true },
  { game: changed, visible: true },
  { game: nback, visible: true },
  { game: chain, visible: true },
  { game: speed, visible: true },
  { game: make, visible: true },
  { game: pct, visible: true },
  { game: schulte, visible: true },
  { game: stroop, visible: true },
  { game: gonogo, visible: true },
  { game: seq, visible: true },
  { game: sudoku, visible: true },
  { game: cmp, visible: true },
  { game: anag, visible: true },
  { game: ufov, visible: true },
  { game: sw, visible: true },
  { game: loci, visible: true },
];

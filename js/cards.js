// Cartela (5x5 bingo card) generation + winning-pattern detection.
// Column layout: B 1-15, I 16-30, N 31-45, G 46-60, O 61-75, FREE centre.

import { COLUMNS } from './data.js';
import { mulberry32, shuffle } from './rng.js';

// Deterministic card: the same card number always yields the same cartela,
// exactly like the reference game where board N is fixed forever.
export function generateCard(cardNo) {
  const rnd = mulberry32((cardNo * 2654435761) >>> 0);
  const cols = COLUMNS.map((c) => {
    const pool = [];
    for (let n = c.min; n <= c.max; n++) pool.push(n);
    const count = c.letter === 'N' ? 4 : 5;
    return shuffle(pool, rnd).slice(0, count);
  });
  // N column has a free centre: its four numbers sit in rows 0,1,3,4.
  const grid = [];
  for (let r = 0; r < 5; r++) {
    const row = [];
    for (let ci = 0; ci < 5; ci++) {
      if (ci === 2 && r === 2) row.push(0); // FREE
      else row.push(cols[ci][ci === 2 ? (r < 2 ? r : r - 1) : r]);
    }
    grid.push(row);
  }
  return grid;
}

export function emptyMarks() {
  const m = Array.from({ length: 5 }, () => Array(5).fill(false));
  m[2][2] = true; // free space
  return m;
}

// Returns the list of completed patterns and helper flags.
export function detectPatterns(marks) {
  const lines = [];
  for (let r = 0; r < 5; r++) if (marks[r].every(Boolean)) lines.push(`row-${r}`);
  for (let c = 0; c < 5; c++) if (marks.every((row) => row[c])) lines.push(`col-${c}`);
  if ([0, 1, 2, 3, 4].every((i) => marks[i][i])) lines.push('diag-down');
  if ([0, 1, 2, 3, 4].every((i) => marks[i][4 - i])) lines.push('diag-up');

  const corners = marks[0][0] && marks[0][4] && marks[4][0] && marks[4][4];
  const x = lines.includes('diag-down') && lines.includes('diag-up');
  const plus = marks[2].every(Boolean) && marks.every((row) => row[2]);
  const full = marks.every((row) => row.every(Boolean));

  const completed = [];
  if (lines.length) completed.push('line');
  if (corners) completed.push('corners');
  if (x) completed.push('x');
  if (plus) completed.push('plus');
  if (full) completed.push('full');

  return { lines, corners, x, plus, full, completed, any: completed.length > 0 };
}

// Cells (r,c) that belong to at least one completed pattern — used for highlights.
export function winningCells(marks) {
  const set = new Set();
  const add = (r, c) => set.add(`${r},${c}`);
  for (let r = 0; r < 5; r++) if (marks[r].every(Boolean)) for (let c = 0; c < 5; c++) add(r, c);
  for (let c = 0; c < 5; c++) if (marks.every((row) => row[c])) for (let r = 0; r < 5; r++) add(r, c);
  if ([0, 1, 2, 3, 4].every((i) => marks[i][i])) for (let i = 0; i < 5; i++) add(i, i);
  if ([0, 1, 2, 3, 4].every((i) => marks[i][4 - i])) for (let i = 0; i < 5; i++) add(i, 4 - i);
  if (marks[0][0] && marks[0][4] && marks[4][0] && marks[4][4]) [[0, 0], [0, 4], [4, 0], [4, 4]].forEach(([r, c]) => add(r, c));
  if (marks[2].every(Boolean)) for (let c = 0; c < 5; c++) add(2, c);
  if (marks.every((row) => row[2])) for (let r = 0; r < 5; r++) add(r, 2);
  return set;
}

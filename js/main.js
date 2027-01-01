// Ethio Bingo — main application: screens, game loop, wallet, modals.

import { COLUMNS, COLUMN_BY_NUM, ROOMS, CARD_POOL_SIZE, MAX_CARDS, PATTERNS, BOT_NAMES, BOT_EMOJI, formatBirr, formatBirrShort } from './data.js';
import { generateCard, emptyMarks, detectPatterns, winningCells } from './cards.js';
import { mulberry32, shuffle, randInt, pick, randomSeedString, sha256 } from './rng.js';
import { sfx, speakCall, stopSpeak, setSoundEnabled, setVoiceEnabled, ensureAudio } from './audio.js';
import { loadState, saveState, addHistory } from './store.js';
import { $, $$, toast, openModal, closeModal, isModalOpen, confettiBurst, mmss, escapeHtml } from './ui.js';

const CARD_WAIT = 20;   // seconds to pick cartelas
const ROUND_WAIT = 12;  // seconds before calls start once a round begins

const S = loadState();
S.screen = 'lobby';
S.room = null;
S.selected = [];
S.cardTimer = null;
S.cardLeft = CARD_WAIT;
S.lobbyTimer = null;
S.round = null;
S.mbCells = {};

const save = () => saveState(S);

/* ============================================================
   Navigation
   ============================================================ */
function showScreen(name) {
  S.screen = name;
  $$('.screen').forEach((s) => s.classList.toggle('active', s.id === `screen-${name}`));
  window.scrollTo({ top: 0 });
  if (name !== 'game') stopRoundTimers();
  if (name !== 'cards') stopCardTimer();
  if (name === 'lobby') startLobbyTimers();
  else stopLobbyTimers();
}

function stopRoundTimers() {
  const R = S.round;
  if (!R) return;
  clearTimeout(R.waitTimer);
  clearTimeout(R.callTimer);
  clearTimeout(R.joinTimer);
  clearTimeout(R.autoClaimTimer);
  R.waitTimer = R.callTimer = R.joinTimer = R.autoClaimTimer = null;
}

function stopCardTimer() {
  if (S.cardTimer) { clearInterval(S.cardTimer); S.cardTimer = null; }
}

/* ============================================================
   Header / balance
   ============================================================ */
function renderBalance(flash = false) {
  $('#balance-val').textContent = formatBirr(S.balance);
  if (flash) {
    const pill = $('#balance-pill');
    pill.classList.remove('flash');
    void pill.offsetWidth;
    pill.classList.add('flash');
  }
}

/* ============================================================
   Lobby
   ============================================================ */
let roomTimers = [];

function startLobbyTimers() {
  stopLobbyTimers();
  roomTimers = ROOMS.map(() => ({ t: Math.floor(Math.random() * 47) + 12 }));
  S.lobbyTimer = setInterval(() => {
    $$('#room-list [data-timer]').forEach((el) => {
      const i = +el.dataset.timer;
      roomTimers[i].t -= 1;
      if (roomTimers[i].t <= 0) roomTimers[i].t = Math.floor(Math.random() * 45) + 15;
      el.textContent = `0:${String(roomTimers[i].t).padStart(2, '0')}`;
    });
  }, 1000);
}
function stopLobbyTimers() {
  if (S.lobbyTimer) { clearInterval(S.lobbyTimer); S.lobbyTimer = null; }
}

function renderRooms() {
  const list = $('#room-list');
  list.innerHTML = ROOMS.map((r, i) => {
    const win = r.active * r.stake;
    return `
      <button class="room-row" data-room="${i}">
        <span class="c-bonus"><span class="bonus-badge">${r.bonus}</span></span>
        <span class="c-stake stake">${r.stake} birr</span>
        <span class="c-active active"><span class="dot"></span>${r.active} <span class="timer" data-timer="${i}">0:23</span></span>
        <span class="c-win win">${win} Birr</span>
        <span class="c-join"><span class="join-btn">Join ›</span></span>
      </button>`;
  }).join('');
}

function joinRoom(i) {
  ensureAudio();
  sfx.click();
  S.room = ROOMS[i];
  S.selected = [];
  S.cardLeft = CARD_WAIT;
  showScreen('cards');
  renderCardPicker();
  startCardTimer();
}

/* ============================================================
   Card picker
   ============================================================ */
function renderCardPicker() {
  $('#per-card-label').textContent = `${S.room.stake} Birr Per Card`;
  $('#play-cost').textContent = S.selected.length * S.room.stake;
  const grid = $('#card-grid');
  // deterministic "taken" cards so the pool feels alive
  const rnd = mulberry32((S.room.stake * 7919) >>> 0);
  const taken = new Set();
  for (let n = 1; n <= CARD_POOL_SIZE; n++) if (rnd() < 0.07) taken.add(n);

  grid.innerHTML = '';
  for (let n = 1; n <= CARD_POOL_SIZE; n++) {
    const b = document.createElement('button');
    b.className = 'card-cell' + (taken.has(n) ? ' taken' : '') + (S.selected.includes(n) ? ' sel' : '');
    b.textContent = n;
    b.disabled = taken.has(n);
    b.addEventListener('click', () => toggleCard(n));
    grid.appendChild(b);
  }
  updateSelBar();
}

function toggleCard(n) {
  ensureAudio();
  const idx = S.selected.indexOf(n);
  if (idx >= 0) {
    S.selected.splice(idx, 1);
    S.balance += S.room.stake;
    addHistory(S, 'refund', S.room.stake, `Cartela #${n} released`);
    sfx.deselect();
  } else {
    if (S.selected.length >= MAX_CARDS) { toast(`Maximum ${MAX_CARDS} cartelas per round`, 'err'); sfx.error(); return; }
    if (S.balance < S.room.stake) { toast('Not enough balance for this cartela', 'err'); sfx.error(); return; }
    S.selected.push(n);
    S.balance -= S.room.stake;
    addHistory(S, 'stake', -S.room.stake, `Cartela #${n}`);
    sfx.select();
  }
  save();
  renderBalance();
  // refresh cell classes without rebuilding (keeps scroll)
  $$('#card-grid .card-cell').forEach((el) => {
    const num = +el.textContent;
    el.classList.toggle('sel', S.selected.includes(num));
  });
  updateSelBar();
}

function updateSelBar() {
  $('#sel-count').textContent = S.selected.length;
  $('#sel-total').textContent = `${S.selected.length * S.room.stake} birr`;
  $('#play-cost').textContent = S.selected.length * S.room.stake;
  $('#btn-play').disabled = S.selected.length === 0;
}

function startCardTimer() {
  stopCardTimer();
  S.cardLeft = CARD_WAIT;
  renderCardCountdown();
  S.cardTimer = setInterval(() => {
    S.cardLeft -= 1;
    renderCardCountdown();
    if (S.cardLeft <= 0) {
      stopCardTimer();
      if (S.selected.length > 0) {
        toast('Round starting…', 'gold');
        startRound();
      } else {
        S.cardLeft = CARD_WAIT;
        renderCardCountdown();
        startCardTimer();
      }
    }
  }, 1000);
}

function renderCardCountdown() {
  const el = $('#cards-countdown');
  el.textContent = mmss(S.cardLeft);
  el.classList.toggle('low', S.cardLeft <= 5);
}

function renderCardPickerSelection() {
  $$('#card-grid .card-cell').forEach((el) => {
    const num = +el.textContent;
    el.classList.toggle('sel', S.selected.includes(num));
  });
  updateSelBar();
}

/* ============================================================
   Round lifecycle
   ============================================================ */
function startRound() {
  stopCardTimer();
  const stake = S.room.stake;
  const seed = randomSeedString();
  const id = Date.now().toString(36).toUpperCase();
  const seedHash = sha256(`${seed}:${id}`);

  const rnd = mulberry32((Math.random() * 2 ** 32) >>> 0);
  const deck = shuffle(Array.from({ length: 75 }, (_, i) => i + 1), rnd);

  const botCount = randInt(rnd, 8, 20);
  const names = shuffle(BOT_NAMES, rnd).slice(0, botCount);
  const bots = names.map((name) => ({
    name,
    emoji: pick(rnd, BOT_EMOJI),
    cardNo: randInt(rnd, 1, CARD_POOL_SIZE),
  }));

  const cards = S.selected.map((no) => ({
    no,
    grid: generateCard(no),
    marks: emptyMarks(),
    patterns: {},
    winCells: new Set(),
    claimed: false,
    cells: [],
  }));

  const seats = cards.length + bots.length;
  S.round = {
    id, seed, seedHash, deck, pos: 0, called: [], current: null,
    status: 'waiting', waitLeft: ROUND_WAIT,
    stake, seats, bots, cards,
    pot: seats * stake,
    players: [],
    joined: 0,
    assistedUsed: false,
  };

  // build players list (you + bots as they join)
  S.round.players = [
    { name: `${S.settings.playerName} (You)`, emoji: '🙂', me: true, cards: cards.map((c) => c.no) },
  ];

  showScreen('game');
  buildGameDom();
  renderBalance();
  updateStats();
  renderRecentCalls();
  renderPlayers();
  $('#fairness').textContent = `seed ${seedHash.slice(0, 16)}…`;
  $('#round-id').textContent = `Round #${id.slice(-4)}`;
  toast(`Round started · ${seats} players · pot ${formatBirrShort(S.round.pot)}`, 'gold');

  // waiting countdown
  S.round.waitTimer = setInterval(() => {
    S.round.waitLeft -= 1;
    if (S.round.waitLeft <= 0) {
      clearInterval(S.round.waitTimer);
      S.round.waitTimer = null;
      startCalling();
    } else {
      $('#cur-num').textContent = `starts in ${mmss(S.round.waitLeft)}`;
      $('#cur-ball').textContent = mmss(S.round.waitLeft);
      $('#cur-letter').textContent = '⏱';
    }
  }, 1000);

  // bots join gradually
  scheduleBotJoin();
}

function scheduleBotJoin() {
  const R = S.round;
  if (!R) return;
  if (R.joined >= R.bots.length) return;
  R.joinTimer = setTimeout(() => {
    const b = R.bots[R.joined++];
    R.players.push(b);
    renderPlayers();
    updateStats();
    scheduleBotJoin();
  }, randInt(Math.random, 500, 1400));
}

function startCalling() {
  const R = S.round;
  if (!R) return;
  R.status = 'calling';
  R.callTimer = setTimeout(callNext, 700);
}

function drawNumber() {
  const R = S.round;
  // Assisted draw: after 20 calls, sometimes steer towards the player's cartelas
  // (mirrors how the commercial game paces a round to a satisfying finish).
  if (S.settings.assisted && R.called.length >= 20 && Math.random() < 0.5) {
    const remaining = R.deck.slice(R.pos);
    const mine = new Set();
    R.cards.forEach((c) => c.grid.flat().forEach((n) => n && mine.add(n)));
    const candidates = remaining.filter((n) => mine.has(n) && !R.called.includes(n));
    if (candidates.length) {
      const num = pick(Math.random, candidates);
      R.deck.splice(R.deck.indexOf(num), 1);
      R.assistedUsed = true;
      return num;
    }
  }
  return R.deck[R.pos++];
}

function callNext() {
  const R = S.round;
  if (!R || R.status !== 'calling') return;
  if (R.pos >= R.deck.length || R.called.length >= 75) {
    endNoWinner();
    return;
  }
  const num = drawNumber();
  R.current = num;
  R.called.push(num);

  sfx.call();
  speakCall(num, S.settings.lang);

  // master board
  const cell = S.mbCells[num];
  if (cell) {
    cell.classList.add('called');
    $$('.mb-cell.current').forEach((c) => c.classList.remove('current'));
    cell.classList.add('current');
  }
  renderRecentCalls();
  updateStats();

  // auto-daub
  const hit = [];
  R.cards.forEach((card) => {
    card.grid.forEach((row, r) => row.forEach((n, c) => {
      if (n === num) {
        card.marks[r][c] = true;
        hit.push({ card, r, c });
      }
    }));
  });
  if (S.settings.auto && hit.length) {
    sfx.dab();
    hit.forEach(({ card, r, c }) => {
      const el = card.cells[r] && card.cells[r][c];
      if (el) { el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 420); }
    });
  }
  refreshPlayerCards();
  updateBingoReady();

  R.callTimer = setTimeout(callNext, S.settings.callInterval * 1000);
}

function updateBingoReady() {
  const R = S.round;
  if (!R) return;
  let ready = false;
  R.cards.forEach((card) => {
    card.patterns = detectPatterns(card.marks);
    card.winCells = winningCells(card.marks);
    if (card.patterns.any && !card.claimed) ready = true;
  });
  const btn = $('#btn-bingo');
  btn.disabled = !ready;
  btn.classList.toggle('ready', ready);
  refreshPlayerCards();

  if (ready && S.settings.auto && !R.autoClaimTimer) {
    R.autoClaimTimer = setTimeout(() => {
      R.autoClaimTimer = null;
      claimBingo(true);
    }, 900);
  }
}

/* ============================================================
   Game DOM
   ============================================================ */
function buildGameDom() {
  const R = S.round;
  // master board
  const mb = $('#master-board');
  mb.innerHTML = '';
  S.mbCells = {};
  COLUMNS.forEach((col) => {
    const colEl = document.createElement('div');
    colEl.className = 'mb-col';
    let html = `<div class="mb-head">${col.letter}</div>`;
    for (let n = col.min; n <= col.max; n++) html += `<div class="mb-cell" data-n="${n}">${n}</div>`;
    colEl.innerHTML = html;
    mb.appendChild(colEl);
    colEl.querySelectorAll('.mb-cell').forEach((c) => { S.mbCells[+c.dataset.n] = c; });
  });

  // player cards
  const wrap = $('#player-cards');
  wrap.innerHTML = '';
  R.cards.forEach((card, idx) => {
    const el = document.createElement('div');
    el.className = 'pcard';
    let cells = '';
    card.grid.forEach((row, r) => row.forEach((n, c) => {
      if (n === 0) cells += `<div class="pc free" data-r="${r}" data-c="${c}">FREE</div>`;
      else cells += `<div class="pc" data-r="${r}" data-c="${c}" data-n="${n}">${n}</div>`;
    }));
    el.innerHTML = `
      <div class="pcard-head">
        <span class="pcard-title">CARTELA</span>
        <span class="pcard-no">Card No. ${card.no}</span>
      </div>
      <div class="pcard-letters">${COLUMNS.map((c) => `<span>${c.letter}</span>`).join('')}</div>
      <div class="pcard-cells">${cells}</div>
      <div class="win-tag" hidden>✓ BINGO</div>`;
    wrap.appendChild(el);

    card.cells = [];
    el.querySelectorAll('.pc').forEach((pc) => {
      const r = +pc.dataset.r, c = +pc.dataset.c;
      (card.cells[r] = card.cells[r] || [])[c] = pc;
      pc.addEventListener('click', () => toggleMark(card, r, c));
    });
  });
  refreshPlayerCards();
}

function toggleMark(card, r, c) {
  ensureAudio();
  if (S.round.status !== 'calling' && S.round.status !== 'waiting') return;
  const n = card.grid[r][c];
  if (n === 0) return;
  card.marks[r][c] = !card.marks[r][c];
  if (card.marks[r][c]) sfx.dab();
  refreshPlayerCards();
  updateBingoReady();
}

function refreshPlayerCards() {
  const R = S.round;
  if (!R) return;
  R.cards.forEach((card) => {
    card.grid.forEach((row, r) => row.forEach((n, c) => {
      const el = card.cells[r] && card.cells[r][c];
      if (!el) return;
      el.classList.toggle('marked', !!card.marks[r][c] && n !== 0);
      el.classList.toggle('win', card.winCells.has(`${r},${c}`));
    }));
    const tag = card.patterns.any && !card.claimed;
    const wt = card.cells[0] && card.cells[0][0] && card.cells[0][0].closest('.pcard').querySelector('.win-tag');
    if (wt) wt.hidden = !tag;
  });
}

function renderRecentCalls() {
  const R = S.round;
  const wrap = $('#recent-calls');
  const last = R ? R.called.slice(-6) : [];
  let html = '';
  for (let i = 0; i < 6; i++) {
    const n = last[i];
    if (n == null) html += `<span class="rc empty">•</span>`;
    else {
      const col = COLUMN_BY_NUM[n];
      html += `<span class="rc ${col.color}" title="${col.letter} ${n}">${n}</span>`;
    }
  }
  wrap.innerHTML = html;

  const ball = $('#cur-ball');
  const letter = $('#cur-letter');
  const num = $('#cur-num');
  if (R && R.current != null) {
    const col = COLUMN_BY_NUM[R.current];
    ball.textContent = R.current;
    ball.style.background = `radial-gradient(circle at 32% 28%, #fff, ${colColor(col.letter)} 60%, ${colColor(col.letter)})`;
    letter.textContent = col.letter;
    letter.style.color = colColor(col.letter);
    num.textContent = `ball ${R.called.length} of 75`;
    ball.classList.remove('pop');
    void ball.offsetWidth;
    ball.classList.add('pop');
  } else {
    ball.textContent = '–';
    ball.style.background = '';
    letter.textContent = '•';
    letter.style.color = '';
    num.textContent = R && R.status === 'waiting' ? `starts in ${mmss(R.waitLeft)}` : '–';
  }
}

function colColor(letter) {
  return { B: '#4aa3ff', I: '#ff6b6b', N: '#f5c542', G: '#2fd07a', O: '#b07cff' }[letter] || '#c9d6e6';
}

function updateStats() {
  const R = S.round;
  if (!R) return;
  $('#stat-derash').textContent = formatBirrShort(S.derash);
  $('#stat-players').textContent = R.players.length;
  $('#stat-stake').textContent = R.stake;
  $('#stat-call').textContent = `${R.called.length}/75`;
  const autoBtn = $('#btn-auto');
  autoBtn.classList.toggle('on', S.settings.auto);
  autoBtn.classList.toggle('off', !S.settings.auto);
  $('#auto-state').textContent = S.settings.auto ? 'ON' : 'OFF';
}

function renderPlayers() {
  const R = S.round;
  if (!R) return;
  const list = R.players.map((p) => {
    const cards = p.cards ? p.cards.join(', ') : `No. ${p.cardNo}`;
    return `<div class="pl-row${p.me ? ' me' : ''}">
      <div class="pl-ava">${p.emoji}</div>
      <div class="pl-name">${escapeHtml(p.name)}</div>
      <div class="pl-card">${cards}</div>
    </div>`;
  }).join('');
  R.playersListHtml = list;
}

/* ============================================================
   Claiming / results
   ============================================================ */
function claimBingo(auto = false) {
  const R = S.round;
  if (!R) return;
  clearTimeout(R.autoClaimTimer);
  R.autoClaimTimer = null;

  const calledSet = new Set(R.called);
  let winner = null;
  R.cards.forEach((card) => {
    // sanitise: only marks on numbers that were really called count
    const clean = card.marks.map((row, r) => row.map((m, c) => m && card.grid[r][c] !== 0 && calledSet.has(card.grid[r][c])));
    clean[2][2] = true;
    const pat = detectPatterns(clean);
    if (pat.any && !card.claimed) { winner = { card, pat, clean }; card.claimed = true; }
  });

  if (!winner) {
    sfx.error();
    toast(auto ? 'No complete pattern yet' : 'No completed pattern on your cartela', 'err');
    updateBingoReady();
    return;
  }

  const patternKey = winner.pat.full ? 'full' : winner.pat.completed[0];
  const label = (PATTERNS.find((p) => p.key === patternKey) || PATTERNS[0]);
  let payout = R.pot;
  let derashWin = 0;
  if (patternKey === 'full') {
    derashWin = Math.round(S.derash);
    S.derash = 0;
  }
  S.balance += payout + derashWin;
  addHistory(S, 'win', payout + derashWin, `BINGO ${label.en} · Round #${R.id.slice(-4)}`);
  if (derashWin) addHistory(S, 'derash', derashWin, 'Full House derash jackpot');
  save();
  renderBalance(true);
  stopRoundTimers();
  stopSpeak();
  sfx.win();
  confettiBurst();
  showResult({
    win: true,
    title: 'BINGO!',
    amount: payout,
    derash: derashWin,
    pattern: label,
    all: winner.pat.completed,
    round: R,
  });
}

function endNoWinner() {
  const R = S.round;
  if (!R) return;
  stopRoundTimers();
  stopSpeak();
  const refund = R.stake * R.cards.length;
  S.balance += refund;
  addHistory(S, 'refund', refund, `Round #${R.id.slice(-4)} · no bingo, stakes refunded`);
  save();
  renderBalance(true);
  sfx.lose();
  showResult({ win: false, title: 'No Bingo', refund, round: R });
}

function showResult(res) {
  const R = res.round;
  const patterns = (res.all || []).map((k) => {
    const p = PATTERNS.find((x) => x.key === k);
    return p ? `<span>${p.en} · ${p.am}</span>` : '';
  }).join('');
  const html = `
    <button class="close-x" data-close>✕</button>
    <div class="result-emoji">${res.win ? '🎉' : '😔'}</div>
    <div class="result-title ${res.win ? 'win' : 'lose'}">${res.title}</div>
    ${res.win
      ? `<div class="result-amt">+${formatBirr(res.amount)}</div>
         ${res.derash ? `<div class="result-sub">Full House derash jackpot: <b style="color:var(--gold-2)">+${formatBirr(res.derash)}</b></div>` : ''}
         <div class="result-pattern">${patterns}</div>`
      : `<div class="result-sub">All 75 numbers were called with no winner.</div>
         <div class="result-amt" style="color:var(--green)">+${formatBirr(res.refund)} refunded</div>`}
    <div class="result-sub" style="margin-top:12px">New balance: <b style="color:var(--gold-2)">${formatBirr(S.balance)}</b></div>
    <div class="result-sub" style="font-size:11px;opacity:.8">Round #${R.id.slice(-4)} · seed ${R.seed}<br>hash ${R.seedHash.slice(0, 24)}…</div>
    <div class="modal-actions">
      <button class="btn ghost" data-close>Close</button>
      <button class="btn primary" id="btn-again">Play again</button>
    </div>`;
  openModal(html);
  $('#btn-again').addEventListener('click', () => {
    closeModal();
    S.round = null;
    showScreen('lobby');
    renderRooms();
  });
}

function leaveRound() {
  const R = S.round;
  if (!R) { showScreen('lobby'); return; }
  const inProgress = R.status !== 'ended';
  if (inProgress) {
    // stakes are forfeited when leaving mid-round (as in the real game)
    toast('Left the round · stake forfeited to the pot', 'err');
  }
  stopRoundTimers();
  stopSpeak();
  S.round = null;
  closeModal();
  showScreen('lobby');
  renderRooms();
}

/* ============================================================
   Modals
   ============================================================ */
function renderWallet() {
  const rows = S.history.length ? S.history.map((h) => {
    const sign = h.amount >= 0 ? 'plus' : 'minus';
    const d = new Date(h.at);
    const when = isNaN(d) ? '' : d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    return `<div class="hist-row">
      <div><div>${escapeHtml(h.note || h.type)}</div><div class="h-meta">${when}</div></div>
      <div class="h-amt ${sign}">${h.amount >= 0 ? '+' : ''}${formatBirr(h.amount)}</div>
    </div>`;
  }).join('') : '<p>No transactions yet.</p>';

  openModal(`
    <button class="close-x" data-close>✕</button>
    <h2>👛 Wallet</h2>
    <div class="wal-balance">
      <div class="lbl">Demo balance</div>
      <div class="amt">${formatBirr(S.balance)}</div>
    </div>
    <div class="wal-derash">Derash jackpot: <b>${formatBirr(S.derash)}</b> · won with a Full House</div>
    <div class="modal-actions" style="margin-top:4px">
      <button class="btn ghost" id="btn-topup">＋ Top up 1,000</button>
    </div>
    <h3>History</h3>
    <div style="max-height:220px;overflow:auto">${rows}</div>
  `);
  $('#btn-topup').addEventListener('click', () => {
    S.balance += 1000;
    addHistory(S, 'topup', 1000, 'Demo top-up');
    save(); renderBalance(true);
    closeModal(); renderWallet();
    toast('Balance topped up +1,000 birr', 'gold');
  });
}

function renderSettings() {
  const st = S.settings;
  openModal(`
    <button class="close-x" data-close>✕</button>
    <h2>⚙️ Settings</h2>
    <div class="set-row">
      <div><div class="s-lbl">Sound effects</div><div class="s-sub">Ball calls, dabs and wins</div></div>
      <button class="switch ${st.sound ? 'on' : ''}" data-set="sound" role="switch" aria-checked="${st.sound}"></button>
    </div>
    <div class="set-row">
      <div><div class="s-lbl">Caller voice</div><div class="s-sub">Spoken ball calls (Amharic or English)</div></div>
      <button class="switch ${st.voice ? 'on' : ''}" data-set="voice" role="switch" aria-checked="${st.voice}"></button>
    </div>
    <div class="set-row">
      <div><div class="s-lbl">Auto-daub</div><div class="s-sub">Mark called numbers automatically</div></div>
      <button class="switch ${st.auto ? 'on' : ''}" data-set="auto" role="switch" aria-checked="${st.auto}"></button>
    </div>
    <div class="set-row">
      <div><div class="s-lbl">Assisted draw</div><div class="s-sub">Pace the round towards a satisfying finish</div></div>
      <button class="switch ${st.assisted ? 'on' : ''}" data-set="assisted" role="switch" aria-checked="${st.assisted}"></button>
    </div>
    <div class="set-row">
      <div><div class="s-lbl">Caller language</div><div class="s-sub">Voice only</div></div>
      <div class="seg" data-seg="lang">
        <button class="${st.lang === 'am' ? 'on' : ''}" data-val="am">አማ</button>
        <button class="${st.lang === 'en' ? 'on' : ''}" data-val="en">EN</button>
      </div>
    </div>
    <div class="set-row">
      <div><div class="s-lbl">Call speed</div><div class="s-sub">Seconds between balls</div></div>
      <div class="seg" data-seg="callInterval">
        <button class="${st.callInterval === 1.5 ? 'on' : ''}" data-val="1.5">1.5s</button>
        <button class="${st.callInterval === 2.5 ? 'on' : ''}" data-val="2.5">2.5s</button>
        <button class="${st.callInterval === 4 ? 'on' : ''}" data-val="4">4s</button>
      </div>
    </div>
    <div class="set-row">
      <div><div class="s-lbl">Player name</div><div class="s-sub">Shown in the players list</div></div>
      <input id="inp-name" value="${escapeHtml(st.playerName)}" style="background:#0c1a2e;border:1px solid var(--line);color:var(--txt);border-radius:9px;padding:8px 10px;width:120px;text-align:right" />
    </div>
    <div class="modal-actions">
      <button class="btn ghost" id="btn-reset">Reset demo data</button>
      <button class="btn primary" data-close>Done</button>
    </div>
  `);

  $$('#modal .switch').forEach((sw) => {
    sw.addEventListener('click', () => {
      const key = sw.dataset.set;
      S.settings[key] = !S.settings[key];
      sw.classList.toggle('on', S.settings[key]);
      sw.setAttribute('aria-checked', S.settings[key]);
      applySettings();
      save();
      sfx.click();
    });
  });
  $$('#modal .seg').forEach((seg) => {
    seg.querySelectorAll('button').forEach((b) => {
      b.addEventListener('click', () => {
        const key = seg.dataset.seg;
        S.settings[key] = key === 'callInterval' ? +b.dataset.val : b.dataset.val;
        seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
        applySettings();
        save();
        sfx.click();
      });
    });
  });
  $('#inp-name').addEventListener('change', (e) => {
    S.settings.playerName = e.target.value.trim() || 'ተጫዋች';
    save();
    toast('Player name updated');
  });
  $('#btn-reset').addEventListener('click', () => {
    if (!confirm('Reset balance, derash and history?')) return;
    S.balance = 1000; S.derash = 1232; S.history = [];
    save(); renderBalance(true);
    closeModal(); renderSettings();
    toast('Demo data reset');
  });
}

function applySettings() {
  setSoundEnabled(S.settings.sound);
  setVoiceEnabled(S.settings.voice);
}

function renderHowTo() {
  openModal(`
    <button class="close-x" data-close>✕</button>
    <h2>📖 How to play</h2>
    <p>Ethio Bingo is live <b>US-75 ball bingo</b> (ኢትዮ ቢንጎ). Pick a stake, choose your cartela(s), watch the balls and mark your numbers. First completed pattern wins the pot.</p>
    <div class="rule-row"><div class="rule-ico">1️⃣</div><div><b>Choose a stake</b><p>Rooms from 10 to 300 birr. Possible win = players × stake.</p></div></div>
    <div class="rule-row"><div class="rule-ico">2️⃣</div><div><b>Pick your cartela</b><p>Each 5×5 card costs the stake. B 1–15 · I 16–30 · N 31–45 · G 46–60 · O 61–75, with a FREE centre. Up to 4 cards.</p></div></div>
    <div class="rule-row"><div class="rule-ico">3️⃣</div><div><b>Watch the draw</b><p>Balls are drawn live. Tap numbers to daub them, or leave Auto ON to daub for you.</p></div></div>
    <div class="rule-row"><div class="rule-ico">4️⃣</div><div><b>Claim BINGO</b><p>Complete a pattern and press BINGO! before anyone else. In Auto mode it claims for you.</p></div></div>
    <h3>Winning patterns</h3>
    <div class="pattern-grid">
      <div class="pattern-card"><div class="mini-grid">${miniPattern('line')}</div><div class="pname">Single Line</div><div class="pname-am">መስመር</div></div>
      <div class="pattern-card"><div class="mini-grid">${miniPattern('corners')}</div><div class="pname">Four Corners</div><div class="pname-am">አራት ማዕዘን</div></div>
      <div class="pattern-card"><div class="mini-grid">${miniPattern('x')}</div><div class="pname">Letter X</div><div class="pname-am">ኤክስ</div></div>
      <div class="pattern-card"><div class="mini-grid">${miniPattern('plus')}</div><div class="pname">Plus</div><div class="pname-am">ፒስ</div></div>
    </div>
    <p style="margin-top:10px">🏆 <b>Full House</b> (all 25 cells) also wins the <b>Derash</b> jackpot.</p>
    <p>⚠️ If all 75 balls are called with no bingo, every stake is refunded. Leaving a round early forfeits your stake.</p>
    <div class="modal-actions"><button class="btn primary" data-close>Got it</button></div>
  `);
}

function miniPattern(key) {
  const on = Array.from({ length: 25 }, () => false);
  const set = (r, c) => { on[r * 5 + c] = true; };
  if (key === 'line') for (let c = 0; c < 5; c++) set(2, c);
  if (key === 'corners') [[0, 0], [0, 4], [4, 0], [4, 4]].forEach(([r, c]) => set(r, c));
  if (key === 'x') for (let i = 0; i < 5; i++) { set(i, i); set(i, 4 - i); }
  if (key === 'plus') { for (let c = 0; c < 5; c++) set(2, c); for (let r = 0; r < 5; r++) set(r, 2); }
  return on.map((v, i) => `<i class="${v ? 'on' : ''} ${i === 12 ? 'free' : ''}"></i>`).join('');
}

function renderPlayersModal() {
  const R = S.round;
  const list = R && R.playersListHtml ? R.playersListHtml : '<p>No round in progress.</p>';
  openModal(`
    <button class="close-x" data-close>✕</button>
    <h2>👥 Players</h2>
    <p id="pl-count">${R ? `${R.players.length} seated · pot ${formatBirrShort(R.pot)}` : ''}</p>
    <div style="max-height:50vh;overflow:auto">${list}</div>
    <div class="modal-actions"><button class="btn primary" data-close>Close</button></div>
  `);
}

function renderPatterns() {
  openModal(`
    <button class="close-x" data-close>✕</button>
    <h2>🎯 Winning patterns</h2>
    <p>Complete any one of these on a cartela and press BINGO! A Full House also takes the Derash jackpot.</p>
    <div class="pattern-grid">
      <div class="pattern-card"><div class="mini-grid">${miniPattern('line')}</div><div class="pname">Single Line</div><div class="pname-am">መስመር</div></div>
      <div class="pattern-card"><div class="mini-grid">${miniPattern('corners')}</div><div class="pname">Four Corners</div><div class="pname-am">አራት ማዕዘን</div></div>
      <div class="pattern-card"><div class="mini-grid">${miniPattern('x')}</div><div class="pname">Letter X</div><div class="pname-am">ኤክስ</div></div>
      <div class="pattern-card"><div class="mini-grid">${miniPattern('plus')}</div><div class="pname">Plus</div><div class="pname-am">ፒስ</div></div>
    </div>
    <div class="modal-actions"><button class="btn primary" data-close>Close</button></div>
  `);
}

/* ============================================================
   Drawer
   ============================================================ */
function renderDrawer() {
  const nav = $$('#drawer .drawer-nav button');
  nav.forEach((b) => (b.style.display = ''));
  let leave = $('#drawer .btn-leave');
  if (S.round) {
    if (!leave) {
      leave = document.createElement('button');
      leave.className = 'btn-leave';
      leave.dataset.action = 'leave';
      leave.textContent = '🚪 Leave round';
      $('#drawer .drawer-nav').appendChild(leave);
    }
  } else if (leave) leave.remove();
}

function openDrawer() {
  renderDrawer();
  $('#drawer').classList.add('open');
  $('#drawer').setAttribute('aria-hidden', 'false');
  $('#drawer-overlay').classList.add('open');
}
function closeDrawer() {
  $('#drawer').classList.remove('open');
  $('#drawer').setAttribute('aria-hidden', 'true');
  $('#drawer-overlay').classList.remove('open');
}

/* ============================================================
   Wiring
   ============================================================ */
function wire() {
  $('#btn-menu').addEventListener('click', () => { ensureAudio(); sfx.click(); openDrawer(); });
  $('#drawer-overlay').addEventListener('click', closeDrawer);
  $('#balance-pill').addEventListener('click', () => { sfx.click(); renderWallet(); });
  $('#btn-howto').addEventListener('click', () => { sfx.click(); renderHowTo(); });
  $('#btn-rules-patterns').addEventListener('click', () => { sfx.click(); renderPatterns(); });
  $('#btn-cards-back').addEventListener('click', () => {
    sfx.click();
    // refund selected cartelas
    if (S.selected.length) {
      const refund = S.selected.length * S.room.stake;
      S.balance += refund;
      addHistory(S, 'refund', refund, 'Cartelas released');
      S.selected = [];
      save(); renderBalance(true);
    }
    stopCardTimer();
    showScreen('lobby');
    renderRooms();
  });
  $('#btn-random').addEventListener('click', () => {
    ensureAudio();
    // refund current selection
    const refund = S.selected.length * S.room.stake;
    if (refund) { S.balance += refund; addHistory(S, 'refund', refund, 'Cartelas released'); }
    const cells = $$('#card-grid .card-cell:not(.taken)');
    const nums = shuffle(cells.map((el) => +el.textContent), Math.random);
    const maxAfford = Math.max(0, Math.floor(S.balance / S.room.stake));
    const want = Math.min(MAX_CARDS, Math.max(1, maxAfford));
    S.selected = nums.slice(0, want);
    S.balance -= S.selected.length * S.room.stake;
    S.selected.forEach((n, i) => addHistory(S, 'stake', -S.room.stake, `Cartela #${n}`));
    save(); renderBalance();
    renderCardPickerSelection();
    sfx.select();
  });
  $('#btn-clear').addEventListener('click', () => {
    ensureAudio();
    const refund = S.selected.length * S.room.stake;
    if (refund) { S.balance += refund; addHistory(S, 'refund', refund, 'Cartelas released'); }
    S.selected = [];
    save(); renderBalance();
    renderCardPickerSelection();
    sfx.deselect();
  });
  $('#btn-play').addEventListener('click', () => {
    if (!S.selected.length) return;
    ensureAudio();
    startRound();
  });

  $('#btn-auto').addEventListener('click', () => {
    S.settings.auto = !S.settings.auto;
    applySettings(); save(); updateStats();
    toast(`Auto-daub ${S.settings.auto ? 'ON' : 'OFF'}`);
    sfx.click();
    if (S.settings.auto) updateBingoReady();
  });
  $('#btn-bingo').addEventListener('click', () => claimBingo(false));
  $('#btn-leave').addEventListener('click', () => { sfx.click(); leaveRound(); });

  // drawer nav
  $('#drawer .drawer-nav').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const action = b.dataset.action;
    closeDrawer();
    if (action === 'howto') renderHowTo();
    else if (action === 'wallet') renderWallet();
    else if (action === 'players') renderPlayersModal();
    else if (action === 'settings') renderSettings();
    else if (action === 'leave') leaveRound();
  });

  // modal overlay: close on backdrop click or [data-close]
  $('#modal-overlay').addEventListener('click', (e) => {
    if (e.target === e.currentTarget || e.target.closest('[data-close]')) closeModal();
  });

  // room list (delegated)
  $('#room-list').addEventListener('click', (e) => {
    const row = e.target.closest('.room-row');
    if (row) joinRoom(+row.dataset.room);
  });

  // first gesture unlocks audio
  document.addEventListener('pointerdown', ensureAudio, { once: true });
}

/* ============================================================
   Boot
   ============================================================ */
function boot() {
  applySettings();
  renderBalance();
  renderRooms();
  wire();
  showScreen('lobby');
}

boot();

// Expose a small handle for debugging and automated tests.
window.EthioBingo = { state: S, showScreen, renderRooms, version: '1.0.0' };

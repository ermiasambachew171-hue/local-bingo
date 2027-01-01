// Local persistence: demo wallet, derash jackpot, settings, history.

const KEY = 'ethio-bingo-v1';

const DEFAULTS = {
  balance: 1000,
  derash: 1232,
  history: [],
  settings: {
    sound: true,
    voice: false,
    auto: true,
    assisted: true,
    lang: 'am',
    callInterval: 2.5,
    waitTime: 15,
    playerName: 'ተጫዋች',
  },
};

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(DEFAULTS);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULTS),
      ...parsed,
      settings: { ...DEFAULTS.settings, ...(parsed.settings || {}) },
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 40) : [],
    };
  } catch {
    return structuredClone(DEFAULTS);
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        balance: state.balance,
        derash: state.derash,
        history: state.history.slice(0, 40),
        settings: state.settings,
      })
    );
  } catch {
    /* storage unavailable */
  }
}

export function addHistory(state, type, amount, note) {
  state.history.unshift({
    type,
    amount: Math.round(amount * 100) / 100,
    note: note || '',
    at: new Date().toISOString(),
  });
  state.history = state.history.slice(0, 40);
}

export function resetAll() {
  try { localStorage.removeItem(KEY); } catch { /* noop */ }
}

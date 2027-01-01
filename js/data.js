// Static game data: rooms, bingo columns, patterns, bots, Amharic caller voice.

export const COLUMNS = [
  { letter: 'B', min: 1, max: 15, color: 'b', am: 'ቢ' },
  { letter: 'I', min: 16, max: 30, color: 'i', am: 'አይ' },
  { letter: 'N', min: 31, max: 45, color: 'n', am: 'ኤን' },
  { letter: 'G', min: 46, max: 60, color: 'g', am: 'ጂ' },
  { letter: 'O', min: 61, max: 75, color: 'o', am: 'ኦ' },
];

export const COLUMN_BY_NUM = (() => {
  const map = {};
  for (const c of COLUMNS) for (let n = c.min; n <= c.max; n++) map[n] = c;
  return map;
})();

// Stake rooms shown in the lobby (matches the reference design).
export const ROOMS = [
  { stake: 10, active: 12, bonus: '🎁' },
  { stake: 20, active: 9, bonus: '🎁' },
  { stake: 30, active: 8, bonus: '🎁' },
  { stake: 50, active: 7, bonus: '🎁' },
  { stake: 80, active: 6, bonus: '🎁' },
  { stake: 100, active: 5, bonus: '🎁' },
  { stake: 150, active: 5, bonus: '🎁' },
  { stake: 200, active: 4, bonus: '🎁' },
  { stake: 300, active: 3, bonus: '🎁' },
];

export const CARD_POOL_SIZE = 153; // card numbers 1..153 (reference design)
export const MAX_CARDS = 4;

export const PATTERNS = [
  { key: 'line', en: 'Single Line', am: 'መስመር' },
  { key: 'corners', en: 'Four Corners', am: 'አራት ማዕዘን' },
  { key: 'x', en: 'Letter X', am: 'ኤክስ' },
  { key: 'plus', en: 'Plus', am: 'ፒስ' },
  { key: 'full', en: 'Full House', am: 'ሙሉ ቤት' },
];

// Common Ethiopian male first names used to fill bot seats.
export const BOT_NAMES = [
  'Dawit', 'Betelhem', 'Yonas', 'Selam', 'Henok', 'Ruth', 'Abel', 'Martha',
  'Samuel', 'Tigist', 'Daniel', 'Hana', 'Mikias', 'Liya', 'Naod', 'Tsehay',
  'Bereket', 'Weyni', 'Girma', 'Astewe', 'Fitsum', 'Maza', 'Solomon', 'Debritu',
  'Kidus', 'Aster', 'Tewodros', 'Senait', 'Binyam', 'Zewditu', 'Yared', 'Hiwot',
  'Tekle', 'Makeda', 'Asnake', 'Selome', 'Biruk', 'Genet', 'Endalk', 'Woinshet',
];

export const BOT_EMOJI = ['🙂', '😎', '🧑', '👨', '👩', '😄', '🤠', '👳', '🧕', '👶'];

// --- Amharic number words (1..75) ---
const ONES = ['', 'አንድ', 'ሁለት', 'ሦስት', 'አራት', 'አምስት', 'ስድስት', 'ሰባት', 'ስምንት', 'ዘጠኝ'];
const TENS = ['', 'አስር', 'ሃያ', 'ሠላሳ', 'አርባ', 'ሃምሳ', 'ስልሳ', 'ሰባ', 'ሰማኒያ', 'ዘጠና'];
export function amharicNumber(n) {
  if (n < 10) return ONES[n];
  if (n < 20) return TENS[1] + (n === 10 ? '' : ' ' + ONES[n - 10]);
  const t = Math.floor(n / 10);
  const o = n % 10;
  return TENS[t] + (o ? ' ' + ONES[o] : '');
}
export function amharicCall(num) {
  const c = COLUMN_BY_NUM[num];
  return c ? `${c.am} ${amharicNumber(num)}` : String(num);
}
export function englishCall(num) {
  const c = COLUMN_BY_NUM[num];
  return c ? `${c.letter} ${num}` : String(num);
}

export function formatBirr(n) {
  const v = Math.round(n * 100) / 100;
  return `ETB ${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
export function formatBirrShort(n) {
  return `${Math.round(n).toLocaleString('en-US')} birr`;
}

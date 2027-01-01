// Small DOM / UX helpers: toasts, modals, confetti.

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

let toastTimer = null;
export function toast(msg, kind = '') {
  const wrap = $('#toast-wrap');
  if (!wrap) return;
  const t = document.createElement('div');
  t.className = `toast ${kind}`;
  t.innerHTML = msg;
  wrap.appendChild(t);
  setTimeout(() => t.remove(), 2600);
  while (wrap.children.length > 3) wrap.firstChild.remove();
}

export function openModal(html) {
  const overlay = $('#modal-overlay');
  const modal = $('#modal');
  modal.innerHTML = `<div class="modal-wrap">${html}</div>`;
  overlay.classList.add('open');
  return modal;
}
export function closeModal() {
  $('#modal-overlay').classList.remove('open');
  $('#modal').innerHTML = '';
}
export function isModalOpen() {
  return $('#modal-overlay').classList.contains('open');
}

// ---- confetti ----
let canvas, ctx2d, parts = [], rafId = null;
export function confettiBurst(duration = 2600) {
  canvas = canvas || $('#confetti');
  if (!canvas || typeof canvas.getContext !== 'function') return;
  try {
    ctx2d = ctx2d || canvas.getContext('2d');
  } catch {
    return;
  }
  if (!ctx2d) return;

  const w = (typeof window !== 'undefined' && window.innerWidth) || 800;
  const h = (typeof window !== 'undefined' && window.innerHeight) || 600;
  const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);

  const colors = ['#f5c542', '#ffdd7a', '#2fd07a', '#4aa3ff', '#ff6b6b', '#b07cff', '#ffffff'];
  parts = [];
  for (let i = 0; i < 160; i++) {
    parts.push({
      x: w / 2 + (Math.random() - 0.5) * 240,
      y: h * 0.35,
      vx: (Math.random() - 0.5) * 14,
      vy: -Math.random() * 14 - 4,
      g: 0.35 + Math.random() * 0.2,
      s: 4 + Math.random() * 6,
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      c: colors[(Math.random() * colors.length) | 0],
      life: 1,
    });
  }
  if (rafId) cancelAnimationFrame(rafId);
  const start = performance.now();
  const tick = (now) => {
    const elapsed = now - start;
    ctx2d.clearRect(0, 0, w, h);
    parts.forEach((p) => {
      p.vy += p.g;
      p.x += p.vx;
      p.y += p.vy;
      p.r += p.vr;
      p.life = Math.max(0, 1 - elapsed / duration);
      ctx2d.save();
      ctx2d.globalAlpha = p.life;
      ctx2d.translate(p.x, p.y);
      ctx2d.rotate(p.r);
      ctx2d.fillStyle = p.c;
      ctx2d.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.6);
      ctx2d.restore();
    });
    if (elapsed < duration + 400) rafId = requestAnimationFrame(tick);
    else ctx2d.clearRect(0, 0, w, h);
  };
  rafId = requestAnimationFrame(tick);
}

export function mmss(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

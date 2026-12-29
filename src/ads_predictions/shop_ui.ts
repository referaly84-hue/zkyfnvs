import { setHtml } from "../safe_dom.ts";
import { B, fmtCoins, fmtCountdown } from './styles_and_auth.ts';
import { ensureShopStyles } from './shop_styles.ts';

const SHOP_BANNER_IMG = '/src/assets/images/shop_banner_vrpl_1798552174545.jpg';
const MUTE_KEY = 'vrpl_shop_muted_v1';

let SHOP_SUBTAB: 'arena' | 'catalog' | 'collection' = 'arena';
let CACHED_SHOP: any = null;
let SHOP_LOADING = false;
let WHEEL_CURRENT_DEG = 0;
let WHEEL_SPINNING = false;
let AUDIO_CTX: AudioContext | null = null;
let SHOP_TIMER: any = null;

const RARITY_RU: Record<string, string> = {
  common: 'Обычная',
  rare: 'Редкая',
  epic: 'Эпическая',
  legendary: 'Легендарная',
};

function isMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

function toggleMute(): boolean {
  const next = !isMuted();
  try {
    localStorage.setItem(MUTE_KEY, next ? '1' : '0');
  } catch {}
  return next;
}

function getAudioCtx(): AudioContext | null {
  if (isMuted() || typeof window === 'undefined') return null;
  try {
    const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return null;
    if (!AUDIO_CTX) AUDIO_CTX = new Ctx();
    if (AUDIO_CTX && AUDIO_CTX.state === 'suspended') {
      AUDIO_CTX.resume().catch(() => {});
    }
    return AUDIO_CTX;
  } catch {
    return null;
  }
}

function playTone(freq: number, durSec: number, type: OscillatorType = 'sine', gainVal = 0.045, delaySec = 0) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const t0 = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gainVal, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + durSec);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + durSec + 0.02);
  } catch {}
}

function playWheelTick(pitchShift = 0) {
  playTone(620 + pitchShift, 0.038, 'triangle', 0.032);
}

function playBuyChime() {
  playTone(587.3, 0.14, 'sine', 0.045, 0);
  playTone(880, 0.22, 'sine', 0.04, 0.07);
}

function playChestShakeSound() {
  playTone(170, 0.08, 'triangle', 0.04, 0);
  playTone(195, 0.08, 'triangle', 0.04, 0.15);
  playTone(230, 0.09, 'triangle', 0.045, 0.30);
  playTone(290, 0.12, 'triangle', 0.05, 0.45);
}

function playRevealFanfare(rarity: string) {
  if (rarity === 'legendary') {
    playTone(523.25, 0.28, 'triangle', 0.055, 0);
    playTone(659.25, 0.28, 'triangle', 0.055, 0.09);
    playTone(783.99, 0.32, 'triangle', 0.06, 0.18);
    playTone(1046.5, 0.55, 'sine', 0.065, 0.28);
  } else if (rarity === 'epic') {
    playTone(493.88, 0.24, 'triangle', 0.05, 0);
    playTone(659.25, 0.26, 'triangle', 0.05, 0.1);
    playTone(987.77, 0.42, 'sine', 0.055, 0.2);
  } else if (rarity === 'rare') {
    playTone(440, 0.2, 'sine', 0.045, 0);
    playTone(659.25, 0.3, 'sine', 0.045, 0.1);
  } else {
    playTone(523.25, 0.18, 'sine', 0.04, 0);
  }
}

function spawnConfetti(container: HTMLElement | null, count = 28, palette?: string[]) {
  if (!container) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const colors = palette || ['#facc15', '#34d399', '#38bdf8', '#c084fc', '#fb923c', '#ffffff'];
  const layer = document.createElement('div');
  layer.className = 'pshop-confetti-layer';
  for (let i = 0; i < count; i++) {
    const piece = document.createElement('span');
    piece.className = 'pshop-conf';
    const leftPct = 10 + Math.random() * 80;
    const dx = Math.round((Math.random() - 0.5) * 180);
    const rot = Math.round((Math.random() > 0.5 ? 1 : -1) * (240 + Math.random() * 520));
    const delay = (Math.random() * 0.28).toFixed(2);
    const dur = (1.15 + Math.random() * 0.7).toFixed(2);
    piece.style.left = `${leftPct}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.setProperty('--dx', `${dx}px`);
    piece.style.setProperty('--rot', `${rot}deg`);
    piece.style.animationDelay = `${delay}s`;
    piece.style.animationDuration = `${dur}s`;
    layer.appendChild(piece);
  }
  container.appendChild(layer);
  setTimeout(() => layer.remove(), 2200);
}

function buildWheelSvg(segments: any[], e: (s: any) => string): string {
  const n = segments.length;
  const cx = 150;
  const cy = 150;
  const r = 144;
  const sliceAngle = 360 / n;

  const paths = segments.map((seg, i) => {
    const startDeg = i * sliceAngle - 90;
    const endDeg = startDeg + sliceAngle;
    const startRad = (startDeg * Math.PI) / 180;
    const endRad = (endDeg * Math.PI) / 180;
    const x1 = cx + r * Math.cos(startRad);
    const y1 = cy + r * Math.sin(startRad);
    const x2 = cx + r * Math.cos(endRad);
    const y2 = cy + r * Math.sin(endRad);
    const largeArc = sliceAngle > 180 ? 1 : 0;
    const d = `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;

    const midDeg = startDeg + sliceAngle / 2;
    const midRad = (midDeg * Math.PI) / 180;
    const tx = cx + 96 * Math.cos(midRad);
    const ty = cy + 96 * Math.sin(midRad);
    const px = cx + (r - 6) * Math.cos(startRad);
    const py = cy + (r - 6) * Math.sin(startRad);

    return `
      <path d="${d}" fill="${e(seg.color)}" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
      <text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}"
        fill="${e(seg.textColor)}"
        font-family="Unbounded,Onest,sans-serif"
        font-size="11.5"
        font-weight="700"
        text-anchor="middle"
        dominant-baseline="middle"
        transform="rotate(${(midDeg + 90).toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)})">${e(seg.shortLabel || seg.label)}</text>
      <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.2" fill="#fde047" stroke="#0b281c" stroke-width="1"/>
    `;
  }).join('');

  return `<svg class="pshop-wheel-svg" viewBox="0 0 300 300" aria-hidden="true">${paths}</svg>`;
}

export function renderAvatarWithShopFrame(
  name: string,
  photoUrl: string,
  frame: string | undefined,
  sizePx: number,
  e: (s: any) => string
): string {
  const cleanFrame = frame === 'emerald' || frame === 'gold' || frame === 'fire' || frame === 'royal' ? frame : '';
  const initialChar = e((String(name || 'У').replace(/^@/, '') || 'У').slice(0, 1).toUpperCase());
  const imgStyle = `width:${sizePx}px;height:${sizePx}px;border-radius:50%;object-fit:cover;flex-shrink:0;`;
  const fbStyle = `width:${sizePx}px;height:${sizePx}px;border-radius:50%;background:var(--deep);color:#fff;align-items:center;justify-content:center;font-size:${Math.max(11, Math.round(sizePx * 0.38))}px;font-weight:700;flex-shrink:0;`;
  const inner = photoUrl
    ? `<img src="${e(photoUrl)}" alt="" referrerpolicy="no-referrer" style="${imgStyle}${cleanFrame ? '' : 'border:1px solid var(--line);'}" data-hide-on-error data-show-next-on-error><div class="vrpl-ava-fallback" style="${fbStyle}display:none">${initialChar}</div>`
    : `<div class="vrpl-ava-fallback" style="${fbStyle}display:flex${cleanFrame ? '' : ';border:1px solid var(--line)'}">${initialChar}</div>`;
  if (!cleanFrame) return inner;
  return `<span class="vrpl-ava-frame frame-${cleanFrame}">${inner}</span>`;
}

export interface ShopTabCallbacks {
  onCoinsChanged: (coins: number, shopBadge?: any) => void;
  viewerName: string;
  viewerPhoto: string;
}

export function invalidatePredictionsShopCache() {
  CACHED_SHOP = null;
}

export function renderShopTabHostHtml(): string {
  return `<div id="pred_shop_host" class="pshop-wrap"><div class="panel">Загрузка магазина прогнозов…</div></div>`;
}

export async function mountPredictionsShopTab(host: HTMLElement, cb: ShopTabCallbacks, forceReload = false) {
  ensureShopStyles();
  const { api, e } = B();

  if (CACHED_SHOP && !forceReload) {
    renderShopInside(host, CACHED_SHOP, cb);
    return;
  }

  if (SHOP_LOADING && !forceReload) return;
  SHOP_LOADING = true;
  try {
    const fresh = await api('/predictions/shop');
    CACHED_SHOP = fresh;
    SHOP_LOADING = false;
    if (!document.body.contains(host)) return;
    renderShopInside(host, fresh, cb);
  } catch (err: any) {
    SHOP_LOADING = false;
    if (!document.body.contains(host)) return;
    setHtml(host, `<div class="panel warn">${e(err?.message || 'Не удалось загрузить магазин')}</div>`);
  }
}

function highestRarity(list: Array<{ rarity?: string }>): string {
  const rank: Record<string, number> = { common: 0, rare: 1, epic: 2, legendary: 3 };
  let best = 'common';
  for (const x of list) {
    if ((rank[x?.rarity || 'common'] || 0) > (rank[best] || 0)) best = x.rarity || 'common';
  }
  return best;
}

function openChestRevealModal(
  chestDef: any,
  result: any,
  cb: ShopTabCallbacks,
  onReload: (nextShop: any) => void,
  triggerOpenAgain: (tier: string, count: 1 | 3) => void
) {
  const { e, modal } = B();
  const rewards: any[] = result.rewards || [];
  const bestRarity = highestRarity(rewards);
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const shopAfter = result.shop;
  const updatedChest = (shopAfter.chests || []).find((c: any) => c.tier === chestDef.tier) || chestDef;
  const canAfford1 = (updatedChest.freeCount || 0) >= 1 || Number(shopAfter.coins || 0) >= Number(updatedChest.priceCoins || 0);
  const freeLeft = Number(updatedChest.freeCount || 0);
  const cost3 = Math.max(0, 3 - freeLeft) * Number(updatedChest.priceCoins || 0);
  const canAfford3 = Number(shopAfter.coins || 0) >= cost3;

  const modalHtml = `
    <div class="pshop-stage-wrap" id="pshop_stage_root">
      <div class="pshop-stage-rays" id="pshop_stage_rays"></div>
      <div style="position:relative;z-index:2;font-size:13px;color:#cde2d4;font-weight:600">${e(chestDef.name)}${result.count === 3 ? ' · Серия ×3' : ''}</div>
      <img src="${e(chestDef.image)}" alt="${e(chestDef.name)}" class="pshop-stage-chest-img is-shaking" id="pshop_stage_chest" referrerpolicy="no-referrer" data-hide-on-error />
      <div id="pshop_stage_reveal" style="display:none;width:100%">
        <div class="pshop-reveal-grid">
          ${rewards.map((rw, idx) => `
            <div class="pshop-reveal-card r-${e(rw.rarity)}" style="animation-delay:${(idx * 0.14).toFixed(2)}s">
              <div class="pshop-reveal-ico">${e(rw.icon || '🎁')}</div>
              <div class="pshop-reveal-rarity rarity-${e(rw.rarity)}">${e(RARITY_RU[rw.rarity] || rw.rarity)}${rw.triggeredPity ? ' · Гарант' : ''}</div>
              <div class="pshop-reveal-title">${e(rw.label)}</div>
              <div class="pshop-reveal-sub">
                ${rw.duplicateConverted
                  ? `Дубль заменён на +${fmtCoins(rw.coinsAwarded)} мон.`
                  : rw.coinsAwarded > 0
                    ? `Начислено на баланс`
                    : rw.kind === 'cosmetic'
                      ? `Добавлено в коллекцию`
                      : `Добавлено в инвентарь`}
              </div>
            </div>
          `).join('')}
        </div>
        <div class="pshop-stage-btns">
          <button type="button" class="pshop-chest-open-btn ${freeLeft > 0 ? 'is-free' : ''}" id="pshop_again_1" style="width:auto;min-width:170px" ${canAfford1 ? '' : 'disabled'}>
            ${freeLeft > 0 ? `Открыть ещё бесплатно (${freeLeft})` : `Открыть ещё (${updatedChest.priceCoins} мон.)`}
          </button>
          <button type="button" class="pshop-chest-x3-btn" id="pshop_again_3" style="width:auto;min-width:128px" ${canAfford3 ? '' : 'disabled'}>
            ${cost3 === 0 ? 'Ещё ×3 бесплатно' : `Ещё ×3 (${cost3} мон.)`}
          </button>
          <button type="button" class="pshop-mute-btn" id="pshop_stage_close">Закрыть</button>
        </div>
      </div>
    </div>
  `;

  modal(modalHtml, (el, close) => {
    const chestImg = el.querySelector('#pshop_stage_chest') as HTMLElement | null;
    const rays = el.querySelector('#pshop_stage_rays') as HTMLElement | null;
    const reveal = el.querySelector('#pshop_stage_reveal') as HTMLElement | null;
    const stageRoot = el.querySelector('#pshop_stage_root') as HTMLElement | null;

    const showPrize = () => {
      if (chestImg) chestImg.style.display = 'none';
      if (reveal) reveal.style.display = '';
      if (rays) rays.classList.add('on');
      playRevealFanfare(bestRarity);
      const pal = bestRarity === 'legendary'
        ? ['#facc15', '#fef08a', '#f59e0b', '#ffffff', '#34d399']
        : bestRarity === 'epic'
          ? ['#c084fc', '#e879f9', '#facc15', '#ffffff']
          : ['#38bdf8', '#34d399', '#facc15', '#ffffff'];
      spawnConfetti(stageRoot, bestRarity === 'legendary' ? 42 : bestRarity === 'epic' ? 32 : 20, pal);
      onReload(shopAfter);
      cb.onCoinsChanged(shopAfter.coins, {
        freeSpinReady: shopAfter.wheel?.freeSpinReady,
        freeChestsTotal: shopAfter.freeChestsTotal,
        tickets: shopAfter.wheel?.tickets,
        equipped: shopAfter.equipped,
      });
    };

    if (reduced) {
      showPrize();
    } else {
      playChestShakeSound();
      setTimeout(showPrize, 740);
    }

    el.querySelector('#pshop_stage_close')?.addEventListener('click', () => close());
    el.querySelector('#pshop_again_1')?.addEventListener('click', () => {
      close();
      triggerOpenAgain(chestDef.tier, 1);
    });
    el.querySelector('#pshop_again_3')?.addEventListener('click', () => {
      close();
      triggerOpenAgain(chestDef.tier, 3);
    });
  });
}

function openWheelWinModal(
  result: any,
  cb: ShopTabCallbacks,
  onSpinAgain: () => void
) {
  const { e, modal } = B();
  const seg = result.segment || {};
  const shopAfter = result.shop || {};
  const ico = seg.kind === 'chest' ? '🎁' : seg.kind === 'booster' ? '⚡' : seg.rarity === 'legendary' ? '🏆' : '🪙';
  const canAgain = shopAfter.wheel?.freeSpinReady || (shopAfter.wheel?.tickets || 0) > 0 || Number(shopAfter.coins || 0) >= Number(shopAfter.wheel?.spinCost || 6);
  const againLbl = shopAfter.wheel?.freeSpinReady
    ? 'Бесплатный спин!'
    : (shopAfter.wheel?.tickets || 0) > 0
      ? `Крутить по билету (${shopAfter.wheel.tickets})`
      : `Крутить ещё (${shopAfter.wheel?.spinCost || 6} мон.)`;

  modal(`
    <div class="pshop-stage-wrap" id="pshop_wheel_modal">
      <div class="pshop-stage-rays on"></div>
      <div class="pshop-reveal-card r-${e(seg.rarity || 'common')}" style="position:relative;z-index:3;max-width:300px">
        <div class="pshop-reveal-ico">${ico}</div>
        <div class="pshop-reveal-rarity rarity-${e(seg.rarity || 'common')}">${e(RARITY_RU[seg.rarity] || seg.rarity)}${result.triggeredPity ? ' · Гарант' : ''}</div>
        <div class="pshop-reveal-title">${e(seg.label || 'Награда')}</div>
        <div class="pshop-reveal-sub">
          ${seg.kind === 'chest'
            ? 'Бесплатный сундук добавлен — открывайте справа!'
            : seg.kind === 'booster'
              ? 'Бустер добавлен и применится к ставке'
              : 'Монеты уже зачислены на ваш баланс'}
        </div>
      </div>
      <div class="pshop-stage-btns">
        <button type="button" class="pshop-spin-btn ${shopAfter.wheel?.freeSpinReady ? 'is-free' : ''}" id="pshop_w_again" style="width:auto;min-width:190px" ${canAgain ? '' : 'disabled'}>${e(againLbl)}</button>
        <button type="button" class="pshop-mute-btn" id="pshop_w_close">Закрыть</button>
      </div>
    </div>
  `, (el, close) => {
    spawnConfetti(el.querySelector('#pshop_wheel_modal'), seg.rarity === 'legendary' ? 40 : 24);
    el.querySelector('#pshop_w_close')?.addEventListener('click', () => close());
    el.querySelector('#pshop_w_again')?.addEventListener('click', () => {
      close();
      onSpinAgain();
    });
  });
}

function renderShopInside(host: HTMLElement, shop: any, cb: ShopTabCallbacks) {
  const { api, e, toast } = B();
  const w = shop.wheel;
  const chests: any[] = shop.chests || [];
  const items: any[] = shop.items || [];
  const ownedSet = new Set<string>(shop.ownedCosmetics || []);
  const eq = shop.equipped || {};
  const muted = isMuted();

  const boosters = items.filter((x) => x.category === 'booster' || x.category === 'utility');
  const frames = items.filter((x) => x.category === 'frame');
  const titles = items.filter((x) => x.category === 'title');
  const badges = items.filter((x) => x.category === 'badge');

  const spinBtnText = w.freeSpinReady
    ? 'Крутить бесплатно (1 раз в 24 ч)'
    : (w.tickets || 0) > 0
      ? `Крутить по билету (осталось ${w.tickets})`
      : `Крутить за ${w.spinCost} мон.`;

  const renderWheelSection = () => `
    <div class="pshop-wheel-card pshop-dark">
      <div class="pshop-card-head">
        <div>
          <h3 class="pshop-card-title">Колесо Фортуны</h3>
          <div class="pshop-card-sub">
            ${w.freeSpinReady
              ? 'Ваш ежедневный бесплатный спин готов.'
              : `До бесплатного спина: <b id="pshop_free_timer">${fmtCountdown(Math.max(0, Number(w.freeSpinReadyAt || 0) - Date.now()))}</b>`}
          </div>
        </div>
        <div class="small" style="color:#fde68a;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap">
          Спинов: ${w.totalSpins}
        </div>
      </div>

      <div class="pshop-wheel-stage">
        <svg class="pshop-wheel-pointer" id="pshop_wheel_ptr" width="32" height="36" viewBox="0 0 32 36" aria-hidden="true">
          <path d="M16 34 L3 8 Q16 -1 29 8 Z" fill="#facc15" stroke="#0b281c" stroke-width="2.5" stroke-linejoin="round"/>
          <circle cx="16" cy="11" r="4" fill="#0b281c"/>
        </svg>
        <div class="pshop-wheel-rim">
          <div class="pshop-wheel-rotor" id="pshop_wheel_rotor" style="transform:rotate(${WHEEL_CURRENT_DEG}deg)">
            ${buildWheelSvg(w.segments, e)}
          </div>
          <div class="pshop-wheel-hub">VRPL</div>
        </div>
      </div>

      <button type="button" class="pshop-spin-btn ${w.freeSpinReady ? 'is-free' : ''}" id="pshop_spin_btn" ${WHEEL_SPINNING || (!w.freeSpinReady && (w.tickets || 0) <= 0 && Number(shop.coins || 0) < w.spinCost) ? 'disabled' : ''}>
        ${WHEEL_SPINNING ? 'Вращается…' : e(spinBtnText)}
      </button>

      <div class="pshop-pity">
        <div class="pshop-pity-row">
          <span>Гарант Редкая+</span>
          <b>${w.pityRareProgress}/${w.pityRareEvery}</b>
        </div>
        <div class="pshop-pity-track"><div class="pshop-pity-fill rare" style="transform:scaleX(${Math.min(1, w.pityRareProgress / w.pityRareEvery)})"></div></div>
        <div class="pshop-pity-row" style="margin-top:2px">
          <span>Гарант Эпическая+</span>
          <b>${w.pityEpicProgress}/${w.pityEpicEvery}</b>
        </div>
        <div class="pshop-pity-track"><div class="pshop-pity-fill epic" style="transform:scaleX(${Math.min(1, w.pityEpicProgress / w.pityEpicEvery)})"></div></div>
      </div>

      <details class="pshop-odds-details">
        <summary><span>Шансы секторов колеса</span><span>▾</span></summary>
        <div class="pshop-odds-list">
          ${w.segments.map((s: any) => `
            <div class="pshop-odds-item">
              <span class="rarity-${e(s.rarity)}">${e(s.label)}</span>
              <b>${s.chancePct}%</b>
            </div>
          `).join('')}
        </div>
      </details>
    </div>
  `;

  const renderChestsSection = () => `
    <div class="pshop-chests-panel">
      <div class="pshop-chests-grid pshop-dark">
        ${chests.map((c) => {
          const freeN = Number(c.freeCount || 0);
          const cost3 = Math.max(0, 3 - freeN) * Number(c.priceCoins || 0);
          const can1 = freeN >= 1 || Number(shop.coins || 0) >= Number(c.priceCoins || 0);
          const can3 = Number(shop.coins || 0) >= cost3;
          return `
          <div class="pshop-chest-card tier-${e(c.tier)}" style="--ch-accent:${e(c.accent)}">
            <div>
              <div class="pshop-chest-art-wrap">
                <img src="${e(c.image)}" alt="${e(c.name)}" class="pshop-chest-art" loading="lazy" referrerpolicy="no-referrer" data-hide-on-error />
              </div>
              <h3 class="pshop-chest-title" style="margin-top:10px">${e(c.name)}</h3>
              <div class="pshop-chest-sub">${e(c.subtitle)}${freeN > 0 ? `<br><b style="color:#34d399">Бесплатно в инвентаре: ${freeN}</b>` : ''}</div>
            </div>

            <div class="pshop-pity">
              <div class="pshop-pity-row">
                <span>${e(c.pityLabel)}</span>
                <b>${c.pityProgress}/${c.pityEvery}</b>
              </div>
              <div class="pshop-pity-track"><div class="pshop-pity-fill ${c.tier === 'legend' ? 'gold' : c.tier === 'gold' ? 'epic' : 'rare'}" style="transform:scaleX(${Math.min(1, c.pityProgress / c.pityEvery)})"></div></div>
            </div>

            <div class="pshop-chest-actions">
              <button type="button" class="pshop-chest-open-btn ${freeN > 0 ? 'is-free' : ''}" data-open-chest="${e(c.tier)}" data-open-count="1" ${can1 ? '' : 'disabled'}>
                ${freeN > 0 ? `Открыть бесплатно (${freeN})` : `Открыть · ${c.priceCoins} мон.`}
              </button>
              <button type="button" class="pshop-chest-x3-btn" data-open-chest="${e(c.tier)}" data-open-count="3" ${can3 ? '' : 'disabled'}>
                ${cost3 === 0 ? 'Открыть ×3 бесплатно' : `Открыть ×3 · ${cost3} мон.`}
              </button>
            </div>

            <details class="pshop-odds-details">
              <summary><span>Состав и шансы</span><span>▾</span></summary>
              <div class="pshop-odds-list">
                ${c.drops.map((d: any) => `
                  <div class="pshop-odds-item">
                    <span class="rarity-${e(d.rarity)}">${e(d.label)}</span>
                    <b>${d.chancePct}%</b>
                  </div>
                `).join('')}
              </div>
            </details>
          </div>`;
        }).join('')}
      </div>

      ${shop.recentDrops?.length ? `
        <div class="panel" style="margin:0;padding:14px 16px">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px">
            <h3 style="margin:0;font-size:14.5px">Последние находки</h3>
            <span class="small muted">Дубликаты автоматически меняются на монеты</span>
          </div>
          <div class="pshop-drops-row">
            ${shop.recentDrops.slice(0, 6).map((d: any) => `
              <div class="pshop-drop-row">
                <div style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
                  <span class="pshop-rarity-dot rarity-${e(d.rarity)}">●</span>
                  <b>${e(d.label)}</b>
                </div>
                <span class="small muted" style="white-space:nowrap">${e(d.sourceLabel)}</span>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}
    </div>
  `;

  const renderItemCard = (it: any) => {
    const isCosmetic = it.category === 'frame' || it.category === 'title' || it.category === 'badge';
    const owned = isCosmetic && ownedSet.has(it.id);
    const isEq = isCosmetic && (eq.frameId === it.id || eq.titleId === it.id || eq.badgeId === it.id);
    const invCount = !isCosmetic ? Number(shop.inventory?.[it.id] || 0) : 0;
    const isBooster = it.category === 'booster';
    const autoOn = isBooster ? !!shop.autoBoosters?.[it.id] : false;
    const clubBlocked = !!it.requiresClub && !shop.canUseClubGrant;
    const canAfford = Number(shop.coins || 0) >= Number(it.priceCoins || 0);

    let actionHtml = '';
    if (isCosmetic && owned) {
      actionHtml = isEq
        ? `<button type="button" class="pshop-buy-btn equipped" data-unequip-slot="${e(it.category)}">Надето · Снять</button>`
        : `<button type="button" class="pshop-buy-btn alt" data-equip-item="${e(it.id)}">Надеть</button>`;
    } else if (clubBlocked) {
      actionHtml = `<button type="button" class="pshop-buy-btn alt" disabled title="Доступно владельцам клубов">Только для клуба</button>`;
    } else {
      actionHtml = `<button type="button" class="pshop-buy-btn" data-buy-item="${e(it.id)}" ${canAfford ? '' : 'disabled'}>Купить</button>`;
    }

    return `
      <div class="pshop-item-card r-${e(it.rarity)}">
        <div>
          <div class="pshop-item-top">
            <div class="pshop-item-ico" aria-hidden="true">${it.icon}</div>
            <div style="min-width:0;flex:1">
              <div class="pshop-item-name">${e(it.name)}</div>
              <div class="pshop-item-meta">
                <span class="rarity-${e(it.rarity)}" style="font-weight:700">${e(RARITY_RU[it.rarity] || it.rarity)}</span>
                ${invCount > 0 ? ` · В наличии: <b>${invCount}</b>` : ''}
                ${owned && !isEq ? ' · В коллекции' : ''}
              </div>
            </div>
          </div>
          <div class="pshop-item-desc">${e(it.shortDesc)}</div>
          ${isBooster && invCount > 0 ? `
            <label style="display:inline-flex;align-items:center;gap:6px;margin-top:8px;font-size:12px;color:#1f4733;cursor:pointer;font-weight:600">
              <input type="checkbox" style="width:auto" data-toggle-booster="${e(it.id)}" ${autoOn ? 'checked' : ''}>
              <span>Автоприменять к следующей ставке</span>
            </label>
          ` : ''}
        </div>
        <div class="pshop-item-foot">
          <span class="pshop-price-txt">${owned ? 'Куплено' : `${it.priceCoins} мон.`}</span>
          ${actionHtml}
        </div>
      </div>
    `;
  };

  const renderCatalogSection = () => `
    <div style="display:flex;flex-direction:column;gap:16px">
      <div class="panel" style="margin:0">
        <h3 class="pshop-section-title">Бустеры и награды</h3>
        <div class="small muted" style="margin-bottom:12px">Работают прямо в ставках на тур и бюджете вашего клуба</div>
        <div class="pshop-items-grid">${boosters.map(renderItemCard).join('')}</div>
      </div>

      <div class="panel" style="margin:0">
        <h3 class="pshop-section-title">Рамки аватара</h3>
        <div class="small muted" style="margin-bottom:12px">Отображаются в шапке и в таблице лидеров сезона</div>
        <div class="pshop-items-grid">${frames.map(renderItemCard).join('')}</div>
      </div>

      <div class="panel" style="margin:0">
        <h3 class="pshop-section-title">Титулы и значки</h3>
        <div class="small muted" style="margin-bottom:12px">Выделяйте своё имя во всех 4 таблицах «Лиги прогнозов»</div>
        <div class="pshop-items-grid">${[...titles, ...badges].map(renderItemCard).join('')}</div>
      </div>
    </div>
  `;

  const renderCollectionSection = () => {
    const ownedItems = items.filter((it) => ownedSet.has(it.id));
    const displayName = cb.viewerName || 'Участник';
    return `
      <div class="panel" style="margin:0">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px;padding-bottom:14px;border-bottom:1px solid #e2ebe5;margin-bottom:14px">
          <div style="display:flex;align-items:center;gap:12px">
            ${renderAvatarWithShopFrame(displayName, cb.viewerPhoto, eq.frame, 52, e)}
            <div>
              <div style="font:700 16px Unbounded,Onest,sans-serif;color:#0d2f21">
                ${e(displayName)}${eq.badge ? ` <span>${e(eq.badge)}</span>` : ''}
              </div>
              <div class="small muted">${eq.title ? e(eq.title) : 'Титул не выбран'} · Так вы выглядите в таблице лидеров</div>
            </div>
          </div>
          <div class="small" style="font-variant-numeric:tabular-nums">
            Открыто стиля: <b>${ownedItems.length}/${shop.totalCosmetics}</b> · Потрачено: <b>${fmtCoins(shop.totalSpentCoins)} мон.</b>
          </div>
        </div>

        <h3 class="pshop-section-title" style="margin-bottom:10px">Инвентарь бустеров</h3>
        <div class="pshop-items-grid" style="margin-bottom:16px">
          ${boosters.filter((b) => !b.requiresClub).map((b) => {
            const cnt = Number(shop.inventory?.[b.id] || 0);
            const isB = b.category === 'booster';
            return `
              <div class="pshop-item-card">
                <div class="pshop-item-top">
                  <div class="pshop-item-ico">${b.icon}</div>
                  <div>
                    <div class="pshop-item-name">${e(b.name)}</div>
                    <div class="pshop-item-meta">В наличии: <b>${cnt}</b></div>
                  </div>
                </div>
                ${isB ? `
                  <label style="display:inline-flex;align-items:center;gap:6px;font-size:12px;color:#1f4733;cursor:pointer;font-weight:600">
                    <input type="checkbox" style="width:auto" data-toggle-booster="${e(b.id)}" ${shop.autoBoosters?.[b.id] ? 'checked' : ''}>
                    <span>Автоприменять</span>
                  </label>
                ` : `<div class="small muted">Используется в Колесе Фортуны</div>`}
              </div>`;
          }).join('')}
        </div>

        <h3 class="pshop-section-title" style="margin-bottom:10px">Собранная косметика (${ownedItems.length}/${shop.totalCosmetics})</h3>
        ${ownedItems.length
          ? `<div class="pshop-items-grid">${ownedItems.map(renderItemCard).join('')}</div>`
          : `<div class="empty">Пока пусто — крутите Колесо Фортуны, открывайте сундуки или выберите предмет в разделе «Товары и стиль».</div>`}
      </div>
    `;
  };

  setHtml(host, `
    <div class="pshop-banner">
      <img src="${SHOP_BANNER_IMG}" alt="" class="pshop-banner-img" loading="lazy" referrerpolicy="no-referrer" data-hide-on-error />
      <div class="pshop-banner-scrim">
        <div style="min-width:220px;flex:1">
          <div class="pshop-banner-kicker">Магазин прогнозов · виртуальные монеты</div>
          <h2 class="pshop-banner-title">Колесо, сундуки и награды</h2>
          <div class="pshop-banner-meta">
            Баланс: <b style="color:#facc15">${fmtCoins(shop.coins)} мон.</b>
            · Коллекция: <b>${shop.ownedCosmetics.length}/${shop.totalCosmetics}</b>
            ${shop.freeChestsTotal > 0 ? ` · Бесплатные сундуки: <b style="color:#34d399">${shop.freeChestsTotal}</b>` : ''}
            ${w.tickets > 0 ? ` · Билеты колеса: <b>${w.tickets}</b>` : ''}
          </div>
        </div>
        <div class="pshop-banner-actions">
          <button type="button" class="pshop-mute-btn" id="pshop_mute_btn">${muted ? '🔇 Звук выкл.' : '🔊 Звук вкл.'}</button>
        </div>
      </div>
    </div>

    <div class="pshop-subnav">
      <div class="pshop-seg" role="tablist" aria-label="Разделы магазина">
        <button type="button" class="pshop-seg-btn ${SHOP_SUBTAB === 'arena' ? 'on' : ''}" data-pshop-sub="arena">Колесо и сундуки${shop.freeChestsTotal > 0 || w.freeSpinReady ? ' ●' : ''}</button>
        <button type="button" class="pshop-seg-btn ${SHOP_SUBTAB === 'catalog' ? 'on' : ''}" data-pshop-sub="catalog">Товары и стиль</button>
        <button type="button" class="pshop-seg-btn ${SHOP_SUBTAB === 'collection' ? 'on' : ''}" data-pshop-sub="collection">Коллекция (${shop.ownedCosmetics.length}/${shop.totalCosmetics})</button>
      </div>
      <div class="small muted">Все шансы открыты · бустеры реально работают в расчёте ставок</div>
    </div>

    ${SHOP_SUBTAB === 'arena'
      ? `<div class="pshop-arena-grid">${renderWheelSection()}${renderChestsSection()}</div>`
      : SHOP_SUBTAB === 'catalog'
        ? renderCatalogSection()
        : renderCollectionSection()}
  `);

  // Timer for free daily spin countdown
  if (SHOP_TIMER) clearInterval(SHOP_TIMER);
  if (!w.freeSpinReady && w.freeSpinReadyAt) {
    SHOP_TIMER = setInterval(() => {
      const el = document.getElementById('pshop_free_timer');
      if (!el) {
        clearInterval(SHOP_TIMER);
        return;
      }
      const left = Number(w.freeSpinReadyAt) - Date.now();
      if (left <= 0) {
        clearInterval(SHOP_TIMER);
        mountPredictionsShopTab(host, cb, true);
      } else {
        el.textContent = fmtCountdown(left);
      }
    }, 1000);
  }

  host.querySelector('#pshop_mute_btn')?.addEventListener('click', () => {
    const nextMuted = toggleMute();
    if (!nextMuted) playBuyChime();
    renderShopInside(host, CACHED_SHOP || shop, cb);
  });

  host.querySelectorAll('[data-pshop-sub]').forEach((b) => {
    (b as HTMLElement).onclick = () => {
      SHOP_SUBTAB = (b as HTMLElement).dataset.pshopSub as any;
      renderShopInside(host, CACHED_SHOP || shop, cb);
    };
  });

  const handleOpenChest = async (tier: string, count: 1 | 3) => {
    const chestDef = chests.find((c) => c.tier === tier);
    if (!chestDef) return;
    try {
      const res = await api('/predictions/shop/open-chest', { tier, count });
      CACHED_SHOP = res.shop;
      openChestRevealModal(
        chestDef,
        res,
        cb,
        (nextShop) => renderShopInside(host, nextShop, cb),
        (nextTier, nextCount) => handleOpenChest(nextTier, nextCount)
      );
    } catch (err: any) {
      toast(err?.message || 'Не удалось открыть сундук', true);
    }
  };

  host.querySelectorAll('[data-open-chest]').forEach((b) => {
    (b as HTMLButtonElement).onclick = () => {
      const btn = b as HTMLButtonElement;
      if (btn.disabled) return;
      const tier = btn.dataset.openChest || 'bronze';
      const cnt = btn.dataset.openCount === '3' ? 3 : 1;
      handleOpenChest(tier, cnt);
    };
  });

  const handleSpinWheel = async () => {
    if (WHEEL_SPINNING) return;
    WHEEL_SPINNING = true;
    const btn = host.querySelector('#pshop_spin_btn') as HTMLButtonElement | null;
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Вращается…';
    }
    try {
      const res = await api('/predictions/shop/spin', { useTicket: true });
      const rotor = host.querySelector('#pshop_wheel_rotor') as HTMLElement | null;
      const ptr = host.querySelector('#pshop_wheel_ptr') as HTMLElement | null;
      const segs: any[] = w.segments || [];
      const n = Math.max(1, segs.length);
      const slice = 360 / n;
      const segIdx = Number(res.segmentIndex || 0);

      // Sector center is initially at segIdx * slice + slice/2 clockwise from top (12 o'clock).
      // To bring that center to the top pointer (0 deg), final rotation mod 360 must be:
      const targetMod = (360 - (segIdx * slice + slice / 2) + 360) % 360;
      const curMod = ((WHEEL_CURRENT_DEG % 360) + 360) % 360;
      const deltaToTarget = (targetMod - curMod + 360) % 360;
      const extraTurns = 5 * 360;
      // Add slight natural jitter within the winning sector (±25% of slice width)
      const jitter = (Math.random() - 0.5) * (slice * 0.45);
      const startDeg = WHEEL_CURRENT_DEG;
      const endDeg = startDeg + extraTurns + deltaToTarget + jitter;
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      const finish = () => {
        WHEEL_CURRENT_DEG = endDeg;
        WHEEL_SPINNING = false;
        CACHED_SHOP = res.shop;
        playRevealFanfare(res.segment?.rarity || 'common');
        cb.onCoinsChanged(res.shop.coins, {
          freeSpinReady: res.shop.wheel?.freeSpinReady,
          freeChestsTotal: res.shop.freeChestsTotal,
          tickets: res.shop.wheel?.tickets,
          equipped: res.shop.equipped,
        });
        renderShopInside(host, res.shop, cb);
        openWheelWinModal(res, cb, () => handleSpinWheel());
      };

      if (!rotor || reduced) {
        finish();
        return;
      }

      const durMs = 4200;
      const startAt = performance.now();
      let lastSectorIdx = -1;

      const easeOutQuintic = (t: number) => 1 - Math.pow(1 - t, 4.2);

      const frame = (nowTs: number) => {
        const t = Math.min(1, (nowTs - startAt) / durMs);
        const eased = easeOutQuintic(t);
        const angle = startDeg + (endDeg - startDeg) * eased;
        rotor.style.transform = `rotate(${angle.toFixed(2)}deg)`;

        const secIdx = Math.floor((((angle % 360) + 360) % 360) / slice);
        if (secIdx !== lastSectorIdx) {
          lastSectorIdx = secIdx;
          playWheelTick(t * 220);
          if (ptr) {
            ptr.classList.add('tick');
            setTimeout(() => ptr.classList.remove('tick'), 65);
          }
        }

        if (t < 1 && document.body.contains(rotor)) {
          requestAnimationFrame(frame);
        } else {
          finish();
        }
      };
      requestAnimationFrame(frame);
    } catch (err: any) {
      WHEEL_SPINNING = false;
      toast(err?.message || 'Ошибка вращения колеса', true);
      renderShopInside(host, CACHED_SHOP || shop, cb);
    }
  };

  host.querySelector('#pshop_spin_btn')?.addEventListener('click', () => handleSpinWheel());

  host.querySelectorAll('[data-buy-item]').forEach((b) => {
    (b as HTMLButtonElement).onclick = async () => {
      const btn = b as HTMLButtonElement;
      if (btn.disabled) return;
      btn.disabled = true;
      try {
        const itemId = btn.dataset.buyItem!;
        const res = await api('/predictions/shop/buy', { itemId });
        playBuyChime();
        CACHED_SHOP = res.shop;
        toast(res.message || 'Покупка выполнена!');
        cb.onCoinsChanged(res.shop.coins, {
          freeSpinReady: res.shop.wheel?.freeSpinReady,
          freeChestsTotal: res.shop.freeChestsTotal,
          tickets: res.shop.wheel?.tickets,
          equipped: res.shop.equipped,
        });
        renderShopInside(host, res.shop, cb);
      } catch (err: any) {
        btn.disabled = false;
        toast(err?.message || 'Не удалось купить товар', true);
      }
    };
  });

  host.querySelectorAll('[data-equip-item]').forEach((b) => {
    (b as HTMLButtonElement).onclick = async () => {
      const itemId = (b as HTMLElement).dataset.equipItem!;
      try {
        const res = await api('/predictions/shop/equip', { itemId });
        playBuyChime();
        CACHED_SHOP = res.shop;
        toast(res.message || 'Надето!');
        cb.onCoinsChanged(res.shop.coins, {
          freeSpinReady: res.shop.wheel?.freeSpinReady,
          freeChestsTotal: res.shop.freeChestsTotal,
          tickets: res.shop.wheel?.tickets,
          equipped: res.shop.equipped,
        });
        renderShopInside(host, res.shop, cb);
      } catch (err: any) {
        toast(err?.message || 'Не удалось надеть предмет', true);
      }
    };
  });

  host.querySelectorAll('[data-unequip-slot]').forEach((b) => {
    (b as HTMLButtonElement).onclick = async () => {
      const slot = (b as HTMLElement).dataset.unequipSlot!;
      try {
        const res = await api('/predictions/shop/equip', { itemId: '', slot });
        CACHED_SHOP = res.shop;
        toast(res.message || 'Снято');
        cb.onCoinsChanged(res.shop.coins, {
          freeSpinReady: res.shop.wheel?.freeSpinReady,
          freeChestsTotal: res.shop.freeChestsTotal,
          tickets: res.shop.wheel?.tickets,
          equipped: res.shop.equipped,
        });
        renderShopInside(host, res.shop, cb);
      } catch (err: any) {
        toast(err?.message || 'Ошибка', true);
      }
    };
  });

  host.querySelectorAll('[data-toggle-booster]').forEach((inp) => {
    (inp as HTMLInputElement).onchange = async () => {
      const el = inp as HTMLInputElement;
      const booster = el.dataset.toggleBooster!;
      try {
        const res = await api('/predictions/shop/toggle-booster', { booster, enabled: el.checked });
        CACHED_SHOP = res.shop;
        toast(el.checked ? 'Автоприменение включено' : 'Автоприменение выключено');
      } catch (err: any) {
        el.checked = !el.checked;
        toast(err?.message || 'Ошибка сохранения', true);
      }
    };
  });
}

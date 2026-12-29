import type { Express } from 'express';
import crypto from 'crypto';
import {
  type AdServerContext,
  ensureOwnerProfile,
  ensureWallet,
  extractTgHintsFromReq,
  resolveActor,
  roundCoins,
} from './ads_economy_logic.ts';

export type ShopRarity = 'common' | 'rare' | 'epic' | 'legendary';
export type ChestTier = 'bronze' | 'gold' | 'legend';
export type CosmeticSlot = 'frame' | 'title' | 'badge';
export type BoosterKey = 'boost_x2_points' | 'insurance_ticket' | 'lucky_bonus_3';

export interface ShopItemDef {
  id: string;
  name: string;
  shortDesc: string;
  category: 'booster' | 'utility' | 'frame' | 'title' | 'badge';
  rarity: ShopRarity;
  priceCoins: number;
  icon: string;
  requiresClub?: boolean;
  /** Value for frames/titles/badges rendered on leaderboard and hero */
  cosmeticText?: string;
  duplicateCoins?: number;
}

export interface WheelSegmentDef {
  index: number;
  id: string;
  label: string;
  shortLabel: string;
  rarity: ShopRarity;
  weight: number;
  color: string;
  textColor: string;
  kind: 'coins' | 'booster' | 'chest';
  amount?: number;
  itemId?: BoosterKey | 'wheel_ticket';
  chestTier?: ChestTier;
}

export interface ChestDropEntry {
  id: string;
  label: string;
  rarity: ShopRarity;
  weight: number;
  kind: 'coins' | 'item' | 'cosmetic' | 'club_eur';
  amount?: number;
  itemId?: string;
  qty?: number;
}

export interface ChestDef {
  tier: ChestTier;
  name: string;
  subtitle: string;
  priceCoins: number;
  accent: string;
  image: string;
  pityEvery: number;
  pityMinRarity: ShopRarity;
  pityLabel: string;
  drops: ChestDropEntry[];
}

export const WHEEL_SPIN_COST = 6;
export const WHEEL_FREE_COOLDOWN_MS = 24 * 60 * 60 * 1000;
export const WHEEL_PITY_RARE_EVERY = 10;
export const WHEEL_PITY_EPIC_EVERY = 25;

const RARITY_RANK: Record<ShopRarity, number> = {
  common: 0,
  rare: 1,
  epic: 2,
  legendary: 3,
};

export const RARITY_LABELS_RU: Record<ShopRarity, string> = {
  common: 'Обычная',
  rare: 'Редкая',
  epic: 'Эпическая',
  legendary: 'Легендарная',
};

export const SHOP_ITEMS: ShopItemDef[] = [
  // Consumables & boosters
  {
    id: 'wheel_ticket',
    name: 'Билет на Колесо',
    shortDesc: '1 дополнительный прокрут Колеса Фортуны (экономия против прямого спина при дропах).',
    category: 'utility',
    rarity: 'common',
    priceCoins: 6,
    icon: '🎟',
  },
  {
    id: 'lucky_bonus_3',
    name: 'Бонус +3 очка',
    shortDesc: 'Следующая зашедшая ставка принесёт +3 дополнительных очка в таблицу лидеров.',
    category: 'booster',
    rarity: 'common',
    priceCoins: 8,
    icon: '🎯',
  },
  {
    id: 'insurance_ticket',
    name: 'Страховка ставки',
    shortDesc: 'Если следующая ставка не зайдёт — вернётся 50% монет обратно автоматически.',
    category: 'booster',
    rarity: 'rare',
    priceCoins: 10,
    icon: '🛡',
  },
  {
    id: 'boost_x2_points',
    name: 'Удвоитель очков ×2',
    shortDesc: 'Следующая зашедшая ставка даст в 2 раза больше очков в рейтинге сезона.',
    category: 'booster',
    rarity: 'epic',
    priceCoins: 12,
    icon: '⚡',
  },
  {
    id: 'club_grant_25k',
    name: 'Грант клубу €25 000',
    shortDesc: 'Мгновенно перечисляет €25 000 в бюджет вашего клуба с записью в VLF Банк.',
    category: 'utility',
    rarity: 'epic',
    priceCoins: 20,
    icon: '💶',
    requiresClub: true,
  },

  // Avatar frames
  {
    id: 'frame_emerald',
    name: 'Изумрудное поле',
    shortDesc: 'Насыщенная изумрудная рамка аватара в таблице лидеров.',
    category: 'frame',
    rarity: 'rare',
    priceCoins: 15,
    icon: '🌿',
    cosmeticText: 'emerald',
    duplicateCoins: 7,
  },
  {
    id: 'frame_gold',
    name: 'Золото чемпиона',
    shortDesc: 'Тёплая золотая рамка с мягким переливом для топ-прогнозистов.',
    category: 'frame',
    rarity: 'epic',
    priceCoins: 35,
    icon: '🏅',
    cosmeticText: 'gold',
    duplicateCoins: 16,
  },
  {
    id: 'frame_fire',
    name: 'Огненное дерби',
    shortDesc: 'Динамичная рубиново-янтарная рамка горячего дерби.',
    category: 'frame',
    rarity: 'epic',
    priceCoins: 50,
    icon: '🔥',
    cosmeticText: 'fire',
    duplicateCoins: 22,
  },
  {
    id: 'frame_royal',
    name: 'Королевский триумф',
    shortDesc: 'Легендарная двойная золотая рамка с переливом прожекторов.',
    category: 'frame',
    rarity: 'legendary',
    priceCoins: 85,
    icon: '👑',
    cosmeticText: 'royal',
    duplicateCoins: 38,
  },

  // Titles
  {
    id: 'title_scout',
    name: 'Скаут тура',
    shortDesc: 'Подпись «Скаут тура» под вашим именем в таблице лидеров.',
    category: 'title',
    rarity: 'rare',
    priceCoins: 18,
    icon: '🔎',
    cosmeticText: 'Скаут тура',
    duplicateCoins: 8,
  },
  {
    id: 'title_sniper',
    name: 'Снайпер xG',
    shortDesc: 'Подпись «Снайпер xG» под вашим именем в таблице лидеров.',
    category: 'title',
    rarity: 'epic',
    priceCoins: 30,
    icon: '🎯',
    cosmeticText: 'Снайпер xG',
    duplicateCoins: 14,
  },
  {
    id: 'title_oracle',
    name: 'Оракул РПЛ',
    shortDesc: 'Легендарная подпись «Оракул РПЛ» для мастеров точных исходов.',
    category: 'title',
    rarity: 'legendary',
    priceCoins: 60,
    icon: '🔮',
    cosmeticText: 'Оракул РПЛ',
    duplicateCoins: 28,
  },
  {
    id: 'title_legend',
    name: 'Легенда трибун',
    shortDesc: 'Высший коллекционный титул прогнозистов VRPL.',
    category: 'title',
    rarity: 'legendary',
    priceCoins: 90,
    icon: '🏆',
    cosmeticText: 'Легенда трибун',
    duplicateCoins: 40,
  },

  // Badges next to display name
  {
    id: 'badge_ball',
    name: 'Золотой мяч',
    shortDesc: 'Миниатюрный значок мяча рядом с вашим именем.',
    category: 'badge',
    rarity: 'rare',
    priceCoins: 22,
    icon: '⚽',
    cosmeticText: '⚽',
    duplicateCoins: 10,
  },
  {
    id: 'badge_boot',
    name: 'Золотая бутса',
    shortDesc: 'Значок снайпера 👟/⚡ рядом с именем в общем рейтинге.',
    category: 'badge',
    rarity: 'epic',
    priceCoins: 40,
    icon: '🥇',
    cosmeticText: '🥇',
    duplicateCoins: 18,
  },
  {
    id: 'badge_crown',
    name: 'Корона лиги',
    shortDesc: 'Легендарная корона рядом с вашим именем во всех зачётах.',
    category: 'badge',
    rarity: 'legendary',
    priceCoins: 75,
    icon: '👑',
    cosmeticText: '👑',
    duplicateCoins: 34,
  },
];

export const SHOP_ITEM_MAP = new Map<string, ShopItemDef>(SHOP_ITEMS.map((it) => [it.id, it]));
export const COSMETIC_ITEMS = SHOP_ITEMS.filter((it) => it.category === 'frame' || it.category === 'title' || it.category === 'badge');

export const WHEEL_SEGMENTS: WheelSegmentDef[] = [
  {
    index: 0,
    id: 'w_coins_2',
    label: '+2 монеты',
    shortLabel: '+2 м.',
    rarity: 'common',
    weight: 26,
    color: '#153f2e',
    textColor: '#e8f5ec',
    kind: 'coins',
    amount: 2,
  },
  {
    index: 1,
    id: 'w_coins_4',
    label: '+4 монеты',
    shortLabel: '+4 м.',
    rarity: 'common',
    weight: 22,
    color: '#1e543d',
    textColor: '#f0f9f3',
    kind: 'coins',
    amount: 4,
  },
  {
    index: 2,
    id: 'w_coins_8',
    label: '+8 монет',
    shortLabel: '+8 м.',
    rarity: 'rare',
    weight: 16,
    color: '#0e4c66',
    textColor: '#e0f2fe',
    kind: 'coins',
    amount: 8,
  },
  {
    index: 3,
    id: 'w_boost_x2',
    label: 'Удвоитель очков ×2',
    shortLabel: '×2 очк.',
    rarity: 'rare',
    weight: 10,
    color: '#125978',
    textColor: '#e0f2fe',
    kind: 'booster',
    itemId: 'boost_x2_points',
  },
  {
    index: 4,
    id: 'w_insurance',
    label: 'Страховка ставки 50%',
    shortLabel: 'Страх.',
    rarity: 'rare',
    weight: 10,
    color: '#173c56',
    textColor: '#bae6fd',
    kind: 'booster',
    itemId: 'insurance_ticket',
  },
  {
    index: 5,
    id: 'w_coins_15',
    label: '+15 монет',
    shortLabel: '+15 м.',
    rarity: 'epic',
    weight: 8,
    color: '#5b2172',
    textColor: '#f5d0fe',
    kind: 'coins',
    amount: 15,
  },
  {
    index: 6,
    id: 'w_chest_bronze',
    label: 'Бронзовый сундук',
    shortLabel: 'Сундук',
    rarity: 'epic',
    weight: 5,
    color: '#6e2882',
    textColor: '#fae8ff',
    kind: 'chest',
    chestTier: 'bronze',
  },
  {
    index: 7,
    id: 'w_jackpot_40',
    label: 'Джекпот: +40 монет',
    shortLabel: '+40 ★',
    rarity: 'legendary',
    weight: 3,
    color: '#b47408',
    textColor: '#fffbeb',
    kind: 'coins',
    amount: 40,
  },
];

export const CHEST_DEFS: ChestDef[] = [
  {
    tier: 'bronze',
    name: 'Бронзовый сундук',
    subtitle: 'Быстрый дроп монет, билетов и бустеров',
    priceCoins: 8,
    accent: '#b87333',
    image: '/src/assets/images/chest_bronze_vrpl_1798552172263.jpg',
    pityEvery: 5,
    pityMinRarity: 'rare',
    pityLabel: 'Гарант Редкая+ каждые 5 открытий',
    drops: [
      { id: 'br_c3', label: '+3 монеты', rarity: 'common', weight: 28, kind: 'coins', amount: 3 },
      { id: 'br_c6', label: '+6 монет', rarity: 'common', weight: 24, kind: 'coins', amount: 6 },
      { id: 'br_lucky', label: 'Бонус +3 очка', rarity: 'common', weight: 14, kind: 'item', itemId: 'lucky_bonus_3', qty: 1 },
      { id: 'br_ticket', label: 'Билет на Колесо', rarity: 'rare', weight: 12, kind: 'item', itemId: 'wheel_ticket', qty: 1 },
      { id: 'br_c12', label: '+12 монет', rarity: 'rare', weight: 9, kind: 'coins', amount: 12 },
      { id: 'br_ins', label: 'Страховка ставки', rarity: 'rare', weight: 6, kind: 'item', itemId: 'insurance_ticket', qty: 1 },
      { id: 'br_frame_em', label: 'Рамка «Изумрудное поле»', rarity: 'epic', weight: 4, kind: 'cosmetic', itemId: 'frame_emerald' },
      { id: 'br_c25', label: '+25 монет', rarity: 'epic', weight: 2, kind: 'coins', amount: 25 },
      { id: 'br_title_sc', label: 'Титул «Скаут тура»', rarity: 'legendary', weight: 1, kind: 'cosmetic', itemId: 'title_scout' },
    ],
  },
  {
    tier: 'gold',
    name: 'Золотой сундук',
    subtitle: 'Повышенные награды, бустеры ×2 и коллекционный стиль',
    priceCoins: 20,
    accent: '#d4a017',
    image: '/src/assets/images/chest_gold_vrpl_1798552173302.jpg',
    pityEvery: 5,
    pityMinRarity: 'epic',
    pityLabel: 'Гарант Эпическая+ каждые 5 открытий',
    drops: [
      { id: 'gd_c10', label: '+10 монет', rarity: 'common', weight: 20, kind: 'coins', amount: 10 },
      { id: 'gd_c18', label: '+18 монет', rarity: 'rare', weight: 22, kind: 'coins', amount: 18 },
      { id: 'gd_ins', label: 'Страховка ставки', rarity: 'rare', weight: 16, kind: 'item', itemId: 'insurance_ticket', qty: 1 },
      { id: 'gd_tickets2', label: '2 билета на Колесо', rarity: 'rare', weight: 12, kind: 'item', itemId: 'wheel_ticket', qty: 2 },
      { id: 'gd_x2', label: 'Удвоитель очков ×2', rarity: 'epic', weight: 11, kind: 'item', itemId: 'boost_x2_points', qty: 1 },
      { id: 'gd_c35', label: '+35 монет', rarity: 'epic', weight: 7, kind: 'coins', amount: 35 },
      { id: 'gd_frame_g', label: 'Рамка «Золото чемпиона»', rarity: 'epic', weight: 4.5, kind: 'cosmetic', itemId: 'frame_gold' },
      { id: 'gd_title_sn', label: 'Титул «Снайпер xG»', rarity: 'epic', weight: 3.5, kind: 'cosmetic', itemId: 'title_sniper' },
      { id: 'gd_badge_b', label: 'Значок «Золотой мяч»', rarity: 'epic', weight: 2, kind: 'cosmetic', itemId: 'badge_ball' },
      { id: 'gd_c65', label: '+65 монет', rarity: 'legendary', weight: 1.5, kind: 'coins', amount: 65 },
      { id: 'gd_title_or', label: 'Титул «Оракул РПЛ»', rarity: 'legendary', weight: 0.5, kind: 'cosmetic', itemId: 'title_oracle' },
    ],
  },
  {
    tier: 'legend',
    name: 'Легендарный сундук',
    subtitle: 'Минимум Эпическая награда и шанс на королевские предметы',
    priceCoins: 45,
    accent: '#f59e0b',
    image: '/src/assets/images/chest_legend_vrpl_1798552172719.jpg',
    pityEvery: 5,
    pityMinRarity: 'legendary',
    pityLabel: 'Гарант Легендарная каждые 5 открытий',
    drops: [
      { id: 'lg_c35', label: '+35 монет', rarity: 'epic', weight: 24, kind: 'coins', amount: 35 },
      { id: 'lg_x2_pack', label: '2 удвоителя очков ×2', rarity: 'epic', weight: 18, kind: 'item', itemId: 'boost_x2_points', qty: 2 },
      { id: 'lg_ins_pack', label: '2 страховки ставки', rarity: 'epic', weight: 14, kind: 'item', itemId: 'insurance_ticket', qty: 2 },
      { id: 'lg_frame_f', label: 'Рамка «Огненное дерби»', rarity: 'epic', weight: 10, kind: 'cosmetic', itemId: 'frame_fire' },
      { id: 'lg_badge_bt', label: 'Значок «Золотая бутса»', rarity: 'epic', weight: 8, kind: 'cosmetic', itemId: 'badge_boot' },
      { id: 'lg_c75', label: '+75 монет', rarity: 'legendary', weight: 8, kind: 'coins', amount: 75 },
      { id: 'lg_c120', label: 'Мега-джекпот: +120 монет', rarity: 'legendary', weight: 4, kind: 'coins', amount: 120 },
      { id: 'lg_frame_r', label: 'Рамка «Королевский триумф»', rarity: 'legendary', weight: 4, kind: 'cosmetic', itemId: 'frame_royal' },
      { id: 'lg_badge_cr', label: 'Значок «Корона лиги»', rarity: 'legendary', weight: 4, kind: 'cosmetic', itemId: 'badge_crown' },
      { id: 'lg_title_or', label: 'Титул «Оракул РПЛ»', rarity: 'legendary', weight: 3, kind: 'cosmetic', itemId: 'title_oracle' },
      { id: 'lg_title_lg', label: 'Титул «Легенда трибун»', rarity: 'legendary', weight: 3, kind: 'cosmetic', itemId: 'title_legend' },
    ],
  },
];

export const CHEST_MAP = new Map<ChestTier, ChestDef>(CHEST_DEFS.map((c) => [c.tier, c]));

export interface ShopDropRecord {
  id: string;
  at: string;
  source: 'wheel' | 'chest' | 'buy';
  sourceLabel: string;
  label: string;
  rarity: ShopRarity;
  coinsDelta: number;
  duplicateConverted?: boolean;
  itemId?: string;
}

export interface WalletShopState {
  inventory: Record<string, number>;
  freeChests: Record<ChestTier, number>;
  ownedCosmetics: string[];
  equipped: {
    frame: string;
    title: string;
    badge: string;
  };
  autoBoosters: {
    boost_x2_points: boolean;
    insurance_ticket: boolean;
    lucky_bonus_3: boolean;
  };
  lastFreeSpinAt: number;
  wheelSpins: number;
  wheelPityRare: number;
  wheelPityEpic: number;
  chestOpenCounts: Record<ChestTier, number>;
  chestPity: Record<ChestTier, number>;
  totalSpentCoins: number;
  recentDrops: ShopDropRecord[];
}

export function ensureShopState(wallet: any): WalletShopState {
  if (!wallet.shop || typeof wallet.shop !== 'object') {
    wallet.shop = {};
  }
  const s = wallet.shop as WalletShopState;
  if (!s.inventory || typeof s.inventory !== 'object') s.inventory = {};
  if (!s.freeChests || typeof s.freeChests !== 'object') {
    s.freeChests = { bronze: 0, gold: 0, legend: 0 };
  }
  for (const t of ['bronze', 'gold', 'legend'] as ChestTier[]) {
    s.freeChests[t] = Math.max(0, Math.floor(Number(s.freeChests[t] || 0)));
  }
  if (!Array.isArray(s.ownedCosmetics)) s.ownedCosmetics = [];
  if (!s.equipped || typeof s.equipped !== 'object') {
    s.equipped = { frame: '', title: '', badge: '' };
  }
  if (!s.autoBoosters || typeof s.autoBoosters !== 'object') {
    s.autoBoosters = { boost_x2_points: true, insurance_ticket: true, lucky_bonus_3: true };
  }
  s.lastFreeSpinAt = Math.max(0, Number(s.lastFreeSpinAt || 0));
  s.wheelSpins = Math.max(0, Math.floor(Number(s.wheelSpins || 0)));
  s.wheelPityRare = Math.max(0, Math.floor(Number(s.wheelPityRare || 0)));
  s.wheelPityEpic = Math.max(0, Math.floor(Number(s.wheelPityEpic || 0)));
  if (!s.chestOpenCounts || typeof s.chestOpenCounts !== 'object') {
    s.chestOpenCounts = { bronze: 0, gold: 0, legend: 0 };
  }
  if (!s.chestPity || typeof s.chestPity !== 'object') {
    s.chestPity = { bronze: 0, gold: 0, legend: 0 };
  }
  for (const t of ['bronze', 'gold', 'legend'] as ChestTier[]) {
    s.chestOpenCounts[t] = Math.max(0, Math.floor(Number(s.chestOpenCounts[t] || 0)));
    s.chestPity[t] = Math.max(0, Math.floor(Number(s.chestPity[t] || 0)));
  }
  s.totalSpentCoins = roundCoins(Math.max(0, Number(s.totalSpentCoins || 0)));
  if (!Array.isArray(s.recentDrops)) s.recentDrops = [];
  return s;
}

export function getEquippedCosmeticsSummary(shop: WalletShopState) {
  const frameItem = shop.equipped.frame ? SHOP_ITEM_MAP.get(shop.equipped.frame) : null;
  const titleItem = shop.equipped.title ? SHOP_ITEM_MAP.get(shop.equipped.title) : null;
  const badgeItem = shop.equipped.badge ? SHOP_ITEM_MAP.get(shop.equipped.badge) : null;
  return {
    frameId: frameItem?.id || '',
    frame: frameItem?.cosmeticText || '',
    titleId: titleItem?.id || '',
    title: titleItem?.cosmeticText || '',
    badgeId: badgeItem?.id || '',
    badge: badgeItem?.cosmeticText || '',
  };
}

export function syncEquippedToProfile(db: any, actorKey: string, shop: WalletShopState) {
  if (!db.ownerProfiles || !db.ownerProfiles[actorKey]) return;
  db.ownerProfiles[actorKey].shopCosmetics = getEquippedCosmeticsSummary(shop);
}

function pushDrop(shop: WalletShopState, rec: Omit<ShopDropRecord, 'id' | 'at'>) {
  const entry: ShopDropRecord = {
    id: 'dp_' + crypto.randomBytes(5).toString('hex'),
    at: new Date().toISOString(),
    ...rec,
  };
  shop.recentDrops.unshift(entry);
  if (shop.recentDrops.length > 24) shop.recentDrops.length = 24;
  return entry;
}

function pickWeighted<T extends { weight: number; rarity: ShopRarity }>(
  pool: T[],
  minRarity?: ShopRarity,
  rng: () => number = Math.random
): T {
  const minRank = minRarity ? RARITY_RANK[minRarity] : 0;
  const eligible = minRank > 0 ? pool.filter((x) => RARITY_RANK[x.rarity] >= minRank) : pool;
  const active = eligible.length ? eligible : pool;
  const totalWeight = active.reduce((s, x) => s + Math.max(0.0001, x.weight), 0);
  let r = rng() * totalWeight;
  for (const item of active) {
    r -= Math.max(0.0001, item.weight);
    if (r <= 0) return item;
  }
  return active[active.length - 1];
}

function secureRand(): number {
  return crypto.randomInt(0, 1_000_000) / 1_000_000;
}

export function rollWheelReward(
  shop: WalletShopState,
  rng: () => number = secureRand
): { segment: WheelSegmentDef; triggeredPity: ShopRarity | null } {
  const nextSpin = shop.wheelSpins + 1;
  let minRarity: ShopRarity | undefined;
  let triggeredPity: ShopRarity | null = null;

  if (shop.wheelPityEpic + 1 >= WHEEL_PITY_EPIC_EVERY) {
    minRarity = 'epic';
    triggeredPity = 'epic';
  } else if (shop.wheelPityRare + 1 >= WHEEL_PITY_RARE_EVERY) {
    minRarity = 'rare';
    triggeredPity = 'rare';
  }

  const seg = pickWeighted(WHEEL_SEGMENTS, minRarity, rng);
  shop.wheelSpins = nextSpin;
  if (RARITY_RANK[seg.rarity] >= RARITY_RANK.epic) {
    shop.wheelPityEpic = 0;
    shop.wheelPityRare = 0;
  } else if (RARITY_RANK[seg.rarity] >= RARITY_RANK.rare) {
    shop.wheelPityRare = 0;
    shop.wheelPityEpic += 1;
  } else {
    shop.wheelPityRare += 1;
    shop.wheelPityEpic += 1;
  }

  return { segment: seg, triggeredPity };
}

export function rollChestDrop(
  def: ChestDef,
  shop: WalletShopState,
  rng: () => number = secureRand
): { drop: ChestDropEntry; triggeredPity: boolean } {
  const nextPity = (shop.chestPity[def.tier] || 0) + 1;
  const isPity = nextPity >= def.pityEvery;
  const drop = pickWeighted(def.drops, isPity ? def.pityMinRarity : undefined, rng);
  shop.chestOpenCounts[def.tier] = (shop.chestOpenCounts[def.tier] || 0) + 1;
  if (RARITY_RANK[drop.rarity] >= RARITY_RANK[def.pityMinRarity]) {
    shop.chestPity[def.tier] = 0;
  } else {
    shop.chestPity[def.tier] = nextPity;
  }
  return { drop, triggeredPity: isPity };
}

export function applyActiveBoostersOnBet(wallet: any, pred: any): string[] {
  const shop = ensureShopState(wallet);
  const applied: string[] = [];

  if (shop.autoBoosters.boost_x2_points && (shop.inventory.boost_x2_points || 0) > 0) {
    shop.inventory.boost_x2_points -= 1;
    pred.boostX2 = true;
    applied.push('×2 очки');
  }
  if (shop.autoBoosters.insurance_ticket && (shop.inventory.insurance_ticket || 0) > 0) {
    shop.inventory.insurance_ticket -= 1;
    pred.insured = true;
    applied.push('Страховка 50%');
  }
  if (shop.autoBoosters.lucky_bonus_3 && (shop.inventory.lucky_bonus_3 || 0) > 0) {
    shop.inventory.lucky_bonus_3 -= 1;
    pred.luckyBonus3 = true;
    applied.push('+3 очка');
  }
  return applied;
}

export function buildShopSnapshot(
  ctx: AdServerContext,
  db: any,
  actor: { actorKey: string; type: string; teamId: string | null },
  wallet: any
) {
  const shop = ensureShopState(wallet);
  const now = Date.now();
  const freeSpinReadyAt = shop.lastFreeSpinAt > 0 ? shop.lastFreeSpinAt + WHEEL_FREE_COOLDOWN_MS : 0;
  const freeSpinReady = freeSpinReadyAt <= now;
  const clubTeam = actor.teamId ? ctx.team(actor.teamId) : null;
  const freeChestsTotal = (shop.freeChests.bronze || 0) + (shop.freeChests.gold || 0) + (shop.freeChests.legend || 0);

  return {
    coins: roundCoins(Number(wallet.coins || 0)),
    canUseClubGrant: Boolean(clubTeam && (actor.type === 'club' || actor.type === 'admin')),
    clubName: clubTeam?.name || null,
    items: SHOP_ITEMS,
    wheel: {
      spinCost: WHEEL_SPIN_COST,
      freeCooldownMs: WHEEL_FREE_COOLDOWN_MS,
      freeSpinReady,
      freeSpinReadyAt: freeSpinReady ? null : freeSpinReadyAt,
      pityRareEvery: WHEEL_PITY_RARE_EVERY,
      pityEpicEvery: WHEEL_PITY_EPIC_EVERY,
      pityRareProgress: shop.wheelPityRare,
      pityEpicProgress: shop.wheelPityEpic,
      totalSpins: shop.wheelSpins,
      tickets: shop.inventory.wheel_ticket || 0,
      segments: WHEEL_SEGMENTS.map((s) => ({
        ...s,
        chancePct: Math.round((s.weight / WHEEL_SEGMENTS.reduce((sum, x) => sum + x.weight, 0)) * 1000) / 10,
      })),
    },
    chests: CHEST_DEFS.map((c) => {
      const totalW = c.drops.reduce((sum, d) => sum + d.weight, 0);
      return {
        ...c,
        freeCount: shop.freeChests[c.tier] || 0,
        openedCount: shop.chestOpenCounts[c.tier] || 0,
        pityProgress: shop.chestPity[c.tier] || 0,
        drops: c.drops.map((d) => ({
          ...d,
          chancePct: Math.round((d.weight / totalW) * 1000) / 10,
        })),
      };
    }),
    inventory: { ...shop.inventory },
    freeChests: { ...shop.freeChests },
    freeChestsTotal,
    ownedCosmetics: [...shop.ownedCosmetics],
    totalCosmetics: COSMETIC_ITEMS.length,
    equipped: getEquippedCosmeticsSummary(shop),
    autoBoosters: { ...shop.autoBoosters },
    totalSpentCoins: shop.totalSpentCoins,
    recentDrops: shop.recentDrops.slice(0, 14),
  };
}

export function buildShopBadgeSummary(wallet: any) {
  const shop = ensureShopState(wallet);
  const now = Date.now();
  const freeSpinReady = (shop.lastFreeSpinAt > 0 ? shop.lastFreeSpinAt + WHEEL_FREE_COOLDOWN_MS : 0) <= now;
  const freeChestsTotal = (shop.freeChests.bronze || 0) + (shop.freeChests.gold || 0) + (shop.freeChests.legend || 0);
  return {
    freeSpinReady,
    freeChestsTotal,
    tickets: shop.inventory.wheel_ticket || 0,
    equipped: getEquippedCosmeticsSummary(shop),
  };
}

export function registerPredictionsShopRoutes(app: Express, ctx: AdServerContext) {
  const requireShopAdmin = (req: any, res: any, next: any) => {
    if (req?.me?.role === 'admin') return next();
    return res.status(403).json({
      error: 'Раздел «Магазин» сейчас в разработке',
      inDevelopment: true,
    });
  };
  app.use('/api/predictions/shop', requireShopAdmin);

  app.get('/api/predictions/shop', (req: any, res) => {
    const db = ctx.getDb();
    const hints = extractTgHintsFromReq(ctx, req);
    const actor = resolveActor(req);
    ensureOwnerProfile(ctx, actor.actorKey, hints.name, hints.photo, {
      tgId: hints.tgId,
      username: hints.username,
    });
    const wallet = ensureWallet(db, actor.actorKey);
    res.json({
      ok: 1,
      ...buildShopSnapshot(ctx, db, actor, wallet),
    });
  });

  app.post('/api/predictions/shop/buy', (req: any, res) => {
    const db = ctx.getDb();
    const hints = extractTgHintsFromReq(ctx, req);
    const actor = resolveActor(req);
    ensureOwnerProfile(ctx, actor.actorKey, hints.name, hints.photo, {
      tgId: hints.tgId,
      username: hints.username,
    });
    const wallet = ensureWallet(db, actor.actorKey);
    const shop = ensureShopState(wallet);

    const itemId = String(req.body?.itemId || '').trim();
    const item = SHOP_ITEM_MAP.get(itemId);
    if (!item) return ctx.fail(res, 'Товар не найден');

    const isCosmetic = item.category === 'frame' || item.category === 'title' || item.category === 'badge';
    const qty = isCosmetic ? 1 : Math.max(1, Math.min(10, Math.floor(Number(req.body?.qty || 1))));

    if (isCosmetic && shop.ownedCosmetics.includes(item.id)) {
      return ctx.fail(res, 'Этот предмет уже есть в вашей коллекции');
    }

    let clubTeam: any = null;
    if (item.requiresClub) {
      clubTeam = actor.teamId ? ctx.team(actor.teamId) : null;
      if (!clubTeam) {
        return ctx.fail(res, 'Грант клубу доступен только владельцам клубов (войдите по коду клуба)');
      }
    }

    const totalCost = roundCoins(item.priceCoins * qty);
    if (Number(wallet.coins || 0) < totalCost) {
      return ctx.fail(res, `Не хватает монет: нужно ${totalCost} мон., на балансе ${roundCoins(Number(wallet.coins || 0))} мон.`);
    }

    wallet.coins = roundCoins(Number(wallet.coins || 0) - totalCost);
    shop.totalSpentCoins = roundCoins(shop.totalSpentCoins + totalCost);

    const saveSlices: string[] = ['predictionWallets', 'ownerProfiles'];
    if (isCosmetic) {
      shop.ownedCosmetics.push(item.id);
      shop.equipped[item.category as CosmeticSlot] = item.id;
      syncEquippedToProfile(db, actor.actorKey, shop);
      pushDrop(shop, {
        source: 'buy',
        sourceLabel: 'Магазин',
        label: item.name,
        rarity: item.rarity,
        coinsDelta: -totalCost,
        itemId: item.id,
      });
    } else if (item.id === 'club_grant_25k' && clubTeam) {
      const eurAmount = 25_000 * qty;
      const prevBudget = Number(clubTeam.budget || 0);
      clubTeam.budget = prevBudget + eurAmount;
      if (Array.isArray(db.budgetHistory)) {
        db.budgetHistory.unshift({
          id: 'bh_' + ctx.uid(),
          teamId: clubTeam.id,
          type: 'prediction_shop_grant',
          typeLabel: 'Магазин прогнозов',
          amount: eurAmount,
          prevBudget,
          newBudget: clubTeam.budget,
          description: `Грант из магазина прогнозов (${qty}×€25 000)`,
          at: new Date().toISOString(),
        });
        if (db.budgetHistory.length > 2000) db.budgetHistory.length = 2000;
      }
      saveSlices.push('teams', 'budgetHistory');
      pushDrop(shop, {
        source: 'buy',
        sourceLabel: 'Магазин',
        label: `Грант клубу €${eurAmount.toLocaleString('ru-RU')}`,
        rarity: item.rarity,
        coinsDelta: -totalCost,
        itemId: item.id,
      });
    } else {
      shop.inventory[item.id] = (shop.inventory[item.id] || 0) + qty;
      pushDrop(shop, {
        source: 'buy',
        sourceLabel: 'Магазин',
        label: qty > 1 ? `${item.name} ×${qty}` : item.name,
        rarity: item.rarity,
        coinsDelta: -totalCost,
        itemId: item.id,
      });
    }

    ctx.save(saveSlices);
    res.json({
      ok: 1,
      item,
      qty,
      message: isCosmetic
        ? `Куплено и надето: «${item.name}»`
        : item.id === 'club_grant_25k'
          ? `Клубу ${clubTeam?.name || ''} начислено €${(25_000 * qty).toLocaleString('ru-RU')}!`
          : `Куплено: ${item.name}${qty > 1 ? ` ×${qty}` : ''}`,
      shop: buildShopSnapshot(ctx, db, actor, wallet),
    });
  });

  app.post('/api/predictions/shop/equip', (req: any, res) => {
    const db = ctx.getDb();
    const actor = resolveActor(req);
    const wallet = ensureWallet(db, actor.actorKey);
    const shop = ensureShopState(wallet);

    const itemId = String(req.body?.itemId || '').trim();
    const slotRaw = String(req.body?.slot || '').trim() as CosmeticSlot;

    if (!itemId) {
      if (slotRaw !== 'frame' && slotRaw !== 'title' && slotRaw !== 'badge') {
        return ctx.fail(res, 'Не указан слот для снятия предмета');
      }
      shop.equipped[slotRaw] = '';
      syncEquippedToProfile(db, actor.actorKey, shop);
      ctx.save(['predictionWallets', 'ownerProfiles']);
      return res.json({ ok: 1, message: 'Предмет снят', shop: buildShopSnapshot(ctx, db, actor, wallet) });
    }

    const item = SHOP_ITEM_MAP.get(itemId);
    if (!item || (item.category !== 'frame' && item.category !== 'title' && item.category !== 'badge')) {
      return ctx.fail(res, 'Предмет оформления не найден');
    }
    if (!shop.ownedCosmetics.includes(item.id)) {
      return ctx.fail(res, 'Сначала получите этот предмет в магазине, колесе или сундуке');
    }
    shop.equipped[item.category as CosmeticSlot] = item.id;
    syncEquippedToProfile(db, actor.actorKey, shop);
    ctx.save(['predictionWallets', 'ownerProfiles']);
    res.json({
      ok: 1,
      message: `Надето: «${item.name}»`,
      shop: buildShopSnapshot(ctx, db, actor, wallet),
    });
  });

  app.post('/api/predictions/shop/toggle-booster', (req: any, res) => {
    const db = ctx.getDb();
    const actor = resolveActor(req);
    const wallet = ensureWallet(db, actor.actorKey);
    const shop = ensureShopState(wallet);

    const booster = String(req.body?.booster || '').trim() as BoosterKey;
    if (booster !== 'boost_x2_points' && booster !== 'insurance_ticket' && booster !== 'lucky_bonus_3') {
      return ctx.fail(res, 'Неизвестный бустер');
    }
    const nextVal = req.body?.enabled !== undefined ? !!req.body.enabled : !shop.autoBoosters[booster];
    shop.autoBoosters[booster] = nextVal;
    ctx.save('predictionWallets');
    res.json({
      ok: 1,
      booster,
      enabled: nextVal,
      shop: buildShopSnapshot(ctx, db, actor, wallet),
    });
  });

  app.post('/api/predictions/shop/spin', (req: any, res) => {
    const db = ctx.getDb();
    const hints = extractTgHintsFromReq(ctx, req);
    const actor = resolveActor(req);
    ensureOwnerProfile(ctx, actor.actorKey, hints.name, hints.photo, {
      tgId: hints.tgId,
      username: hints.username,
    });
    const wallet = ensureWallet(db, actor.actorKey);
    const shop = ensureShopState(wallet);

    const now = Date.now();
    const freeReadyAt = shop.lastFreeSpinAt > 0 ? shop.lastFreeSpinAt + WHEEL_FREE_COOLDOWN_MS : 0;
    const canFree = freeReadyAt <= now;
    const preferTicket = req.body?.useTicket !== false;
    let paymentUsed: 'free' | 'ticket' | 'coins' = 'coins';

    if (canFree) {
      paymentUsed = 'free';
      shop.lastFreeSpinAt = now;
    } else if (preferTicket && (shop.inventory.wheel_ticket || 0) > 0) {
      paymentUsed = 'ticket';
      shop.inventory.wheel_ticket -= 1;
    } else {
      if (Number(wallet.coins || 0) < WHEEL_SPIN_COST) {
        return ctx.fail(res, `Не хватает монет: спин стоит ${WHEEL_SPIN_COST} мон., на балансе ${roundCoins(Number(wallet.coins || 0))} мон.`);
      }
      wallet.coins = roundCoins(Number(wallet.coins || 0) - WHEEL_SPIN_COST);
      shop.totalSpentCoins = roundCoins(shop.totalSpentCoins + WHEEL_SPIN_COST);
    }

    const { segment, triggeredPity } = rollWheelReward(shop);
    let coinsWon = 0;
    let itemWon: string | null = null;
    let chestWon: ChestTier | null = null;

    if (segment.kind === 'coins') {
      coinsWon = Number(segment.amount || 0);
      wallet.coins = roundCoins(Number(wallet.coins || 0) + coinsWon);
      wallet.totalEarnedCoins = roundCoins(Number(wallet.totalEarnedCoins || 0) + coinsWon);
    } else if (segment.kind === 'booster' && segment.itemId) {
      shop.inventory[segment.itemId] = (shop.inventory[segment.itemId] || 0) + 1;
      itemWon = segment.itemId;
    } else if (segment.kind === 'chest' && segment.chestTier) {
      shop.freeChests[segment.chestTier] = (shop.freeChests[segment.chestTier] || 0) + 1;
      chestWon = segment.chestTier;
    }

    const drop = pushDrop(shop, {
      source: 'wheel',
      sourceLabel: paymentUsed === 'free' ? 'Колесо (бесплатно)' : 'Колесо Фортуны',
      label: segment.label,
      rarity: segment.rarity,
      coinsDelta: paymentUsed === 'coins' ? roundCoins(coinsWon - WHEEL_SPIN_COST) : coinsWon,
      itemId: itemWon || undefined,
    });

    ctx.save('predictionWallets');
    res.json({
      ok: 1,
      paymentUsed,
      segmentIndex: segment.index,
      segment,
      coinsWon,
      itemWon,
      chestWon,
      triggeredPity,
      drop,
      shop: buildShopSnapshot(ctx, db, actor, wallet),
    });
  });

  app.post('/api/predictions/shop/open-chest', (req: any, res) => {
    const db = ctx.getDb();
    const hints = extractTgHintsFromReq(ctx, req);
    const actor = resolveActor(req);
    ensureOwnerProfile(ctx, actor.actorKey, hints.name, hints.photo, {
      tgId: hints.tgId,
      username: hints.username,
    });
    const wallet = ensureWallet(db, actor.actorKey);
    const shop = ensureShopState(wallet);

    const tier = String(req.body?.tier || 'bronze').trim() as ChestTier;
    const def = CHEST_MAP.get(tier);
    if (!def) return ctx.fail(res, 'Неизвестный тип сундука');

    const count = req.body?.count === 3 ? 3 : 1;
    const freeAvail = shop.freeChests[tier] || 0;
    const freeToUse = Math.min(count, freeAvail);
    const paidCount = count - freeToUse;
    const totalCost = roundCoins(def.priceCoins * paidCount);

    if (totalCost > 0 && Number(wallet.coins || 0) < totalCost) {
      return ctx.fail(res, `Не хватает монет: нужно ${totalCost} мон., на балансе ${roundCoins(Number(wallet.coins || 0))} мон.`);
    }

    if (freeToUse > 0) shop.freeChests[tier] -= freeToUse;
    if (totalCost > 0) {
      wallet.coins = roundCoins(Number(wallet.coins || 0) - totalCost);
      shop.totalSpentCoins = roundCoins(shop.totalSpentCoins + totalCost);
    }

    const rewards: Array<{
      id: string;
      label: string;
      rarity: ShopRarity;
      kind: string;
      coinsAwarded: number;
      duplicateConverted: boolean;
      itemId?: string;
      qty?: number;
      triggeredPity: boolean;
      icon: string;
    }> = [];

    for (let i = 0; i < count; i++) {
      const { drop: rolled, triggeredPity } = rollChestDrop(def, shop);
      let coinsAwarded = 0;
      let duplicateConverted = false;
      let displayLabel = rolled.label;
      let icon = '🎁';

      if (rolled.kind === 'coins') {
        coinsAwarded = Number(rolled.amount || 0);
        wallet.coins = roundCoins(Number(wallet.coins || 0) + coinsAwarded);
        wallet.totalEarnedCoins = roundCoins(Number(wallet.totalEarnedCoins || 0) + coinsAwarded);
        icon = '🪙';
      } else if (rolled.kind === 'item' && rolled.itemId) {
        const qty = Math.max(1, Number(rolled.qty || 1));
        shop.inventory[rolled.itemId] = (shop.inventory[rolled.itemId] || 0) + qty;
        const itemMeta = SHOP_ITEM_MAP.get(rolled.itemId);
        icon = itemMeta?.icon || '🎁';
      } else if (rolled.kind === 'cosmetic' && rolled.itemId) {
        const itemMeta = SHOP_ITEM_MAP.get(rolled.itemId);
        icon = itemMeta?.icon || '✨';
        if (shop.ownedCosmetics.includes(rolled.itemId)) {
          duplicateConverted = true;
          coinsAwarded = Number(itemMeta?.duplicateCoins || Math.round((itemMeta?.priceCoins || 16) * 0.45));
          wallet.coins = roundCoins(Number(wallet.coins || 0) + coinsAwarded);
          wallet.totalEarnedCoins = roundCoins(Number(wallet.totalEarnedCoins || 0) + coinsAwarded);
          displayLabel = `${rolled.label} (дубль → +${coinsAwarded} мон.)`;
        } else {
          shop.ownedCosmetics.push(rolled.itemId);
          if (itemMeta && (itemMeta.category === 'frame' || itemMeta.category === 'title' || itemMeta.category === 'badge')) {
            const slot = itemMeta.category as CosmeticSlot;
            if (!shop.equipped[slot]) {
              shop.equipped[slot] = itemMeta.id;
              syncEquippedToProfile(db, actor.actorKey, shop);
            }
          }
        }
      }

      pushDrop(shop, {
        source: 'chest',
        sourceLabel: def.name,
        label: displayLabel,
        rarity: rolled.rarity,
        coinsDelta: coinsAwarded,
        duplicateConverted,
        itemId: rolled.itemId,
      });

      rewards.push({
        id: rolled.id,
        label: displayLabel,
        rarity: rolled.rarity,
        kind: rolled.kind,
        coinsAwarded,
        duplicateConverted,
        itemId: rolled.itemId,
        qty: rolled.qty,
        triggeredPity,
        icon,
      });
    }

    ctx.save(['predictionWallets', 'ownerProfiles']);
    res.json({
      ok: 1,
      tier,
      chestName: def.name,
      count,
      freeUsed: freeToUse,
      totalCost,
      rewards,
      shop: buildShopSnapshot(ctx, db, actor, wallet),
    });
  });
}

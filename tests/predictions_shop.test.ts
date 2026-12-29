import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { Server } from "node:http";
import express from "express";
import {
  CHEST_DEFS,
  WHEEL_PITY_EPIC_EVERY,
  WHEEL_PITY_RARE_EVERY,
  WHEEL_SEGMENTS,
  WHEEL_SPIN_COST,
  applyActiveBoostersOnBet,
  ensureShopState,
  registerPredictionsShopRoutes,
  rollChestDrop,
  rollWheelReward,
} from "../server_ads/predictions_shop.ts";
import { SEASON_PRIZES, settlePredictionsForFixture } from "../server_ads/predictions_national_logic.ts";

describe("Predictions Coin Shop math & pity", () => {
  it("SEASON_PRIZES uses €200k/20, €100k/10, €50k/5 without cup", () => {
    assert.deepEqual(
      SEASON_PRIZES.map((p) => ({
        place: p.place,
        prizeEur: p.prizeEur,
        prizeCoins: p.prizeCoins,
        hasCup: p.hasCup,
      })),
      [
        { place: 1, prizeEur: 200_000, prizeCoins: 20, hasCup: false },
        { place: 2, prizeEur: 100_000, prizeCoins: 10, hasCup: false },
        { place: 3, prizeEur: 50_000, prizeCoins: 5, hasCup: false },
      ]
    );
  });

  it("wheel segment weights sum to exactly 100", () => {
    const total = WHEEL_SEGMENTS.reduce((s, seg) => s + seg.weight, 0);
    assert.equal(total, 100);
    assert.equal(WHEEL_SEGMENTS.length, 8);
  });

  it("every chest drop table sums to exactly 100", () => {
    assert.equal(CHEST_DEFS.length, 3);
    for (const chest of CHEST_DEFS) {
      const total = chest.drops.reduce((s, d) => s + d.weight, 0);
      assert.equal(total, 100, `Chest ${chest.tier} weights should sum to 100`);
    }
  });

  it("rollWheelReward guarantees Rare+ at spin 10 and Epic+ at spin 25", () => {
    const rank: Record<string, number> = { common: 0, rare: 1, epic: 2, legendary: 3 };
    const wallet: any = { coins: 100 };
    const shop = ensureShopState(wallet);

    // Force common roll (rng = 0 always hits first common segment)
    for (let i = 1; i < WHEEL_PITY_RARE_EVERY; i++) {
      const res = rollWheelReward(shop, () => 0);
      assert.equal(res.triggeredPity, null);
      assert.equal(res.segment.rarity, "common");
    }
    const rareRes = rollWheelReward(shop, () => 0);
    assert.equal(rareRes.triggeredPity, "rare");
    assert.ok(rank[rareRes.segment.rarity] >= rank.rare);
    assert.equal(shop.wheelPityRare, 0);

    // Advance directly to right before Epic pity
    shop.wheelPityEpic = WHEEL_PITY_EPIC_EVERY - 1;
    shop.wheelPityRare = 0;
    const epicRes = rollWheelReward(shop, () => 0);
    assert.equal(epicRes.triggeredPity, "epic");
    assert.ok(rank[epicRes.segment.rarity] >= rank.epic);
    assert.equal(shop.wheelPityEpic, 0);
    assert.equal(shop.wheelPityRare, 0);
  });

  it("rollChestDrop guarantees pity rarity on the pityEvery-th opening for every tier", () => {
    const rank: Record<string, number> = { common: 0, rare: 1, epic: 2, legendary: 3 };
    for (const chest of CHEST_DEFS) {
      const shop = ensureShopState({});
      shop.chestPity[chest.tier] = chest.pityEvery - 1;
      const res = rollChestDrop(chest, shop, () => 0);
      assert.equal(res.triggeredPity, true, `Expected pity trigger for ${chest.tier}`);
      assert.ok(
        rank[res.drop.rarity] >= rank[chest.pityMinRarity],
        `Expected ${chest.tier} pity drop >= ${chest.pityMinRarity}, got ${res.drop.rarity}`
      );
      assert.equal(shop.chestPity[chest.tier], 0);
    }
  });

  it("applyActiveBoostersOnBet consumes enabled boosters and skips disabled ones", () => {
    const wallet: any = { coins: 50 };
    const shop = ensureShopState(wallet);
    shop.inventory = { boost_x2_points: 2, insurance_ticket: 1, lucky_bonus_3: 1 };
    shop.autoBoosters = { boost_x2_points: true, insurance_ticket: false, lucky_bonus_3: true };

    const pred: any = {};
    const applied = applyActiveBoostersOnBet(wallet, pred);
    assert.deepEqual(applied, ["×2 очки", "+3 очка"]);
    assert.equal(pred.boostX2, true);
    assert.equal(pred.luckyBonus3, true);
    assert.equal(pred.insured, undefined);
    assert.equal(shop.inventory.boost_x2_points, 1);
    assert.equal(shop.inventory.insurance_ticket, 1);
    assert.equal(shop.inventory.lucky_bonus_3, 0);
  });

  it("settlePredictionsForFixture applies luckyBonus3, boostX2, and insured refund", () => {
    const db: any = {
      predictionWallets: {
        actor_win: { coins: 10, totalEarnedCoins: 0 },
        actor_loss: { coins: 10, totalEarnedCoins: 0 },
      },
      predictions: [
        {
          id: "p_win",
          fixtureId: "fx_1",
          actorKey: "actor_win",
          status: "pending",
          market: "outcome",
          pick: "1",
          stake: 2,
          odd: 2.0,
          luckyBonus3: true,
          boostX2: true,
        },
        {
          id: "p_loss",
          fixtureId: "fx_1",
          actorKey: "actor_loss",
          status: "pending",
          market: "outcome",
          pick: "2",
          stake: 4,
          odd: 2.5,
          insured: true,
        },
      ],
    };
    const ctx: any = {
      getDb: () => db,
      save: () => {},
      getMatchOfTheTourInfo: () => ({ isMatchOfTheTour: false }),
    };
    const fixture = { id: "fx_1", status: "done", hg: 2, ag: 0 };
    const settled = settlePredictionsForFixture(ctx, fixture);
    assert.equal(settled, 2);

    // Base pts = round(2 * 2.0 * 1.5) = 6; +3 lucky = 9; *2 boostX2 = 18
    assert.equal(db.predictions[0].status, "won");
    assert.equal(db.predictions[0].pointsAwarded, 18);
    assert.equal(db.predictions[0].coinsWon, 4);
    assert.equal(db.predictionWallets.actor_win.coins, 14);

    // Insured loss refunds 50% stake = 2 coins
    assert.equal(db.predictions[1].status, "lost");
    assert.equal(db.predictions[1].insuranceRefunded, 2);
    assert.equal(db.predictions[1].coinsWon, 2);
    assert.equal(db.predictionWallets.actor_loss.coins, 12);
  });
});

describe("Predictions Coin Shop HTTP routes", () => {
  let server: Server;
  let baseUrl = "";
  let currentRole: "guest" | "club" | "admin" = "admin";
  let currentTeamId: string | null = null;
  let uidSeq = 1;

  const db: any = {
    teams: [{ id: "t_zenit", name: "Зенит", budget: 100_000 }],
    budgetHistory: [],
    predictionWallets: {},
    ownerProfiles: {},
    predictions: [],
  };

  before(async () => {
    const app = express();
    app.use(express.json());
    app.use((req: any, _res, next) => {
      if (currentRole === "admin") {
        req.me = { role: "admin", teamId: currentTeamId };
        if (currentTeamId) req.body = { ...(req.body || {}), teamId: currentTeamId };
        else req.__verifiedTgAuth = { verified: true, tgId: "999001" };
      } else if (currentRole === "club") {
        req.me = { role: "club", teamId: currentTeamId };
      } else {
        req.me = null;
        req.__verifiedTgAuth = { verified: true, tgId: "999001" };
      }
      next();
    });

    const ctx: any = {
      getDb: () => db,
      save: () => {},
      fail: (res: any, msg: string, status = 400) => res.status(status).json({ error: msg }),
      team: (id: string) => db.teams.find((t: any) => t.id === id) || null,
      compName: (id: string) => id,
      uid: () => `u_${uidSeq++}`,
    };
    registerPredictionsShopRoutes(app, ctx);

    await new Promise<void>((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        const addr = server.address();
        if (addr && typeof addr === "object") {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => {
      if (!server) return resolve();
      server.close(() => resolve());
    });
  });

  const post = async (path: string, body: any) => {
    const res = await fetch(`${baseUrl}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    return { status: res.status, json: await res.json() as any };
  };

  const ADMIN_KEY = "admin:tg_999001";

  it("blocks non-admin callers with 403 'В разработке'", async () => {
    currentRole = "guest";
    currentTeamId = null;
    const gRes = await fetch(`${baseUrl}/api/predictions/shop`);
    assert.equal(gRes.status, 403);
    const gJson = (await gRes.json()) as any;
    assert.equal(gJson.inDevelopment, true);
    assert.match(gJson.error, /в разработке/i);

    currentRole = "club";
    currentTeamId = "t_zenit";
    const cRes = await post("/api/predictions/shop/spin", { useTicket: true });
    assert.equal(cRes.status, 403);
    assert.equal(cRes.json.inDevelopment, true);
  });

  it("GET /api/predictions/shop returns transparent wheel and chest odds for admin", async () => {
    currentRole = "admin";
    currentTeamId = null;
    db.predictionWallets[ADMIN_KEY] = { coins: 100 };

    const res = await fetch(`${baseUrl}/api/predictions/shop`);
    assert.equal(res.status, 200);
    const data = (await res.json()) as any;
    assert.equal(data.ok, 1);
    assert.equal(data.wheel.freeSpinReady, true);
    const wheelPctSum = data.wheel.segments.reduce((s: number, x: any) => s + x.chancePct, 0);
    assert.ok(Math.abs(wheelPctSum - 100) < 0.2);
    assert.equal(data.chests.length, 3);
    for (const c of data.chests) {
      const sum = c.drops.reduce((s: number, d: any) => s + d.chancePct, 0);
      assert.ok(Math.abs(sum - 100) < 0.2);
    }
  });

  it("buy & equip cosmetics, reject duplicate buy and unowned equip", async () => {
    currentRole = "admin";
    currentTeamId = null;
    db.predictionWallets[ADMIN_KEY] = { coins: 200 };

    // Buy emerald frame (15 coins)
    const buyFrame = await post("/api/predictions/shop/buy", { itemId: "frame_emerald" });
    assert.equal(buyFrame.status, 200);
    assert.equal(buyFrame.json.shop.equipped.frame, "emerald");
    assert.ok(buyFrame.json.shop.ownedCosmetics.includes("frame_emerald"));

    // Duplicate purchase blocked
    const dupBuy = await post("/api/predictions/shop/buy", { itemId: "frame_emerald" });
    assert.equal(dupBuy.status, 400);

    // Equipping unowned cosmetic blocked
    const badEq = await post("/api/predictions/shop/equip", { itemId: "frame_royal" });
    assert.equal(badEq.status, 400);

    // Unequip frame works
    const uneq = await post("/api/predictions/shop/equip", { itemId: "", slot: "frame" });
    assert.equal(uneq.status, 200);
    assert.equal(uneq.json.shop.equipped.frame, "");

    // Re-equip owned frame works
    const reEq = await post("/api/predictions/shop/equip", { itemId: "frame_emerald" });
    assert.equal(reEq.status, 200);
    assert.equal(reEq.json.shop.equipped.frame, "emerald");
  });

  it("spin uses free daily spin first, then ticket, then coins", async () => {
    currentRole = "admin";
    currentTeamId = null;
    const w: any = { coins: 20 };
    db.predictionWallets[ADMIN_KEY] = w;
    const shopState = ensureShopState(w);
    shopState.lastFreeSpinAt = 0;
    shopState.inventory.wheel_ticket = 1;

    const spin1 = await post("/api/predictions/shop/spin", { useTicket: true });
    assert.equal(spin1.status, 200);
    assert.equal(spin1.json.paymentUsed, "free");
    assert.equal(spin1.json.shop.wheel.freeSpinReady, false);

    const spin2 = await post("/api/predictions/shop/spin", { useTicket: true });
    assert.equal(spin2.status, 200);
    assert.equal(spin2.json.paymentUsed, "ticket");
    assert.equal(shopState.inventory.wheel_ticket, 0);

    const coinsBeforePaid = w.coins;
    const spin3 = await post("/api/predictions/shop/spin", { useTicket: true });
    assert.equal(spin3.status, 200);
    assert.equal(spin3.json.paymentUsed, "coins");
    assert.equal(w.coins, coinsBeforePaid - WHEEL_SPIN_COST + spin3.json.coinsWon);
  });

  it("open-chest consumes free chests first, supports count=3, and converts duplicate cosmetics", async () => {
    currentRole = "admin";
    currentTeamId = null;
    const w: any = { coins: 200 };
    db.predictionWallets[ADMIN_KEY] = w;
    const shopState = ensureShopState(w);
    shopState.freeChests.bronze = 1;
    // Mark all cosmetics owned so any cosmetic rolled converts to coins
    shopState.ownedCosmetics = [
      "frame_emerald",
      "frame_gold",
      "frame_fire",
      "frame_royal",
      "title_scout",
      "title_sniper",
      "title_oracle",
      "title_legend",
      "badge_ball",
      "badge_boot",
      "badge_crown",
    ];

    const open3 = await post("/api/predictions/shop/open-chest", { tier: "bronze", count: 3 });
    assert.equal(open3.status, 200);
    assert.equal(open3.json.freeUsed, 1);
    assert.equal(open3.json.totalCost, 16); // 2 paid bronze chests * 8
    assert.equal(open3.json.rewards.length, 3);
    assert.equal(shopState.freeChests.bronze, 0);
    for (const rw of open3.json.rewards) {
      if (rw.kind === "cosmetic") {
        assert.equal(rw.duplicateConverted, true);
        assert.ok(rw.coinsAwarded > 0);
      }
    }
  });

  it("club_grant_25k requires a club actor and credits team budget + budgetHistory", async () => {
    // Admin without teamId rejected
    currentRole = "admin";
    currentTeamId = null;
    const noClubBuy = await post("/api/predictions/shop/buy", { itemId: "club_grant_25k" });
    assert.equal(noClubBuy.status, 400);

    // Admin managing club succeeds
    currentRole = "admin";
    currentTeamId = "t_zenit";
    const snap = (await (await fetch(`${baseUrl}/api/predictions/shop?teamId=t_zenit`)).json()) as any;
    assert.equal(snap.canUseClubGrant, true);

    const wKey = "club:t_zenit";
    db.predictionWallets[wKey] = { coins: 50 };
    const beforeBudget = db.teams[0].budget;

    const clubBuy = await post("/api/predictions/shop/buy", { itemId: "club_grant_25k", qty: 1 });
    assert.equal(clubBuy.status, 200);
    assert.equal(db.teams[0].budget, beforeBudget + 25_000);
    assert.equal(db.budgetHistory.length, 1);
    assert.equal(db.budgetHistory[0].type, "prediction_shop_grant");
  });
});

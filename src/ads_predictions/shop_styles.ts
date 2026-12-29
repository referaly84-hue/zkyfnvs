export function ensureShopStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById('rpl_pred_shop_styles')) return;
  const st = document.createElement('style');
  st.id = 'rpl_pred_shop_styles';
  st.textContent = `
    /* Shop shared rarity colors */
    .pshop-wrap{
      display:flex;
      flex-direction:column;
      gap:16px;
      margin-top:4px;
    }

    /* Avatar cosmetic frames (used in hero, shop preview, leaderboard) */
    .vrpl-ava-frame{
      position:relative;
      display:inline-flex;
      align-items:center;
      justify-content:center;
      border-radius:50%;
      padding:2px;
      flex-shrink:0;
      transition:transform .2s cubic-bezier(.16,1,.3,1);
    }
    .vrpl-ava-frame.frame-emerald{
      background:linear-gradient(135deg,#10b981,#047857,#34d399);
      box-shadow:0 0 0 1px rgba(16,185,129,0.45);
    }
    .vrpl-ava-frame.frame-gold{
      background:linear-gradient(135deg,#fde047,#d97706,#fef08a,#b45309);
      box-shadow:0 0 10px rgba(217,119,6,0.35);
    }
    .vrpl-ava-frame.frame-fire{
      background:linear-gradient(135deg,#fb923c,#dc2626,#facc15,#b91c1c);
      box-shadow:0 0 12px rgba(220,38,38,0.4);
    }
    .vrpl-ava-frame.frame-royal{
      padding:3px;
      background:linear-gradient(135deg,#fef08a,#d97706,#fffbeb,#a16207,#fde047);
      box-shadow:0 0 0 1px rgba(254,240,138,0.8), 0 0 14px rgba(245,158,11,0.48);
    }
    .vrpl-ava-frame > img,
    .vrpl-ava-frame > .vrpl-ava-fallback{
      border:1.5px solid #0b281c !important;
      display:flex;
    }

    /* Banner */
    .pshop-banner{
      position:relative;
      border-radius:14px;
      overflow:hidden;
      background:#0b281c;
      border:1px solid #1f5c3f;
      min-height:132px;
      display:flex;
      align-items:stretch;
    }
    .pshop-banner-img{
      position:absolute;
      inset:0;
      width:100%;
      height:100%;
      object-fit:cover;
      opacity:.52;
      pointer-events:none;
    }
    .pshop-banner-scrim{
      position:relative;
      z-index:1;
      width:100%;
      padding:18px 20px;
      display:flex;
      flex-wrap:wrap;
      align-items:center;
      justify-content:space-between;
      gap:14px;
      background:linear-gradient(90deg,rgba(8,30,21,0.94) 0%,rgba(11,40,28,0.78) 58%,rgba(11,40,28,0.68) 100%);
      color:#f4f9f5;
    }
    .pshop-banner-kicker{
      font-size:12px;
      color:#cde2d4;
      margin-bottom:4px;
    }
    .pshop-banner-title{
      font:700 20px Unbounded,sans-serif;
      color:#ffffff;
      margin:0 0 4px;
      text-wrap:balance;
    }
    .pshop-banner-meta{
      font-size:12.5px;
      color:#d2e6d8;
      line-height:1.45;
      font-variant-numeric:tabular-nums;
    }
    .pshop-banner-actions{
      display:flex;
      align-items:center;
      gap:10px;
      flex-wrap:wrap;
    }
    .pshop-mute-btn{
      appearance:none;
      background:rgba(255,255,255,0.1);
      color:#f4f9f5;
      border:1px solid rgba(255,255,255,0.22);
      border-radius:8px;
      padding:8px 12px;
      font-size:12.5px;
      font-weight:600;
      cursor:pointer;
      white-space:nowrap;
      min-height:40px;
      transition:background .15s ease, transform .15s ease;
    }
    .pshop-mute-btn:hover{background:rgba(255,255,255,0.18);}

    /* Internal sub-navigation */
    .pshop-subnav{
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:10px;
      flex-wrap:wrap;
    }
    .pshop-seg{
      display:inline-flex;
      gap:4px;
      padding:4px;
      border-radius:10px;
      background:#e7f0ea;
      border:1px solid #cbdcd1;
    }
    .pshop-seg-btn{
      appearance:none;
      border:0;
      background:transparent;
      color:#2d4a3a;
      font:600 13px Onest,system-ui,sans-serif;
      padding:8px 14px;
      border-radius:7px;
      cursor:pointer;
      white-space:nowrap;
      min-height:38px;
      transition:background .16s ease, color .16s ease, box-shadow .16s ease;
    }
    .pshop-seg-btn:hover{color:#0d2f21;}
    .pshop-seg-btn.on{
      background:#0d2f21;
      color:#f0c419;
      box-shadow:0 2px 8px rgba(13,47,33,0.18);
    }

    /* Main Arena Grid: Wheel + Chests */
    .pshop-arena-grid{
      display:grid;
      grid-template-columns:minmax(0, 410px) minmax(0, 1fr);
      gap:16px;
      align-items:stretch;
    }
    @media (max-width:960px){
      .pshop-arena-grid{grid-template-columns:1fr;}
    }

    /* Wheel Card */
    .pshop-wheel-card{
      background:linear-gradient(165deg,#0b281c 0%,#123d2b 100%);
      border:1px solid #225e42;
      border-radius:14px;
      padding:18px;
      color:#f4f9f5;
      display:flex;
      flex-direction:column;
      gap:14px;
      overflow:hidden;
    }
    .pshop-card-head{
      display:flex;
      align-items:flex-start;
      justify-content:space-between;
      gap:10px;
    }
    .pshop-card-title{
      font:700 17px Unbounded,sans-serif;
      margin:0;
      color:#ffffff;
    }
    .pshop-card-sub{
      font-size:12.5px;
      color:#c1d9c9;
      margin-top:3px;
      line-height:1.4;
    }
    .pshop-wheel-stage{
      position:relative;
      width:100%;
      max-width:308px;
      aspect-ratio:1/1;
      margin:4px auto 0;
      display:flex;
      align-items:center;
      justify-content:center;
    }
    .pshop-wheel-rim{
      position:relative;
      width:100%;
      height:100%;
      border-radius:50%;
      padding:9px;
      background:radial-gradient(circle at 30% 25%, #fde047, #b47408 55%, #5c3a04 100%);
      box-shadow:0 12px 28px rgba(0,0,0,0.42), inset 0 1px 4px rgba(255,255,255,0.45);
    }
    .pshop-wheel-rotor{
      width:100%;
      height:100%;
      border-radius:50%;
      overflow:hidden;
      background:#0e3323;
      will-change:transform;
      transform:rotate(0deg);
    }
    .pshop-wheel-svg{
      width:100%;
      height:100%;
      display:block;
    }
    .pshop-wheel-hub{
      position:absolute;
      top:50%;
      left:50%;
      transform:translate(-50%,-50%);
      width:54px;
      height:54px;
      border-radius:50%;
      background:radial-gradient(circle at 35% 30%, #fef08a, #d97706 70%, #78350f 100%);
      border:3px solid #0b281c;
      box-shadow:0 4px 12px rgba(0,0,0,0.45);
      display:flex;
      align-items:center;
      justify-content:center;
      font:800 13px Unbounded,sans-serif;
      color:#291502;
      pointer-events:none;
    }
    .pshop-wheel-pointer{
      position:absolute;
      top:-8px;
      left:50%;
      transform:translateX(-50%) rotate(0deg);
      transform-origin:50% 10px;
      z-index:5;
      filter:drop-shadow(0 4px 6px rgba(0,0,0,0.5));
      transition:transform .07s ease-out;
      pointer-events:none;
    }
    .pshop-wheel-pointer.tick{
      transform:translateX(-50%) rotate(-18deg);
    }
    .pshop-spin-btn{
      appearance:none;
      width:100%;
      min-height:46px;
      padding:12px 18px;
      border:0;
      border-radius:10px;
      background:linear-gradient(135deg,#facc15 0%,#eab308 60%,#d97706 100%);
      color:#1e1402;
      font:700 14px Unbounded,Onest,sans-serif;
      cursor:pointer;
      box-shadow:0 6px 18px rgba(234,179,8,0.28);
      transition:transform .16s cubic-bezier(.16,1,.3,1), filter .16s ease, opacity .16s ease;
      white-space:nowrap;
    }
    .pshop-spin-btn:hover:not(:disabled){
      transform:translateY(-1px);
      filter:brightness(1.05);
    }
    .pshop-spin-btn:active:not(:disabled){transform:scale(0.985);}
    .pshop-spin-btn:disabled{opacity:.55;cursor:not-allowed;transform:none;}
    .pshop-spin-btn.is-free{
      background:linear-gradient(135deg,#34d399 0%,#10b981 55%,#facc15 100%);
      color:#052216;
      box-shadow:0 6px 22px rgba(52,211,153,0.34);
    }

    /* Pity meter */
    .pshop-pity{
      display:flex;
      flex-direction:column;
      gap:6px;
      font-size:12px;
      color:#c9e0d0;
      font-variant-numeric:tabular-nums;
    }
    .pshop-pity-row{
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:8px;
    }
    .pshop-pity-track{
      height:6px;
      border-radius:999px;
      background:rgba(255,255,255,0.12);
      overflow:hidden;
    }
    .pshop-pity-track.light{
      background:#e5eee8;
    }
    .pshop-pity-fill{
      height:100%;
      border-radius:999px;
      background:linear-gradient(90deg,#34d399,#facc15);
      transform-origin:left center;
      transition:transform .35s cubic-bezier(.16,1,.3,1);
    }
    .pshop-pity-fill.epic{
      background:linear-gradient(90deg,#a855f7,#f59e0b);
    }
    .pshop-pity-fill.rare{
      background:linear-gradient(90deg,#0284c7,#38bdf8);
    }
    .pshop-pity-fill.gold{
      background:linear-gradient(90deg,#d97706,#fde047);
    }

    /* Odds details */
    .pshop-odds-details{
      font-size:12px;
      color:#c4dacb;
      border-top:1px solid rgba(255,255,255,0.12);
      padding-top:10px;
    }
    .pshop-odds-details.light{
      color:#486353;
      border-top-color:#d8e5dc;
    }
    .pshop-odds-details summary{
      cursor:pointer;
      font-weight:600;
      user-select:none;
      list-style:none;
      display:flex;
      align-items:center;
      justify-content:space-between;
    }
    .pshop-odds-details summary::-webkit-details-marker{display:none;}
    .pshop-odds-list{
      margin-top:8px;
      display:flex;
      flex-direction:column;
      gap:4px;
      font-variant-numeric:tabular-nums;
    }
    .pshop-odds-item{
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:8px;
      padding:2px 0;
    }

    /* Chests grid */
    .pshop-chests-panel{
      display:flex;
      flex-direction:column;
      gap:14px;
    }
    .pshop-chests-grid{
      display:grid;
      grid-template-columns:repeat(3,minmax(0,1fr));
      gap:12px;
      flex:1;
    }
    @media (max-width:1180px){
      .pshop-chests-grid{grid-template-columns:repeat(auto-fit,minmax(210px,1fr));}
    }
    .pshop-chest-card{
      background:linear-gradient(180deg,#0f3323 0%,#0b261a 100%);
      border:1px solid #245c41;
      border-radius:14px;
      padding:14px;
      color:#f4f9f5;
      display:flex;
      flex-direction:column;
      justify-content:space-between;
      gap:12px;
      transition:transform .2s cubic-bezier(.16,1,.3,1), border-color .2s ease, box-shadow .2s ease;
    }
    .pshop-chest-card:hover{
      transform:translateY(-3px);
      border-color:var(--ch-accent,#f0c419);
      box-shadow:0 12px 24px rgba(11,40,28,0.22);
    }
    .pshop-chest-card.tier-gold{
      border-color:rgba(212,160,23,0.55);
    }
    .pshop-chest-card.tier-legend{
      border-color:rgba(245,158,11,0.72);
      background:linear-gradient(180deg,#1a2f22 0%,#0f2218 65%,#1c1608 100%);
    }
    .pshop-chest-art-wrap{
      position:relative;
      aspect-ratio:1/1;
      width:100%;
      max-width:176px;
      margin:0 auto;
      border-radius:12px;
      overflow:hidden;
      background:#0b281c;
      display:flex;
      align-items:center;
      justify-content:center;
    }
    .pshop-chest-art{
      width:100%;
      height:100%;
      object-fit:cover;
      transition:transform .28s cubic-bezier(.16,1,.3,1);
    }
    .pshop-chest-card:hover .pshop-chest-art{
      transform:scale(1.06);
    }
    .pshop-chest-title{
      font:700 15px Unbounded,sans-serif;
      color:#ffffff;
      margin:0;
      text-align:center;
    }
    .pshop-chest-sub{
      font-size:12px;
      color:#c2d9c9;
      text-align:center;
      line-height:1.35;
      margin-top:4px;
    }
    .pshop-chest-actions{
      display:flex;
      flex-direction:column;
      gap:6px;
    }
    .pshop-chest-open-btn{
      appearance:none;
      width:100%;
      min-height:42px;
      padding:9px 14px;
      border:0;
      border-radius:9px;
      font:700 13px Onest,system-ui,sans-serif;
      background:linear-gradient(135deg,#f0c419,#d97706);
      color:#1f1302;
      cursor:pointer;
      transition:transform .15s ease, filter .15s ease, opacity .15s ease;
      white-space:nowrap;
    }
    .pshop-chest-open-btn:hover:not(:disabled){filter:brightness(1.06);transform:translateY(-1px);}
    .pshop-chest-open-btn:disabled{opacity:.5;cursor:not-allowed;transform:none;}
    .pshop-chest-open-btn.is-free{
      background:linear-gradient(135deg,#34d399,#10b981);
      color:#052618;
    }
    .pshop-chest-x3-btn{
      appearance:none;
      width:100%;
      min-height:36px;
      padding:7px 10px;
      border:1px solid rgba(240,196,25,0.4);
      border-radius:8px;
      background:rgba(255,255,255,0.06);
      color:#fde68a;
      font:600 12px Onest,system-ui,sans-serif;
      cursor:pointer;
      white-space:nowrap;
      transition:background .15s ease, opacity .15s ease;
    }
    .pshop-chest-x3-btn:hover:not(:disabled){background:rgba(240,196,25,0.16);}
    .pshop-chest-x3-btn:disabled{opacity:.42;cursor:not-allowed;}

    /* Direct items grid */
    .pshop-section-title{
      font:700 16px Unbounded,sans-serif;
      color:#0d2f21;
      margin:0 0 4px;
    }
    .pshop-items-grid{
      display:grid;
      grid-template-columns:repeat(auto-fill,minmax(240px,1fr));
      gap:12px;
    }
    .pshop-item-card{
      background:#ffffff;
      border:1px solid #d4e2d8;
      border-radius:12px;
      padding:14px;
      display:flex;
      flex-direction:column;
      justify-content:space-between;
      gap:12px;
      transition:border-color .16s ease, transform .16s ease, box-shadow .16s ease;
    }
    .pshop-item-card:hover{
      border-color:#98bca5;
      transform:translateY(-2px);
      box-shadow:0 8px 20px rgba(13,47,33,0.07);
    }
    .pshop-item-card.r-rare{border-top:2px solid #0284c7;}
    .pshop-item-card.r-epic{border-top:2px solid #9333ea;}
    .pshop-item-card.r-legendary{border-top:2px solid #d97706;}
    .pshop-item-top{
      display:flex;
      align-items:flex-start;
      gap:12px;
    }
    .pshop-item-ico{
      width:44px;
      height:44px;
      border-radius:10px;
      background:#f2f8f4;
      display:flex;
      align-items:center;
      justify-content:center;
      font-size:22px;
      flex-shrink:0;
      border:1px solid #dce8e0;
    }
    .pshop-item-name{
      font-weight:700;
      font-size:14px;
      color:#0d2f21;
      line-height:1.25;
    }
    .pshop-item-meta{
      font-size:11.5px;
      color:#5b7365;
      margin-top:2px;
    }
    .pshop-item-desc{
      font-size:12.5px;
      color:#3d5446;
      line-height:1.4;
      margin-top:6px;
    }
    .pshop-item-foot{
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:8px;
      flex-wrap:wrap;
      padding-top:10px;
      border-top:1px solid #ebf2ed;
    }
    .pshop-price-txt{
      font:700 13.5px Onest,system-ui,sans-serif;
      color:#92400e;
      font-variant-numeric:tabular-nums;
      white-space:nowrap;
    }
    .pshop-buy-btn{
      appearance:none;
      min-height:38px;
      padding:8px 14px;
      border:0;
      border-radius:8px;
      background:#0d2f21;
      color:#f0c419;
      font:700 12.5px Onest,system-ui,sans-serif;
      cursor:pointer;
      white-space:nowrap;
      transition:transform .14s ease, background .14s ease, opacity .14s ease;
    }
    .pshop-buy-btn:hover:not(:disabled){background:#164a34;transform:translateY(-1px);}
    .pshop-buy-btn:disabled{opacity:.48;cursor:not-allowed;transform:none;}
    .pshop-buy-btn.alt{
      background:#eef5f0;
      color:#0d2f21;
      border:1px solid #c5d9cc;
    }
    .pshop-buy-btn.alt:hover:not(:disabled){background:#dfece3;}
    .pshop-buy-btn.equipped{
      background:#dcfce7;
      color:#166534;
      border:1px solid #86efac;
    }

    /* Recent drops list */
    .pshop-drops-row{
      display:grid;
      grid-template-columns:repeat(auto-fill,minmax(220px,1fr));
      gap:8px;
    }
    .pshop-drop-row{
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:8px;
      padding:8px 11px;
      border-radius:9px;
      background:#f6faf7;
      border:1px solid #dde8e0;
      font-size:12.5px;
      font-variant-numeric:tabular-nums;
    }
    .pshop-rarity-dot{
      font-weight:700;
    }
    .rarity-common{color:#64748b;}
    .rarity-rare{color:#0284c7;}
    .rarity-epic{color:#9333ea;}
    .rarity-legendary{color:#b45309;}

    /* Dark rarity labels inside dark cards */
    .pshop-dark .rarity-common{color:#cbd5e1;}
    .pshop-dark .rarity-rare{color:#7dd3fc;}
    .pshop-dark .rarity-epic{color:#e9d5ff;}
    .pshop-dark .rarity-legendary{color:#fde047;}

    /* Cinematic Reveal Stage Modal */
    .pshop-stage-wrap{
      position:relative;
      overflow:hidden;
      padding:22px 18px 18px;
      background:radial-gradient(circle at 50% 35%, #174b35 0%, #0b2419 68%, #071710 100%);
      color:#f4f9f5;
      border-radius:14px;
      text-align:center;
      min-height:330px;
      display:flex;
      flex-direction:column;
      align-items:center;
      justify-content:center;
      gap:14px;
    }
    .pshop-stage-rays{
      position:absolute;
      width:360px;
      height:360px;
      top:50%;
      left:50%;
      transform:translate(-50%,-54%) scale(0.6);
      border-radius:50%;
      background:conic-gradient(from 0deg, transparent 0 18deg, rgba(250,204,21,0.22) 18deg 36deg, transparent 36deg 54deg, rgba(250,204,21,0.18) 54deg 72deg, transparent 72deg 90deg, rgba(250,204,21,0.22) 90deg 108deg, transparent 108deg 126deg, rgba(250,204,21,0.18) 126deg 144deg, transparent 144deg 162deg, rgba(250,204,21,0.22) 162deg 180deg, transparent 180deg 198deg, rgba(250,204,21,0.18) 198deg 216deg, transparent 216deg 234deg, rgba(250,204,21,0.22) 234deg 252deg, transparent 252deg 270deg, rgba(250,204,21,0.18) 270deg 288deg, transparent 288deg 306deg, rgba(250,204,21,0.22) 306deg 324deg, transparent 324deg 342deg, rgba(250,204,21,0.18) 342deg 360deg);
      opacity:0;
      pointer-events:none;
      transition:opacity .4s ease, transform .5s cubic-bezier(.16,1,.3,1);
    }
    .pshop-stage-rays.on{
      opacity:1;
      transform:translate(-50%,-54%) scale(1.1);
      animation:pshopRaysSpin 16s linear infinite;
    }
    @keyframes pshopRaysSpin{
      from{transform:translate(-50%,-54%) rotate(0deg) scale(1.1);}
      to{transform:translate(-50%,-54%) rotate(360deg) scale(1.1);}
    }
    .pshop-stage-chest-img{
      position:relative;
      z-index:2;
      width:184px;
      height:184px;
      border-radius:16px;
      object-fit:cover;
      box-shadow:0 16px 36px rgba(0,0,0,0.48);
    }
    .pshop-stage-chest-img.is-shaking{
      animation:pshopChestShake 0.72s cubic-bezier(.36,.07,.19,.97) both;
    }
    @keyframes pshopChestShake{
      0%{transform:scale(1) rotate(0deg);}
      15%{transform:scale(1.06) rotate(-5deg);}
      30%{transform:scale(1.1) rotate(5deg);}
      45%{transform:scale(1.14) rotate(-6deg);}
      60%{transform:scale(1.18) rotate(6deg);}
      75%{transform:scale(1.22) rotate(-3deg);}
      88%{transform:scale(1.28) rotate(2deg);}
      100%{transform:scale(0.1) rotate(0deg);opacity:0;}
    }
    .pshop-reveal-grid{
      position:relative;
      z-index:3;
      display:flex;
      flex-wrap:wrap;
      justify-content:center;
      gap:12px;
      width:100%;
    }
    .pshop-reveal-card{
      flex:1 1 160px;
      max-width:260px;
      padding:16px 14px;
      border-radius:14px;
      background:rgba(12,42,29,0.92);
      border:1.5px solid rgba(255,255,255,0.22);
      box-shadow:0 10px 26px rgba(0,0,0,0.38);
      animation:pshopCardPop .42s cubic-bezier(.16,1,.3,1) both;
    }
    .pshop-reveal-card.r-rare{
      border-color:#38bdf8;
      box-shadow:0 0 24px rgba(56,189,248,0.28);
    }
    .pshop-reveal-card.r-epic{
      border-color:#c084fc;
      box-shadow:0 0 28px rgba(192,132,252,0.36);
    }
    .pshop-reveal-card.r-legendary{
      border-color:#facc15;
      background:linear-gradient(160deg,#2b2005 0%,#122b1e 75%);
      box-shadow:0 0 34px rgba(250,204,21,0.48);
    }
    @keyframes pshopCardPop{
      0%{opacity:0;transform:translateY(18px) scale(0.72);}
      65%{opacity:1;transform:translateY(-4px) scale(1.04);}
      100%{opacity:1;transform:translateY(0) scale(1);}
    }
    .pshop-reveal-ico{
      font-size:40px;
      line-height:1;
      margin-bottom:8px;
    }
    .pshop-reveal-rarity{
      font-size:11.5px;
      font-weight:700;
      margin-bottom:4px;
    }
    .pshop-reveal-title{
      font:700 15px Unbounded,Onest,sans-serif;
      color:#ffffff;
      line-height:1.3;
    }
    .pshop-reveal-sub{
      font-size:12px;
      color:#cbe2d3;
      margin-top:6px;
    }
    .pshop-stage-btns{
      position:relative;
      z-index:3;
      display:flex;
      flex-wrap:wrap;
      justify-content:center;
      gap:10px;
      margin-top:6px;
    }
    .pshop-confetti-layer{
      position:absolute;
      inset:0;
      overflow:hidden;
      pointer-events:none;
      z-index:4;
    }
    .pshop-conf{
      position:absolute;
      top:-12px;
      width:8px;
      height:12px;
      border-radius:2px;
      opacity:0.95;
      animation:pshopConfFall 1.6s cubic-bezier(.22,.61,.36,1) forwards;
    }
    @keyframes pshopConfFall{
      0%{transform:translate3d(0,0,0) rotate(0deg);opacity:1;}
      100%{transform:translate3d(var(--dx,0px), 340px, 0) rotate(var(--rot,540deg));opacity:0;}
    }

    @media (prefers-reduced-motion: reduce){
      .pshop-stage-rays.on,
      .pshop-stage-chest-img.is-shaking,
      .pshop-reveal-card,
      .pshop-conf{
        animation:none !important;
      }
      .pshop-wheel-rotor,
      .pshop-chest-card,
      .pshop-item-card{
        transition:none !important;
      }
    }
  `;
  document.head.appendChild(st);
}

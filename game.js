/* =====================================================================
   フリーレンの魔法水族館  ―  魔法魚 育成ゲーム
   葬送のフリーレンの世界観をモチーフにしたファンゲーム
   （原作画像は使用せず、絵文字＋CSSで表現しています）
   ===================================================================== */

"use strict";

/* ---------- 魔法魚 図鑑データ ---------- */
const SPECIES = [
  // common
  { id: "kobalt",  name: "コバルトメダカ", emoji: "🐟", rarity: "common", desc: "森のせせらぎに棲む、いちばん身近な魔法魚。" },
  { id: "frill",   name: "フリルグッピー", emoji: "🐠", rarity: "common", desc: "ひらひらの尾びれが旅人を和ませる。" },
  { id: "pond",    name: "ぬまヌシ",       emoji: "🐡", rarity: "common", desc: "ふくれっつらだが、なでると意外となつく。" },
  // rare
  { id: "aqua",    name: "アクアドラゴン", emoji: "🐉", rarity: "rare",   desc: "水の魔力をまとう小竜。エサをよく食べる。" },
  { id: "lumi",    name: "ルミナクラゲ",   emoji: "🪼", rarity: "rare",   desc: "夜になるとほのかに光り、水槽を照らす。" },
  { id: "shrimp",  name: "マナエビ",       emoji: "🦐", rarity: "rare",   desc: "魔晶石を少しずつ生み出すといわれる。" },
  // epic
  { id: "octo",    name: "ソウソウダコ",   emoji: "🐙", rarity: "epic",   desc: "八本の足で器用に水草を整える賢い魚。" },
  { id: "turtle",  name: "センネンガメ",   emoji: "🐢", rarity: "epic",   desc: "千年生きるとも。フリーレンのお気に入り。" },
  // legend
  { id: "whale",   name: "ヒンメルクジラ", emoji: "🐋", rarity: "legend", desc: "勇者の名を冠した伝説の魔法魚。希望を運ぶ。" },
];

const RARITY = {
  common: { jp: "コモン",      cls: "r-common", bg: "bg-common", grow: 1.0, value: 3,  hatchWeight: 60 },
  rare:   { jp: "レア",        cls: "r-rare",   bg: "bg-rare",   grow: 0.75, value: 10, hatchWeight: 28 },
  epic:   { jp: "エピック",    cls: "r-epic",   bg: "bg-epic",   grow: 0.5,  value: 30, hatchWeight: 10 },
  legend: { jp: "レジェンド",  cls: "r-legend", bg: "bg-legend", grow: 0.3,  value: 90, hatchWeight: 2  },
};

/* 成長ステージ（見た目スケール） */
const STAGES = [
  { name: "ちのお", min: 0,   scale: 0.55 },
  { name: "わかうお", min: 35,  scale: 0.8  },
  { name: "せいぎょ", min: 70,  scale: 1.05 },
  { name: "ぬし",    min: 100, scale: 1.35 },
];

/* ---------- なかま（フリーレンのキャラ） ---------- */
const PARTY = [
  { id: "frieren", name: "フリーレン", role: "館長 / 魔法魚研究家", emoji: "🧝‍♀️", color: "#7a6fb0",
    questText: (g) => `魔法魚を ${g.dexCount}/${SPECIES.length} 種類 発見した`, goal: () => state.dexFound.length,
    target: SPECIES.length, reward: { gems: 150 }, claimKey: "q_frieren" },
  { id: "fern", name: "フェルン", role: "お店番 / お世話係", emoji: "🧙‍♀️", color: "#3f7a9a",
    questText: () => `エサを 30回 あげる（${Math.min(state.stats.feeds,30)}/30）`, goal: () => state.stats.feeds,
    target: 30, reward: { food: 20 }, claimKey: "q_fern" },
  { id: "stark", name: "シュタルク", role: "用心棒 / そうじ番", emoji: "🪓", color: "#9a5a3f",
    questText: () => `水槽を 15回 そうじする（${Math.min(state.stats.cleans,15)}/15）`, goal: () => state.stats.cleans,
    target: 15, reward: { gems: 60 }, claimKey: "q_stark" },
  { id: "himmel", name: "ヒンメル", role: "勇者 / 心の支え", emoji: "🗡️", color: "#c2a14a",
    questText: () => `魚を「ぬし」まで育てる（${state.fish.filter(f=>f.growth>=100).length}/1）`,
    goal: () => state.fish.filter(f=>f.growth>=100).length, target: 1, reward: { gems: 100, food: 10 }, claimKey: "q_himmel" },
];

/* ---------- ショップ ---------- */
const SHOP = [
  { id: "food10", name: "エサ ×10", emoji: "🍤", desc: "魔法魚の大好物。", cost: 15, cur: "gems",
    apply: () => { state.food += 10; } },
  { id: "food50", name: "エサ ×50", emoji: "🍱", desc: "おまとめでお得。", cost: 60, cur: "gems",
    apply: () => { state.food += 50; } },
  { id: "egg",    name: "魔法のタマゴ", emoji: "🥚", desc: "どんな魚が孵るかはお楽しみ。", cost: 40, cur: "gems",
    apply: hatchEgg },
  { id: "egg_premium", name: "きらめくタマゴ", emoji: "✨🥚", desc: "レア以上が出やすい！", cost: 120, cur: "gems",
    apply: () => hatchEgg(true) },
  { id: "clean",  name: "おそうじセット", emoji: "🧴", desc: "水を一気にピカピカに。", cost: 10, cur: "gems",
    apply: () => { state.clean = 100; } },
];

/* ---------- セーブデータ ---------- */
const SAVE_KEY = "frieren_aquarium_save_v1";
const DEFAULT_STATE = () => ({
  gems: 80,
  food: 15,
  clean: 100,
  fish: [],
  dexFound: [],
  claimed: {},
  stats: { feeds: 0, cleans: 0, pets: 0 },
  lastTick: Date.now(),
  nextFishId: 1,
});

let state = load();

function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return Object.assign(DEFAULT_STATE(), JSON.parse(raw));
  } catch (e) { /* ignore */ }
  const s = DEFAULT_STATE();
  // 初期魚を1匹プレゼント
  s.fish.push(makeFish("kobalt", s));
  s.dexFound.push("kobalt");
  return s;
}
function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) {}
}

function makeFish(speciesId, s = state) {
  return {
    fid: s.nextFishId++,
    species: speciesId,
    growth: 0,        // 0-100
    happy: 70,        // 0-100
    fed: 0,
    born: Date.now(),
    x: 20 + Math.random() * 60,
    y: 20 + Math.random() * 50,
  };
}

/* ---------- DOM ---------- */
const $ = (id) => document.getElementById(id);
const fishLayer = $("fishLayer");
const fishEls = new Map(); // fid -> {el, vx, vy}

/* =====================================================================
   タブ切替
   ===================================================================== */
document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b === btn));
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.id === "tab-" + tab));
    if (tab === "shop") renderShop();
    if (tab === "dex") renderDex();
    if (tab === "party") renderParty();
  });
});

/* =====================================================================
   水槽の魚レンダリング & アニメ
   ===================================================================== */
function syncFishEls() {
  // 追加
  state.fish.forEach((f) => {
    if (!fishEls.has(f.fid)) {
      const sp = SPECIES.find((s) => s.id === f.species);
      const el = document.createElement("div");
      el.className = "fish";
      el.innerHTML = `<span class="label"></span>${sp.emoji}`;
      el.dataset.fid = f.fid;
      el.addEventListener("click", (e) => { e.stopPropagation(); showFishDetail(f.fid); });
      fishLayer.appendChild(el);
      fishEls.set(f.fid, {
        el,
        vx: (Math.random() < 0.5 ? -1 : 1) * (0.15 + Math.random() * 0.15),
        vy: (Math.random() - 0.5) * 0.1,
      });
    }
  });
  // 削除
  for (const [fid, obj] of fishEls) {
    if (!state.fish.find((f) => f.fid === fid)) {
      obj.el.remove();
      fishEls.delete(fid);
    }
  }
}

function animate() {
  state.fish.forEach((f) => {
    const obj = fishEls.get(f.fid);
    if (!obj) return;
    f.x += obj.vx;
    f.y += obj.vy;
    // 壁で反射
    if (f.x < 4) { f.x = 4; obj.vx = Math.abs(obj.vx); }
    if (f.x > 90) { f.x = 90; obj.vx = -Math.abs(obj.vx); }
    if (f.y < 8) { f.y = 8; obj.vy = Math.abs(obj.vy); }
    if (f.y > 78) { f.y = 78; obj.vy = -Math.abs(obj.vy); }
    // たまに方向転換
    if (Math.random() < 0.01) obj.vy = (Math.random() - 0.5) * 0.12;
    if (Math.random() < 0.004) obj.vx = -obj.vx;

    const stage = stageOf(f);
    obj.el.style.left = f.x + "%";
    obj.el.style.top = f.y + "%";
    obj.el.style.transform = `scale(${stage.scale}) scaleX(${obj.vx < 0 ? -1 : 1})`;
    obj.el.querySelector(".label").textContent = SPECIES.find(s=>s.id===f.species).name;
  });
  requestAnimationFrame(animate);
}

function stageOf(f) {
  let st = STAGES[0];
  for (const s of STAGES) if (f.growth >= s.min) st = s;
  return st;
}

/* =====================================================================
   ゲームループ（成長・空腹・水質）
   ===================================================================== */
function tick() {
  const now = Date.now();
  const dtMin = (now - state.lastTick) / 60000; // 経過分
  state.lastTick = now;

  // 水は徐々に汚れる
  state.clean = clamp(state.clean - dtMin * 1.2, 0, 100);

  state.fish.forEach((f) => {
    const sp = SPECIES.find((s) => s.id === f.species);
    const rar = RARITY[sp.rarity];
    // 満腹度が成長を後押し
    const fedBoost = f.fed > 0 ? 1 : 0.25;
    const cleanBoost = state.clean > 40 ? 1 : 0.4;
    if (f.growth < 100) {
      f.growth = clamp(f.growth + dtMin * 6 * rar.grow * fedBoost * cleanBoost, 0, 100);
    }
    // エサは時間で減る
    f.fed = clamp(f.fed - dtMin * 0.8, 0, 100);
    // 機嫌：満腹＆きれいな水で上がる
    const targetHappy = (f.fed > 20 ? 40 : 0) + (state.clean > 50 ? 40 : 0) + 20;
    f.happy = clamp(f.happy + (targetHappy - f.happy) * Math.min(dtMin, 1) * 0.5, 0, 100);
  });

  updateHUD();
  save();
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

/* =====================================================================
   アクション
   ===================================================================== */
$("btnFeed").addEventListener("click", () => {
  if (state.food <= 0) { toast("エサが足りないよ！お店でどうぞ"); return; }
  if (state.fish.length === 0) { toast("水槽に魚がいないよ"); return; }
  const cost = Math.min(state.food, state.fish.length);
  state.food -= cost;
  state.stats.feeds++;
  state.fish.forEach((f) => {
    f.fed = clamp(f.fed + 35, 0, 100);
    f.happy = clamp(f.happy + 8, 0, 100);
    const obj = fishEls.get(f.fid);
    if (obj) { obj.el.classList.add("happy"); setTimeout(() => obj.el.classList.remove("happy"), 500); }
  });
  dropFood();
  updateHUD();
  save();
  toast("もぐもぐ…🍤 みんな嬉しそう！");
});

$("btnClean").addEventListener("click", () => {
  if (state.clean >= 99) { toast("水はもうピカピカだよ✨"); return; }
  state.clean = 100;
  state.stats.cleans++;
  updateHUD();
  save();
  toast("ゴシゴシ…🧹 水がきれいになった！");
});

$("btnPet").addEventListener("click", () => {
  if (state.fish.length === 0) { toast("水槽に魚がいないよ"); return; }
  state.stats.pets++;
  state.fish.forEach((f) => {
    f.happy = clamp(f.happy + 12, 0, 100);
    const obj = fishEls.get(f.fid);
    if (obj) spawnHeart(f.x, f.y);
  });
  // ご機嫌だと魔晶石をくれることがある
  if (Math.random() < 0.3) {
    const g = 1 + Math.floor(Math.random() * 3);
    state.gems += g;
    toast(`なでなで…✨ ${g}💎 もらった！`);
  } else {
    toast("なでなで…✨ 魚たちがなついてる");
  }
  updateHUD();
  save();
});

$("tank").addEventListener("click", () => {
  $("fishDetail").innerHTML = '<p class="hint">魚をタップすると詳細が見られるよ。</p>';
});

function dropFood() {
  for (let i = 0; i < 6; i++) {
    const p = document.createElement("div");
    p.className = "food-pellet";
    p.textContent = "🍤";
    p.style.left = 10 + Math.random() * 80 + "%";
    p.style.top = "-6%";
    p.style.animationDelay = Math.random() * 0.4 + "s";
    $("tank").appendChild(p);
    setTimeout(() => p.remove(), 2800);
  }
}
function spawnHeart(x, y) {
  const h = document.createElement("div");
  h.className = "heart";
  h.textContent = ["💖", "💙", "💚", "✨"][Math.floor(Math.random() * 4)];
  h.style.left = x + "%";
  h.style.top = y + "%";
  $("tank").appendChild(h);
  setTimeout(() => h.remove(), 1100);
}

/* =====================================================================
   魚の詳細
   ===================================================================== */
function showFishDetail(fid) {
  const f = state.fish.find((x) => x.fid === fid);
  if (!f) return;
  const sp = SPECIES.find((s) => s.id === f.species);
  const rar = RARITY[sp.rarity];
  const stage = stageOf(f);
  const ageMin = Math.floor((Date.now() - f.born) / 60000);
  $("fishDetail").innerHTML = `
    <p class="fd-name">${sp.emoji} ${sp.name}
      <span class="fd-rarity ${rar.bg}" style="color:#04131f">${rar.jp}</span>
    </p>
    <div class="fd-row">成長：${stage.name}（${Math.floor(f.growth)}%）</div>
    <div class="bar bar-grow"><i style="width:${f.growth}%"></i></div>
    <div class="fd-row">きげん：${Math.floor(f.happy)}% ／ 満腹：${Math.floor(f.fed)}%</div>
    <div class="bar bar-hap"><i style="width:${f.happy}%"></i></div>
    <div class="fd-row">年れい：${ageMin}分 ／ ${sp.desc}</div>
    ${f.growth >= 100 ? `<button class="buy-btn gem" id="sellFish">🏞️ 旅立たせる（+${rar.value}💎）</button>` : ""}
  `;
  const sell = $("sellFish");
  if (sell) sell.addEventListener("click", () => releaseFish(fid));
}

function releaseFish(fid) {
  const f = state.fish.find((x) => x.fid === fid);
  if (!f) return;
  const sp = SPECIES.find((s) => s.id === f.species);
  const rar = RARITY[sp.rarity];
  state.gems += rar.value;
  state.fish = state.fish.filter((x) => x.fid !== fid);
  $("fishDetail").innerHTML = '<p class="hint">大きく育った魚は、広い世界へ旅立っていった…🌊</p>';
  syncFishEls();
  updateHUD();
  save();
  toast(`${sp.name} が旅立ち、${rar.value}💎 を残してくれた`);
}

/* =====================================================================
   タマゴ孵化（ガチャ）
   ===================================================================== */
function hatchEgg(premium = false) {
  if (state.fish.length >= 8) { toast("水槽がいっぱい！魚を旅立たせてね"); return false; }
  const pool = SPECIES.map((sp) => {
    let w = RARITY[sp.rarity].hatchWeight;
    if (premium && sp.rarity === "common") w *= 0.25;
    if (premium && sp.rarity !== "common") w *= 2;
    return { sp, w };
  });
  const total = pool.reduce((a, b) => a + b.w, 0);
  let r = Math.random() * total;
  let picked = pool[0].sp;
  for (const p of pool) { if ((r -= p.w) <= 0) { picked = p.sp; break; } }

  state.fish.push(makeFish(picked.id));
  const isNew = !state.dexFound.includes(picked.id);
  if (isNew) state.dexFound.push(picked.id);
  syncFishEls();
  updateHUD();
  save();
  showHatchModal(picked, isNew);
  return true;
}

function showHatchModal(sp, isNew) {
  const rar = RARITY[sp.rarity];
  $("modal").innerHTML = `
    <div class="modal-emoji">${sp.emoji}</div>
    <h3 class="${rar.cls}">${sp.name}</h3>
    <p>${rar.jp}${isNew ? " ・ <b style='color:var(--gold)'>NEW!</b>" : ""}<br>${sp.desc}</p>
    <button class="modal-btn" id="modalOk">よろしくね！</button>
  `;
  $("modalOverlay").classList.add("show");
  $("modalOk").addEventListener("click", () => $("modalOverlay").classList.remove("show"));
}
$("modalOverlay").addEventListener("click", (e) => {
  if (e.target === $("modalOverlay")) $("modalOverlay").classList.remove("show");
});

/* =====================================================================
   ショップ描画
   ===================================================================== */
const FERN_LINES = [
  "「無駄づかいは、しないでくださいね。」",
  "「いいものが入荷していますよ。」",
  "「フリーレン様もよく買っていかれます。」",
  "「お代は、きっちりいただきます。」",
];
function renderShop() {
  $("fernLine").textContent = FERN_LINES[Math.floor(Math.random() * FERN_LINES.length)];
  $("shopGrid").innerHTML = SHOP.map((item) => `
    <div class="shop-card">
      <div class="shop-emoji">${item.emoji}</div>
      <div class="shop-name">${item.name}</div>
      <div class="shop-desc">${item.desc}</div>
      <button class="buy-btn gem" data-buy="${item.id}">${item.cost} 💎</button>
    </div>
  `).join("");
  $("shopGrid").querySelectorAll("[data-buy]").forEach((btn) => {
    btn.addEventListener("click", () => buy(btn.dataset.buy));
  });
}
function buy(id) {
  const item = SHOP.find((s) => s.id === id);
  if (!item) return;
  if (state.gems < item.cost) { toast("魔晶石が足りないよ💎"); return; }
  // egg系は容量チェックを apply 内で行い、失敗時は返金
  const before = state.fish.length;
  state.gems -= item.cost;
  const res = item.apply();
  if (res === false) { state.gems += item.cost; return; } // 孵化失敗→返金
  updateHUD();
  renderShop();
  save();
  if (!id.startsWith("egg")) toast(`${item.name} を購入！`);
}

/* =====================================================================
   図鑑描画
   ===================================================================== */
function renderDex() {
  $("dexProgress").textContent = `${state.dexFound.length} / ${SPECIES.length} 種類 発見`;
  $("dexGrid").innerHTML = SPECIES.map((sp) => {
    const found = state.dexFound.includes(sp.id);
    const rar = RARITY[sp.rarity];
    return `
      <div class="dex-card ${found ? "" : "locked"}">
        <span class="rarity-dot ${rar.bg}"></span>
        <div class="${found ? "dex-emoji" : "dex-locked-emoji"}">${found ? sp.emoji : "❓"}</div>
        <div class="dex-name ${rar.cls}">${found ? sp.name : "？？？"}</div>
        <div class="dex-r">${rar.jp}</div>
      </div>`;
  }).join("");
}

/* =====================================================================
   なかま（クエスト）描画
   ===================================================================== */
function renderParty() {
  state.dexCount = state.dexFound.length;
  $("partyList").innerHTML = PARTY.map((p) => {
    const cur = Math.min(p.goal(), p.target);
    const done = p.goal() >= p.target;
    const claimed = state.claimed[p.claimKey];
    const rewardText = [
      p.reward.gems ? `${p.reward.gems}💎` : "",
      p.reward.food ? `エサ${p.reward.food}🍤` : "",
    ].filter(Boolean).join(" ＋ ");
    let btn;
    if (claimed) btn = `<button class="party-claim" disabled>受取済み ✓</button>`;
    else if (done) btn = `<button class="party-claim" data-claim="${p.id}">報酬 ${rewardText} を受け取る</button>`;
    else btn = `<button class="party-claim" disabled>達成で ${rewardText}</button>`;
    return `
      <div class="party-card">
        <div class="party-avatar" style="background:${p.color}33;border:1px solid ${p.color}">${p.emoji}</div>
        <div>
          <p class="party-name">${p.name}</p>
          <p class="party-role">${p.role}</p>
          <p class="party-quest">クエスト：${p.questText(state)}</p>
          ${btn}
        </div>
      </div>`;
  }).join("");
  $("partyList").querySelectorAll("[data-claim]").forEach((btn) => {
    btn.addEventListener("click", () => claimQuest(btn.dataset.claim));
  });
}
function claimQuest(id) {
  const p = PARTY.find((x) => x.id === id);
  if (!p || state.claimed[p.claimKey] || p.goal() < p.target) return;
  state.claimed[p.claimKey] = true;
  if (p.reward.gems) state.gems += p.reward.gems;
  if (p.reward.food) state.food += p.reward.food;
  updateHUD();
  renderParty();
  save();
  toast(`${p.name} から報酬を受け取った！`);
}

/* =====================================================================
   HUD / トースト / 時計
   ===================================================================== */
function updateHUD() {
  $("hudGems").textContent = Math.floor(state.gems);
  $("hudFood").textContent = Math.floor(state.food);
  $("hudClean").textContent = Math.floor(state.clean) + "%";
}
let toastTimer;
function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
}
function updateClock() {
  const d = new Date();
  $("sbTime").textContent =
    String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}

/* =====================================================================
   背景の泡
   ===================================================================== */
function initBubbles() {
  const wrap = $("bubbles");
  for (let i = 0; i < 14; i++) {
    const b = document.createElement("span");
    const size = 4 + Math.random() * 10;
    b.style.width = size + "px";
    b.style.height = size + "px";
    b.style.left = Math.random() * 100 + "%";
    b.style.animationDuration = 4 + Math.random() * 5 + "s";
    b.style.animationDelay = Math.random() * 5 + "s";
    wrap.appendChild(b);
  }
}

/* =====================================================================
   起動
   ===================================================================== */
function init() {
  updateClock();
  setInterval(updateClock, 10000);
  initBubbles();
  syncFishEls();
  updateHUD();
  animate();
  tick();
  setInterval(tick, 3000); // 3秒ごとに状態更新
  // オフライン経過分を最初のtickで反映済み
}
init();

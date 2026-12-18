// Smart shopping list — implements docs/smart-shopping-list-skill.md
// Data (Firestore): weeks/<sunday>/items {n,q,u,d,x,by,t},
// memory/cats {map}, memory/names {map}, prices/catalog {map}, receipts {date,wk,store,total,discounts,paid,n}
const CATEGORIES = {
  produce: "🥬 ירקות ופירות", bakery: "🍞 לחם ומאפים", meat: "🍗 בשר, עוף ודגים",
  dairy: "🧀 מוצרי חלב וביצים", frozen: "🧊 קפואים", pantry: "🥫 יבשים ורטבים",
  cleaning: "🧴 ניקיון ופארם", other: "📦 שונות"
};
const CATEGORY_ORDER = Object.keys(CATEGORIES);
const CAT_EMOJI = {produce:"🥬",bakery:"🍞",meat:"🍗",dairy:"🧀",frozen:"🧊",pantry:"🥫",cleaning:"🧴",other:"📦"};

const KEYWORDS = {
  produce: ["עגבניות","עגבנייה","מלפפונים","מלפפון","בצל ירוק","בצל","תפוחי אדמה","גזר","פלפל","חסה","כוסברה","פטרוזיליה","לימון","תפוחים","תפוחי עץ","בננות","בננה","אבוקדו","תפוזים","ענבים","אשכולית","פומלה","בזיליקום","שום","חציל","קישוא","בטטה","אבטיח","מלון","אגס","אפרסק","שזיף","תות","רימון","מנגו","אננס","סלרי","כרוב","ברוקולי","כרובית","פטריות","דלעת","סלק","צנון","נענע","שמיר","קולורבי","דובדבנים","משמש","נקטרינה","אפרסמון","גויאבה","קיווי"],
  bakery: ["לחם","לחמניות","לחמנייה","פיתות","פיתה","חלה","באגט","טורטיות","טורטייה","קרואסון","עוגה","עוגיות","בייגל","לאפה","לחם שיפון","לחם מלא","פוקצ'ה","ג'בטה"],
  meat: ["חזה עוף","שניצל","פרגיות","פרגית","בשר טחון","כרעיים","סלמון","אמנון","נקניקיות","נקניק","עוף","בשר","הודו","דג","קבב","המבורגר","כנפיים","אסאדו","סטייק","כבד","לבבות","דגים","טונה טרייה","בקר","כבש","צלעות","שוקיים"],
  dairy: ["חלב","קוטג'","קוטג","גבינה לבנה","גבינה צהובה","גבנצ","לאבנה","שמנת","יוגורט","מעדנים","מעדן","חמאה","ביצים","בולגרית","שוקו","גבינה","פרו","מילקי","לבן","אשל","גיל","מוצרלה","צפתית","עמק","בצק לבורקסים","שקית חלב","פטה","ריקוטה","מסקרפונה","קצפת"],
  frozen: ["שעועית ירוקה קפואה","אפונה","בורקס","פיצה קפואה","גלידה","שניצל תירס","אדממה","שניצל דג","צ'יפס","מלוואח","ג'חנון","בצק עלים","ירקות קפואים","תירס קפוא","פירות קפואים"],
  pantry: ["קטשופ","מיונז","סריראצה","דבש","אורז","פסטה","קוסקוס","פתיתים","קמח","סוכר","שמן","טחינה","חומוס","טונה","רסק עגבניות","רסק","קורנפלקס","קפה","תה","במבה","ביסלי","שוקולד","מים","שתייה","תבלינים","פולנטה","שום גבישי","חומץ","חרדל","ריבה","עדשים","שעועית","קינואה","ספגטי","אטריות","שימורים","תירס","זיתים","מלפפון חמוץ","חטיף","אגוזים","שקדים","גרנולה","שיבולת שועל","מלח","פלפל שחור","פפריקה","כמון","קינמון","וניל","אבקת אפייה","שמרים","קקאו","ממרח","חלווה","קרקרים","בייגלה","מיץ","קולה","סודה","בירה","יין"],
  cleaning: ["נייר טואלט","מגבות נייר","נייר סופג","סבון כלים","סבון","אבקת כביסה","מרכך","אקונומיקה","שקיות זבל","שקיות אשפה","שמפו","משחת שיניים","מברשת שיניים","דאודורנט","טיטולים","חיתולים","מגבונים","קיסמי שיניים","שקיות לכריכים","קרם","תחבושות","טמפונים","ג'ל כביסה","מסיר שומנים","ספוג","מטליות","נוזל רצפות","מרכך שיער","סכין גילוח","קצף גילוח"]
};

const FINALS = {"ם":"מ","ן":"נ","ץ":"צ","ף":"פ","ך":"כ"};
function normalize(s) {
  return String(s || "").replace(/[֑-ׇ]/g, "").replace(/׳/g, "'")
    .replace(/[םןץףך]/g, c => FINALS[c]).replace(/\s+/g, " ").trim().toLowerCase();
}

function autoCategory(name) {
  const n = normalize(name);
  if (n.includes("קפוא")) return "frozen";
  let best = null, bestLen = 0;
  for (const cat of CATEGORY_ORDER) {
    for (const kw of KEYWORDS[cat] || []) {
      const k = normalize(kw);
      if (n.includes(k) && k.length > bestLen) { best = cat; bestLen = k.length; }
    }
  }
  return best || "other";
}

function parseQuantity(text) {
  let t = text.trim();
  const units = {"קילו":"ק\"ג","ק\"ג":"ק\"ג","קג":"ק\"ג","גרם":"גרם","ליטר":"ליטר","מ\"ל":"מ\"ל","חבילה":"חבילה","חבילות":"חבילה","מארז":"מארז","מארזים":"מארז","שקית":"שקית","שקיות":"שקית","קופסה":"קופסה","קופסאות":"קופסה","בקבוק":"בקבוק","בקבוקים":"בקבוק","צנצנת":"צנצנת","צנצנות":"צנצנת","קרטון":"קרטון","קרטונים":"קרטון","מגש":"מגש","מגשים":"מגש","יחידה":"יח'","יחידות":"יח'"};
  const words = {"חצי":0.5,"רבע":0.25,"אחד":1,"אחת":1,"שניים":2,"שתי":2,"שני":2,"שלושה":3,"שלוש":3,"ארבעה":4,"ארבע":4,"חמישה":5,"חמש":5,"שישה":6,"שש":6,"תריסר":1};
  let m = t.match(/^תריסר\s+(.+)$/);
  if (m) return {q:1, u:"קרטון", name:m[1].trim(), explicit:true};
  m = t.match(/^(\d+(?:[.,]\d+)?)\s+(\S+)\s+(.+)$/);
  if (m && units[m[2]]) return {q:parseFloat(m[1].replace(",",".")), u:units[m[2]], name:m[3].trim(), explicit:true};
  m = t.match(/^(\S+)\s+(\S+)\s+(.+)$/);
  if (m && words[m[1]] && units[m[2]]) return {q:words[m[1]], u:units[m[2]], name:m[3].trim(), explicit:true};
  m = t.match(/^(\S+)\s+(.+)$/);
  if (m && units[m[1]]) return {q:1, u:units[m[1]], name:m[2].trim(), explicit:true};
  m = t.match(/^(\d+(?:[.,]\d+)?)\s+(.+)$/);
  if (m) return {q:parseFloat(m[1].replace(",",".")), u:"יח'", name:m[2].trim(), explicit:true};
  return {q:null, u:"יח'", name:t, explicit:false};
}

// prices/catalog matching: exact normalized, else longest key at a word start (>=3 letters)
function priceFor(name) {
  const map = priceCatalog.map || {};
  const n = normalize(name);
  for (const [key, val] of Object.entries(map)) if (normalize(key) === n) return val;
  let best = null, bestLen = 0;
  for (const [key, val] of Object.entries(map)) {
    const k = normalize(key);
    if (k.length >= 3 && (n.startsWith(k) || n.includes(" " + k)) && k.length > bestLen) { best = val; bestLen = k.length; }
  }
  return best;
}

function estimate(item) {
  const entry = priceFor(item.n);
  if (!entry || entry.p == null) return null;
  const q = item.q ?? 1;
  if (entry.k) {
    if (item.u === "ק\"ג") return entry.p * q;
    if (item.u === "גרם") return entry.p * q / 1000;
    return entry.w ? entry.p * entry.w * q : null;
  }
  return entry.p * q;
}

const $ = id => document.getElementById(id);
const cfg = window.SHOPPING_CONFIG || {};
const configured = cfg.firebase && cfg.firebase.apiKey && cfg.firebase.apiKey !== "REPLACE_ME";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmtMoney = n => "₪" + n.toFixed(2);

function sundayId(date) {
  const d = new Date(date); d.setHours(0,0,0,0); d.setDate(d.getDate() - d.getDay());
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}
function addDays(id, days) {
  const d = new Date(id + "T00:00:00"); d.setDate(d.getDate() + days);
  return sundayId(d) === id && days % 7 === 0 ? id : `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}
function fmtDate(id) { const d = new Date(id + "T00:00:00"); return `${String(d.getDate()).padStart(2,"0")}.${String(d.getMonth()+1).padStart(2,"0")}`; }

let currentWeek = sundayId(new Date());
let viewWeek = currentWeek;
let items = [], receipts = [];
let catMemory = {map:{}}, nameMemory = {map:{}}, priceCatalog = {map:{}};
let user = null, store = null, editing = null;

function classify(name, chosen) {
  if (chosen && chosen !== "auto") return chosen;
  const n = normalize(name);
  if (catMemory.map[n]) return catMemory.map[n];
  const known = Object.entries(nameMemory.map).find(([k]) => normalize(k) === n);
  if (known) return known[1].d;
  return autoCategory(name);
}

function render() {
  const year = new Date(viewWeek + "T00:00:00").getFullYear();
  $("week-label").textContent = `שבוע ${fmtDate(viewWeek)} – ${fmtDate(addDays(viewWeek,6))}.${year}`;
  $("next-week").disabled = viewWeek >= currentWeek;
  const readOnly = viewWeek < currentWeek;
  $("past-banner").hidden = !readOnly;
  $("goto-current").hidden = !readOnly;
  $("add-form").hidden = readOnly;
  document.querySelector(".help").hidden = readOnly;
  document.querySelector(".my-name").hidden = readOnly;
  $("clear-bought").hidden = readOnly;
  $("clear-all").hidden = readOnly;

  const left = items.filter(i => !i.x);
  $("remaining-count").textContent = `נשארו ${left.length} מתוך ${items.length}`;
  $("expected").textContent = `סל צפוי: ${fmtMoney(items.reduce((s,i)=>s+(estimate(i)||0),0))}`;
  $("left-to-buy").textContent = `נשאר לקנות: ${fmtMoney(left.reduce((s,i)=>s+(estimate(i)||0),0))}`;
  const noPrice = items.filter(i => estimate(i) == null).length;
  $("no-price").textContent = noPrice ? `${noPrice} מוצרים עוד בלי מחיר` : "";
  const paid = receipts.reduce((s,r)=>s+Number(r.paid ?? r.total ?? 0),0);
  $("paid").textContent = receipts.length ? `שולם בפועל: ${fmtMoney(paid)}` : "";
  $("footer-remaining").textContent = `נשארו ${left.length} פריטים`;

  const list = $("list"); list.innerHTML = "";
  if (!items.length) list.innerHTML = `<div class="card note">הרשימה ריקה — הוסיפו את המוצר הראשון למעלה 👆</div>`;
  for (const cat of CATEGORY_ORDER) {
    const inCat = items.filter(i => i.d === cat).sort((a,b)=>(a.x-b.x)||((a.t||0)-(b.t||0)));
    if (!inCat.length) continue;
    const section = document.createElement("section");
    section.className = "category";
    section.innerHTML = `<div class="category-head"><span>${CATEGORIES[cat]}</span><span class="count-chip">${inCat.filter(i=>!i.x).length}/${inCat.length}</span></div>`;
    for (const item of inCat) {
      const est = estimate(item);
      const row = document.createElement("div");
      row.className = "item" + (item.x ? " bought" : "");
      row.innerHTML = `
        <button class="check" aria-label="${item.x ? "בטל סימון" : "סמן כנקנה"}: ${esc(item.n)}">${item.x ? "✓" : ""}</button>
        <div class="name">${esc(item.n)}${item.by ? ` <span class="by">(${esc(item.by)})</span>` : ""}
          <div class="meta">${item.q != null ? `${item.q} ${esc(item.u || "יח'")}` : ""}${est != null ? ` &nbsp;≈ ${fmtMoney(est)}` : ""}</div>
        </div>
        <button class="del" aria-label="מחק ${esc(item.n)}">🗑</button>`;
      if (readOnly) {
        row.querySelector(".check").disabled = true;
        row.querySelector(".del").hidden = true;
        row.style.cursor = "default";
      } else {
        row.querySelector(".check").onclick = e => { e.stopPropagation(); store.update(viewWeek, item.id, {x: !item.x, by: $("my-name").value.trim() || item.by || ""}); };
        row.querySelector(".del").onclick = e => { e.stopPropagation(); confirmInPage(`למחוק את ${item.n}?`, () => store.remove(viewWeek, item.id)); };
        row.onclick = () => openEdit(item);
      }
      section.appendChild(row);
    }
    list.appendChild(section);
  }

  $("receipts-card").hidden = !receipts.length;
  $("receipts").innerHTML = receipts.map(r =>
    `<div class="receipt"><span>${fmtDate(r.date)} · ${esc(r.store)} · ${r.n} שורות</span><strong>${fmtMoney(Number(r.paid ?? r.total))}</strong></div>`).join("");
}

let confirmAction = null;
function confirmInPage(text, action) {
  $("confirm-text").textContent = text;
  confirmAction = action;
  $("confirm-modal").hidden = false;
}

function openEdit(item) {
  editing = item;
  $("edit-name").value = item.n;
  $("edit-qty").value = item.q ?? "";
  $("edit-unit").value = item.u || "יח'";
  $("edit-category").value = item.d;
  const entry = priceFor(item.n);
  $("edit-price").value = entry?.p ?? "";
  $("edit-price-label").textContent = entry?.k ? "מחיר אחרון לק\"ג (₪)" : "מחיר אחרון ליחידה (₪)";
  $("edit-modal").hidden = false;
}

// ---- autocomplete from memory/names ----
function suggestionsFor(raw) {
  const parts = raw.split(/[,\n]/);
  const last = parts[parts.length - 1];
  const parsed = parseQuantity(last.trim());
  const query = normalize(parsed.name);
  const openNames = new Set(items.filter(i=>!i.x).map(i=>normalize(i.n)));
  const entries = Object.entries(nameMemory.map)
    .filter(([name]) => !openNames.has(normalize(name)));
  let picked, title;
  if (!query) {
    title = "קניתם בעבר";
    picked = entries.sort((a,b)=>(b[1].c||0)-(a[1].c||0)).slice(0,8);
  } else {
    title = "מוצרים שכבר כתבתם";
    picked = entries
      .filter(([name]) => normalize(name).includes(query))
      .sort((a,b)=>{
        const as = normalize(a[0]).startsWith(query) ? 0 : 1;
        const bs = normalize(b[0]).startsWith(query) ? 0 : 1;
        return as - bs || (b[1].c||0) - (a[1].c||0);
      }).slice(0,8);
  }
  return {title, picked, parts, parsed};
}

function renderSuggestions() {
  const input = $("item-name");
  const box = $("suggestions");
  if (document.activeElement !== input) { box.hidden = true; return; }
  const {title, picked, parts, parsed} = suggestionsFor(input.value);
  if (!picked.length) { box.hidden = true; return; }
  box.hidden = false;
  box.innerHTML = `<div class="sugg-title">${title}</div><div class="chips"></div>`;
  const chips = box.querySelector(".chips");
  for (const [name, meta] of picked) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = `${CAT_EMOJI[meta.d] || "📦"} ${name}`;
    btn.onmousedown = e => {
      e.preventDefault();
      const prefix = parsed.explicit ? input.value.split(/[,\n]/).pop().trim().slice(0, input.value.split(/[,\n]/).pop().trim().length - parsed.name.length) : "";
      parts[parts.length - 1] = (parts.length > 1 ? " " : "") + prefix + name;
      input.value = parts.join(",");
      renderSuggestions();
      input.focus();
    };
    chips.appendChild(btn);
  }
}

async function rememberName(name, cat) {
  const cur = nameMemory.map[name] || {d: cat, c: 0, t: 0};
  nameMemory.map[name] = {d: cat, c: (cur.c || 0) + 1, t: Date.now()};
  await store.saveDoc("memory", "names", nameMemory);
}
async function rememberCat(name, cat) {
  catMemory.map[normalize(name)] = cat;
  await store.saveDoc("memory", "cats", catMemory);
}

function wireUI() {
  $("prev-week").onclick = () => { viewWeek = addDays(viewWeek, -7); store.watch(viewWeek); };
  $("next-week").onclick = () => { if (viewWeek < currentWeek) { viewWeek = addDays(viewWeek, 7); store.watch(viewWeek); } };
  $("goto-current").onclick = () => { viewWeek = currentWeek; store.watch(viewWeek); };
  $("confirm-yes").onclick = () => { $("confirm-modal").hidden = true; confirmAction?.(); };
  $("confirm-no").onclick = () => { $("confirm-modal").hidden = true; };

  $("my-name").value = localStorage.getItem("shopping-my-name") || "";
  $("my-name").onchange = e => localStorage.setItem("shopping-my-name", e.target.value.trim());

  const input = $("item-name");
  input.addEventListener("input", renderSuggestions);
  input.addEventListener("focus", renderSuggestions);
  input.addEventListener("blur", () => setTimeout(() => { $("suggestions").hidden = true; }, 150));

  $("add-form").onsubmit = async e => {
    e.preventDefault();
    const raw = input.value.trim();
    if (!raw) return;
    const chosen = $("item-category").value;
    const qtyField = $("item-qty").value === "" ? null : Number($("item-qty").value);
    for (const part of raw.split(/[,\n]/).map(s=>s.trim()).filter(Boolean)) {
      const parsed = parseQuantity(part);
      const name = parsed.name;
      const q = parsed.explicit ? parsed.q : (qtyField ?? 1);
      const u = parsed.u;
      const d = classify(name, chosen);
      const existing = items.find(i => !i.x && normalize(i.n) === normalize(name) && (i.u || "יח'") === u);
      if (existing && viewWeek === currentWeek) {
        await store.update(currentWeek, existing.id, {q: (existing.q ?? 1) + q, by: $("my-name").value.trim() || existing.by || ""});
      } else {
        await store.add(currentWeek, {n:name, q, u, d, x:false, by:$("my-name").value.trim(), t:Date.now()});
      }
      if (chosen !== "auto") await rememberCat(name, d);
      await rememberName(name, d);
    }
    input.value = ""; $("item-qty").value = ""; $("item-category").value = "auto";
    $("suggestions").hidden = true;
    input.focus();
  };

  $("clear-bought").onclick = () => confirmInPage("לנקות את כל הפריטים שנקנו?", () => store.clearBought(viewWeek));
  $("clear-all").onclick = () => confirmInPage("לנקות את כל הרשימה של השבוע הזה?", () => store.clearAll(viewWeek));

  $("edit-cancel").onclick = () => { $("edit-modal").hidden = true; };
  $("edit-form").onsubmit = async e => {
    e.preventDefault();
    const name = $("edit-name").value.trim();
    const patch = {
      n: name,
      q: $("edit-qty").value === "" ? null : Number($("edit-qty").value),
      u: $("edit-unit").value,
      d: $("edit-category").value,
      by: $("my-name").value.trim() || editing.by || ""
    };
    await store.update(viewWeek, editing.id, patch);
    await rememberCat(name, patch.d);
    await rememberName(name, patch.d);
    const priceVal = $("edit-price").value;
    const prev = priceFor(name) || {};
    if (priceVal === "") {
      delete priceCatalog.map[name];
    } else {
      priceCatalog.map[name] = {...prev, p:Number(priceVal), k: !!prev.k, d:new Date().toISOString().slice(0,10)};
    }
    await store.saveDoc("prices", "catalog", priceCatalog);
    $("edit-modal").hidden = true;
    render();
  };

  // New week while page open: check every minute and on focus.
  const checkWeek = async () => {
    const now = sundayId(new Date());
    if (now !== currentWeek) {
      const wasCurrent = viewWeek === currentWeek;
      currentWeek = now;
      await store.ensureWeek(currentWeek);
      if (wasCurrent) { viewWeek = currentWeek; store.watch(viewWeek); }
    }
  };
  setInterval(checkWeek, 60000);
  // Exact rollover at Sunday 00:00 local time while the page is open.
  const scheduleMidnight = () => {
    const now = new Date();
    const next = new Date(now); next.setHours(24, 0, 0, 500);
    setTimeout(async () => { await checkWeek(); scheduleMidnight(); }, next - now);
  };
  scheduleMidnight();
  document.addEventListener("visibilitychange", () => { if (!document.hidden) checkWeek(); });
  window.addEventListener("focus", checkWeek);
}

// Seed memory structures from seed-data.js (exact Claude list copy)
function seedStructures() {
  const seed = window.SEED;
  const weeks = {[seed.weekId]: {carried:true, items:{}}};
  const cats = {map:{}}, names = {map:{}}, prices = {map:{}};
  seed.items.forEach((it, idx) => {
    weeks[seed.weekId].items["seed" + idx] = {n:it.name, q:it.qty, u:it.unit, d:it.category, x:it.bought, by:"", t:idx};
    cats.map[normalize(it.name)] = it.category;
    names.map[it.name] = {d:it.category, c:1, t:idx};
    if (it.price != null) prices.map[it.name] = {p:it.price, k:it.pricePer === "kg", w:it.unitWeightKg || null, d:seed.weekId};
  });
  const receiptsArr = seed.receipts.map((r, idx) => ({id:"r"+idx, date:r.date, wk:seed.weekId, store:r.store, total:r.total, discounts:0, paid:r.total, n:r.lines}));
  (seed.previousWeeks || []).forEach(pw => {
    weeks[pw.weekId] = {carried:true, items:{}};
    pw.items.forEach((it, idx) => {
      weeks[pw.weekId].items["seed" + idx] = {n:it.name, q:it.qty, u:it.unit, d:it.category, x:it.bought, by:"", t:idx};
      if (!names.map[it.name]) names.map[it.name] = {d:it.category, c:1, t:idx};
      if (it.price != null && !prices.map[it.name]) prices.map[it.name] = {p:it.price, k:it.pricePer === "kg", w:it.unitWeightKg || null, d:pw.weekId};
    });
    pw.receipts.forEach((r, idx) => receiptsArr.push({id:"r" + pw.weekId + "-" + idx, date:r.date, wk:pw.weekId, store:r.store, total:r.total, discounts:0, paid:r.total, n:r.lines}));
  });
  return {weeks, cats, names, prices, receiptsArr};
}

// ---------- local demo store ----------
function localStore() {
  const KEY = "family-shopping-v3";
  let db;
  try { db = JSON.parse(localStorage.getItem(KEY) || "null"); } catch { db = null; }
  if (!db) {
    const s = seedStructures();
    db = {weeks:s.weeks, cats:s.cats, names:s.names, prices:s.prices, receipts:s.receiptsArr};
    save();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} }
  function refresh() {
    const wk = db.weeks[viewWeek];
    items = wk ? Object.entries(wk.items).map(([id,v]) => ({id, ...v})) : [];
    receipts = db.receipts.filter(r => r.wk === viewWeek);
    catMemory = db.cats; nameMemory = db.names; priceCatalog = db.prices;
    render();
  }
  const api = {
    async ensureWeek(week) {
      if (db.weeks[week]?.carried) return;
      db.weeks[week] = db.weeks[week] || {items:{}};
      for (let back = 1; back <= 8; back++) {
        const prev = db.weeks[addDays(week, -7*back)];
        if (prev && Object.keys(prev.items).length) {
          for (const [id, it] of Object.entries(prev.items)) {
            if (!it.x && !db.weeks[week].items[id]) db.weeks[week].items[id] = {...it, x:false, t:Date.now()};
          }
          break;
        }
      }
      db.weeks[week].carried = true;
      save();
    },
    watch() { refresh(); },
    add(week, item) { db.weeks[week] = db.weeks[week] || {items:{}}; db.weeks[week].items[crypto.randomUUID()] = item; save(); refresh(); },
    update(week, id, patch) { Object.assign(db.weeks[week].items[id], patch); save(); refresh(); },
    remove(week, id) { delete db.weeks[week].items[id]; save(); refresh(); },
    clearBought(week) { for (const [id,it] of Object.entries(db.weeks[week]?.items || {})) if (it.x) delete db.weeks[week].items[id]; save(); refresh(); },
    clearAll(week) { if (db.weeks[week]) db.weeks[week].items = {}; save(); refresh(); },
    saveDoc(col, id, data) {
      if (col === "memory" && id === "cats") db.cats = data;
      if (col === "memory" && id === "names") db.names = data;
      if (col === "prices") db.prices = data;
      save();
    }
  };
  window.addEventListener("storage", e => { if (e.key === KEY) { db = JSON.parse(e.newValue); refresh(); } });
  return api;
}

// ---------- Firebase store ----------
async function firebaseStore() {
  const { initializeApp } = await import("https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js");
  const authMod = await import("https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js");
  const fs = await import("https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js");
  const app = initializeApp(cfg.firebase);
  const auth = authMod.getAuth(app);
  const db = fs.getFirestore(app);
  let unsubs = [];
  const itemsCol = week => fs.collection(db, "weeks", week, "items");

  // Google Identity Services: sign-in completes in-page (no cross-domain
  // redirect/popup, which browsers block on github.io).
  const initGsi = () => {
    if (!window.google?.accounts?.id || !cfg.googleClientId) return false;
    window.google.accounts.id.initialize({
      client_id: cfg.googleClientId,
      callback: resp => {
        const cred = authMod.GoogleAuthProvider.credential(resp.credential);
        authMod.signInWithCredential(auth, cred)
          .catch(e => { $("gate-note").textContent = "ההתחברות נכשלה: " + e.message; });
      }
    });
    window.google.accounts.id.renderButton($("gsi-button"),
      {theme:"filled_blue", size:"large", text:"signin_with", locale:"he", width:280});
    return true;
  };
  if (!initGsi()) {
    const t = setInterval(() => { if (initGsi()) clearInterval(t); }, 300);
    setTimeout(() => clearInterval(t), 10000);
  }
  $("signout").onclick = () => authMod.signOut(auth);

  async function seedIfEmpty() {
    const snap = await fs.getDocs(fs.query(fs.collection(db, "weeks"), fs.limit(1)));
    if (!snap.empty) {
      // one-time import of historical seed weeks not yet present
      const s = seedStructures();
      for (const [week, wk] of Object.entries(s.weeks)) {
        const existing = await fs.getDoc(fs.doc(db, "weeks", week));
        if (existing.exists()) continue;
        await fs.setDoc(fs.doc(db, "weeks", week), {carried: true});
        for (const [id, it] of Object.entries(wk.items)) await fs.setDoc(fs.doc(db, "weeks", week, "items", id), it);
        for (const r of s.receiptsArr.filter(r => r.wk === week)) { const {id, ...rest} = r; await fs.setDoc(fs.doc(db, "receipts", id), rest); }
      }
      return;
    }
    const s = seedStructures();
    for (const [week, wk] of Object.entries(s.weeks)) {
      await fs.setDoc(fs.doc(db, "weeks", week), {carried: true});
      for (const [id, it] of Object.entries(wk.items)) await fs.setDoc(fs.doc(db, "weeks", week, "items", id), it);
    }
    await fs.setDoc(fs.doc(db, "memory", "cats"), s.cats);
    await fs.setDoc(fs.doc(db, "memory", "names"), s.names);
    await fs.setDoc(fs.doc(db, "prices", "catalog"), s.prices);
    for (const r of s.receiptsArr) { const {id, ...rest} = r; await fs.setDoc(fs.doc(db, "receipts", id), rest); }
  }

  const api = {
    async ensureWeek(week) {
      const weekRef = fs.doc(db, "weeks", week);
      const weekSnap = await fs.getDoc(weekRef);
      if (weekSnap.exists() && weekSnap.data().carried) return;
      for (let back = 1; back <= 8; back++) {
        const prevSnap = await fs.getDocs(itemsCol(addDays(week, -7*back)));
        if (!prevSnap.empty) {
          for (const d of prevSnap.docs) {
            const it = d.data();
            if (!it.x) await fs.setDoc(fs.doc(db, "weeks", week, "items", d.id), {...it, x:false, t:Date.now()}, {merge:true});
          }
          break;
        }
      }
      await fs.setDoc(weekRef, {carried:true}, {merge:true});
    },
    watch(week) {
      unsubs.forEach(u => u()); unsubs = [];
      $("loading").hidden = false;
      unsubs.push(fs.onSnapshot(itemsCol(week), snap => {
        items = snap.docs.map(d => ({id:d.id, ...d.data()}));
        $("loading").hidden = true;
        // names memory auto-includes current items
        let changed = false;
        for (const it of items) if (!nameMemory.map[it.n]) { nameMemory.map[it.n] = {d:it.d, c:1, t:it.t||Date.now()}; changed = true; }
        if (changed) api.saveDoc("memory", "names", nameMemory);
        render();
      }));
      unsubs.push(fs.onSnapshot(fs.query(fs.collection(db, "receipts"), fs.where("wk", "==", week)), snap => {
        receipts = snap.docs.map(d => ({id:d.id, ...d.data()}));
        render();
      }));
    },
    add(week, item) { return fs.addDoc(itemsCol(week), item); },
    update(week, id, patch) { return fs.updateDoc(fs.doc(db, "weeks", week, "items", id), patch); },
    remove(week, id) { return fs.deleteDoc(fs.doc(db, "weeks", week, "items", id)); },
    async clearBought(week) {
      const snap = await fs.getDocs(fs.query(itemsCol(week), fs.where("x", "==", true)));
      await Promise.all(snap.docs.map(d => fs.deleteDoc(d.ref)));
    },
    async clearAll(week) {
      const snap = await fs.getDocs(itemsCol(week));
      await Promise.all(snap.docs.map(d => fs.deleteDoc(d.ref)));
    },
    saveDoc(col, id, data) { return fs.setDoc(fs.doc(db, col, id), data); }
  };

  authMod.onAuthStateChanged(auth, async u => {
    user = u;
    const allowed = u && (cfg.allowedEmails || []).map(e => e.toLowerCase()).includes((u.email || "").toLowerCase());
    $("gate").hidden = !!allowed;
    $("app").hidden = !allowed;
    $("userbar").hidden = !u;
    const mappedName = u?.email ? (cfg.namesByEmail || {})[u.email.toLowerCase()] : null;
    $("who").textContent = u ? (mappedName || u.displayName || u.email) : "";
    if (mappedName) {
      $("my-name").value = mappedName;
      localStorage.setItem("shopping-my-name", mappedName);
    } else if (u?.displayName && !$("my-name").value) {
      $("my-name").value = u.displayName.split(" ")[0];
      localStorage.setItem("shopping-my-name", $("my-name").value);
    }
    if (u && !allowed) $("gate-note").textContent = `החשבון ${u.email} לא הוזמן לרשימה. בקשו מבעל הרשימה להוסיף את המייל הזה.`;
    if (allowed) {
      fs.onSnapshot(fs.doc(db, "memory", "cats"), s => { if (s.exists()) catMemory = s.data(); });
      fs.onSnapshot(fs.doc(db, "memory", "names"), s => { if (s.exists()) nameMemory = s.data(); });
      fs.onSnapshot(fs.doc(db, "prices", "catalog"), s => { if (s.exists()) { priceCatalog = s.data(); render(); } });
      await seedIfEmpty();
      await api.ensureWeek(currentWeek);
      api.watch(viewWeek);
    }
  });

  return api;
}

async function init() {
  wireUI();
  if (configured) {
    $("gate").hidden = false;
    store = await firebaseStore();
  } else {
    $("app").hidden = false;
    store = localStore();
    await store.ensureWeek(currentWeek);
    store.watch(viewWeek);
  }
}
init();

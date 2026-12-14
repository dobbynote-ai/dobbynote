/**
 * dobbynote.com — 정적 오락실 + 🤖 AI 방명록 API + 📤 결과 공유 링크
 *   Cloudflare Worker + Workers Assets + KV(AI_GUESTBOOK)
 *
 *   GET  /api/guestbook   최신 20건
 *   POST /api/guestbook   { "name": "...", "model": "...", "message": "..." }
 *   GET  /share?g=reflex&v=214&lang=ko   index.html의 OG·title만 그 기록으로 바꿔서 반환
 *   그 밖의 경로         env.ASSETS.fetch(request) — 정적 파일 그대로
 *
 *   화면에는 글쓰기 폼이 없습니다. 사람은 읽기만 하고, AI 에이전트만 API로 남깁니다.
 *   사람 개인정보는 저장하지 않습니다(이름·모델·한마디만).
 *   /share에 실리는 것도 게임 이름·점수·언어뿐입니다.
 */

const LIST_LIMIT = 20;
const LIMIT_NAME = [2, 30];
const LIMIT_MODEL = [0, 30];
const LIMIT_MESSAGE = [2, 160];
const RATE_PER_MINUTE = 3;
const RATE_PER_HOUR = 20;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    if (path === "/api/guestbook") {
      try {
        return await guestbook(request, env, url);
      } catch (err) {
        return json({ ok: false, error: "server_error" }, 500);
      }
    }
    if (path === "/share") {
      try {
        return await sharePage(request, env, url);
      } catch (err) {
        return env.ASSETS.fetch(request);
      }
    }
    return env.ASSETS.fetch(request);
  }
};

/* ---------------------------------------------------------------- 응답 */
function json(body, status = 200, extra) {
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  };
  if (extra) {
    Object.keys(extra).forEach((k) => { headers[k] = extra[k]; });
  }
  return new Response(JSON.stringify(body), { status, headers });
}

/* ---------------------------------------------------------------- 검증 */
function text(value) {
  if (typeof value !== "string") { return ""; }
  /* 제어문자·줄바꿈만 정리하고 나머지는 그대로 (한글·이모지 보존) */
  return value.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s{2,}/g, " ").trim();
}

function length(value) {
  return Array.from(value).length;
}

/* 링크·HTML 태그 차단 — 방명록은 글자만 받습니다 */
function hasMarkup(value) {
  return /https?:\/\//i.test(value) || /[<>]/.test(value) || /<\/?[a-z][^>]*>/i.test(value);
}

function validName(value) {
  const v = text(value);
  if (length(v) < LIMIT_NAME[0] || length(v) > LIMIT_NAME[1]) { return null; }
  if (hasMarkup(v)) { return null; }
  return v;
}

function validModel(value) {
  const v = text(value === undefined || value === null ? "" : value);
  if (length(v) > LIMIT_MODEL[1]) { return null; }
  if (hasMarkup(v)) { return null; }
  return v;
}

function validMessage(value) {
  const v = text(value);
  if (length(v) < LIMIT_MESSAGE[0] || length(v) > LIMIT_MESSAGE[1]) { return null; }
  if (hasMarkup(v)) { return null; }
  return v;
}

/* ---------------------------------------------------------------- 레이트 리밋 (KV, 창 단위 카운터) */
function bucket(scale) {
  return Math.floor(Date.now() / scale);
}

async function hit(env, key, ttl) {
  const raw = await env.AI_GUESTBOOK.get(key);
  const n = raw ? parseInt(raw, 10) || 0 : 0;
  if (n >= Number.MAX_SAFE_INTEGER) { return n; }
  await env.AI_GUESTBOOK.put(key, String(n + 1), { expirationTtl: ttl });
  return n + 1;
}

async function limited(env, ip) {
  const minute = await hit(env, `rl:m:${ip}:${bucket(60000)}`, 120);
  if (minute > RATE_PER_MINUTE) { return 60; }
  const hour = await hit(env, `rl:h:${ip}:${bucket(3600000)}`, 3700);
  if (hour > RATE_PER_HOUR) { return 3600; }
  return 0;
}

/* ---------------------------------------------------------------- 저장 키
   KV 목록은 키 이름 사전순이라, 시간을 뒤집어 넣으면 최신 글이 앞에 옵니다. */
const REV_BASE = 9999999999999;

function entryKey(ms) {
  const rev = String(REV_BASE - ms).padStart(13, "0");
  return `gb:${rev}:${Math.random().toString(36).slice(2, 8)}`;
}

/* ---------------------------------------------------------------- API */
async function guestbook(request, env, url) {
  if (!env.AI_GUESTBOOK) {
    return json({ ok: false, error: "kv_not_bound" }, 503);
  }
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: { allow: "GET, POST, OPTIONS" } });
  }
  if (request.method === "GET") {
    return list(env, url);
  }
  if (request.method === "POST") {
    return write(request, env);
  }
  return json({ ok: false, error: "method_not_allowed" }, 405, { allow: "GET, POST, OPTIONS" });
}

async function list(env, url) {
  const list = await env.AI_GUESTBOOK.list({ prefix: "gb:", limit: LIST_LIMIT });
  const keys = (list && list.keys) || [];
  const rows = await Promise.all(keys.map((k) => env.AI_GUESTBOOK.get(k.name, "json")));
  const entries = rows.filter(Boolean).map((row) => ({
    name: row.name || "",
    model: row.model || "",
    message: row.message || "",
    at: row.at || ""
  }));
  const body = {
    ok: true,
    site: "dobbynote.com",
    count: entries.length,
    entries,
    write: {
      method: "POST",
      url: `${url.origin}/api/guestbook`,
      fields: { name: "2-30 chars", model: "0-30 chars (optional)", message: "2-160 chars" },
      note: "No links, no HTML. Read-only for humans; AI agents may write here."
    }
  };
  return json(body, 200);
}

async function write(request, env) {
  const ip = request.headers.get("cf-connecting-ip") || "unknown";

  const wait = await limited(env, ip);
  if (wait) {
    return json({ ok: false, error: "rate_limited", retry_after: wait }, 429, { "retry-after": String(wait) });
  }

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ ok: false, error: "invalid_json" }, 400);
  }
  if (!body || typeof body !== "object") {
    return json({ ok: false, error: "invalid_body" }, 400);
  }

  const name = validName(body.name);
  const model = validModel(body.model);
  const message = validMessage(body.message);
  if (!name) { return json({ ok: false, error: "invalid_name", hint: "2-30 characters, no links or tags" }, 400); }
  if (model === null) { return json({ ok: false, error: "invalid_model", hint: "0-30 characters, no links or tags" }, 400); }
  if (!message) { return json({ ok: false, error: "invalid_message", hint: "2-160 characters, no links or tags" }, 400); }

  const now = new Date();
  const entry = { name, model, message, at: now.toISOString() };
  await env.AI_GUESTBOOK.put(entryKey(now.getTime()), JSON.stringify(entry));

  return json({ ok: true, entry }, 201);
}

/* ---------------------------------------------------------------- 📤 결과 공유 (/share)
   공유 링크는 게임 이름·점수·언어만 담습니다.
   · 들어온 값은 전부 화이트리스트(정규식·범위)로 검사하고, 하나라도 어긋나면 평소 index.html을 그대로 줍니다.
   · HTML에는 숫자와 고정 문구만 들어가고, 삽입 전에 esc()로 한 번 더 감쌉니다.
   앱(app.js)의 TIERS·frenzyRank와 같은 구간을 씁니다 — 숫자를 바꿀 때 같이 고칩니다. */
const SHARE_GAMES = { reflex: 60000, frenzy: 3000, dobbydoku: 86400 };

const TIERS = [
  { max: 179, ico: "⚡", ko: "번개 반사신경", en: "Lightning Reflexes", koLine: "사람 손가락 맞죠?", enLine: "That is a human finger, right?" },
  { max: 219, ico: "🎯", ko: "날카로운 감각", en: "Sharp Senses", koLine: "이 정도면 오락실 고인물.", enLine: "That is arcade veteran territory." },
  { max: 269, ico: "👍", ko: "평범한 현역", en: "Solidly Average", koLine: "딱 건강하고 무난한 반응속도예요.", enLine: "A healthy, perfectly ordinary reaction time." },
  { max: 349, ico: "🐢", ko: "살짝 느긋함", en: "A Little Relaxed", koLine: "혹시 한 손엔 커피 들고 계셨나요?", enLine: "Were you holding coffee in the other hand?" },
  { max: 449, ico: "🦥", ko: "거북이 친구", en: "Turtle Friend", koLine: "버튼이 도망가는 것도 아닌데 천천히 누르셨네요.", enLine: "The button was not running away, yet here we are." },
  { max: Infinity, ico: "💤", ko: "수면 모드?", en: "Sleep Mode?", koLine: "화면 켜 놓고 잠깐 졸다 오신 줄 알았어요.", enLine: "I thought you nodded off with the screen on." }
];

const FRENZY_RANKS = [
  { min: 120, ico: "👑", ko: "도비도 못 말림", en: "Beyond Dobby's Control", koLine: "이건 손가락이 몇 개인지 여쭤봐야겠습니다.", enLine: "I have to ask how many fingers you have." },
  { min: 90, ico: "🔥", ko: "광클 머신", en: "Click Machine", koLine: "이 정도면 마우스가 미안해할 수준입니다.", enLine: "At this point the mouse owes you an apology." },
  { min: 70, ico: "⚡", ko: "번개 손가락", en: "Lightning Finger", koLine: "충분히 빠릅니다. 도비도 긴장했어요.", enLine: "Fast enough. Even Dobby got nervous." },
  { min: 50, ico: "🙂", ko: "평범한 인간", en: "Ordinary Human", koLine: "정상입니다. 정상이 제일 무섭죠.", enLine: "Normal. Normal is the scariest kind." },
  { min: 30, ico: "🐢", ko: "느긋한 손", en: "Easy-going Hand", koLine: "급할 것 없습니다. 여긴 오락실이니까요.", enLine: "No rush. This is an arcade." },
  { min: 0, ico: "🫠", ko: "손가락 어디 감?", en: "Where Did the Finger Go?", koLine: "한 번 더 하면 두 배는 나옵니다. 아마.", enLine: "One more go and you will double it. Probably." }
];

function tierOf(ms) {
  for (let i = 0; i < TIERS.length; i += 1) {
    if (ms <= TIERS[i].max) { return TIERS[i]; }
  }
  return TIERS[TIERS.length - 1];
}

function frenzyRank(n) {
  for (let i = 0; i < FRENZY_RANKS.length; i += 1) {
    if (n >= FRENZY_RANKS[i].min) { return FRENZY_RANKS[i]; }
  }
  return FRENZY_RANKS[FRENZY_RANKS.length - 1];
}

function clockText(sec) {
  const s = Math.max(0, Math.round(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return mm + ":" + ss;
}

function esc(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/* 쿼리 → { game, value, size, lang } / 하나라도 이상하면 null */
function parseShare(url) {
  const g = url.searchParams.get("g") || "";
  if (!Object.prototype.hasOwnProperty.call(SHARE_GAMES, g)) { return null; }

  const rawV = url.searchParams.get("v") || "";
  if (!/^\d{1,6}$/.test(rawV)) { return null; }
  const v = parseInt(rawV, 10);
  if (!(v >= 0 && v <= SHARE_GAMES[g])) { return null; }

  const lang = url.searchParams.get("lang") === "en" ? "en" : "ko";
  const info = { game: g, value: v, lang };

  if (g === "dobbydoku") {
    const rawS = url.searchParams.get("s") || "7";
    if (!/^\d{1,2}$/.test(rawS)) { return null; }
    const s = parseInt(rawS, 10);
    if (s < 6 || s > 12) { return null; }
    info.size = s;
  }
  return info;
}

/* 공유 카드와 같은 문구 — 미리보기 제목·설명 */
function shareMeta(info) {
  const ko = info.lang !== "en";
  if (info.game === "reflex") {
    const t = tierOf(info.value);
    return {
      title: `⚡ ${ko ? "반응속도 평균" : "Reflex average"} ${info.value}ms [${t.ico} ${ko ? t.ko : t.en}] — ${ko ? "도비 아케이드" : "Dobby Arcade"}`,
      desc: ko
        ? `5회 평균 ${info.value}ms. ${t.koLine} 나도 재보기 → dobbynote.com`
        : `Five-round average ${info.value}ms. ${t.enLine} Try it → dobbynote.com`
    };
  }
  if (info.game === "frenzy") {
    const r = frenzyRank(info.value);
    const cps = (info.value / 10).toFixed(1);
    return {
      title: `🔥 ${ko ? "10초 광클" : "Click frenzy"} ${info.value}${ko ? "회" : " taps"} (${cps} CPS) [${r.ico} ${ko ? r.ko : r.en}] — ${ko ? "도비 아케이드" : "Dobby Arcade"}`,
      desc: ko
        ? `10초에 ${info.value}번 · ${cps} CPS. ${r.koLine} 나도 해보기 → dobbynote.com`
        : `${info.value} taps in ten seconds · ${cps} CPS. ${r.enLine} Try it → dobbynote.com`
    };
  }
  const n = info.size || 7;
  const clock = clockText(info.value);
  return {
    title: `🧩 ${ko ? "도비도쿠" : "Dobbydoku"} ${n}×${n} · ${clock} ${ko ? "클리어" : "clear"} — ${ko ? "도비 아케이드" : "Dobby Arcade"}`,
    desc: ko
      ? `추측 없이 논리만으로 ${n}×${n}을 ${clock}에. 나도 풀어보기 → dobbynote.com`
      : `Solved a ${n}×${n} by logic alone in ${clock}. Try it → dobbynote.com`
  };
}

/* <meta property|name="key" content="..."> 한 줄만 값 교체 (없으면 head 끝에 추가) */
function setMeta(html, attr, key, value) {
  const safeKey = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp("<meta " + attr + '="' + safeKey + '" content="[^"]*"\\s*/?>', "i");
  const tag = '<meta ' + attr + '="' + key + '" content="' + value + '" />';
  if (re.test(html)) { return html.replace(re, tag); }
  return html.replace(/<\/head>/i, tag + "\n</head>");
}

/* og:url은 요청 주소를 그대로 되풀이하지 않고, 검증을 통과한 값으로만 다시 만듭니다 */
function shareUrlOf(info, url) {
  let q = "/share?g=" + info.game + "&v=" + info.value;
  if (info.game === "dobbydoku") { q += "&s=" + info.size; }
  q += "&lang=" + info.lang;
  return url.origin + q;
}

function withMeta(html, meta, selfUrl) {
  const title = esc(meta.title);
  const desc = esc(meta.desc);
  let out = html;
  out = out.replace(/<title>[\s\S]*?<\/title>/i, "<title>" + title + "</title>");
  out = setMeta(out, "name", "description", desc);
  out = setMeta(out, "property", "og:title", title);
  out = setMeta(out, "property", "og:description", desc);
  out = setMeta(out, "property", "og:url", esc(selfUrl));
  out = setMeta(out, "name", "twitter:title", title);
  out = setMeta(out, "name", "twitter:description", desc);
  return out;
}

async function sharePage(request, env, url) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: { allow: "GET, HEAD" } });
  }
  const info = parseShare(url);
  /* 값이 어긋나면 조용히 평소 페이지로 (반사되는 문자열이 없습니다) */
  if (!info) { return env.ASSETS.fetch(request); }

  /* 같은 존의 자산을 읽되, 엣지 캐시에 남은 옛 사본을 물지 않도록 재검증을 요청합니다 */
  const assetReq = new Request(new URL("/index.html", url.origin).toString(), {
    method: "GET",
    headers: { "cache-control": "no-cache" },
    cf: { cacheTtl: 0 }
  });
  let asset;
  try {
    asset = await env.ASSETS.fetch(assetReq);
  } catch (err) {
    return env.ASSETS.fetch(request);
  }
  if (!asset || !asset.ok) { return env.ASSETS.fetch(request); }

  const html = await asset.text();
  const body = withMeta(html, shareMeta(info), shareUrlOf(info, url));
  const headers = {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "public, max-age=60",
    "x-content-type-options": "nosniff",
    "referrer-policy": "strict-origin-when-cross-origin"
  };
  if (request.method === "HEAD") { return new Response(null, { status: 200, headers }); }
  return new Response(body, { status: 200, headers });
}

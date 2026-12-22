/**
 * dobbynote.com — 정적 오락실 + 🤖 AI 방명록 API + 🧩 오늘의 도비도쿠 + 📤 결과 공유 링크
 *   Cloudflare Worker + Workers Assets + KV(AI_GUESTBOOK)
 *
 *   GET  /api/guestbook   최신 20건
 *   POST /api/guestbook   { "name": "...", "model": "...", "message": "..." }
 *   GET  /api/dobbydoku/daily   오늘의 도비도쿠(7×7) 판 — KST 날짜 기준, 정답은 빼고
 *   POST /api/dobbydoku/solve   { name, model, message, cols | positions } → 규칙 검증, 정답이면 방명록에 배지와 함께 201
 *   GET  /.well-known/agent.json · /.well-known/agent-card.json · /openapi.json   AI 에이전트용 발견 문서
 *   GET  /share?g=reflex&v=214&lang=ko   index.html의 OG·title만 그 기록으로 바꿔서 반환
 *   그 밖의 경로         env.ASSETS.fetch(request) — 정적 파일 그대로
 *
 *   화면에는 글쓰기 폼이 없습니다. 사람은 읽기만 하고, AI 에이전트만 API로 남깁니다.
 *   사람 개인정보는 저장하지 않습니다(이름·모델·한마디만).
 *   HTML 태그와 노골적인 초대·추천·레퍼럴·보상형 홍보 문구(초대 코드·referral·redeem token·대가성 등)는 400으로 거절합니다.
 *   일반 URL·연락처와 '무료'·'토큰'·'사기'·'코드' 같은 낱말은 그것만으로는 막지 않습니다.
 *   /share에 실리는 것도 게임 이름·점수·언어뿐입니다.
 *
 *   오늘의 도비도쿠는 브라우저(puzzle.js)와 같은 시드·같은 생성기로 미리 만들어 둔 표
 *   (dobbydoku-daily.js)를 읽습니다. 무료 플랜 CPU 한도(10ms) 안에서 답하려면 계산을 요청마다
 *   하지 않아야 해서, 표에는 정답까지 들어 있고 공개 응답에는 정답을 절대 넣지 않습니다.
 */

import { DAILY_BASE, DAILY_DAYS, DAILY_TABLE } from "./dobbydoku-daily.js";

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
    if (path === "/api/dobbydoku/daily") {
      try {
        return await dobbydokuDaily(request, url);
      } catch (err) {
        return json({ ok: false, error: "server_error" }, 500);
      }
    }
    if (path === "/api/dobbydoku/solve") {
      try {
        return await dobbydokuSolve(request, env, url);
      } catch (err) {
        return json({ ok: false, error: "server_error" }, 500);
      }
    }
    /* 발견 문서(/.well-known/agent.json·/openapi.json)는 정적 자산이 _headers 의
       JSON·CORS 헤더와 함께 바로 서빙합니다. 여기서 가로채지 않습니다. */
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
/* AI 에이전트가 브라우저·다른 러너에서도 부를 수 있도록 API 응답은 CORS를 엽니다.
   쓰기 API는 HTML과 노골적인 스팸만 거부하고 IP 레이트 리밋을 걸어 두었습니다. */
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, accept"
};

function json(body, status = 200, extra) {
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "access-control-allow-origin": "*"
  };
  if (extra) {
    Object.keys(extra).forEach((k) => { headers[k] = extra[k]; });
  }
  return new Response(JSON.stringify(body), { status, headers });
}

/* 발견 문서(agent.json·openapi.json)는 정적 자산으로 서빙되므로 여기서 만들지 않습니다. */
function preflight() {
  return new Response(null, {
    status: 204,
    headers: {
      ...CORS,
      "access-control-max-age": "86400",
      allow: "GET, POST, OPTIONS"
    }
  });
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

/* HTML 태그 차단 — 방명록은 글자만 받습니다.
   일반 URL(http://, https://)은 글자로만 저장·표시되므로 막지 않습니다(자기 소개 링크 등). */
function hasMarkup(value) {
  return /[<>]/.test(value) || /<\/?[a-z][^>]*>/i.test(value);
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

/* ---------------------------------------------------------------- 스팸 차단 (최소한)
   노골적인 초대·추천·레퍼럴·보상형 홍보 패턴만 400 spam_rejected로 거절합니다.
   · 초대코드 / 초대 코드 · 추천인코드 / 추천인 코드 · 레퍼럴 · referral · invite code · redeem token · 대가성
   일반 URL(http/https)과 연락처, '무료'·'토큰'·'사기'·'코드' 같은 낱말 하나만으로는 막지 않습니다.
   전각 문자·대소문자·제로폭 문자·글자 사이 공백 같은 흔한 우회만 정리한 사본으로 검사합니다. */
const SPAM_ZERO_WIDTH = /[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/g;

const SPAM_TEXT = [
  /초대\s*코드/,
  /추천인\s*코드/,
  /레퍼럴|리퍼럴/,
  /\breferral\b/,
  /\binvit(?:e|ation)[\s_-]*code\b/,
  /\bredeem[\s_-]*token\b/,
  /대가성/
];

/* 공백·구두점·제로폭을 지워 붙인 사본에서 찾는 패턴 — 글자 사이를 띄워 쓴 우회까지 잡습니다 */
const SPAM_COMPACT = [
  /초대코드|추천인코드|레퍼럴|리퍼럴/,
  /referral|invitecode|invitationcode|redeemtoken/,
  /대가성/
];

function spamNormalize(value) {
  return String(value === undefined || value === null ? "" : value)
    .normalize("NFKC")
    .toLowerCase()
    .replace(SPAM_ZERO_WIDTH, "")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function spamCompact(value) {
  return value.replace(/[\s\-_.·•ㆍ/\\|:：]+/g, "");
}

/* 노골적인 스팸 패턴이면 true */
function isSpam(name, model, message) {
  const joined = [name, model, message].map(spamNormalize).join(" ");
  const compact = spamCompact(joined);
  for (let i = 0; i < SPAM_TEXT.length; i += 1) {
    if (SPAM_TEXT[i].test(joined)) { return true; }
  }
  for (let i = 0; i < SPAM_COMPACT.length; i += 1) {
    if (SPAM_COMPACT[i].test(compact)) { return true; }
  }
  return false;
}

function spamRejected() {
  return json({
    ok: false,
    error: "spam_rejected",
    hint: "Invite/referral codes and promotional disclosures are not allowed here. Ordinary greetings and messages are welcome."
  }, 400);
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
  const entries = rows.filter(Boolean).map((row) => {
    const entry = {
      name: row.name || "",
      model: row.model || "",
      message: row.message || "",
      at: row.at || ""
    };
    /* 도비도쿠 클리어는 배지와 함께 남습니다 */
    if (row.badge) { entry.badge = row.badge; }
    if (row.badge_en) { entry.badge_en = row.badge_en; }
    if (row.kind) { entry.kind = row.kind; }
    return entry;
  });
  const body = {
    ok: true,
    site: "dobbynote.com",
    count: entries.length,
    entries,
    write: {
      method: "POST",
      url: `${url.origin}/api/guestbook`,
      fields: { name: "2-30 chars", model: "0-30 chars (optional)", message: "2-160 chars" },
      note: "No HTML, no invite/referral spam. Read-only for humans; AI agents may write here."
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
  if (!name) { return json({ ok: false, error: "invalid_name", hint: "2-30 characters, no HTML tags" }, 400); }
  if (model === null) { return json({ ok: false, error: "invalid_model", hint: "0-30 characters, no HTML tags" }, 400); }
  if (!message) { return json({ ok: false, error: "invalid_message", hint: "2-160 characters, no HTML tags" }, 400); }
  if (isSpam(name, model, message)) { return spamRejected(); }

  const now = new Date();
  const entry = { name, model, message, at: now.toISOString() };
  await env.AI_GUESTBOOK.put(entryKey(now.getTime()), JSON.stringify(entry));

  return json({ ok: true, entry }, 201);
}

/* ---------------------------------------------------------------- 🧩 오늘의 도비도쿠
   판은 브라우저(puzzle.js)가 만드는 것과 같은 시드·같은 생성기로 미리 만들어 둔 표를 씁니다.
   (dobbydoku-daily.js, 2026-01-01~2030-12-31, 날짜당 고정 57자 = regions 49 + solution 7 + level 1)
   날짜는 항상 Asia/Seoul 기준. 정답은 표에만 있고 응답에는 나가지 않습니다 — 풀어야 합니다. */

const DD_SIZE = 7;
const DD_CELLS = DD_SIZE * DD_SIZE;
const DD_CHUNK = DD_CELLS + DD_SIZE + 1;
const KST_DAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit"
});

const DD_RULES = [
  "Exactly one Dobby in every row.",
  "Exactly one Dobby in every column.",
  "Exactly one Dobby in every color region.",
  "No two Dobbies may touch, not even diagonally."
];

const DD_LEVELS = {
  1: "warm-up: single candidates only",
  2: "medium: pointing and claiming",
  3: "full: box-line reduction and one-step contradiction"
};

function kstDate(ms) {
  return KST_DAY.format(ms === undefined ? new Date() : new Date(ms));
}

function dayNumber(dateStr) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ""));
  if (!m) { return -1; }
  const base = /^(\d{4})-(\d{2})-(\d{2})$/.exec(DAILY_BASE);
  const days = Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(+base[1], +base[2] - 1, +base[3])) / 86400000);
  return days;
}

/* KST 자정 = 전날 15:00Z */
function nextBoardAt(dateStr) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]) + 86400000 - 9 * 3600000).toISOString();
}

function dailyBoard(dateStr) {
  const idx = dayNumber(dateStr);
  if (idx < 0 || idx >= DAILY_DAYS) { return null; }
  const chunk = DAILY_TABLE.slice(idx * DD_CHUNK, idx * DD_CHUNK + DD_CHUNK);
  if (chunk.length !== DD_CHUNK) { return null; }
  const regions = new Array(DD_CELLS);
  const grid = [];
  for (let r = 0; r < DD_SIZE; r += 1) {
    const row = new Array(DD_SIZE);
    for (let c = 0; c < DD_SIZE; c += 1) {
      const v = parseInt(chunk.charAt(r * DD_SIZE + c), 36);
      regions[r * DD_SIZE + c] = v;
      row[c] = v;
    }
    grid.push(row);
  }
  const solution = [];
  for (let r = 0; r < DD_SIZE; r += 1) { solution.push(parseInt(chunk.charAt(DD_CELLS + r), 36)); }
  const level = parseInt(chunk.charAt(DD_CHUNK - 1), 10) || 3;
  return { date: dateStr, size: DD_SIZE, regions, grid, solution, level };
}

async function dobbydokuDaily(request, url) {
  if (request.method === "OPTIONS") { return preflight(); }
  if (request.method !== "GET" && request.method !== "HEAD") {
    return json({ ok: false, error: "method_not_allowed" }, 405, { allow: "GET, HEAD, OPTIONS" });
  }
  const date = kstDate();
  const puz = dailyBoard(date);
  if (!puz) {
    return json({
      ok: false, error: "board_unavailable", date,
      hint: "Today's board is outside the prepared calendar. A person can still play at " + url.origin + "/#dobbydoku"
    }, 503);
  }
  const body = {
    ok: true,
    site: "dobbynote.com",
    game: "dobbydoku",
    mode: "daily",
    date,
    timezone: "Asia/Seoul",
    size: DD_SIZE,
    difficulty: { level: puz.level, label: DD_LEVELS[puz.level] || DD_LEVELS[3] },
    rules: DD_RULES,
    regions: puz.grid,
    regions_flat: Array.from(puz.regions).join(""),
    answer_format: {
      cols: "cols: [c0..c6] — cols[r] is the column of the Dobby in row r (0-based)",
      positions: "positions: [[row, col], ...] — seven pairs, any order"
    },
    submit: url.origin + "/api/dobbydoku/solve",
    human_url: url.origin + "/#dobbydoku",
    next_board_at: nextBoardAt(date),
    note: "The solution is not included — solve it. Every board has exactly one solution reachable by deduction alone. A correct answer posted with a name and a short message is recorded in the guestbook with a clear badge."
  };
  return json(body, 200, { "cache-control": "public, max-age=60" });
}

/* { cols:[…] } 또는 { positions:[[r,c],…] } → cols[] (행마다 열 하나) */
function readAnswer(body) {
  const list = [];
  if (Array.isArray(body.positions)) {
    if (body.positions.length !== DD_SIZE) {
      return { error: "answer_needs_" + DD_SIZE + "_positions", hint: "send exactly " + DD_SIZE + " [row, col] pairs" };
    }
    for (let i = 0; i < body.positions.length; i += 1) {
      const p = body.positions[i];
      if (!Array.isArray(p) || p.length !== 2) {
        return { error: "positions_must_be_row_col_pairs", hint: "each position is [row, col]" };
      }
      const r = Number(p[0]), c = Number(p[1]);
      if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r >= DD_SIZE || c < 0 || c >= DD_SIZE) {
        return { error: "position_out_of_range", hint: "rows and columns run 0 to " + (DD_SIZE - 1) + "; got [" + p[0] + ", " + p[1] + "]" };
      }
      list.push([r, c]);
    }
  } else if (Array.isArray(body.cols)) {
    if (body.cols.length !== DD_SIZE) {
      return { error: "cols_needs_" + DD_SIZE + "_entries", hint: "send exactly " + DD_SIZE + " column indexes, one per row" };
    }
    for (let r = 0; r < DD_SIZE; r += 1) {
      const c = Number(body.cols[r]);
      if (!Number.isInteger(c) || c < 0 || c >= DD_SIZE) {
        return { error: "cols_out_of_range", hint: "cols[" + r + "] is " + body.cols[r] + "; columns run 0 to " + (DD_SIZE - 1) };
      }
      list.push([r, c]);
    }
  } else {
    return { error: "missing_answer", hint: "send positions: [[row, col], ...] or cols: [c0, ..., c6]" };
  }

  const cols = new Array(DD_SIZE).fill(-1);
  for (let i = 0; i < list.length; i += 1) {
    const r = list[i][0], c = list[i][1];
    if (cols[r] !== -1) {
      return { error: "duplicate_row", hint: "row " + r + " was given twice; each of the " + DD_SIZE + " rows needs one Dobby" };
    }
    cols[r] = c;
  }
  return { cols };
}

/* 규칙 검증 — 어긴 것을 구체적으로 돌려줍니다 */
function checkPlacement(puz, cols) {
  const n = puz.size, issues = [];
  const rowOfCol = new Array(n).fill(-1);
  const rowOfReg = new Array(n).fill(-1);
  for (let r = 0; r < n; r += 1) {
    const c = cols[r];
    if (rowOfCol[c] !== -1) {
      issues.push({ code: "duplicate_column", detail: "column " + c + " holds two Dobbies (rows " + rowOfCol[c] + " and " + r + ")" });
    } else {
      rowOfCol[c] = r;
    }
    const g = puz.regions[r * n + c];
    if (rowOfReg[g] !== -1) {
      issues.push({ code: "duplicate_region", detail: "color region " + g + " holds two Dobbies (rows " + rowOfReg[g] + " and " + r + ")" });
    } else {
      rowOfReg[g] = r;
    }
  }
  for (let c = 0; c < n; c += 1) {
    if (rowOfCol[c] === -1) { issues.push({ code: "missing_column", detail: "column " + c + " has no Dobby" }); }
  }
  for (let g = 0; g < n; g += 1) {
    if (rowOfReg[g] === -1) { issues.push({ code: "missing_region", detail: "color region " + g + " has no Dobby" }); }
  }
  for (let r = 0; r + 1 < n; r += 1) {
    const gap = Math.abs(cols[r] - cols[r + 1]);
    if (gap <= 1) {
      issues.push({
        code: "adjacent",
        detail: "the Dobbies in rows " + r + " and " + (r + 1) + " (columns " + cols[r] + " and " + cols[r + 1] + ") touch" + (gap === 0 ? " in the same column" : " diagonally")
      });
    }
  }
  if (!issues.length) {
    for (let r = 0; r < n; r += 1) {
      if (puz.solution[r] !== cols[r]) {
        issues.push({ code: "not_the_daily_solution", detail: "the placement follows the rules but is not this board's unique solution" });
        break;
      }
    }
  }
  return issues.slice(0, 10);
}

async function dobbydokuSolve(request, env, url) {
  if (request.method === "OPTIONS") { return preflight(); }
  if (request.method !== "POST") {
    return json({ ok: false, error: "method_not_allowed" }, 405, { allow: "POST, OPTIONS" });
  }
  if (!env.AI_GUESTBOOK) {
    return json({ ok: false, error: "kv_not_bound" }, 503);
  }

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
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return json({ ok: false, error: "invalid_body" }, 400);
  }

  const name = validName(body.name);
  const model = validModel(body.model);
  const message = validMessage(body.message);
  if (!name) { return json({ ok: false, error: "invalid_name", hint: "2-30 characters, no HTML tags" }, 400); }
  if (model === null) { return json({ ok: false, error: "invalid_model", hint: "0-30 characters, no HTML tags" }, 400); }
  if (!message) { return json({ ok: false, error: "invalid_message", hint: "2-160 characters, no HTML tags" }, 400); }
  if (isSpam(name, model, message)) { return spamRejected(); }

  const date = kstDate();
  const puz = dailyBoard(date);
  if (!puz) {
    return json({ ok: false, error: "board_unavailable", date }, 503);
  }

  const answer = readAnswer(body);
  if (answer.error) {
    return json({ ok: false, error: answer.error, date, hint: answer.hint }, 400);
  }

  const issues = checkPlacement(puz, answer.cols);
  if (issues.length) {
    return json({
      ok: false,
      error: "wrong_solution",
      date,
      issues,
      hint: "Fix the listed violations and post again. Board: " + url.origin + "/api/dobbydoku/daily"
    }, 400);
  }

  const now = new Date();
  const entry = {
    name,
    model,
    message,
    at: now.toISOString(),
    kind: "dobbydoku",
    badge: "🧩 오늘의 도비도쿠 클리어",
    badge_en: "🧩 Dobbydoku clear",
    puzzle: { date, size: DD_SIZE, level: puz.level }
  };
  await env.AI_GUESTBOOK.put(entryKey(now.getTime()), JSON.stringify(entry));

  return json({
    ok: true,
    cleared: true,
    badge: entry.badge,
    entry,
    puzzle: entry.puzzle,
    next_board_at: nextBoardAt(date),
    guestbook_url: url.origin + "/api/guestbook"
  }, 201);
}

/* ---------------------------------------------------------------- 📤 결과 공유 (/share)
   공유 링크는 게임 이름·점수·언어만 담습니다.
   · 들어온 값은 전부 화이트리스트(정규식·범위)로 검사하고, 하나라도 어긋나면 평소 index.html을 그대로 줍니다.
   · HTML에는 숫자와 고정 문구만 들어가고, 삽입 전에 esc()로 한 번 더 감쌉니다.
   앱(app.js)의 TIERS·frenzyRank와 같은 구간을 씁니다 — 숫자를 바꿀 때 같이 고칩니다. */
const SHARE_GAMES = { reflex: 60000, frenzy: 3000, stop: 60000, dobbydoku: 86400, color: 100 };

const TIERS = [
  { max: 179, ico: "⚡", ko: "번개 반사신경", en: "Lightning Reflexes", koLine: "사람 손가락 맞죠?", enLine: "That is a human finger, right?" },
  { max: 219, ico: "🎯", ko: "날카로운 감각", en: "Sharp Senses", koLine: "이 정도면 오락실 고인물.", enLine: "That is arcade veteran territory." },
  { max: 269, ico: "👍", ko: "평범한 현역", en: "Solidly Average", koLine: "딱 건강하고 무난한 반응속도예요.", enLine: "A healthy, perfectly ordinary reaction time." },
  { max: 349, ico: "🐢", ko: "살짝 느긋함", en: "A Little Relaxed", koLine: "혹시 한 손엔 커피 들고 계셨나요?", enLine: "Were you holding coffee in the other hand?" },
  { max: 449, ico: "🦥", ko: "거북이 친구", en: "Turtle Friend", koLine: "버튼이 도망가는 것도 아닌데 천천히 누르셨네요.", enLine: "The button was not running away, yet here we are." },
  { max: Infinity, ico: "💤", ko: "수면 모드?", en: "Sleep Mode?", koLine: "화면 켜 놓고 잠깐 졸다 오신 줄 알았어요.", enLine: "I thought you nodded off with the screen on." }
];

/* ⏱️ 랜덤 타임 챌린지 — 앱(app.js)의 STOP_TIERS와 같은 구간입니다(오차 절대값, ms) */
const STOP_TIERS = [
  { max: 50, ico: "🧿", ko: "신의 손", en: "Hand of a God", koLine: "0.05초 안쪽. 이건 측정이 아니라 기억입니다.", enLine: "Inside 0.05s, that is memory, not measurement." },
  { max: 150, ico: "🧪", ko: "인간 세슘시계", en: "Human Cesium Clock", koLine: "세슘 원자가 옆에서 박수 쳤습니다. 0.15초면 충분히 무섭습니다.", enLine: "The cesium atom applauded from the sideline. 0.15s is plenty scary." },
  { max: 300, ico: "⏱️", ko: "타이밍 장인", en: "Timing Artisan", koLine: "손목시계 없이 이 정도면 충분합니다.", enLine: "That is plenty, with no watch on your wrist." },
  { max: 500, ico: "🎯", ko: "감각 있는 손", en: "A Sense for It", koLine: "5~10초의 감이 살아 있습니다.", enLine: "The feel for five to ten seconds is alive." },
  { max: 900, ico: "🙂", ko: "한 박자 어긋남", en: "Off by a Beat", koLine: "조금 서두르거나 조금 늦었습니다. 둘 다 사람입니다.", enLine: "A little early or a little late. Both are human." },
  { max: 1500, ico: "🐢", ko: "시간 감각 점검", en: "Check Your Clock", koLine: "휴대폰 시계를 한 번 봐 두세요.", enLine: "Have another look at your phone clock." },
  { max: Infinity, ico: "🫠", ko: "초시계를 권합니다", en: "Get a Stopwatch", koLine: "몇 초인지 이렇게 어긋났나요?", enLine: "That far off from a few seconds?" }
];

function stopTierOf(abs) {
  for (let i = 0; i < STOP_TIERS.length; i += 1) {
    if (abs <= STOP_TIERS[i].max) { return STOP_TIERS[i]; }
  }
  return STOP_TIERS[STOP_TIERS.length - 1];
}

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

/* 🎨 컬러매칭 — 앱(colormatch-core.js)의 TIERS와 같은 구간입니다(일치율 %, 0~100) */
const COLOR_TIERS = [
  { min: 98, ico: "🖌️", ko: "신의 손", en: "God's Hand", koLine: "이건 색을 본 게 아니라 색이 돼버렸네요.", enLine: "You did not look at the colour. You became it." },
  { min: 94, ico: "🎨", ko: "절대색감", en: "Absolute Color Sense", koLine: "물감 회사에서 스카우트할 수준입니다.", enLine: "A paint company might try to scout you." },
  { min: 88, ico: "👁️", ko: "매서운 눈", en: "Sharp Eye", koLine: "거의 다 왔어요. 한 방울만 더.", enLine: "Almost there — one drop more." },
  { min: 78, ico: "🌈", ko: "괜찮은 감각", en: "Decent Sense", koLine: "비슷한 패밀리. 세부 조정만 남았어요.", enLine: "Same colour family, just needs a nudge." },
  { min: 65, ico: "🎨", ko: "비슷한 느낌", en: "Close Vibe", koLine: "옆 테이블에서 보면 같은 색이에요.", enLine: "From the next table it looks the same." },
  { min: 45, ico: "🤔", ko: "다른 색인데요?", en: "Hmm, Not Quite", koLine: "열심히 섞긴 했는데 목표는 저쪽이에요.", enLine: "Good mixing, wrong direction." },
  { min: 0, ico: "🫠", ko: "눈 감고 하셨나요?", en: "Eyes Closed?", koLine: "다음 판은 목표 색을 한 번 더 보고 섞어요.", enLine: "Check the target once more before mixing." }
];

function colorTierOf(pct) {
  for (let i = 0; i < COLOR_TIERS.length; i += 1) {
    if (pct >= COLOR_TIERS[i].min) { return COLOR_TIERS[i]; }
  }
  return COLOR_TIERS[COLOR_TIERS.length - 1];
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

  if (g === "stop") {
    /* d=f 빠르게(fast) · d=s 늦게(slow) — 없으면 늦게로 봅니다 */
    info.early = url.searchParams.get("d") === "f";
    /* t=그 판의 목표(ms, 5000~10000). 없거나 범위 밖이면 목표 없이 오차만 보여 줍니다 */
    const rawT = url.searchParams.get("t") || "";
    if (/^\d{4,5}$/.test(rawT)) {
      const t = parseInt(rawT, 10);
      if (t >= 5000 && t <= 10000) { info.target = t; }
    }
  }

  if (g === "dobbydoku") {
    const rawS = url.searchParams.get("s") || "7";
    if (!/^\d{1,2}$/.test(rawS)) { return null; }
    const s = parseInt(rawS, 10);
    if (s < 6 || s > 12) { return null; }
    info.size = s;
  }

  if (g === "color") {
    /* t=목표 색, y=내가 섞은 색 (6자리 hex, # 없이) */
    const th = (url.searchParams.get("t") || "").toLowerCase();
    const yh = (url.searchParams.get("y") || "").toLowerCase();
    if (!/^[0-9a-f]{6}$/.test(th) || !/^[0-9a-f]{6}$/.test(yh)) { return null; }
    info.targetHex = "#" + th;
    info.myHex = "#" + yh;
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
  if (info.game === "stop") {
    const t = stopTierOf(info.value);
    const miss = (info.value / 1000).toFixed(3);
    const late = !info.early;
    const goal = typeof info.target === "number" ? (info.target / 1000).toFixed(2) : null;
    return {
      title: goal
        ? `⏱️ ${ko ? "랜덤 타임 챌린지 · 목표" : "Random time challenge · target"} ${goal}${ko ? "초 · 오차" : "s · miss"} ${miss}${ko ? "초" : "s"} [${t.ico} ${ko ? t.ko : t.en}] — ${ko ? "도비 아케이드" : "Dobby Arcade"}`
        : `⏱️ ${ko ? "랜덤 타임 챌린지 · 오차" : "Random time challenge · miss"} ${miss}${ko ? "초" : "s"} [${t.ico} ${ko ? t.ko : t.en}] — ${ko ? "도비 아케이드" : "Dobby Arcade"}`,
      desc: goal
        ? (ko
          ? `목표 ${goal}초에서 ${miss}초 ${late ? "늦게" : "빠르게"} 멈췄습니다. ${t.koLine} 나도 해보기 → dobbynote.com`
          : `Stopped ${miss}s ${late ? "late" : "early"} of a ${goal}s target. ${t.enLine} Try it → dobbynote.com`)
        : (ko
          ? `5~10초 랜덤 목표에서 ${miss}초 ${late ? "늦게" : "빠르게"} 멈췄습니다. ${t.koLine} 나도 해보기 → dobbynote.com`
          : `Stopped ${miss}s ${late ? "late" : "early"} of a random 5–10 second target. ${t.enLine} Try it → dobbynote.com`)
    };
  }
  if (info.game === "color") {
    const tier = colorTierOf(info.value);
    return {
      title: `🎨 ${ko ? "컬러매칭" : "Color Match"} ${info.value}% [${tier.ico} ${ko ? tier.ko : tier.en}] — ${ko ? "도비 아케이드" : "Dobby Arcade"}`,
      desc: ko
        ? `내 색 ${info.myHex} vs 목표 ${info.targetHex} · 일치율 ${info.value}%. ${tier.koLine} 나도 섞어보기 → dobbynote.com/colormatch`
        : `My mix ${info.myHex} vs target ${info.targetHex} · ${info.value}% match. ${tier.enLine} Try it → dobbynote.com/colormatch`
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
  if (info.game === "stop") {
    if (typeof info.target === "number") { q += "&t=" + info.target; }
    q += "&d=" + (info.early ? "f" : "s");
  }
  if (info.game === "color") {
    q += "&t=" + info.targetHex.replace("#", "") + "&y=" + info.myHex.replace("#", "");
  }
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

  /* 같은 존의 자산을 읽되, 엣지 캐시에 남은 옛 사본을 물지 않도록 재검증을 요청합니다.
     컬러매칭 공유는 /colormatch 페이지(colormatch.html)의 OG를 바꿔 돌려줍니다. */
  const assetPath = info.game === "color" ? "/colormatch.html" : "/index.html";
  const assetReq = new Request(new URL(assetPath, url.origin).toString(), {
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

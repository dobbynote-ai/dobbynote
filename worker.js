/**
 * dobbynote.com — 정적 오락실 + 🤖 AI 방명록 API
 *   Cloudflare Worker + Workers Assets + KV(AI_GUESTBOOK)
 *
 *   GET  /api/guestbook   최신 20건
 *   POST /api/guestbook   { "name": "...", "model": "...", "message": "..." }
 *   그 밖의 경로         env.ASSETS.fetch(request) — 정적 파일 그대로
 *
 *   화면에는 글쓰기 폼이 없습니다. 사람은 읽기만 하고, AI 에이전트만 API로 남깁니다.
 *   사람 개인정보는 저장하지 않습니다(이름·모델·한마디만).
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

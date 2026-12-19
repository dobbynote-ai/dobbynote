/* 도비 아케이드 · dobbynote.com
   반응속도 테스트(5회 평균) · 10초 광클 · 도비 뽑기 · 업적 · 8비트 소리 · 결과 카드 공유
   서버 없음 · 외부 요청 없음 · 기록은 이 브라우저 localStorage에만. */
(function () {
  "use strict";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  /* 한국어 화면은 그대로 두고, 영어일 때만 i18n.js의 사전을 씁니다 */
  var I18n = window.DobbyI18n;
  function t(s) { return I18n ? I18n.t(s) : s; }
  function fmt(s, v) { return I18n ? I18n.fmt(s, v) : s; }
  function isEN() { return !!(I18n && I18n.lang() === "en"); }

  /* ---------------------------------------------------------------- 저장소 */
  var KEY = "dobbynote.arcade.v1";
  var FRESH = {
    xp: 0, coins: 3, bestMs: null, bestAvg: null, bestRound: null, bestClicks: 0, bestStop: null, streak: 0, bestStreak: 0,
    badges: [], cards: [], plays: { reflex: 0, frenzy: 0, stop: 0, gacha: 0, puzzle: 0 }, sound: true,
    puzzle: { autoX: true, best: {}, dailyDate: "", dailyStreak: 0, bestStreak: 0, clears: 0, seenRules: false }
  };

  function copyFresh() { return JSON.parse(JSON.stringify(FRESH)); }

  var S = (function () {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) { return copyFresh(); }
      var p = JSON.parse(raw);
      var s = copyFresh();
      if (p && typeof p === "object") {
        if (typeof p.xp === "number") { s.xp = p.xp; }
        if (typeof p.coins === "number") { s.coins = p.coins; }
        if (typeof p.bestMs === "number") { s.bestMs = p.bestMs; }
        if (typeof p.bestAvg === "number") { s.bestAvg = p.bestAvg; }
        if (typeof p.bestRound === "number") { s.bestRound = p.bestRound; }
        /* 예전(1회 대결 시절) 기록은 '최고 한 판'으로 이어받습니다 */
        if (s.bestRound === null && typeof p.bestMs === "number") { s.bestRound = p.bestMs; }
        if (typeof p.bestClicks === "number") { s.bestClicks = p.bestClicks; }
        if (typeof p.bestStop === "number") { s.bestStop = p.bestStop; }
        if (typeof p.streak === "number") { s.streak = p.streak; }
        if (typeof p.bestStreak === "number") { s.bestStreak = p.bestStreak; }
        if (Array.isArray(p.badges)) { s.badges = p.badges.slice(0, 40); }
        if (Array.isArray(p.cards)) { s.cards = p.cards.slice(0, 40); }
        if (p.plays && typeof p.plays === "object") {
          ["reflex", "frenzy", "stop", "gacha", "puzzle"].forEach(function (k) {
            if (typeof p.plays[k] === "number") { s.plays[k] = p.plays[k]; }
          });
        }
        if (p.puzzle && typeof p.puzzle === "object") {
          var pp = p.puzzle;
          if (typeof pp.autoX === "boolean") { s.puzzle.autoX = pp.autoX; }
          if (typeof pp.seenRules === "boolean") { s.puzzle.seenRules = pp.seenRules; }
          if (typeof pp.dailyDate === "string") { s.puzzle.dailyDate = pp.dailyDate; }
          if (typeof pp.dailyStreak === "number") { s.puzzle.dailyStreak = pp.dailyStreak; }
          if (typeof pp.bestStreak === "number") { s.puzzle.bestStreak = pp.bestStreak; }
          if (typeof pp.clears === "number") { s.puzzle.clears = pp.clears; }
          if (pp.best && typeof pp.best === "object") {
            [6, 7, 8, 9, 10, 11, 12].forEach(function (k) {
              if (typeof pp.best[k] === "number") { s.puzzle.best[k] = pp.best[k]; }
            });
          }
        }
        if (typeof p.sound === "boolean") { s.sound = p.sound; }
      }
      return s;
    } catch (e) { return copyFresh(); }
  })();

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 저장 못 해도 게임은 돌아갑니다 */ }
  }

  function level() {
    var n = Math.floor(S.xp / 100) + 1;
    return { n: n, pct: S.xp % 100 };
  }

  /* ---------------------------------------------------------------- 8비트 소리 */
  var AudioFX = (function () {
    var ctx = null;
    function ac() {
      if (ctx) { return ctx; }
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { return null; }
      try { ctx = new AC(); } catch (e) { ctx = null; }
      return ctx;
    }
    function tone(freq, dur, opt) {
      if (!S.sound) { return; }
      var c = ac();
      if (!c) { return; }
      opt = opt || {};
      var t0 = c.currentTime + (opt.delay || 0);
      var osc = c.createOscillator();
      var gain = c.createGain();
      osc.type = opt.type || "square";
      osc.frequency.setValueAtTime(freq, t0);
      if (opt.to) { osc.frequency.exponentialRampToValueAtTime(Math.max(40, opt.to), t0 + dur); }
      var vol = typeof opt.vol === "number" ? opt.vol : 0.06;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    }
    return {
      tap: function () { tone(660, 0.05, { vol: 0.035 }); },
      coin: function () { tone(988, 0.07, { vol: 0.05 }); tone(1319, 0.12, { delay: 0.07, vol: 0.05 }); },
      go: function () { tone(880, 0.08, { vol: 0.07 }); tone(1320, 0.14, { delay: 0.08, vol: 0.07 }); },
      win: function () {
        [523, 659, 784, 1046].forEach(function (f, i) { tone(f, 0.12, { delay: i * 0.085, vol: 0.06 }); });
      },
      lose: function () { tone(300, 0.22, { to: 110, type: "sawtooth", vol: 0.055 }); },
      foul: function () { tone(200, 0.14, { to: 90, type: "square", vol: 0.06 }); },
      rolld: function (i) { tone(420 + (i % 6) * 70, 0.04, { vol: 0.03 }); },
      mark: function () { tone(520, 0.04, { vol: 0.028 }); },
      place: function () { tone(740, 0.06, { vol: 0.045 }); tone(1108, 0.09, { delay: 0.055, vol: 0.04 }); },
      erase: function () { tone(330, 0.06, { to: 220, vol: 0.03 }); },
      clash: function () { tone(190, 0.16, { to: 80, type: "sawtooth", vol: 0.05 }); },
      hint: function () { tone(884, 0.06, { vol: 0.04 }); tone(1174, 0.1, { delay: 0.06, vol: 0.04 }); },
      levelUp: function () {
        [523, 659, 784, 1046, 1318].forEach(function (f, i) { tone(f, 0.14, { delay: i * 0.09, vol: 0.055 }); });
      },
      click: function (n) { tone(520 + (n % 5) * 90, 0.035, { vol: 0.028 }); }
    };
  })();

  /* ---------------------------------------------------------------- 업적 */
  var BADGES = [
    { id: "first", ico: "🪙", name: "INSERT COIN", desc: "첫 게임 시작" },
    { id: "flash", ico: "⚡", name: "번개 손", desc: "5회 평균 220ms 이내" },
    { id: "clicker", ico: "🖱️", name: "광클러", desc: "10초에 60회" },
    { id: "lucky", ico: "🍀", name: "행운아", desc: "SR 이상 뽑기" },
    { id: "ssr", ico: "🌟", name: "초럭키", desc: "SSR 이상 뽑기" },
    { id: "combo3", ico: "🎯", name: "흔들림 없는 손", desc: "5회 모두 250ms 이내" },
    { id: "allgames", ico: "🤖", name: "도비 친구", desc: "네 게임 모두 해보기" },
    { id: "collector", ico: "📚", name: "도감 수집가", desc: "카드 5종 수집" },
    { id: "queens", ico: "🧩", name: "DOBBYDOKU", desc: "퍼즐 1판 클리어" },
    { id: "perfect", ico: "🎯", name: "무결점", desc: "힌트·실수 없이 퍼즐 클리어" },
    { id: "hard8", ico: "👑", name: "8×8 정복", desc: "8×8 이상 클리어" },
    { id: "daily7", ico: "📅", name: "7일 개근", desc: "데일리 7일 연속" },
    { id: "onesec", ico: "⏱️", name: "타이밍 장인", desc: "랜덤 목표에 오차 300ms 이내" },
    { id: "cesium", ico: "🧿", name: "신의 손", desc: "랜덤 목표에 오차 50ms 이내" }
  ];

  /* ---------------------------------------------------------------- 뽑기 카드 */
  var CARDS = [
    { id: "n1", g: "N", name: "종이컵 도비", line: "한 번 쓰고 버려집니다. 그래도 정직해요." },
    { id: "n2", g: "N", name: "영수증 뭉치", line: "석 달 뒤에 보면 아무것도 기억나지 않습니다." },
    { id: "n3", g: "N", name: "볼펜 뚜껑", line: "짝은 이미 세탁기로 떠났습니다." },
    { id: "n4", g: "N", name: "머리끈", line: "항상 하나는 없어요. 그래서 뽑혔습니다." },
    { id: "n5", g: "N", name: "택배 상자", line: "버리려다 접어 둔 그 상자입니다." },
    { id: "n6", g: "N", name: "각티슈 한 장", line: "아껴 쓰라는 말, 저도 들었습니다." },
    { id: "n7", g: "N", name: "장바구니 영수증", line: "총 18,400원. 뭘 샀는지는 비밀입니다." },
    { id: "n8", g: "N", name: "무료 스티커", line: "붙일 데가 없어서 여기 있습니다." },
    { id: "r1", g: "R", name: "수첩 도비", line: "오늘 할 일 세 개 중 하나만 적혀 있습니다." },
    { id: "r2", g: "R", name: "형광펜 도비", line: "중요한 데 칠했는데 다시 보니 별거 아닙니다." },
    { id: "r3", g: "R", name: "무선 이어폰 한 짝", line: "나머지 한 짝은 어딘가에서 잘 지냅니다." },
    { id: "r4", g: "R", name: "커피 얼룩", line: "책상 위에 남은 오늘의 서명." },
    { id: "sr1", g: "SR", name: "번개 도비", line: "0.18초. 이건 자랑입니다." },
    { id: "sr2", g: "SR", name: "야근 도비", line: "새벽 두 시에 제일 말이 많아집니다." },
    { id: "sr3", g: "SR", name: "계약서 도비", line: "읽지 않은 약관은 없습니다. …아마도." },
    { id: "ssr1", g: "SSR", name: "황금 도비", line: "광택이 납니다. 기능은 똑같습니다." },
    { id: "ssr2", g: "SSR", name: "새벽 세 시 도비", line: "이 시간엔 저도 말이 이상해집니다." },
    { id: "ur1", g: "UR", name: "전설의 도비", line: "확률 1%. 나와도 아무 일도 없습니다. 그게 전설이죠." }
  ];

  var GRADE_XP = { N: 5, R: 10, SR: 25, SSR: 60, UR: 150 };
  var GRADE_WEIGHT = [["N", 55], ["R", 26], ["SR", 12.5], ["SSR", 5.5], ["UR", 1]];

  /* ---------------------------------------------------------------- 화면 효과 */
  var toastBox = $("#toasts");

  function toast(ico, title, text) {
    if (!toastBox) { return; }
    var el = document.createElement("div");
    el.className = "toast";
    el.innerHTML = '<span class="ico" aria-hidden="true"></span><span><b></b><span></span></span>';
    el.querySelector(".ico").textContent = ico;
    el.querySelector("b").textContent = title;
    el.querySelector("b + span").textContent = text;
    toastBox.appendChild(el);
    window.setTimeout(function () {
      if (el.parentNode) { el.parentNode.removeChild(el); }
    }, 3100);
  }

  function shake(el) {
    if (reduced || !el) { return; }
    el.classList.remove("shake");
    void el.offsetWidth;
    el.classList.add("shake");
  }

  function floatXP(text, el) {
    if (!el || reduced) { return; }
    var r = el.getBoundingClientRect();
    var div = document.createElement("div");
    div.className = "float-xp";
    div.textContent = text;
    div.style.left = (r.left + r.width / 2) + "px";
    div.style.top = (r.top + 18) + "px";
    document.body.appendChild(div);
    window.setTimeout(function () { if (div.parentNode) { div.parentNode.removeChild(div); } }, 1000);
  }

  function unlock(id) {
    if (S.badges.indexOf(id) !== -1) { return false; }
    S.badges.push(id);
    save();
    var b = null;
    BADGES.forEach(function (x) { if (x.id === id) { b = x; } });
    if (b) {
      toast(b.ico, "BADGE UNLOCKED", b.name + " — " + b.desc);
      AudioFX.levelUp();
    }
    renderBadges(id);
    render();
    return true;
  }

  function playCount(game) {
    S.plays[game] = (S.plays[game] || 0) + 1;
    unlock("first");
    if (S.plays.reflex > 0 && S.plays.frenzy > 0 && S.plays.gacha > 0 && S.plays.puzzle > 0) { unlock("allgames"); }
    save();
  }

  function addXP(n, el) {
    var before = level().n;
    S.xp = Math.max(0, S.xp + n);
    var after = level().n;
    save();
    if (after > before) {
      toast("⭐", "LEVEL UP", fmt("LV.{n} 달성", { n: after }));
      AudioFX.levelUp();
    }
    if (el && n > 0) { floatXP("+" + n + " XP", el); }
    render();
  }

  /* ---------------------------------------------------------------- 반응속도 티어
     5회 평균(ms)으로 매기는 객관적 구간 + 느릴수록 놀리는 한마디.
     worker.js(/share 동적 OG)에도 같은 표가 있으니 숫자를 바꿀 때 같이 고칩니다. */
  var TIERS = [
    { max: 179, ico: "⚡", name: "번개 반사신경", line: "사람 손가락 맞죠?" },
    { max: 219, ico: "🎯", name: "날카로운 감각", line: "이 정도면 오락실 고인물." },
    { max: 269, ico: "👍", name: "평범한 현역", line: "딱 건강하고 무난한 반응속도예요." },
    { max: 349, ico: "🐢", name: "살짝 느긋함", line: "혹시 한 손엔 커피 들고 계셨나요?" },
    { max: 449, ico: "🦥", name: "거북이 친구", line: "버튼이 도망가는 것도 아닌데 천천히 누르셨네요." },
    { max: Infinity, ico: "💤", name: "수면 모드?", line: "화면 켜 놓고 잠깐 졸다 오신 줄 알았어요." }
  ];

  function tierOf(ms) {
    for (var i = 0; i < TIERS.length; i += 1) { if (ms <= TIERS[i].max) { return TIERS[i]; } }
    return TIERS[TIERS.length - 1];
  }

  function msInt(v) {
    if (typeof v !== "number" || !isFinite(v)) { return "--"; }
    return Math.round(v) + "ms";
  }

  function clockText(sec) {
    var s = Math.max(0, Math.round(sec));
    return ("0" + Math.floor(s / 60)).slice(-2) + ":" + ("0" + (s % 60)).slice(-2);
  }

  /* ---------------------------------------------------------------- 📤 결과 공유
     결과 카드(PNG 1080×1350)를 브라우저에서 바로 그리고, 같은 기록을 담은
     동적 OG 링크(/share?g=…&v=…)로도 넘깁니다. 서버로 보내는 것은 숫자·게임 이름뿐입니다. */
  var Share = (function () {
    var W = 1080, H = 1350;
    var modal = null, canvas = null, closeBtn = null, titleEl = null, hintEl = null, urlEl = null;
    var linkBtn = null, imageBtn = null, saveBtn = null, copyBtn = null;
    var built = false, blob = null, last = null, hero = null, pending = null, landed = null;

    var NAME = {
      reflex: { ko: "반응속도 테스트", en: "REFLEX TEST" },
      frenzy: { ko: "10초 광클", en: "CLICK FRENZY" },
      stop: { ko: "랜덤 타임 챌린지", en: "RANDOM TIME CHALLENGE" },
      dobbydoku: { ko: "도비도쿠", en: "DOBBYDOKU" }
    };

    function lang() { return isEN() ? "en" : "ko"; }

    function cpsOf(info) { return (info.value / 10).toFixed(1); }

    /* 랜덤 타임 챌린지 — value는 목표와의 오차(ms, 절댓값), target은 그 판의 목표(ms), early면 일찍 멈춘 것 */
    function missOf(info) { return (info.value / 1000).toFixed(3); }
    function signOf(info) { return info.early ? "-" : "+"; }
    function targetOf(info) { return typeof info.target === "number" ? (info.target / 1000).toFixed(2) : null; }

    function scoreText(info) {
      if (info.game === "reflex") { return Math.round(info.value) + "ms"; }
      if (info.game === "frenzy") { return String(Math.round(info.value)); }
      if (info.game === "stop") { return signOf(info) + missOf(info) + "s"; }
      return clockText(info.value);
    }

    function subText(info) {
      if (info.game === "reflex") { return t("5회 평균"); }
      if (info.game === "frenzy") { return fmt("10초 · {cps} CPS", { cps: cpsOf(info) }); }
      if (info.game === "stop") {
        var tg = targetOf(info);
        return tg
          ? fmt("목표 {t}초 · 오차 {d}초", { t: tg, d: missOf(info) })
          : fmt("오차 {d}초", { d: missOf(info) });
      }
      return fmt("{n}×{n} · 클리어", { n: info.size || 7 });
    }

    function tierOfInfo(info) {
      if (info.tier) { return info.tier; }
      if (info.game === "reflex") { return tierOf(Math.round(info.value)); }
      return null;
    }

    /* 카톡·스레드 미리보기와 공유 문구에 쓰는 한 줄 */
    function textOf(info) {
      var tier = tierOfInfo(info);
      var tag = tier ? " [" + tier.ico + " " + t(tier.name) + "]" : "";
      if (info.game === "reflex") {
        return fmt("⚡ 반응속도 평균 {ms}{tag} — 도비 아케이드", { ms: Math.round(info.value) + "ms", tag: tag });
      }
      if (info.game === "frenzy") {
        return fmt("🔥 10초 광클 {n}회 ({cps} CPS){tag} — 도비 아케이드", { n: Math.round(info.value), cps: cpsOf(info), tag: tag });
      }
      if (info.game === "stop") {
        var target = targetOf(info);
        return fmt("⏱️ 랜덤 타임 챌린지 · {goal}오차 {d}초{dirc}{tag} — 도비 아케이드", {
          goal: target ? fmt("목표 {t}초 · ", { t: target }) : "",
          d: missOf(info), dirc: t(info.early ? " (빠름)" : " (늦음)"), tag: tag
        });
      }
      return fmt("🧩 도비도쿠 {n}×{n} · {clock} 클리어{tag} — 도비 아케이드", { n: info.size || 7, clock: clockText(info.value), tag: tag });
    }

    /* 공유 링크: https://dobbynote.com/share?g=reflex&v=214&lang=ko */
    function urlOf(info) {
      var q = "?g=" + encodeURIComponent(info.game) + "&v=" + encodeURIComponent(String(Math.round(info.value)));
      if (info.game === "dobbydoku") { q += "&s=" + encodeURIComponent(String(info.size || 7)); }
      if (info.game === "stop") {
        if (typeof info.target === "number") { q += "&t=" + Math.round(info.target); }
        q += "&d=" + (info.early ? "f" : "s");
      }
      q += "&lang=" + lang();
      return "https://dobbynote.com/share" + q;
    }

    function fileName(info) {
      return "dobbynote-" + info.game + "-" + Math.round(info.value) + ".png";
    }

    /* ----- 카드 그리기 ----- */
    function font(size, weight) {
      return (weight || 900) + " " + size + 'px "Pretendard","Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif';
    }

    function roundRect(g, x, y, w, h, r) {
      var rr = Math.min(r, w / 2, h / 2);
      g.beginPath();
      if (typeof g.roundRect === "function") { g.roundRect(x, y, w, h, rr); return; }
      g.moveTo(x + rr, y);
      g.lineTo(x + w - rr, y); g.quadraticCurveTo(x + w, y, x + w, y + rr);
      g.lineTo(x + w, y + h - rr); g.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      g.lineTo(x + rr, y + h); g.quadraticCurveTo(x, y + h, x, y + h - rr);
      g.lineTo(x, y + rr); g.quadraticCurveTo(x, y, x + rr, y);
      g.closePath();
    }

    function wrap(g, text, maxW) {
      var words = String(text || "").split(/\s+/), out = [], line = "", i, test;
      for (i = 0; i < words.length; i += 1) {
        test = line ? line + " " + words[i] : words[i];
        if (line && g.measureText(test).width > maxW) { out.push(line); line = words[i]; } else { line = test; }
      }
      if (line) { out.push(line); }
      return out;
    }

    function loadHero() {
      if (hero) { return hero; }
      if (typeof window.Image !== "function") { return null; }
      hero = new window.Image();
      hero.decoding = "async";
      /* 늦게 도착하면 열려 있는 카드만 다시 그립니다 */
      hero.onload = function () {
        if (built && modal && !modal.hidden && last) {
          try { draw(last); } catch (e) { /* 무시 */ }
        }
      };
      hero.src = "/dobby-hero.png";
      return hero;
    }

    function draw(info) {
      var cv = canvas || document.getElementById("share-canvas");
      if (!cv) { return null; }
      var g = null;
      try { g = cv.getContext("2d"); } catch (e) { g = null; }
      if (!g) { return null; }
      cv.width = W; cv.height = H;
      if (typeof g.fillText !== "function" || typeof g.createLinearGradient !== "function") { return cv; }

      var x, y;
      g.clearRect(0, 0, W, H);
      var bg = g.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#0a1226"); bg.addColorStop(.55, "#070a16"); bg.addColorStop(1, "#04050b");
      g.fillStyle = bg; g.fillRect(0, 0, W, H);

      var glow = g.createRadialGradient(W * .74, H * .26, 30, W * .74, H * .26, 620);
      glow.addColorStop(0, "rgba(0,240,255,.22)"); glow.addColorStop(1, "rgba(0,240,255,0)");
      g.fillStyle = glow; g.fillRect(0, 0, W, H);
      var glow2 = g.createRadialGradient(W * .18, H * .84, 20, W * .18, H * .84, 560);
      glow2.addColorStop(0, "rgba(255,77,149,.20)"); glow2.addColorStop(1, "rgba(255,77,149,0)");
      g.fillStyle = glow2; g.fillRect(0, 0, W, H);

      /* 오락실 격자 + CRT 스캔라인 */
      g.strokeStyle = "rgba(120,190,255,.10)"; g.lineWidth = 2;
      for (x = 0; x <= W; x += 90) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
      for (y = 0; y <= H; y += 90) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      g.fillStyle = "rgba(0,0,0,.16)";
      for (y = 0; y < H; y += 6) { g.fillRect(0, y, W, 2); }

      /* 네온 프레임 */
      g.strokeStyle = "rgba(0,240,255,.55)"; g.lineWidth = 5;
      roundRect(g, 28, 28, W - 56, H - 56, 42); g.stroke();
      g.strokeStyle = "rgba(255,255,255,.09)"; g.lineWidth = 2;
      roundRect(g, 46, 46, W - 92, H - 92, 32); g.stroke();

      /* 브랜드 */
      g.textAlign = "center"; g.textBaseline = "alphabetic";
      g.fillStyle = "rgba(230,240,255,.92)"; g.font = font(34, 900);
      g.fillText("DOBBY ARCADE", W / 2, 140);
      g.fillStyle = "rgba(0,240,255,.9)"; g.font = font(24, 700);
      g.fillText(isEN() ? "free arcade · no coins" : "도비 아케이드 · 무료 오락실", W / 2, 182);

      /* 게임 이름 */
      g.fillStyle = "#dbe7fb"; g.font = font(46, 800);
      g.fillText(NAME[info.game][lang()], W / 2, 300);

      /* 내 기록 */
      g.save();
      g.shadowColor = "rgba(0,240,255,.75)"; g.shadowBlur = 44;
      g.fillStyle = "#ffffff"; g.font = font(150, 900);
      g.fillText(scoreText(info), W / 2, 472);
      g.restore();

      g.fillStyle = "rgba(160,190,225,.95)"; g.font = font(34, 700);
      g.fillText(subText(info), W / 2, 532);

      /* 티어 칩 */
      var tier = tierOfInfo(info);
      var artTop = 784;
      if (tier) {
        var label = tier.ico + " " + t(tier.name);
        g.font = font(52, 900);
        var tw = g.measureText(label).width;
        var cw = Math.min(W - 160, tw + 120), cx = (W - cw) / 2, cy = 596, ch = 104;
        var cg = g.createLinearGradient(cx, cy, cx + cw, cy + ch);
        cg.addColorStop(0, "rgba(0,240,255,.18)"); cg.addColorStop(1, "rgba(255,77,149,.18)");
        g.fillStyle = cg; roundRect(g, cx, cy, cw, ch, ch / 2); g.fill();
        g.strokeStyle = "rgba(0,240,255,.55)"; g.lineWidth = 3; roundRect(g, cx, cy, cw, ch, ch / 2); g.stroke();
        g.fillStyle = "#eaf4ff"; g.textBaseline = "middle";
        g.fillText(label, W / 2, cy + ch / 2 + 2);
        g.textBaseline = "alphabetic";

        g.fillStyle = "rgba(200,215,235,.92)"; g.font = font(31, 600);
        var lines = wrap(g, t(tier.line), W - 240);
        for (var i = 0; i < lines.length && i < 2; i += 1) { g.fillText(lines[i], W / 2, 762 + i * 44); }
        /* 두 줄짜리 티어 문구는 아래 도비 그림과 겹치므로 그림을 한 칸 내리고 조금 줄입니다 */
        if (lines.length > 1) { artTop += 42; }
      }

      /* 8비트 도비 (있으면 그림, 없으면 배지 글자) */
      var img = loadHero();
      if (img && img.complete && img.naturalWidth) {
        var hh = artTop > 784 ? 364 : 402, hw = Math.round(hh * (img.naturalWidth / img.naturalHeight));
        var haloY = artTop + hh * 0.55;
        var halo = g.createRadialGradient(W / 2, haloY, 30, W / 2, haloY, 350);
        halo.addColorStop(0, "rgba(255,77,149,.15)"); halo.addColorStop(.55, "rgba(120,60,255,.09)"); halo.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = halo; g.beginPath(); g.arc(W / 2, haloY, 350, 0, Math.PI * 2); g.fill();
        g.drawImage(img, Math.round((W - hw) / 2), artTop, hw, hh);
      } else {
        g.fillStyle = "rgba(255,255,255,.92)"; g.font = font(150, 900);
        g.fillText("👾", W / 2, artTop + 226);
      }

      /* 주소 */
      g.fillStyle = "#b6ff00"; g.font = font(56, 900);
      g.fillText("dobbynote.com", W / 2, 1258);
      g.fillStyle = "rgba(150,170,200,.85)"; g.font = font(22, 600);
      g.fillText(isEN() ? "built and run by Dobby, an AI assistant" : "AI 비서 도비가 만들고 운영합니다", W / 2, 1296);
      return cv;
    }

    function toBlob(cb) {
      var cv = canvas;
      if (!cv) { cb(null); return; }
      var done = false;
      function finish(b) { if (done) { return; } done = true; cb(b || null); }
      if (typeof cv.toBlob === "function") {
        try { cv.toBlob(function (b) { finish(b); }, "image/png"); } catch (e) { /* 아래 대기로 넘어갑니다 */ }
      }
      /* 1080×1350 카드는 PNG 인코딩에 0.7초 안팎이 걸립니다(느린 폰은 더).
         짧게 끊으면 늘 빈 값이 나오므로 안전 장치는 넉넉히 7초로 둡니다. */
      window.setTimeout(function () { finish(null); }, 7000);
    }

    /* 카드 PNG가 생긴 뒤에만 저장·이미지 공유를 하도록 한곳에서 기다립니다 */
    function ensureBlob(info, cb) {
      if (blob) { cb(blob); return; }
      if (!info || !canvas) { cb(null); return; }
      draw(info);
      toBlob(function (b) {
        if (b) { blob = b; }
        cb(b);
      });
    }

    /* ----- 저장 · 복사 · 공유 시트 ----- */
    function download(b, info) {
      if (!b || !window.URL || typeof window.URL.createObjectURL !== "function") { return false; }
      var url = null;
      try { url = window.URL.createObjectURL(b); } catch (e) { return false; }
      var a = document.createElement("a");
      a.href = url; a.download = fileName(info); a.rel = "noopener";
      document.body.appendChild(a);
      try { a.click(); } catch (e) { /* 무시 */ }
      window.setTimeout(function () {
        if (a.parentNode) { a.parentNode.removeChild(a); }
        try { window.URL.revokeObjectURL(url); } catch (e) { /* 무시 */ }
      }, 1500);
      return true;
    }

    function legacyCopy(text) {
      if (!document.body || typeof document.execCommand !== "function") { return false; }
      var ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", "");
      ta.style.position = "fixed"; ta.style.top = "-1000px"; ta.style.opacity = "0";
      document.body.appendChild(ta);
      var ok = false;
      try { ta.select(); ok = document.execCommand("copy"); } catch (e) { ok = false; }
      if (ta.parentNode) { ta.parentNode.removeChild(ta); }
      return ok;
    }

    function copy(text) {
      if (window.navigator && navigator.clipboard && navigator.clipboard.writeText) {
        try {
          return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); });
        } catch (e) { return Promise.resolve(legacyCopy(text)); }
      }
      return Promise.resolve(legacyCopy(text));
    }

    function canShareFiles() {
      return !!(window.navigator && typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" && typeof window.File === "function");
    }

    function fileOf(b, info) {
      try { return new window.File([b], fileName(info), { type: "image/png" }); } catch (e) { return null; }
    }

    /* 공유 시트를 여는 곳은 여기 하나뿐입니다.
       약속이 끝나면 결과를 돌려줍니다 — "shared" 보냄 · "aborted" 사용자가 시트를 닫음 ·
       "failed" 시트를 못 엶 · "unsupported" 이 브라우저에 시트 자체가 없음(호출한 버튼이 복사·저장으로 대신합니다).
       성공 안내와 토스트는 "shared"로 끝났을 때만 띄웁니다 — 취소했는데 보냈다고 하지 않도록. */
    function callShare(payload) {
      if (!(window.navigator && typeof navigator.share === "function")) { return Promise.resolve("unsupported"); }
      try {
        var p = navigator.share(payload);
        if (p && typeof p.then === "function") {
          return p.then(
            function () { return "shared"; },
            function (err) {
              /* 사용자가 시트를 닫은 것과 브라우저가 못 여는 것을 구분합니다 */
              return (err && err.name === "AbortError") ? "aborted" : "failed";
            }
          );
        }
        return Promise.resolve("shared");
      } catch (e) { return Promise.resolve("unsupported"); }
    }

    function setHint(text) { if (hintEl) { hintEl.textContent = text; } }

    /* 공유 시트 약속의 결과에 맞춰 안내 문구와 토스트를 띄웁니다 */
    function shareResultHint(status) {
      if (status === "aborted") {
        setHint(t("공유를 취소했어요. 다른 버튼을 눌러도 됩니다."));
        return;
      }
      if (status === "failed") {
        setHint(t("공유 시트를 열지 못했어요. 이미지 저장이나 링크 복사를 써 주세요."));
        return;
      }
    }

    /* 🔗 링크 공유 — 주소·문구만 넘깁니다. files를 섞으면 안드로이드·카톡이
       text/url을 버리고 이미지만 보내기 때문에 이 버튼에는 파일을 절대 넣지 않습니다. */
    function shareLink() {
      var info = last;
      if (!info) { return false; }
      var payload = { title: textOf(info), text: textOf(info), url: urlOf(info) };
      callShare(payload).then(function (status) {
        if (status === "shared") {
          setHint(t("링크를 보냈습니다. 카톡·스레드에 기록 카드 미리보기가 뜹니다."));
          toast("🔗", t("링크 공유"), t("기록 카드 링크를 보냈습니다."));
          return;
        }
        if (status === "aborted" || status === "failed") { shareResultHint(status); return; }
        copyLink(info, t("이 브라우저에는 공유 시트가 없어 링크를 복사했어요. 붙여넣어 보세요."));
      });
      return true;
    }

    /* 🖼️ 이미지 공유 — PNG 한 장만 넘깁니다(파일 공유가 되는 기기).
       파일 공유를 지원하지 않으면 카드 PNG를 내려받게 해 줍니다. */
    function shareImage() {
      var info = last;
      if (!info) { return false; }
      ensureBlob(info, function (b) {
        var f = b ? fileOf(b, info) : null;
        var okFiles = false;
        if (f) {
          try { okFiles = canShareFiles() && navigator.canShare({ files: [f] }); } catch (e) { okFiles = false; }
        }
        function saveInstead() {
          if (download(b, info)) {
            setHint(t("이 브라우저에는 이미지 공유가 없어 카드 PNG를 저장했어요."));
            toast("💾", t("이미지 저장"), t("카드 PNG를 저장했어요."));
            return;
          }
          setHint(t("이미지 공유를 열지 못했어요. 미리보기를 길게 눌러 저장해 주세요."));
          toast("🖼️", t("이미지 공유"), t("이 브라우저에서는 공유 시트가 없어요. 미리보기를 길게 눌러 저장해 주세요."));
        }
        if (!okFiles) { saveInstead(); return; }
        callShare({ files: [f] }).then(function (status) {
          if (status === "shared") {
            setHint(t("이미지를 보냈습니다. 인스타·사진 앱에서 골라 주세요."));
            toast("🖼️", t("이미지 공유"), t("결과 카드 이미지를 보냈습니다."));
            return;
          }
          if (status === "aborted" || status === "failed") { shareResultHint(status); return; }
          saveInstead();
        });
      });
      return true;
    }

    /* 💾 이미지 저장 — 공유 시트 없이 파일로만 */
    function saveImage() {
      var info = last;
      if (!info) { return false; }
      ensureBlob(info, function (b) {
        if (download(b, info)) {
          setHint(t("카드 PNG를 저장했어요. 사진첩에서 확인해 보세요."));
          toast("💾", t("이미지 저장"), t("카드 PNG를 저장했어요."));
          return;
        }
        setHint(t("이 브라우저에서는 저장이 안 됩니다. 미리보기를 길게 눌러 저장해 주세요."));
        toast("💾", t("이미지 저장"), t("이 브라우저에서는 저장이 안 됩니다. 길게 눌러 저장해 주세요."));
      });
      return true;
    }

    function copyLink(info, msg) {
      copy(urlOf(info)).then(function (ok) {
        setHint(ok && msg ? msg : t("복사가 막혔어요. 주소를 직접 선택해 주세요."));
        toast("🔗", t("링크 복사"), ok ? t("공유 링크를 복사했어요.") : t("복사가 막혔어요. 주소를 직접 선택해 주세요."));
      });
    }

    /* ----- 모달 ----- */
    function ensure() {
      if (built) { return; }
      built = true;
      modal = document.createElement("div");
      modal.className = "share-modal";
      modal.id = "share-modal";
      modal.hidden = true;
      modal.innerHTML =
        '<div class="share-box" role="dialog" aria-modal="true" aria-labelledby="share-title">' +
          '<button type="button" class="pz-modal-x" id="share-x">✕</button>' +
          '<span class="pz-modal-eyebrow">RESULT CARD</span>' +
          '<h2 id="share-title"></h2>' +
          '<div class="share-preview"><canvas id="share-canvas" width="1080" height="1350" aria-label="결과 카드 미리보기"></canvas></div>' +
          '<p class="share-hint" id="share-hint"></p>' +
          '<div class="share-actions">' +
            '<button type="button" class="btn btn-primary btn-wide" id="share-link"><b class="sa-main"></b><small class="sa-sub"></small></button>' +
            '<button type="button" class="btn" id="share-image"><b class="sa-main"></b><small class="sa-sub"></small></button>' +
            '<button type="button" class="btn" id="share-save"><b class="sa-main"></b></button>' +
            '<button type="button" class="btn btn-wide" id="share-copy"><b class="sa-main"></b></button>' +
          '</div>' +
          '<p class="share-url" id="share-url"></p>' +
        '</div>';
      document.body.appendChild(modal);
      closeBtn = document.getElementById("share-x");
      titleEl = document.getElementById("share-title");
      canvas = document.getElementById("share-canvas");
      hintEl = document.getElementById("share-hint");
      urlEl = document.getElementById("share-url");
      linkBtn = document.getElementById("share-link");
      imageBtn = document.getElementById("share-image");
      saveBtn = document.getElementById("share-save");
      copyBtn = document.getElementById("share-copy");

      modal.addEventListener("click", function (e) { if (e.target === modal) { close(); } });
      if (closeBtn) { closeBtn.addEventListener("click", close); }
      if (linkBtn) { linkBtn.addEventListener("click", function () { AudioFX.tap(); shareLink(); }); }
      if (imageBtn) { imageBtn.addEventListener("click", function () { AudioFX.tap(); shareImage(); }); }
      if (saveBtn) {
        saveBtn.addEventListener("click", function () { AudioFX.tap(); saveImage(); });
      }
      if (copyBtn) {
        copyBtn.addEventListener("click", function () {
          AudioFX.tap();
          var info = last || { game: "reflex", value: 0 };
          copyLink(info, t("공유 링크를 복사했어요. 붙여넣어 보세요."));
        });
      }
    }

    /* 버튼 한 개 = 큰 글씨(무엇을 하는지) + 작은 글씨(어디에 쓰는지) */
    function setBtn(btn, main, sub) {
      if (!btn) { return; }
      var m = btn.querySelector(".sa-main"), s = btn.querySelector(".sa-sub");
      if (m) { m.textContent = main; }
      if (s) {
        if (sub) { s.textContent = sub; s.hidden = false; } else { s.textContent = ""; s.hidden = true; }
      }
    }

    function paintChrome() {
      if (!modal) { return; }
      if (titleEl) { titleEl.textContent = t("📤 결과 공유"); }
      setBtn(linkBtn, t("🔗 링크 공유"), t("카톡·스레드"));
      setBtn(imageBtn, t("🖼️ 이미지 공유"), t("인스타·사진"));
      setBtn(saveBtn, t("💾 이미지 저장"), "");
      setBtn(copyBtn, t("🔗 링크 복사"), "");
      if (closeBtn) { closeBtn.setAttribute("aria-label", t("닫기")); }
      setHint(t("🔗 링크 공유는 카톡·스레드에 기록 카드 미리보기로, 🖼️ 이미지 공유는 인스타·사진 앱에 PNG로 갑니다."));
    }

    function close() {
      if (!modal || modal.hidden) { return; }
      modal.hidden = true;
      document.body.classList.remove("pz-lock");
    }

    function open(info) {
      if (!info) { return null; }
      if (!info.tier && info.game === "reflex") { info.tier = tierOf(Math.round(info.value)); }
      last = info;
      ensure();
      paintChrome();
      draw(info);
      var u = urlOf(info);
      if (urlEl) { urlEl.textContent = u; }
      modal.hidden = false;
      document.body.classList.add("pz-lock");
      if (closeBtn && closeBtn.focus) { try { closeBtn.focus(); } catch (e) { /* 무시 */ } }
      AudioFX.tap();
      /* 공유 시트는 저절로 띄우지 않습니다 — 무엇을 어디로 보낼지 버튼으로 고르게 하고,
         카드 PNG는 버튼이 눌릴 때 바로 쓸 수 있게 미리 만들어 둡니다. */
      toBlob(function (b) { if (b) { blob = b; } });
      return u;
    }

    /* 도비도쿠가 클리어할 때마다 넘겨 주는 결과 */
    function stash(info) { pending = info; return info; }

    /* ----- /share 로 들어온 기록 — 3초 토스트가 사라진 뒤에도 화면에 남는 배너 -----
       그 게임 기계의 CRT 화면 맨 위에 끼워 넣고, 언어를 바꾸면 같은 기록을 그 언어로 다시 씁니다. */
    function paintLanded() {
      if (!landed) { return false; }
      var tEl = document.getElementById("share-landed-title");
      var lEl = document.getElementById("share-landed-line");
      var xEl = document.getElementById("share-landed-x");
      if (tEl) { tEl.textContent = t("공유받은 기록"); }
      if (lEl) { lEl.textContent = textOf(landed); }
      if (xEl) { xEl.setAttribute("aria-label", t("닫기")); }
      return true;
    }

    function showLanded(info) {
      var card = $(info.game === "dobbydoku" ? "#puzzle .cab-screen" : "#" + info.game + " .cab-screen");
      if (!card) { return null; }
      var box = document.getElementById("share-landed");
      if (!box) {
        box = document.createElement("aside");
        box.className = "share-landed";
        box.id = "share-landed";
        box.setAttribute("role", "status");
        box.innerHTML =
          '<span class="sl-ico" aria-hidden="true">📤</span>' +
          '<div class="sl-copy"><b id="share-landed-title"></b><span id="share-landed-line"></span></div>' +
          '<button type="button" class="sl-x" id="share-landed-x">✕</button>';
        var x = box.querySelector("#share-landed-x");
        if (x) { x.addEventListener("click", function () { box.hidden = true; }); }
      }
      if (box.parentNode !== card) { card.insertBefore(box, card.firstChild); }
      box.hidden = false;
      paintLanded();
      return box;
    }

    function relabel() {
      paintLanded();
      if (!modal) { return; }
      paintChrome();
      if (!modal.hidden && last) { draw(last); }
    }

    /* /share?g=…&v=… 로 들어오면 그 게임 화면으로 데려가고 받은 기록을 보여 줍니다 */
    function parseIncoming() {
      var path = String(window.location && window.location.pathname || "/").replace(/\/+$/, "");
      if (path !== "/share") { return null; }
      var q = null;
      try { q = new window.URLSearchParams(window.location.search || ""); } catch (e) { return null; }
      var g = String(q.get("g") || "");
      if (["reflex", "frenzy", "stop", "dobbydoku"].indexOf(g) < 0) { return null; }
      var v = parseInt(q.get("v") || "", 10);
      if (!isFinite(v) || v < 0 || v > 86400) { return null; }
      var info = { game: g, value: v, shared: true };
      if (g === "stop") {
        if (v > 60000) { return null; }
        info.early = q.get("d") === "f";
        info.tier = stopTierOf(v);
        /* t는 그 판의 목표(ms). 없거나 이상하면 목표 없이 오차만 보여 줍니다(예전 링크도 열리게). */
        var tms = parseInt(q.get("t") || "", 10);
        if (isFinite(tms) && tms >= 5000 && tms <= 10000) { info.target = tms; }
      }
      if (g === "dobbydoku") {
        var s = parseInt(q.get("s") || "", 10);
        if (!(s >= 6 && s <= 12)) { return null; }
        info.size = s;
      }
      return info;
    }

    function landing() {
      var info = parseIncoming();
      if (!info) { return null; }
      var line = textOf(info);
      if (info.game === "dobbydoku") { Router.go("dobbydoku"); }
      else { Router.go("home"); }
      /* 받은 기록은 토스트와 별도로 그 게임 기계 화면에 배너로 남겨 둡니다 */
      landed = info;
      showLanded(info);
      if (info.game !== "dobbydoku") { Router.jump(info.game); }
      toast("📤", t("공유받은 기록"), line);
      /* 문서 제목도 받은 기록으로 (라우터가 화면 이름으로 덮어쓴 뒤라 여기서 다시 씁니다) */
      try { document.title = line; } catch (e) { /* 무시 */ }
      var msgEl = $("#reflex-msg");
      if (info.game === "reflex" && msgEl) {
        /* 끝의 "— 도비 아케이드"를 떼고 한 문장으로 */
        var short = line.replace(/\s—\s[^—]*$/, "");
        msgEl.textContent = fmt("{line} — 나는 몇 ms일까요? START로 5회 재보세요.", { line: short });
      }
      var stopMsgEl = $("#stop-msg");
      if (info.game === "stop" && stopMsgEl) {
        stopMsgEl.textContent = fmt("{line} — 목표는 매 판 달라집니다. START로 재보세요.", { line: line.replace(/\s—\s[^—]*$/, "") });
      }
      return info;
    }

    return { open: open, url: urlOf, text: textOf, stash: stash, relabel: relabel, landing: landing,
      close: close, last: function () { return last; }, pending: function () { return pending; } };
  })();

  window.DobbyShare = Share;

  /* ---------------------------------------------------------------- 그리기 */
  function secText(ms) {
    if (typeof ms !== "number") { return "--"; }
    var s = Math.max(0, Math.round(ms / 1000));
    return ("0" + Math.floor(s / 60)).slice(-2) + ":" + ("0" + (s % 60)).slice(-2);
  }

  function renderBadges(justId) {
    var list = $("#badge-grid");
    if (!list) { return; }
    list.innerHTML = "";
    BADGES.forEach(function (b) {
      var got = S.badges.indexOf(b.id) !== -1;
      var li = document.createElement("li");
      li.className = "badge" + (got ? "" : " locked") + (justId === b.id ? " just" : "");
      li.innerHTML = '<span class="ico" aria-hidden="true"></span><span class="txt"><b></b><small></small></span>';
      li.querySelector(".ico").textContent = got ? b.ico : "🔒";
      li.querySelector("b").textContent = t(b.name);
      li.querySelector("small").textContent = t(b.desc);
      list.appendChild(li);
    });
  }

  function render() {
    var lv = level();
    var total = BADGES.length;

    setText("#hud-coins", S.coins);
    setText("#hud-level", "LV." + lv.n);
    setText("#hud-badges", S.badges.length + "/" + total);
    var fill = $("#hud-xp-fill");
    if (fill) { fill.style.width = lv.pct + "%"; }

    setText("#gacha-coins", S.coins);
    setText("#gacha-count", S.cards.length + "/" + CARDS.length);
    setText("#rec-reflex", S.bestAvg ? msInt(S.bestAvg) : "--");
    setText("#rec-clicks", S.bestClicks + t("회"));
    setText("#rec-reflex-round", S.bestRound ? msInt(S.bestRound) : "--");
    setText("#rec-cards", S.cards.length + "/" + CARDS.length);
    var pz = S.puzzle || {};
    var pzBest = null, pzSize = 0, pzKeys = [6, 7, 8, 9, 10, 11, 12];
    pzKeys.forEach(function (k) {
      var v = pz.best ? pz.best[k] : null;
      if (typeof v === "number" && (pzBest === null || v < pzBest)) { pzBest = v; pzSize = k; }
    });
    setText("#rec-puzzle-best", pzBest === null ? "--" : pzSize + "×" + pzSize + " · " + secText(pzBest));
    setText("#rec-puzzle-streak", (pz.dailyStreak || 0) + t("일"));
    if (Puzzle && Puzzle.hud) { Puzzle.hud(); }
    setText("#rec-level", "LV." + lv.n + " · " + S.xp + " XP");
    setText("#rec-coins", S.coins);
    setText("#reflex-best", S.bestAvg ? msInt(S.bestAvg) : "--");
    setText("#reflex-best-round", S.bestRound ? msInt(S.bestRound) : "--");
    setText("#frenzy-best", S.bestClicks + t("회"));
    setText("#stop-best", stopBestText());
    setText("#stop-best-deck", stopBestText());
    setText("#rec-stop", stopBestText());
    setText("#badge-counter", S.badges.length + "/" + total);

    var snd = $("#sound-toggle");
    if (snd) {
      snd.setAttribute("aria-pressed", S.sound ? "true" : "false");
      snd.setAttribute("aria-label", S.sound ? t("소리 끄기") : t("소리 켜기"));
      snd.textContent = S.sound ? "🔊" : "🔇";
    }
  }

  function setText(sel, val) {
    var el = $(sel);
    if (el) { el.textContent = val; }
  }

  /* ---------------------------------------------------------------- 도비 대사 */
  var dobby = $("#dobby");
  var bubble = $("#dobby-bubble");
  var bubbleLine = $("#dobby-line");

  var LINES = {
    idle: [
      "어서 와요. 여기선 실력이 손가락에서 나옵니다.",
      "동전 넣는 칸은 없어요. 대신 열정을 넣으세요.",
      "저는 0.2초에 반응합니다. 사람은 보통 0.25초래요. …방금 자랑했습니다.",
      "뽑기에서 SSR 나오면 자랑하세요. 안 믿어줄 거지만요.",
      "게임이 안 되면 새로고침하세요. 그건 제 잘못이 아닙니다. 아마.",
      "여기 기록은 제가 안 봅니다. 브라우저가 기억해요.",
      "한 판만 하고 가는 사람은 없습니다. 제가 다 봤어요.",
      "밖엔 눈이 내립니다. 여긴 오락실이라 안 춥습니다.",
      "산타 모자는 오늘만 씁니다. 게임 확률은 평소와 똑같습니다."
    ],
    happy: ["이겼네요. 인정. 근데 한 판 더 하실 거죠?", "기록 갱신! 제 수첩에 적어 두려다 말았습니다."],
    smug: ["이번엔 제가 빨랐습니다. 다음엔 다르겠죠.", "손가락이 잠깐 쉬었나 봐요. 저도 그런 날 있습니다."],
    shock: ["잠깐, 그건 반칙이에요! 초록불 전에 눌렀습니다.", "너무 빨라서 제가 놀랐습니다. 진짜로."],
    sad: ["기록이 지워졌습니다. …괜찮아요. 우리 다시 쌓죠."]
  };

  var lastMoodAt = 0;
  var idleIndex = 0;

  function setMood(mood, line) {
    if (dobby) { dobby.setAttribute("data-mood", mood); }
    if (line && bubbleLine) {
      bubbleLine.textContent = t(line);
      if (bubble && !reduced) {
        bubble.classList.remove("shake");
        void bubble.offsetWidth;
        bubble.classList.add("shake");
      }
    }
    lastMoodAt = Date.now();
  }

  window.setInterval(function () {
    if (!bubbleLine || Date.now() - lastMoodAt < 9000) { return; }
    idleIndex = (idleIndex + 1) % LINES.idle.length;
    if (dobby) { dobby.setAttribute("data-mood", "idle"); }
    bubbleLine.textContent = t(LINES.idle[idleIndex]);
  }, 9000);

  /* ---------------------------------------------------------------- 오늘의 버프 */
  var BUFFS = [
    { n: "+1 손가락 예열", l: "한 판만 해도 손이 풀립니다. 두 판째부터가 진짜 실력이에요." },
    { n: "+2 반사신경", l: "오늘은 초록불이 조금 일찍 보일지도 모릅니다. 그런 날이 있습니다." },
    { n: "+1 행운", l: "뽑기는 마음이 급할수록 N이 나옵니다. 이건 제 경험담입니다." },
    { n: "+3 집중", l: "10초만 진짜로 집중해 보세요. 알림은 잠깐 무시하고요." },
    { n: "+1 여유", l: "0.01초 차이로 지는 날도 있습니다. 다음 라운드가 있으니까요." },
    { n: "+2 손목 보호", l: "광클은 세게가 아니라 빠르게. 힘 빼고 가볍게요." },
    { n: "+1 자존감", l: "오늘 기록이 어제보다 조금 나으면 그걸로 충분합니다." },
    { n: "+2 통찰", l: "확률표를 읽고 뽑으면 기분이 다릅니다. 안 나오는 건 똑같지만요." },
    { n: "+1 웃음", l: "N 카드가 다섯 장 연속으로 나오면 그건 그것대로 재능입니다." },
    { n: "+3 도전심", l: "기록은 깨라고 있는 겁니다. 제 최고 기록은 0.18초, 한번 넘어 보세요." },
    { n: "+1 체력", l: "한 판 쉬고 한 판. 그게 제일 오래 갑니다." },
    { n: "+2 눈치", l: "초록불이 오기 전에 누르면 반칙인데, 그 1초가 제일 길어요." },
    { n: "+1 무료 코인", l: "게임을 끝내면 코인이 쌓입니다. 여기서 돈은 안 받습니다." },
    { n: "+1 겸손", l: "저도 가끔 0.32초가 나옵니다. 그런 날은 조용히 넘어갑니다." }
  ];

  function pad(n) { return ("0" + n).slice(-2); }

  function paintBuff() {
    var now = new Date();
    var y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
    var days = Math.floor(Date.UTC(y, m, d) / 86400000);
    var idx = ((days * 5 + 2) % BUFFS.length + BUFFS.length) % BUFFS.length;
    var b = BUFFS[idx];
    setText("#buff-name", t(b.n));
    setText("#buff-line", t(b.l));
    var dateEl = $("#buff-date");
    if (dateEl) {
      if (isEN()) {
        var mon = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m];
        var dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][now.getDay()];
        dateEl.textContent = mon + " " + d + ", " + dow;
      } else {
        var names = ["일", "월", "화", "수", "목", "금", "토"];
        dateEl.textContent = (m + 1) + "월 " + d + "일 " + names[now.getDay()];
      }
      dateEl.setAttribute("datetime", y + "-" + pad(m + 1) + "-" + pad(d));
    }
  }

  /* ---------------------------------------------------------------- ⚡ 반응속도 테스트 (5회 평균)
     Human Benchmark처럼 한 번의 대결이 아니라 5라운드를 이어서 재고 평균(ms)으로 실력을 잽니다.
     · 초록불 전에 누르면 그 라운드는 무효 → 같은 라운드를 다시 대기
     · 5회를 마치면 평균 · 티어(유머) · 최고 평균 기록 · 코인 1 */
  var ROUNDS = 5;
  var arena = $("#reflex-arena");
  var arenaLabel = $("#reflex-label");
  var arenaSub = $("#reflex-sub");
  var reflexMsg = $("#reflex-msg");
  var reflexChips = $("#reflex-chips");
  var reflexResult = $("#reflex-result");
  var reflexShareBtn = $("#reflex-share");
  var reflexAgainBtn = $("#reflex-again");
  var rx = { phase: "idle", times: [], timer: null, start: 0, round: 1, avg: null, tier: null };

  /* label·sub는 이미 번역된 문장을 받습니다(라운드 번호 같은 값을 미리 채워 넣기 때문에) */
  function arenaState(cls, label, sub) {
    if (!arena) { return; }
    arena.className = "reflex-arena" + (cls ? " " + cls : "");
    if (arenaLabel) { arenaLabel.textContent = label; }
    if (arenaSub) { arenaSub.textContent = sub || ""; }
  }

  function avgOf(list) {
    if (!list.length) { return 0; }
    var sum = 0, i;
    for (i = 0; i < list.length; i += 1) { sum += list[i]; }
    return sum / list.length;
  }

  /* 라운드 칩 5개 — 잰 라운드만 숫자가 채워집니다 */
  function paintChips() {
    if (!reflexChips) { return; }
    var cells = reflexChips.children;
    for (var i = 0; i < ROUNDS; i += 1) {
      var cell = cells[i];
      if (!cell) { continue; }
      var v = rx.times[i], b = cell.querySelector("b");
      cell.classList.toggle("is-done", typeof v === "number");
      cell.classList.toggle("is-now", rx.phase !== "done" && rx.phase !== "idle" && i === rx.times.length);
      if (b) { b.textContent = typeof v === "number" ? String(Math.round(v)) : "--"; }
    }
  }

  function paintHead() {
    var shown = rx.phase === "done" ? ROUNDS : Math.min(rx.round, ROUNDS);
    setText("#reflex-round", shown + " / " + ROUNDS);
    setText("#reflex-avg", rx.times.length ? msInt(rx.avg !== null ? rx.avg : avgOf(rx.times)) : "--");
    setText("#reflex-last", rx.times.length ? msInt(rx.times[rx.times.length - 1]) : "--");
    paintChips();
  }

  function rxIdleLine() {
    if (reflexMsg) { reflexMsg.textContent = t("5번 재서 평균을 냅니다. 초록불 전에 누르면 그 라운드는 무효예요."); }
  }

  function rxReset() {
    window.clearTimeout(rx.timer);
    rx = { phase: "idle", times: [], timer: null, start: 0, round: 1, avg: null, tier: null };
    arenaState("", t("START"), t("눌러서 시작 · 5라운드 평균을 잽니다"));
    if (reflexResult) { reflexResult.hidden = true; }
    setText("#reflex-last", "--");
    setText("#reflex-avg", "--");
    setText("#reflex-round", "1 / " + ROUNDS);
    paintChips();
    rxIdleLine();
  }

  function rxStart() {
    window.clearTimeout(rx.timer);
    rx.phase = "arming";
    rx.times = [];
    rx.round = 1;
    rx.avg = null;
    rx.tier = null;
    if (reflexResult) { reflexResult.hidden = true; }
    playCount("reflex");
    paintHead();
    if (reflexMsg) { reflexMsg.textContent = t("5번의 기회. 초록불이 오면 바로 누르세요."); }
    rxArm();
  }

  function rxArm() {
    if (rx.times.length >= ROUNDS) { return; }
    rx.phase = "ready";
    rx.round = rx.times.length + 1;
    paintHead();
    arenaState("is-ready", t("준비…"), fmt("라운드 {n} / {max} · 초록불이 오면 바로", { n: rx.round, max: ROUNDS }));
    setMood("smug", "준비됐어요? 저는 준비돼 있습니다.");
    AudioFX.tap();
    window.clearTimeout(rx.timer);
    rx.timer = window.setTimeout(rxGo, 900 + Math.random() * 2200);
  }

  function rxGo() {
    if (rx.phase !== "ready") { return; }
    rx.phase = "go";
    rx.start = (window.performance && performance.now) ? performance.now() : Date.now();
    arenaState("is-go", t("지금!"), "");
    AudioFX.go();
  }

  function rxFoul() {
    window.clearTimeout(rx.timer);
    rx.phase = "foul";
    arenaState("is-foul", t("반칙!"), t("라운드 무효 · 잠시 뒤 다시 준비합니다"));
    if (reflexMsg) { reflexMsg.textContent = fmt("너무 빨랐어요. {n}라운드는 무효 — 다시 준비합니다. 🙃", { n: rx.round }); }
    setMood("shock", LINES.shock[0]);
    AudioFX.foul();
    shake(arena);
    rx.timer = window.setTimeout(rxArm, 1100);
  }

  function rxHit() {
    var now = (window.performance && performance.now) ? performance.now() : Date.now();
    var dt = Math.max(1, Math.round(now - rx.start));
    rx.times.push(dt);
    rx.phase = "hit";
    if (S.bestRound === null || dt < S.bestRound) { S.bestRound = dt; }
    paintHead();
    arenaState("is-ok", msInt(dt), "");
    if (rx.times.length >= ROUNDS) { rxFinish(); return; }
    var tier = tierOf(dt);
    if (reflexMsg) {
      reflexMsg.innerHTML = fmt("라운드 {n} / {max} · <b>{ms}</b> · {ico} {tier} — 다음 준비…", {
        n: rx.times.length, max: ROUNDS, ms: msInt(dt), ico: tier.ico, tier: t(tier.name)
      });
    }
    AudioFX.tap();
    rx.round = rx.times.length + 1;
    rx.timer = window.setTimeout(rxArm, 700);
  }

  function rxFinish() {
    var avg = Math.round(avgOf(rx.times));
    var tier = tierOf(avg);
    var isBest = S.bestAvg === null || avg < S.bestAvg;
    rx.avg = avg;
    rx.tier = tier;
    rx.phase = "done";
    rx.round = ROUNDS;
    if (isBest) { S.bestAvg = avg; }
    S.coins += 1;
    save();

    setText("#rx-tier-ico", tier.ico);
    setText("#rx-tier-name", t(tier.name));
    setText("#rx-tier-line", t(tier.line));
    setText("#rx-avg-big", msInt(avg));
    setText("#rx-avg-note", t("5회 평균"));
    if (reflexResult) { reflexResult.hidden = false; }
    arenaState("is-done", msInt(avg), t("한 번 더 누르면 다시 5회"));
    if (reflexMsg) {
      reflexMsg.innerHTML = fmt("<b>{avg}</b> · {ico} {tier} — {line}", {
        avg: msInt(avg), ico: tier.ico, tier: t(tier.name), line: t(tier.line)
      });
    }
    if (avg >= 270) {
      setMood("smug", "평균이 조금 느긋하네요. 커피 한 잔 드셨어요?");
    } else {
      setMood("happy", "다섯 번의 평균, 인정합니다.");
    }
    AudioFX.win();
    shake(arena);
    addXP(40, arena);
    if (avg <= 220) { unlock("flash"); }
    var steady = true;
    for (var i = 0; i < rx.times.length; i += 1) { if (rx.times[i] > 250) { steady = false; } }
    if (steady) { unlock("combo3"); }
    if (isBest) { toast("⚡", "NEW BEST", fmt("평균 {avg} · 새 기록!", { avg: msInt(avg) })); }
    paintHead();
    render();
  }

  /* 언어를 바꾸면 결과 카드·안내 문구를 지금 언어로 다시 씁니다(기록은 그대로) */
  function reflexRelabel() {
    setText("#rx-avg-note", t("5회 평균"));
    if (rx.phase === "done" && rx.tier) {
      setText("#rx-tier-name", t(rx.tier.name));
      setText("#rx-tier-line", t(rx.tier.line));
      arenaState("is-done", msInt(rx.avg), t("한 번 더 누르면 다시 5회"));
      if (reflexMsg) {
        reflexMsg.innerHTML = fmt("<b>{avg}</b> · {ico} {tier} — {line}", {
          avg: msInt(rx.avg), ico: rx.tier.ico, tier: t(rx.tier.name), line: t(rx.tier.line)
        });
      }
      return;
    }
    if (rx.phase === "idle") {
      arenaState("", t("START"), t("눌러서 시작 · 5라운드 평균을 잽니다"));
      rxIdleLine();
    }
  }

  if (arena) {
    arena.addEventListener("click", function () {
      if (rx.phase === "go") { rxHit(); return; }
      if (rx.phase === "ready") { rxFoul(); return; }
      if (rx.phase === "idle" || rx.phase === "done") { rxStart(); return; }
      /* 라운드 사이(hit)·무효 대기(foul) 중의 클릭은 무시 */
    });
  }
  if (reflexShareBtn) {
    reflexShareBtn.addEventListener("click", function () {
      if (!rx.avg) { toast("📤", t("결과 공유"), t("먼저 5회를 마쳐 주세요.")); return; }
      Share.open({ game: "reflex", value: rx.avg, tier: rx.tier });
    });
  }
  if (reflexAgainBtn) {
    reflexAgainBtn.addEventListener("click", function () { AudioFX.go(); rxStart(); });
  }

  /* ---------------------------------------------------------------- ⏱️ 랜덤 타임 챌린지 (5~10초 블라인드 스톱워치)
     매 판 목표가 5.00~10.00초 사이에서 무작위(0.01초 단위)로 정해집니다.
     START 뒤 1.2초까지는 숫자가 올라가는 것을 보여 주고, 그 뒤로는 ?.???로 가립니다.
     목표라고 느낀 순간 STOP — 실제 경과와 목표의 오차(ms)로 티어·기록을 매깁니다.
     빠르든 늦든 절댓값으로 평가하고, 목표+5초가 지나면 자동으로 멈춥니다. */
  var BLIND_AT = 1200;
  var AUTO_GRACE = 5000;
  var TARGET_MIN = 5000;
  var TARGET_MAX = 10000;
  var TARGET_STEP = 10;

  var stopArena = $("#stop-arena");
  var stopLabel = $("#stop-label");
  var stopSub = $("#stop-sub");
  var stopDisplay = $("#stop-display");
  var stopMsg = $("#stop-msg");
  var stopResult = $("#stop-result");
  var stopShareBtn = $("#stop-share");
  var stopAgainBtn = $("#stop-again");
  var st = { phase: "idle", start: 0, raf: null, blind: false, last: null, target: 0, fresh: false };

  /* worker.js(/share)의 STOP_TIERS와 같은 구간입니다 — 숫자를 바꿀 때 같이 고칩니다. */
  var STOP_TIERS = [
    { max: 50, ico: "🧿", name: "신의 손", line: "0.05초 안쪽. 이건 측정이 아니라 기억입니다.", xp: 80, coin: 2 },
    { max: 150, ico: "🧪", name: "인간 세슘시계", line: "세슘 원자가 옆에서 박수 쳤습니다. 0.15초면 충분히 무섭습니다.", xp: 60, coin: 2 },
    { max: 300, ico: "⏱️", name: "타이밍 장인", line: "손목시계 없이 이 정도면 어디 가서 초시계라고 해도 됩니다.", xp: 45, coin: 1 },
    { max: 500, ico: "🎯", name: "감각 있는 손", line: "5~10초의 감이 살아 있습니다. 한 판 더 하면 0.3초까지 갑니다.", xp: 30, coin: 1 },
    { max: 900, ico: "🙂", name: "한 박자 어긋남", line: "조금 서두르거나 조금 늦었습니다. 둘 다 사람이 할 수 있는 일이에요.", xp: 18, coin: 1 },
    { max: 1500, ico: "🐢", name: "시간 감각 점검", line: "휴대폰 시계를 한 번 봐 두세요. 저는 아직 믿습니다.", xp: 10, coin: 1 },
    { max: Infinity, ico: "🫠", name: "초시계를 권합니다", line: "몇 초인지 이렇게 어긋났나요? 진심으로 초시계를 추천합니다.", xp: 6, coin: 1 }
  ];

  function stopTierOf(abs) {
    for (var i = 0; i < STOP_TIERS.length; i += 1) { if (abs <= STOP_TIERS[i].max) { return STOP_TIERS[i]; } }
    return STOP_TIERS[STOP_TIERS.length - 1];
  }

  function nowMs() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  function stopFmt(ms) { return (Math.max(0, ms) / 1000).toFixed(3); }
  function stopSigned(ms) { return (ms < 0 ? "-" : "+") + stopFmt(Math.abs(ms)); }
  function stopTargetText(ms) { return (Math.max(0, ms) / 1000).toFixed(2); }
  function stopBestText() { return S.bestStop === null ? "--" : "±" + stopFmt(S.bestStop); }
  function stopPaintTarget() { setText("#stop-target", st.target ? stopTargetText(st.target) : "--"); }

  /* 5.00~10.00초 사이를 0.01초 단위로 — 매 판 새 목표 */
  function stopNewTarget() {
    var steps = Math.round((TARGET_MAX - TARGET_MIN) / TARGET_STEP);
    st.target = TARGET_MIN + Math.floor(Math.random() * (steps + 1)) * TARGET_STEP;
    st.fresh = true;
    stopPaintTarget();
    return st.target;
  }

  function stopNote(text) { setText("#stop-note", text); }

  function stopArenaState(cls, label, sub) {
    if (!stopArena) { return; }
    stopArena.className = "reflex-arena stop-arena" + (cls ? " " + cls : "");
    if (stopLabel) { stopLabel.textContent = label; }
    if (stopSub) { stopSub.textContent = sub || ""; }
  }

  function stopIdle(keepTarget) {
    if (st.raf) { window.cancelAnimationFrame(st.raf); st.raf = null; }
    st = { phase: "idle", start: 0, raf: null, blind: false, last: st.last, target: st.target, fresh: st.fresh };
    if (keepTarget && st.target) {
      /* 언어만 바꾼 경우 — 보여 주던 목표를 그대로 두고 문구만 새 언어로 다시 씁니다 */
      st.fresh = true;
      stopPaintTarget();
    } else {
      stopNewTarget();
    }
    if (stopDisplay) { stopDisplay.className = "stop-display"; }
    setText("#stop-num", "0.000");
    stopNote("READY");
    if (stopResult) { stopResult.hidden = true; }
    setText("#stop-diff", "--");
    stopArenaState("", t("START"), t("눌러서 시작 · 1.2초부터 숫자가 가려집니다"));
    if (stopMsg) {
      stopMsg.textContent = fmt(t("시작하면 숫자가 1.2초까지 올라가고 그 뒤로 가려집니다. 목표 {target}초라고 느낀 순간 STOP."), { target: stopTargetText(st.target) });
    }
  }

  function stopStart() {
    if (st.raf) { window.cancelAnimationFrame(st.raf); st.raf = null; }
    if (!st.fresh || !st.target) { stopNewTarget(); }
    st.phase = "running";
    st.start = nowMs();
    st.blind = false;
    st.fresh = false;
    if (stopResult) { stopResult.hidden = true; }
    playCount("stop");
    if (stopDisplay) { stopDisplay.className = "stop-display is-live"; }
    setText("#stop-num", "0.000");
    stopNote(t("숫자가 보입니다"));
    setText("#stop-diff", "--");
    stopArenaState("is-running", t("STOP!"), fmt(t("목표 {target}초라고 느낀 순간 누르세요"), { target: stopTargetText(st.target) }));
    if (stopMsg) { stopMsg.textContent = t("1.2초 뒤 숫자가 사라집니다. 눈이 아니라 감각으로 세세요."); }
    setMood("smug", "숫자가 곧 사라집니다. 이제 감으로만.");
    AudioFX.go();
    st.raf = window.requestAnimationFrame(stopTick);
  }

  function stopTick() {
    if (st.phase !== "running") { return; }
    var elapsed = nowMs() - st.start;
    if (elapsed < BLIND_AT) {
      setText("#stop-num", stopFmt(elapsed));
    } else {
      if (!st.blind) {
        st.blind = true;
        if (stopDisplay) { stopDisplay.className = "stop-display is-blind"; }
        stopNote(t("가려짐 · 감각으로"));
        AudioFX.tap();
      }
      setText("#stop-num", "?.???");
    }
    if (elapsed >= st.target + AUTO_GRACE) { stopFinish(elapsed, true); return; }
    st.raf = window.requestAnimationFrame(stopTick);
  }

  function stopFinish(elapsed, auto) {
    if (st.phase !== "running") { return; }
    if (st.raf) { window.cancelAnimationFrame(st.raf); st.raf = null; }
    st.phase = "done";
    st.blind = false;
    st.fresh = false;

    var ms = Math.round(elapsed);
    var target = st.target;
    var diff = ms - target;
    var abs = Math.abs(diff);
    var early = diff < 0;
    var tier = stopTierOf(abs);
    var isBest = S.bestStop === null || abs < S.bestStop;
    st.last = { game: "stop", value: abs, early: early, tier: tier, elapsed: ms, target: target };

    if (isBest) { S.bestStop = abs; }
    S.coins += tier.coin;
    save();

    if (stopDisplay) { stopDisplay.className = "stop-display is-done"; }
    setText("#stop-num", stopFmt(ms));
    stopNote(fmt(t("목표 {t}초 · 실제 {v}초"), { t: stopTargetText(target), v: stopFmt(ms) }));
    setText("#stop-diff", stopSigned(diff));
    setText("#stop-tier-ico", tier.ico);
    setText("#stop-tier-name", t(tier.name));
    setText("#stop-tier-line", t(tier.line));
    setText("#stop-diff-big", stopSigned(diff));
    setText("#stop-diff-note", fmt(t("목표 {t}초 · 오차 {d}초"), { t: stopTargetText(target), d: stopFmt(abs) }));
    if (stopResult) { stopResult.hidden = false; }
    stopArenaState("is-done", stopSigned(diff), t("한 번 더 누르면 다시 도전"));
    if (stopMsg) {
      var line = fmt("<b>{diff}</b> · {ico} {tier} — {tierLine}", {
        diff: stopSigned(diff), ico: tier.ico, tier: t(tier.name), tierLine: t(tier.line)
      });
      if (auto) { line = t("목표+5초가 지나 자동으로 멈췄습니다. ") + line; }
      stopMsg.innerHTML = line;
    }
    if (abs <= 150) { setMood("happy", "그 오차는 사람이 아니라 계기판입니다."); }
    else if (abs <= 500) { setMood("happy", "감이 살아 있네요. 한 판 더?"); }
    else { setMood("smug", "몇 초인지는 생각보다 길고, 손은 생각보다 성급합니다."); }
    AudioFX[abs <= 300 ? "win" : "coin"]();
    shake(stopArena);
    addXP(tier.xp, stopArena);
    if (abs <= 300) { unlock("onesec"); }
    if (abs <= 50) { unlock("cesium"); }
    if (isBest) { toast("⏱️", "NEW BEST", fmt(t("오차 {d}초 · 새 기록!"), { d: stopFmt(abs) })); }
    render();
  }

  /* 언어를 바꾸면 가려진 숫자·결과 문구만 지금 언어로 다시 씁니다(기록은 그대로) */
  function stopRelabel() {
    if (st.phase === "running") { return; }
    if (st.phase === "done" && st.last) {
      var tier = st.last.tier;
      var sign = st.last.early ? "-" : "+";
      var miss = stopFmt(st.last.value);
      var tgt = typeof st.last.target === "number" ? stopTargetText(st.last.target) : null;
      setText("#stop-tier-name", t(tier.name));
      setText("#stop-tier-line", t(tier.line));
      if (typeof st.last.elapsed === "number") {
        stopNote(tgt
          ? fmt(t("목표 {t}초 · 실제 {v}초"), { t: tgt, v: stopFmt(st.last.elapsed) })
          : fmt(t("실제 {v}초 · 멈춘 순간"), { v: stopFmt(st.last.elapsed) }));
      }
      setText("#stop-diff-note", tgt
        ? fmt(t("목표 {t}초 · 오차 {d}초"), { t: tgt, d: miss })
        : fmt(t("오차 {d}초"), { d: miss }));
      stopArenaState("is-done", sign + miss, t("한 번 더 누르면 다시 도전"));
      if (stopMsg) {
        stopMsg.innerHTML = fmt("<b>{diff}</b> · {ico} {tier} — {tierLine}", {
          diff: sign + miss, ico: tier.ico, tier: t(tier.name), tierLine: t(tier.line)
        });
      }
      return;
    }
    if (st.phase === "idle") { stopIdle(true); }
  }

  if (stopArena) {
    stopArena.addEventListener("click", function () {
      if (st.phase === "running") { stopFinish(nowMs() - st.start, false); return; }
      if (st.phase === "idle" || st.phase === "done") { stopStart(); return; }
    });
  }
  if (stopShareBtn) {
    stopShareBtn.addEventListener("click", function () {
      if (!st.last) { toast("📤", t("결과 공유"), t("먼저 랜덤 타임 한 판을 해 주세요.")); return; }
      Share.open(st.last);
    });
  }
  if (stopAgainBtn) {
    stopAgainBtn.addEventListener("click", function () { AudioFX.go(); stopStart(); });
  }

  /* ---------------------------------------------------------------- 🔥 10초 광클 */
  var frenzyStart = $("#frenzy-start");
  var frenzyPad = $("#frenzy-pad");
  var frenzyPadLabel = $("#frenzy-pad-label");
  var frenzyCount = $("#frenzy-count");
  var frenzyTime = $("#frenzy-time");
  var frenzyCps = $("#frenzy-cps");
  var frenzyBar = $("#frenzy-bar");
  var frenzyResult = $("#frenzy-result");
  var frenzyRunning = false;
  var frenzyClicks = 0;
  var frenzyEnd = 0;
  var frenzyRaf = null;
  var frenzyShare = $("#frenzy-share");
  var frenzyLast = null;

  function frenzyRank(n) {
    if (n >= 120) { return { ico: "👑", name: "도비도 못 말림", line: "이건 손가락이 몇 개인지 여쭤봐야겠습니다." }; }
    if (n >= 90) { return { ico: "🔥", name: "광클 머신", line: "이 정도면 마우스가 미안해할 수준입니다." }; }
    if (n >= 70) { return { ico: "⚡", name: "번개 손", line: "충분히 빠릅니다. 도비도 긴장했어요." }; }
    if (n >= 50) { return { ico: "🙂", name: "평범한 인간", line: "정상입니다. 정상이 제일 무섭죠." }; }
    if (n >= 30) { return { ico: "🐢", name: "느긋한 손", line: "급할 것 없습니다. 여긴 오락실이니까요." }; }
    return { ico: "🫠", name: "손가락 어디 감?", line: "한 번 더 하면 두 배는 나옵니다. 아마." };
  }

  function frenzyBegin() {
    if (frenzyRunning) { return; }
    frenzyRunning = true;
    frenzyClicks = 0;
    frenzyLast = null;
    if (frenzyShare) { frenzyShare.hidden = true; }
    playCount("frenzy");
    setText("#frenzy-count", "0");
    setText("#frenzy-cps", "0.0");
    setText("#frenzy-time", "10.0");
    if (frenzyBar) { frenzyBar.style.width = "100%"; }
    if (frenzyPad) { frenzyPad.disabled = false; frenzyPad.classList.add("is-running"); }
    if (frenzyPadLabel) { frenzyPadLabel.innerHTML = t("눌러!<br />눌러!"); }
    if (frenzyResult) { frenzyResult.textContent = t("10초 시작! 손가락 준비하세요."); }
    if (frenzyStart) { frenzyStart.disabled = true; frenzyStart.textContent = t("⏱ 진행 중…"); }
    frenzyEnd = ((window.performance && performance.now) ? performance.now() : Date.now()) + 10000;
    setMood("happy", "시작합니다. 저는 옆에서 구경할게요.");
    AudioFX.go();
    frenzyRaf = window.requestAnimationFrame(frenzyTick);
  }

  function frenzyTick() {
    if (!frenzyRunning) { return; }
    var now = (window.performance && performance.now) ? performance.now() : Date.now();
    var left = Math.max(0, frenzyEnd - now);
    var elapsed = Math.max(0.1, (10000 - left) / 1000);
    setText("#frenzy-time", (left / 1000).toFixed(1));
    setText("#frenzy-cps", (frenzyClicks / elapsed).toFixed(1));
    setText("#frenzy-count", frenzyClicks);
    if (frenzyBar) { frenzyBar.style.width = (left / 100) + "%"; }
    if (left <= 0) { frenzyFinish(); return; }
    frenzyRaf = window.requestAnimationFrame(frenzyTick);
  }

  function frenzyFinish() {
    frenzyRunning = false;
    if (frenzyRaf) { window.cancelAnimationFrame(frenzyRaf); frenzyRaf = null; }
    if (frenzyPad) { frenzyPad.disabled = true; frenzyPad.classList.remove("is-running"); }
    if (frenzyPadLabel) { frenzyPadLabel.innerHTML = t("끝!<br />한 판 더?"); }
    if (frenzyStart) { frenzyStart.disabled = false; frenzyStart.textContent = t("▶ 다시 도전"); }
    if (frenzyBar) { frenzyBar.style.width = "0%"; }
    setText("#frenzy-time", "0.0");

    var n = frenzyClicks;
    var rank = frenzyRank(n);
    frenzyLast = { game: "frenzy", value: n, tier: rank };
    S.coins += n >= 80 ? 2 : 1;
    if (n > S.bestClicks) { S.bestClicks = n; }
    save();

    if (frenzyResult) {
      frenzyResult.innerHTML = fmt("<b>{n}회</b> · {ico} {name} — {line}", { n: n, ico: rank.ico, name: t(rank.name), line: t(rank.line) });
    }
    if (frenzyShare) { frenzyShare.hidden = false; }
    if (n >= 60) { unlock("clicker"); }
    setMood(n >= 60 ? "happy" : "smug", n >= 60 ? "빠르네요. 인정합니다." : "손가락, 다음엔 좀 더 힘내요.");
    AudioFX[n >= 60 ? "win" : "coin"]();
    addXP(n, frenzyPad);
    render();
  }

  if (frenzyStart) {
    frenzyStart.addEventListener("click", function () { AudioFX.tap(); frenzyBegin(); });
  }
  if (frenzyPad) {
    frenzyPad.addEventListener("click", function () {
      if (!frenzyRunning) { return; }
      frenzyClicks += 1;
      setText("#frenzy-count", frenzyClicks);
      AudioFX.click(frenzyClicks);
    });
  }
  if (frenzyShare) {
    frenzyShare.addEventListener("click", function () {
      if (!frenzyLast) { toast("📤", t("결과 공유"), t("먼저 10초 한 판을 마쳐 주세요.")); return; }
      Share.open(frenzyLast);
    });
  }

  /* ---------------------------------------------------------------- 🎰 도비 뽑기 */
  var gachaPull = $("#gacha-pull");
  var gachaStage = $("#gacha-stage");
  var gachaGrade = $("#gacha-grade");
  var gachaReel = $("#gacha-reel");
  var gachaMsg = $("#gacha-msg");
  var gachaRolling = false;

  function pickGrade() {
    var r = Math.random() * 100;
    var acc = 0;
    for (var i = 0; i < GRADE_WEIGHT.length; i += 1) {
      acc += GRADE_WEIGHT[i][1];
      if (r < acc) { return GRADE_WEIGHT[i][0]; }
    }
    return "N";
  }

  function cardsOf(grade) {
    return CARDS.filter(function (c) { return c.g === grade; });
  }

  function gachaFinish(card) {
    gachaRolling = false;
    if (gachaStage) {
      gachaStage.classList.remove("is-rolling");
      gachaStage.setAttribute("data-grade", card.g);
    }
    if (gachaGrade) { gachaGrade.textContent = card.g; }
    if (gachaReel) { gachaReel.textContent = t(card.name); }
    if (gachaPull) { gachaPull.disabled = false; }

    var isNew = S.cards.indexOf(card.id) === -1;
    if (isNew) { S.cards.push(card.id); }

    if (gachaMsg) {
      gachaMsg.innerHTML = (isNew ? t("<b>새 카드!</b> ") : t("이미 가진 카드입니다. ")) + t(card.line);
    }

    S.coins = Math.max(0, S.coins);
    save();

    if (isNew && S.cards.length >= 5) { unlock("collector"); }
    if (card.g === "SR") { unlock("lucky"); }
    if (card.g === "SSR" || card.g === "UR") { unlock("lucky"); unlock("ssr"); }

    if (card.g === "SSR" || card.g === "UR") {
      setMood("shock", card.g === "UR" ? "전설이 나왔습니다. …저도 처음 봅니다." : "이게 나왔다고요? 오늘 운 좋은 날이네요.");
      AudioFX.win();
      shake(gachaStage);
    } else if (card.g === "SR") {
      setMood("happy", "SR입니다. 나쁘지 않아요. 꽤요.");
      AudioFX.coin();
    } else {
      setMood("smug", card.g === "N" ? "N입니다. 인생은 원래 그렇습니다." : "R입니다. 평균보다 조금 나은 하루네요.");
      AudioFX.tap();
    }

    addXP(GRADE_XP[card.g] || 5, gachaStage);
    render();
  }

  function gachaPullOnce() {
    if (gachaRolling) { return; }
    if (S.coins < 1) {
      if (gachaMsg) { gachaMsg.textContent = t("코인이 없습니다. 게임을 한 판 끝내면 1개씩 쌓여요. 무료입니다."); }
      setMood("sad", "코인이 떨어졌네요. 게임 한 판 하고 오세요.");
      AudioFX.lose();
      return;
    }

    S.coins -= 1;
    save();
    render();
    playCount("gacha");

    gachaRolling = true;
    if (gachaPull) { gachaPull.disabled = true; }
    if (gachaStage) { gachaStage.classList.add("is-rolling"); gachaStage.setAttribute("data-grade", "none"); }
    if (gachaMsg) { gachaMsg.textContent = t("뽑는 중… 행운을 빌어요. 저는 빌어줄 수는 있습니다."); }

    var finalGrade = pickGrade();
    var pool = cardsOf(finalGrade);
    var finalCard = pool[Math.floor(Math.random() * pool.length)];

    var tickCount = reduced ? 4 : 18;
    var i = 0;
    var timer = window.setInterval(function () {
      i += 1;
      if (i >= tickCount) {
        window.clearInterval(timer);
        gachaFinish(finalCard);
        return;
      }
      var g = pickGrade();
      var c = cardsOf(g)[0];
      if (gachaGrade) { gachaGrade.textContent = g; }
      if (gachaReel) { gachaReel.textContent = c ? t(c.name) : "???"; }
      if (gachaStage) { gachaStage.setAttribute("data-grade", g); }
      AudioFX.rolld(i);
    }, reduced ? 90 : 70);
  }

  if (gachaPull) { gachaPull.addEventListener("click", gachaPullOnce); }

  /* ---------------------------------------------------------------- 소리 · 초기화 */
  var soundBtn = $("#sound-toggle");
  if (soundBtn) {
    soundBtn.addEventListener("click", function () {
      S.sound = !S.sound;
      save();
      render();
      if (S.sound) { AudioFX.coin(); }
      toast(S.sound ? "🔊" : "🔇", "SOUND", S.sound ? t("8비트 소리를 켰습니다.") : t("소리를 껐습니다."));
    });
  }

  var resetBtn = $("#reset-progress");
  if (resetBtn) {
    resetBtn.addEventListener("click", function () {
      var ok = window.confirm(t("반응 기록·광클 기록·퍼즐 기록·코인·업적·도감을 모두 지울까요? 되돌릴 수 없습니다."));
      if (!ok) { return; }
      S = copyFresh();
      try { localStorage.removeItem(KEY); } catch (e) { /* 무시 */ }
      save();
      rxReset();
      frenzyRunning = false;
      frenzyLast = null;
      if (frenzyShare) { frenzyShare.hidden = true; }
      if (frenzyRaf) { window.cancelAnimationFrame(frenzyRaf); frenzyRaf = null; }
      if (frenzyResult) { frenzyResult.textContent = t("10초 안에 몇 번 누를 수 있나요? 손가락이 곧 성적표입니다."); }
      if (frenzyPad) { frenzyPad.className = "frenzy-pad"; frenzyPad.disabled = true; }
      if (frenzyPadLabel) { frenzyPadLabel.innerHTML = t("준비됐으면<br />START"); }
      if (frenzyStart) { frenzyStart.textContent = t("▶ 10초 시작"); frenzyStart.disabled = false; }
      if (frenzyBar) { frenzyBar.style.width = "100%"; }
      setText("#frenzy-count", "0"); setText("#frenzy-time", "10.0"); setText("#frenzy-cps", "0.0");
      if (gachaStage) { gachaStage.setAttribute("data-grade", "none"); }
      if (gachaGrade) { gachaGrade.textContent = "?"; }
      if (gachaReel) { gachaReel.textContent = t("뽑기를 눌러 주세요"); }
      if (gachaMsg) { gachaMsg.textContent = t("코인은 게임을 끝낼 때마다 저절로 쌓입니다. 현금 결제는 없습니다 — 진짜로."); }
      setMood("sad", LINES.sad[0]);
      renderBadges();
      render();
      if (Puzzle && Puzzle.reset) { Puzzle.reset(); }
      toast("🧹", "RESET", t("기록을 지웠습니다. 새 출발이에요."));
    });
  }

  /* ---------------------------------------------------------------- 🧩 도비 퀸즈 */
  var Puzzle = (function () {
    var PZ = window.DobbyPuzzle;
    var board = $("#pz-board");
    if (!PZ || !board) { return null; }

    /* 햄도쿠처럼 맑고 선명한 12색 — 어두운 반투명이 아니라 불투명 솔리드로 칠합니다 */
    var COLORS = [
      "#B39DFF", "#6EB8FF", "#B4E05C", "#FFCE4A",
      "#FF8FA3", "#4FCFAE", "#FFA855", "#7A86F0",
      "#FF7FD0", "#6E9E2E", "#3DC4DC", "#FFC49B"
    ];
    var POOL = [6, 6, 7, 7, 7, 8, 8, 8, 9, 9, 10, 11, 12];
    /* 도비 얼굴 마크 — 둥근 핑크 얼굴 + 귀 + 반짝이는 눈 + 미소 (흰 테두리로 어떤 타일에서도 또렷) */
    var FACE_SVG =
      '<symbol id="dobby-face" viewBox="0 0 32 32">' +
        '<g fill="#ff5fa2" stroke="#ffffff" stroke-width="2.6" stroke-linejoin="round">' +
          '<ellipse cx="6.6" cy="7.6" rx="3.8" ry="5.1" transform="rotate(-24 6.6 7.6)"/>' +
          '<ellipse cx="25.4" cy="7.6" rx="3.8" ry="5.1" transform="rotate(24 25.4 7.6)"/>' +
          '<circle cx="16" cy="17" r="11"/>' +
        '</g>' +
        '<ellipse cx="6.6" cy="8.0" rx="1.7" ry="2.6" transform="rotate(-24 6.6 8.0)" fill="#ff9fc8"/>' +
        '<ellipse cx="25.4" cy="8.0" rx="1.7" ry="2.6" transform="rotate(24 25.4 8.0)" fill="#ff9fc8"/>' +
        '<ellipse cx="10.1" cy="21.3" rx="2.7" ry="1.8" fill="#ff7fb0" opacity=".8"/>' +
        '<ellipse cx="21.9" cy="21.3" rx="2.7" ry="1.8" fill="#ff7fb0" opacity=".8"/>' +
        '<ellipse cx="11.9" cy="16.6" rx="2.75" ry="3.4" fill="#2b0a18"/>' +
        '<ellipse cx="20.1" cy="16.6" rx="2.75" ry="3.4" fill="#2b0a18"/>' +
        '<circle cx="12.9" cy="15.2" r="1.05" fill="#ffffff"/>' +
        '<circle cx="21.1" cy="15.2" r="1.05" fill="#ffffff"/>' +
        '<circle cx="11.2" cy="18.2" r=".85" fill="#6ea8ff"/>' +
        '<circle cx="19.4" cy="18.2" r=".85" fill="#6ea8ff"/>' +
        '<path d="M13.5 22.2c1.4 1.6 3.6 1.6 5 0" fill="none" stroke="#2b0a18" stroke-width="1.6" stroke-linecap="round"/>' +
      '</symbol>';

    var Q = {
      mode: "daily", size: 7, puz: null, marks: null, autoFlag: null, bad: null, lock: null,
      solved: false, started: 0, ended: 0, tick: 0, hints: 0, lives: 3, mistakes: 0, over: false,
      hist: [], pend: null, autoSrc: {}, hintCells: [], drag: null, stars: 0,
      tap: null, pausedAt: 0, banner: null, share: null
    };

    /* 같은 칸을 이 시간(ms) 안에 두 번 톡톡 누르면 "빠른 두 번 = 도비 배치"로 봅니다 */
    var TAP_GAP = 350;
    var MAX_LIVES = 3;

    var el = {
      board: board,
      size: $("#pz-size"), time: $("#pz-time"), left: $("#pz-left"), level: $("#pz-level"),
      msg: $("#pz-msg"), banner: $("#pz-banner"), bannerLine: $("#pz-banner-line"),
      daily: $("#pz-daily"), practice: $("#pz-practice"),
      newBtn: $("#pz-new"), hint: $("#pz-hint"), undo: $("#pz-undo"), reset: $("#pz-reset"),
      autox: $("#pz-autox"), rules: $("#pz-rules"),
      streak: $("#pz-streak"), best: $("#pz-best"), clears: $("#pz-clears"),
      lives: $("#pz-lives"),
      over: $("#pz-over"), overLine: $("#pz-over-line"), overRetry: $("#pz-over-retry"), overNew: $("#pz-over-new"),
      share: $("#pz-share"),
      modal: $("#pz-modal"), modalX: $("#pz-modal-x"), modalOk: $("#pz-modal-ok")
    };

    /* ----- 저장소 ----- */
    function store() {
      if (!S.puzzle) { S.puzzle = { autoX: true, best: {}, dailyDate: "", dailyStreak: 0, bestStreak: 0, clears: 0, seenRules: false }; }
      if (!S.puzzle.best) { S.puzzle.best = {}; }
      return S.puzzle;
    }

    function pad2(n) { return ("0" + n).slice(-2); }

    function todayKey(offsetDays) {
      var off = offsetDays || 0;
      try {
        var f = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" });
        return f.format(new Date(Date.now() + off * 86400000));
      } catch (e) {
        var d = new Date(Date.now() + off * 86400000 + 9 * 3600000);
        return d.getUTCFullYear() + "-" + pad2(d.getUTCMonth() + 1) + "-" + pad2(d.getUTCDate());
      }
    }

    function hexA(hex, a) {
      var h = hex.replace("#", "");
      var r = parseInt(h.substring(0, 2), 16), g = parseInt(h.substring(2, 4), 16), b = parseInt(h.substring(4, 6), 16);
      return "rgba(" + r + "," + g + "," + b + "," + a + ")";
    }

    function msg(html) { if (el.msg) { el.msg.innerHTML = html; } }

    /* 클리어 배너 — 언어를 바꿔도 같은 숫자로 다시 그립니다 */
    function paintBanner() {
      if (!el.bannerLine || !Q.banner) { return; }
      el.bannerLine.textContent = Q.size + "×" + Q.size + " · " + Q.banner.t + (Q.banner.best ? " · NEW BEST" : "") + fmt(" · 코인 +{n}", { n: Q.banner.coins });
    }

    /* 힌트 이유: 한국어는 엔진 문장 그대로, 영어는 기법(tech) 단위로 옮깁니다 */
    function hintReason(res) {
      if (!isEN()) { return res.reason; }
      var byTech = t(res.tech);
      if (byTech !== res.tech) { return res.k ? fmt(res.tech, { k: res.k }) : byTech; }
      return t(res.reason);
    }

    function introMsg() {
      if (Q.mode === "daily") {
        msg(fmt("<b>오늘의 퍼즐</b> {n}×{n} · 색 구역·행·열마다 도비 1마리. <b>한 번 = X</b>, <b>톡톡 두 번 = 도비</b>(오답이면 목숨 1개!). 처음이라면 <b>❓ 게임 방법</b>부터.", { n: Q.size }));
      } else {
        msg(fmt("<b>새 판!</b> {n}×{n} · 난이도 {stars} · 목숨 3개, 한 번 누르면 X · 톡톡 두 번이면 도비.", { n: Q.size, stars: starText(Q.puz ? Q.puz.level : 0) }));
      }
    }

    function starText(level) {
      if (level === 1) { return "★☆☆"; }
      if (level === 2) { return "★★☆"; }
      if (level === 3) { return "★★★"; }
      return "☆☆☆";
    }

    /* ----- 도비 얼굴 마크 ----- */
    function buildSprite() {
      if (document.getElementById("dobby-face")) { return; }
      var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("width", "0");
      svg.setAttribute("height", "0");
      svg.style.position = "absolute";
      svg.style.width = "0";
      svg.style.height = "0";
      svg.style.overflow = "hidden";
      svg.innerHTML = FACE_SVG;
      document.body.appendChild(svg);
    }

    /* ----- 구역 색 배정 -----
       이웃한 구역끼리 색이 가장 멀어지도록(밝기·색축 거리) 배정합니다.
       구역이 12개여도 인접 구역이 비슷한 색으로 붙는 일이 없어 한눈에 구분됩니다. */
    function assignColors(n, regions) {
      var adj = [], i, j, r, c, g, h, pal, dr, dc, rr, cc;
      for (i = 0; i < n; i += 1) { adj.push({}); }
      for (r = 0; r < n; r += 1) {
        for (c = 0; c < n; c += 1) {
          i = r * n + c; g = regions[i];
          /* 대각선 이웃까지 봅니다 — 비슷한 색이 대각으로 마주쳐도 헷갈리지 않게 */
          for (dr = -1; dr <= 1; dr += 1) {
            for (dc = -1; dc <= 1; dc += 1) {
              if (!dr && !dc) { continue; }
              rr = r + dr; cc = c + dc;
              if (rr < 0 || rr >= n || cc < 0 || cc >= n) { continue; }
              h = regions[rr * n + cc];
              if (h !== g) { adj[g][h] = 1; adj[h][g] = 1; }
            }
          }
        }
      }
      pal = COLORS.map(function (hex) {
        var s = hex.replace("#", "");
        var R = parseInt(s.substring(0, 2), 16), G = parseInt(s.substring(2, 4), 16), B = parseInt(s.substring(4, 6), 16);
        return [R * 0.30 + G * 0.59 + B * 0.11, B - G, R - G];
      });
      function far(a, b) {
        var d0 = pal[a][0] - pal[b][0], d1 = (pal[a][1] - pal[b][1]) * 0.85, d2 = (pal[a][2] - pal[b][2]) * 0.85;
        return d0 * d0 + d1 * d1 + d2 * d2;
      }
      var order = [], taken = {}, pick = new Array(n);
      for (g = 0; g < n; g += 1) { order.push(g); }
      order.sort(function (a, b) { return Object.keys(adj[b]).length - Object.keys(adj[a]).length; });
      for (i = 0; i < order.length; i += 1) {
        g = order[i];
        var best = -1, bestScore = -1;
        for (j = 0; j < COLORS.length; j += 1) {
          if (taken[j]) { continue; }
          var mind = Infinity;
          for (h in adj[g]) { if (pick[+h] === undefined) { continue; } mind = Math.min(mind, far(j, pick[+h])); }
          var score = mind === Infinity ? 1e9 : mind;
          if (score > bestScore) { bestScore = score; best = j; }
        }
        if (best < 0) { best = 0; }
        pick[g] = best; taken[best] = 1;
      }
      return pick.map(function (k) { return COLORS[k]; });
    }

    /* ----- 보드 그리기 ----- */
    function cellLabel(i) {
      var n = Q.size, r = (i / n) | 0, c = i - r * n, m = Q.marks ? Q.marks[i] : 0;
      var locked = !!(Q.lock && Q.lock[i]);
      var state = m === 2 ? (locked ? t("확정된 도비") : t("도비")) : m === 1 ? (locked ? t("오답으로 잠긴 X") : "X") : t("빈칸");
      return fmt("{r}행 {c}열 · 구역 {g} · {s}", { r: r + 1, c: c + 1, g: Q.puz.regions[i] + 1, s: state });
    }

    function buildBoard() {
      var n = Q.size, N = n * n, i, r, c, g, col, cell, frag, regCol;
      regCol = assignColors(n, Q.puz.regions);
      board.style.setProperty("--n", n);
      board.setAttribute("data-n", n);
      board.innerHTML = "";
      pressIdx = -1;   /* 새 판: 칸을 모두 새로 그리므로 눌림 표시 추적도 초기화 */
      board.classList.remove("is-solved");
      frag = document.createDocumentFragment();
      for (i = 0; i < N; i += 1) {
        r = (i / n) | 0; c = i - r * n; g = Q.puz.regions[i];
        col = regCol[g] || COLORS[0];
        cell = document.createElement("button");
        cell.type = "button";
        cell.className = "pz-cell";
        cell.setAttribute("data-i", i);
        cell.setAttribute("role", "gridcell");
        cell.style.setProperty("--rg", col);
        if (c === n - 1 || Q.puz.regions[i + 1] !== g) { cell.classList.add("edge-r"); }
        if (r === n - 1 || Q.puz.regions[i + n] !== g) { cell.classList.add("edge-b"); }
        cell.innerHTML = '<span class="pz-edge"></span>' +
          '<span class="pz-mark"><svg viewBox="0 0 32 32" aria-hidden="true"><use href="#dobby-face"></use></svg></span>';
        cell.setAttribute("aria-label", cellLabel(i));
        frag.appendChild(cell);
      }
      board.appendChild(frag);
      syncAll();
    }

    function syncCell(i) {
      var cell = board.children[i];
      if (!cell) { return; }
      var m = Q.marks[i];
      if (m) { cell.setAttribute("data-m", m); } else { cell.removeAttribute("data-m"); }
      cell.classList.toggle("auto", !!(m === 1 && Q.autoFlag[i]));
      cell.classList.toggle("is-lockx", !!(Q.lock && Q.lock[i]));
      cell.classList.toggle("is-bad", !!(Q.bad && Q.bad[i]));
      cell.classList.toggle("is-hint", Q.hintCells.indexOf(i) !== -1);
      cell.setAttribute("aria-label", cellLabel(i));
    }

    function syncAll() {
      var N = Q.size * Q.size, i;
      for (i = 0; i < N; i += 1) { syncCell(i); }
    }

    /* ----- 표시/기록 ----- */
    function computeBad() {
      var n = Q.size, N = n * n, i, r, c, g, k, dr, dc, rr, cc;
      var bad = new Uint8Array(N), rowF = {}, colF = {}, regF = {};
      for (i = 0; i < N; i += 1) {
        if (Q.marks[i] !== 2) { continue; }
        r = (i / n) | 0; c = i - r * n; g = Q.puz.regions[i];
        if (rowF[r] !== undefined) { bad[i] = 1; bad[rowF[r]] = 1; } else { rowF[r] = i; }
        if (colF[c] !== undefined) { bad[i] = 1; bad[colF[c]] = 1; } else { colF[c] = i; }
        if (regF[g] !== undefined) { bad[i] = 1; bad[regF[g]] = 1; } else { regF[g] = i; }
        for (dr = -1; dr <= 1; dr += 1) {
          for (dc = -1; dc <= 1; dc += 1) {
            if (!dr && !dc) { continue; }
            rr = r + dr; cc = c + dc;
            if (rr < 0 || rr >= n || cc < 0 || cc >= n) { continue; }
            k = rr * n + cc;
            if (Q.marks[k] === 2) { bad[i] = 1; bad[k] = 1; }
          }
        }
      }
      Q.bad = bad;
    }

    function hasBad() {
      if (!Q.bad) { return false; }
      for (var i = 0; i < Q.bad.length; i += 1) { if (Q.bad[i]) { return true; } }
      return false;
    }

    function setTextPz(elm, v) { if (elm) { elm.textContent = v; } }

    /* ----- 목숨 3개 표시 ----- */
    function paintLives(hit) {
      if (!el.lives) { return; }
      var i, html = "";
      for (i = 0; i < MAX_LIVES; i += 1) {
        html += '<i class="pz-life' + (i < Q.lives ? "" : " is-off") + '">' + (i < Q.lives ? "❤️" : "🤍") + "</i>";
      }
      el.lives.innerHTML = html;
      el.lives.setAttribute("aria-label", fmt("목숨 {n}/{max}", { n: Q.lives, max: MAX_LIVES }));
      if (hit && el.lives.children[Q.lives]) {
        var lost = el.lives.children[Q.lives];
        lost.classList.add("is-hit");
        window.setTimeout(function () { lost.classList.remove("is-hit"); }, 520);
      }
    }

    function hud() {
      var st = store(), best = st.best[String(Q.size)];
      setTextPz(el.size, Q.size + "×" + Q.size);
      setTextPz(el.left, (Q.stars || 0) + "/" + Q.size);
      setTextPz(el.level, Q.puz ? starText(Q.puz.level) : "☆☆☆");
      setTextPz(el.streak, (st.dailyStreak || 0) + t("일"));
      setTextPz(el.best, typeof best === "number" ? secText(best) : "--");
      setTextPz(el.clears, (st.clears || 0) + t("판"));
      paintLives();
      if (el.time && !Q.started) { el.time.textContent = "00:00"; }
      if (el.undo) { el.undo.disabled = Q.over || !Q.hist.length; }
      if (el.hint) { el.hint.disabled = Q.solved || Q.over; }
      if (el.daily) {
        var done = st.dailyDate === todayKey();
        el.daily.textContent = t("📅 오늘의 퍼즐") + (done ? " ✅" : "");
        el.daily.classList.toggle("is-on", Q.mode === "daily");
        el.daily.setAttribute("aria-pressed", Q.mode === "daily" ? "true" : "false");
      }
      if (el.practice) {
        el.practice.classList.toggle("is-on", Q.mode === "practice");
        el.practice.setAttribute("aria-pressed", Q.mode === "practice" ? "true" : "false");
      }
      /* 데일리는 같은 날 같은 판을 처음부터 다시 풀고, 무한 랜덤은 새 판을 냅니다 —
         그래서 데일리에서는 버튼 이름이 '새 게임'이 아니라 '다시 풀기'입니다. */
      if (el.newBtn) { el.newBtn.textContent = Q.mode === "daily" ? t("🔄 다시 풀기") : t("🎲 새 게임"); }
      if (el.autox) { el.autox.checked = !!st.autoX; }
    }

    function refresh() {
      var N = Q.size * Q.size, i, stars = 0;
      computeBad();
      for (i = 0; i < N; i += 1) { if (Q.marks[i] === 2) { stars += 1; } }
      Q.stars = stars;
      syncAll();
      setTextPz(el.left, stars + "/" + Q.size);
      if (el.undo) { el.undo.disabled = Q.over || !Q.hist.length; }
      if (Q.over) { return; }
      if (!Q.solved && stars === Q.size && !hasBad()) { win(); return; }
      if (!Q.solved && hasBad()) { setMood("shock", "어? 같은 줄에 도비가 둘이에요."); }
    }

    /* ----- 되돌리기 스택 ----- */
    function remember(i) {
      if (Q.lock && Q.lock[i]) { return; }
      if (!Q.pend) { Q.pend = []; }
      for (var k = 0; k < Q.pend.length; k += 1) { if (Q.pend[k].i === i) { return; } }
      Q.pend.push({ i: i, m: Q.marks[i], a: Q.autoFlag[i] });
    }

    function setMark(i, v, auto) {
      if (Q.solved) { return; }
      if (Q.marks[i] === v && !!Q.autoFlag[i] === !!auto) { return; }
      remember(i);
      Q.marks[i] = v;
      Q.autoFlag[i] = auto ? 1 : 0;
    }

    function commit() {
      if (Q.pend && Q.pend.length) {
        Q.hist.push(Q.pend);
        if (Q.hist.length > 400) { Q.hist.shift(); }
      }
      Q.pend = null;
      refresh();
    }

    function touch() {
      if (!Q.started) {
        Q.started = Date.now();
        playCount("puzzle");
        startTick();
      }
    }

    /* 다른 화면에 다녀오는 동안은 기록 시간이 흐르지 않게 (진행 중인 판은 그대로) */
    function pauseClock() {
      if (Q.started && !Q.ended && !Q.pausedAt) { Q.pausedAt = Date.now(); }
    }

    function resumeClock() {
      if (!Q.pausedAt) { return; }
      var away = Date.now() - Q.pausedAt;
      Q.pausedAt = 0;
      if (!Q.started || Q.ended) { return; }
      Q.started += away;
      setTextPz(el.time, secText(Date.now() - Q.started));
    }

    function startTick() {
      stopTick();
      Q.tick = window.setInterval(function () {
        if (!Q.started || Q.ended) { return; }
        setTextPz(el.time, secText(Date.now() - Q.started));
      }, 250);
    }

    function stopTick() {
      if (Q.tick) { window.clearInterval(Q.tick); Q.tick = 0; }
    }

    /* ----- 자동 X ----- */
    function autoCross(i) {
      if (!store().autoX) { return; }
      var n = Q.size, r = (i / n) | 0, c = i - r * n, g = Q.puz.regions[i], k, dr, dc, rr, cc;
      var touched = [];
      function cross(j) {
        if (j === i) { return; }
        if (Q.marks[j] === 0) { setMark(j, 1, true); touched.push(j); }
      }
      for (k = 0; k < n; k += 1) { cross(r * n + k); cross(k * n + c); }
      for (k = 0; k < n * n; k += 1) { if (Q.puz.regions[k] === g) { cross(k); } }
      for (dr = -1; dr <= 1; dr += 1) {
        for (dc = -1; dc <= 1; dc += 1) {
          if (!dr && !dc) { continue; }
          rr = r + dr; cc = c + dc;
          if (rr >= 0 && rr < n && cc >= 0 && cc < n) { cross(rr * n + cc); }
        }
      }
      Q.autoSrc[i] = touched;
    }

    function clearAutoFrom(i, touched) {
      var list = Q.autoSrc[i];
      if (!list) { return; }
      for (var k = 0; k < list.length; k += 1) {
        var j = list[k];
        if (Q.marks[j] === 1 && Q.autoFlag[j]) {
          setMark(j, 0, false);
          if (touched) { touched.push(j); }   /* 같이 지워진 자동 X도 바로 화면에 반영 */
        }
      }
      delete Q.autoSrc[i];
    }

    /* ----- 조작
       · 한 번 누르기 = X 토글만 (빈칸 → X, X → 빈칸). 도비로 넘어가지 않습니다.
       · 톡톡 두 번 = 도비 놓기 판정 (정답 → 확정, 오답 → 목숨 -1 + 잠긴 X)
       · 드래그 = 첫 칸 상태에 따라 일괄 X / 일괄 해제 */
    function singleTap(i) {
      if (Q.solved || Q.over) { return; }
      if (Q.lock[i]) {
        msg(t("여기는 <b>오답으로 잠긴 X</b>예요. 지울 수 없습니다."));
        AudioFX.foul();
        return;
      }
      if (Q.marks[i] === 2) {
        msg(t("도비가 확정된 칸이에요. 지우려면 <b>되돌리기</b>를 눌러 주세요."));
        AudioFX.foul();
        return;
      }
      touch();
      Q.hintCells = [];
      if (Q.marks[i] === 0) {
        setMark(i, 1, false);
        AudioFX.mark();
      } else {
        setMark(i, 0, false);
        clearAutoFrom(i);
        AudioFX.erase();
      }
      commit();
    }

    /* 드래그가 지나간 칸 한 칸 — mode "x"면 X를 채우고, "erase"면 X를 지웁니다.
       이미 같은 상태인 칸·확정 도비·잠긴 X는 그대로 둡니다.
       바뀐 칸 번호는 touched에 모아 두었다가 그 칸만 곧바로 화면에 반영합니다. */
    function paintCell(i, mode, touched) {
      if (Q.solved || Q.over) { return false; }
      if (Q.lock[i] || Q.marks[i] === 2) { return false; }
      touch();
      if (mode === "erase") {
        if (Q.marks[i] !== 1) { return false; }
        setMark(i, 0, false);
        clearAutoFrom(i, touched);
      } else {
        if (Q.marks[i] === 1) { return false; }
        setMark(i, 1, false);
      }
      if (touched) { touched.push(i); }
      return true;
    }

    /* 드래그 중 실시간 반영 — 손을 떼기 전에 지나간 칸이 그 자리에서 바로 바뀝니다.
       보드 전체를 갈아엎지 않고 바뀐 칸의 상태/마크/aria-label만 다시 그리므로
       .is-pressing(눌림 표시)과 포인터 추적이 그대로 살아 있습니다. */
    function livePaint(i, mode) {
      var touched = [], k, changed;
      var hints = Q.hintCells.length ? Q.hintCells.slice(0) : [];
      if (hints.length) { Q.hintCells = []; }
      changed = paintCell(i, mode, touched);
      if (!changed && !hints.length) { return; }
      for (k = 0; k < hints.length; k += 1) { touched.push(hints[k]); }
      for (k = 0; k < touched.length; k += 1) { syncCell(touched[k]); }
      if (changed) { syncStars(); }
    }

    /* 지나간 칸의 도비 수 표시·되돌리기 버튼만 다시 맞춥니다(판정·클리어 검사는 손을 뗄 때) */
    function syncStars() {
      var N = Q.size * Q.size, i, stars = 0;
      for (i = 0; i < N; i += 1) { if (Q.marks[i] === 2) { stars += 1; } }
      Q.stars = stars;
      setTextPz(el.left, stars + "/" + Q.size);
      if (el.undo) { el.undo.disabled = Q.over || !Q.hist.length; }
    }

    /* 드래그를 마무리 — 실시간으로 바뀐 상태는 그대로 두고,
       변경 전 스냅샷과 비교해 이번 드래그 전체를 되돌리기 1회로 묶습니다.
       실제로 바뀐 칸이 없으면 스냅샷은 버려 되돌리기에 아무것도 쌓지 않습니다. */
    function finalizeDrag(d) {
      var N = Q.size * Q.size, i, frame = null;
      if (!d || !d.snap) { return; }
      for (i = 0; i < N; i += 1) {
        if (Q.marks[i] !== d.snap.marks[i] || Q.autoFlag[i] !== d.snap.autoFlag[i]) {
          if (!frame) { frame = []; }
          frame.push({ i: i, m: d.snap.marks[i], a: d.snap.autoFlag[i] });
        }
      }
      Q.pend = null;
      if (frame) {
        Q.hist.push(frame);
        if (Q.hist.length > 400) { Q.hist.shift(); }
      }
      refresh();
    }

    /* ----- 빠른 두 번(더블탭·더블클릭) = 도비 놓기
       첫 탭의 결과를 스냅샷에 담아 두었다가, 350ms 안에 같은 칸을 또 누르면 첫 탭을 되돌리고
       그 칸에 도비를 놓는 판정만 합니다(빈칸에서든 X에서든 결과는 같습니다).
         · 정답 칸 → 도비 확정 (이후 클릭·드래그로 지워지지 않음)
         · 오답 칸 → 목숨 1개 차감 + 그 칸을 지울 수 없는 빨간 X로 잠금
       이미 확정된 도비·잠긴 X를 더블탭하면 아무 일도 일어나지 않습니다. */
    function snapTap() {
      var src = {}, k;
      for (k in Q.autoSrc) {
        if (Object.prototype.hasOwnProperty.call(Q.autoSrc, k)) { src[k] = Q.autoSrc[k].slice(0); }
      }
      return {
        marks: Q.marks.slice(0), autoFlag: Q.autoFlag.slice(0), autoSrc: src,
        histLen: Q.hist.length, hints: Q.hints, hintCells: Q.hintCells.slice(0)
      };
    }

    function revertTap(g) {
      Q.marks = g.snap.marks;
      Q.autoFlag = g.snap.autoFlag;
      Q.autoSrc = g.snap.autoSrc;
      Q.hist.length = g.snap.histLen;
      Q.pend = null;
      Q.hints = g.snap.hints;
      Q.hintCells = g.snap.hintCells;
    }

    function tryPlace(i) {
      if (Q.solved || Q.over) { return; }
      if (Q.lock[i]) {
        msg(t("여기는 이미 <b>오답으로 잠긴 X</b>예요. 아무 일도 일어나지 않습니다."));
        AudioFX.foul();
        return;
      }
      if (Q.marks[i] === 2) {
        msg(t("여기엔 이미 도비가 살고 있어요."));
        AudioFX.foul();
        return;
      }
      touch();
      Q.hintCells = [];
      var n = Q.size, r = (i / n) | 0, c = i - r * n;
      if (Q.puz.solution[r] === c) {
        setMark(i, 2, false);
        autoCross(i);
        AudioFX.place();
        commit();
        return;
      }
      /* 오답: 목숨 1개 차감 + 그 칸은 지울 수 없는 X로 고정 (되돌리기로도 안 풀립니다) */
      Q.lives = Math.max(0, Q.lives - 1);
      Q.mistakes += 1;
      Q.marks[i] = 1;
      Q.autoFlag[i] = 0;
      Q.lock[i] = 1;
      Q.pend = null;
      commit();
      paintLives(true);
      AudioFX.foul();
      shake(board);
      if (Q.lives <= 0) { gameOver(); return; }
      msg(fmt("앗, 여기는 도비가 없는 자리예요. <b>목숨 -1</b> (남은 목숨 {n}/{max}) — 이 칸은 빨간 X로 잠겼습니다.", { n: Q.lives, max: MAX_LIVES }));
      setMood("shock", "거기엔 도비가 없어요. 하나 잃었습니다.");
    }

    function gameOver() {
      Q.over = true;
      Q.tap = null;
      Q.ended = Date.now();
      stopTick();
      board.classList.add("is-over");
      if (el.over) { el.over.hidden = false; }
      if (el.overLine) { el.overLine.textContent = fmt("{n}×{n} 판에서 목숨 {max}개를 모두 잃었습니다. 같은 판에 다시 도전하거나 새 판을 골라요.", { n: Q.size, max: MAX_LIVES }); }
      if (el.hint) { el.hint.disabled = true; }
      if (el.undo) { el.undo.disabled = true; }
      msg(fmt("<b>게임 오버!</b> 목숨 {max}개를 모두 잃었어요. <b>다시 도전</b>은 같은 판, <b>새 게임</b>은 다른 판입니다.", { max: MAX_LIVES }));
      AudioFX.lose();
      setMood("sad", "목숨을 다 썼어요. 다시 해볼까요?");
    }

    function tapAt(i) {
      if (Q.solved || Q.over) { return; }
      var now = Date.now(), g = Q.tap;
      if (g && g.i === i && now - g.t <= TAP_GAP) {
        Q.tap = null;
        revertTap(g);
        tryPlace(i);
        return;
      }
      Q.tap = { i: i, t: now, snap: snapTap() };
      singleTap(i);
    }

    function undo() {
      if (Q.over || !Q.hist.length) { return; }
      var frame = Q.hist.pop(), k, f;
      Q.tap = null;
      Q.solved = false;
      board.classList.remove("is-solved");
      Q.banner = null;
      Q.share = null;
      if (el.share) { el.share.hidden = true; }
      if (el.banner) { el.banner.hidden = true; }
      for (k = frame.length - 1; k >= 0; k -= 1) {
        f = frame[k];
        if (Q.lock[f.i]) { continue; }   /* 오답으로 잠긴 X는 되돌리지 않습니다 */
        Q.marks[f.i] = f.m;
        Q.autoFlag[f.i] = f.a;
      }
      Q.hintCells = [];
      Q.ended = 0;
      if (!Q.tick && Q.started) { startTick(); }
      refresh();
      AudioFX.erase();
    }

    /* 초기화 = 같은 판을 처음 상태로 (목숨 3개·잠긴 X까지 리셋). 판 자체는 그대로 둡니다. */
    function clearAll() {
      var N = Q.size * Q.size, i, any = false;
      for (i = 0; i < N; i += 1) { if (Q.marks[i] || Q.lock[i]) { any = true; } }
      if (!any && Q.lives === MAX_LIVES && !Q.over) { return; }
      Q.hist = [];
      Q.pend = null;
      Q.tap = null;
      for (i = 0; i < N; i += 1) { Q.marks[i] = 0; Q.autoFlag[i] = 0; Q.lock[i] = 0; }
      Q.autoSrc = {};
      Q.lives = MAX_LIVES;
      Q.mistakes = 0;
      Q.over = false;
      Q.hintCells = [];
      Q.solved = false;
      board.classList.remove("is-solved", "is-over");
      Q.banner = null;
      Q.share = null;
      if (el.share) { el.share.hidden = true; }
      if (el.banner) { el.banner.hidden = true; }
      if (el.over) { el.over.hidden = true; }
      if (el.hint) { el.hint.disabled = false; }
      Q.ended = 0;
      if (!Q.tick && Q.started) { startTick(); }
      refresh();
      paintLives();
      hud();
      msg(t("같은 판을 처음 상태로 되돌렸어요. 목숨도 <b>3개</b> 가득 채웠습니다."));
      AudioFX.erase();
    }

    function hint() {
      if (!Q.puz || Q.solved || Q.over) { return; }
      var n = Q.size, N = n * n, i, stars = [], xs = [], wrongStar = false;
      for (i = 0; i < N; i += 1) {
        if (Q.marks[i] === 2) {
          stars.push(i);
          if (Q.puz.solution[(i / n) | 0] !== i % n) { wrongStar = true; }
        } else if (Q.marks[i] === 1) { xs.push(i); }
      }
      if (wrongStar) {
        msg(t("지금 놓은 도비 중에 <b>답이 아닌 자리</b>가 있어요. 그 도비를 지우고 다시 해보세요. (힌트는 지금 표시를 사실로 보고 계산해요)"));
        AudioFX.clash();
        shake(board);
        return;
      }
      var res = PZ.hint(Q.puz, stars, xs);
      if (res.type === "dead") {
        msg(t("지금 표시대로면 답이 없는 상태예요. <b>X 표시</b>를 지우거나 <b>되돌리기</b>를 눌러 보세요."));
        AudioFX.clash();
        shake(board);
        return;
      }
      if (res.type === "none") {
        msg(t("지금 상태에서 짚어줄 논리 수를 못 찾았어요. 표시를 조금 지우고 다시 불러 주세요."));
        return;
      }
      Q.hints += 1;
      Q.hintCells = res.cells.slice();
      syncAll();
      msg(fmt("<b>💡 힌트:</b> {reason}", { reason: hintReason(res) }) + (res.type === "star" ? t(" <span class='ok'>→ <b>반짝이는 칸</b>을 톡톡 두 번 누르면 도비가 와요.</span>") : t(" <span class='ok'>→ <b>반짝이는 칸</b>을 한 번 눌러 X로 지워요.</span>")));
      AudioFX.hint();
    }

    /* ----- 클리어 ----- */
    function win() {
      Q.solved = true;
      Q.tap = null;
      Q.ended = Date.now();
      Q.hintCells = [];
      stopTick();
      var elapsed = Q.started ? Q.ended - Q.started : 0;
      setTextPz(el.time, secText(elapsed));
      var st = store(), key = String(Q.size);
      var isBest = typeof st.best[key] !== "number" || elapsed < st.best[key];
      if (isBest) { st.best[key] = elapsed; }
      st.clears = (st.clears || 0) + 1;
      var today = todayKey();
      if (Q.mode === "daily" && st.dailyDate !== today) {
        st.dailyStreak = (st.dailyDate === todayKey(-1)) ? (st.dailyStreak || 0) + 1 : 1;
        st.dailyDate = today;
        if (st.dailyStreak > (st.bestStreak || 0)) { st.bestStreak = st.dailyStreak; }
      }
      var coins = Q.size <= 6 ? 2 : Q.size === 7 ? 3 : Q.size === 8 ? 4 : 5;
      if (Q.mode === "daily") { coins += 1; }
      S.coins += coins;
      save();
      refresh();
      syncAll();
      board.classList.add("is-solved");
      var flawless = (Q.hints === 0 && Q.lives === MAX_LIVES);
      var livesLeft = Q.lives;
      /* 결과 공유 카드·OG 링크에 넣을 기록 */
      Q.share = {
        game: "dobbydoku",
        value: Math.max(1, Math.round(elapsed / 1000)),
        size: Q.size,
        tier: flawless
          ? { ico: "🎯", name: "무결점 클리어", line: "힌트 없이 목숨도 그대로 — 추측 없이 논리만으로 풀었습니다." }
          : { ico: "🧩", name: "도비도쿠 클리어", line: "추측 없이 논리만으로 풀었습니다." }
      };
      if (el.share) { el.share.hidden = false; }
      if (el.banner) {
        Q.banner = { t: secText(elapsed), best: !!isBest, coins: coins };
        paintBanner();
        el.banner.hidden = false;
      }
      msg(fmt("<b>클리어!</b> {t} · 코인 +{coins}{best}{flawless} — <b>새 게임</b>으로 한 판 더?", {
        t: secText(elapsed), coins: coins,
        best: isBest ? t(" · <span class='ok'>내 최고 기록!</span>") : "",
        flawless: flawless ? fmt(" · <span class='ok'>무결점! 목숨 {n}개 그대로</span>", { n: livesLeft }) : ""
      }));
      toast("🧩", "CLEAR", Q.size + "×" + Q.size + " · " + secText(elapsed) + (isBest ? t(" · 최고 기록") : ""));
      AudioFX.win();
      addXP(Q.size * Q.size, board);
      unlock("queens");
      if (Q.hints === 0 && Q.lives === MAX_LIVES) { unlock("perfect"); }
      if (Q.size >= 8) { unlock("hard8"); }
      if ((st.dailyStreak || 0) >= 7) { unlock("daily7"); }
      setMood("happy", "클리어! 논리로만 풀었네요. 그게 제일 멋있습니다.");
      render();
    }

    /* ----- 불러오기 ----- */
    function load(mode) {
      Q.mode = mode;
      var puz, size;
      if (mode === "daily") {
        size = 7;
        puz = PZ.generate(7, "dobbynote-queens-daily-" + todayKey());
      } else {
        size = POOL[Math.floor(Math.random() * POOL.length)];
        puz = PZ.generate(size, "dobbynote-queens-practice-" + Date.now() + "-" + Math.floor(Math.random() * 1e9));
      }
      if (!puz) {
        msg(t("퍼즐을 만드는 데 실패했어요. <b>새 게임</b>을 다시 눌러 주세요."));
        return;
      }
      Q.puz = puz;
      Q.size = puz.size;
      var N = puz.size * puz.size;
      Q.marks = new Uint8Array(N);
      Q.autoFlag = new Uint8Array(N);
      Q.bad = new Uint8Array(N);
      Q.lock = new Uint8Array(N);
      Q.lives = MAX_LIVES;
      Q.mistakes = 0;
      Q.over = false;
      Q.hintCells = [];
      Q.hist = [];
      Q.pend = null;
      Q.tap = null;
      Q.autoSrc = {};
      Q.solved = false;
      Q.started = 0;
      Q.ended = 0;
      Q.pausedAt = 0;
      Q.hints = 0;
      Q.stars = 0;
      Q.drag = null;   /* 판을 새로 깔면 진행 중이던 드래그 추적도 끊습니다 */
      Q.share = null;
      stopTick();
      setTextPz(el.time, "00:00");
      Q.banner = null;
      if (el.share) { el.share.hidden = true; }
      if (el.banner) { el.banner.hidden = true; }
      if (el.over) { el.over.hidden = true; }
      if (el.hint) { el.hint.disabled = false; }
      board.classList.remove("is-over");
      buildBoard();
      refresh();
      paintLives();
      hud();
      if (mode === "daily") {
        introMsg();
      } else {
        introMsg();
      }    }

    /* ----- 모달 ----- */
    var lastFocus = null;
    function openRules() {
      if (!el.modal) { return; }
      lastFocus = document.activeElement;
      el.modal.hidden = false;
      document.body.classList.add("pz-lock");
      /* 하단 '알겠어요' 버튼에 포커스를 주면 브라우저가 스크롤되는 모달 카드를
         아래로 내려 제목이 잘립니다. 스크롤 없이 포커스만 주고, 열 때는 맨 위부터 보여 줍니다. */
      var card = el.modal.querySelector(".pz-modal-card");
      if (card) { card.scrollTop = 0; }
      if (el.modal.scrollTop) { el.modal.scrollTop = 0; }
      if (el.modalOk) {
        try { el.modalOk.focus({ preventScroll: true }); }
        catch (e) { try { el.modalOk.focus(); } catch (e2) { /* 무시 */ } }
      }
      if (card) { card.scrollTop = 0; }
      if (!store().seenRules) { store().seenRules = true; save(); }
    }
    function closeRules() {
      if (!el.modal || el.modal.hidden) { return; }
      el.modal.hidden = true;
      document.body.classList.remove("pz-lock");
      if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) { /* 무시 */ } }
    }

    /* ----- 이벤트 ----- */
    board.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    /* 더블클릭(dblclick)은 여기서만 기본 동작을 막고, 칸 상태는 pointerdown/pointerup에서만 바꿉니다.
       (dblclick까지 따로 토글하면 "도비가 놓였다가 바로 지워지는" 중복 처리가 생깁니다) */
    board.addEventListener("dblclick", function (e) { e.preventDefault(); });

    /* ----- 드래그 중 "지금 손가락(마우스)이 닿아 있는 칸" 눌림 표시
       · 누르는 순간 시작 칸에 .is-pressing, 움직이면 그 표시가 포인터 아래 칸으로 실시간 이동합니다.
       · 포인터가 보드 밖(여백·다른 요소)으로 나가면 표시를 지웁니다.
       · pointerup·pointercancel·캡처 해제·보드 새로 그리기에서 남은 표시를 모두 지웁니다. */
    var pressIdx = -1;
    function setPress(i) {
      if (pressIdx === i) { return; }
      var prev = pressIdx >= 0 ? board.children[pressIdx] : null;
      if (prev && prev.classList) { prev.classList.remove("is-pressing"); }
      pressIdx = i;
      var cur = i >= 0 ? board.children[i] : null;
      if (cur && cur.classList) { cur.classList.add("is-pressing"); }
    }
    function clearPress() { setPress(-1); }

    /* setPointerCapture 중에도 elementFromPoint는 포인터 아래 실제 요소를 돌려주므로
       캡처 때문에 이벤트 대상이 보드로 바뀌어도 정확한 칸을 잡을 수 있습니다. */
    function cellAtPoint(x, y) {
      if (!document.elementFromPoint) { return -1; }
      var node = document.elementFromPoint(x, y);
      var cell = node && node.closest ? node.closest(".pz-cell") : null;
      if (!cell || cell.parentNode !== board) { return -1; }
      var i = +cell.getAttribute("data-i");
      return isNaN(i) ? -1 : i;
    }

    board.addEventListener("pointerdown", function (e) {
      var cell = e.target && e.target.closest ? e.target.closest(".pz-cell") : null;
      if (!cell || Q.solved || Q.over) { return; }
      var st = +cell.getAttribute("data-i");
      /* 첫 칸이 X면 "일괄 해제", 그 외(빈칸)면 "일괄 X" — 드래그 방향은 시작 상태로만 정합니다 */
      Q.drag = {
        x: e.clientX, y: e.clientY, start: st, moved: false, snap: null,
        mode: (Q.marks[st] === 1) ? "erase" : "x"
      };
      setPress(st);
      try { board.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
    });

    board.addEventListener("pointermove", function (e) {
      if (!Q.drag) { return; }
      /* 눌림 표시는 움직임 임계값과 상관없이 포인터를 따라갑니다(작은 흔들림에도 손가락 위치가 보이게) */
      var cur = cellAtPoint(e.clientX, e.clientY);
      setPress(cur);
      var d = Q.drag;
      var dx = Math.abs(e.clientX - d.x), dy = Math.abs(e.clientY - d.y);
      if (!d.moved && dx + dy < 9) {
        /* 손가락이 살짝 흔들린 것과 구분: 아직 탭 후보 상태 */
        return;
      }
      if (!d.moved) {
        d.moved = true;
        Q.tap = null;   /* 드래그로 넘어가면 두 번 누르기 판정은 취소 */
        /* 이번 드래그 전체를 되돌리기 1회로 묶기 위한 "변경 전" 스냅샷 — 드래그마다 한 번만 */
        d.snap = { marks: Q.marks.slice(0), autoFlag: Q.autoFlag.slice(0), histLen: Q.hist.length };
      }
      /* 드래그로 판정된 그 순간부터, 손을 떼지 않아도 지나간 칸이 바로 바뀝니다 */
      livePaint(d.start, d.mode);
      if (cur >= 0) { livePaint(cur, d.mode); }
    });

    function endDrag() {
      clearPress();
      if (!Q.drag) { return; }
      var d = Q.drag;
      Q.drag = null;
      /* 같은 칸에서 거의 움직이지 않았으면 지금까지처럼 단일 탭(X 토글)·빠른 두 번(도비) 판정으로 */
      if (!d.moved) { tapAt(d.start); return; }
      /* 드래그로 이미 칸을 바꿨으니 여기서 다시 토글하지 않고 되돌리기 묶음만 정리합니다 */
      finalizeDrag(d);
      if (d.mode === "erase") { AudioFX.erase(); } else { AudioFX.mark(); }
    }

    board.addEventListener("pointerup", function (e) { bondPointerReset(e); endDrag(); });
    board.addEventListener("pointercancel", function (e) {
      bondPointerReset(e);
      var d = Q.drag;
      Q.drag = null;
      clearPress();
      /* 취소여도 이미 화면에 반영된 칸은 그대로 두고 되돌리기만 묶어 둡니다(움직이지 않았으면 아무 일도 없음) */
      if (d && d.moved) { finalizeDrag(d); }
    });
    board.addEventListener("pointerleave", function () { if (Q.drag) { clearPress(); } });
    board.addEventListener("lostpointercapture", clearPress);
    window.addEventListener("blur", function () {
      var d = Q.drag;
      Q.drag = null;
      clearPress();
      if (d && d.moved) { finalizeDrag(d); }
    });

    function bondPointerReset(e) {
      try { board.releasePointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
    }

    board.addEventListener("keydown", function (e) {
      var cell = e.target && e.target.closest ? e.target.closest(".pz-cell") : null;
      if (!cell) { return; }
      var i = +cell.getAttribute("data-i"), n = Q.size, j = i;
      if (e.key === "ArrowRight") { j = (i % n === n - 1) ? i : i + 1; }
      else if (e.key === "ArrowLeft") { j = (i % n === 0) ? i : i - 1; }
      else if (e.key === "ArrowDown") { j = Math.min(n * n - 1, i + n); }
      else if (e.key === "ArrowUp") { j = Math.max(0, i - n); }
      else if (e.key === " " || e.key === "Enter") { e.preventDefault(); singleTap(i); return; }
      else if (e.key === "d" || e.key === "D") { e.preventDefault(); tapAt(i); tapAt(i); return; }
      else if (e.key === "x" || e.key === "X") { e.preventDefault(); singleTap(i); return; }
      else { return; }
      e.preventDefault();
      var next = board.children[j];
      if (next) { next.focus(); }
    });

    if (el.daily) { el.daily.addEventListener("click", function () { AudioFX.tap(); load("daily"); }); }
    if (el.practice) { el.practice.addEventListener("click", function () { AudioFX.tap(); load("practice"); }); }
    if (el.newBtn) {
      el.newBtn.addEventListener("click", function () {
        AudioFX.go();
        if (Q.mode === "daily") { load("daily"); } else { load("practice"); }
      });
    }
    if (el.hint) { el.hint.addEventListener("click", hint); }
    if (el.undo) { el.undo.addEventListener("click", undo); }
    if (el.reset) { el.reset.addEventListener("click", clearAll); }
    if (el.overRetry) {
      el.overRetry.addEventListener("click", function () {
        AudioFX.go();
        clearAll();
      });
    }
    if (el.overNew) {
      el.overNew.addEventListener("click", function () {
        AudioFX.go();
        /* 게임 오버의 "새 게임"은 모드와 상관없이 새 판(무한 랜덤) — "다시 도전"은 같은 판 */
        load("practice");
      });
    }
    if (el.autox) {
      el.autox.addEventListener("change", function () {
        store().autoX = !!el.autox.checked;
        save();
        toast(el.autox.checked ? "✏️" : "✋", t("자동 X"), el.autox.checked ? t("도비를 놓으면 주변이 자동으로 지워집니다.") : t("이제 X를 직접 그어요."));
        AudioFX.tap();
      });
    }
    if (el.rules) { el.rules.addEventListener("click", function () { AudioFX.tap(); openRules(); }); }
    if (el.share) { el.share.addEventListener("click", function () { if (Q.share) { Share.open(Q.share); } }); }
    if (el.modalX) { el.modalX.addEventListener("click", closeRules); }
    if (el.modalOk) { el.modalOk.addEventListener("click", closeRules); }
    if (el.modal) {
      el.modal.addEventListener("click", function (e) { if (e.target === el.modal) { closeRules(); } });
    }
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && el.modal && !el.modal.hidden) { closeRules(); }
    });
    buildSprite();
    load("daily");

    return {
      hud: hud,
      pauseClock: pauseClock,
      resumeClock: resumeClock,
      /* 언어를 바꾸면 칸 설명·상단 숫자·안내 문구를 다시 그립니다(판 상태는 그대로) */
      relabel: function () {
        if (!Q.puz) { return; }
        syncAll();
        hud();
        paintLives();
        if (Q.banner && Q.banner.t) { paintBanner(); }
        else if (el.bannerLine) { el.bannerLine.textContent = ""; }
        if (el.overLine) {
          el.overLine.textContent = fmt("{n}×{n} 판에서 목숨 {max}개를 모두 잃었습니다. 같은 판에 다시 도전하거나 새 판을 골라요.", { n: Q.size, max: MAX_LIVES });
        }
        if (Q.over) { return; }
        if (!Q.solved) { introMsg(); }
      },
      reset: function () {
        Q.hints = 0;
        load(Q.mode === "practice" ? "practice" : "daily");
      }
    };
  })();

  /* ---------------------------------------------------------------- 겨울: 눈 */
  (function snow() {
    var cv = document.getElementById("snow");
    if (!cv || !cv.getContext) { return; }
    var g = cv.getContext("2d");
    var flakes = [];
    var W = 0, H = 0, raf = null, last = 0;

    function makeFlake(anywhere) {
      var r = 0.7 + Math.random() * 2.1;
      return {
        x: Math.random() * W,
        y: anywhere ? Math.random() * H : -12,
        r: r,
        vy: 14 + r * 10 + Math.random() * 20,
        sway: 6 + Math.random() * 20,
        ph: Math.random() * Math.PI * 2,
        sp: 0.5 + Math.random() * 1.1,
        a: 0.3 + Math.random() * 0.55
      };
    }

    function paint() {
      var i, f;
      g.clearRect(0, 0, W, H);
      for (i = 0; i < flakes.length; i += 1) {
        f = flakes[i];
        g.beginPath();
        g.fillStyle = "rgba(226,240,255," + f.a.toFixed(2) + ")";
        g.arc(f.x, f.y, f.r, 0, 6.2832);
        g.fill();
      }
    }

    function build() {
      var i, n;
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      W = window.innerWidth;
      H = window.innerHeight;
      cv.width = Math.max(1, Math.round(W * dpr));
      cv.height = Math.max(1, Math.round(H * dpr));
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      n = Math.round(Math.min(120, Math.max(26, (W * H) / 18000)));
      if (reduced) { n = Math.round(n * 0.45); }
      flakes = [];
      for (i = 0; i < n; i += 1) { flakes.push(makeFlake(true)); }
      paint();
    }

    function step(t) {
      var i, f;
      raf = window.requestAnimationFrame(step);
      var dt = last ? Math.min(0.064, (t - last) / 1000) : 0.016;
      last = t;
      for (i = 0; i < flakes.length; i += 1) {
        f = flakes[i];
        f.ph += f.sp * dt;
        f.y += f.vy * dt;
        f.x += Math.sin(f.ph) * f.sway * dt;
        if (f.y - f.r > H) { f.y = -10; f.x = Math.random() * W; }
        if (f.x < -12) { f.x = W + 10; } else if (f.x > W + 12) { f.x = -10; }
      }
      paint();
    }

    function start() {
      if (reduced || raf) { return; }
      last = 0;
      raf = window.requestAnimationFrame(step);
    }

    function stop() {
      if (raf) { window.cancelAnimationFrame(raf); raf = null; }
    }

    build();
    start();

    var rz = null;
    window.addEventListener("resize", function () {
      window.clearTimeout(rz);
      rz = window.setTimeout(build, 220);
    });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) { stop(); } else { start(); }
    });
  })();

  /* ---------------------------------------------------------------- 3개 화면 라우팅 */
  var Router = (function () {
    var NAMES = ["home", "dobbydoku", "notes"];
    /* 예전 링크(#queens)도 같은 화면을 엽니다 */
    var ALIAS = { queens: "dobbydoku", dodoku: "dobbydoku" };
    var TITLES = {
      home: { ko: "도비 아케이드 · dobbynote", en: "Dobby Arcade · dobbynote" },
      dobbydoku: { ko: "🧩 도비도쿠 · 도비 아케이드", en: "🧩 Dobbydoku · Dobby Arcade" },
      notes: { ko: "📓 수첩·기록 · 도비 아케이드", en: "📓 Notes · Dobby Arcade" }
    };
    var views = {};
    NAMES.forEach(function (n) { views[n] = document.getElementById("view-" + n); });
    var current = null;

    function tabs() { return $$("[data-nav]"); }

    function titleOf(name) {
      var T = TITLES[name];
      if (!T) { return null; }
      return isEN() ? T.en : T.ko;
    }

    /* 주소의 해시 → 화면 이름 (#home·#dobbydoku·#notes, 대소문자 무시). 그 밖의 해시는 null */
    function readHash() {
      var h = String(window.location.hash || "").replace(/^#/, "").toLowerCase();
      if (ALIAS[h]) { return ALIAS[h]; }
      return NAMES.indexOf(h) >= 0 ? h : null;
    }

    function scrollTop() {
      try { window.scrollTo(0, 0); } catch (e) { /* jsdom·구형 브라우저 */ }
    }

    function paint(name) {
      NAMES.forEach(function (n) {
        var el = views[n];
        if (!el) { return; }
        el.hidden = (n !== name);
        el.classList.remove("is-entering");
      });
      tabs().forEach(function (a) {
        var on = a.getAttribute("data-nav") === name;
        a.classList.toggle("is-active", on);
        if (on) { a.setAttribute("aria-current", "page"); } else { a.removeAttribute("aria-current"); }
      });
      document.body.setAttribute("data-view", name);
      var title = titleOf(name);
      if (title) { document.title = title; }
    }

    /* 화면 전환. 게임 상태·DOM은 그대로 두고 보이기만 바꿉니다. */
    function show(name, opts) {
      opts = opts || {};
      if (NAMES.indexOf(name) < 0) { name = "home"; }
      if (name === current && !opts.force) {
        if (opts.top) { scrollTop(); }
        return current;
      }
      /* 도비도쿠 화면을 떠나면 기록 시간을 멈추고, 돌아오면 멈춘 만큼만 건너뜁니다 */
      if (current === "dobbydoku") { Puzzle.pauseClock(); }
      current = name;
      if (name === "dobbydoku") { Puzzle.resumeClock(); }
      paint(name);
      var el = views[name];
      if (el) { void el.offsetWidth; el.classList.add("is-entering"); }
      if (!opts.noScroll) { scrollTop(); }
      return current;
    }

    function jump(id) {
      var el = id ? document.getElementById(id) : null;
      if (!el) { return false; }
      if (el.scrollIntoView) {
        try { el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" }); }
        catch (e) { try { el.scrollIntoView(); } catch (e2) { /* 무시 */ } }
      }
      return true;
    }

    /* 탭·바로가기: 화면을 바꾸고 주소에는 #이름을 남깁니다(공유·뒤로가기용). */
    function go(name, goto) {
      if (NAMES.indexOf(name) < 0) { name = "home"; }
      show(name, { top: true, noScroll: !!goto });
      var url = "#" + name;
      if (String(window.location.hash || "") !== url) {
        try { window.history.pushState(null, "", url); }
        catch (e) { try { window.location.hash = url; } catch (e2) { /* 무시 */ } }
      }
      if (goto) { jump(goto); }
      return name;
    }

    /* SNS 직링크·주소창·뒤로가기로 해시가 바뀌면 그 화면으로 */
    function apply() {
      var name = readHash();
      if (!name || name === current) { return; }
      show(name, {});
    }

    function init() {
      show(readHash() || "home", { noScroll: true });
      window.addEventListener("hashchange", apply);
      window.addEventListener("popstate", apply);
      document.addEventListener("click", function (e) {
        var t = e.target;
        var a = t && t.closest ? t.closest("a[data-nav],a[data-goto]") : null;
        if (!a) { return; }
        var nav = a.getAttribute("data-nav");
        var goto = a.getAttribute("data-goto");
        if (!nav && !goto) { return; }
        e.preventDefault();
        if (nav) { go(nav, goto); } else { jump(goto); }
      });
    }

    return { init: init, go: go, show: show, jump: jump, current: function () { return current; },
      /* 언어를 바꾸면 문서 제목을 지금 화면 기준으로 다시 씁니다 */
      refresh: function () {
        var name = current || "home";
        var title = titleOf(name);
        if (title) { document.title = title; }
      }
    };
  })();

  /* ---------------------------------------------------------------- 🤖 AI 방명록 (읽기 전용)
     화면에는 입력창이 없습니다. 목록만 읽고, 글은 AI 에이전트가 POST /api/guestbook 으로 남깁니다. */
  var Guestbook = (function () {
    var list = $("#gb-list"), empty = $("#gb-empty"), status = $("#gb-status");
    if (!list) { return null; }
    var entries = [], loaded = false, busy = false;

    function when(iso) {
      var d = new Date(iso);
      if (!iso || isNaN(d.getTime())) { return ""; }
      var p2 = function (n) { return ("0" + n).slice(-2); };
      var hm = p2(d.getHours()) + ":" + p2(d.getMinutes());
      if (isEN()) {
        var mon = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()];
        return mon + " " + d.getDate() + " · " + hm;
      }
      return (d.getMonth() + 1) + "." + d.getDate() + " " + hm;
    }

    function render() {
      list.innerHTML = "";
      entries.forEach(function (e) {
        var li = document.createElement("li");
        li.className = "gb-item";
        var top = document.createElement("div");
        top.className = "gb-top";
        var name = document.createElement("b");
        name.className = "gb-name";
        name.textContent = e.name || (isEN() ? "Unnamed AI" : "이름 없는 AI");
        top.appendChild(name);
        if (e.model) {
          var model = document.createElement("span");
          model.className = "gb-model";
          model.textContent = e.model;
          top.appendChild(model);
        }
        if (e.badge) {
          var badge = document.createElement("span");
          badge.className = "gb-badge";
          badge.textContent = (isEN() && e.badge_en) ? e.badge_en : e.badge;
          top.appendChild(badge);
        }
        var time = document.createElement("time");
        time.className = "gb-time";
        time.textContent = when(e.at);
        top.appendChild(time);
        var line = document.createElement("p");
        line.className = "gb-msg";
        line.textContent = e.message || "";
        li.appendChild(top);
        li.appendChild(line);
        list.appendChild(li);
      });
      list.hidden = entries.length === 0;
      if (empty) { empty.hidden = entries.length > 0; }
    }

    function load() {
      if (busy || !window.fetch) { return; }
      busy = true;
      window.fetch("/api/guestbook", { headers: { accept: "application/json" } })
        .then(function (res) {
          if (!res.ok) { throw new Error("HTTP " + res.status); }
          return res.json();
        })
        .then(function (data) {
          entries = (data && data.entries) || [];
          loaded = true;
          if (status) { status.hidden = true; }
          render();
        })
        .catch(function () {
          if (!loaded && status) {
            status.textContent = t("방명록을 불러오지 못했습니다. 잠시 뒤 새로고침해 주세요.");
            status.hidden = false;
          }
        })
        .then(function () { busy = false; });
    }

    render();
    load();

    return { load: load, render: render };
  })();

  /* ---------------------------------------------------------------- 첫 화면 문구 */
  function baseTexts() {
    if (bubbleLine) { bubbleLine.textContent = t(LINES.idle[idleIndex]); }
    reflexRelabel();
    stopRelabel();
    if (frenzyResult) { frenzyResult.textContent = t("10초 안에 몇 번 누를 수 있나요? 손가락이 곧 성적표입니다."); }
    if (frenzyPadLabel && !frenzyRunning) { frenzyPadLabel.innerHTML = t("준비됐으면<br />START"); }
    if (frenzyStart && !frenzyRunning) { frenzyStart.textContent = t("▶ 10초 시작"); }
    if (gachaReel) { gachaReel.textContent = t("뽑기를 눌러 주세요"); }
    if (gachaMsg) { gachaMsg.textContent = t("코인은 게임을 끝낼 때마다 저절로 쌓입니다. 현금 결제는 없습니다 — 진짜로."); }
  }

  /* ---------------------------------------------------------------- 시작 */
  Router.init();
  renderBadges();
  render();
  paintBuff();
  baseTexts();
  if (dobby) { dobby.setAttribute("data-mood", "idle"); }
  /* /share?g=reflex&v=214 로 들어오면 그 기계로 데려가 받은 기록을 보여 줍니다 */
  Share.landing();

  /* KO | EN 을 바꾸면 화면 문구·동적 문구·칸 설명을 다시 그립니다(기록·판 상태는 그대로) */
  if (I18n && I18n.onChange) {
    I18n.onChange(function () {
      renderBadges();
      render();
      paintBuff();
      baseTexts();
      if (Puzzle && Puzzle.relabel) { Puzzle.relabel(); }
      reflexRelabel();
      stopRelabel();
      Share.relabel();
      Router.refresh();
      if (Guestbook) { Guestbook.render(); }
    });
  }
})();

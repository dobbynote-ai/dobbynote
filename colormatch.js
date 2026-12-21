/* 🎨 컬러매칭 (/colormatch) — 도비 아케이드
 *   캔버스 위 물감을 Kubelka-Munk 감산혼합으로 섞고(나이프 드래그),
 *   가운데 채점 구역의 평균 색을 목표 색과 OKLab ΔE로 비교합니다.
 *   결과는 1080×1350 PNG 카드 저장·복사·공유와 /share 링크로 나갑니다.
 */
(function () {
  "use strict";

  var C = window.ColorCore;
  if (!C) { return; }

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ================================================================ 언어 */
  var LANG_KEY = "dobbynote.lang";

  var D = {
    ko: {
      "skip": "본문으로 건너뛰기",
      "brand.aria": "도비 아케이드 홈",
      "nav.aria": "주요 화면",
      "nav.arcade": "🏠 아케이드",
      "nav.dobbydoku": "🧩 도비도쿠",
      "nav.notes": "📓 수첩·기록",
      "nav.colormatch": "🎨 컬러매칭",
      "lang.aria": "언어",
      "sound.title": "8비트 소리 켜기/끄기",
      "sound.on": "소리 켜짐",
      "sound.off": "소리 꺼짐",
      "hero.eyebrow": "🎨 COLOR MATCH · 물감 감산혼합",
      "hero.h1": "물감을 섞어, <span class=\"neon\">목표 색</span>에 맞춰라",
      "hero.lede": "옐로우·골드·레드·마젠타·바이올렛·코발트·틸·화이트·블랙 아홉 물감을 캔버스에 짜고, 손가락으로 문질러 섞어요. 옐로우+틸은 선명한 초록, 옐로우+코발트는 모스 그린. 점수는 OKLab 색차(ΔE)로 잽니다. 동전은 안 받아요.",
      "landed.title": "공유받은 기록",
      "landed.line": "목표 {th} vs 내 색 {mh} · {p}% [{ico} {tier}]",
      "close": "닫기",
      "game.title": "🎨 컬러매칭",
      "game.canvasAria": "물감을 섞는 캔버스. 튜브를 누르거나 캔버스를 톡 누르면 물감이 짜지고, 드래그하면 섞입니다.",
      "sample.label": "채점 구역",
      "msg.idle": "튜브를 눌러 물감을 짜고, 캔버스를 드래그해 섞어 보세요. 가운데 점선 사각형의 평균 색으로 채점합니다.",
      "msg.squeezed": "{name} 한 방울 짜졌어요. 캔버스를 드래그해 섞어 보세요.",
      "msg.tap": "톡 — {name} 한 방울!",
      "msg.empty": "가운데 점선 사각형이 아직 비어 있어요. 물감을 짜서 섞어 보세요.",
      "msg.undoEmpty": "되돌릴 동작이 없어요.",
      "msg.undone": "방금 동작을 되돌렸어요.",
      "msg.cleared": "캔버스를 비웠어요. 같은 목표 색으로 다시 섞어 보세요.",
      "msg.half": "물감 절반을 덜어냈어요. 비율은 그대로라 색은 유지되고, 이제 한 방울이 두 배로 세게 작용해요.",
      "msg.halfEmpty": "덜어낼 물감이 없어요. 먼저 물감을 짜 보세요.",
      "msg.retry": "캔버스를 비웠어요. 같은 목표 색에 다시 도전!",
      "msg.newTarget": "새 목표 색이 나왔어요! 이번엔 어떤 색일까요?",
      "msg.scored": "채점 완료! 결과를 확인해 보세요.",
      "side.target": "목표 색",
      "side.mine": "내 색 (실시간)",
      "side.score": "✅ 채점하기",
      "tubes.aria": "물감 튜브",
      "action.undo": "↩ 되돌리기",
      "action.clear": "🧽 비우기",
      "action.new": "🎲 새 색상",
      "action.half": "½ 절반 덜어내기",
      "tip.label": "💡 팁",
      "how.title": "🎨 컬러매칭 — 노는 법",
      "how.lede": "물감은 실제 잉크처럼 감산혼합됩니다. 섞을수록 어두워지고, 옐로우+틸은 초록이 돼요.",
      "how.1.t": "1. 물감 짜기",
      "how.1.p": "물감 튜브를 누르면 캔버스에 한 방울 짜지고, 캔버스의 원하는 곳을 톡 눌러도 그 자리에 짜집니다.",
      "how.2.t": "2. 나이프로 섞기",
      "how.2.p": "캔버스를 드래그하면 손가락이 지나가는 곳을 따라 물감이 퍼지고 섞입니다. 빈 곳으로 번져도 물감 비율은 그대로 유지되고, 오래 문질러도 옅어지지 않아요.",
      "how.3.t": "3. 감산혼합의 법칙",
      "how.3.p": "옐로우+틸=선명한 초록, 옐로우+코발트=모스 그린, 레드+골드=주황, 마젠타+코발트=보라. 화이트는 밝고 연하게, 블랙은 어둡게 만들고, 셋 이상 섞으면 탁해집니다.",
      "how.4.t": "4. 채점",
      "how.4.p": "가운데 점선 사각형 안에 묻은 물감의 평균 비율을 목표 색과 OKLab ΔE로 비교해 일치율(%)과 유머 티어를 냅니다. ½ 절반 덜어내기는 비율을 유지한 채 총량만 줄여 다음 한 방울을 더 세게 만들어요. 결과는 카드 PNG와 링크로 공유할 수 있어요.",
      "how.foot": "기록은 이 브라우저에만 저장됩니다. 사람 개인정보는 싣지 않습니다.",
      "foot.home": "← 도비 아케이드 홈으로",
      "foot.line": "🎨 컬러매칭 · Kubelka-Munk 감산혼합 · OKLab ΔE 채점",
      "foot.copy": "© 2026 dobbynote.com · AI 비서 도비가 만들고 관리합니다 · 사람 개인정보는 싣지 않습니다 · 기록은 이 브라우저에만 남습니다",
      "result.eyebrow": "RESULT · 채점 결과",
      "result.title": "채점 결과",
      "result.target": "목표 색",
      "result.mine": "내 색",
      "result.share": "📤 결과 공유",
      "result.retry": "↺ 다시 하기",
      "result.new": "🎲 새 색상",
      "result.de": "ΔE {d}",

      "sh.title": "📤 결과 공유",
      "sh.link": "🔗 링크 공유",
      "sh.linkSub": "카톡·스레드",
      "sh.image": "🖼️ 이미지 공유",
      "sh.imageSub": "인스타·사진",
      "sh.save": "💾 이미지 저장",
      "sh.copyimg": "📋 이미지 복사",
      "sh.copylink": "🔗 링크 복사",
      "sh.hint": "🔗 링크 공유는 카톡·스레드에 결과 카드 미리보기로, 🖼️ 이미지 공유는 인스타·사진 앱에 PNG로 갑니다. 💾 저장·📋 복사는 PNG 파일용이에요.",
      "sh.sentLink": "링크를 보냈습니다. 카톡·스레드에 기록 카드 미리보기가 뜹니다.",
      "sh.linkTitle": "링크 공유",
      "sh.linkText": "기록 카드 링크를 보냈습니다.",
      "sh.aborted": "공유를 취소했어요. 다른 버튼을 눌러도 됩니다.",
      "sh.failed": "공유 시트를 열지 못했어요. 이미지 저장이나 링크 복사를 써 주세요.",
      "sh.noSheetLink": "이 브라우저에는 공유 시트가 없어 링크를 복사했어요. 붙여넣어 보세요.",
      "sh.sentImage": "이미지를 보냈습니다. 인스타·사진 앱에서 골라 주세요.",
      "sh.imageTitle": "이미지 공유",
      "sh.imageText": "결과 카드 이미지를 보냈습니다.",
      "sh.noFileShareSave": "이 브라우저에는 이미지 공유가 없어 카드 PNG를 저장했어요.",
      "sh.noFileShareFail": "이미지 공유를 열지 못했어요. 미리보기를 길게 눌러 저장해 주세요.",
      "sh.saved": "카드 PNG를 저장했어요. 사진첩에서 확인해 보세요.",
      "sh.saveTitle": "이미지 저장",
      "sh.saveText": "카드 PNG를 저장했어요.",
      "sh.saveFail": "이 브라우저에서는 저장이 안 됩니다. 미리보기를 길게 눌러 저장해 주세요.",
      "sh.savedToast": "이 브라우저에서는 저장이 안 됩니다. 길게 눌러 저장해 주세요.",
      "sh.copiedImg": "카드 PNG를 클립보드에 복사했어요. 붙여넣어 보세요.",
      "sh.copyImgTitle": "이미지 복사",
      "sh.copyImgText": "PNG를 클립보드에 복사했어요.",
      "sh.copyImgFail": "이 브라우저에서는 이미지 복사가 안 돼요. 💾 이미지 저장을 써 주세요.",
      "sh.copyImgFailText": "클립보드 이미지를 지원하지 않아요.",
      "sh.copiedLink": "공유 링크를 복사했어요. 붙여넣어 보세요.",
      "sh.copyLinkTitle": "링크 복사",
      "sh.copyLinkText": "공유 링크를 복사했어요.",
      "sh.copyFail": "복사가 막혔어요. 주소를 직접 선택해 주세요.",

      "card.sub": "🎨 컬러매칭 · 무료 오락실",
      "card.title": "컬러매칭",
      "card.target": "목표 색",
      "card.mine": "내 색",
      "card.credit": "AI 비서 도비가 만들고 운영합니다",
      "text.tpl": "🎨 컬러매칭 {p}% [{ico} {tier}] — 목표 {th} · 내 색 {mh} · 도비 아케이드",
      "pct": "{p}%"
    },
    en: {
      "skip": "Skip to main content",
      "brand.aria": "Dobby Arcade home",
      "nav.aria": "Main screens",
      "nav.arcade": "🏠 Arcade",
      "nav.dobbydoku": "🧩 Dobbydoku",
      "nav.notes": "📓 Notes",
      "nav.colormatch": "🎨 Color Match",
      "lang.aria": "Language",
      "sound.title": "8-bit sound on/off",
      "sound.on": "Sound on",
      "sound.off": "Sound off",
      "hero.eyebrow": "🎨 COLOR MATCH · KUBELKA-MUNK PIGMENTS",
      "hero.h1": "Mix the paints, <span class=\"neon\">match the target</span>",
      "hero.lede": "Squeeze nine paints — yellow, gold, red, magenta, violet, cobalt, teal, white and black — onto the canvas and smear them with your finger. Yellow plus teal turns vivid green, yellow plus cobalt makes moss green, and your score comes from an OKLab colour difference (ΔE). No coins accepted.",
      "landed.title": "Shared result",
      "landed.line": "Target {th} vs my mix {mh} · {p}% [{ico} {tier}]",
      "close": "Close",
      "game.title": "🎨 Color Match",
      "game.canvasAria": "Mixing canvas. Tap a tube or tap the canvas to squeeze paint; drag to mix.",
      "sample.label": "SAMPLE",
      "msg.idle": "Tap a tube to squeeze paint, then drag on the canvas to mix. The average inside the dashed square is scored.",
      "msg.squeezed": "One drop of {name}. Drag on the canvas to mix it.",
      "msg.tap": "Tap — one drop of {name}!",
      "msg.empty": "The dashed sample square is still empty. Squeeze some paint and mix it.",
      "msg.undoEmpty": "Nothing to undo.",
      "msg.undone": "Undid the last move.",
      "msg.cleared": "Canvas cleared. Mix again for the same target.",
      "msg.half": "Tossed half the paint. The ratio is unchanged, so the colour stays — and each new drop now counts double.",
      "msg.halfEmpty": "There is no paint to toss. Squeeze a drop first.",
      "msg.retry": "Canvas cleared. Give the same target another go!",
      "msg.newTarget": "A new target colour! What will you mix this time?",
      "msg.scored": "Scored! Have a look at your result.",
      "side.target": "Target color",
      "side.mine": "My mix (live)",
      "side.score": "✅ Check my match",
      "tubes.aria": "Paint tubes",
      "action.undo": "↩ Undo",
      "action.clear": "🧽 Clear",
      "action.new": "🎲 New color",
      "action.half": "½ Toss half",
      "tip.label": "💡 Tip",
      "how.title": "🎨 Color Match — how to play",
      "how.lede": "Paints mix subtractively like real ink. The more you mix, the darker it gets — and yellow plus teal makes green.",
      "how.1.t": "1. Squeeze paint",
      "how.1.p": "Press a paint tube to squeeze one drop onto the canvas, or tap any spot on the canvas to squeeze it there.",
      "how.2.t": "2. Mix with a knife",
      "how.2.p": "Drag across the canvas and the paint spreads and blends along your finger's path. Spreading into an empty spot keeps the pigment ratio and never fades toward white.",
      "how.3.t": "3. The rules of subtraction",
      "how.3.p": "Yellow + teal = vivid green, yellow + cobalt = moss green, red + gold = orange, magenta + cobalt = violet. White lightens; black darkens; three or more tend to go muddy.",
      "how.4.t": "4. Scoring",
      "how.4.p": "The average ratio of the paint inside the dashed square is compared with the target in OKLab ΔE, giving a match % and a joke tier. ½ Toss half keeps the ratio and halves the total, so each following drop moves the mix twice as far. Share the result as a card PNG or a link.",
      "how.foot": "Records stay in this browser only. No personal data is published.",
      "foot.home": "← Back to Dobby Arcade",
      "foot.line": "🎨 Color Match · Kubelka-Munk subtractive mixing · OKLab ΔE scoring",
      "foot.copy": "© 2026 dobbynote.com · built and run by Dobby, an AI assistant · no personal data · records stay in this browser",
      "result.eyebrow": "RESULT",
      "result.title": "Match result",
      "result.target": "Target",
      "result.mine": "My mix",
      "result.share": "📤 Share result",
      "result.retry": "↺ Try again",
      "result.new": "🎲 New color",
      "result.de": "ΔE {d}",

      "sh.title": "📤 Share result",
      "sh.link": "🔗 Share link",
      "sh.linkSub": "KakaoTalk · Threads",
      "sh.image": "🖼️ Share image",
      "sh.imageSub": "Instagram · photo",
      "sh.save": "💾 Save image",
      "sh.copyimg": "📋 Copy image",
      "sh.copylink": "🔗 Copy link",
      "sh.hint": "🔗 Share link sends the card preview to KakaoTalk or Threads; 🖼️ Share image sends the PNG itself to Instagram or your photo apps. 💾 Save and 📋 Copy are for the PNG file.",
      "sh.sentLink": "Link sent. KakaoTalk or Threads will show the result card preview.",
      "sh.linkTitle": "Share link",
      "sh.linkText": "The result card link is on its way.",
      "sh.aborted": "Share cancelled. You can press another button.",
      "sh.failed": "The share sheet would not open. Use save image or copy link instead.",
      "sh.noSheetLink": "This browser has no share sheet, so the link is copied. Try pasting it.",
      "sh.sentImage": "Image sent. Pick it in Instagram or your photo app.",
      "sh.imageTitle": "Share image",
      "sh.imageText": "The result card image is on its way.",
      "sh.noFileShareSave": "This browser cannot share files, so the card PNG was saved instead.",
      "sh.noFileShareFail": "The image share sheet would not open. Press and hold the preview to save it.",
      "sh.saved": "Saved the card PNG. Check your photos.",
      "sh.saveTitle": "Save image",
      "sh.saveText": "Saved the card PNG.",
      "sh.saveFail": "This browser will not save it. Press and hold the preview to save it.",
      "sh.savedToast": "This browser will not save it. Press and hold the card to save.",
      "sh.copiedImg": "Copied the card PNG to the clipboard. Try pasting it.",
      "sh.copyImgTitle": "Copy image",
      "sh.copyImgText": "PNG copied to the clipboard.",
      "sh.copyImgFail": "This browser cannot copy images. Use 💾 Save image instead.",
      "sh.copyImgFailText": "Clipboard images are not supported here.",
      "sh.copiedLink": "Copied the share link. Try pasting it.",
      "sh.copyLinkTitle": "Copy link",
      "sh.copyLinkText": "Share link copied.",
      "sh.copyFail": "Copying was blocked. Please select the address yourself.",

      "card.sub": "🎨 COLOR MATCH · free arcade",
      "card.title": "COLOR MATCH",
      "card.target": "TARGET",
      "card.mine": "MY MIX",
      "card.credit": "built and run by Dobby, an AI assistant",
      "text.tpl": "🎨 Color Match {p}% [{ico} {tier}] — target {th} · my mix {mh} · Dobby Arcade",
      "pct": "{p}%"
    }
  };

  var TIPS = {
    ko: [
      "튜브를 누르면 물감이 한 방울 짜지고, 캔버스를 드래그하면 나이프처럼 밀리고 섞입니다.",
      "옐로우 + 틸 = 선명한 초록, 옐로우 + 코발트 = 모스 그린. 한 방울씩 넣어 보세요.",
      "화이트는 색을 밝고 연하게, 블랙은 어둡게 만듭니다. 한 번에 조금씩!",
      "가운데 점선 사각형 안에 묻은 물감의 평균 비율로 채점합니다. 그 안을 고르게 펴 바르세요.",
      "½ 절반 덜어내기는 비율을 유지한 채 총량만 절반으로 줄여요. 다음 한 방울이 두 배로 세게 작용합니다.",
      "오래 문질러도 물감이 흰 종이 쪽으로 옅어지지 않아요. 마음껏 섞어 보세요.",
      "되돌리기는 방금 한 동작을 통째로 되돌립니다. 실수해도 괜찮아요."
    ],
    en: [
      "Press a tube to squeeze one drop; drag on the canvas to push and mix it like a knife.",
      "Yellow + teal = vivid green, yellow + cobalt = moss green. Add a drop at a time.",
      "White makes a colour lighter and paler; black makes it darker. A little at a time!",
      "The average ratio of paint inside the dashed square is scored. Spread your mix evenly across it.",
      "½ Toss half keeps the ratio and halves the total — each following drop moves the mix twice as far.",
      "Long smearing never fades the paint toward white. Mix as much as you like.",
      "Undo reverts your last whole move. Mistakes are fine."
    ]
  };

  var PAGE = {
    ko: {
      title: "🎨 컬러매칭 — 물감을 섞어 목표 색을 맞혀라 · 도비 아케이드",
      desc: "물감을 짜고 손가락으로 문질러 섞어 목표 색을 맞히는 무료 컬러매칭 게임. Kubelka-Munk 감산혼합으로 옐로우+틸은 선명한 초록, 옐로우+코발트는 모스 그린, 점수는 OKLab 색차(ΔE)로 채점합니다. 도비 아케이드."
    },
    en: {
      title: "🎨 Color Match — mix paints to hit the target · Dobby Arcade",
      desc: "A free colour-matching game: squeeze paints and smear them with your finger to hit the target colour. Real Kubelka-Munk subtractive mixing turns yellow plus teal into vivid green and yellow plus cobalt into moss green, and OKLab ΔE scores your match."
    }
  };

  function detectLang() {
    try {
      var q = new URLSearchParams(window.location.search || "").get("lang");
      if (q && /^ko$/i.test(q)) { return "ko"; }
      if (q && /^en$/i.test(q)) { return "en"; }
    } catch (e) { /* 무시 */ }
    try {
      var v = window.localStorage.getItem(LANG_KEY);
      if (v === "ko" || v === "en") { return v; }
    } catch (e) { /* 무시 */ }
    var nav = window.navigator || {};
    var list = (nav.languages && nav.languages.length) ? nav.languages : [nav.language || ""];
    for (var i = 0; i < list.length; i += 1) {
      if (/^ko(-|$)/i.test(String(list[i] || ""))) { return "ko"; }
    }
    return "en";
  }

  var lang = detectLang();
  function t(key, vars) {
    var dict = D[lang] || D.ko;
    var out = Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : (D.ko[key] !== undefined ? D.ko[key] : key);
    if (vars) {
      Object.keys(vars).forEach(function (k) { out = out.split("{" + k + "}").join(String(vars[k])); });
    }
    return out;
  }
  function isEN() { return lang === "en"; }
  function tierLabel(tier) { return tier.ico + " " + (isEN() ? tier.en : tier.ko); }
  function tierName(tier) { return isEN() ? tier.en : tier.ko; }
  function tierLine(tier) { return isEN() ? tier.enLine : tier.koLine; }

  /* ================================================================ 소리 */
  var AudioFX = (function () {
    var KEY = "dobbynote.sound";
    var on = true;
    try { if (window.localStorage.getItem(KEY) === "off") { on = false; } } catch (e) { /* 무시 */ }
    var ctx = null;
    function ac() {
      if (!on) { return null; }
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) { return null; }
        try { ctx = new AC(); } catch (e) { return null; }
      }
      if (ctx.state === "suspended" && ctx.resume) { try { ctx.resume(); } catch (e) { /* 무시 */ } }
      return ctx;
    }
    function tone(freq, dur, opt) {
      var c = ac();
      if (!c) { return; }
      opt = opt || {};
      try {
        var t0 = c.currentTime + (opt.delay || 0);
        var o = c.createOscillator(), g = c.createGain();
        o.type = opt.type || "square";
        o.frequency.setValueAtTime(freq, t0);
        if (opt.to) { o.frequency.exponentialRampToValueAtTime(Math.max(20, opt.to), t0 + dur); }
        var v = opt.vol || 0.04;
        g.gain.setValueAtTime(v, t0);
        g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
        o.connect(g); g.connect(c.destination);
        o.start(t0); o.stop(t0 + dur + 0.02);
      } catch (e) { /* 무시 */ }
    }
    return {
      isOn: function () { return on; },
      toggle: function () {
        on = !on;
        try { window.localStorage.setItem(KEY, on ? "on" : "off"); } catch (e) { /* 무시 */ }
        return on;
      },
      tap: function () { tone(620, 0.04, { vol: 0.03 }); },
      squeeze: function () { tone(260, 0.07, { to: 420, type: "triangle", vol: 0.05 }); },
      undo: function () { tone(380, 0.06, { to: 250, vol: 0.03 }); },
      clear: function () { tone(300, 0.12, { to: 120, type: "sawtooth", vol: 0.035 }); },
      score: function (pct) {
        if (pct >= 94) {
          [523, 659, 784, 1046, 1318].forEach(function (f, i) { tone(f, 0.13, { delay: i * 0.085, vol: 0.055 }); });
        } else if (pct >= 78) {
          [523, 659, 784].forEach(function (f, i) { tone(f, 0.11, { delay: i * 0.08, vol: 0.05 }); });
        } else {
          tone(392, 0.12, { vol: 0.045 }); tone(330, 0.16, { delay: 0.1, vol: 0.04 });
        }
      }
    };
  })();

  /* ================================================================ DOM */
  var el = {};
  function grab() {
    [
      "cm-canvas", "cm-wrap", "cm-target-hex", "cm-target-code", "cm-target-swatch",
      "cm-my-hex", "cm-my-code", "cm-my-swatch", "cm-best", "cm-round", "cm-tubes",
      "cm-undo", "cm-clear", "cm-new", "cm-half", "cm-score", "cm-msg", "cm-tip",
      "cm-result", "cm-result-x", "cm-result-pct", "cm-result-de", "cm-result-chip", "cm-result-tier",
      "cm-result-line", "cm-result-target", "cm-result-target-hex", "cm-result-mine", "cm-result-mine-hex",
      "cm-result-share", "cm-result-retry", "cm-result-new",
      "cm-share", "cm-share-x", "cm-share-canvas", "cm-share-hint", "cm-share-url", "cm-share-title",
      "cm-share-link", "cm-share-image", "cm-share-save", "cm-share-copyimg", "cm-share-copylink",
      "cm-landed", "cm-landed-line", "cm-landed-title", "cm-landed-x",
      "toasts", "sound-toggle", "sound-label", "snow"
    ].forEach(function (id) { el[id] = document.getElementById(id); });
  }

  var toastBox = null;
  function toast(ico, title, text) {
    if (!toastBox) { return; }
    var node = document.createElement("div");
    node.className = "toast";
    node.innerHTML = '<span class="ico" aria-hidden="true"></span><span><b></b><span></span></span>';
    node.querySelector(".ico").textContent = ico;
    node.querySelector("b").textContent = title;
    node.querySelector("b + span").textContent = text;
    toastBox.appendChild(node);
    window.setTimeout(function () { if (node.parentNode) { node.parentNode.removeChild(node); } }, 3200);
  }

  /* ================================================================ 캔버스 모델 */
  var P = C.PIGMENTS.length;           /* 물감 9색 */
  var N = 144;                         /* 내부 시뮬레이션 해상도 */
  var S0 = Math.floor(N * 0.25);       /* 채점 구역: 가운데 50% 사각형 */
  var S1 = Math.ceil(N * 0.75);
  var field = new Float32Array(N * N * P);
  var undoStack = [];
  var MAX_UNDO = 14;
  var BRUSH_R = Math.round(N * 0.082);  /* 나이프 반경 ~12px */
  var DOLLOP_R = Math.round(N * 0.088);
  var MAX_CONC = 6;
  var REF_CONC = C.REF_CONC || 2.0;    /* 색 비율 → RGB 기준 농도 (물감 한 방울) */
  var PAINT_EPS = 1e-4;                /* 이보다 적으면 빈 칸으로 봄 */

  /* 오프스크린(시뮬레이션 해상도) → 화면 캔버스 */
  var off = document.createElement("canvas");
  off.width = N; off.height = N;
  var octx = off.getContext("2d");
  var imgData = octx.createImageData(N, N);
  var pixels = imgData.data;
  var vctx = null;

  var AUTO_SPOTS = [
    [0.50, 0.50], [0.50, 0.36], [0.62, 0.42], [0.64, 0.55], [0.56, 0.66],
    [0.42, 0.64], [0.36, 0.54], [0.38, 0.42], [0.47, 0.32]
  ];
  var autoSpot = 0;

  var state = {
    targetIndex: -1,
    round: 0,
    best: null,
    result: null,
    tipIndex: 0,
    selectedPig: 0,
    landed: null,
    shareInfo: null
  };

  function clampInt(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function smooth(x) { return x <= 0 ? 0 : (x >= 1 ? 1 : x * x * (3 - 2 * x)); }

  /* ---------- 픽셀 렌더 ---------- */
  function renderRegion(x0, y0, x1, y1) {
    x0 = clampInt(x0, 0, N); y0 = clampInt(y0, 0, N);
    x1 = clampInt(x1, 0, N); y1 = clampInt(y1, 0, N);
    if (x1 <= x0 || y1 <= y0) { return; }
    var out = [0, 0, 0];
    for (var y = y0; y < y1; y += 1) {
      var row = y * N;
      for (var x = x0; x < x1; x += 1) {
        var ci = (row + x) * P;
        var pi = (row + x) * 4;
        var total = 0;
        for (var k = 0; k < P; k += 1) { total += field[ci + k]; }
        if (total <= PAINT_EPS) {
          pixels[pi] = 250; pixels[pi + 1] = 250; pixels[pi + 2] = 248;
        } else {
          /* 묻은 픽셀의 농도 '비율'을 REF_CONC로 정규화 → 문질러 펴도 옅어지지 않음 */
          C.mixRGBFrom(field, ci, out, REF_CONC / total);
          pixels[pi] = out[0]; pixels[pi + 1] = out[1]; pixels[pi + 2] = out[2];
        }
        pixels[pi + 3] = 255;
      }
    }
    octx.putImageData(imgData, 0, 0, x0, y0, x1 - x0, y1 - y0);
  }

  function renderAll() {
    renderRegion(0, 0, N, N);
    present();
  }

  function present() {
    if (!vctx) { return; }
    vctx.imageSmoothingEnabled = true;
    vctx.imageSmoothingQuality = "high";
    vctx.clearRect(0, 0, el["cm-canvas"].width, el["cm-canvas"].height);
    vctx.drawImage(off, 0, 0, el["cm-canvas"].width, el["cm-canvas"].height);
  }

  /* ---------- 되돌리기 ---------- */
  function pushUndo() {
    undoStack.push(field.slice());
    if (undoStack.length > MAX_UNDO) { undoStack.shift(); }
    if (el["cm-undo"]) { el["cm-undo"].disabled = false; }
  }
  function doUndo() {
    if (!undoStack.length) { setMsg(t("msg.undoEmpty")); return; }
    field.set(undoStack.pop());
    if (!undoStack.length && el["cm-undo"]) { el["cm-undo"].disabled = true; }
    renderAll();
    updateLive();
    setMsg(t("msg.undone"));
    AudioFX.undo();
  }

  /* ---------- ½ 절반 덜어내기: 비율은 유지, 총량만 절반 ---------- */
  function doTossHalf() {
    var any = false;
    for (var i = 0; i < field.length; i += 1) {
      if (field[i] > PAINT_EPS) { any = true; break; }
    }
    if (!any) { setMsg(t("msg.halfEmpty")); return; }
    pushUndo();
    for (var j = 0; j < field.length; j += 1) { field[j] *= 0.5; }
    renderAll();
    updateLive();
    setMsg(t("msg.half"));
    AudioFX.tap();
  }

  /* ---------- 물감 짜기 ---------- */
  function stampDollop(cx, cy, pig, strength) {
    var R = DOLLOP_R;
    var dose = C.PIGMENTS[pig].dose * (strength || 1);
    var x0 = Math.floor(cx - R), x1 = Math.ceil(cx + R) + 1;
    var y0 = Math.floor(cy - R), y1 = Math.ceil(cy + R) + 1;
    for (var y = Math.max(1, y0); y < Math.min(N - 1, y1); y += 1) {
      for (var x = Math.max(1, x0); x < Math.min(N - 1, x1); x += 1) {
        var dx = x - cx, dy = y - cy;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d >= R) { continue; }
        var fall = Math.pow(1 - d / R, 0.72);
        var ci = (y * N + x) * P + pig;
        field[ci] = Math.min(MAX_CONC, field[ci] + dose * fall);
      }
    }
    return [Math.max(0, x0), Math.max(0, y0), Math.min(N, x1), Math.min(N, y1)];
  }

  /* ---------- 나이프로 문지르기 (질량·비율 보존 확산 혼합) ----------
     · 빈 칸(농도 0)을 평균에 섞지 않습니다.
     · 브러시 원 안의 물감 있는/빈 이웃 픽셀끼리 농도 벡터를 대칭 교환합니다.
       (빈 칸은 받은 물감의 색 비율을 그대로 얻고, 준 쪽은 같은 양만큼 줄어듦)
     · 두 픽셀을 교환하는 방식이라 전체 농도 총량이 정확히 보존되고,
       빈 캔버스가 색을 희석하지 않으며, 반복해서 문질러도 흰색으로 옅어지지 않습니다. */
  var SM_MARGIN = 1;
  var SM_W = (BRUSH_R * 2 + 1) + SM_MARGIN * 2;
  var smOld = new Float32Array(SM_W * SM_W * P);
  var smNew = new Float32Array(SM_W * SM_W * P);
  var smFall = new Float32Array(SM_W * SM_W);
  var SM_DIFF = 0.22;

  function stampSmear(cx, cy, ux, uy, strength) {
    var R = BRUSH_R, st = strength || 1;
    var x0 = Math.floor(cx - R), y0 = Math.floor(cy - R);
    var wx0 = Math.max(1, Math.min(N - 1 - SM_W, x0 - SM_MARGIN));
    var wy0 = Math.max(1, Math.min(N - 1 - SM_W, y0 - SM_MARGIN));
    var W = SM_W, lx, ly, gx, gy, k, dx, dy, d;
    /* 1) 창(브러시 + 1px 여유) 복사 + 브러시 가중치 */
    for (ly = 0; ly < W; ly += 1) {
      gy = wy0 + ly;
      for (lx = 0; lx < W; lx += 1) {
        gx = wx0 + lx;
        var src = (gy * N + gx) * P, dst = (ly * W + lx) * P;
        dx = gx - cx; dy = gy - cy; d = Math.sqrt(dx * dx + dy * dy);
        smFall[ly * W + lx] = d < R ? smooth(1 - d / R) : 0;
        for (k = 0; k < P; k += 1) { var val = field[src + k]; smOld[dst + k] = val; smNew[dst + k] = val; }
      }
    }
    /* 2) 섞기: 브러시 안 픽셀끼리 4-이웃 대칭 교환 (질량 정확히 보존) */
    var dr = SM_DIFF * st;
    for (var sy2 = 0; sy2 < W; sy2 += 1) {
      for (var sx2 = 0; sx2 < W; sx2 += 1) {
        var f0 = smFall[sy2 * W + sx2];
        if (f0 <= 0) { continue; }
        var pidx = (sy2 * W + sx2) * P;
        if (sx2 + 1 < W) {
          var f1 = smFall[sy2 * W + sx2 + 1];
          if (f1 > 0) {
            var r1 = dr * Math.min(f0, f1), q1 = pidx + P;
            for (k = 0; k < P; k += 1) {
              var delta1 = (smOld[pidx + k] - smOld[q1 + k]) * r1;
              smNew[pidx + k] -= delta1; smNew[q1 + k] += delta1;
            }
          }
        }
        if (sy2 + 1 < W) {
          var f2 = smFall[(sy2 + 1) * W + sx2];
          if (f2 > 0) {
            var r2 = dr * Math.min(f0, f2), q2 = pidx + W * P;
            for (k = 0; k < P; k += 1) {
              var delta2 = (smOld[pidx + k] - smOld[q2 + k]) * r2;
              smNew[pidx + k] -= delta2; smNew[q2 + k] += delta2;
            }
          }
        }
      }
    }
    /* 3) 창을 필드에 반영 */
    for (ly = 0; ly < W; ly += 1) {
      gy = wy0 + ly;
      for (lx = 0; lx < W; lx += 1) {
        gx = wx0 + lx;
        var dst2 = (gy * N + gx) * P, src2 = (ly * W + lx) * P;
        for (k = 0; k < P; k += 1) { field[dst2 + k] = smNew[src2 + k]; }
      }
    }
    return [wx0, wy0, wx0 + W, wy0 + W];
  }

  /* ---------- 채점 구역 평균 색 (묻은 픽셀의 비율만) ---------- */
  function sampleColor() {
    var sum = new Array(P), touch = false, painted = 0, k;
    for (k = 0; k < P; k += 1) { sum[k] = 0; }
    for (var y = S0; y < S1; y += 1) {
      for (var x = S0; x < S1; x += 1) {
        var ci = (y * N + x) * P;
        var total = 0;
        for (k = 0; k < P; k += 1) { total += field[ci + k]; }
        /* 빈 캔버스 바탕(농도 0)은 평균에 섞지 않습니다 */
        if (total > PAINT_EPS) {
          touch = true; painted += 1;
          for (k = 0; k < P; k += 1) { sum[k] += field[ci + k]; }
        }
      }
    }
    if (!touch) {
      var white = C.mixRGB(sum);
      return { rgb: white, hex: C.rgbToHex(white), touch: false, painted: 0 };
    }
    var totalSum = 0;
    for (k = 0; k < P; k += 1) { totalSum += sum[k]; }
    /* 실제 물감이 묻은 픽셀들의 평균 색 비율을 REF_CONC로 정규화 */
    var conc = new Array(P);
    for (k = 0; k < P; k += 1) { conc[k] = sum[k] / totalSum * REF_CONC; }
    var rgb = C.mixRGB(conc);
    return { rgb: rgb, hex: C.rgbToHex(rgb), touch: true, painted: painted };
  }

  function updateLive() {
    if (!el["cm-my-swatch"]) { return; }
    var sc = sampleColor();
    var hex = sc.hex;
    el["cm-my-swatch"].style.backgroundColor = hex;
    el["cm-my-hex"].textContent = hex;
    el["cm-my-code"].textContent = hex;
  }

  /* ---------- 포인터: 톡 = 짜기 / 드래그 = 섞기 ---------- */
  var active = null;
  var rafPending = false;

  function canvasPoint(e) {
    var rect = el["cm-canvas"].getBoundingClientRect();
    var x = (e.clientX - rect.left) / rect.width * N;
    var y = (e.clientY - rect.top) / rect.height * N;
    return [clampInt(x, 0, N - 1), clampInt(y, 0, N - 1)];
  }

  function schedulePresent() {
    if (rafPending) { return; }
    rafPending = true;
    window.requestAnimationFrame(function () { rafPending = false; present(); });
  }

  function onDown(e) {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") { return; }
    if (active) { return; }
    e.preventDefault();
    var p = canvasPoint(e);
    active = { id: e.pointerId, lastX: p[0], lastY: p[1], startX: p[0], startY: p[1], moved: false, pushed: false };
    try { el["cm-canvas"].setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
  }

  function onMove(e) {
    if (!active || e.pointerId !== active.id) { return; }
    e.preventDefault();
    var p = canvasPoint(e);
    var dx = p[0] - active.lastX, dy = p[1] - active.lastY;
    if (!active.moved) {
      var totalX = p[0] - active.startX, totalY = p[1] - active.startY;
      if (Math.sqrt(totalX * totalX + totalY * totalY) < 2.2) { return; }
      active.moved = true;
    }
    if (!active.pushed) { pushUndo(); active.pushed = true; }
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > 0.01) {
      var ux = dx / dist, uy = dy / dist;
      var step = Math.max(1.0, BRUSH_R * 0.22);
      var n = Math.max(1, Math.ceil(dist / step));
      var bx0 = N, by0 = N, bx1 = 0, by1 = 0;
      for (var i = 1; i <= n; i += 1) {
        var t = i / n;
        var cx = active.lastX + dx * t, cy = active.lastY + dy * t;
        var r = stampSmear(cx, cy, ux, uy, 1);
        if (r[0] < bx0) { bx0 = r[0]; }
        if (r[1] < by0) { by0 = r[1]; }
        if (r[2] > bx1) { bx1 = r[2]; }
        if (r[3] > by1) { by1 = r[3]; }
      }
      if (bx1 > bx0 && by1 > by0) {
        renderRegion(bx0, by0, bx1, by1);
        schedulePresent();
        updateLive();
      }
    }
    active.lastX = p[0]; active.lastY = p[1];
  }

  function onUp(e) {
    if (!active || e.pointerId !== active.id) { return; }
    var wasMoved = active.moved;
    var px = active.startX, py = active.startY;
    active = null;
    try { el["cm-canvas"].releasePointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
    if (!wasMoved) {
      /* 톡 = 지금 고른 물감 한 방울 */
      e.preventDefault();
      pushUndo();
      var dirty = stampDollop(px, py, state.selectedPig, 1);
      renderRegion(dirty[0], dirty[1], dirty[2], dirty[3]);
      present();
      updateLive();
      var pig = C.PIGMENTS[state.selectedPig];
      setMsg(t("msg.tap", { name: lang === "ko" ? pig.ko : pig.en }));
      AudioFX.squeeze();
    }
  }

  /* ================================================================ 목표 · 툴바 */
  function loadBest() {
    try {
      var v = parseInt(window.localStorage.getItem("dobbynote.colormatch.best") || "", 10);
      if (isFinite(v) && v >= 0 && v <= 100) { return v; }
    } catch (e) { /* 무시 */ }
    return null;
  }
  function saveBest(pct) {
    state.best = pct;
    try { window.localStorage.setItem("dobbynote.colormatch.best", String(pct)); } catch (e) { /* 무시 */ }
    paintBest();
  }
  function paintBest() {
    if (!el["cm-best"]) { return; }
    el["cm-best"].textContent = state.best === null ? "--" : state.best + "%";
  }

  function updateTargetUI() {
    var target = C.TARGETS[state.targetIndex];
    if (!target) { return; }
    el["cm-target-hex"].textContent = target.hex;
    el["cm-target-code"].textContent = target.hex;
    el["cm-target-swatch"].style.backgroundColor = target.hex;
    el["cm-round"].textContent = String(state.round);
  }

  function setMsg(text) {
    if (el["cm-msg"]) { el["cm-msg"].textContent = text; }
  }

  function paintTip() {
    if (!el["cm-tip"]) { return; }
    var list = TIPS[lang] || TIPS.ko;
    el["cm-tip"].textContent = list[state.tipIndex % list.length];
  }

  function clearField() {
    field.fill(0);
    undoStack = [];
    if (el["cm-undo"]) { el["cm-undo"].disabled = true; }
    autoSpot = 0;
    renderAll();
    updateLive();
  }

  function pickTarget() {
    var n = C.TARGETS.length;
    var idx = state.targetIndex;
    for (var tries = 0; tries < 8 && idx === state.targetIndex; tries += 1) {
      idx = Math.floor(Math.random() * n);
    }
    if (idx === state.targetIndex) { idx = (state.targetIndex + 1) % n; }
    state.targetIndex = idx;
  }

  function resetForTarget(announce) {
    pickTarget();
    state.round += 1;
    state.tipIndex = (state.tipIndex + 1 + Math.floor(Math.random() * 3)) % 100;
    clearField();
    updateTargetUI();
    paintTip();
    setMsg(announce ? t("msg.newTarget") : t("msg.idle"));
  }

  function retrySameTarget() {
    clearField();
    state.tipIndex += 1;
    paintTip();
    setMsg(t("msg.retry"));
  }

  /* ---------- 물감 튜브 버튼 ---------- */
  function buildTubes() {
    var box = el["cm-tubes"];
    if (!box) { return; }
    box.innerHTML = "";
    C.PIGMENTS.forEach(function (pig, i) {
      var c = new Array(P);
      for (var z = 0; z < P; z += 1) { c[z] = 0; }
      c[i] = pig.dose;
      var hex = pig.hex || C.mixHex(c);
      var b = document.createElement("button");
      b.type = "button";
      b.className = "cm-tube" + (i === state.selectedPig ? " is-on" : "");
      b.setAttribute("data-pig", String(i));
      b.setAttribute("data-hex", pig.hex);
      b.setAttribute("aria-pressed", i === state.selectedPig ? "true" : "false");
      b.innerHTML = '<span class="cm-tube-dot" aria-hidden="true"></span><span class="cm-tube-name"></span>';
      b.querySelector(".cm-tube-dot").style.backgroundColor = hex;
      b.querySelector(".cm-tube-name").textContent = lang === "ko" ? pig.ko : pig.en;
      b.addEventListener("click", function () { squeezeFromTube(i, b); });
      box.appendChild(b);
    });
  }

  function relabelTubes() {
    $$(".cm-tube", el["cm-tubes"]).forEach(function (b) {
      var i = parseInt(b.getAttribute("data-pig"), 10);
      var pig = C.PIGMENTS[i];
      if (pig) { b.querySelector(".cm-tube-name").textContent = lang === "ko" ? pig.ko : pig.en; }
    });
  }

  function selectTube(i) {
    state.selectedPig = i;
    $$(".cm-tube", el["cm-tubes"]).forEach(function (b) {
      var on = parseInt(b.getAttribute("data-pig"), 10) === i;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function squeezeFromTube(i, btn) {
    selectTube(i);
    var spot = AUTO_SPOTS[autoSpot % AUTO_SPOTS.length];
    autoSpot += 1;
    var px = spot[0] * N, py = spot[1] * N;
    pushUndo();
    var dirty = stampDollop(px, py, i, 1);
    renderRegion(dirty[0], dirty[1], dirty[2], dirty[3]);
    present();
    updateLive();
    var pig = C.PIGMENTS[i];
    setMsg(t("msg.squeezed", { name: lang === "ko" ? pig.ko : pig.en }));
    AudioFX.squeeze();
    if (btn) {
      btn.classList.remove("is-squeeze");
      void btn.offsetWidth;
      btn.classList.add("is-squeeze");
    }
  }

  /* ================================================================ 채점 결과 */
  function paintResult() {
    var r = state.result;
    if (!r) { return; }
    var tier = C.TIERS[r.tierIdx] || C.tierOf(r.pct);
    el["cm-result-pct"].textContent = r.pct + "%";
    el["cm-result-de"].textContent = t("result.de", { d: r.de.toFixed(3) });
    el["cm-result-tier"].textContent = tierLabel(tier);
    el["cm-result-chip"].classList.toggle("is-top", r.pct >= 94);
    el["cm-result-line"].textContent = tierLine(tier);
    el["cm-result-target"].style.backgroundColor = r.targetHex;
    el["cm-result-mine"].style.backgroundColor = r.myHex;
    el["cm-result-target-hex"].textContent = r.targetHex;
    el["cm-result-mine-hex"].textContent = r.myHex;
  }

  function openResult() {
    if (!el["cm-result"]) { return; }
    el["cm-result"].hidden = false;
    syncLock();
  }
  function closeResult() {
    if (el["cm-result"]) { el["cm-result"].hidden = true; }
    syncLock();
  }

  function doScore() {
    var target = C.TARGETS[state.targetIndex];
    var sc = sampleColor();
    if (!sc.touch) {
      setMsg(t("msg.empty"));
      el["cm-wrap"].classList.remove("cm-shake");
      void el["cm-wrap"].offsetWidth;
      el["cm-wrap"].classList.add("cm-shake");
      return;
    }
    var de = C.deltaE(sc.rgb, target.rgb);
    var raw = C.matchPercent(de);
    var pct = Math.round(raw);
    if (pct > 100) { pct = 100; }
    var tier = C.tierOf(pct);
    state.result = {
      game: "color", pct: pct, de: de, raw: raw,
      targetHex: target.hex, myHex: sc.hex,
      targetRgb: target.rgb.slice(), myRgb: sc.rgb.slice(),
      tierIdx: C.TIERS.indexOf(tier)
    };
    if (state.best === null || pct > state.best) { saveBest(pct); }
    paintResult();
    openResult();
    setMsg(t("msg.scored"));
    AudioFX.score(pct);
  }

  /* ================================================================ 공유 (PNG 카드 + 링크) */
  var Share = (function () {
    var W = 1080, H = 1350;
    var blob = null, hero = null, built = false;
    var modal = null, canvas = null, hintEl = null, urlEl = null, titleEl = null;

    function langShort() { return isEN() ? "en" : "ko"; }

    function urlOf(info) {
      var q = "?g=color&v=" + info.pct +
        "&t=" + String(info.targetHex || "").replace("#", "") +
        "&y=" + String(info.myHex || "").replace("#", "") +
        "&lang=" + langShort();
      return "https://dobbynote.com/share" + q;
    }
    function textOf(info) {
      var tier = C.TIERS[info.tierIdx] || C.tierOf(info.pct);
      return t("text.tpl", { p: info.pct, ico: tier.ico, tier: tierName(tier), th: info.targetHex, mh: info.myHex });
    }
    function fileName(info) { return "dobbynote-colormatch-" + info.pct + ".png"; }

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
      hero.onload = function () {
        if (built && modal && !modal.hidden && state.shareInfo) {
          try {
            draw(state.shareInfo);
            /* 도비 그림이 늦게 도착하면 카드가 새로 그려지므로, 미리 만든 PNG도 다시 만듭니다 */
            blob = null;
            toBlob(function (b) { if (b) { blob = b; } });
          } catch (e) { /* 무시 */ }
        }
      };
      hero.src = "/dobby-hero.png";
      return hero;
    }

    function rgbCss(rgb) { return "rgb(" + Math.round(rgb[0]) + "," + Math.round(rgb[1]) + "," + Math.round(rgb[2]) + ")"; }

    function draw(info) {
      var cv = canvas;
      if (!cv) { return null; }
      var g = null;
      try { g = cv.getContext("2d"); } catch (e) { g = null; }
      if (!g) { return null; }
      cv.width = W; cv.height = H;
      if (typeof g.fillText !== "function" || typeof g.createLinearGradient !== "function") { return cv; }
      var x, y, i;

      g.clearRect(0, 0, W, H);
      var bg = g.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#0a1226"); bg.addColorStop(.55, "#070a16"); bg.addColorStop(1, "#04050b");
      g.fillStyle = bg; g.fillRect(0, 0, W, H);

      var glow = g.createRadialGradient(W * .78, H * .22, 30, W * .78, H * .22, 600);
      glow.addColorStop(0, "rgba(0,240,255,.22)"); glow.addColorStop(1, "rgba(0,240,255,0)");
      g.fillStyle = glow; g.fillRect(0, 0, W, H);
      var glow2 = g.createRadialGradient(W * .16, H * .86, 20, W * .16, H * .86, 560);
      glow2.addColorStop(0, "rgba(255,46,136,.20)"); glow2.addColorStop(1, "rgba(255,46,136,0)");
      g.fillStyle = glow2; g.fillRect(0, 0, W, H);

      g.strokeStyle = "rgba(120,190,255,.10)"; g.lineWidth = 2;
      for (x = 0; x <= W; x += 90) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
      for (y = 0; y <= H; y += 90) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      g.fillStyle = "rgba(0,0,0,.16)";
      for (y = 0; y < H; y += 6) { g.fillRect(0, y, W, 2); }

      g.strokeStyle = "rgba(0,240,255,.55)"; g.lineWidth = 5;
      roundRect(g, 28, 28, W - 56, H - 56, 42); g.stroke();
      g.strokeStyle = "rgba(255,255,255,.09)"; g.lineWidth = 2;
      roundRect(g, 46, 46, W - 92, H - 92, 32); g.stroke();

      g.textAlign = "center"; g.textBaseline = "alphabetic";
      g.fillStyle = "rgba(230,240,255,.92)"; g.font = font(34, 900);
      g.fillText("DOBBY ARCADE", W / 2, 128);
      g.fillStyle = "rgba(0,240,255,.9)"; g.font = font(24, 700);
      g.fillText(t("card.sub"), W / 2, 170);

      g.fillStyle = "#dbe7fb"; g.font = font(46, 800);
      g.fillText("🎨 " + t("card.title"), W / 2, 244);

      /* 목표 vs 내 색 */
      var bw = 336, bh = 336, by = 300;
      var lx = 176, rx = 568; /* 상자 왼쪽 x */
      var boxes = [{ x: lx, hex: info.targetHex, rgb: info.targetRgb, label: t("card.target") },
                   { x: rx, hex: info.myHex, rgb: info.myRgb, label: t("card.mine") }];
      for (i = 0; i < boxes.length; i += 1) {
        var b = boxes[i];
        g.fillStyle = "rgba(180,205,235,.95)"; g.font = font(30, 800);
        g.fillText(b.label, b.x + bw / 2, by - 16);
        g.save();
        g.shadowColor = "rgba(0,240,255,.35)"; g.shadowBlur = 30;
        g.fillStyle = rgbCss(b.rgb);
        roundRect(g, b.x, by, bw, bh, 30); g.fill();
        g.restore();
        g.strokeStyle = "rgba(255,255,255,.42)"; g.lineWidth = 5;
        roundRect(g, b.x, by, bw, bh, 30); g.stroke();
        g.fillStyle = "rgba(220,235,255,.95)"; g.font = font(30, 800);
        g.fillText(b.hex, b.x + bw / 2, by + bh + 48);
      }
      g.fillStyle = "rgba(255,46,136,.95)"; g.font = font(40, 900);
      g.fillText("VS", W / 2, by + bh / 2 + 14);

      /* 일치율 */
      g.save();
      g.shadowColor = "rgba(0,240,255,.7)"; g.shadowBlur = 40;
      g.fillStyle = "#ffffff"; g.font = font(150, 900);
      g.fillText(info.pct + "%", W / 2, 846);
      g.restore();

      var tier = C.TIERS[info.tierIdx] || C.tierOf(info.pct);
      var label = tier.ico + " " + tierName(tier);
      g.font = font(48, 900);
      var tw = g.measureText(label).width;
      var cw = Math.min(W - 180, tw + 120), cx = (W - cw) / 2, cy = 878, ch = 96;
      var cg = g.createLinearGradient(cx, cy, cx + cw, cy + ch);
      cg.addColorStop(0, "rgba(0,240,255,.20)"); cg.addColorStop(1, "rgba(255,46,136,.20)");
      g.fillStyle = cg; roundRect(g, cx, cy, cw, ch, ch / 2); g.fill();
      g.strokeStyle = "rgba(0,240,255,.6)"; g.lineWidth = 3; roundRect(g, cx, cy, cw, ch, ch / 2); g.stroke();
      g.fillStyle = "#eaf4ff"; g.textBaseline = "middle";
      g.fillText(label, W / 2, cy + ch / 2 + 2);
      g.textBaseline = "alphabetic";

      g.fillStyle = "rgba(200,215,235,.94)"; g.font = font(30, 600);
      var lines = wrap(g, tierLine(tier), W - 200);
      for (i = 0; i < lines.length && i < 2; i += 1) { g.fillText(lines[i], W / 2, 1016 + i * 40); }

      /* 도비 */
      var img = loadHero();
      var artTop = lines.length > 1 ? 1078 : 1052;
      if (img && img.complete && img.naturalWidth) {
        var hh = 180, hw = Math.round(hh * (img.naturalWidth / img.naturalHeight));
        g.drawImage(img, Math.round((W - hw) / 2), artTop, hw, hh);
      } else {
        g.fillStyle = "rgba(255,255,255,.9)"; g.font = font(110, 900);
        g.fillText("🎨", W / 2, artTop + 130);
      }

      g.fillStyle = "#b6ff00"; g.font = font(46, 900);
      g.fillText("dobbynote.com/colormatch", W / 2, 1268);
      g.fillStyle = "rgba(150,170,200,.85)"; g.font = font(21, 600);
      g.fillText(t("card.credit"), W / 2, 1304);
      return cv;
    }

    function toBlob(cb) {
      var cv = canvas;
      if (!cv) { cb(null); return; }
      var done = false;
      function finish(b) { if (done) { return; } done = true; cb(b || null); }
      if (typeof cv.toBlob === "function") {
        try { cv.toBlob(function (b) { finish(b); }, "image/png"); } catch (e) { /* 아래 대기 */ }
      }
      window.setTimeout(function () { finish(null); }, 7000);
    }

    function ensureBlob(info, cb) {
      if (blob) { cb(blob); return; }
      if (!info || !canvas) { cb(null); return; }
      draw(info);
      toBlob(function (b) { if (b) { blob = b; } cb(b); });
    }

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

    function callShare(payload) {
      if (!(window.navigator && typeof navigator.share === "function")) { return Promise.resolve("unsupported"); }
      try {
        var p = navigator.share(payload);
        if (p && typeof p.then === "function") {
          return p.then(function () { return "shared"; }, function (err) {
            return (err && err.name === "AbortError") ? "aborted" : "failed";
          });
        }
        return Promise.resolve("shared");
      } catch (e) { return Promise.resolve("unsupported"); }
    }

    function setHint(text) { if (hintEl) { hintEl.textContent = text; } }

    function shareFailHint(status) {
      if (status === "aborted") { setHint(t("sh.aborted")); return; }
      if (status === "failed") { setHint(t("sh.failed")); return; }
    }

    function shareLink() {
      var info = state.shareInfo;
      if (!info) { return; }
      var txt = textOf(info);
      callShare({ title: txt, text: txt, url: urlOf(info) }).then(function (status) {
        if (status === "shared") {
          setHint(t("sh.sentLink"));
          toast("🔗", t("sh.linkTitle"), t("sh.linkText"));
          return;
        }
        if (status === "aborted" || status === "failed") { shareFailHint(status); return; }
        copy(urlOf(info)).then(function (ok) {
          setHint(ok ? t("sh.noSheetLink") : t("sh.copyFail"));
          toast("🔗", t("sh.copyLinkTitle"), ok ? t("sh.copyLinkText") : t("sh.copyFail"));
        });
      });
    }

    function saveInstead(b, info, mode) {
      if (download(b, info)) {
        setHint(mode === "image" ? t("sh.noFileShareSave") : t("sh.saved"));
        toast("💾", t("sh.saveTitle"), t("sh.saveText"));
        return true;
      }
      setHint(t("sh.saveFail"));
      toast("💾", t("sh.saveTitle"), t("sh.savedToast"));
      return false;
    }

    function shareImage() {
      var info = state.shareInfo;
      if (!info) { return; }
      ensureBlob(info, function (b) {
        var f = b ? fileOf(b, info) : null;
        var okFiles = false;
        if (f) {
          try { okFiles = canShareFiles() && navigator.canShare({ files: [f] }); } catch (e) { okFiles = false; }
        }
        if (!okFiles) { saveInstead(b, info, "image"); return; }
        callShare({ files: [f] }).then(function (status) {
          if (status === "shared") {
            setHint(t("sh.sentImage"));
            toast("🖼️", t("sh.imageTitle"), t("sh.imageText"));
            return;
          }
          if (status === "aborted" || status === "failed") { shareFailHint(status); return; }
          saveInstead(b, info, "image");
        });
      });
    }

    function saveImage() {
      var info = state.shareInfo;
      if (!info) { return; }
      ensureBlob(info, function (b) {
        if (b && download(b, info)) {
          setHint(t("sh.saved"));
          toast("💾", t("sh.saveTitle"), t("sh.saveText"));
          return;
        }
        setHint(t("sh.saveFail"));
        toast("💾", t("sh.saveTitle"), t("sh.savedToast"));
      });
    }

    function copyImage() {
      var info = state.shareInfo;
      if (!info) { return; }
      ensureBlob(info, function (b) {
        if (!b) { setHint(t("sh.copyImgFail")); return; }
        var ok = false;
        if (navigator.clipboard && typeof navigator.clipboard.write === "function" && typeof window.ClipboardItem === "function") {
          try {
            var item = new window.ClipboardItem({ "image/png": b });
            navigator.clipboard.write([item]).then(function () {
              setHint(t("sh.copiedImg"));
              toast("📋", t("sh.copyImgTitle"), t("sh.copyImgText"));
            }, function () {
              setHint(t("sh.copyImgFail"));
              toast("📋", t("sh.copyImgTitle"), t("sh.copyImgFailText"));
            });
            return;
          } catch (e) { ok = false; }
        }
        if (!ok) {
          setHint(t("sh.copyImgFail"));
          toast("📋", t("sh.copyImgTitle"), t("sh.copyImgFailText"));
        }
      });
    }

    function copyLink() {
      var info = state.shareInfo;
      if (!info) { return; }
      copy(urlOf(info)).then(function (ok) {
        setHint(ok ? t("sh.copiedLink") : t("sh.copyFail"));
        toast("🔗", t("sh.copyLinkTitle"), ok ? t("sh.copyLinkText") : t("sh.copyFail"));
      });
    }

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
      if (titleEl) { titleEl.textContent = t("sh.title"); }
      setBtn($("#cm-share-link"), t("sh.link"), t("sh.linkSub"));
      setBtn($("#cm-share-image"), t("sh.image"), t("sh.imageSub"));
      setBtn($("#cm-share-save"), t("sh.save"), "");
      setBtn($("#cm-share-copyimg"), t("sh.copyimg"), "");
      setBtn($("#cm-share-copylink"), t("sh.copylink"), "");
      setHint(t("sh.hint"));
    }

    function init() {
      if (built) { return; }
      built = true;
      modal = el["cm-share"];
      canvas = el["cm-share-canvas"];
      hintEl = el["cm-share-hint"];
      urlEl = el["cm-share-url"];
      titleEl = el["cm-share-title"];
      if (!modal) { return; }
      modal.addEventListener("click", function (e) { if (e.target === modal) { close(); } });
      el["cm-share-x"].addEventListener("click", function () { AudioFX.tap(); close(); });
      el["cm-share-link"].addEventListener("click", function () { AudioFX.tap(); shareLink(); });
      el["cm-share-image"].addEventListener("click", function () { AudioFX.tap(); shareImage(); });
      el["cm-share-save"].addEventListener("click", function () { AudioFX.tap(); saveImage(); });
      el["cm-share-copyimg"].addEventListener("click", function () { AudioFX.tap(); copyImage(); });
      el["cm-share-copylink"].addEventListener("click", function () { AudioFX.tap(); copyLink(); });
    }

    function open(info) {
      if (!info) { return; }
      init();
      if (!modal) { return; }
      state.shareInfo = info;
      blob = null;
      paintChrome();
      draw(info);
      if (urlEl) { urlEl.textContent = urlOf(info); }
      modal.hidden = false;
      syncLock();
      AudioFX.tap();
      toBlob(function (b) { if (b) { blob = b; } });
    }

    function close() {
      if (!modal || modal.hidden) { return; }
      modal.hidden = true;
      syncLock();
    }

    function relabel() {
      if (!modal) { return; }
      paintChrome();
      if (!modal.hidden && state.shareInfo) {
        if (urlEl) { urlEl.textContent = urlOf(state.shareInfo); }
        draw(state.shareInfo);
        blob = null;
        toBlob(function (b) { if (b) { blob = b; } });
      }
    }

    return { open: open, close: close, relabel: relabel, urlOf: urlOf, textOf: textOf, warm: loadHero };
  })();

  function syncLock() {
    var open = (el["cm-result"] && !el["cm-result"].hidden) || (el["cm-share"] && !el["cm-share"].hidden);
    document.body.classList.toggle("pz-lock", !!open);
  }

  /* ================================================================ /share 랜딩 */
  function parseIncoming() {
    var path = String(window.location && window.location.pathname || "/").replace(/\/+$/, "") || "/";
    if (path !== "/share") { return null; }
    var q = null;
    try { q = new window.URLSearchParams(window.location.search || ""); } catch (e) { return null; }
    if (q.get("g") !== "color") { return null; }
    var p = parseInt(q.get("v") || "", 10);
    if (!isFinite(p) || p < 0 || p > 100) { return null; }
    function hexOf(name) {
      var s = String(q.get(name) || "");
      return /^[0-9a-f]{6}$/i.test(s) ? "#" + s.toLowerCase() : null;
    }
    var th = hexOf("t"), mh = hexOf("y");
    if (!th || !mh) { return null; }
    var tier = C.tierOf(p);
    return {
      game: "color", pct: p, targetHex: th, myHex: mh,
      targetRgb: C.hexToRgb(th), myRgb: C.hexToRgb(mh),
      tierIdx: C.TIERS.indexOf(tier)
    };
  }

  function paintLanded() {
    if (!state.landed || !el["cm-landed"]) { return; }
    var info = state.landed;
    var tier = C.TIERS[info.tierIdx] || C.tierOf(info.pct);
    el["cm-landed-title"].textContent = t("landed.title");
    el["cm-landed-line"].textContent = t("landed.line", {
      th: info.targetHex, mh: info.myHex, p: info.pct, ico: tier.ico, tier: tierName(tier)
    });
    document.title = Share.textOf(info);
  }

  function showLanded() {
    var info = parseIncoming();
    if (!info) { return; }
    state.landed = info;
    if (el["cm-landed"]) { el["cm-landed"].hidden = false; }
    paintLanded();
  }

  /* ================================================================ 언어 적용 */
  function applyStatic() {
    document.documentElement.setAttribute("lang", lang);
    $$("[data-i18n]").forEach(function (node) {
      var key = node.getAttribute("data-i18n");
      if (D[lang] && D[lang][key] !== undefined) { node.innerHTML = D[lang][key]; }
    });
    $$("[data-i18n-aria]").forEach(function (node) {
      var key = node.getAttribute("data-i18n-aria");
      if (D[lang] && D[lang][key] !== undefined) { node.setAttribute("aria-label", D[lang][key]); }
    });
    $$("[data-i18n-title]").forEach(function (node) {
      var key = node.getAttribute("data-i18n-title");
      if (D[lang] && D[lang][key] !== undefined) { node.setAttribute("title", D[lang][key]); }
    });
    $$(".lang-btn").forEach(function (b) {
      var on = b.getAttribute("data-lang") === lang;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    var pg = PAGE[lang] || PAGE.ko;
    if (!state.landed) {
      document.title = pg.title;
      var desc = document.querySelector("meta[name='description']");
      var ogDesc = document.querySelector("meta[property='og:description']");
      var ogLocale = document.querySelector("meta[property='og:locale']");
      if (desc) { desc.setAttribute("content", pg.desc); }
      if (ogDesc) { ogDesc.setAttribute("content", pg.desc); }
      if (ogLocale) { ogLocale.setAttribute("content", isEN() ? "en_US" : "ko_KR"); }
    }
    paintSound();
  }

  function paintSound() {
    if (!el["sound-toggle"]) { return; }
    var on = AudioFX.isOn();
    el["sound-toggle"].setAttribute("aria-pressed", on ? "true" : "false");
    if (el["sound-label"]) { el["sound-label"].textContent = on ? t("sound.on") : t("sound.off"); }
  }

  function refreshDynamic() {
    relabelTubes();
    paintTip();
    paintBest();
    paintResult();
    Share.relabel();
    paintLanded();
    if (state.landed) { document.title = Share.textOf(state.landed); }
    else { document.title = (PAGE[lang] || PAGE.ko).title; }
    /* 점수 결과가 없을 때 기본 안내 문구도 새 언어로 */
    if (el["cm-result"] && el["cm-result"].hidden && el["cm-msg"]) {
      var cur = el["cm-msg"].textContent;
      var known = Object.keys(D.ko).map(function (k) { return D.ko[k]; }).concat(Object.keys(D.en).map(function (k) { return D.en[k]; }));
      if (known.indexOf(cur) !== -1 && cur === D.ko["msg.idle"]) { setMsg(t("msg.idle")); }
      else if (cur === D.en["msg.idle"]) { setMsg(t("msg.idle")); }
    }
    if (el["cm-share"] && el["cm-share-hint"]) {
      var hint = el["cm-share-hint"].textContent;
      if (hint === D.ko["sh.hint"] || hint === D.en["sh.hint"]) { el["cm-share-hint"].textContent = t("sh.hint"); }
    }
  }

  function setLang(next) {
    if (next !== "ko" && next !== "en") { return; }
    if (next === lang) { return; }
    lang = next;
    try { window.localStorage.setItem(LANG_KEY, lang); } catch (e) { /* 무시 */ }
    applyStatic();
    refreshDynamic();
  }

  /* ================================================================ 눈 (겨울 장식) */
  function snow() {
    var cv = el["snow"];
    if (!cv || !cv.getContext) { return; }
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) { return; }
    var g = cv.getContext("2d");
    var flakes = [], W = 0, H = 0, raf = null, last = 0;
    function makeFlake(anywhere) {
      var r = 0.7 + Math.random() * 2.1;
      return { x: Math.random() * W, y: anywhere ? Math.random() * H : -12, r: r,
        vy: 14 + r * 10 + Math.random() * 20, sway: 6 + Math.random() * 20,
        ph: Math.random() * Math.PI * 2, sp: 0.5 + Math.random() * 1.1, a: 0.3 + Math.random() * 0.55 };
    }
    function paint() {
      g.clearRect(0, 0, W, H);
      for (var i = 0; i < flakes.length; i += 1) {
        var f = flakes[i];
        g.beginPath(); g.fillStyle = "rgba(226,240,255," + f.a.toFixed(2) + ")";
        g.arc(f.x, f.y, f.r, 0, 6.2832); g.fill();
      }
    }
    function build() {
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      W = window.innerWidth; H = window.innerHeight;
      cv.width = Math.max(1, Math.round(W * dpr)); cv.height = Math.max(1, Math.round(H * dpr));
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.round(Math.min(90, Math.max(20, (W * H) / 22000)));
      flakes = [];
      for (var i = 0; i < n; i += 1) { flakes.push(makeFlake(true)); }
      paint();
    }
    function tick(ts) {
      raf = null;
      if (document.hidden) { return; }
      if (!last) { last = ts; }
      var dt = Math.min(0.05, (ts - last) / 1000);
      last = ts;
      var T = ts / 1000;
      for (var i = 0; i < flakes.length; i += 1) {
        var f = flakes[i];
        f.y += f.vy * dt;
        f.x += Math.sin(T * f.sp + f.ph) * f.sway * dt;
        if (f.y > H + 12 || f.x < -20 || f.x > W + 20) {
          var nf = makeFlake(false);
          f.x = Math.random() * W; f.y = nf.y; f.vy = nf.vy; f.sway = nf.sway; f.ph = nf.ph; f.sp = nf.sp;
        }
      }
      paint();
      raf = window.requestAnimationFrame(tick);
    }
    function start() { if (!raf) { last = 0; raf = window.requestAnimationFrame(tick); } }
    build(); start();
    window.addEventListener("resize", build);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) { start(); } });
  }

  /* ================================================================ 시작 */
  function bind() {
    el["cm-canvas"].addEventListener("pointerdown", onDown);
    el["cm-canvas"].addEventListener("pointermove", onMove);
    el["cm-canvas"].addEventListener("pointerup", onUp);
    el["cm-canvas"].addEventListener("pointercancel", function (e) {
      if (active && e.pointerId === active.id) { active = null; }
    });
    el["cm-canvas"].addEventListener("contextmenu", function (e) { e.preventDefault(); });

    el["cm-undo"].addEventListener("click", function () { AudioFX.tap(); doUndo(); });
    el["cm-half"].addEventListener("click", function () { doTossHalf(); });
    el["cm-clear"].addEventListener("click", function () {
      pushUndo();
      field.fill(0);
      undoStack = undoStack.slice(-1); /* 비우기도 되돌릴 수 있게 한 칸만 남김 */
      el["cm-undo"].disabled = false;
      renderAll(); updateLive(); setMsg(t("msg.cleared")); AudioFX.clear();
    });
    el["cm-new"].addEventListener("click", function () {
      AudioFX.tap(); closeResult(); resetForTarget(true);
    });
    el["cm-score"].addEventListener("click", function () { AudioFX.tap(); doScore(); });

    el["cm-result-x"].addEventListener("click", function () { AudioFX.tap(); closeResult(); });
    el["cm-result"].addEventListener("click", function (e) { if (e.target === el["cm-result"]) { closeResult(); } });
    el["cm-result-share"].addEventListener("click", function () {
      AudioFX.tap();
      if (state.result) { Share.open(state.result); }
    });
    el["cm-result-retry"].addEventListener("click", function () {
      AudioFX.tap(); closeResult(); retrySameTarget();
    });
    el["cm-result-new"].addEventListener("click", function () {
      AudioFX.tap(); closeResult(); resetForTarget(true);
    });

    el["cm-landed-x"].addEventListener("click", function () {
      el["cm-landed"].hidden = true;
    });

    el["sound-toggle"].addEventListener("click", function () {
      AudioFX.toggle();
      paintSound();
      AudioFX.tap();
    });

    $$(".lang-btn").forEach(function (b) {
      b.addEventListener("click", function (e) {
        e.preventDefault();
        setLang(b.getAttribute("data-lang"));
      });
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        if (el["cm-share"] && !el["cm-share"].hidden) { Share.close(); }
        else if (el["cm-result"] && !el["cm-result"].hidden) { closeResult(); }
      }
    });
  }

  function init() {
    grab();
    toastBox = el["toasts"];
    if (!el["cm-canvas"]) { return; }
    vctx = el["cm-canvas"].getContext("2d");

    state.best = loadBest();
    state.tipIndex = Math.floor(Math.random() * 6);

    applyStatic();
    buildTubes();
    bind();

    /* 첫 목표 색: 이전에 쓴 적 없는 색이 나오도록 */
    pickTarget();
    state.round = 1;
    clearField();
    updateTargetUI();
    paintBest();
    paintTip();
    setMsg(t("msg.idle"));
    showLanded();
    paintSound();
    Share.warm();
    snow();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

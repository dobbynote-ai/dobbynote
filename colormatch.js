/* 🎨 컬러매칭 (/colormatch) — 도비 아케이드 · 유리 비커 + 스포이드 자동 혼합 (2026-12-22g)
 *   맑은 물이 담긴 투명한 유리 비커(왼쪽)와 큼직한 목표 색 카드(오른쪽), 그 아래 9색 스포이드로 물감을
 *   한 방울씩 떨어뜨립니다. CRT 스캔라인 오버레이는 이 페이지에서 완전히 꺼 둡니다.
 *   · 물방울이 중력으로 떨어져 수면에 잔물결을 그리고, 물속으로 잉크 플룸이 소용돌이치며 퍼집니다.
 *   · 손으로 휘젓지 않아도 약 1.5~2.5초에 걸쳐 비커 속 물 전체가 Kubelka-Munk 최종 혼합 색으로 수렴합니다.
 *   · 비커를 드래그하면 유리 막대 파동이 일며 잉크가 더 빨리 섞입니다.
 *   · 색은 캔버스 픽셀이 아니라 비커에 넣은 9색 방울 양 벡터 conc[0..8]로 정확히 계산합니다
 *     (방울 벡터의 비율을 REF_CONC=2.0 으로 정규화 → mixRGB → OKLab ΔE).
 *   · 내 색은 플레이 중에는 보여 주지 않고 채점 결과 모달에서만 공개합니다.
 *   · 비교 뷰 좌우 순서는 게임 화면과 통일: 왼쪽 내 색 · VS · 오른쪽 목표 색 (결과 모달 · 공유 카드 PNG).
 *   · 결과는 1080×1350 PNG 카드 저장·복사·공유와 /share 링크로 나갑니다.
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
      "hero.eyebrow": "🎨 COLOR MATCH · 유리 비커 스포이드 자동 혼합",
      "hero.h1": "스포이드 한 방울로, <span class=\"neon\">목표 색</span>에 맞춰라",
      "hero.lede": "맑은 물이 담긴 투명한 유리 비커에 옐로우·골드·레드·마젠타·바이올렛·코발트·틸·화이트·블랙 아홉 스포이드로 물감을 한 방울씩 떨어뜨려요. 목표 색 카드는 비커 바로 오른쪽에 큼직하게, 9색 스포이드는 그 아래에 있어요. 방울은 수면에 잔물결을 그리고 물속으로 퍼지며 1.5~2.5초 만에 저절로 균일하게 섞입니다. 손으로 휘젓지 않아도 돼요(비커를 드래그하면 더 빨리!). 옐로우+틸은 선명한 초록, 옐로우+코발트는 모스 그린. 내 색은 채점할 때만 공개되고, 점수는 OKLab 색차(ΔE)로 잽니다. 동전은 안 받아요.",
      "landed.title": "공유받은 기록",
      "landed.line": "내 색 {mh} vs 목표 {th} · {p}% [{ico} {tier}]",
      "close": "닫기",
      "game.title": "🎨 컬러매칭",
      "game.canvasAria": "맑은 물이 담긴 유리 비커. 스포이드를 누르면 물감 방울이 떨어져 저절로 섞이고, 비커를 드래그하면 유리 막대로 휘저어 더 빨리 섞입니다.",
      "msg.idle": "스포이드를 눌러 물감 한 방울 떨어뜨려 보세요.",
      "msg.drop": "{name} 한 방울이 비커 위로 떨어져요…",
      "msg.landed": "{name} 한 방울이 물속으로 퍼지며 저절로 섞여요…",
      "msg.stir": "휘저었어요! 잉크가 소용돌이치며 더 빨리 섞여요.",
      "msg.empty": "아직 맑은 물이에요. 먼저 스포이드로 물감을 떨어뜨려 주세요.",
      "msg.undoEmpty": "되돌릴 동작이 없어요.",
      "msg.undone": "방금 떨어뜨린 방울을 되돌렸어요.",
      "msg.cleared": "비커를 맑은 물로 비웠어요.",
      "msg.half": "절반 따름 — 방울 총량 ×0.5, 이제 한 방울이 두 배로 세게!",
      "msg.halfEmpty": "따를 물감이 없어요. 스포이드로 먼저 물감을 떨어뜨려요.",
      "msg.retry": "비커를 맑은 물로 비웠어요. 같은 목표 색에 다시 도전!",
      "msg.newTarget": "새 목표 색이 나왔어요! 이번엔 어떤 색일까요?",
      "msg.scored": "채점 완료! 결과를 확인해 보세요.",
      "side.target": "목표 색",
      "side.score": "✅ 채점하기",
      "droppers.aria": "물감 스포이드",
      "action.undo": "↩ 되돌리기",
      "action.clear": "🧽 비우기",
      "action.new": "🎲 새 색상",
      "action.half": "½ 절반 따르기",
      "tip.label": "💡 팁",
      "how.title": "🎨 컬러매칭 — 노는 법",
      "how.lede": "맑은 물이 담긴 유리 비커에 9색 스포이드로 물감을 한 방울씩 떨어뜨리면, 잉크가 물속을 소용돌이치며 저절로 섞입니다. 섞을수록 어두워지고, 옐로우+틸은 초록이 돼요.",
      "how.1.t": "1. 스포이드로 한 방울",
      "how.1.p": "아래쪽 9색 스포이드를 누르면 비커 위로 물방울이 중력에 따라 뚝 떨어집니다. 수면에 닿는 순간 잔물결이 퍼지고 잉크가 물속으로 퍼져나가요.",
      "how.2.t": "2. 자동 혼합, 드래그로 휘젓기",
      "how.2.p": "손으로 휘젓지 않아도 약 1.5~2.5초에 걸쳐 비커 속 물 전체가 Kubelka-Munk 최종 혼합 색으로 부드럽고 균일하게 수렴합니다. 비커를 드래그하면 유리 막대 파동이 일며 잉크가 더 빨리 섞여요.",
      "how.3.t": "3. 감산혼합의 법칙",
      "how.3.p": "옐로우+틸=선명한 초록, 옐로우+코발트=모스 그린, 레드+골드=주황, 마젠타+코발트=보라. 화이트는 밝고 연하게, 블랙은 어둡게 만들고, 셋 이상 섞으면 탁해집니다.",
      "how.4.t": "4. 채점",
      "how.4.p": "스포이드로 떨어뜨린 9색 방울의 양(농도) 배합으로 최종 색을 정확히 계산하고, 목표 색과 OKLab ΔE로 비교해 일치율(%)과 유머 티어를 냅니다. 내 색 스와치와 HEX 코드는 채점 결과에서만 공개돼요. ½ 절반 따르기는 비율을 유지한 채 방울 총량을 절반(×0.5)으로 줄여 다음 한 방울이 두 배로 세게 작용하게 해요. 결과는 카드 PNG와 링크로 공유할 수 있어요.",
      "how.foot": "기록은 이 브라우저에만 저장됩니다. 사람 개인정보는 싣지 않습니다.",
      "foot.home": "← 도비 아케이드 홈으로",
      "foot.line": "🎨 컬러매칭 · 유리 비커·스포이드 자동 혼합 · Kubelka-Munk 감산혼합 · OKLab ΔE 채점",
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
      "text.tpl": "🎨 컬러매칭 {p}% [{ico} {tier}] — 내 색 {mh} · 목표 {th} · 도비 아케이드",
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
      "hero.eyebrow": "🎨 COLOR MATCH · GLASS BEAKER & DROPPER AUTO-MIX",
      "hero.h1": "One drop at a time — <span class=\"neon\">match the target</span>",
      "hero.lede": "Drop paint one drop at a time into clear water in a glass beaker with nine eyedroppers — yellow, gold, red, magenta, violet, cobalt, teal, white and black. The big target colour card sits right beside the beaker, with the nine droppers below it. Each drop ripples the surface and swirls into the water, mixing itself evenly in about 1.5–2.5 seconds. No stirring needed (drag on the beaker to stir faster!). Yellow plus teal turns vivid green, yellow plus cobalt makes moss green. Your mix is revealed only when you check it, scored by OKLab colour difference (ΔE). No coins accepted.",
      "landed.title": "Shared result",
      "landed.line": "My mix {mh} vs target {th} · {p}% [{ico} {tier}]",
      "close": "Close",
      "game.title": "🎨 Color Match",
      "game.canvasAria": "A clear glass beaker of water. Press a dropper below to drop paint in and it mixes on its own; drag on the beaker to stir with a glass rod and mix faster.",
      "msg.idle": "Tap a dropper to drop one drop of paint — it mixes in the water by itself.",
      "msg.drop": "One drop of {name} is falling into the beaker…",
      "msg.landed": "A drop of {name} spreads into the water and mixes by itself…",
      "msg.stir": "Stirred! The ink swirls and mixes faster.",
      "msg.empty": "Still clear water. Drop some paint with a dropper first.",
      "msg.undoEmpty": "Nothing to undo.",
      "msg.undone": "Undid the last drop.",
      "msg.cleared": "Rinsed with clear water.",
      "msg.half": "½ Poured off half — drops ×0.5; each new drop counts double.",
      "msg.halfEmpty": "No paint to pour off. Drop some paint first.",
      "msg.retry": "Rinsed with clear water. Give the same target another go!",
      "msg.newTarget": "A new target colour! What will you mix this time?",
      "msg.scored": "Scored! Have a look at your result.",
      "side.target": "Target color",
      "side.score": "✅ Check my match",
      "droppers.aria": "Paint droppers",
      "action.undo": "↩ Undo",
      "action.clear": "🧽 Clear",
      "action.new": "🎲 New color",
      "action.half": "½ Pour half",
      "tip.label": "💡 Tip",
      "how.title": "🎨 Color Match — how to play",
      "how.lede": "Drop paint one drop at a time from nine droppers into a clear glass beaker — the ink swirls through the water and mixes by itself. The more you mix, the darker it gets — and yellow plus teal makes green.",
      "how.1.t": "1. One drop from a dropper",
      "how.1.p": "Press one of the nine droppers below and a paint drop falls into the beaker under gravity. When it touches the water it ripples the surface and blooms into the water as ink.",
      "how.2.t": "2. Auto-mix, or drag to stir",
      "how.2.p": "Without any stirring, the whole beaker converges smoothly on the final Kubelka-Munk colour in about 1.5–2.5 seconds. Drag on the beaker to stir with a glass rod — ripples form and the ink mixes faster.",
      "how.3.t": "3. The rules of subtraction",
      "how.3.p": "Yellow + teal = vivid green, yellow + cobalt = moss green, red + gold = orange, magenta + cobalt = violet. White lightens; black darkens; three or more tend to go muddy.",
      "how.4.t": "4. Scoring",
      "how.4.p": "The final colour is calculated exactly from how many drops of each of the nine paints went in, then compared with the target in OKLab ΔE for a match % and a joke tier. Your mix swatch and HEX code appear only on the result. ½ Pour half keeps the ratio and halves the total drops (×0.5), so each following drop counts twice as much. Share the result as a card PNG or a link.",
      "how.foot": "Records stay in this browser only. No personal data is published.",
      "foot.home": "← Back to Dobby Arcade",
      "foot.line": "🎨 Color Match · glass beaker & dropper auto-mix · Kubelka-Munk subtractive mixing · OKLab ΔE scoring",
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
      "text.tpl": "🎨 Color Match {p}% [{ico} {tier}] — my mix {mh} · target {th} · Dobby Arcade",
      "pct": "{p}%"
    }
  };

  var TIPS = {
    ko: [
      "스포이드를 누르면 물감 한 방울이 떨어져 수면에 잔물결을 그리고 물속으로 퍼집니다.",
      "옐로우 + 틸 = 선명한 초록, 옐로우 + 코발트 = 모스 그린. 한 방울씩 떨어뜨려 보세요.",
      "화이트는 색을 밝고 연하게, 블랙은 어둡게 만듭니다. 한 방울의 무게가 꽤 커요!",
      "손으로 휘젓지 않아도 1.5~2.5초면 비커 전체가 최종 혼합 색으로 균일해집니다.",
      "비커를 드래그하면 유리 막대로 휘젓는 파동이 생기고 잉크가 더 빨리 섞여요.",
      "내 색은 채점하기를 누를 때만 공개됩니다. 눈으로 보고 방울을 더해 보세요.",
      "½ 절반 따르기는 비율을 유지한 채 방울 총량만 ×0.5로 줄여요. 다음 한 방울이 두 배로 세게 작용합니다.",
      "되돌리기는 방금 떨어뜨린 방울을 통째로 되돌립니다. 실수해도 괜찮아요."
    ],
    en: [
      "Press a dropper and a drop falls into the water, ripples the surface and blooms into ink.",
      "Yellow + teal = vivid green, yellow + cobalt = moss green. Add one drop at a time.",
      "White makes a colour lighter and paler; black makes it darker. One drop goes a long way!",
      "Leave it alone and the whole beaker becomes the final mixed colour in about 1.5–2.5 seconds.",
      "Drag on the beaker to stir with a glass rod — ripples form and the ink mixes faster.",
      "Your mix is revealed only when you press Check my match. Add drops by eye.",
      "½ Pour half keeps the ratio and halves the total drops (×0.5) — each following drop moves the mix twice as far.",
      "Undo reverts your last drop. Mistakes are fine."
    ]
  };

  var PAGE = {
    ko: {
      title: "🎨 컬러매칭 — 스포이드로 물감을 떨어뜨려 목표 색 맞히기 · 도비 아케이드",
      desc: "맑은 물이 담긴 유리 비커에 9색 스포이드로 물감을 한 방울씩 떨어뜨리면 저절로 섞여 목표 색에 도전하는 무료 컬러매칭 게임. 물방울 낙하·잔물결·잉크 확산과 자동 혼합, Kubelka-Munk 감산혼합(옐로우+틸은 선명한 초록, 옐로우+코발트는 모스 그린), OKLab 색차(ΔE) 채점, 내 색은 채점할 때만 공개합니다. 도비 아케이드."
    },
    en: {
      title: "🎨 Color Match — drop paint into a glass beaker to hit the target · Dobby Arcade",
      desc: "A free colour-matching game: drop paint one drop at a time from nine droppers into clear water in a glass beaker and watch it auto-mix into the target colour. Drops fall, ripple the surface and bloom into ink; real Kubelka-Munk subtractive mixing turns yellow plus teal into vivid green and yellow plus cobalt into moss green, scored with OKLab ΔE."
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
  function pigName(i) {
    var pig = C.PIGMENTS[i];
    if (!pig) { return ""; }
    return lang === "ko" ? pig.ko : pig.en;
  }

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
      drop: function () { tone(880, 0.06, { to: 420, type: "sine", vol: 0.05 }); },
      bloop: function (pig) {
        tone(300 + (pig % 5) * 26, 0.09, { to: 540 + (pig % 5) * 26, type: "sine", vol: 0.055 });
        tone(190, 0.12, { to: 130, type: "triangle", vol: 0.03, delay: 0.03 });
      },
      toss: function () { tone(340, 0.16, { to: 150, type: "sine", vol: 0.05 }); },
      stir: function () { tone(520, 0.04, { to: 380, type: "sine", vol: 0.025 }); },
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
      "cm-canvas", "cm-beaker-wrap", "cm-target-hex", "cm-target-swatch",
      "cm-best", "cm-round", "cm-droppers",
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

  /* ================================================================ 비커 모델 (방울 벡터) */
  var P = C.PIGMENTS.length;             /* 물감 9색 */
  var MAX_UNDO = 30;
  var conc = new Array(P);               /* 방울 양 벡터: 한 방울 = 1.0 */
  for (var ci0 = 0; ci0 < P; ci0 += 1) { conc[ci0] = 0; }
  var history = [];                      /* 되돌리기 스택 (conc 스냅샷) */

  var droplets = [];                     /* 떨어지는 물방울 {pig,x,y,y0,vy,t} */
  var particles = [];                    /* 물속 잉크 플룸 입자 */
  var ripples = [];                      /* 수면 잔물결 {x,age,dur,amp,phase} */
  var bubbles = [];                      /* 미세 기포 */
  var stir = null;                       /* 드래그 휘젓기 상태 */
  var rod = { x: 0, y: 0, alpha: 0 };    /* 유리 막대 표시 */
  var blobSprites = [];                  /* 물감별 잉크 블롭 스프라이트 */

  var anim = {
    level: 0.68, levelTo: 0.68,          /* 수위 (0~1) */
    tint: 0,                             /* 물에 든 색 농도(alpha) 0=맑은 물 */
    display: [255, 255, 255],            /* 화면에 그리는 현재 혼합 색 (자동 혼합 보간) */
    mix: null,                           /* {fromRGB,toRGB,fromTint,toTint,t,dur} */
    toss: null,                          /* ½ 절반 따르기 수위 출렁임 {t,dur} */
    stirBoost: 0                         /* 휘젓기 속도 부스트 */
  };

  var view = { w: 0, h: 0, dpr: 1 };
  var vctx = null;
  var lastTs = 0;
  var nowSec = 0;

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

  function smooth(x) { return x <= 0 ? 0 : (x >= 1 ? 1 : x * x * (3 - 2 * x)); }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  function totalConc() {
    var s = 0;
    for (var k = 0; k < P; k += 1) { s += conc[k]; }
    return s;
  }
  /* 방울 벡터의 '비율'을 REF_CONC(2.0)로 정규화 → 한 방울=2.0, 두 색 1:1 이면 1.0씩.
     옐로우+틸 = #00bb29, 옐로우+코발트 = #4e7942 (9색 팔레트 이전 모델과 동일한 기준). */
  function normalizedConc() {
    var s = totalConc(), out = new Array(P), k = s > 0 ? C.REF_CONC / s : 0;
    for (var i = 0; i < P; i += 1) { out[i] = conc[i] * k; }
    return out;
  }
  function mixRGBNow() { return C.mixRGB(normalizedConc()); }

  function sampleColor() {
    if (totalConc() <= 1e-9) {
      return { rgb: [255, 255, 255], hex: "#ffffff", touch: false };
    }
    var rgb = mixRGBNow();
    return { rgb: rgb, hex: C.rgbToHex(rgb), touch: true };
  }

  /* ---------- 잉크 블롭 스프라이트 (radial gradient 1장을 물감별로 미리 그려 둔다) ---------- */
  function makeBlobSprite(hex) {
    var cv = document.createElement("canvas");
    cv.width = 96; cv.height = 96;
    var g = cv.getContext("2d");
    if (!g) { return cv; }
    var rgb = C.hexToRgb(hex) || [255, 255, 255];
    var gr = g.createRadialGradient(48, 48, 0, 48, 48, 48);
    gr.addColorStop(0, "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ",0.95)");
    gr.addColorStop(0.42, "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ",0.60)");
    gr.addColorStop(0.78, "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ",0.18)");
    gr.addColorStop(1, "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ",0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 96, 96);
    return cv;
  }

  /* ---------- 비커 기하 (캔버스 CSS px 기준) ---------- */
  function geom() {
    var w = view.w, h = view.h;
    var cx = w / 2;
    var rimY = h * 0.205;
    var botY = h * 0.935;
    var topHalf = w * 0.295;
    var botHalf = w * 0.250;
    var rimRY = w * 0.052;
    var wallT = Math.max(1.6, w * 0.008);
    var innerTop = rimY + rimRY * 0.55;
    var innerH = botY - innerTop;
    var corner = botHalf * 0.55;
    return {
      w: w, h: h, cx: cx, rimY: rimY, botY: botY,
      topHalf: topHalf, botHalf: botHalf, rimRY: rimRY, wallT: wallT,
      innerTop: innerTop, innerH: innerH, corner: corner
    };
  }
  function halfAtY(g, y) {
    var tt = (y - g.rimY) / (g.botY - g.rimY);
    if (tt < 0) { tt = 0; } else if (tt > 1) { tt = 1; }
    return g.topHalf + (g.botHalf - g.topHalf) * tt;
  }
  function levelNow(g) {
    var base = anim.level;
    if (!anim.toss) { return base; }
    var k = anim.toss.t / anim.toss.dur;
    if (k <= 0.34) { return base * (1 - 0.58 * smooth(k / 0.34)); }
    return base * (0.42 + 0.58 * smooth((k - 0.34) / 0.66));
  }
  function surfaceBaseY(g, level) { return g.botY - level * g.innerH; }

  /* 수면 높이 (잔물결·출렁임·기본 파동) */
  function surfaceY(g, x, t, level) {
    var y0 = surfaceBaseY(g, level);
    var rel = (x - g.cx) / g.topHalf;
    var y = y0;
    y += Math.sin(rel * 2.3 + t * 1.55) * g.h * 0.0024;
    y += Math.sin(rel * 4.9 - t * 2.05 + 1.3) * g.h * 0.0013;
    if (anim.toss) {
      var k = anim.toss.t / anim.toss.dur;
      var env = Math.exp(-k * 2.8) * Math.sin(k * Math.PI * 5 + 0.3);
      y += rel * env * g.h * 0.030;
    }
    for (var i = 0; i < ripples.length; i += 1) {
      var rp = ripples[i];
      if (rp.age < 0) { continue; }
      var dx = x - rp.x;
      var spread = g.topHalf * (0.30 + rp.age * 0.55);
      var fall = Math.exp(-(dx * dx) / (spread * spread));
      var envR = Math.max(0, 1 - rp.age / rp.dur);
      y += Math.cos(dx * 0.10 - rp.phase - rp.age * 16) * rp.amp * fall * envR * envR;
    }
    return y;
  }

  /* 비커 안쪽(물 영역) 경로 */
  function traceInner(g, level, t, full) {
    var ctx = vctx;
    var yS = surfaceBaseY(g, level);
    var hw = halfAtY(g, yS);
    var i, x;
    ctx.beginPath();
    if (full) {
      var hwT = halfAtY(g, g.rimY);
      ctx.moveTo(g.cx - hwT, g.rimY);
      ctx.lineTo(g.cx + hwT, g.rimY);
    } else {
      x = g.cx - hw;
      ctx.moveTo(x, surfaceY(g, x, t, level));
      for (i = 1; i <= 30; i += 1) {
        x = g.cx - hw + (2 * hw) * i / 30;
        ctx.lineTo(x, surfaceY(g, x, t, level));
      }
    }
    var ys = g.botY - g.corner;
    var hwr = halfAtY(g, ys);
    ctx.lineTo(g.cx + hwr, ys);
    ctx.quadraticCurveTo(g.cx + hwr, g.botY, g.cx + hwr - g.corner * 0.78, g.botY);
    ctx.lineTo(g.cx - hwr + g.corner * 0.78, g.botY);
    ctx.quadraticCurveTo(g.cx - hwr, g.botY, g.cx - hwr, ys);
    ctx.lineTo(g.cx - hw, yS);
    ctx.closePath();
  }
  function traceInnerBody(g) {
    var ctx = vctx;
    var ys = g.botY - g.corner;
    var hwT = halfAtY(g, g.rimY);
    var hwr = halfAtY(g, ys);
    ctx.beginPath();
    ctx.moveTo(g.cx - hwT, g.rimY);
    ctx.lineTo(g.cx + hwT, g.rimY);
    ctx.lineTo(g.cx + hwr, ys);
    ctx.quadraticCurveTo(g.cx + hwr, g.botY, g.cx + hwr - g.corner * 0.78, g.botY);
    ctx.lineTo(g.cx - hwr + g.corner * 0.78, g.botY);
    ctx.quadraticCurveTo(g.cx - hwr, g.botY, g.cx - hwr, ys);
    ctx.closePath();
  }
  function traceOuter(g) {
    var ctx = vctx;
    var ys = g.botY - g.corner;
    var half = g.wallT * 0.5;
    var topHalf = halfAtY(g, g.rimY) + half;
    var hwr = halfAtY(g, ys) + half;
    var bot = g.botY + half;
    ctx.beginPath();
    ctx.moveTo(g.cx - topHalf, g.rimY);
    ctx.lineTo(g.cx - hwr, ys);
    ctx.quadraticCurveTo(g.cx - hwr, bot, g.cx - hwr + g.corner * 0.78, bot);
    ctx.lineTo(g.cx + hwr - g.corner * 0.78, bot);
    ctx.quadraticCurveTo(g.cx + hwr, bot, g.cx + hwr, ys);
    ctx.lineTo(g.cx + topHalf, g.rimY);
  }
  function roundRectPath(ctx, x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    if (typeof ctx.roundRect === "function") { ctx.roundRect(x, y, w, h, rr); return; }
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y); ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr); ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr); ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  /* ---------- 그리기: 배경 ---------- */
  function drawBackdrop(g) {
    var ctx = vctx;
    // 비커 뒤 은은한 청록 빛기둥
    var beam = ctx.createLinearGradient(g.cx - g.w * 0.42, 0, g.cx + g.w * 0.42, 0);
    beam.addColorStop(0, "rgba(0,220,255,0)");
    beam.addColorStop(0.5, "rgba(0,220,255,0.085)");
    beam.addColorStop(1, "rgba(0,220,255,0)");
    ctx.fillStyle = beam;
    ctx.fillRect(g.cx - g.w * 0.42, g.h * 0.08, g.w * 0.84, g.h * 0.84);
    // 바닥 청록 글로우
    var gr = ctx.createRadialGradient(g.cx, g.botY + g.h * 0.012, g.w * 0.04, g.cx, g.botY + g.h * 0.012, g.w * 0.50);
    gr.addColorStop(0, "rgba(0,200,255,0.20)");
    gr.addColorStop(0.55, "rgba(0,140,255,0.06)");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = gr;
    ctx.fillRect(0, g.botY - g.h * 0.12, g.w, g.h * 0.24);
    // 바닥 그림자 타원
    ctx.beginPath();
    ctx.ellipse(g.cx, g.botY + g.h * 0.014, g.w * 0.32, g.h * 0.020, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0,0,0,0.42)";
    ctx.fill();
  }

  /* ---------- 그리기: 유리 뒤벽 ---------- */
  function drawGlassBack(g) {
    var ctx = vctx;
    traceInnerBody(g);
    ctx.fillStyle = "rgba(140,210,255,0.055)";
    ctx.fill();
  }

  /* ---------- 그리기: 물 ---------- */
  function drawWater(g, t, level) {
    var ctx = vctx;
    var alpha = clamp(anim.tint, 0, 1);
    var yS = surfaceBaseY(g, level);
    var waterH = g.botY - yS;
    ctx.save();
    traceInner(g, level, t, false);
    ctx.clip();

    /* 1) 색이 든 물 — 혼합 색으로 채운다. 가운데 색은 정확히 이 RGB. */
    if (alpha > 0.001) {
      var c = anim.display;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "rgb(" + Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]) + ")";
      ctx.fillRect(0, 0, g.w, g.h);
      ctx.globalAlpha = 1;
    }
    /* 2) 맑은 물 — 초기 빈 비커의 반투명 물빛 그라데이션 */
    if (alpha < 0.999) {
      var keep = 1 - alpha;
      var wg = ctx.createLinearGradient(0, yS, 0, g.botY);
      wg.addColorStop(0, "rgba(150,228,255," + (0.20 * keep).toFixed(3) + ")");
      wg.addColorStop(0.5, "rgba(90,190,250," + (0.13 * keep).toFixed(3) + ")");
      wg.addColorStop(1, "rgba(40,120,220," + (0.17 * keep).toFixed(3) + ")");
      ctx.fillStyle = wg;
      ctx.fillRect(0, 0, g.w, g.h);
    }

    /* 3) 깊이감 — 위쪽 반짝임(수면 아래 16%)과 바닥 어둠(아래 16%)만. 가운데는 손대지 않는다. */
    var topG = ctx.createLinearGradient(0, yS, 0, yS + waterH * 0.16);
    topG.addColorStop(0, "rgba(255,255,255,0.15)");
    topG.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = topG;
    ctx.fillRect(0, yS, g.w, waterH * 0.16);
    var botG = ctx.createLinearGradient(0, g.botY - waterH * 0.16, 0, g.botY);
    botG.addColorStop(0, "rgba(0,0,0,0)");
    botG.addColorStop(1, "rgba(0,0,0,0.26)");
    ctx.fillStyle = botG;
    ctx.fillRect(0, g.botY - waterH * 0.16, g.w, waterH * 0.16);

    /* 4) 벽 쪽 유리 반사 띠 (왼쪽·오른쪽 가장자리만) */
    var hwS = halfAtY(g, yS);
    var lx = g.cx - hwS + g.wallT * 1.6;
    var streak = ctx.createLinearGradient(lx, 0, lx + g.w * 0.085, 0);
    streak.addColorStop(0, "rgba(255,255,255,0.20)");
    streak.addColorStop(0.55, "rgba(255,255,255,0.07)");
    streak.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = streak;
    ctx.fillRect(lx, yS + g.h * 0.01, g.w * 0.085, waterH);
    var rx = g.cx + hwS - g.wallT * 1.2;
    var streakR = ctx.createLinearGradient(rx, 0, rx - g.w * 0.028, 0);
    streakR.addColorStop(0, "rgba(255,255,255,0.16)");
    streakR.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = streakR;
    ctx.fillRect(rx - g.w * 0.028, yS + g.h * 0.01, g.w * 0.028, waterH);

    /* 5) 잉크 플룸 입자 */
    if (anim.mix && particles.length) { drawParticles(g); }

    /* 6) 수면 평면(옅은 타원)과 찰랑이는 물결 크레스트 */
    ctx.beginPath();
    ctx.ellipse(g.cx, yS, hwS * 0.98, g.w * 0.016, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.055)";
    ctx.fill();

    ctx.beginPath();
    var i, x, y;
    for (i = 0; i <= 30; i += 1) {
      x = g.cx - hwS + (2 * hwS) * i / 30;
      y = surfaceY(g, x, t, level);
      if (i === 0) { ctx.moveTo(x, y); } else { ctx.lineTo(x, y); }
    }
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = Math.max(4, g.w * 0.015);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.66)";
    ctx.lineWidth = Math.max(1.2, g.w * 0.0035);
    ctx.stroke();

    ctx.restore();
  }

  function drawParticles(g) {
    var ctx = vctx;
    var prog = anim.mix ? Math.min(1, anim.mix.t / anim.mix.dur) : 1;
    var fade = 1 - smooth(prog);
    if (fade <= 0.01) { return; }
    ctx.save();
    for (var i = 0; i < particles.length; i += 1) {
      var p = particles[i];
      var life = Math.max(0, 1 - p.age / p.dur);
      var a = p.alpha * Math.pow(life, 1.25) * fade;
      if (a <= 0.004) { continue; }
      var r = Math.max(1, p.r);
      ctx.globalAlpha = Math.min(1, a);
      ctx.drawImage(blobSprites[p.pig], p.x - r, p.y - r, r * 2, r * 2);
    }
    ctx.restore();
  }

  /* ---------- 그리기: 눈금선 (mL) ---------- */
  function drawTicks(g) {
    var ctx = vctx;
    var fs = Math.max(8.5, g.w * 0.026);
    ctx.save();
    ctx.font = "700 " + fs.toFixed(1) + 'px "DungGeunMo","Press Start 2P",ui-monospace,monospace';
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    var topY = g.rimY + g.rimRY * 0.7;
    var span = g.botY - topY;
    var v, y, hw, xWall, major, len;
    for (v = 50; v <= 550; v += 50) {
      y = g.botY - (v / 600) * span;
      if (y < topY + 4) { continue; }
      hw = halfAtY(g, y);
      xWall = g.cx + hw - g.wallT * 1.4;
      major = (v % 100 === 0);
      len = g.w * (major ? 0.050 : 0.026);
      ctx.strokeStyle = major ? "rgba(235,248,255,0.60)" : "rgba(235,248,255,0.28)";
      ctx.lineWidth = major ? Math.max(1.3, g.w * 0.0032) : 1;
      ctx.beginPath();
      ctx.moveTo(xWall, y);
      ctx.lineTo(xWall - len, y);
      ctx.stroke();
      if (major) {
        ctx.fillStyle = "rgba(235,248,255,0.60)";
        ctx.fillText(String(v), xWall - len - g.w * 0.008, y + 0.5);
      }
    }
    var yMl = g.botY - (590 / 600) * span;
    ctx.fillStyle = "rgba(235,248,255,0.55)";
    ctx.fillText("mL", g.cx + halfAtY(g, yMl) - g.w * 0.014, Math.max(topY + fs * 0.6, yMl));
    ctx.restore();
  }

  /* ---------- 그리기: 유리 앞면 (림·하이라이트·주둥이·바닥) ---------- */
  function drawGlassFront(g) {
    var ctx = vctx;
    ctx.save();

    /* 바깥 유리 외곽선 */
    traceOuter(g);
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(190,236,255,0.72)";
    ctx.lineWidth = Math.max(1.5, g.w * 0.0042);
    ctx.shadowColor = "rgba(0,220,255,0.55)";
    ctx.shadowBlur = g.w * 0.03;
    ctx.stroke();
    ctx.shadowBlur = 0;

    /* 안쪽 유리 두께선 */
    traceInnerBody(g);
    ctx.strokeStyle = "rgba(150,215,255,0.28)";
    ctx.lineWidth = 1;
    ctx.stroke();

    /* 윗면 입구(타원 림) */
    var rimRX = g.topHalf + g.wallT * 0.9;
    ctx.beginPath();
    ctx.ellipse(g.cx, g.rimY, rimRX, g.rimRY, 0, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(205,243,255,0.85)";
    ctx.lineWidth = Math.max(1.8, g.w * 0.005);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(g.cx, g.rimY, g.topHalf - g.wallT * 0.4, g.rimRY * 0.84, 0, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(160,220,255,0.35)";
    ctx.lineWidth = 1;
    ctx.stroke();
    /* 림 앞쪽 굵은 하이라이트 호 */
    ctx.beginPath();
    ctx.ellipse(g.cx, g.rimY, rimRX, g.rimRY, 0, 0.16, Math.PI - 0.16);
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = Math.max(1.4, g.w * 0.004);
    ctx.stroke();

    /* 주둥이(스파우트) — 오른쪽 림 */
    ctx.beginPath();
    ctx.moveTo(g.cx + rimRX - g.w * 0.006, g.rimY - g.rimRY * 0.55);
    ctx.quadraticCurveTo(g.cx + rimRX + g.w * 0.055, g.rimY - g.rimRY * 1.05, g.cx + rimRX + g.w * 0.062, g.rimY - g.rimRY * 0.15);
    ctx.quadraticCurveTo(g.cx + rimRX + g.w * 0.016, g.rimY + g.rimRY * 0.25, g.cx + rimRX - g.w * 0.006, g.rimY + g.rimRY * 0.30);
    ctx.strokeStyle = "rgba(205,243,255,0.80)";
    ctx.lineWidth = Math.max(1.6, g.w * 0.0045);
    ctx.stroke();

    /* 왼쪽 벽 긴 반사광 + 오른쪽 벽 얇은 반사광 (안쪽 몸체에만 클립) */
    ctx.save();
    traceInnerBody(g);
    ctx.clip();
    var xs = g.cx - g.topHalf + g.wallT * 2;
    var sg = ctx.createLinearGradient(xs, 0, xs + g.w * 0.075, 0);
    sg.addColorStop(0, "rgba(255,255,255,0)");
    sg.addColorStop(0.35, "rgba(255,255,255,0.26)");
    sg.addColorStop(0.6, "rgba(255,255,255,0.10)");
    sg.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = sg;
    ctx.fillRect(xs - 2, g.rimY + g.rimRY * 0.5, g.w * 0.08, g.botY - g.rimY - g.rimRY * 0.5);
    var xr = g.cx + g.topHalf - g.wallT * 1.2;
    var sgr = ctx.createLinearGradient(xr, 0, xr - g.w * 0.03, 0);
    sgr.addColorStop(0, "rgba(255,255,255,0.22)");
    sgr.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = sgr;
    ctx.fillRect(xr - g.w * 0.03, g.rimY + g.rimRY * 0.5, g.w * 0.03, g.botY - g.rimY - g.rimRY * 0.5);
    ctx.restore();

    /* 바닥 유리 두께 하이라이트 */
    var ys = g.botY - g.corner;
    var hwr = halfAtY(g, ys);
    ctx.beginPath();
    ctx.moveTo(g.cx - hwr + g.corner * 0.2, g.botY - g.wallT * 0.6);
    ctx.quadraticCurveTo(g.cx - hwr * 0.4, g.botY - g.wallT * 2.2, g.cx, g.botY - g.wallT * 2.2);
    ctx.quadraticCurveTo(g.cx + hwr * 0.4, g.botY - g.wallT * 2.2, g.cx + hwr - g.corner * 0.2, g.botY - g.wallT * 0.6);
    ctx.strokeStyle = "rgba(200,240,255,0.35)";
    ctx.lineWidth = Math.max(1.2, g.w * 0.0035);
    ctx.stroke();

    ctx.restore();
  }

  /* ---------- 그리기: 기포 · 유리 막대 · 물방울 ---------- */
  function drawBubbles(g) {
    var ctx = vctx;
    for (var i = 0; i < bubbles.length; i += 1) {
      var b = bubbles[i];
      var k = b.age / b.dur;
      var a = 0.42 * (1 - k);
      if (a <= 0.01) { continue; }
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255,255,255," + a.toFixed(3) + ")";
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
  }

  function drawRod(g) {
    if (rod.alpha <= 0.01) { return; }
    var ctx = vctx;
    var x1 = rod.x, y1 = rod.y;
    var x0 = x1 - g.topHalf * 0.34, y0 = g.rimY - g.h * 0.06;
    var a = rod.alpha;
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(210,242,255," + (0.30 * a).toFixed(3) + ")";
    ctx.lineWidth = Math.max(5, g.w * 0.022);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255," + (0.55 * a).toFixed(3) + ")";
    ctx.lineWidth = Math.max(1.2, g.w * 0.004);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.beginPath();
    ctx.arc(x1, y1, Math.max(3, g.w * 0.012), 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255," + (0.35 * a).toFixed(3) + ")";
    ctx.fill();
    ctx.restore();
  }

  function drawDroplets(g) {
    var ctx = vctx;
    for (var i = 0; i < droplets.length; i += 1) {
      var d = droplets[i];
      var pig = C.PIGMENTS[d.pig];
      var r = Math.max(3.2, g.w * 0.026);
      /* 스포이드 끝(노즐) */
      ctx.save();
      ctx.fillStyle = "rgba(185,230,255,0.22)";
      ctx.strokeStyle = "rgba(205,243,255,0.55)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      roundRectPath(ctx, d.x - r * 0.85, d.y0 - r * 4.4, r * 1.7, r * 4.4, r * 0.7);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      roundRectPath(ctx, d.x - r * 0.42, d.y0 - r * 3.6, r * 0.84, r * 3.4, r * 0.4);
      ctx.fillStyle = pig.hex;
      ctx.fill();
      ctx.restore();

      /* 눈물방울 — 낙하 속도에 따라 살짝 늘어난다 */
      var stretch = 1 + Math.min(0.9, (d.vy || 0) / 1700);
      var ry = r * 1.15 * stretch;
      var rx = r * 0.92 / Math.sqrt(stretch);
      var px = d.x, py = d.y;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(px, py - ry * 1.85);
      ctx.bezierCurveTo(px + rx * 1.25, py - ry * 0.35, px + rx, py + ry, px, py + ry);
      ctx.bezierCurveTo(px - rx, py + ry, px - rx * 1.25, py - ry * 0.35, px, py - ry * 1.85);
      ctx.closePath();
      ctx.fillStyle = pig.hex;
      ctx.shadowColor = pig.hex;
      ctx.shadowBlur = r * 0.9;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.ellipse(px - rx * 0.30, py - ry * 0.10, rx * 0.26, ry * 0.34, -0.3, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.62)";
      ctx.fill();
      ctx.restore();
    }
  }

  /* ---------- 프레임 렌더 ---------- */
  function render(t) {
    var ctx = vctx, g = geom();
    if (!ctx || !g.w || !g.h) { return; }
    var level = levelNow(g);
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, view.w, view.h);
    drawBackdrop(g);
    drawGlassBack(g);
    drawWater(g, t, level);
    drawTicks(g);
    drawGlassFront(g);
    drawBubbles(g);
    drawRod(g);
    drawDroplets(g);
  }

  /* ================================================================ 시뮬레이션 업데이트 */
  function updateLevelTarget() {
    anim.levelTo = clamp(0.66 + 0.016 * totalConc(), 0.66, 0.90);
  }

  function spawnPlume(pig, x, ySurf, g) {
    var n = 16 + Math.floor(Math.random() * 6);
    for (var i = 0; i < n; i += 1) {
      particles.push({
        pig: pig,
        x: x + (Math.random() - 0.5) * g.topHalf * 0.22,
        y: ySurf + 2 + Math.random() * g.h * 0.02,
        vx: (Math.random() * 2 - 1) * (40 + Math.random() * 120) * (g.w / 420),
        vy: 30 + Math.random() * 150 * (g.h / 500),
        r: g.w * (0.028 + Math.random() * 0.045),
        grow: g.w * (0.05 + Math.random() * 0.10),
        ang: Math.random() * 6.2832,
        angVel: (Math.random() * 2 - 1) * 2.2,
        swirl: 30 + Math.random() * 70,
        seed: Math.random() * 6.2832,
        age: 0,
        dur: 1.3 + Math.random() * 0.7,
        alpha: 0.42 + Math.random() * 0.30
      });
    }
    if (particles.length > 90) { particles.splice(0, particles.length - 90); }
  }

  function spawnBubbles(x, ySurf, g, n) {
    for (var i = 0; i < n; i += 1) {
      bubbles.push({
        x: x + (Math.random() * 2 - 1) * g.topHalf * 0.35,
        y: ySurf + 6 + Math.random() * g.h * 0.10,
        r: Math.max(1.2, g.w * (0.004 + Math.random() * 0.006)),
        rise: 14 + Math.random() * 26,
        age: 0,
        dur: 0.5 + Math.random() * 0.4
      });
    }
    if (bubbles.length > 40) { bubbles.splice(0, bubbles.length - 40); }
  }

  function updateParticles(dt, t, g) {
    var boost = anim.stirBoost;
    var yS = surfaceBaseY(g, levelNow(g)) + 2;
    for (var i = particles.length - 1; i >= 0; i -= 1) {
      var p = particles[i];
      p.age += dt;
      if (p.age >= p.dur) { particles.splice(i, 1); continue; }
      p.ang += p.angVel * dt * (1 + boost * 2.2);
      /* 소용돌이 와류 + curl 표류 */
      p.vx += (-Math.sin(p.ang) * p.swirl + Math.sin(p.y * 0.035 + p.seed + t * 1.25) * 30) * dt * (1 + boost * 1.4);
      p.vy += (Math.cos(p.ang) * p.swirl * 0.55 + Math.cos(p.x * 0.032 - t * 1.05 + p.seed) * 22) * dt * (1 + boost * 1.4);
      var drag = Math.exp(-dt * 1.15);
      p.vx *= drag; p.vy *= drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += p.grow * dt * (1 + boost * 0.9);
      /* 비커 벽 안으로 가두기 */
      var hw = halfAtY(g, clamp(p.y, g.rimY, g.botY)) - p.r * 0.35;
      if (p.x < g.cx - hw) { p.x = g.cx - hw; p.vx = Math.abs(p.vx) * 0.4; }
      if (p.x > g.cx + hw) { p.x = g.cx + hw; p.vx = -Math.abs(p.vx) * 0.4; }
      if (p.y < yS) { p.y = yS; p.vy = Math.abs(p.vy) * 0.3; }
      if (p.y > g.botY - p.r * 0.2) { p.y = g.botY - p.r * 0.2; p.vy = -Math.abs(p.vy) * 0.3; }
    }
  }

  function landDroplet(g, d, yS) {
    ripples.push({ x: d.x, age: 0, dur: 1.05, amp: g.h * 0.016, phase: 0 });
    ripples.push({ x: d.x, age: -0.10, dur: 1.25, amp: g.h * 0.010, phase: 1.2 });
    spawnPlume(d.pig, d.x, yS, g);
    spawnBubbles(d.x, yS, g, 5);
    anim.mix = {
      fromRGB: anim.display.slice(),
      toRGB: mixRGBNow(),
      fromTint: anim.tint,
      toTint: totalConc() > 0 ? Math.min(1, totalConc() / 0.5) : 0,
      t: 0,
      dur: 1.55 + Math.random() * 0.35
    };
    setMsg(t("msg.landed", { name: pigName(d.pig) }));
    AudioFX.bloop(d.pig);
  }

  function update(dt, t) {
    var g = geom();
    /* 수위 보간 */
    anim.level += (anim.levelTo - anim.level) * Math.min(1, dt * 3.2);
    if (anim.toss) {
      anim.toss.t += dt;
      if (anim.toss.t >= anim.toss.dur) { anim.toss = null; }
    }
    /* 휘젓기 부스트 감쇠 */
    anim.stirBoost *= Math.exp(-dt * 2.4);
    if (anim.stirBoost < 0.01) { anim.stirBoost = 0; }

    /* 물방울 낙하 → 착수 */
    for (var i = droplets.length - 1; i >= 0; i -= 1) {
      var d = droplets[i];
      d.vy = (d.vy || 0) + 2400 * dt * (g.h / 560);
      d.y += d.vy * dt;
      d.t += dt;
      var yS = surfaceBaseY(g, levelNow(g));
      if (d.y >= yS - 1) {
        droplets.splice(i, 1);
        landDroplet(g, d, yS);
      }
    }

    /* 자동 혼합: 1.5~2.5초에 걸쳐 비커 전체가 최종 혼합 색으로 수렴 */
    if (anim.mix) {
      anim.mix.t += dt * (1 + anim.stirBoost * 1.9);
      var k = Math.min(1, anim.mix.t / anim.mix.dur);
      var s = smooth(k);
      anim.display = [
        anim.mix.fromRGB[0] + (anim.mix.toRGB[0] - anim.mix.fromRGB[0]) * s,
        anim.mix.fromRGB[1] + (anim.mix.toRGB[1] - anim.mix.fromRGB[1]) * s,
        anim.mix.fromRGB[2] + (anim.mix.toRGB[2] - anim.mix.fromRGB[2]) * s
      ];
      anim.tint = anim.mix.fromTint + (anim.mix.toTint - anim.mix.fromTint) * s;
      if (k >= 1) {
        anim.display = anim.mix.toRGB.slice();
        anim.tint = anim.mix.toTint;
        anim.mix = null;
      }
    }

    /* 잔물결 */
    for (var ri = ripples.length - 1; ri >= 0; ri -= 1) {
      ripples[ri].age += dt;
      if (ripples[ri].age > ripples[ri].dur) { ripples.splice(ri, 1); }
    }
    /* 잉크 플룸 */
    if (!anim.mix) {
      if (particles.length) { particles.length = 0; }
    } else {
      updateParticles(dt, t, g);
    }
    /* 기포 */
    for (var bi = bubbles.length - 1; bi >= 0; bi -= 1) {
      var b = bubbles[bi];
      b.age += dt;
      b.y -= b.rise * dt;
      if (b.age > b.dur) { bubbles.splice(bi, 1); }
    }
    /* 유리 막대 표시 */
    rod.alpha += ((stir ? 1 : 0) - rod.alpha) * Math.min(1, dt * 12);
  }

  /* ================================================================ 캔버스 크기 */
  function fitCanvas() {
    var cv = el["cm-canvas"];
    if (!cv) { return; }
    var rect = cv.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) { return; }
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = Math.round(rect.width), h = Math.round(rect.height);
    var bw = Math.round(w * dpr), bh = Math.round(h * dpr);
    if (cv.width !== bw || cv.height !== bh) { cv.width = bw; cv.height = bh; }
    view.w = w; view.h = h; view.dpr = dpr;
  }

  /* ================================================================ 포인터: 드래그 = 휘젓기 */
  function canvasPos(e) {
    var rect = el["cm-canvas"].getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / rect.width * view.w,
      y: (e.clientY - rect.top) / rect.height * view.h
    };
  }

  function onDown(e) {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") { return; }
    e.preventDefault();
    var p = canvasPos(e);
    stir = { id: e.pointerId, x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false, lastRipple: 0, lastBubble: 0 };
    rod.x = p.x; rod.y = p.y;
    try { el["cm-canvas"].setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
    el["cm-beaker-wrap"].classList.add("is-stir");
  }

  function onMove(e) {
    if (!stir || e.pointerId !== stir.id) { return; }
    e.preventDefault();
    var p = canvasPos(e);
    var dx = p.x - stir.x, dy = p.y - stir.y;
    if (Math.sqrt(dx * dx + dy * dy) < 0.8) { return; }
    if (!stir.moved) {
      var tx = p.x - stir.sx, ty = p.y - stir.sy;
      if (Math.sqrt(tx * tx + ty * ty) < 3) { return; }
      stir.moved = true;
      setMsg(t("msg.stir"));
      AudioFX.stir();
    }
    stir.x = p.x; stir.y = p.y;
    rod.x = p.x; rod.y = p.y;
    anim.stirBoost = Math.min(1.6, anim.stirBoost + 0.35);
    var g = geom();
    if (!g.w) { return; }
    if (nowSec - stir.lastRipple > 0.07) {
      stir.lastRipple = nowSec;
      ripples.push({ x: p.x, age: 0, dur: 0.85, amp: g.h * 0.009, phase: Math.random() * 3 });
      if (ripples.length > 26) { ripples.shift(); }
    }
    if (nowSec - stir.lastBubble > 0.05) {
      stir.lastBubble = nowSec;
      bubbles.push({
        x: p.x + (Math.random() * 2 - 1) * g.topHalf * 0.18,
        y: clamp(p.y + 4 + Math.random() * 20, g.rimY, g.botY - 8),
        r: Math.max(1.2, g.w * (0.004 + Math.random() * 0.005)),
        rise: 20 + Math.random() * 24,
        age: 0, dur: 0.45 + Math.random() * 0.35
      });
      if (bubbles.length > 46) { bubbles.shift(); }
    }
  }

  function onUp(e) {
    if (!stir || e.pointerId !== stir.id) { return; }
    var wasMoved = stir.moved;
    var tapX = stir.sx, tapY = stir.sy;
    stir = null;
    el["cm-beaker-wrap"].classList.remove("is-stir");
    try { el["cm-canvas"].releasePointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
    if (!wasMoved) {
      var g = geom();
      if (!g.w) { return; }
      var yS = surfaceBaseY(g, levelNow(g));
      var hw = halfAtY(g, yS);
      if (Math.abs(tapX - g.cx) <= hw + 4 && tapY < g.botY && tapY > g.rimY - g.rimRY) {
        ripples.push({ x: tapX, age: 0, dur: 0.9, amp: g.h * 0.010, phase: 0 });
        ripples.push({ x: tapX, age: -0.08, dur: 1.0, amp: g.h * 0.006, phase: 0.8 });
      }
    }
  }

  function onCancel(e) {
    if (stir && e.pointerId === stir.id) {
      stir = null;
      el["cm-beaker-wrap"].classList.remove("is-stir");
    }
  }

  /* ================================================================ 되돌리기 · 따르기 · 비우기 */
  function updateUndoBtn() {
    if (el["cm-undo"]) { el["cm-undo"].disabled = history.length === 0; }
  }
  function pushUndo() {
    history.push(conc.slice());
    if (history.length > MAX_UNDO) { history.shift(); }
    updateUndoBtn();
  }
  /* conc에서 화면 상태를 즉시 맞춘다 (되돌리기·비우기) */
  function snapshotVisual() {
    var total = totalConc();
    if (total <= 1e-9) {
      anim.display = [255, 255, 255];
      anim.tint = 0;
    } else {
      anim.display = mixRGBNow();
      anim.tint = Math.min(1, total / 0.5);
    }
    anim.mix = null;
    anim.toss = null;
    droplets.length = 0;
    particles.length = 0;
  }

  function doUndo() {
    if (!history.length) { setMsg(t("msg.undoEmpty")); return; }
    conc = history.pop();
    snapshotVisual();
    updateLevelTarget();
    updateUndoBtn();
    setMsg(t("msg.undone"));
    AudioFX.undo();
  }

  /* ½ 절반 따르기: 방울 비율은 유지한 채 총량만 0.5배 → 색은 그대로, 다음 한 방울이 두 배로 세게 */
  function doTossHalf() {
    if (totalConc() <= 1e-9) { setMsg(t("msg.halfEmpty")); return; }
    pushUndo();
    for (var k = 0; k < P; k += 1) { conc[k] *= 0.5; }
    updateLevelTarget();
    anim.toss = { t: 0, dur: 0.95 };
    anim.mix = {
      fromRGB: anim.display.slice(), toRGB: mixRGBNow(),
      fromTint: anim.tint, toTint: Math.min(1, totalConc() / 0.5),
      t: 0, dur: 0.4
    };
    setMsg(t("msg.half"));
    AudioFX.toss();
  }

  function doClear() {
    pushUndo();
    history = history.slice(-1);   /* 비우기도 한 번은 되돌릴 수 있게 */
    conc = new Array(P);
    for (var k = 0; k < P; k += 1) { conc[k] = 0; }
    snapshotVisual();
    updateLevelTarget();
    updateUndoBtn();
    setMsg(t("msg.cleared"));
    AudioFX.clear();
  }

  function resetBeaker() {
    conc = new Array(P);
    for (var k = 0; k < P; k += 1) { conc[k] = 0; }
    history = [];
    snapshotVisual();
    updateLevelTarget();
    anim.level = anim.levelTo;
    updateUndoBtn();
  }

  /* ---------- 스포이드에서 물감 한 방울 ---------- */
  function dropFromDropper(i, btn) {
    selectDropper(i);
    var g = geom();
    if (!g.w) { return; }
    pushUndo();
    conc[i] += 1;
    updateLevelTarget();
    var x = g.cx + (Math.random() * 2 - 1) * g.topHalf * 0.40;
    var y0 = g.rimY - g.h * 0.10;
    droplets.push({ pig: i, x: x, y: y0, y0: y0, vy: 0, t: 0 });
    setMsg(t("msg.drop", { name: pigName(i) }));
    AudioFX.drop();
    if (btn) {
      btn.classList.remove("is-squeeze");
      void btn.offsetWidth;
      btn.classList.add("is-squeeze");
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
    resetBeaker();
    updateTargetUI();
    paintTip();
    setMsg(announce ? t("msg.newTarget") : t("msg.idle"));
  }

  function retrySameTarget() {
    resetBeaker();
    state.tipIndex += 1;
    paintTip();
    setMsg(t("msg.retry"));
  }

  /* ---------- 9색 스포이드 버튼 ----------
     버튼 배경 자체를 그 물감 색으로 채운다(단색). 글자·스포이드 아이콘은 WCAG 상대 휘도로
     밝은 물감(옐로우·골드·틸·화이트)에는 어두운 잉크(#111827), 어두운 물감(레드·마젠타·
     바이올렛·코발트·블랙)에는 흰 잉크(#FFFFFF)를 골라 명암비를 확보한다. */
  var INK_DARK_HEX = "#111827", INK_LIGHT_HEX = "#FFFFFF";
  var INK_DARK_RGB = [17, 24, 39], INK_LIGHT_RGB = [255, 255, 255];
  function wcagLin(v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  function wcagLum(rgb) { return 0.2126 * wcagLin(rgb[0]) + 0.7152 * wcagLin(rgb[1]) + 0.0722 * wcagLin(rgb[2]); }
  function wcagContrast(a, b) {
    var la = wcagLum(a), lb = wcagLum(b);
    var hi = Math.max(la, lb), lo = Math.min(la, lb);
    return (hi + 0.05) / (lo + 0.05);
  }
  function dropperInk(hex) {
    var rgb = C.hexToRgb(hex) || [0, 0, 0];
    var onDark = wcagContrast(rgb, INK_DARK_RGB), onLight = wcagContrast(rgb, INK_LIGHT_RGB);
    var lightBg = onDark >= onLight;
    return {
      ink: lightBg ? INK_DARK_HEX : INK_LIGHT_HEX,
      edge: lightBg ? "rgba(0,0,0,.28)" : "rgba(255,255,255,.28)",
      gloss: lightBg ? "rgba(255,255,255,.55)" : "rgba(0,0,0,.3)",
      contrast: lightBg ? onDark : onLight,
      lightBg: lightBg
    };
  }

  /* 스포이드 실루엣은 배경과 대비되는 잉크색 단색 + 윤곽선으로 그린다. */
  function pipetteSVG(ink, gloss) {
    return '<svg class="cm-pipette" viewBox="0 0 28 44" aria-hidden="true" focusable="false">' +
      '<rect x="8" y="1" width="12" height="13" rx="5" fill="' + ink + '"/>' +
      '<rect x="10.5" y="3.4" width="3" height="5.2" rx="1.5" fill="' + gloss + '"/>' +
      '<path d="M10.2 14 h7.6 v16.5 l-3.8 10 l-3.8 -10 z" fill="' + ink + '" fill-opacity=".16" stroke="' + ink + '" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M12.3 18.5 h3.4 v12 l-1.7 4.5 l-1.7 -4.5 z" fill="' + ink + '"/>' +
      '<circle cx="14" cy="42.2" r="1.7" fill="' + ink + '"/>' +
      '</svg>';
  }

  function buildDroppers() {
    var box = el["cm-droppers"];
    if (!box) { return; }
    box.innerHTML = "";
    C.PIGMENTS.forEach(function (pig, i) {
      var hex = pig.hex;
      var dk = dropperInk(hex);
      var b = document.createElement("button");
      b.type = "button";
      b.className = "cm-dropper" + (i === state.selectedPig ? " is-on" : "");
      b.setAttribute("data-pig", String(i));
      b.setAttribute("data-hex", pig.hex);
      b.setAttribute("data-ink", dk.ink);
      b.setAttribute("aria-pressed", i === state.selectedPig ? "true" : "false");
      b.setAttribute("aria-label", (lang === "ko" ? pig.ko : pig.en) + (lang === "ko" ? " 스포이드" : " dropper"));
      b.style.setProperty("--cm-pig", hex);
      b.style.setProperty("--cm-ink", dk.ink);
      b.style.setProperty("--cm-edge", dk.edge);
      b.innerHTML = pipetteSVG(dk.ink, dk.gloss) + '<span class="cm-dropper-name"></span>';
      b.querySelector(".cm-dropper-name").textContent = lang === "ko" ? pig.ko : pig.en;
      b.addEventListener("click", function () { dropFromDropper(i, b); });
      box.appendChild(b);
    });
  }

  function relabelDroppers() {
    $$(".cm-dropper", el["cm-droppers"]).forEach(function (b) {
      var i = parseInt(b.getAttribute("data-pig"), 10);
      var pig = C.PIGMENTS[i];
      if (!pig) { return; }
      b.querySelector(".cm-dropper-name").textContent = lang === "ko" ? pig.ko : pig.en;
      b.setAttribute("aria-label", (lang === "ko" ? pig.ko : pig.en) + (lang === "ko" ? " 스포이드" : " dropper"));
    });
  }

  function selectDropper(i) {
    state.selectedPig = i;
    $$(".cm-dropper", el["cm-droppers"]).forEach(function (b) {
      var on = parseInt(b.getAttribute("data-pig"), 10) === i;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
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
      el["cm-beaker-wrap"].classList.remove("cm-shake");
      void el["cm-beaker-wrap"].offsetWidth;
      el["cm-beaker-wrap"].classList.add("cm-shake");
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

      /* 내 색 vs 목표 색 — 게임 화면·결과 모달과 같은 좌우 순서(왼쪽 내 색 · 오른쪽 목표 색) */
      var bw = 336, bh = 336, by = 300;
      var lx = 176, rx = 568; /* 상자 왼쪽 x */
      var boxes = [{ x: lx, hex: info.myHex, rgb: info.myRgb, label: t("card.mine") },
                   { x: rx, hex: info.targetHex, rgb: info.targetRgb, label: t("card.target") }];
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
    relabelDroppers();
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
      if (cur === D.ko["msg.idle"] || cur === D.en["msg.idle"]) { setMsg(t("msg.idle")); }
      else if (cur === D.ko["msg.empty"] || cur === D.en["msg.empty"]) { setMsg(t("msg.empty")); }
      else if (cur === D.ko["msg.scored"] || cur === D.en["msg.scored"]) { setMsg(t("msg.scored")); }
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

  /* ================================================================ 메인 루프 */
  function frame(ts) {
    window.requestAnimationFrame(frame);
    if (!view.w) { fitCanvas(); }
    var dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    nowSec = ts / 1000;
    if (view.w && view.h) {
      update(dt, nowSec);
      render(nowSec);
    }
  }

  /* ================================================================ 시작 */
  function bind() {
    el["cm-canvas"].addEventListener("pointerdown", onDown);
    el["cm-canvas"].addEventListener("pointermove", onMove);
    el["cm-canvas"].addEventListener("pointerup", onUp);
    el["cm-canvas"].addEventListener("pointercancel", onCancel);
    el["cm-canvas"].addEventListener("contextmenu", function (e) { e.preventDefault(); });

    el["cm-undo"].addEventListener("click", function () { AudioFX.tap(); doUndo(); });
    el["cm-half"].addEventListener("click", function () { doTossHalf(); });
    el["cm-clear"].addEventListener("click", function () { doClear(); });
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

    window.addEventListener("resize", fitCanvas);
    if (typeof ResizeObserver === "function") {
      try {
        var ro = new ResizeObserver(fitCanvas);
        ro.observe(el["cm-beaker-wrap"]);
      } catch (e) { /* 무시 */ }
    }
  }

  function init() {
    grab();
    toastBox = el["toasts"];
    if (!el["cm-canvas"]) { return; }
    vctx = el["cm-canvas"].getContext("2d");
    blobSprites = C.PIGMENTS.map(function (p) { return makeBlobSprite(p.hex); });

    state.best = loadBest();
    state.tipIndex = Math.floor(Math.random() * 6);

    applyStatic();
    buildDroppers();
    bind();
    fitCanvas();

    pickTarget();
    state.round = 1;
    resetBeaker();
    updateTargetUI();
    paintBest();
    paintTip();
    setMsg(t("msg.idle"));
    showLanded();
    paintSound();
    Share.warm();
    snow();

    window.requestAnimationFrame(frame);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

/* 🎨 컬러매칭 — 색 물리 코어 (브라우저 · Node 공용, 2026-12-22)
 *
 *   · 물감 5종(빨강·노랑·파랑·흰색·검정)의 분광 반사율 곡선을
 *     Kubelka-Munk 감산혼합(K/S)으로 섞습니다. 파랑+노랑 = 초록.
 *   · 화면·채점 색은 분광 반사율 → CIE XYZ → sRGB 로 계산합니다.
 *   · 두 색의 지각 거리는 OKLab 유클리드 거리(ΔE_OK)로 재고,
 *     일치율(%) = 100 · exp(-(ΔE / 0.35)^1.6) 으로 바꿉니다.
 *   · 목표 색은 같은 엔진으로 미리 섞어 만든 배합표(TARGETS)라서
 *     5개 물감 안에서 항상 만들어 낼 수 있습니다.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) { module.exports = factory(); }
  else { root.ColorCore = factory(); }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* ---------- 분광 대역 380~730nm, 10nm 간격 36개 ---------- */
  var LAMBDAS = [];
  for (var l = 380; l <= 730; l += 10) { LAMBDAS.push(l); }
  var BANDS = LAMBDAS.length;

  function gauss(x) { return Math.exp(-x * x); }
  function sigmoid(x) { return 1 / (1 + Math.exp(-x)); }

  /* 물감별 순수 반사율 곡선 R(λ) — 물감을 두껍게 발랐을 때의 색 */
  function masstone(name, lam) {
    switch (name) {
      case "red":    return clamp01(0.035 + 0.86 * sigmoid((lam - 585) / 14) + 0.15 * gauss((lam - 422) / 34));
      case "yellow": return clamp01(0.03 + 0.89 * sigmoid((lam - 512) / 15));
      case "blue":   return clamp01(0.035 + 0.64 * gauss((lam - 462) / 50) + 0.008 * sigmoid((lam - 690) / 15));
      case "white":  return clamp01(0.94 - 0.00015 * (lam - 550));
      case "black":  return clamp01(0.016 + 0.008 * (lam - 380) / 350);
    }
    return 0.5;
  }
  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }

  /* 물감 정의: S는 산란 계수. 검정은 산란이 적고 흰색은 많습니다. */
  var PIGMENT_DEFS = [
    { id: "red",    ko: "빨강", en: "Red",    S: 1.00, dose: 2.2 },
    { id: "yellow", ko: "노랑", en: "Yellow", S: 1.00, dose: 2.2 },
    { id: "blue",   ko: "파랑", en: "Blue",   S: 1.00, dose: 2.2 },
    { id: "white",  ko: "흰색", en: "White",  S: 1.35, dose: 2.4 },
    { id: "black",  ko: "검정", en: "Black",  S: 0.30, dose: 1.5 }
  ];
  var PIGMENTS = PIGMENT_DEFS.map(function (p) {
    var K = [];
    for (var b = 0; b < BANDS; b += 1) {
      var r = Math.max(0.01, masstone(p.id, LAMBDAS[b]));
      var ks = Math.pow(1 - r, 2) / (2 * r);
      K.push(ks * p.S);
    }
    return { id: p.id, ko: p.ko, en: p.en, S: p.S, dose: p.dose, K: K };
  });
  var PAPER_S = 1.0; /* 흰 종이 바탕의 산란 */

  /* ---------- CIE XYZ (Wyman 2013 근사 색 대응 함수) ---------- */
  function cmf(w) {
    var x = 1.056 * gauss((w - 599.8) / 37.9) + 0.362 * gauss((w - 442.0) / 16.0) - 0.065 * gauss((w - 501.1) / 20.4);
    var y = 0.821 * gauss((w - 568.8) / 46.9) + 0.286 * gauss((w - 530.9) / 16.3);
    var z = 1.217 * gauss((w - 437.0) / 11.8) + 0.681 * gauss((w - 459.0) / 26.0);
    return [x, y, z];
  }
  var CMF_X = [], CMF_Y = [], CMF_Z = [];
  for (var i = 0; i < BANDS; i += 1) {
    var c = cmf(LAMBDAS[i]);
    CMF_X.push(c[0]); CMF_Y.push(c[1]); CMF_Z.push(c[2]);
  }
  var WX = 0, WY = 0, WZ = 0;
  for (i = 0; i < BANDS; i += 1) { WX += CMF_X[i]; WY += CMF_Y[i]; WZ += CMF_Z[i]; }
  /* 하얀 바탕(R=1)을 sRGB (1,1,1)로 맞추는 보정값 */
  function xyzToLinRgb(x, y, z) {
    return [
      3.2406 * x - 1.5372 * y - 0.4986 * z,
      -0.9689 * x + 1.8758 * y + 0.0415 * z,
      0.0557 * x - 0.2040 * y + 1.0570 * z
    ];
  }
  var GAIN = xyzToLinRgb(1, 1, 1);

  function ksToR(ks) { return 1 + ks - Math.sqrt(ks * ks + 2 * ks); }

  /* K/S 합성: 농도 벡터(길이 5) → 반사율 스펙트럼 */
  function spectrumOf(c) {
    var Ssum = PAPER_S, ci;
    for (ci = 0; ci < PIGMENTS.length; ci += 1) { Ssum += (c[ci] || 0) * PIGMENTS[ci].S; }
    if (!(Ssum > 0)) { Ssum = PAPER_S; }
    var R = new Array(BANDS);
    for (var b = 0; b < BANDS; b += 1) {
      var K = 0;
      for (ci = 0; ci < PIGMENTS.length; ci += 1) { K += (c[ci] || 0) * PIGMENTS[ci].K[b]; }
      R[b] = ksToR(K / Ssum);
    }
    return R;
  }

  function spectrumToRGB(R) {
    var X = 0, Y = 0, Z = 0;
    for (var b = 0; b < BANDS; b += 1) { X += R[b] * CMF_X[b]; Y += R[b] * CMF_Y[b]; Z += R[b] * CMF_Z[b]; }
    X /= WX; Y /= WY; Z /= WZ;
    var lin = xyzToLinRgb(X, Y, Z);
    var out = new Array(3);
    for (var k = 0; k < 3; k += 1) {
      var v = lin[k] / GAIN[k];
      if (v < 0) { v = 0; }
      if (v > 1) { v = 1; }
      var s = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
      out[k] = s * 255;
    }
    return out;
  }

  /* 농도 벡터 → sRGB [0..255] */
  function mixRGB(c) { return spectrumToRGB(spectrumOf(c)); }

  /* 픽셀 렌더링용 빠른 경로: Float32Array의 off번째부터 5개 농도 → out[0..2] */
  function mixRGBFrom(c, off, out) {
    var c0 = c[off] || 0, c1 = c[off + 1] || 0, c2 = c[off + 2] || 0, c3 = c[off + 3] || 0, c4 = c[off + 4] || 0;
    var K0 = PIGMENTS[0].K, K1 = PIGMENTS[1].K, K2 = PIGMENTS[2].K, K3 = PIGMENTS[3].K, K4 = PIGMENTS[4].K;
    var Ssum = PAPER_S + c0 * PIGMENTS[0].S + c1 * PIGMENTS[1].S + c2 * PIGMENTS[2].S + c3 * PIGMENTS[3].S + c4 * PIGMENTS[4].S;
    var invS = 1 / Ssum;
    var X = 0, Y = 0, Z = 0;
    for (var b = 0; b < BANDS; b += 1) {
      var r = ksToR((c0 * K0[b] + c1 * K1[b] + c2 * K2[b] + c3 * K3[b] + c4 * K4[b]) * invS);
      X += r * CMF_X[b]; Y += r * CMF_Y[b]; Z += r * CMF_Z[b];
    }
    X /= WX; Y /= WY; Z /= WZ;
    out[0] = 3.2406 * X - 1.5372 * Y - 0.4986 * Z;
    out[1] = -0.9689 * X + 1.8758 * Y + 0.0415 * Z;
    out[2] = 0.0557 * X - 0.2040 * Y + 1.0570 * Z;
    for (var k = 0; k < 3; k += 1) {
      var v = out[k] / GAIN[k];
      if (v < 0) { v = 0; } else if (v > 1) { v = 1; }
      var s = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
      out[k] = s * 255;
    }
    return out;
  }

  /* 스펙트럼을 직접 받아 RGB로 (테스트·디버그용) */
  function reflectanceToRGB(R) { return spectrumToRGB(R); }

  function rgbToHex(rgb) {
    var h = "#";
    for (var k = 0; k < 3; k += 1) {
      var v = Math.round(Math.max(0, Math.min(255, rgb[k])));
      h += (v < 16 ? "0" : "") + v.toString(16);
    }
    return h;
  }
  function hexToRgb(hex) {
    var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex || ""));
    if (!m) { return null; }
    return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
  }
  function mixHex(c) { return rgbToHex(mixRGB(c)); }

  /* ---------- OKLab · 지각 거리 ---------- */
  function srgbToLinear(v) {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  }
  function rgbToOklab(rgb) {
    var r = srgbToLinear(rgb[0]), gg = srgbToLinear(rgb[1]), b = srgbToLinear(rgb[2]);
    var l = 0.4122214708 * r + 0.5363325363 * gg + 0.0514459929 * b;
    var m = 0.2119034982 * r + 0.6806995451 * gg + 0.1073969566 * b;
    var s = 0.0883024619 * r + 0.2817188376 * gg + 0.6299787005 * b;
    var l_ = Math.cbrt(l), m_ = Math.cbrt(m), s_ = Math.cbrt(s);
    return [
      0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
      1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
      0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_
    ];
  }
  function deltaE(rgbA, rgbB) {
    var a = rgbToOklab(rgbA), b = rgbToOklab(rgbB);
    var dl = a[0] - b[0], da = a[1] - b[1], db = a[2] - b[2];
    return Math.sqrt(dl * dl + da * da + db * db);
  }

  /* ΔE_OK → 일치율 0~100 (연속·단조 감소) */
  function matchPercent(de) {
    if (!(de >= 0)) { return 100; }
    var p = 100 * Math.exp(-Math.pow(de / 0.35, 1.6));
    if (p > 100) { p = 100; }
    if (p < 0) { p = 0; }
    return p;
  }

  /* 유머 티어 — worker.js의 COLOR_TIERS와 같은 구간 (숫자 바꿀 때 같이 고침) */
  var TIERS = [
    { min: 98, ico: "🖌️", ko: "신의 손", en: "God's Hand",
      koLine: "이건 색을 본 게 아니라 색이 돼버렸네요.", enLine: "You did not look at the colour. You became it." },
    { min: 94, ico: "🎨", ko: "절대색감", en: "Absolute Color Sense",
      koLine: "물감 회사에서 스카우트할 수준입니다.", enLine: "A paint company might try to scout you." },
    { min: 88, ico: "👁️", ko: "매서운 눈", en: "Sharp Eye",
      koLine: "거의 다 왔어요. 한 방울만 더.", enLine: "Almost there — one drop more." },
    { min: 78, ico: "🌈", ko: "괜찮은 감각", en: "Decent Sense",
      koLine: "비슷한 패밀리. 세부 조정만 남았어요.", enLine: "Same colour family, just needs a nudge." },
    { min: 65, ico: "🎨", ko: "비슷한 느낌", en: "Close Vibe",
      koLine: "옆 테이블에서 보면 같은 색이에요.", enLine: "From the next table it looks the same." },
    { min: 45, ico: "🤔", ko: "다른 색인데요?", en: "Hmm, Not Quite",
      koLine: "열심히 섞긴 했는데 목표는 저쪽이에요.", enLine: "Good mixing, wrong direction." },
    { min: 0,  ico: "🫠", ko: "눈 감고 하셨나요?", en: "Eyes Closed?",
      koLine: "다음 판은 목표 색을 한 번 더 보고 섞어요.", enLine: "Check the target once more before mixing." }
  ];
  function tierOf(pct) {
    for (var i = 0; i < TIERS.length; i += 1) { if (pct >= TIERS[i].min) { return TIERS[i]; } }
    return TIERS[TIERS.length - 1];
  }

  /* ---------- 목표 색 배합표 ----------
     [빨강, 노랑, 파랑, 흰색, 검정] 농도. 모두 5개 물감으로 만들 수 있는 배합입니다. */
  var TARGET_RECIPES = [
    { id: "coral",     ko: "산호",     en: "Coral",     c: [1.05, 0.45, 0.00, 0.55, 0.00] },
    { id: "apricot",   ko: "살구",     en: "Apricot",   c: [0.55, 0.80, 0.00, 1.05, 0.00] },
    { id: "rose",      ko: "장미",     en: "Rose",      c: [0.90, 0.00, 0.00, 1.35, 0.00] },
    { id: "berry",     ko: "베리",     en: "Berry",     c: [1.20, 0.00, 0.40, 0.55, 0.00] },
    { id: "lavender",  ko: "라벤더",   en: "Lavender",  c: [0.45, 0.00, 0.55, 1.55, 0.00] },
    { id: "indigo",    ko: "남보라",   en: "Indigo",    c: [0.65, 0.00, 1.15, 0.18, 0.04] },
    { id: "sky",       ko: "하늘",     en: "Sky",       c: [0.00, 0.00, 0.85, 1.75, 0.00] },
    { id: "teal",      ko: "청록",     en: "Teal",      c: [0.00, 0.38, 1.00, 0.55, 0.00] },
    { id: "emerald",   ko: "초록",     en: "Emerald",   c: [0.00, 0.85, 0.80, 0.25, 0.00] },
    { id: "mint",      ko: "민트",     en: "Mint",      c: [0.00, 0.55, 0.35, 1.45, 0.00] },
    { id: "olive",     ko: "올리브",   en: "Olive",     c: [0.18, 1.00, 0.12, 0.30, 0.07] },
    { id: "honey",     ko: "꿀",       en: "Honey",     c: [0.20, 1.25, 0.00, 0.35, 0.00] },
    { id: "clay",      ko: "테라코타", en: "Terracotta", c: [0.95, 0.42, 0.16, 0.30, 0.04] },
    { id: "plum",      ko: "자두",     en: "Plum",      c: [0.80, 0.05, 0.65, 0.15, 0.10] },
    { id: "stone",     ko: "웜그레이", en: "Warm Gray", c: [0.06, 0.05, 0.06, 1.00, 0.16] },
    { id: "charcoal",  ko: "차콜",     en: "Charcoal",  c: [0.00, 0.00, 0.04, 0.55, 0.32] },
    { id: "matcha",    ko: "말차",     en: "Matcha",    c: [0.00, 0.65, 0.22, 0.85, 0.03] },
    { id: "peach",     ko: "복숭아",   en: "Peach",     c: [0.42, 0.42, 0.00, 1.65, 0.00] }
  ];
  var TARGETS = TARGET_RECIPES.map(function (t) {
    var rgb = mixRGB(t.c);
    return {
      id: t.id, ko: t.ko, en: t.en, c: t.c.slice(),
      rgb: rgb, hex: rgbToHex(rgb), lab: rgbToOklab(rgb)
    };
  });

  function mixConcentrations(parts) {
    /* [{c:[...], w:1}] → 농도 벡터 평균 (채점 구역 평균용) */
    var out = [0, 0, 0, 0, 0], total = 0;
    for (var i = 0; i < parts.length; i += 1) {
      var w = parts[i].w || 0;
      total += w;
      for (var k = 0; k < 5; k += 1) { out[k] += (parts[i].c[k] || 0) * w; }
    }
    if (total > 0) { for (k = 0; k < 5; k += 1) { out[k] /= total; } }
    return out;
  }

  return {
    LAMBDAS: LAMBDAS, BANDS: BANDS, PIGMENTS: PIGMENTS, TARGETS: TARGETS,
    spectrumOf: spectrumOf, mixRGB: mixRGB, mixRGBFrom: mixRGBFrom, mixHex: mixHex, reflectanceToRGB: reflectanceToRGB,
    rgbToHex: rgbToHex, hexToRgb: hexToRgb,
    rgbToOklab: rgbToOklab, deltaE: deltaE, matchPercent: matchPercent,
    TIERS: TIERS, tierOf: tierOf, mixConcentrations: mixConcentrations
  };
});

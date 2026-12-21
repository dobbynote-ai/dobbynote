/* 🎨 컬러매칭 — 색 물리 코어 (브라우저 · Node 공용, 2026-12-22)
 *
 *   · 물감 9종(옐로우·골드·레드·마젠타·바이올렛·코발트·틸·화이트·블랙)의
 *     36대역 반사율 곡선을 Kubelka-Munk 감산혼합(K/S)으로 섞습니다.
 *     옐로우+틸 = 선명한 초록, 옐로우+코발트 = 모스 그린.
 *   · 화면·채점 색은 분광 반사율 → CIE XYZ → sRGB 로 계산합니다.
 *   · 두 색의 지각 거리는 OKLab 유클리드 거리(ΔE_OK)로 재고,
 *     일치율(%) = 100 · exp(-(ΔE / 0.35)^1.6) 으로 바꿉니다.
 *   · 색은 물감의 '비율'로 정해집니다. 캔버스 픽셀·채점 구역은 묻은 픽셀의
 *     농도 비율을 REF_CONC 로 정규화해 계산하므로, 문질러 펴 바르거나
 *     ½ 절반 덜어내기를 해도 색이 흰 종이 쪽으로 옅어지지 않습니다.
 *   · 목표 색은 같은 엔진으로 미리 섞어 만든 배합표(TARGETS)라서
 *     9개 물감 안에서 항상 100% 만들어 낼 수 있습니다.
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
  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }

  /* 물감별 두껍게 발랐을 때의 반사율 스펙트럼 R(λ) (36대역, 0~1).
     9색 팔레트 hex에 맞춰 조율했고, YELLOW+TEAL 초록 / YELLOW+COBALT 모스 그린이
     자연스럽게 나오도록 감산혼합 곡선을 맞췄습니다. */
  var R_TABLES = {
    yellow:  [0.0091, 0.0093, 0.0095, 0.0101, 0.0110, 0.0127, 0.0159, 0.0217, 0.0321, 0.0504, 0.0820, 0.1335, 0.2108, 0.3136, 0.4304, 0.5413, 0.6301, 0.6921, 0.7313, 0.7545, 0.7678, 0.7752, 0.7793, 0.7816, 0.7828, 0.7834, 0.7838, 0.7840, 0.7841, 0.7842, 0.7842, 0.7842, 0.7842, 0.7842, 0.7842, 0.7842],
    gold:    [0.0323, 0.0327, 0.0334, 0.0344, 0.0358, 0.0379, 0.0410, 0.0454, 0.0518, 0.0610, 0.0739, 0.0919, 0.1162, 0.1482, 0.1883, 0.2362, 0.2897, 0.3453, 0.3988, 0.4464, 0.4855, 0.5149, 0.5347, 0.5456, 0.5482, 0.5434, 0.5317, 0.5137, 0.4906, 0.4637, 0.4348, 0.4062, 0.3795, 0.3561, 0.3366, 0.3210],
    red:     [0.0204, 0.0225, 0.0252, 0.0276, 0.0285, 0.0274, 0.0249, 0.0223, 0.0204, 0.0194, 0.0191, 0.0193, 0.0199, 0.0212, 0.0237, 0.0283, 0.0369, 0.0527, 0.0802, 0.1256, 0.1925, 0.2776, 0.3669, 0.4439, 0.4996, 0.5351, 0.5559, 0.5675, 0.5738, 0.5772, 0.5790, 0.5799, 0.5804, 0.5807, 0.5808, 0.5809],
    magenta: [0.1033, 0.1351, 0.1649, 0.1876, 0.1989, 0.1964, 0.1808, 0.1551, 0.1241, 0.0927, 0.0650, 0.0432, 0.0278, 0.0186, 0.0149, 0.0166, 0.0247, 0.0425, 0.0751, 0.1285, 0.2039, 0.2918, 0.3739, 0.4361, 0.4764, 0.4997, 0.5125, 0.5192, 0.5226, 0.5244, 0.5253, 0.5257, 0.5260, 0.5261, 0.5262, 0.5262],
    violet:  [0.0956, 0.1427, 0.2048, 0.2782, 0.3548, 0.4228, 0.4699, 0.4866, 0.4692, 0.4214, 0.3530, 0.2764, 0.2033, 0.1415, 0.0947, 0.0626, 0.0427, 0.0317, 0.0270, 0.0269, 0.0309, 0.0397, 0.0545, 0.0767, 0.1072, 0.1453, 0.1884, 0.2319, 0.2696, 0.2952, 0.3041, 0.2946, 0.2685, 0.2305, 0.1869, 0.1439],
    cobalt:  [0.1140, 0.1570, 0.2138, 0.2813, 0.3524, 0.4167, 0.4628, 0.4815, 0.4689, 0.4276, 0.3660, 0.2954, 0.2265, 0.1672, 0.1214, 0.0893, 0.0688, 0.0568, 0.0504, 0.0472, 0.0459, 0.0454, 0.0455, 0.0458, 0.0463, 0.0469, 0.0478, 0.0486, 0.0495, 0.0504, 0.0510, 0.0516, 0.0519, 0.0522, 0.0524, 0.0525],
    teal:    [0.0020, 0.0044, 0.0112, 0.0261, 0.0553, 0.1073, 0.1901, 0.3080, 0.4559, 0.6169, 0.7629, 0.8623, 0.8908, 0.8411, 0.7259, 0.5726, 0.4129, 0.2722, 0.1642, 0.0909, 0.0468, 0.0235, 0.0137, 0.0125, 0.0173, 0.0274, 0.0421, 0.0592, 0.0755, 0.0884, 0.0970, 0.1023, 0.1053, 0.1069, 0.1078, 0.1083],
    white:   [0.8093, 0.8133, 0.8174, 0.8214, 0.8255, 0.8295, 0.8336, 0.8376, 0.8416, 0.8457, 0.8497, 0.8538, 0.8578, 0.8619, 0.8659, 0.8700, 0.8740, 0.8781, 0.8821, 0.8862, 0.8902, 0.8943, 0.8983, 0.9024, 0.9064, 0.9105, 0.9145, 0.9186, 0.9226, 0.9267, 0.9307, 0.9348, 0.9388, 0.9429, 0.9469, 0.9510],
    black:   [0.0123, 0.0129, 0.0134, 0.0139, 0.0143, 0.0145, 0.0144, 0.0140, 0.0136, 0.0130, 0.0125, 0.0121, 0.0118, 0.0116, 0.0114, 0.0114, 0.0113, 0.0113, 0.0113, 0.0114, 0.0114, 0.0114, 0.0114, 0.0114, 0.0114, 0.0115, 0.0115, 0.0115, 0.0115, 0.0115, 0.0115, 0.0116, 0.0116, 0.0116, 0.0116, 0.0116]
  };

  /* 물감 정의: 순서가 캔버스 농도 벡터의 순서 [옐로우, 골드, 레드, 마젠타, 바이올렛, 코발트, 틸, 화이트, 블랙]
     S는 산란 계수(화이트는 크고 블랙은 작음), dose는 한 방울짜리 농도. */
  var PIGMENT_DEFS = [
    { id: "yellow",  ko: "옐로우",   en: "Yellow",  hex: "#FFDA00", S: 1.15, dose: 2.0 },
    { id: "gold",    ko: "골드",     en: "Gold",    hex: "#E3A62A", S: 1.00, dose: 2.0 },
    { id: "red",     ko: "레드",     en: "Red",     hex: "#DC2A1E", S: 1.00, dose: 2.0 },
    { id: "magenta", ko: "마젠타",   en: "Magenta", hex: "#D91F7A", S: 1.00, dose: 2.0 },
    { id: "violet",  ko: "바이올렛", en: "Violet",  hex: "#5A2FC8", S: 1.00, dose: 2.0 },
    { id: "cobalt",  ko: "코발트",   en: "Cobalt",  hex: "#1D4EC6", S: 1.00, dose: 2.0 },
    { id: "teal",    ko: "틸",       en: "Teal",    hex: "#16BFA3", S: 1.00, dose: 2.0 },
    { id: "white",   ko: "화이트",   en: "White",   hex: "#F6F3EE", S: 1.35, dose: 2.0 },
    { id: "black",   ko: "블랙",     en: "Black",   hex: "#2A2A30", S: 0.45, dose: 2.0 }
  ];
  var PIGMENTS = PIGMENT_DEFS.map(function (p, i) {
    var R = R_TABLES[p.id];
    var K = [];
    for (var b = 0; b < BANDS; b += 1) {
      var r = Math.max(0.0015, Math.min(0.999, R[b]));
      var ks = Math.pow(1 - r, 2) / (2 * r);
      K.push(ks * p.S);
    }
    return { id: p.id, ko: p.ko, en: p.en, hex: p.hex, S: p.S, dose: p.dose, R: R.slice(), K: K };
  });
  var NP = PIGMENTS.length;          /* 9 */
  var PAPER_S = 1.0;                 /* 흰 종이 바탕의 산란 */
  var REF_CONC = 2.0;                /* 색 비율을 RGB로 바꿀 때의 기준 농도(물감 한 방울과 같음) */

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

  /* K/S 합성: 농도 벡터(길이 9) → 반사율 스펙트럼 */
  function spectrumOf(c) {
    var Ssum = PAPER_S, ci;
    for (ci = 0; ci < NP; ci += 1) { Ssum += (c[ci] || 0) * PIGMENTS[ci].S; }
    if (!(Ssum > 0)) { Ssum = PAPER_S; }
    var R = new Array(BANDS);
    for (var b = 0; b < BANDS; b += 1) {
      var K = 0;
      for (ci = 0; ci < NP; ci += 1) { K += (c[ci] || 0) * PIGMENTS[ci].K[b]; }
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

  /* 픽셀 렌더링용 빠른 경로: Float32Array의 off번째부터 9개 농도 → out[0..2]
     scale을 주면 농도 벡터를 scale배 해서 계산합니다(픽셀 비율 정규화용). */
  function mixRGBFrom(c, off, out, scale) {
    var sc = scale === undefined ? 1 : scale;
    var c0 = (c[off]     || 0) * sc, c1 = (c[off + 1] || 0) * sc, c2 = (c[off + 2] || 0) * sc,
        c3 = (c[off + 3] || 0) * sc, c4 = (c[off + 4] || 0) * sc, c5 = (c[off + 5] || 0) * sc,
        c6 = (c[off + 6] || 0) * sc, c7 = (c[off + 7] || 0) * sc, c8 = (c[off + 8] || 0) * sc;
    var K0 = PIGMENTS[0].K, K1 = PIGMENTS[1].K, K2 = PIGMENTS[2].K, K3 = PIGMENTS[3].K, K4 = PIGMENTS[4].K,
        K5 = PIGMENTS[5].K, K6 = PIGMENTS[6].K, K7 = PIGMENTS[7].K, K8 = PIGMENTS[8].K;
    var Ssum = PAPER_S + c0 * PIGMENTS[0].S + c1 * PIGMENTS[1].S + c2 * PIGMENTS[2].S +
      c3 * PIGMENTS[3].S + c4 * PIGMENTS[4].S + c5 * PIGMENTS[5].S + c6 * PIGMENTS[6].S +
      c7 * PIGMENTS[7].S + c8 * PIGMENTS[8].S;
    var invS = 1 / Ssum;
    var X = 0, Y = 0, Z = 0;
    for (var b = 0; b < BANDS; b += 1) {
      var ks = (c0 * K0[b] + c1 * K1[b] + c2 * K2[b] + c3 * K3[b] + c4 * K4[b] +
        c5 * K5[b] + c6 * K6[b] + c7 * K7[b] + c8 * K8[b]) * invS;
      var r = ksToR(ks);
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
     [옐로우, 골드, 레드, 마젠타, 바이올렛, 코발트, 틸, 화이트, 블랙] 농도.
     모든 배합의 합은 REF_CONC(2.0)이고, 9개 물감으로 정확히 재현됩니다. */
  var TARGET_RECIPES = [
    { id: "coral",     ko: "산호",     en: "Coral",      c: [0.190, 0.000, 0.180, 0.300, 0.000, 0.000, 0.000, 1.330, 0.000] },
    { id: "apricot",   ko: "살구",     en: "Apricot",    c: [0.121, 0.211, 0.231, 0.000, 0.000, 0.000, 0.000, 1.437, 0.000] },
    { id: "rose",      ko: "장미",     en: "Rose",       c: [0.020, 0.000, 0.081, 0.495, 0.000, 0.010, 0.000, 1.394, 0.000] },
    { id: "berry",     ko: "베리",     en: "Berry",      c: [0.000, 0.010, 0.090, 0.720, 0.160, 0.000, 0.000, 0.930, 0.090] },
    { id: "lavender",  ko: "라벤더",   en: "Lavender",   c: [0.000, 0.000, 0.010, 0.020, 0.151, 0.121, 0.000, 1.698, 0.000] },
    { id: "indigo",    ko: "남보라",   en: "Indigo",     c: [0.000, 0.000, 0.010, 0.060, 0.221, 1.036, 0.000, 0.603, 0.070] },
    { id: "sky",       ko: "하늘",     en: "Sky",        c: [0.000, 0.000, 0.000, 0.000, 0.000, 0.290, 0.100, 1.610, 0.000] },
    { id: "teal",      ko: "청록",     en: "Teal",       c: [0.000, 0.000, 0.000, 0.000, 0.000, 0.151, 1.638, 0.141, 0.070] },
    { id: "emerald",   ko: "초록",     en: "Emerald",    c: [0.450, 0.010, 0.000, 0.000, 0.010, 0.500, 0.660, 0.370, 0.000] },
    { id: "mint",      ko: "민트",     en: "Mint",       c: [0.060, 0.000, 0.000, 0.000, 0.000, 0.080, 0.070, 1.790, 0.000] },
    { id: "olive",     ko: "올리브",   en: "Olive",      c: [0.374, 0.444, 0.010, 0.000, 0.000, 0.172, 0.000, 0.929, 0.071] },
    { id: "honey",     ko: "꿀",       en: "Honey",      c: [1.538, 0.070, 0.080, 0.000, 0.000, 0.000, 0.000, 0.312, 0.000] },
    { id: "clay",      ko: "테라코타", en: "Terracotta", c: [0.121, 0.271, 0.131, 0.392, 0.000, 0.000, 0.040, 1.005, 0.040] },
    { id: "plum",      ko: "자두",     en: "Plum",       c: [0.000, 0.000, 0.202, 0.152, 0.605, 0.394, 0.000, 0.576, 0.071] },
    { id: "stone",     ko: "웜그레이", en: "Warm Gray",  c: [0.020, 0.030, 0.010, 0.000, 0.000, 0.000, 0.000, 1.820, 0.120] },
    { id: "charcoal",  ko: "차콜",     en: "Charcoal",   c: [0.020, 0.040, 0.020, 0.000, 0.010, 0.110, 0.020, 1.500, 0.280] },
    { id: "matcha",    ko: "말차",     en: "Matcha",     c: [0.141, 0.241, 0.000, 0.000, 0.000, 0.000, 0.101, 1.457, 0.060] },
    { id: "peach",     ko: "복숭아",   en: "Peach",      c: [0.030, 0.030, 0.170, 0.000, 0.000, 0.000, 0.000, 1.770, 0.000] },
    { id: "amber",     ko: "앰버",     en: "Amber",      c: [0.010, 1.819, 0.030, 0.000, 0.020, 0.000, 0.000, 0.121, 0.000] },
    { id: "orchid",    ko: "오키드",   en: "Orchid",     c: [0.000, 0.000, 0.010, 0.121, 0.312, 0.000, 0.000, 1.557, 0.000] },
    { id: "navy",      ko: "네이비",   en: "Navy",       c: [0.000, 0.000, 0.000, 0.100, 0.900, 0.050, 0.550, 0.300, 0.100] },
    { id: "turquoise", ko: "터콰이즈", en: "Turquoise",  c: [0.000, 0.000, 0.000, 0.000, 0.000, 0.050, 1.330, 0.620, 0.000] },
    { id: "blush",     ko: "블러시",   en: "Blush",      c: [0.000, 0.000, 0.030, 0.090, 0.000, 0.010, 0.000, 1.860, 0.010] },
    { id: "moss",      ko: "모스",     en: "Moss",       c: [0.644, 0.513, 0.080, 0.000, 0.000, 0.322, 0.080, 0.281, 0.080] }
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
    var out = new Array(NP);
    for (var k = 0; k < NP; k += 1) { out[k] = 0; }
    var total = 0;
    for (var i = 0; i < parts.length; i += 1) {
      var w = parts[i].w || 0;
      total += w;
      for (k = 0; k < NP; k += 1) { out[k] += (parts[i].c[k] || 0) * w; }
    }
    if (total > 0) { for (k = 0; k < NP; k += 1) { out[k] /= total; } }
    return out;
  }

  return {
    LAMBDAS: LAMBDAS, BANDS: BANDS, PIGMENTS: PIGMENTS, TARGETS: TARGETS,
    REF_CONC: REF_CONC,
    spectrumOf: spectrumOf, mixRGB: mixRGB, mixRGBFrom: mixRGBFrom, mixHex: mixHex, reflectanceToRGB: reflectanceToRGB,
    rgbToHex: rgbToHex, hexToRgb: hexToRgb,
    rgbToOklab: rgbToOklab, deltaE: deltaE, matchPercent: matchPercent,
    TIERS: TIERS, tierOf: tierOf, mixConcentrations: mixConcentrations
  };
});

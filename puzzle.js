/* 도비 퀸즈 · 퍼즐 엔진 (생성기 + 사람 논리 솔버)
   규칙: N×N 격자 · 색 구역 N개 · 각 구역/행/열마다 도비 1마리 · 서로 8방향 접촉 금지
   생성기는 "추측 없이 사람 논리만으로 끝까지 풀리는 판"만 내보냅니다.
   서버 없음 · 외부 요청 없음 · 브라우저(window.DobbyPuzzle)와 Node(module.exports) 공용. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) { module.exports = api; }
  root.DobbyPuzzle = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  /* ------------------------------------------------------------ 난수(시드 고정) */
  function hashSeed(str) {
    var h = 2166136261 >>> 0;
    str = String(str);
    for (var i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function mulberry32(a) {
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ------------------------------------------------------------ 정답 배치 만들기
     행마다 1마리·열마다 1마리 = 열의 순열. 인접 행끼리 열 차이가 1 이하이면 대각 접촉. */
  function randomSolution(n, rnd) {
    var cols = new Array(n), used = new Uint8Array(n), order = [], ok = false;

    function rec(r) {
      if (r === n) { return true; }
      var i, c, j, tmp;
      for (i = 0; i < n; i += 1) { order[i] = i; }
      for (i = n - 1; i > 0; i -= 1) {
        j = Math.floor(rnd() * (i + 1));
        tmp = order[i]; order[i] = order[j]; order[j] = tmp;
      }
      for (i = 0; i < n; i += 1) {
        c = order[i];
        if (used[c]) { continue; }
        if (r > 0 && Math.abs(c - cols[r - 1]) < 2) { continue; }
        cols[r] = c; used[c] = 1;
        if (rec(r + 1)) { return true; }
        used[c] = 0;
      }
      return false;
    }

    ok = rec(0);
    return ok ? cols : null;
  }

  /* ------------------------------------------------------------ 색 구역 나누기
     정답 칸을 씨앗으로 삼아 4방향으로 자라게 하면 구역은 항상 한 덩어리(연결)입니다. */
  function growRegions(n, sol, rnd) {
    var N = n * n;
    var reg = new Int8Array(N).fill(-1);
    var frontier = [], s, r, c, i, k, nb, list, pick, total, cell, g;

    for (r = 0; r < n; r += 1) { reg[r * n + sol[r]] = r; }
    for (g = 0; g < n; g += 1) {
      frontier.push([]);
      r = g; c = sol[g];
      // 자기 칸에서 시작해 이웃을 후보로
      for (k = 0; k < 4; k += 1) {
        var rr = r + [1, -1, 0, 0][k], cc = c + [0, 0, 1, -1][k];
        if (rr >= 0 && rr < n && cc >= 0 && cc < n && reg[rr * n + cc] === -1) {
          frontier[g].push(rr * n + cc);
        }
      }
    }

    var remaining = N - n;
    var guard = 0;
    while (remaining > 0 && guard < N * 40) {
      guard += 1;
      // 후보가 남은 구역 중 하나를 고르고, 그 구역의 후보 칸 하나를 채웁니다.
      list = [];
      total = 0;
      for (g = 0; g < n; g += 1) {
        if (frontier[g].length) { list.push(g); total += frontier[g].length; }
      }
      if (!list.length) { break; }
      var pickG = list[Math.floor(rnd() * list.length)];
      var f = frontier[pickG];
      pick = Math.floor(rnd() * f.length);
      cell = f[pick];
      f[pick] = f[f.length - 1]; f.pop();
      if (reg[cell] !== -1) { continue; }
      reg[cell] = pickG;
      remaining -= 1;
      r = (cell / n) | 0; c = cell - r * n;
      for (k = 0; k < 4; k += 1) {
        var r2 = r + [1, -1, 0, 0][k], c2 = c + [0, 0, 1, -1][k];
        if (r2 >= 0 && r2 < n && c2 >= 0 && c2 < n && reg[r2 * n + c2] === -1) {
          frontier[pickG].push(r2 * n + c2);
        }
      }
    }
    if (remaining !== 0) { return null; }
    // 구역 번호는 "그 구역의 도비가 있는 행" 기준이라 이미 0..n-1 입니다.
    return reg;
  }

  /* ------------------------------------------------------------ 해 나열 (최대 limit개) */
  function enumerateSolutions(n, reg, limit) {
    var out = [], usedC = new Uint8Array(n), usedG = new Uint8Array(n), cols = new Int8Array(n);
    (function rec(r) {
      if (out.length >= limit) { return; }
      if (r === n) { out.push(Array.prototype.slice.call(cols)); return; }
      for (var c = 0; c < n; c += 1) {
        if (usedC[c]) { continue; }
        var g = reg[r * n + c];
        if (usedG[g]) { continue; }
        if (r > 0 && Math.abs(c - cols[r - 1]) < 2) { continue; }
        usedC[c] = 1; usedG[g] = 1; cols[r] = c;
        rec(r + 1);
        usedC[c] = 0; usedG[g] = 0;
        if (out.length >= limit) { return; }
      }
    })(0);
    return out;
  }

  function cellNeighbors(n, cell) {
    var r = (cell / n) | 0, c = cell - r * n, out = [];
    if (r > 0) { out.push(cell - n); }
    if (r < n - 1) { out.push(cell + n); }
    if (c > 0) { out.push(cell - 1); }
    if (c < n - 1) { out.push(cell + 1); }
    return out;
  }

  function shuffleArr(a, rnd) {
    for (var i = a.length - 1; i > 0; i -= 1) {
      var j = Math.floor(rnd() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function regionCellsOf(reg, n, g) {
    var out = [], i;
    for (i = 0; i < n * n; i += 1) { if (reg[i] === g) { out.push(i); } }
    return out;
  }

  function connectedWithout(reg, n, g, removed) {
    var cells = regionCellsOf(reg, n, g).filter(function (x) { return x !== removed; });
    if (!cells.length) { return false; }
    var inSet = {}, seen = {}, stack = [cells[0]], cnt = 1;
    cells.forEach(function (x) { inSet[x] = 1; });
    seen[cells[0]] = 1;
    while (stack.length) {
      var v = stack.pop(), nb = cellNeighbors(n, v), k;
      for (k = 0; k < nb.length; k += 1) {
        if (inSet[nb[k]] && !seen[nb[k]]) { seen[nb[k]] = 1; cnt += 1; stack.push(nb[k]); }
      }
    }
    return cnt === cells.length;
  }

  /* 구역 다듬기: 정답이 아닌 다른 해를 하나씩 깨서 유일해로 만듭니다.
     - 다른 해의 별 칸을 이웃 구역으로 옮기면 그 해는 성립하지 않게 됩니다.
     - 옮긴 뒤에도 구역이 한 덩어리인지, 최소 크기(minSize) 이상인지 확인합니다. */
  function refineRegions(n, sol, reg, rnd, maxIter, minSize) {
    var target = sol.join(","), iters, key = function (a) { return a.join(","); };
    for (iters = 0; iters < maxIter; iters += 1) {
      var sols = enumerateSolutions(n, reg, 5), others = [], i;
      for (i = 0; i < sols.length; i += 1) { if (key(sols[i]) !== target) { others.push(sols[i]); } }
      if (!others.length) { return { solved: true, iters: iters }; }
      var B = others[Math.floor(rnd() * others.length)];
      var cands = [], r;
      for (r = 0; r < n; r += 1) { if (B[r] !== sol[r]) { cands.push(r * n + B[r]); } }
      shuffleArr(cands, rnd);
      var moved = false;
      for (i = 0; i < cands.length && !moved; i += 1) {
        var x = cands[i], g = reg[x];
        var hs = shuffleArr(cellNeighbors(n, x).filter(function (nb) { return reg[nb] !== g; }), rnd);
        for (var j = 0; j < hs.length; j += 1) {
          if (regionCellsOf(reg, n, g).length - 1 < (minSize || 1)) { break; }
          if (!connectedWithout(reg, n, g, x)) { continue; }
          reg[x] = reg[hs[j]];
          moved = true;
          break;
        }
      }
      if (!moved) { return { solved: false, iters: iters }; }
    }
    return { solved: enumerateSolutions(n, reg, 2).length === 1, iters: iters };
  }

  /* ------------------------------------------------------------ 상태(후보/도비) */
  function makeState(n, regions, stars, xs) {
    var N = n * n, i, r, c;
    var s = {
      n: n, N: N, reg: regions,
      cand: new Uint8Array(N), star: new Uint8Array(N),
      rowStar: new Uint8Array(n), colStar: new Uint8Array(n), regStar: new Uint8Array(n),
      rowCnt: new Uint8Array(n), colCnt: new Uint8Array(n), regCnt: new Uint8Array(n),
      dead: false
    };
    for (i = 0; i < N; i += 1) {
      s.cand[i] = 1;
      r = (i / n) | 0; c = i - r * n;
      s.rowCnt[r] += 1; s.colCnt[c] += 1; s.regCnt[regions[i]] += 1;
    }
    if (stars) {
      for (i = 0; i < stars.length; i += 1) {
        if (stars[i] >= 0 && stars[i] < N) { place(s, stars[i]); }
      }
    }
    if (xs) {
      for (i = 0; i < xs.length; i += 1) {
        if (xs[i] >= 0 && xs[i] < N && s.cand[xs[i]]) { removeCand(s, xs[i]); }
      }
    }
    isDead(s);
    return s;
  }

  function cloneState(s) {
    return {
      n: s.n, N: s.N, reg: s.reg,
      cand: s.cand.slice(0), star: s.star.slice(0),
      rowStar: s.rowStar.slice(0), colStar: s.colStar.slice(0), regStar: s.regStar.slice(0),
      rowCnt: s.rowCnt.slice(0), colCnt: s.colCnt.slice(0), regCnt: s.regCnt.slice(0),
      dead: s.dead
    };
  }

  function removeCand(s, i) {
    if (!s.cand[i]) { return; }
    s.cand[i] = 0;
    var n = s.n, r = (i / n) | 0, c = i - r * n;
    s.rowCnt[r] -= 1; s.colCnt[c] -= 1; s.regCnt[s.reg[i]] -= 1;
  }

  function place(s, i) {
    if (s.dead) { return false; }
    if (s.star[i]) { return true; }
    var n = s.n, r = (i / n) | 0, c = i - r * n, g = s.reg[i], k, j, dr, dc, rr, cc;
    if (!s.cand[i] || s.rowStar[r] || s.colStar[c] || s.regStar[g]) { s.dead = true; return false; }
    s.star[i] = 1; removeCand(s, i);
    s.rowStar[r] = 1; s.colStar[c] = 1; s.regStar[g] = 1;
    for (k = 0; k < n; k += 1) {
      removeCand(s, r * n + k);
      removeCand(s, k * n + c);
    }
    for (j = 0; j < s.N; j += 1) { if (s.reg[j] === g) { removeCand(s, j); } }
    for (dr = -1; dr <= 1; dr += 1) {
      for (dc = -1; dc <= 1; dc += 1) {
        if (!dr && !dc) { continue; }
        rr = r + dr; cc = c + dc;
        if (rr >= 0 && rr < n && cc >= 0 && cc < n) { removeCand(s, rr * n + cc); }
      }
    }
    return !isDead(s);
  }

  function isDead(s) {
    if (s.dead) { return true; }
    var n = s.n, r, c, g;
    for (r = 0; r < n; r += 1) { if (!s.rowStar[r] && s.rowCnt[r] === 0) { s.dead = true; return true; } }
    for (c = 0; c < n; c += 1) { if (!s.colStar[c] && s.colCnt[c] === 0) { s.dead = true; return true; } }
    for (g = 0; g < n; g += 1) { if (!s.regStar[g] && s.regCnt[g] === 0) { s.dead = true; return true; } }
    return false;
  }

  function rowCells(s, r) {
    var out = [], n = s.n, c;
    for (c = 0; c < n; c += 1) { if (s.cand[r * n + c]) { out.push(r * n + c); } }
    return out;
  }
  function colCells(s, c) {
    var out = [], n = s.n, r;
    for (r = 0; r < n; r += 1) { if (s.cand[r * n + c]) { out.push(r * n + c); } }
    return out;
  }
  function regCells(s, g) {
    var out = [], i;
    for (i = 0; i < s.N; i += 1) { if (s.cand[i] && s.reg[i] === g) { out.push(i); } }
    return out;
  }

  var ROW_WORD = ["이 가로줄", "이 세로줄", "이 색 구역"];

  /* ------------------------------------------------------------ 논리 스텝 하나
     level 1: 단독 칸 확정 (+ 확정 시 행·열·구역·8방향 소거)
     level 2: 구역↔줄 교집합 소거(포인팅/클레이밍)
     level 3: 1수 모순 소거 + N구역↔N줄 묶음 소거 */
  function nextStep(s, level) {
    var n = s.n, r, c, g, i, k, cells, dirs, seenRow, seenCol, mask, cnt, out;

    if (level === undefined || level === null) { level = 3; }
    if (isDead(s)) { return { type: "dead" }; }

    /* (a) 단독 칸 확정 */
    for (r = 0; r < n; r += 1) {
      if (!s.rowStar[r] && s.rowCnt[r] === 1) {
        i = rowCells(s, r)[0];
        if (place(s, i)) { return { type: "star", action: "place", cells: [i], tech: "row-single", level: 1, reason: "이 가로줄엔 빈칸이 하나뿐이에요 — 여기에 도비!" }; }
        return { type: "dead" };
      }
    }
    for (c = 0; c < n; c += 1) {
      if (!s.colStar[c] && s.colCnt[c] === 1) {
        i = colCells(s, c)[0];
        if (place(s, i)) { return { type: "star", action: "place", cells: [i], tech: "col-single", level: 1, reason: "이 세로줄엔 빈칸이 하나뿐이에요 — 여기에 도비!" }; }
        return { type: "dead" };
      }
    }
    for (g = 0; g < n; g += 1) {
      if (!s.regStar[g] && s.regCnt[g] === 1) {
        i = regCells(s, g)[0];
        if (place(s, i)) { return { type: "star", action: "place", cells: [i], tech: "reg-single", level: 1, reason: "이 색 구역엔 빈칸이 하나 남았어요 — 여기에 도비!" }; }
        return { type: "dead" };
      }
    }

    if (level >= 2) {
      /* (c) 구역의 후보가 한 줄에만 → 그 줄의 다른 구역 칸 소거 */
      for (g = 0; g < n; g += 1) {
        if (s.regStar[g]) { continue; }
        cells = regCells(s, g);
        if (cells.length < 2) { continue; }
        var rowsAre = true, row0 = (cells[0] / n) | 0;
        for (k = 1; k < cells.length; k += 1) { if (((cells[k] / n) | 0) !== row0) { rowsAre = false; break; } }
        if (rowsAre) {
          out = [];
          for (c = 0; c < n; c += 1) {
            i = row0 * n + c;
            if (s.cand[i] && s.reg[i] !== g) { out.push(i); }
          }
          if (out.length) {
            for (k = 0; k < out.length; k += 1) { removeCand(s, out[k]); }
            if (isDead(s)) { return { type: "dead" }; }
            return { type: "x", action: "x", cells: out, tech: "region-pointing-row", level: 2, reason: "이 색 구역의 후보가 모두 한 가로줄에 모여 있어요. 그 줄의 다른 칸은 도비가 올 수 없어요." };
          }
        }
        var colsAre = true, col0 = cells[0] % n;
        for (k = 1; k < cells.length; k += 1) { if ((cells[k] % n) !== col0) { colsAre = false; break; } }
        if (colsAre) {
          out = [];
          for (r = 0; r < n; r += 1) {
            i = r * n + col0;
            if (s.cand[i] && s.reg[i] !== g) { out.push(i); }
          }
          if (out.length) {
            for (k = 0; k < out.length; k += 1) { removeCand(s, out[k]); }
            if (isDead(s)) { return { type: "dead" }; }
            return { type: "x", action: "x", cells: out, tech: "region-pointing-col", level: 2, reason: "이 색 구역의 후보가 모두 한 세로줄에 모여 있어요. 그 줄의 다른 칸은 지울 수 있어요." };
          }
        }
      }

      /* (d) 한 줄의 후보가 한 구역에만 → 그 구역의 다른 줄 칸 소거 */
      for (r = 0; r < n; r += 1) {
        if (s.rowStar[r]) { continue; }
        cells = rowCells(s, r);
        if (cells.length < 2) { continue; }
        var g0 = s.reg[cells[0]], sameG = true;
        for (k = 1; k < cells.length; k += 1) { if (s.reg[cells[k]] !== g0) { sameG = false; break; } }
        if (sameG) {
          out = [];
          cells = regCells(s, g0);
          for (k = 0; k < cells.length; k += 1) { if (((cells[k] / n) | 0) !== r) { out.push(cells[k]); } }
          if (out.length) {
            for (k = 0; k < out.length; k += 1) { removeCand(s, out[k]); }
            if (isDead(s)) { return { type: "dead" }; }
            return { type: "x", action: "x", cells: out, tech: "row-claiming", level: 2, reason: "이 가로줄의 후보가 모두 한 색 구역에 있어요. 그 구역의 다른 칸은 지울 수 있어요." };
          }
        }
      }
      for (c = 0; c < n; c += 1) {
        if (s.colStar[c]) { continue; }
        cells = colCells(s, c);
        if (cells.length < 2) { continue; }
        var g1 = s.reg[cells[0]], sameG2 = true;
        for (k = 1; k < cells.length; k += 1) { if (s.reg[cells[k]] !== g1) { sameG2 = false; break; } }
        if (sameG2) {
          out = [];
          cells = regCells(s, g1);
          for (k = 0; k < cells.length; k += 1) { if ((cells[k] % n) !== c) { out.push(cells[k]); } }
          if (out.length) {
            for (k = 0; k < out.length; k += 1) { removeCand(s, out[k]); }
            if (isDead(s)) { return { type: "dead" }; }
            return { type: "x", action: "x", cells: out, tech: "col-claiming", level: 2, reason: "이 세로줄의 후보가 모두 한 색 구역에 있어요. 그 구역의 다른 칸은 지울 수 있어요." };
          }
        }
      }
    }

    if (level >= 3) {
      /* (f) N구역 ↔ N줄 묶음 소거 (k = 2, 3) */
      var kk, combo, combos = [], j;
      for (kk = 2; kk <= 3 && kk <= n; kk += 1) {
        combos = kCombos(n, kk);
        for (j = 0; j < combos.length; j += 1) {
          combo = combos[j];
          var rmask = 0, cmask = 0, okAll = true, hasEmpty = false;
          for (k = 0; k < combo.length; k += 1) {
            g = combo[k];
            if (s.regStar[g]) { okAll = false; break; }
            cells = regCells(s, g);
            if (!cells.length) { hasEmpty = true; break; }
            for (var t = 0; t < cells.length; t += 1) {
              rmask |= (1 << ((cells[t] / n) | 0));
              cmask |= (1 << (cells[t] % n));
            }
          }
          if (!okAll || hasEmpty) { continue; }
          if (popcount(rmask) === combo.length) {
            out = [];
            for (r = 0; r < n; r += 1) {
              if (!(rmask & (1 << r))) { continue; }
              for (c = 0; c < n; c += 1) {
                i = r * n + c;
                if (s.cand[i] && combo.indexOf(s.reg[i]) === -1) { out.push(i); }
              }
            }
            if (out.length) {
              for (k = 0; k < out.length; k += 1) { removeCand(s, out[k]); }
              if (isDead(s)) { return { type: "dead" }; }
              return { type: "x", action: "x", cells: out, tech: "regions-in-rows", level: 3, reason: "색 구역 " + combo.length + "개가 가로줄 " + combo.length + "개에만 갇혀 있어요. 그 줄의 다른 칸은 지울 수 있어요." };
            }
          }
          if (popcount(cmask) === combo.length) {
            out = [];
            for (c = 0; c < n; c += 1) {
              if (!(cmask & (1 << c))) { continue; }
              for (r = 0; r < n; r += 1) {
                i = r * n + c;
                if (s.cand[i] && combo.indexOf(s.reg[i]) === -1) { out.push(i); }
              }
            }
            if (out.length) {
              for (k = 0; k < out.length; k += 1) { removeCand(s, out[k]); }
              if (isDead(s)) { return { type: "dead" }; }
              return { type: "x", action: "x", cells: out, tech: "regions-in-cols", level: 3, reason: "색 구역 " + combo.length + "개가 세로줄 " + combo.length + "개에만 갇혀 있어요. 그 줄의 다른 칸은 지울 수 있어요." };
            }
          }
        }
      }
      /* (f') N줄 ↔ N구역 묶음 소거 */
      for (kk = 2; kk <= 3 && kk <= n; kk += 1) {
        combos = kCombos(n, kk);
        for (j = 0; j < combos.length; j += 1) {
          combo = combos[j];
          var regMask = 0, okAll2 = true, empty2 = false;
          for (k = 0; k < combo.length; k += 1) {
            r = combo[k];
            if (s.rowStar[r]) { okAll2 = false; break; }
            cells = rowCells(s, r);
            if (!cells.length) { empty2 = true; break; }
            for (var t2 = 0; t2 < cells.length; t2 += 1) { regMask |= (1 << s.reg[cells[t2]]); }
          }
          if (!okAll2 || empty2) { continue; }
          if (popcount(regMask) === combo.length) {
            out = [];
            for (i = 0; i < s.N; i += 1) {
              if (s.cand[i] && (regMask & (1 << s.reg[i])) && combo.indexOf((i / n) | 0) === -1) { out.push(i); }
            }
            if (out.length) {
              for (k = 0; k < out.length; k += 1) { removeCand(s, out[k]); }
              if (isDead(s)) { return { type: "dead" }; }
              return { type: "x", action: "x", cells: out, tech: "rows-in-regions", level: 3, reason: "가로줄 " + combo.length + "개가 색 구역 " + combo.length + "개에만 갇혀 있어요. 그 구역의 다른 칸은 지울 수 있어요." };
            }
          }
        }
      }
      for (kk = 2; kk <= 3 && kk <= n; kk += 1) {
        combos = kCombos(n, kk);
        for (j = 0; j < combos.length; j += 1) {
          combo = combos[j];
          var regMask2 = 0, okAll3 = true, empty3 = false;
          for (k = 0; k < combo.length; k += 1) {
            c = combo[k];
            if (s.colStar[c]) { okAll3 = false; break; }
            cells = colCells(s, c);
            if (!cells.length) { empty3 = true; break; }
            for (var t3 = 0; t3 < cells.length; t3 += 1) { regMask2 |= (1 << s.reg[cells[t3]]); }
          }
          if (!okAll3 || empty3) { continue; }
          if (popcount(regMask2) === combo.length) {
            out = [];
            for (i = 0; i < s.N; i += 1) {
              if (s.cand[i] && (regMask2 & (1 << s.reg[i])) && combo.indexOf(i % n) === -1) { out.push(i); }
            }
            if (out.length) {
              for (k = 0; k < out.length; k += 1) { removeCand(s, out[k]); }
              if (isDead(s)) { return { type: "dead" }; }
              return { type: "x", action: "x", cells: out, tech: "cols-in-regions", level: 3, reason: "세로줄 " + combo.length + "개가 색 구역 " + combo.length + "개에만 갇혀 있어요. 그 구역의 다른 칸은 지울 수 있어요." };
            }
          }
        }
      }

      /* (e) 1수 모순: 여기에 놓으면 바로 막히는 칸 소거 */
      var order = [];
      for (i = 0; i < s.N; i += 1) { if (s.cand[i]) { order.push(i); } }
      for (k = 0; k < order.length; k += 1) {
        i = order[k];
        if (!s.cand[i]) { continue; }
        var trial = cloneState(s);
        if (!place(trial, i)) {
          removeCand(s, i);
          if (isDead(s)) { return { type: "dead" }; }
          return { type: "x", action: "x", cells: [i], tech: "contradiction", level: 3, reason: "여기에 도비를 놓으면 바로 규칙이 깨져요. 그래서 이 칸은 아니에요." };
        }
        // 가벼운 전파만 (단독 칸 확정)
        var guard = 0, bad = false;
        while (guard < 40) {
          guard += 1;
          var done = false, rr, cc, jj;
          for (rr = 0; rr < n && !done; rr += 1) {
            if (!trial.rowStar[rr] && trial.rowCnt[rr] === 1) { if (!place(trial, rowCells(trial, rr)[0])) { bad = true; done = true; } }
          }
          for (cc = 0; cc < n && !done; cc += 1) {
            if (!trial.colStar[cc] && trial.colCnt[cc] === 1) { if (!place(trial, colCells(trial, cc)[0])) { bad = true; done = true; } }
          }
          for (jj = 0; jj < n && !done; jj += 1) {
            if (!trial.regStar[jj] && trial.regCnt[jj] === 1) { if (!place(trial, regCells(trial, jj)[0])) { bad = true; done = true; } }
          }
          if (bad || !done) { break; }
        }
        if (bad || trial.dead) {
          removeCand(s, i);
          if (isDead(s)) { return { type: "dead" }; }
          return { type: "x", action: "x", cells: [i], tech: "contradiction", level: 3, reason: "여기에 도비를 놓으면 다른 줄이나 구역이 빈 채로 막혀요. 그래서 이 칸은 아니에요." };
        }
      }
    }

    return { type: "none" };
  }

  function popcount(v) {
    var c = 0;
    while (v) { v &= v - 1; c += 1; }
    return c;
  }

  function kCombos(n, k) {
    var out = [];
    (function rec(start, cur) {
      if (cur.length === k) { out.push(cur.slice(0)); return; }
      for (var i = start; i < n; i += 1) { cur.push(i); rec(i + 1, cur); cur.pop(); }
    })(0, []);
    return out;
  }

  function countStars(s) {
    var c = 0, i;
    for (i = 0; i < s.N; i += 1) { if (s.star[i]) { c += 1; } }
    return c;
  }

  /* ------------------------------------------------------------ 사람 논리로 풀기 */
  function solveHuman(puz, level) {
    var s = makeState(puz.size, puz.regions);
    var steps = [], guard = 0, st;
    while (guard < 900) {
      guard += 1;
      st = nextStep(s, level);
      if (st.type === "dead") { return { solved: false, dead: true, steps: steps, level: level }; }
      if (st.type === "none") { break; }
      steps.push(st);
      if (countStars(s) === puz.size) { break; }
    }
    var okAll = true, r;
    for (r = 0; r < puz.size; r += 1) { if (!s.rowStar[r]) { okAll = false; break; } }
    return {
      solved: okAll && !s.dead,
      dead: !!s.dead,
      steps: steps,
      level: level,
      state: s
    };
  }

  /* ------------------------------------------------------------ 정답 개수 세기(유일해 확인) */
  function countSolutions(puz, limit) {
    var n = puz.size, reg = puz.regions;
    var usedCol = new Uint8Array(n), usedReg = new Uint8Array(n), cols = new Int8Array(n);
    var count = 0;
    (function rec(r) {
      if (count >= limit) { return; }
      if (r === n) { count += 1; return; }
      for (var c = 0; c < n; c += 1) {
        if (usedCol[c]) { continue; }
        var g = reg[r * n + c];
        if (usedReg[g]) { continue; }
        if (r > 0 && Math.abs(c - cols[r - 1]) < 2) { continue; }
        usedCol[c] = 1; usedReg[g] = 1; cols[r] = c;
        rec(r + 1);
        usedCol[c] = 0; usedReg[g] = 0;
        if (count >= limit) { return; }
      }
    })(0);
    return count;
  }

  /* ------------------------------------------------------------ 정답 검사 */
  function checkSolution(puz, cols) {
    var n = puz.size, reg = puz.regions, r, c, seenR = {}, seenC = {}, seenG = {};
    if (!cols || cols.length !== n) { return false; }
    for (r = 0; r < n; r += 1) {
      c = cols[r];
      if (c < 0 || c >= n) { return false; }
      if (seenR[r] || seenC[c]) { return false; }
      var g = reg[r * n + c];
      if (seenG[g]) { return false; }
      seenR[r] = 1; seenC[c] = 1; seenG[g] = 1;
      if (r > 0 && Math.abs(cols[r - 1] - c) < 2) { return false; }
    }
    return Object.keys(seenG).length === n;
  }

  /* ------------------------------------------------------------ 난이도 등급 */
  function gradePuzzle(puz) {
    var r1 = solveHuman(puz, 1);
    if (r1.solved) { return { level: 1, steps: r1.steps }; }
    var r2 = solveHuman(puz, 2);
    if (r2.solved) { return { level: 2, steps: r2.steps }; }
    var r3 = solveHuman(puz, 3);
    if (r3.solved) { return { level: 3, steps: r3.steps }; }
    return { level: 0, steps: [] };
  }

  /* ------------------------------------------------------------ 만들기(생성기)
     opts: { target:1|2|3, maxAttempts }
     - 유일해 확인 + 사람 논리 풀이 통과한 판만 후보
     - target 등급 이상을 먼저 잡고, 없으면 시도 한도 안에서 가장 높은 등급을 채택
     - 절대 "찍어야 풀리는 판"은 내보내지 않음 (통과 판이 나올 때까지 계속) */
  function generate(size, seedStr, opts) {
    opts = opts || {};
    var n = size;
    var rnd = mulberry32(hashSeed(seedStr));
    var cap = opts.maxAttempts || (n >= 9 ? 220 : 140);
    var preferLo = n <= 6 ? 1 : 2;
    var preferHi = n <= 6 ? 2 : 3;
    var fallback = null, attempts = 0, t;

    while (attempts < cap) {
      attempts += 1;
      var sol = randomSolution(n, rnd);
      if (!sol) { continue; }
      var reg = growRegions(n, sol, rnd);
      if (!reg) { continue; }
      var rr = refineRegions(n, sol, reg, rnd, 40, 2);
      if (!rr.solved) { continue; }
      var puz = { size: n, regions: reg, solution: sol };
      if (countSolutions(puz, 2) !== 1) { continue; }
      var g = gradePuzzle(puz);
      if (!g.level) { continue; }
      var cand = { puz: puz, level: g.level };
      if (!fallback) { fallback = cand; }
      if (g.level >= preferLo && g.level <= preferHi) { fallback = cand; break; }
    }

    if (!fallback) { return null; }
    return {
      size: n,
      regions: fallback.puz.regions,
      solution: fallback.puz.solution,
      level: fallback.level,
      attempts: attempts,
      seed: String(seedStr)
    };
  }

  /* ------------------------------------------------------------ 플레이 화면용: 힌트 한 스텝 */
  function hint(puz, stars, xs) {
    var s = makeState(puz.size, puz.regions, stars, xs);
    if (isDead(s)) { return { type: "dead" }; }
    var st = nextStep(s, 3);
    return st;
  }

  return {
    generate: generate,
    solveHuman: solveHuman,
    gradePuzzle: gradePuzzle,
    countSolutions: countSolutions,
    checkSolution: checkSolution,
    makeState: makeState,
    nextStep: nextStep,
    hint: hint,
    hashSeed: hashSeed,
    mulberry32: mulberry32
  };
});

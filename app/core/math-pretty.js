/* 28考研全周期打卡 · 离线出版级数学公式排版引擎（真实考卷印刷体，零外网依赖） */
(function () {
  function escHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // Extract a balanced tag block starting at `pos` (e.g. <sub>...</sub> or <sup>...</sup> with nested tags)
  function matchBalancedTagAt(str, pos, tagName) {
    var openRe = new RegExp("^<" + tagName + "\\b[^>]*>", "i");
    var mOpen = str.slice(pos).match(openRe);
    if (!mOpen) return null;
    var depth = 1;
    var startInner = pos + mOpen[0].length;
    var re = new RegExp("<(/?)" + tagName + "\\b[^>]*>", "gi");
    re.lastIndex = startInner;
    var mt;
    while ((mt = re.exec(str))) {
      if (mt[1] === "/") depth--;
      else depth++;
      if (depth === 0) {
        return {
          fullEnd: re.lastIndex,
          inner: str.slice(startInner, mt.index)
        };
      }
    }
    return null;
  }

  // Convert HTML-tagged big operators (∫<sub>..</sub><sup>..</sup>, ∑<sub>..</sub><sup>..</sup>,
  // ∬<sub>..</sub>, lim<sub>..</sub>, |<sub>..</sub><sup>..</sup>) into textbook stacked layouts
  function renderHtmlBigOps(str) {
    if (!str || (str.indexOf("∫") === -1 && str.indexOf("∬") === -1 && str.indexOf("∑") === -1 && str.indexOf("lim") === -1 && str.indexOf("|<sub") === -1)) {
      return str;
    }
    var out = "";
    var i = 0, n = str.length;
    while (i < n) {
      // 1. Definite integral: ∫<sub>lo</sub><sup>hi</sup> or ∫<sup>hi</sup><sub>lo</sub> or ∫<sub>lo</sub>
      if (str[i] === "∫") {
        var sub1 = matchBalancedTagAt(str, i + 1, "sub");
        if (sub1) {
          var sup1 = matchBalancedTagAt(str, sub1.fullEnd, "sup");
          if (sup1) {
            out += '<span class="mp-bigop mp-int"><span class="mp-bigop-sym">∫</span><span class="mp-int-lims"><span class="mp-int-hi">' +
              renderInlineInner(sup1.inner) + '</span><span class="mp-int-lo">' + renderInlineInner(sub1.inner) + '</span></span></span>';
            i = sup1.fullEnd;
            continue;
          }
          out += '<span class="mp-bigop mp-iint"><span class="mp-bigop-sym">∫</span><span class="mp-iint-sub">' +
            renderInlineInner(sub1.inner) + '</span></span>';
          i = sub1.fullEnd;
          continue;
        }
        var supOnly = matchBalancedTagAt(str, i + 1, "sup");
        if (supOnly) {
          var subAfter = matchBalancedTagAt(str, supOnly.fullEnd, "sub");
          if (subAfter) {
            out += '<span class="mp-bigop mp-int"><span class="mp-bigop-sym">∫</span><span class="mp-int-lims"><span class="mp-int-hi">' +
              renderInlineInner(supOnly.inner) + '</span><span class="mp-int-lo">' + renderInlineInner(subAfter.inner) + '</span></span></span>';
            i = subAfter.fullEnd;
            continue;
          }
        }
      }

      // 2. Double integral: ∬<sub>D</sub>
      if (str[i] === "∬") {
        var subD = matchBalancedTagAt(str, i + 1, "sub");
        if (subD) {
          out += '<span class="mp-bigop mp-iint"><span class="mp-bigop-sym">∬</span><span class="mp-iint-sub">' +
            renderInlineInner(subD.inner) + '</span></span>';
          i = subD.fullEnd;
          continue;
        }
      }

      // 3. Summation: ∑<sub>lo</sub><sup>hi</sup> or ∑<sub>lo</sub>
      if (str[i] === "∑") {
        var sumSub = matchBalancedTagAt(str, i + 1, "sub");
        if (sumSub) {
          var sumSup = matchBalancedTagAt(str, sumSub.fullEnd, "sup");
          if (sumSup) {
            out += '<span class="mp-sum"><span class="mp-sum-hi">' + renderInlineInner(sumSup.inner) +
              '</span><span class="mp-sum-sym">∑</span><span class="mp-sum-lo">' + renderInlineInner(sumSub.inner) + '</span></span>';
            i = sumSup.fullEnd;
            continue;
          }
          out += '<span class="mp-sum"><span class="mp-sum-sym">∑</span><span class="mp-sum-lo">' +
            renderInlineInner(sumSub.inner) + '</span></span>';
          i = sumSub.fullEnd;
          continue;
        }
      }

      // 4. Limit: lim<sub>x→0</sub>
      if (str[i] === "l" && str.slice(i, i + 3) === "lim" && (i === 0 || !/[A-Za-z]/.test(str[i - 1]))) {
        var limSub = matchBalancedTagAt(str, i + 3, "sub");
        if (limSub) {
          out += '<span class="mp-lim"><span class="mp-lim-op">lim</span><span class="mp-lim-sub">' +
            renderInlineInner(limSub.inner) + '</span></span>';
          i = limSub.fullEnd;
          continue;
        }
      }

      // 5. Evaluation bar: |<sub>0</sub><sup>1</sup> or ]<sub>0</sub><sup>1</sup>
      if ((str[i] === "|" || str[i] === "]") && str.slice(i + 1, i + 5).toLowerCase() === "<sub") {
        var evSub = matchBalancedTagAt(str, i + 1, "sub");
        if (evSub) {
          var evSup = matchBalancedTagAt(str, evSub.fullEnd, "sup");
          if (evSup) {
            var barCh = str[i] === "|" ? '<span class="mp-eval-bar"></span>' : ']';
            out += '<span class="mp-eval">' + barCh + '<span class="mp-int-lims"><span class="mp-int-hi">' +
              renderInlineInner(evSup.inner) + '</span><span class="mp-int-lo">' + renderInlineInner(evSub.inner) + '</span></span></span>';
            i = evSup.fullEnd;
            continue;
          }
        }
      }

      out += str[i];
      i++;
    }
    return out;
  }

  // Render 2D matrices [[a, b], [c, d]] and determinants |a,b; c,d|
  function renderMatricesAndDets(str) {
    if (!str) return str;
    // 1. Matrices: [[row1], [row2], ...] where each row has comma-separated entries
    var out = "";
    var i = 0, n = str.length;
    while (i < n) {
      if (str[i] === "[" && str[i + 1] === "[") {
        // Find matching closing "]]" with balanced brackets
        var depth = 0, j = i, ok = false, inTag = false;
        while (j < n) {
          var ch = str[j];
          if (ch === "<") { inTag = true; j++; continue; }
          if (ch === ">") { inTag = false; j++; continue; }
          if (!inTag) {
            if (ch === "[") depth++;
            else if (ch === "]") {
              depth--;
              if (depth === 0) { ok = true; j++; break; }
            }
          }
          j++;
        }
        if (ok) {
          var block = str.slice(i, j);
          // Parse top-level rows inside outer [...]
          var inner = block.slice(1, -1).trim();
          var rows = [];
          var rIdx = 0, rLen = inner.length, validMat = true;
          while (rIdx < rLen) {
            while (rIdx < rLen && /[\s,，]/.test(inner[rIdx])) rIdx++;
            if (rIdx >= rLen) break;
            if (inner[rIdx] !== "[") { validMat = false; break; }
            var rd = 0, rk = rIdx, rt = false;
            while (rk < rLen) {
              if (inner[rk] === "<") rt = true;
              else if (inner[rk] === ">") rt = false;
              else if (!rt) {
                if (inner[rk] === "[") rd++;
                else if (inner[rk] === "]") { rd--; if (rd === 0) { rk++; break; } }
              }
              rk++;
            }
            if (rd !== 0) { validMat = false; break; }
            var rowStr = inner.slice(rIdx + 1, rk - 1);
            // Split rowStr by top-level commas (not inside () or tags)
            var cells = splitTopLevel(rowStr, ",");
            rows.push(cells);
            rIdx = rk;
          }
          if (validMat && rows.length >= 2) {
            var cols = rows[0].length;
            var sameCols = cols >= 1 && rows.every(function (r) { return r.length === cols; });
            if (sameCols) {
              // Check if immediately wrapped by |...| for determinant of matrix e.g. |[[...]]|
              var isDetWrap = out.endsWith("|") && str[j] === "|";
              if (isDetWrap) {
                out = out.slice(0, -1);
                j++;
              }
              var cls = isDetWrap ? "mp-det" : "mp-matrix";
              var cellsHtml = "";
              for (var rr = 0; rr < rows.length; rr++) {
                for (var cc = 0; cc < cols; cc++) {
                  cellsHtml += '<span class="mp-mat-cell">' + renderInlineInner(rows[rr][cc].trim()) + '</span>';
                }
              }
              out += '<span class="' + cls + '"><span class="' + cls + '-l"></span><span class="mp-mat-grid" style="--mp-cols:' + cols + '">' +
                cellsHtml + '</span><span class="' + cls + '-r"></span></span>';
              i = j;
              continue;
            }
          }
        }
      }
      out += str[i];
      i++;
    }

    // 2. Semicolon-separated determinants: |3,1,1,1; 1,3,1,1; 1,1,3,1; 1,1,1,3|
    out = out.replace(/\|([^|<>]+;[^|<>]+)\|/g, function (full, body) {
      var rawRows = body.split(";").map(function (r) { return r.trim(); }).filter(Boolean);
      if (rawRows.length < 2) return full;
      var parsed = rawRows.map(function (r) { return splitTopLevel(r, ","); });
      var cols = parsed[0].length;
      if (cols < 2 || !parsed.every(function (r) { return r.length === cols; })) return full;
      var html = "";
      for (var r = 0; r < parsed.length; r++) {
        for (var c = 0; c < cols; c++) {
          html += '<span class="mp-mat-cell">' + renderInlineInner(parsed[r][c].trim()) + '</span>';
        }
      }
      return '<span class="mp-det"><span class="mp-det-l"></span><span class="mp-mat-grid" style="--mp-cols:' + cols + '">' +
        html + '</span><span class="mp-det-r"></span></span>';
    });

    return out;
  }

  function splitTopLevel(str, sep) {
    var parts = [], buf = "", pDepth = 0, bDepth = 0, inTag = false;
    for (var i = 0; i < str.length; i++) {
      var ch = str[i];
      if (ch === "<") { inTag = true; buf += ch; continue; }
      if (ch === ">") { inTag = false; buf += ch; continue; }
      if (!inTag) {
        if (ch === "(") pDepth++;
        else if (ch === ")") pDepth = Math.max(0, pDepth - 1);
        else if (ch === "[") bDepth++;
        else if (ch === "]") bDepth = Math.max(0, bDepth - 1);
        else if (ch === sep && pDepth === 0 && bDepth === 0) {
          parts.push(buf);
          buf = "";
          continue;
        }
      }
      buf += ch;
    }
    parts.push(buf);
    return parts;
  }

  function renderSubSup(text) {
    return text.replace(/(<[^>]+>)|([^<]+)/g, function (_, tag, chunk) {
      if (tag) return tag;
      var s = chunk;
      s = s.replace(/([A-Za-z0-9\u0370-\u03FF\u2200-\u22FF\)\]])_\{([^{}]+)\}\^\{([^{}]+)\}/g,
        '$1<span class="mp-subsup"><span class="mp-sup">$3</span><span class="mp-sub">$2</span></span>');
      s = s.replace(/([A-Za-z0-9\u0370-\u03FF\u2200-\u22FF\)\]])\^\{([^{}]+)\}_\{([^{}]+)\}/g,
        '$1<span class="mp-subsup"><span class="mp-sup">$2</span><span class="mp-sub">$3</span></span>');
      s = s.replace(/([A-Za-z0-9\u0370-\u03FF\u2200-\u22FF\)\]])_([A-Za-z0-9+\-−]+)\^([A-Za-z0-9+\-−]+)/g,
        '$1<span class="mp-subsup"><span class="mp-sup">$3</span><span class="mp-sub">$2</span></span>');
      s = s.replace(/\^\{([^{}]+)\}/g, '<sup class="mp-sup">$1</sup>');
      s = s.replace(/_\{([^{}]+)\}/g, '<sub class="mp-sub">$1</sub>');
      s = s.replace(/\^\(([^()]+)\)/g, '<sup class="mp-sup">$1</sup>');
      s = s.replace(/\^([A-Za-z0-9αβγδεζηθλμνξπρστφψω∞*′−\-+]+)/g, '<sup class="mp-sup">$1</sup>');
      s = s.replace(/_(?!_)([A-Za-z0-9αβγδεζηθλμνξπρστφψω∞−\-+]+)/g, '<sub class="mp-sub">$1</sub>');
      return s;
    });
  }

  function renderBigOps(text) {
    return text.replace(/(<[^>]+>)|([^<]+)/g, function (_, tag, chunk) {
      if (tag) return tag;
      var s = chunk;
      s = s.replace(/\blim_\{([^{}]+)\}/g,
        '<span class="mp-lim"><span class="mp-lim-op">lim</span><span class="mp-lim-sub">$1</span></span>');
      s = s.replace(/\blim\(([^()]*→[^()]*)\)/g,
        '<span class="mp-lim"><span class="mp-lim-op">lim</span><span class="mp-lim-sub">$1</span></span>');
      s = s.replace(/∫_\{([^{}]+)\}\^\{([^{}]+)\}/g,
        '<span class="mp-bigop mp-int"><span class="mp-bigop-sym">∫</span><span class="mp-int-lims"><span class="mp-int-hi">$2</span><span class="mp-int-lo">$1</span></span></span>');
      s = s.replace(/∫_([A-Za-z0-9∞−\-]+)\^\{([^{}]+)\}/g,
        '<span class="mp-bigop mp-int"><span class="mp-bigop-sym">∫</span><span class="mp-int-lims"><span class="mp-int-hi">$2</span><span class="mp-int-lo">$1</span></span></span>');
      s = s.replace(/∫_([A-Za-z0-9∞−\-]+)\^([A-Za-z0-9∞−\-]+)/g,
        '<span class="mp-bigop mp-int"><span class="mp-bigop-sym">∫</span><span class="mp-int-lims"><span class="mp-int-hi">$2</span><span class="mp-int-lo">$1</span></span></span>');
      s = s.replace(/∫([₀₁₂₃₄₅₆₇₈₉])\^\{([^{}]+)\}/g,
        '<span class="mp-bigop mp-int"><span class="mp-bigop-sym">∫</span><span class="mp-int-lims"><span class="mp-int-hi">$2</span><span class="mp-int-lo">$1</span></span></span>');
      s = s.replace(/∫₀¹/g,
        '<span class="mp-bigop mp-int"><span class="mp-bigop-sym">∫</span><span class="mp-int-lims"><span class="mp-int-hi">1</span><span class="mp-int-lo">0</span></span></span>');
      s = s.replace(/[Σ∑]_\{([^{}]+)\}\^\{([^{}]+)\}/g,
        '<span class="mp-sum"><span class="mp-sum-hi">$2</span><span class="mp-sum-sym">∑</span><span class="mp-sum-lo">$1</span></span>');
      s = s.replace(/[Σ∑]_\{([^{}]+)\}/g,
        '<span class="mp-sum"><span class="mp-sum-sym">∑</span><span class="mp-sum-lo">$1</span></span>');
      s = s.replace(/Σ/g, '<span class="mp-sum-inline">∑</span>');
      s = s.replace(/∏/g, '<span class="mp-sum-inline">∏</span>');
      return s;
    });
  }

  function wrapBareBigOps(text) {
    // Wrap standalone ∫ / ∬ not already inside mp-bigop-sym
    return text.replace(/(<[^>]+>)|([^<]+)/g, function (_, tag, chunk) {
      if (tag) return tag;
      return chunk;
    }).replace(/(<span class="mp-bigop-sym">[∫∬]<\/span>)|(∬)|(∫)/g, function (m, kept, dbl, sgl) {
      if (kept) return kept;
      if (dbl) return '<span class="mp-int-inline">∬</span>';
      return '<span class="mp-int-inline">∫</span>';
    });
  }

  function stripOuterParens(s) {
    s = s.trim();
    if ((s.startsWith("(") && s.endsWith(")")) || (s.startsWith("[") && s.endsWith("]"))) {
      var open = s[0], close = s[s.length - 1], depth = 0, wraps = true, inTag = false;
      for (var i = 0; i < s.length - 1; i++) {
        var ch = s[i];
        if (ch === "<") { inTag = true; continue; }
        if (ch === ">") { inTag = false; continue; }
        if (inTag) continue;
        if (ch === open) depth++;
        else if (ch === close) { depth--; if (depth === 0) { wraps = false; break; } }
      }
      if (wraps) return s.slice(1, -1).trim();
    }
    return s;
  }

  function makeFrac(num, den) {
    return '<span class="mp-frac"><span class="mp-num">' + stripOuterParens(num) + '</span><span class="mp-den">' + stripOuterParens(den) + '</span></span>';
  }

  var ATOM_RE = /[A-Za-z0-9αβγδεζηθικλμνξοπρστυφχψωΓΔΘΛΞΠΣΦΨΩ∞∂√!′″²³⁴⁵⁶⁷⁸⁹⁰¹₀₁₂₃₄₅₆₇₈₉·.]/;
  var CN_OR_STOP_RE = /[\u4e00-\u9fa5，。；：、（）【】《》“”‘’？！]/;
  var FN_PREFIX_RE = /(?:arcsin|arccos|arctan|sinh|cosh|sin|cos|tan|cot|sec|csc|ln|log|exp|sgn|Sa|Re|Im|tr|min|max|[A-Za-z])$/;

  function tokenizeInline(str) {
    var tokens = [];
    var i = 0, n = str.length;
    while (i < n) {
      if (str[i] === "<" && /^<\/?[a-zA-Z]/.test(str.slice(i, i + 3))) {
        var mOpen = str.slice(i).match(/^<(sup|sub|span)\b[^>]*>/i);
        if (mOpen) {
          var tagName = mOpen[1].toLowerCase();
          var depth = 1;
          var j = i + mOpen[0].length;
          var reTag = new RegExp("<(/?)" + tagName + "\\b[^>]*>", "gi");
          reTag.lastIndex = j;
          var mt;
          var endPos = -1;
          while ((mt = reTag.exec(str))) {
            if (mt[1] === "/") depth--;
            else depth++;
            if (depth === 0) { endPos = reTag.lastIndex; break; }
          }
          if (endPos > 0) {
            tokens.push({ kind: "tagblock", text: str.slice(i, endPos), tag: tagName });
            i = endPos;
            continue;
          }
        }
        var gt = str.indexOf(">", i);
        if (gt > i) {
          tokens.push({ kind: "rawtag", text: str.slice(i, gt + 1) });
          i = gt + 1;
          continue;
        }
      }
      if (str[i] === "&") {
        var ent = str.slice(i).match(/^&[a-zA-Z0-9#]+;/);
        if (ent) {
          tokens.push({ kind: "entity", text: ent[0] });
          i += ent[0].length;
          continue;
        }
      }
      tokens.push({ kind: "char", text: str[i] });
      i++;
    }
    return tokens;
  }

  function joinTokens(tokens, a, b) {
    var out = "";
    for (var k = a; k < b; k++) out += tokens[k].text;
    return out;
  }

  function stripTagsPlain(s) {
    return s.replace(/<[^>]+>/g, "");
  }

  function isSpaceTok(t) {
    return t && t.kind === "char" && (t.text === " " || t.text === "\t" || t.text === "\u00a0");
  }

  function extractLeft(tokens, slashIdx) {
    var end = slashIdx;
    while (end > 0 && isSpaceTok(tokens[end - 1])) end--;
    if (end <= 0) return null;

    var cur = end - 1;
    while (cur >= 0 && tokens[cur].kind === "tagblock" && (tokens[cur].tag === "sup" || tokens[cur].tag === "sub")) {
      cur--;
    }
    if (cur < 0) return null;

    var start = cur;
    var tk = tokens[cur];
    if (tk.kind === "char" && (tk.text === ")" || tk.text === "]")) {
      var closeC = tk.text, openC = closeC === ")" ? "(" : "[";
      var depth = 1, p = cur - 1;
      while (p >= 0 && depth > 0) {
        if (tokens[p].kind === "char") {
          if (tokens[p].text === closeC) depth++;
          else if (tokens[p].text === openC) depth--;
        }
        p--;
      }
      if (depth !== 0) return null;
      start = p + 1;
      if (openC === "(") {
        var fp = start - 1;
        while (fp >= 0 && ((tokens[fp].kind === "char" && ATOM_RE.test(tokens[fp].text)) ||
          (tokens[fp].kind === "tagblock" && (tokens[fp].tag === "sub" || tokens[fp].tag === "sup")))) {
          fp--;
        }
        var prefixTxt = stripTagsPlain(joinTokens(tokens, fp + 1, start));
        if (prefixTxt && FN_PREFIX_RE.test(prefixTxt)) {
          start = fp + 1;
        }
      }
    } else if (tk.kind === "char" && tk.text === "|") {
      var p2 = cur - 1;
      while (p2 >= 0 && !(tokens[p2].kind === "char" && tokens[p2].text === "|")) p2--;
      if (p2 < 0) return null;
      start = p2;
    } else if (tk.kind === "tagblock" && tk.tag === "span") {
      start = cur;
      var p3 = start - 1;
      while (p3 >= 0 && ((tokens[p3].kind === "char" && ATOM_RE.test(tokens[p3].text)) ||
        (tokens[p3].kind === "tagblock" && (tokens[p3].tag === "sub" || tokens[p3].tag === "sup")))) {
        p3--;
      }
      start = p3 + 1;
    } else if (tk.kind === "char" && ATOM_RE.test(tk.text)) {
      var p4 = cur - 1;
      while (p4 >= 0) {
        var t4 = tokens[p4];
        if (t4.kind === "char" && ATOM_RE.test(t4.text)) { p4--; continue; }
        if (t4.kind === "tagblock" && (t4.tag === "sup" || t4.tag === "sub" || t4.tag === "b")) { p4--; continue; }
        if (t4.kind === "tagblock" && t4.tag === "span" && /mp-sqrt|mp-subsup|mp-fn|mp-eval/.test(t4.text)) { p4--; continue; }
        break;
      }
      start = p4 + 1;
      if (start >= 2 && isSpaceTok(tokens[start - 1])) {
        var fnEnd = start - 1;
        var fnStart = fnEnd - 1;
        while (fnStart >= 0 && tokens[fnStart].kind === "char" && /[A-Za-z]/.test(tokens[fnStart].text)) fnStart--;
        var fnWord = joinTokens(tokens, fnStart + 1, fnEnd);
        if (/^(?:sin|cos|tan|cot|sec|csc|arcsin|arccos|arctan|ln|log|exp)$/.test(fnWord)) {
          start = fnStart + 1;
        }
      }
    } else {
      return null;
    }

    var text = joinTokens(tokens, start, end);
    if (!text.trim() || CN_OR_STOP_RE.test(stripTagsPlain(text))) return null;
    return { start: start, end: end, text: text };
  }

  function extractRight(tokens, slashIdx) {
    var start = slashIdx + 1;
    while (start < tokens.length && isSpaceTok(tokens[start])) start++;
    if (start >= tokens.length) return null;

    var cur = start;
    if (tokens[cur].kind === "char" && (tokens[cur].text === "-" || tokens[cur].text === "−")) {
      cur++;
      if (cur >= tokens.length) return null;
    }
    var tk = tokens[cur];
    var end = cur;

    if (tk.kind === "char" && (tk.text === "(" || tk.text === "[")) {
      var openC = tk.text, closeC = openC === "(" ? ")" : "]";
      var depth = 1, p = cur + 1;
      while (p < tokens.length && depth > 0) {
        if (tokens[p].kind === "char") {
          if (tokens[p].text === openC) depth++;
          else if (tokens[p].text === closeC) depth--;
        }
        p++;
      }
      if (depth !== 0) return null;
      end = p;
      while (end < tokens.length && ((tokens[end].kind === "tagblock" && (tokens[end].tag === "sup" || tokens[end].tag === "sub")) ||
        (tokens[end].kind === "char" && /[²³⁴⁵⁶⁷⁸⁹]/.test(tokens[end].text)))) {
        end++;
      }
    } else if (tk.kind === "char" && tk.text === "|") {
      var p2 = cur + 1;
      while (p2 < tokens.length && !(tokens[p2].kind === "char" && tokens[p2].text === "|")) p2++;
      if (p2 >= tokens.length) return null;
      end = p2 + 1;
    } else if ((tk.kind === "char" && ATOM_RE.test(tk.text)) ||
      (tk.kind === "tagblock" && (tk.tag === "span" || tk.tag === "b"))) {
      var p3 = cur;
      while (p3 < tokens.length) {
        var t3 = tokens[p3];
        if (t3.kind === "char" && ATOM_RE.test(t3.text)) { p3++; continue; }
        if (t3.kind === "tagblock" && (t3.tag === "sup" || t3.tag === "sub" || t3.tag === "b")) { p3++; continue; }
        if (t3.kind === "tagblock" && t3.tag === "span" && /mp-sqrt|mp-subsup|mp-fn/.test(t3.text)) { p3++; continue; }
        if (t3.kind === "char" && t3.text === "(") {
          var prevPlain = stripTagsPlain(joinTokens(tokens, start, p3));
          if (FN_PREFIX_RE.test(prevPlain)) {
            var dp = 1, q = p3 + 1;
            while (q < tokens.length && dp > 0) {
              if (tokens[q].kind === "char") {
                if (tokens[q].text === "(") dp++;
                else if (tokens[q].text === ")") dp--;
              }
              q++;
            }
            if (dp === 0) { p3 = q; continue; }
          }
        }
        break;
      }
      end = p3;
    } else {
      return null;
    }

    var text = joinTokens(tokens, start, end);
    if (!text.trim() || CN_OR_STOP_RE.test(stripTagsPlain(text))) return null;
    return { start: start, end: end, text: text };
  }

  function isNonMathSlash(leftPlain, rightPlain, tokens, slashIdx, rightEnd) {
    var l = leftPlain.trim(), r = rightPlain.trim();
    if (!l || !r) return true;
    if (rightEnd < tokens.length && tokens[rightEnd].kind === "char" && tokens[rightEnd].text === "/") return true;
    if (/^\d{4}$/.test(l) && /^\d{1,2}$/.test(r)) return true;
    if (/^(?:dB\/dec|s\/z|A\/B|B\/C|C\/D|D\/C)$/i.test(l + "/" + r)) return true;
    if (/^(?:http|https|file)$/i.test(l)) return true;
    return false;
  }

  function renderBalancedFractionsOnce(seg) {
    var tokens = tokenizeInline(seg);
    for (var i = 0; i < tokens.length; i++) {
      if (tokens[i].kind !== "char" || tokens[i].text !== "/") continue;
      if ((i > 0 && tokens[i - 1].kind === "char" && tokens[i - 1].text === "/") ||
          (i + 1 < tokens.length && tokens[i + 1].kind === "char" && tokens[i + 1].text === "/")) {
        continue;
      }
      var left = extractLeft(tokens, i);
      var right = extractRight(tokens, i);
      if (!left || !right) continue;
      var lp = stripTagsPlain(left.text);
      var rp = stripTagsPlain(right.text);
      if (isNonMathSlash(lp, rp, tokens, i, right.end)) continue;

      var numHtml = renderFractions(left.text);
      var denHtml = renderFractions(right.text);
      var rebuilt = joinTokens(tokens, 0, left.start) + makeFrac(numHtml, denHtml) + joinTokens(tokens, right.end, tokens.length);
      return { changed: true, text: rebuilt };
    }
    return { changed: false, text: seg };
  }

  function renderFractions(text) {
    if (!text) return text;
    text = text.replace(/(<[^>]+>)|([^<]+)/g, function (_, tag, chunk) {
      if (tag) return tag;
      return chunk
        .replace(/½/g, makeFrac("1", "2"))
        .replace(/¼/g, makeFrac("1", "4"))
        .replace(/¾/g, makeFrac("3", "4"))
        .replace(/⅓/g, makeFrac("1", "3"))
        .replace(/⅔/g, makeFrac("2", "3"))
        .replace(/⅙/g, makeFrac("1", "6"));
    });

    if (text.indexOf("/") === -1) return text;

    var cur = text;
    for (var guard = 0; guard < 40; guard++) {
      var res = renderBalancedFractionsOnce(cur);
      if (!res.changed) break;
      cur = res.text;
    }
    cur = cur.replace(/(<su[bp]\b[^>]*>)([\s\S]*?)(<\/su[bp]>)/gi, function (full, openT, inner, closeT) {
      if (inner.indexOf("/") === -1 || inner.indexOf("mp-frac") !== -1) return full;
      var innerCur = inner;
      for (var g2 = 0; g2 < 10; g2++) {
        var r2 = renderBalancedFractionsOnce(innerCur);
        if (!r2.changed) break;
        innerCur = r2.text;
      }
      return openT + innerCur + closeT;
    });
    return cur;
  }

  // Balanced-paren square root renderer: √(x(1 − x)), √[...], and simple √2 / √x
  function renderRoots(text) {
    if (!text || text.indexOf("√") === -1) return text;
    var out = "";
    var i = 0, n = text.length;
    while (i < n) {
      if (text[i] === "<") {
        var gt = text.indexOf(">", i);
        if (gt > i) { out += text.slice(i, gt + 1); i = gt + 1; continue; }
      }
      if (text[i] === "√") {
        var nxt = text[i + 1];
        if (nxt === "(" || nxt === "[") {
          var openC = nxt, closeC = openC === "(" ? ")" : "]";
          var depth = 1, j = i + 2, inTag = false;
          while (j < n && depth > 0) {
            if (text[j] === "<") inTag = true;
            else if (text[j] === ">") inTag = false;
            else if (!inTag) {
              if (text[j] === openC) depth++;
              else if (text[j] === closeC) depth--;
            }
            j++;
          }
          if (depth === 0) {
            var body = text.slice(i + 2, j - 1);
            out += '<span class="mp-sqrt"><span class="mp-sqrt-sym">√</span><span class="mp-sqrt-body">' + renderRoots(body) + '</span></span>';
            i = j;
            continue;
          }
        }
        // Simple atomic radicand like √2, √3, √10, √x, √y, √1.25
        var mAtom = text.slice(i + 1).match(/^(\d+(?:\.\d+)?|[xyztπ])(?![A-Za-z0-9])/);
        if (mAtom) {
          out += '<span class="mp-sqrt"><span class="mp-sqrt-sym">√</span><span class="mp-sqrt-body">' + mAtom[1] + '</span></span>';
          i += 1 + mAtom[1].length;
          continue;
        }
      }
      out += text[i];
      i++;
    }
    return out;
  }

  // Scale brackets/parentheses that directly wrap a stacked fraction for balanced exam-paper aesthetics
  function renderTallDelims(text) {
    if (!text || text.indexOf("mp-frac") === -1) return text;
    var tokens = tokenizeInline(text);
    var out = "";
    var i = 0;
    while (i < tokens.length) {
      var tk = tokens[i];
      if (tk.kind === "char" && (tk.text === "(" || tk.text === "[")) {
        var openC = tk.text, closeC = openC === "(" ? ")" : "]";
        var depth = 1, j = i + 1;
        while (j < tokens.length && depth > 0) {
          if (tokens[j].kind === "char") {
            if (tokens[j].text === openC) depth++;
            else if (tokens[j].text === closeC) depth--;
          }
          j++;
        }
        if (depth === 0) {
          var inner = joinTokens(tokens, i + 1, j - 1);
          // Only enlarge when the enclosed expression contains a stacked fraction or matrix (and is concise, not a whole Chinese sentence)
          if ((inner.indexOf("mp-frac") !== -1 || inner.indexOf("mp-int") !== -1) && !/[\u4e00-\u9fa5]{4,}/.test(stripTagsPlain(inner))) {
            var dCls = openC === "(" ? "mp-delim-p" : "mp-delim-b";
            out += '<span class="mp-delim ' + dCls + '"><span class="mp-delim-l">' + openC + '</span><span class="mp-delim-in">' +
              inner + '</span><span class="mp-delim-r">' + closeC + '</span></span>';
            i = j;
            continue;
          }
        }
      }
      out += tk.text;
      i++;
    }
    return out;
  }

  function renderBlanksAndSymbols(text) {
    return text.replace(/(<[^>]+>)|([^<]+)/g, function (_, tag, chunk) {
      if (tag) return tag;
      var s = chunk;
      s = s.replace(/''/g, "″").replace(/'/g, "′");
      s = s.replace(/(\)|\s)\*(\s|[A-Za-z(])/g, "$1\uE001$2");
      s = s.replace(/\s*(↔|⇔|⇒|=|≠|≤|≥|~)\s*/g, function (_, op) {
        if (op === "↔" || op === "⇔" || op === "⇒") return '<span class="mp-op mp-op-arrow">' + op + "</span>";
        if (op === "~") return '<span class="mp-op">∼</span>';
        return '<span class="mp-op">' + op + "</span>";
      });
      s = s.replace(/\uE001/g, '<span class="mp-op">∗</span>');
      // Upright math function names and differentials (dx, dy, dt, du, dθ, dτ, dr, ds, dz)
      s = s.replace(/(<[^>]+>)|(\b(?:arcsin|arccos|arctan|sinh|cosh|sin|cos|tan|cot|sec|csc|ln|log|exp|sgn|Sa|Re|Im|tr|diag|det|min|max|lim)\b)|(\bd[xyztuvrsθτ]\b)/g, function (m, t, fn, diff) {
        if (t) return t;
        if (fn) return '<span class="mp-fn">' + fn + "</span>";
        if (diff) return '<span class="mp-diff">d</span><i class="mp-var">' + diff.slice(1) + "</i>";
        return m;
      });
      // Fill-in-the-blank underscores LAST so '=' inside class="ep-blank" is never touched
      s = s.replace(/(<[^>]+>)|(_{3,})/g, function (m, t, u) {
        return t ? t : '<span class="ep-blank"></span>';
      });
      return s;
    });
  }

  // Helper to format inner math fragment (inside integral limits, matrix cells, etc.)
  function renderInlineInner(seg) {
    if (!seg) return "";
    var t = renderHtmlBigOps(seg);
    t = renderBigOps(t);
    t = renderSubSup(t);
    t = renderFractions(t);
    t = renderRoots(t);
    t = renderTallDelims(t);
    t = renderBlanksAndSymbols(t);
    t = wrapBareBigOps(t);
    return t;
  }

  function formatLine(rawLine) {
    var s = escHtml(rawLine);
    var prefix = "";
    var m = s.match(/^([\u4e00-\u9fa5A-Za-z0-9（）()\s\/·\-+]{1,18}[：:])\s*(.*)$/);
    if (m && /[\u4e00-\u9fa5]/.test(m[1])) {
      prefix = '<span class="mp-label">' + m[1] + '</span>';
      s = m[2];
    }
    s = renderMatricesAndDets(s);
    s = renderInlineInner(s);
    return '<div class="mp-line">' + prefix + '<span class="mp-expr">' + s + '</span></div>';
  }

  window.formatMathHtml = function (raw) {
    if (!raw) return "";
    var lines = String(raw).split(/\r?\n/);
    return '<div class="mp-math">' + lines.map(formatLine).join("") + '</div>';
  };

  window.formatMathInlineHtml = function (htmlStr) {
    if (!htmlStr) return "";
    var s = String(htmlStr).replace(
      /(<svg[\s\S]*?<\/svg>|<table[\s\S]*?<\/table>|<\/?(?:div|p|br|hr|ul|ol|li|pre|code|img|b|strong|em|h[1-6])\b[^>]*>)|([\s\S]+?)(?=<svg\b|<table\b|<\/?(?:div|p|br|hr|ul|ol|li|pre|code|img|b|strong|em|h[1-6])\b|$)/gi,
      function (_, structural, seg) {
        if (structural) return structural;
        if (!seg) return "";
        var t = renderMatricesAndDets(seg);
        return renderInlineInner(t);
      }
    );
    return '<span class="mp-math mp-inline">' + s + '</span>';
  };
})();

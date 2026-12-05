/* 28考研全周期打卡 (v1.0.0) · 离线标准数学公式印刷体排版引擎（零外网依赖） */
(function () {
  function escHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderSubSup(text) {
    // 1. Both sub & sup on same base: X_{a}^{b} or X_a^b or X^{b}_{a}
    text = text.replace(/([A-Za-z0-9\u0370-\u03FF\u2200-\u22FF\)\]])_\{([^{}]+)\}\^\{([^{}]+)\}/g,
      '$1<span class="mp-subsup"><span class="mp-sup">$3</span><span class="mp-sub">$2</span></span>');
    text = text.replace(/([A-Za-z0-9\u0370-\u03FF\u2200-\u22FF\)\]])\^\{([^{}]+)\}_\{([^{}]+)\}/g,
      '$1<span class="mp-subsup"><span class="mp-sup">$2</span><span class="mp-sub">$3</span></span>');
    text = text.replace(/([A-Za-z0-9\u0370-\u03FF\)\]])_([A-Za-z0-9+\-−]+)\^([A-Za-z0-9+\-−]+)/g,
      '$1<span class="mp-subsup"><span class="mp-sup">$3</span><span class="mp-sub">$2</span></span>');

    // 2. Braced sup/sub: ^{...} / _{...}
    text = text.replace(/\^\{([^{}]+)\}/g, '<sup class="mp-sup">$1</sup>');
    text = text.replace(/_\{([^{}]+)\}/g, '<sub class="mp-sub">$1</sub>');

    // 3. Parenthesized exponent like e^(−st₀), s^(n+1), (1+y'²)^(3/2)
    text = text.replace(/\^\(([^()]+)\)/g, '<sup class="mp-sup">$1</sup>');

    // 4. Simple single-token sup/sub: ^n, ^T, ^2, _n, _s, _m, _d, _τ, _−, _+
    text = text.replace(/\^([A-Za-z0-9αβγδεζηθλμνξπρστφψω∞*′−\-+]+)/g, '<sup class="mp-sup">$1</sup>');
    text = text.replace(/_([A-Za-z0-9αβγδεζηθλμνξπρστφψω∞−\-+]+)/g, '<sub class="mp-sub">$1</sub>');

    return text;
  }

  function renderBigOps(text) {
    // lim_{...} or lim(s→∞)
    text = text.replace(/\blim_\{([^{}]+)\}/g,
      '<span class="mp-lim"><span class="mp-lim-op">lim</span><span class="mp-lim-sub">$1</span></span>');
    text = text.replace(/\blim\(([^()]*→[^()]*)\)/g,
      '<span class="mp-lim"><span class="mp-lim-op">lim</span><span class="mp-lim-sub">$1</span></span>');

    // Integral with limits: ∫_{low}^{high}, ∫_a^b, ∫₀^{π/2}, ∫₀¹
    text = text.replace(/∫_\{([^{}]+)\}\^\{([^{}]+)\}/g,
      '<span class="mp-bigop mp-int"><span class="mp-bigop-sym">∫</span><span class="mp-int-lims"><span class="mp-int-hi">$2</span><span class="mp-int-lo">$1</span></span></span>');
    text = text.replace(/∫_([A-Za-z0-9∞−\-]+)\^\{([^{}]+)\}/g,
      '<span class="mp-bigop mp-int"><span class="mp-bigop-sym">∫</span><span class="mp-int-lims"><span class="mp-int-hi">$2</span><span class="mp-int-lo">$1</span></span></span>');
    text = text.replace(/∫_([A-Za-z0-9∞−\-]+)\^([A-Za-z0-9∞−\-]+)/g,
      '<span class="mp-bigop mp-int"><span class="mp-bigop-sym">∫</span><span class="mp-int-lims"><span class="mp-int-hi">$2</span><span class="mp-int-lo">$1</span></span></span>');
    text = text.replace(/∫([₀₁₂₃₄₅₆₇₈₉])\^\{([^{}]+)\}/g,
      '<span class="mp-bigop mp-int"><span class="mp-bigop-sym">∫</span><span class="mp-int-lims"><span class="mp-int-hi">$2</span><span class="mp-int-lo">$1</span></span></span>');
    text = text.replace(/∫₀¹/g,
      '<span class="mp-bigop mp-int"><span class="mp-bigop-sym">∫</span><span class="mp-int-lims"><span class="mp-int-hi">1</span><span class="mp-int-lo">0</span></span></span>');

    // Sum with limits: Σ_{low}^{high} or Σ_{cond}
    text = text.replace(/[Σ∑]_\{([^{}]+)\}\^\{([^{}]+)\}/g,
      '<span class="mp-sum"><span class="mp-sum-hi">$2</span><span class="mp-sum-sym">∑</span><span class="mp-sum-lo">$1</span></span>');
    text = text.replace(/[Σ∑]_\{([^{}]+)\}/g,
      '<span class="mp-sum"><span class="mp-sum-sym">∑</span><span class="mp-sum-lo">$1</span></span>');
    text = text.replace(/Σ/g, '<span class="mp-sum-inline">∑</span>');
    text = text.replace(/∏/g, '<span class="mp-sum-inline">∏</span>');
    text = text.replace(/∬/g, '<span class="mp-int-inline">∬</span>');
    text = text.replace(/(?<!mp-bigop-sym">)∫/g, '<span class="mp-int-inline">∫</span>');

    return text;
  }

  function stripOuterParens(s) {
    s = s.trim();
    if ((s.startsWith("(") && s.endsWith(")")) || (s.startsWith("[") && s.endsWith("]"))) {
      var open = s[0], close = s[s.length - 1], depth = 0, wraps = true;
      for (var i = 0; i < s.length - 1; i++) {
        if (s[i] === open) depth++;
        else if (s[i] === close) { depth--; if (depth === 0) { wraps = false; break; } }
      }
      if (wraps) return s.slice(1, -1).trim();
    }
    return s;
  }

  function makeFrac(num, den) {
    return '<span class="mp-frac"><span class="mp-num">' + stripOuterParens(num) + '</span><span class="mp-den">' + stripOuterParens(den) + '</span></span>';
  }

  function renderFractions(text) {
    // Unicode vulgar fractions -> real fractions
    text = text.replace(/½/g, makeFrac("1", "2"));
    text = text.replace(/⅓/g, makeFrac("1", "3"));
    text = text.replace(/⅙/g, makeFrac("1", "6"));

    // Bracketed & absolute-value fractions: [num]/[den], (num)/(den), num/|...|
    text = text.replace(/\[([^\[\]]+)\]\/\[([^\[\]]+)\]/g, function (_, a, b) { return makeFrac(a, b); });
    text = text.replace(/\(([^()]+)\)\/\(([^()]+)\)/g, function (_, a, b) { return makeFrac(a, b); });
    text = text.replace(/([A-Za-z0-9π∞ωτ!]+(?:[₀₁₂₃₄₅₆₇₈₉²³]|<su[bp][^>]*>[^<]+<\/su[bp]>)*)\/(\|[^|]+\|)/g,
      function (_, a, b) { return makeFrac(a, b); });

    // (num)/simpleDen  e.g. (1−cos2α)/2, (a_n−jb_n)/2, (N−1)/2
    text = text.replace(/\(([^()]+)\)\/([A-Za-z0-9π∞ωτ²³!|]+(?:<su[bp][^>]*>[^<]+<\/su[bp]>)?)/g,
      function (_, a, b) { return makeFrac(a, b); });

    // simpleNum/(den)  e.g. 1/(s+a), ω₀/(s²+ω₀²), 1/(2π), 2a/(a²+ω²), z/(z−1)
    text = text.replace(/([A-Za-z0-9π∞ωτ!|]+(?:[₀₁₂₃₄₅₆₇₈₉²³′″]|<su[bp][^>]*>[^<]+<\/su[bp]>)*)\/\(([^()]+)\)/g,
      function (_, a, b) { return makeFrac(a, b); });

    // Differential & simple algebraic fractions: dy/dx, d²y/dx², dF(s)/ds, 1/s, 1/T, 1/a, 1/K, B/A, ω/a, ωτ/2
    text = text.replace(/\b(d(?:²|<sup>2<\/sup>)?[A-Za-z]?(?:\([^()]+\))?)\/(d[A-Za-zω](?:²|<sup>2<\/sup>)?)\b/g,
      function (_, a, b) { return makeFrac(a, b); });
    text = text.replace(/([A-Za-z0-9π∞ωτ]+(?:[₀₁₂₃₄₅₆₇₈₉²³!]|<su[bp][^>]*>[^<]+<\/su[bp]>)*)\/([A-Za-z0-9π∞ωτ|]+(?:[₀₁₂₃₄₅₆₇₈₉²³!]|<su[bp][^>]*>[^<]+<\/su[bp]>)*)/g,
      function (full, a, b) {
        // Skip Chinese/unit ratios like dB/dec, C/D, D/C, s/z, 偶/奇
        if (/^(?:dB|C|D|s)$/i.test(a) && /^(?:dec|D|C|z)$/i.test(b)) return full;
        return makeFrac(a, b);
      });

    return text;
  }

  function renderRoots(text) {
    // √[...] or √(...)
    text = text.replace(/√\[([^\[\]]+)\]/g, '<span class="mp-sqrt"><span class="mp-sqrt-sym">√</span><span class="mp-sqrt-body">$1</span></span>');
    text = text.replace(/√\(([^()]+)\)/g, '<span class="mp-sqrt"><span class="mp-sqrt-sym">√</span><span class="mp-sqrt-body">$1</span></span>');
    return text;
  }

  function renderSymbolsAndOps(text) {
    // Only operate outside HTML tags; single-pass operator replacement so generated class="..." is NEVER re-matched
    return text.replace(/(<[^>]+>)|([^<]+)/g, function (_, tag, chunk) {
      if (tag) return tag;
      var s = chunk;
      // Derivatives ' and '' -> mathematical prime ′ and ″
      s = s.replace(/''/g, "″").replace(/'/g, "′");
      // Protect convolution * first with a temporary placeholder so = inside class="..." isn't touched
      s = s.replace(/(\)|\s)\*(\s|[A-Za-z(])/g, "$1\uE001$2");
      // Single-pass relational & binary operators
      s = s.replace(/\s*(↔|⇔|⇒|=|≠|≤|≥|~)\s*/g, function (_, op) {
        if (op === "↔" || op === "⇔" || op === "⇒") return '<span class="mp-op mp-op-arrow">' + op + "</span>";
        if (op === "~") return '<span class="mp-op">∼</span>';
        return '<span class="mp-op">' + op + "</span>";
      });
      // Restore convolution placeholder
      s = s.replace(/\uE001/g, '<span class="mp-op">∗</span>');
      // Roman math function names (only outside newly created HTML tags)
      s = s.replace(/(<[^>]+>)|(\b(?:sin|cos|tan|cot|sec|csc|arcsin|arccos|arctan|ln|log|exp|sgn|Sa|Re|Im|tr|min|max)\b)/g, function (m, t, fn) {
        return t ? t : '<span class="mp-fn">' + fn + "</span>";
      });
      return s;
    });
  }

  function formatLine(rawLine) {
    var s = escHtml(rawLine);
    // Split leading Chinese label like "连续：" or "时移："
    var prefix = "";
    var m = s.match(/^([\u4e00-\u9fa5A-Za-z0-9（）()\s\/·\-+]{1,18}[：:])\s*(.*)$/);
    if (m && /[\u4e00-\u9fa5]/.test(m[1])) {
      prefix = '<span class="mp-label">' + m[1] + '</span>';
      s = m[2];
    }
    s = renderBigOps(s);
    s = renderSubSup(s);
    s = renderFractions(s);
    s = renderRoots(s);
    s = renderSymbolsAndOps(s);
    return '<div class="mp-line">' + prefix + '<span class="mp-expr">' + s + '</span></div>';
  }

  window.formatMathHtml = function (raw) {
    if (!raw) return "";
    var lines = String(raw).split(/\r?\n/);
    return '<div class="mp-math">' + lines.map(formatLine).join("") + '</div>';
  };

  window.formatMathInlineHtml = function (htmlStr) {
    if (!htmlStr) return "";
    var s = String(htmlStr).replace(/(<[^>]+>)|([^<]+)/g, function (_, tag, chunk) {
      if (tag) return tag;
      var t = renderBigOps(chunk);
      t = renderSubSup(t);
      t = renderFractions(t);
      t = renderRoots(t);
      t = renderSymbolsAndOps(t);
      return t;
    });
    return '<span class="mp-math mp-inline">' + s + '</span>';
  };
})();

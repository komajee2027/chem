// ============================================================================
// Real KaTeX LaTeX Renderer + Chemical Reaction & Question Spacing Formatter
// ============================================================================

window.escapeHtml = function (str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

window.renderLatexExpr = function (raw, displayMode = false) {
  const trimmed = String(raw || '').trim();
  if (window.katex && typeof window.katex.renderToString === 'function') {
    try {
      return window.katex.renderToString(trimmed, {
        displayMode,
        throwOnError: false,
        strict: false,
      });
    } catch {
      // Fallback below
    }
  }

  let s = window.escapeHtml(trimmed);
  s = s.replace(/\\(left|right|displaystyle|big|Big|bigg|Bigg)\b/g, '');
  s = s.replace(/_\\text\{([^{}]+)\}/g, '_{$1}').replace(/\^\\text\{([^{}]+)\}/g, '^{$1}');
  for (let i = 0; i < 3; i++) {
    s = s.replace(/\\(text|mathrm|operatorname)\{([^{}]+)\}/g, '$2');
    s = s.replace(/\\(mathbf|textbf|boldsymbol)\{([^{}]+)\}/g, '<strong>$2</strong>');
    s = s.replace(/\\d?frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)');
  }
  const map = [
    ['\\longrightarrow', ' → '], ['\\rightarrow', ' → '], ['\\to', ' → '],
    ['\\rightleftharpoons', ' ⇌ '], ['\\leftrightarrow', ' ↔ '],
    ['\\Rightarrow', ' ⇒ '], ['\\implies', ' ⇒ '], ['\\leftarrow', ' ← '],
    ['\\times', '×'], ['\\cdot', '·'], ['\\pm', '±'], ['\\leq', '≤'], ['\\le', '≤'],
    ['\\geq', '≥'], ['\\ge', '≥'], ['\\neq', '≠'], ['\\ne', '≠'], ['\\approx', '≈'],
    ['\\equiv', '≡'], ['\\degree', '°'], ['\\circ', '°'], ['\\AA', 'Å'],
    ['\\Delta', 'Δ'], ['\\alpha', 'α'], ['\\beta', 'β'], ['\\gamma', 'γ'],
    ['\\lambda', 'λ'], ['\\mu', 'μ'], ['\\pi', 'π'], ['\\sigma', 'σ'], ['\\theta', 'θ'],
  ];
  for (const [k, v] of map) s = s.split(k).join(v);
  s = s.replace(/\^\{([^{}]+)\}/g, '<sup>$1</sup>').replace(/_\{([^{}]+)\}/g, '<sub>$1</sub>');
  s = s.replace(/\^([0-9a-zA-Z+\-°])/g, '<sup>$1</sup>').replace(/_([0-9a-zA-Z+\-])/g, '<sub>$1</sub>');
  return s.replace(/[{}]/g, '');
};

function formatPlainChemProse(escapedHtml) {
  // Hybridization: sp3, sp2, sp3d2, dsp2
  let s = escapedHtml.replace(/\b(sp|dsp|d2sp)([1-3])(d[1-3]?)?\b/g, (_, base, n, d) => {
    return `${base}<sup>${n}</sup>${d ? `d<sup>${d.slice(1)}</sup>` : ''}`;
  });
  // Explicit ^2-, ^3+, ^+ style charges in plain text
  s = s.replace(/([A-Za-z0-9\)])\^(\d*[+\-])/g, '$1<sup>$2</sup>');
  // Plain-text ions like Fe3+, Cu2+, NH4+, SO42- (letter followed by 1-2 digits and +/-)
  s = s.replace(/\b([A-Z][a-z]?(?:[A-Z][a-z]?\d*)*)(\d?[+\-])(?=\s|[,.;:)\]]|$)/g, (m, base, chg) => {
    if (/^(CHEM|TEST|Q\d)/i.test(base)) return m;
    const subBase = base.replace(/([A-Za-z\)])(\d+)/g, '$1<sub>$2</sub>');
    return `${subBase}<sup>${chg}</sup>`;
  });
  // Chemical element + digit subscripts
  s = s.replace(
    /\b((?:[A-Z][a-z]?\d*){2,}|\b(?:CH|NH|OH|NO|SO|CO|PO|Cl|Br|Fe|Cu|Zn|Cr|Mn|Na|Ca|Mg|Al|Ag|Hg|Pb|Sn|Pt|Pd|Ni|Li|Be|BF|AlCl|PCl|SF|XeF|IF)\d+[A-Za-z0-9]*)\b/g,
    (token) => {
      if (/^(CHEM|TEST|Q\d|List|Part|Shift)/i.test(token)) return token;
      return token.replace(/([A-Za-z\)])(\d+)/g, '$1<sub>$2</sub>');
    }
  );
  return s;
}

const RXN_ARROW_RE = /(\\longrightarrow|\\rightarrow|\\xrightarrow|\\xleftarrow|\\rightleftharpoons|\\to\b|→|⇌)/;
const BARE_ARROW_ONLY_RE = /^\\(?:longrightarrow|rightarrow|xrightarrow|xleftarrow|rightleftharpoons|to)(?:\[[^\]]*\])?(?:\{[^{}]*\})?$/;

window.renderRichText = function (raw, opts = {}) {
  if (!raw) return '';
  const isInlineOption = Boolean(opts.inline);
  let text = String(raw);

  // Structural & readability breaks for JEE Main question formats
  if (!isInlineOption) {
    text = text.replace(/\s{2,}(\*\*(?:Statement|Assertion|Reason)\s*\([^)]+\)\s*:\*\*)/gi, '\n\n$1');
    text = text.replace(/\s{2,}(In the light of the above statements|Choose the \*\*correct\*\* answer|Given\s*:|Assume\s+)/gi, '\n\n$1');
    text = text.replace(/\s{2,}(\*\*\(Structure[^*]*\)\*\*|\*\(Structure[^*]*\)\*)/gi, '\n\n$1');
    text = text.replace(/\s{3,}(\((?:[ivxIVX]{1,4}|[1-4])\)\s)/g, '\n$1');
  }

  // Pull out block math $$...$$
  const blocks = [];
  text = text.replace(/\$\$([\s\S]*?)\$\$/g, (_, expr) => {
    const idx = blocks.length;
    const isRxn = RXN_ARROW_RE.test(expr);
    blocks.push(
      `<div class="${isRxn ? 'rxn-block' : 'math-block'}">${window.renderLatexExpr(expr, true)}</div>`
    );
    return `@@MBLOCK_${idx}@@`;
  });

  // Promote standalone-line $...$ reaction equations to .rxn-block; keep mid-sentence reactions inline
  if (!isInlineOption) {
    text = text.replace(/(^|\n)[ \t]*\$([^$\n]+?)\$[ \t]*(?=\n|$)/g, (full, lead, expr) => {
      const trimmed = expr.trim();
      const isBareArrow = BARE_ARROW_ONLY_RE.test(trimmed);
      if (!isBareArrow && RXN_ARROW_RE.test(trimmed)) {
        const idx = blocks.length;
        blocks.push(`<div class="rxn-block">${window.renderLatexExpr(trimmed, true)}</div>`);
        return `${lead}@@MBLOCK_${idx}@@`;
      }
      return full;
    });
  }

  // Pull out remaining inline math $...$
  const inlines = [];
  text = text.replace(/\$([^$\n]+?)\$/g, (_, expr) => {
    const idx = inlines.length;
    inlines.push(`<span class="math-inline">${window.renderLatexExpr(expr.trim(), false)}</span>`);
    return `@@MINLINE_${idx}@@`;
  });

  // Pull out backtick code
  const codes = [];
  text = text.replace(/`([^`\n]+?)`/g, (_, code) => {
    const idx = codes.length;
    codes.push(`<code class="code-chip">${formatPlainChemProse(window.escapeHtml(code))}</code>`);
    return `@@MCODE_${idx}@@`;
  });

  // Match List-I | List-II table conversion
  if (text.includes(' | ') && (/List\s*-?\s*I/i.test(text) || /\bA\.\s/.test(text))) {
    text = text.replace(/\s{2,}(?=(?:\*\*List|[A-D]\.\s))/g, '\n');
    const lines = text.split('\n');
    const outLines = [];
    let tableRows = [];
    const flushTable = () => {
      if (tableRows.length > 0) {
        outLines.push(
          `<table class="match-table"><tbody>${tableRows
            .map(([l, r], idx) =>
              idx === 0 && /List/i.test(l) ? `<tr><th>${l}</th><th>${r}</th></tr>` : `<tr><td>${l}</td><td>${r}</td></tr>`
            )
            .join('')}</tbody></table>`
        );
        tableRows = [];
      }
    };
    for (const line of lines) {
      if (line.includes(' | ')) {
        const parts = line.split(' | ');
        tableRows.push([parts[0].trim(), parts.slice(1).join(' | ').trim()]);
      } else {
        flushTable();
        outLines.push(line);
      }
    }
    flushTable();
    text = outLines.join('\n');
  }

  // Preserve match tables during HTML escaping
  const tables = [];
  text = text.replace(/<table class="match-table">[\s\S]*?<\/table>/g, (tbl) => {
    const idx = tables.length;
    const safeTbl = tbl.replace(/<(th|td)>([\s\S]*?)<\/\1>/g, (_, tag, inner) => {
      let s = formatPlainChemProse(window.escapeHtml(inner));
      s = s.replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>');
      return `<${tag}>${s}</${tag}>`;
    });
    tables.push(safeTbl);
    return `@@MTABLE_${idx}@@`;
  });

  text = formatPlainChemProse(window.escapeHtml(text));

  // Highlight *(Structure ...)* callouts cleanly
  text = text.replace(
    /\*\((Structure[^)]+)\)\*/gi,
    '<div class="structure-callout"><strong>Structure</strong><div>$1</div></div>'
  );

  // Protect chiral-center asterisks like C* or (R)* before italic parsing
  text = text.replace(/([A-Za-z0-9\)])\*(?![A-Za-z0-9(])/g, '$1@@CHIRAL_STAR@@');

  // Bold & italic
  text = text.replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/\*([^*\n]+?)\*/g, '<em>$1</em>');
  text = text.replace(/@@CHIRAL_STAR@@/g, '*');

  // Clean paragraph spacing
  text = text.replace(/\n{3,}/g, '\n\n');
  text = text.replace(/\n{2,}/g, '<div class="q-spacer"></div>').replace(/\n/g, '<br>');

  // Restore placeholders
  text = text.replace(/@@MTABLE_(\d+)@@/g, (_, i) => tables[+i]);
  text = text.replace(/@@MBLOCK_(\d+)@@/g, (_, i) => blocks[+i]);
  text = text.replace(/@@MINLINE_(\d+)@@/g, (_, i) => inlines[+i]);
  text = text.replace(/@@MCODE_(\d+)@@/g, (_, i) => codes[+i]);

  return text;
};

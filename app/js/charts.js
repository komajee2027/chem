// ============================================================================
// Neo-Brutalist Custom SVG Charts (Zero Fake Data — Honest Empty States)
// ============================================================================

window.ChemCharts = {
  renderScoreProgression(testAttempts) {
    if (!testAttempts || testAttempts.length === 0) {
      return `
        <div class="empty-state">
          <div class="empty-title">No test progression data yet</div>
          <div class="empty-desc">Complete at least one mock test in Test Series to track your real score and accuracy progression.</div>
        </div>
      `;
    }

    const w = 640;
    const h = 220;
    const padL = 44;
    const padR = 20;
    const padT = 20;
    const padB = 34;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const minY = Math.min(0, ...testAttempts.map((t) => t.score));
    const maxY = 100;
    const rangeY = Math.max(1, maxY - minY);

    const xAt = (i) =>
      testAttempts.length === 1 ? padL + plotW / 2 : padL + (i / (testAttempts.length - 1)) * plotW;
    const yAt = (val) => padT + plotH - ((val - minY) / rangeY) * plotH;

    const gridLines = [0, 25, 50, 75, 100].map((v) => {
      const y = yAt(v);
      return `
        <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="#E5E0D5" stroke-width="1.5" stroke-dasharray="4 4"/>
        <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="700" fill="#6E6A63">${v}</text>
      `;
    }).join('');

    const pts = testAttempts.map((t, i) => `${xAt(i)},${yAt(t.score)}`).join(' ');
    const dots = testAttempts.map((t, i) => {
      const x = xAt(i);
      const y = yAt(t.score);
      const label = t.testId.replace('TEST-', 'T');
      return `
        <circle cx="${x}" cy="${y}" r="6" fill="#FFE66D" stroke="#18181B" stroke-width="2.5">
          <title>${t.testTitle}: ${t.score}/100 (${t.accuracy !== null ? t.accuracy.toFixed(1) + '% acc' : '0 attempted'})</title>
        </circle>
        <text x="${x}" y="${h - 10}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10" font-weight="700" fill="#18181B">${label}</text>
        <text x="${x}" y="${y - 11}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10" font-weight="800" fill="#18181B">${t.score}</text>
      `;
    }).join('');

    return `
      <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block">
        ${gridLines}
        <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${h - padB}" stroke="#18181B" stroke-width="2"/>
        <line x1="${padL}" y1="${h - padB}" x2="${w - padR}" y2="${h - padB}" stroke="#18181B" stroke-width="2"/>
        ${testAttempts.length > 1 ? `<polyline fill="none" stroke="#18181B" stroke-width="3" points="${pts}"/>` : ''}
        ${dots}
      </svg>
    `;
  },

  renderHorizontalBars(items, emptyTitle, emptyDesc) {
    if (!items || items.length === 0) {
      return `
        <div class="empty-state">
          <div class="empty-title">${window.escapeHtml(emptyTitle)}</div>
          <div class="empty-desc">${window.escapeHtml(emptyDesc)}</div>
        </div>
      `;
    }

    return `
      <div class="flex-col gap-2">
        ${items
          .map(
            (it) => `
          <div>
            <div class="flex justify-between items-center text-sm mb-1">
              <span class="font-bold">${window.escapeHtml(it.label)}</span>
              <span class="mono font-bold text-xs">${window.escapeHtml(it.valueLabel)}</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill ${it.color || 'green'}" style="width:${Math.min(100, Math.max(0, it.pct))}%"></div>
            </div>
          </div>
        `
          )
          .join('')}
      </div>
    `;
  },
};

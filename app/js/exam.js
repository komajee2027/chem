// ============================================================================
// JEE Main CBT Exam Runner, Practice Session Runner & Test Analysis Report
// ============================================================================

window.ChemExam = {
  timerHandle: null,
  practiceTimerHandle: null,
  showConstants: false,

  renderConstantsPopover() {
    if (!this.showConstants) return '';
    return `
      <div class="constants-popover">
        <div class="flex justify-between items-center mb-2">
          <strong class="font-display">Chemistry Constants</strong>
          <button class="btn btn-sm" onclick="ChemExam.showConstants=false;ChemApp.render()">✕</button>
        </div>
        <div class="mono text-xs flex-col gap-1" style="line-height:1.65">
          <div>R = 8.314 J mol<sup>-1</sup> K<sup>-1</sup> = 0.0821 L atm mol<sup>-1</sup> K<sup>-1</sup></div>
          <div>F = 96500 C mol<sup>-1</sup> &middot; 2.303RT/F = 0.0591 V (298 K)</div>
          <div>N<sub>A</sub> = 6.022 × 10<sup>23</sup> mol<sup>-1</sup></div>
          <div>h = 6.626 × 10<sup>-34</sup> J s &middot; c = 3 × 10<sup>8</sup> m s<sup>-1</sup></div>
          <div>k<sub>B</sub> = 1.38 × 10<sup>-23</sup> J K<sup>-1</sup> &middot; 1 eV = 1.6 × 10<sup>-19</sup> J</div>
          <div class="mt-1" style="border-top:1px solid #E5E0D6;padding-top:6px">
            <strong>Atomic Masses:</strong> H=1, C=12, N=14, O=16, Na=23, Mg=24, Al=27, S=32, Cl=35.5, K=39, Ca=40, Fe=56, Cu=63.5, Br=80, Ag=108, I=127
          </div>
        </div>
      </div>
    `;
  },

  formatMMSS(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  },

  formatDuration(sec) {
    const s = Math.max(0, Math.round(sec || 0));
    if (s < 60) return `${s}s`;
    const m = Math.floor(s / 60);
    const r = s % 60;
    return r > 0 ? `${m}m ${r}s` : `${m}m`;
  },

  stopTimers() {
    if (this.timerHandle) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
    if (this.practiceTimerHandle) {
      clearInterval(this.practiceTimerHandle);
      this.practiceTimerHandle = null;
    }
  },

  // ==================== CBT MOCK TEST RUNNER ====================

  renderExamScreen() {
    const ud = ChemStore.getUserData();
    const active = ud.activeTest;
    if (!active) return null;

    const test = ChemStore.getTests().find((t) => t.id === active.testId);
    if (!test) return null;

    // Auto-submit immediately if already expired during refresh/away
    if (Date.now() >= active.endTime) {
      const report = ChemStore.submitActiveTest('timeout');
      ChemApp.toast('Test time expired. Submitted automatically.', 'warn');
      ChemApp.openTestReport(report.id);
      return '';
    }

    const qMap = new Map(ChemStore.getQuestions({ includeArchived: true }).map((q) => [q.id, q]));
    const idx = Math.min(Math.max(0, active.currentIdx || 0), test.questionIds.length - 1);
    const qid = test.questionIds[idx];
    const q = qMap.get(qid);
    const resp = active.responses[qid] || { answer: '', status: 'not-visited', timeSpentSec: 0 };

    const counts = { answered: 0, notAnswered: 0, marked: 0, answeredMarked: 0, notVisited: 0 };
    for (const id of test.questionIds) {
      const st = (active.responses[id] && active.responses[id].status) || 'not-visited';
      if (st === 'answered') counts.answered++;
      else if (st === 'not-answered') counts.notAnswered++;
      else if (st === 'marked') counts.marked++;
      else if (st === 'answered-marked') counts.answeredMarked++;
      else counts.notVisited++;
    }

    const remSec = Math.max(0, Math.floor((active.endTime - Date.now()) / 1000));

    return `
      <div class="exam-shell">
        <header class="exam-header">
          <div class="flex items-center gap-3">
            <div class="icon-badge sm bg-yellow">Ch</div>
            <div>
              <div class="font-display font-extrabold" style="font-size:15px">${escapeHtml(test.title)}</div>
              <div class="text-xs text-muted mono">Q ${idx + 1} / ${test.questionIds.length} &middot; ${q ? escapeHtml(q.type) : ''} &middot; +4 / -1</div>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <button class="btn btn-sm ${this.showConstants ? 'btn-primary' : ''}" onclick="ChemExam.showConstants=!ChemExam.showConstants;ChemApp.render()">Constants</button>
            <div id="exam-timer-box" class="exam-timer ${remSec <= 300 ? 'urgent' : ''}">${this.formatMMSS(remSec)}</div>
            <button class="btn btn-pink btn-sm" onclick="ChemExam.confirmSubmit()">Submit Test</button>
            <button class="btn btn-sm" onclick="ChemExam.pauseAndExit()">Save &amp; Exit</button>
          </div>
        </header>
        ${this.renderConstantsPopover()}

        <div class="exam-body">
          <div class="exam-main">
            ${q ? `
              <div class="folder-card tab-${q.type === 'Numerical' ? 'violet' : 'yellow'}" data-tab="Question ${idx + 1} &middot; ${q.id}">
                <div class="folder-card-body">
                  <div class="flex justify-between items-center flex-wrap gap-2 mb-3">
                    <div class="flex gap-1 flex-wrap">
                      <span class="pill pill-yellow">${escapeHtml(q.type)}</span>
                      <span class="pill pill-gray">${escapeHtml(q.category)}</span>
                      <span class="pill">${escapeHtml(q.chapter)}</span>
                    </div>
                    <span class="mono text-xs text-muted" id="q-time-readout">Time on Q: ${this.formatDuration(resp.timeSpentSec)}</span>
                  </div>

                  <div class="q-statement">${renderRichText(q.statement)}</div>

                  ${q.type === 'MCQ' ? `
                    <div class="option-list">
                      ${(q.options || []).map((opt, oi) => {
                        const letter = ['A', 'B', 'C', 'D'][oi];
                        const isSel = String(resp.answer).toUpperCase() === letter;
                        return `
                          <button class="option-row ${isSel ? 'selected' : ''}" onclick="ChemExam.selectOption('${letter}')">
                            <span class="option-letter">${letter}</span>
                            <div style="flex:1">${renderRichText(opt, { inline: true })}</div>
                          </button>
                        `;
                      }).join('')}
                    </div>
                  ` : `
                    <div class="mt-4" style="max-width:320px">
                      <label class="filter-label">Enter Numerical Value</label>
                      <input
                        id="exam-num-input"
                        type="text"
                        inputmode="decimal"
                        class="input mono"
                        style="font-size:18px;font-weight:800"
                        placeholder="e.g. 42 or 2.5"
                        value="${escapeHtml(resp.answer || '')}"
                        oninput="ChemExam.onNumericalInput(this.value)"
                      >
                    </div>
                  `}
                </div>
              </div>
            ` : '<div class="empty-state">Question not found.</div>'}
          </div>

          <aside class="exam-palette-panel">
            <div>
              <div class="font-display font-extrabold mb-2" style="font-size:14px">Question Palette</div>
              <div class="palette-legend">
                <div class="legend-item"><span class="legend-swatch" style="background:var(--pastel-mint)"></span> Answered (${counts.answered})</div>
                <div class="legend-item"><span class="legend-swatch" style="background:var(--pastel-blush)"></span> Not Answered (${counts.notAnswered})</div>
                <div class="legend-item"><span class="legend-swatch" style="background:var(--pastel-lavender)"></span> Marked (${counts.marked})</div>
                <div class="legend-item"><span class="legend-swatch" style="background:#EFECE6"></span> Not Visited (${counts.notVisited})</div>
              </div>
              <div class="legend-item mt-1" style="font-size:11px;font-weight:700">
                <span class="legend-swatch" style="background:var(--pastel-lavender);box-shadow:inset 0 -4px 0 #4ADE80"></span> Answered &amp; Marked (${counts.answeredMarked})
              </div>
            </div>

            <div class="nav-sep"></div>

            <div>
              <div class="text-xs font-extrabold text-muted mb-2">SECTION A &middot; MCQs (1–${test.mcqCount})</div>
              <div class="palette-grid mb-3">
                ${test.questionIds.slice(0, test.mcqCount).map((id, i) => {
                  const st = (active.responses[id] && active.responses[id].status) || 'not-visited';
                  return `<button class="pal-btn ${st} ${i === idx ? 'current' : ''}" onclick="ChemExam.goTo(${i})">${i + 1}</button>`;
                }).join('')}
              </div>
              <div class="text-xs font-extrabold text-muted mb-2">SECTION B &middot; NUMERICALS (${test.mcqCount + 1}–${test.questionIds.length})</div>
              <div class="palette-grid">
                ${test.questionIds.slice(test.mcqCount).map((id, offset) => {
                  const i = test.mcqCount + offset;
                  const st = (active.responses[id] && active.responses[id].status) || 'not-visited';
                  return `<button class="pal-btn ${st} ${i === idx ? 'current' : ''}" onclick="ChemExam.goTo(${i})">${i + 1}</button>`;
                }).join('')}
              </div>
            </div>
          </aside>
        </div>

        <footer class="exam-footer">
          <div class="flex gap-2 flex-wrap">
            <button class="btn" onclick="ChemExam.goTo(${idx - 1})" ${idx === 0 ? 'disabled' : ''}>← Previous</button>
            <button class="btn" onclick="ChemExam.clearResponse()">Clear Response</button>
          </div>
          <div class="flex gap-2 flex-wrap">
            <button class="btn btn-violet" onclick="ChemExam.markAndNext()">Mark for Review &amp; Next</button>
            <button class="btn btn-green" onclick="ChemExam.saveAndNext()">${idx === test.questionIds.length - 1 ? 'Save Answer' : 'Save & Next →'}</button>
          </div>
        </footer>
      </div>
    `;
  },

  startTimer() {
    this.stopTimers();
    this.timerHandle = setInterval(() => {
      const ud = ChemStore.getUserData();
      const active = ud.activeTest;
      if (!active) {
        this.stopTimers();
        return;
      }
      const test = ChemStore.getTests().find((t) => t.id === active.testId);
      if (!test) return;

      const now = Date.now();
      const remSec = Math.floor((active.endTime - now) / 1000);
      const qid = test.questionIds[active.currentIdx || 0];
      if (qid && active.responses[qid]) {
        active.responses[qid].timeSpentSec = (active.responses[qid].timeSpentSec || 0) + 1;
        ChemStore.saveActiveTestState(active);
      }

      const timerEl = document.getElementById('exam-timer-box');
      if (timerEl) {
        timerEl.textContent = this.formatMMSS(remSec);
        if (remSec <= 300) timerEl.classList.add('urgent');
      }
      const qTimeEl = document.getElementById('q-time-readout');
      if (qTimeEl && qid && active.responses[qid]) {
        qTimeEl.textContent = `Time on Q: ${this.formatDuration(active.responses[qid].timeSpentSec)}`;
      }

      if (remSec <= 0) {
        this.stopTimers();
        const report = ChemStore.submitActiveTest('timeout');
        ChemApp.toast('Time expired! Test submitted automatically.', 'warn');
        ChemApp.openTestReport(report.id);
      }
    }, 1000);
  },

  goTo(targetIdx) {
    const ud = ChemStore.getUserData();
    const active = ud.activeTest;
    if (!active) return;
    const test = ChemStore.getTests().find((t) => t.id === active.testId);
    if (!test || targetIdx < 0 || targetIdx >= test.questionIds.length) return;

    active.currentIdx = targetIdx;
    const qid = test.questionIds[targetIdx];
    const r = active.responses[qid];
    if (r) {
      r.visited = true;
      if (r.status === 'not-visited') r.status = 'not-answered';
    }
    ChemStore.saveActiveTestState(active);
    ChemApp.render();
  },

  selectOption(letter) {
    const ud = ChemStore.getUserData();
    const active = ud.activeTest;
    if (!active) return;
    const test = ChemStore.getTests().find((t) => t.id === active.testId);
    const qid = test.questionIds[active.currentIdx || 0];
    const r = active.responses[qid];
    r.answer = letter;
    r.visited = true;
    r.status = r.status === 'marked' || r.status === 'answered-marked' ? 'answered-marked' : 'answered';
    ChemStore.saveActiveTestState(active);
    ChemApp.render();
  },

  onNumericalInput(val) {
    const ud = ChemStore.getUserData();
    const active = ud.activeTest;
    if (!active) return;
    const test = ChemStore.getTests().find((t) => t.id === active.testId);
    const qid = test.questionIds[active.currentIdx || 0];
    const r = active.responses[qid];
    r.answer = val;
    r.visited = true;
    const hasVal = String(val).trim().length > 0;
    if (r.status === 'marked' || r.status === 'answered-marked') {
      r.status = hasVal ? 'answered-marked' : 'marked';
    } else {
      r.status = hasVal ? 'answered' : 'not-answered';
    }
    ChemStore.saveActiveTestState(active);
  },

  clearResponse() {
    const ud = ChemStore.getUserData();
    const active = ud.activeTest;
    if (!active) return;
    const test = ChemStore.getTests().find((t) => t.id === active.testId);
    const qid = test.questionIds[active.currentIdx || 0];
    const r = active.responses[qid];
    r.answer = '';
    r.status = r.status === 'answered-marked' ? 'marked' : 'not-answered';
    ChemStore.saveActiveTestState(active);
    ChemApp.render();
  },

  saveAndNext() {
    const ud = ChemStore.getUserData();
    const active = ud.activeTest;
    if (!active) return;
    const test = ChemStore.getTests().find((t) => t.id === active.testId);
    const qid = test.questionIds[active.currentIdx || 0];
    const r = active.responses[qid];
    r.status = String(r.answer || '').trim() ? 'answered' : 'not-answered';
    if ((active.currentIdx || 0) < test.questionIds.length - 1) {
      active.currentIdx = (active.currentIdx || 0) + 1;
      const nqid = test.questionIds[active.currentIdx];
      if (active.responses[nqid].status === 'not-visited') {
        active.responses[nqid].status = 'not-answered';
        active.responses[nqid].visited = true;
      }
    }
    ChemStore.saveActiveTestState(active);
    ChemApp.render();
  },

  markAndNext() {
    const ud = ChemStore.getUserData();
    const active = ud.activeTest;
    if (!active) return;
    const test = ChemStore.getTests().find((t) => t.id === active.testId);
    const qid = test.questionIds[active.currentIdx || 0];
    const r = active.responses[qid];
    r.status = String(r.answer || '').trim() ? 'answered-marked' : 'marked';
    if ((active.currentIdx || 0) < test.questionIds.length - 1) {
      active.currentIdx = (active.currentIdx || 0) + 1;
      const nqid = test.questionIds[active.currentIdx];
      if (active.responses[nqid].status === 'not-visited') {
        active.responses[nqid].status = 'not-answered';
        active.responses[nqid].visited = true;
      }
    }
    ChemStore.saveActiveTestState(active);
    ChemApp.render();
  },

  pauseAndExit() {
    this.stopTimers();
    ChemApp.state.inExam = false;
    ChemApp.toast('Test progress saved. Resume anytime from Dashboard or Test Series.', 'ok');
    ChemApp.navigate('tests');
  },

  confirmSubmit() {
    const ud = ChemStore.getUserData();
    const active = ud.activeTest;
    if (!active) return;
    const test = ChemStore.getTests().find((t) => t.id === active.testId);
    let answered = 0;
    let marked = 0;
    for (const id of test.questionIds) {
      const r = active.responses[id];
      if (r && String(r.answer || '').trim()) answered++;
      if (r && (r.status === 'marked' || r.status === 'answered-marked')) marked++;
    }
    const unattempted = test.questionIds.length - answered;

    ChemApp.openModal({
      title: 'Confirm Test Submission',
      narrow: true,
      body: `
        <p class="font-bold">Ready to submit <strong>${escapeHtml(test.title)}</strong>?</p>
        <div class="grid grid-3 mt-3" style="gap:10px">
          <div class="card-flat" style="background:var(--pastel-mint)">
            <div class="text-xs text-muted font-bold">ANSWERED</div>
            <div class="font-display font-extrabold" style="font-size:22px;color:var(--ok-ink)">${answered}</div>
          </div>
          <div class="card-flat" style="background:var(--pastel-blush)">
            <div class="text-xs text-muted font-bold">UNATTEMPTED</div>
            <div class="font-display font-extrabold" style="font-size:22px;color:var(--err-ink)">${unattempted}</div>
          </div>
          <div class="card-flat" style="background:var(--pastel-lavender)">
            <div class="text-xs text-muted font-bold">MARKED</div>
            <div class="font-display font-extrabold" style="font-size:22px;color:var(--ink)">${marked}</div>
          </div>
        </div>
        <p class="text-sm text-muted mt-3">Scoring: +4 correct, -1 incorrect, 0 unattempted. You will be taken straight to the detailed Test Analysis Report.</p>
      `,
      footer: `
        <button class="btn" onclick="ChemApp.closeModal()">Continue Test</button>
        <button class="btn btn-pink" onclick="ChemExam.finalizeSubmit()">Submit Now</button>
      `,
    });
  },

  finalizeSubmit() {
    ChemApp.closeModal();
    this.stopTimers();
    const report = ChemStore.submitActiveTest('manual');
    ChemApp.state.inExam = false;
    ChemApp.toast(`Test submitted! Score: ${report.score}/100`, 'ok');
    ChemApp.openTestReport(report.id);
  },

  // ==================== PRACTICE SESSION RUNNER ====================

  practiceElapsedSec: 0,
  practiceDraftAnswer: '',
  instantCheck: true,

  startPracticeSession({ title, questionIds, mode = 'practice' }) {
    if (!questionIds || questionIds.length === 0) {
      ChemApp.toast('No matching questions for this practice session.', 'warn');
      return;
    }
    const ud = ChemStore.getUserData();
    ud.activePractice = {
      title,
      mode,
      questionIds,
      currentIdx: 0,
      startedAt: new Date().toISOString(),
      responses: {},
    };
    ChemStore.saveUserData(ud);
    this.practiceElapsedSec = 0;
    this.practiceDraftAnswer = '';
    ChemApp.state.inPractice = true;
    ChemApp.render();
    this.startPracticeTimer();
  },

  resumePracticeSession() {
    const ud = ChemStore.getUserData();
    if (!ud.activePractice) return;
    this.practiceElapsedSec = 0;
    this.practiceDraftAnswer = '';
    ChemApp.state.inPractice = true;
    ChemApp.render();
    this.startPracticeTimer();
  },

  startPracticeTimer() {
    if (this.practiceTimerHandle) clearInterval(this.practiceTimerHandle);
    this.practiceTimerHandle = setInterval(() => {
      this.practiceElapsedSec++;
      const el = document.getElementById('practice-timer-readout');
      if (el) el.textContent = this.formatMMSS(this.practiceElapsedSec);
    }, 1000);
  },

  renderPracticeScreen() {
    const ud = ChemStore.getUserData();
    const sess = ud.activePractice;
    if (!sess) return '';

    const idx = Math.min(Math.max(0, sess.currentIdx || 0), sess.questionIds.length - 1);
    const qid = sess.questionIds[idx];
    const q = ChemStore.getQuestionById(qid);
    const resp = sess.responses[qid] || null;
    const meta = ud.questionMeta[qid] || { mistakes: [], note: '', revisionStatus: 'none' };
    const bookmarked = ChemStore.isBookmarked(qid, ud);

    const doneCount = Object.keys(sess.responses).length;
    const correctCount = Object.values(sess.responses).filter((r) => r.isCorrect).length;

    return `
      <div class="exam-shell">
        <header class="exam-header">
          <div class="flex items-center gap-3">
            <div class="icon-badge sm bg-lime">Pr</div>
            <div>
              <div class="font-display font-extrabold" style="font-size:15px">${escapeHtml(sess.title)}</div>
              <div class="text-xs text-muted mono">Q ${idx + 1} / ${sess.questionIds.length} &middot; Completed ${doneCount} (${correctCount} correct)</div>
            </div>
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            <button class="btn btn-sm ${this.showConstants ? 'btn-primary' : ''}" onclick="ChemExam.showConstants=!ChemExam.showConstants;ChemApp.render()">Constants</button>
            <button class="btn btn-sm ${this.instantCheck ? 'btn-green' : ''}" onclick="ChemExam.instantCheck=!ChemExam.instantCheck;ChemApp.render()" title="When ON, clicking an MCQ option checks immediately">
              Instant Check: ${this.instantCheck ? 'ON' : 'OFF'}
            </button>
            <div id="practice-timer-readout" class="exam-timer">${this.formatMMSS(this.practiceElapsedSec)}</div>
            <button class="btn btn-sm" onclick="ChemExam.exitPractice(false)">Save &amp; Exit</button>
            <button class="btn btn-pink btn-sm" onclick="ChemExam.exitPractice(true)">Finish Session</button>
          </div>
        </header>
        ${this.renderConstantsPopover()}

        <div class="exam-main" style="max-width:960px;margin:0 auto;width:100%">
          <div class="practice-jump-strip" title="Jump to any question (Shortcuts: A-D / 1-4, ← / →, Enter)">
            ${sess.questionIds.map((id, i) => {
              const r = sess.responses[id];
              const cls = i === idx ? 'cur' : r ? (r.isCorrect ? 'ok' : 'err') : '';
              return `<button class="jump-dot ${cls}" onclick="ChemExam.practiceGo(${i})">${i + 1}</button>`;
            }).join('')}
          </div>

          ${q ? `
            <div class="folder-card tab-${q.difficulty === 'Easy' ? 'green' : q.difficulty === 'Moderate' ? 'butter' : 'pink'}" data-tab="${q.id} &middot; ${q.difficulty}">
              <div class="folder-card-body">
                <div class="flex justify-between items-center flex-wrap gap-2 mb-3">
                  <div class="flex gap-1 flex-wrap">
                    <span class="pill pill-yellow">${escapeHtml(q.type)}</span>
                    <span class="pill">${escapeHtml(q.chapter)}</span>
                    <span class="pill pill-gray">${escapeHtml(q.subtopic)}</span>
                    <span class="pill">${q.year} ${escapeHtml(q.session)}</span>
                  </div>
                  <div class="flex gap-1">
                    <button class="btn btn-sm ${bookmarked ? 'btn-primary' : ''}" onclick="ChemApp.openBookmarkModal('${q.id}')">${bookmarked ? '★ Bookmarked' : '☆ Bookmark'}</button>
                    <button class="btn btn-sm ${meta.revisionStatus !== 'none' ? 'btn-violet' : ''}" onclick="ChemApp.openMistakeModal('${q.id}')">Mistakes &amp; Revision</button>
                  </div>
                </div>

                <div class="q-statement">${renderRichText(q.statement)}</div>

                ${q.type === 'MCQ' ? `
                  <div class="option-list">
                    ${(q.options || []).map((opt, oi) => {
                      const letter = ['A', 'B', 'C', 'D'][oi];
                      let cls = '';
                      if (resp && resp.revealed) {
                        if (letter === String(q.correctAnswer).toUpperCase()) cls = 'correct';
                        else if (letter === String(resp.answer).toUpperCase()) cls = 'incorrect';
                      } else if (this.practiceDraftAnswer === letter) {
                        cls = 'selected';
                      }
                      return `
                        <button class="option-row ${cls}" ${resp && resp.revealed ? 'disabled' : ''} onclick="ChemExam.selectPracticeOption('${letter}')">
                          <span class="option-letter">${letter}</span>
                          <div style="flex:1">${renderRichText(opt, { inline: true })}</div>
                        </button>
                      `;
                    }).join('')}
                  </div>
                ` : `
                  <div class="mt-4" style="max-width:300px">
                    <label class="filter-label">Numerical Answer</label>
                    <input
                      type="text"
                      inputmode="decimal"
                      class="input mono"
                      style="font-size:17px;font-weight:800"
                      placeholder="Enter value"
                      value="${escapeHtml(resp ? resp.answer : this.practiceDraftAnswer)}"
                      ${resp && resp.revealed ? 'disabled' : ''}
                      oninput="ChemExam.practiceDraftAnswer = this.value"
                      onkeydown="if(event.key==='Enter'){event.preventDefault();ChemExam.submitPracticeAnswer();}"
                    >
                  </div>
                `}

                ${!resp || !resp.revealed ? `
                  <div class="flex gap-2 mt-4 flex-wrap">
                    <button class="btn btn-green" onclick="ChemExam.submitPracticeAnswer()">Check Answer</button>
                    <button class="btn" onclick="ChemExam.revealPracticeOnly()">Reveal Solution</button>
                  </div>
                ` : `
                  <div class="solution-box">
                    <div class="flex justify-between items-center flex-wrap gap-2 mb-2">
                      <div class="flex items-center gap-2">
                        ${resp.answer ? (
                          resp.isCorrect
                            ? '<span class="pill pill-green">✓ CORRECT</span>'
                            : '<span class="pill pill-pink">✕ INCORRECT</span>'
                        ) : '<span class="pill pill-butter">REVEALED</span>'}
                        <span class="mono font-bold text-sm">Correct Answer: ${escapeHtml(q.correctAnswer)}</span>
                        ${resp.timeSpentSec ? `<span class="text-xs text-muted mono">(${this.formatDuration(resp.timeSpentSec)})</span>` : ''}
                      </div>
                      <button class="btn btn-sm btn-butter" onclick="ChemApp.openMistakeModal('${q.id}')">Tag Mistake / Mark Revision</button>
                    </div>
                    <div class="text-xs text-muted mb-2"><strong>Concept:</strong> ${escapeHtml(q.primaryConcept)}${q.secondaryConcepts && q.secondaryConcepts.length ? ' &middot; ' + escapeHtml(q.secondaryConcepts.join(', ')) : ''}</div>
                    <div class="q-solution">${renderRichText(q.solution)}</div>
                    ${resp.answer && !resp.isCorrect ? `
                      <div class="quick-mistake-row">
                        <span class="text-xs font-bold text-muted">Quick-tag mistake:</span>
                        ${[
                          ['Forgot a formula', 'Formula'],
                          ['Calculation error', 'Calculation'],
                          ['Forgot an exception or trend', 'Exception / Fact'],
                          ['Misread the question', 'Misread'],
                        ].map(([tag, lbl]) => {
                          const has = (meta.mistakes || []).includes(tag);
                          return `<button type="button" class="quick-chip ${has ? 'active' : ''}" onclick="ChemExam.toggleQuickMistake('${q.id}', '${tag}')">${lbl}</button>`;
                        }).join('')}
                      </div>
                    ` : ''}
                    <div class="flex justify-between items-center flex-wrap gap-2 mt-4">
                      <span class="text-xs text-muted mono">Press Enter to continue</span>
                      ${idx < sess.questionIds.length - 1
                        ? `<button class="btn btn-primary" onclick="ChemExam.practiceGo(${idx + 1})">Next Question → (Enter)</button>`
                        : `<button class="btn btn-green" onclick="ChemExam.exitPractice(true)">Finish Sprint ✓ (Enter)</button>`
                      }
                    </div>
                  </div>
                `}
              </div>
            </div>
          ` : ''}

          <div class="flex justify-between items-center mt-2">
            <button class="btn" onclick="ChemExam.practiceGo(${idx - 1})" ${idx === 0 ? 'disabled' : ''}>← Previous</button>
            <span class="mono text-sm font-bold">${idx + 1} / ${sess.questionIds.length}</span>
            <button class="btn btn-primary" onclick="ChemExam.practiceGo(${idx + 1})" ${idx === sess.questionIds.length - 1 ? 'disabled' : ''}>Next →</button>
          </div>
        </div>
      </div>
    `;
  },

  selectPracticeOption(letter) {
    this.practiceDraftAnswer = letter;
    if (this.instantCheck) {
      this.submitPracticeAnswer();
      return;
    }
    ChemApp.render();
  },

  submitPracticeAnswer() {
    const ud = ChemStore.getUserData();
    const sess = ud.activePractice;
    if (!sess) return;
    const qid = sess.questionIds[sess.currentIdx || 0];
    if (!String(this.practiceDraftAnswer || '').trim()) {
      ChemApp.toast('Select or enter an answer first.', 'warn');
      return;
    }
    const attempt = ChemStore.recordPracticeAttempt({
      questionId: qid,
      userAnswer: this.practiceDraftAnswer,
      timeSpentSec: this.practiceElapsedSec,
      mode: sess.mode || 'practice',
    });
    const freshUd = ChemStore.getUserData();
    freshUd.activePractice.responses[qid] = {
      answer: attempt.userAnswer,
      isCorrect: attempt.isCorrect,
      revealed: true,
      timeSpentSec: attempt.timeSpentSec,
    };
    ChemStore.saveUserData(freshUd);
    ChemApp.render();
  },

  revealPracticeOnly() {
    const ud = ChemStore.getUserData();
    const sess = ud.activePractice;
    if (!sess) return;
    const qid = sess.questionIds[sess.currentIdx || 0];
    sess.responses[qid] = { answer: '', isCorrect: false, revealed: true, timeSpentSec: this.practiceElapsedSec };
    ChemStore.saveUserData(ud);
    ChemApp.render();
  },

  practiceGo(targetIdx) {
    const ud = ChemStore.getUserData();
    const sess = ud.activePractice;
    if (!sess || targetIdx < 0 || targetIdx >= sess.questionIds.length) return;
    sess.currentIdx = targetIdx;
    ChemStore.saveUserData(ud);
    this.practiceElapsedSec = 0;
    this.practiceDraftAnswer = '';
    ChemApp.render();
  },

  exitPractice(clearSession) {
    this.stopTimers();
    if (clearSession) {
      const ud = ChemStore.getUserData();
      ud.activePractice = null;
      ChemStore.saveUserData(ud);
      ChemApp.toast('Practice session completed and saved to analytics.', 'ok');
    } else {
      ChemApp.toast('Practice session paused. Resume anytime from Dashboard.', 'ok');
    }
    ChemApp.state.inPractice = false;
    ChemApp.render();
  },

  toggleQuickMistake(qid, tag) {
    const ud = ChemStore.getUserData();
    const meta = ud.questionMeta[qid] || { mistakes: [], note: '', revisionStatus: 'pending', revisionHistory: [], manualNotebook: false };
    const list = new Set(meta.mistakes || []);
    if (list.has(tag)) list.delete(tag);
    else list.add(tag);
    ChemStore.updateQuestionMeta(qid, { mistakes: Array.from(list) });
    ChemApp.render();
  },

  handleKeyDown(e) {
    if (!ChemApp.state.inExam && !ChemApp.state.inPractice) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (document.querySelector('#modal-root .modal-backdrop')) return;

    const key = e.key.toUpperCase();
    const letterMap = { '1': 'A', '2': 'B', '3': 'C', '4': 'D', 'A': 'A', 'B': 'B', 'C': 'C', 'D': 'D' };

    if (ChemApp.state.inExam) {
      const ud = ChemStore.getUserData();
      const active = ud.activeTest;
      if (!active) return;
      const idx = active.currentIdx || 0;
      if (letterMap[key]) {
        this.selectOption(letterMap[key]);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this.goTo(idx - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        this.goTo(idx + 1);
      } else if (key === 'M') {
        this.markAndNext();
      }
    } else if (ChemApp.state.inPractice) {
      const ud = ChemStore.getUserData();
      const sess = ud.activePractice;
      if (!sess) return;
      const idx = sess.currentIdx || 0;
      const qid = sess.questionIds[idx];
      const revealed = sess.responses[qid] && sess.responses[qid].revealed;
      if (!revealed && letterMap[key]) {
        this.selectPracticeOption(letterMap[key]);
      } else if (!revealed && e.key === 'Enter') {
        e.preventDefault();
        this.submitPracticeAnswer();
      } else if (revealed && e.key === 'Enter') {
        e.preventDefault();
        if (idx < sess.questionIds.length - 1) this.practiceGo(idx + 1);
        else this.exitPractice(true);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this.practiceGo(idx - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        this.practiceGo(idx + 1);
      }
    }
  },

  // ==================== TEST ANALYSIS REPORT ====================

  renderTestReport(reportId) {
    const ud = ChemStore.getUserData();
    const report = ud.testAttempts.find((t) => t.id === reportId);
    if (!report) {
      return `<div class="empty-state"><div class="empty-title">Test report not found</div></div>`;
    }

    const test = ChemStore.getTests().find((t) => t.id === report.testId);
    const qIds = test ? test.questionIds : Object.keys(report.responses || {});
    const qMap = new Map(ChemStore.getQuestions({ includeArchived: true }).map((q) => [q.id, q]));
    const slowThreshold = (ud.settings && ud.settings.slowThresholdSec) || 120;

    // Breakdown by question type (Section A vs Section B)
    let mcqCorrect = 0, mcqIncorrect = 0, mcqUn = 0, mcqTimeSec = 0;
    let numCorrect = 0, numIncorrect = 0, numUn = 0, numTimeSec = 0;
    const chaptersInTest = new Set();

    for (const qid of qIds) {
      const q = qMap.get(qid);
      const r = report.responses[qid] || { isCorrect: null, timeSpentSec: 0 };
      if (q) chaptersInTest.add(q.chapter);
      const isNum = q && q.type === 'Numerical';
      if (isNum) numTimeSec += r.timeSpentSec || 0;
      else mcqTimeSec += r.timeSpentSec || 0;
      if (r.isCorrect === true) isNum ? numCorrect++ : mcqCorrect++;
      else if (r.isCorrect === false) isNum ? numIncorrect++ : mcqIncorrect++;
      else isNum ? numUn++ : mcqUn++;
    }

    const marksLostWrong = report.incorrectCount * 1;
    const marksLostUnattempted = report.unattemptedCount * 4;
    const avgTime = qIds.length > 0 ? report.totalTimeSec / qIds.length : 0;

    const filter = ChemApp.state.reportFilter || 'all';
    const chapterFilter = ChemApp.state.reportChapter || 'all';

    const filteredIds = qIds.filter((qid) => {
      const q = qMap.get(qid);
      const r = report.responses[qid] || { isCorrect: null, status: '', timeSpentSec: 0 };
      if (chapterFilter !== 'all' && (!q || q.chapter !== chapterFilter)) return false;
      if (filter === 'incorrect') return r.isCorrect === false;
      if (filter === 'correct') return r.isCorrect === true;
      if (filter === 'unattempted') return r.isCorrect === null;
      if (filter === 'marked') return r.status === 'marked' || r.status === 'answered-marked';
      if (filter === 'slow') return (r.timeSpentSec || 0) > slowThreshold;
      return true;
    });

    return `
      <div class="flex justify-between items-center flex-wrap gap-2 mb-3">
        <div>
          <button class="btn btn-sm mb-2" onclick="ChemApp.navigate('tests')">← Back to Test Series</button>
          <h2 class="hero-title">${escapeHtml(report.testTitle)} — Analysis Report</h2>
          <div class="text-sm text-muted">Submitted ${new Date(report.submittedAt).toLocaleString()} (${escapeHtml(report.reason)})</div>
        </div>
      </div>

      <div class="grid grid-4 mb-4">
        <div class="folder-card tab-yellow" data-tab="Total Score">
          <div class="folder-card-body">
            <div class="stat-label">Score</div>
            <div class="stat-val">${report.score}<span class="text-muted" style="font-size:18px">/${report.maxMarks}</span></div>
            <div class="stat-sub">Marks lost: -${marksLostWrong} wrong, ${marksLostUnattempted} unattempted</div>
          </div>
        </div>
        <div class="folder-card tab-green" data-tab="Accuracy">
          <div class="folder-card-body">
            <div class="stat-label">Accuracy</div>
            <div class="stat-val">${report.accuracy !== null ? report.accuracy.toFixed(1) + '%' : 'N/A'}</div>
            <div class="stat-sub">${report.correctCount} correct &middot; ${report.incorrectCount} incorrect</div>
          </div>
        </div>
        <div class="folder-card tab-violet" data-tab="Attempt Rate">
          <div class="folder-card-body">
            <div class="stat-label">Attempted</div>
            <div class="stat-val">${report.attemptedCount}/${qIds.length}</div>
            <div class="stat-sub">${report.attemptRate.toFixed(0)}% attempt rate &middot; ${report.unattemptedCount} skipped</div>
          </div>
        </div>
        <div class="folder-card tab-butter" data-tab="Time">
          <div class="folder-card-body">
            <div class="stat-label">Time Consumed</div>
            <div class="stat-val">${this.formatDuration(report.totalTimeSec)}</div>
            <div class="stat-sub">Avg ${this.formatDuration(avgTime)} / question</div>
          </div>
        </div>
      </div>

      <div class="card mb-4">
        <div class="font-display font-extrabold mb-2">Performance by Question Type</div>
        <div class="grid grid-2">
          <div class="card-flat">
            <div class="font-bold">Section A &middot; Single-Correct MCQs (20)</div>
            <div class="text-sm mt-1">Correct: <strong>${mcqCorrect}</strong> &middot; Incorrect: <strong>${mcqIncorrect}</strong> &middot; Unattempted: <strong>${mcqUn}</strong> &middot; Score: <strong>${mcqCorrect * 4 - mcqIncorrect}</strong>/80 &middot; Time: <strong class="mono">${this.formatDuration(mcqTimeSec)}</strong></div>
          </div>
          <div class="card-flat">
            <div class="font-bold">Section B &middot; Numerical-Value Questions (5)</div>
            <div class="text-sm mt-1">Correct: <strong>${numCorrect}</strong> &middot; Incorrect: <strong>${numIncorrect}</strong> &middot; Unattempted: <strong>${numUn}</strong> &middot; Score: <strong>${numCorrect * 4 - numIncorrect}</strong>/20 &middot; Time: <strong class="mono">${this.formatDuration(numTimeSec)}</strong></div>
          </div>
        </div>
      </div>

      <div class="card mb-4">
        <div class="flex justify-between items-center flex-wrap gap-2 mb-3">
          <div class="font-display font-extrabold">Question-by-Question Breakdown (${filteredIds.length} shown)</div>
          <div class="flex gap-2 flex-wrap">
            <select class="select" style="width:auto" onchange="ChemApp.state.reportFilter=this.value;ChemApp.render()">
              <option value="all" ${filter === 'all' ? 'selected' : ''}>All Questions (${qIds.length})</option>
              <option value="incorrect" ${filter === 'incorrect' ? 'selected' : ''}>Incorrect (${report.incorrectCount})</option>
              <option value="correct" ${filter === 'correct' ? 'selected' : ''}>Correct (${report.correctCount})</option>
              <option value="unattempted" ${filter === 'unattempted' ? 'selected' : ''}>Unattempted (${report.unattemptedCount})</option>
              <option value="marked" ${filter === 'marked' ? 'selected' : ''}>Marked for Review</option>
              <option value="slow" ${filter === 'slow' ? 'selected' : ''}>Slow (&gt; ${slowThreshold}s)</option>
            </select>
            <select class="select" style="width:auto" onchange="ChemApp.state.reportChapter=this.value;ChemApp.render()">
              <option value="all">All Chapters</option>
              ${Array.from(chaptersInTest).sort().map((ch) => `<option value="${escapeHtml(ch)}" ${chapterFilter === ch ? 'selected' : ''}>${escapeHtml(ch)}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="flex-col gap-3">
          ${filteredIds.map((qid) => {
            const qIdx = qIds.indexOf(qid) + 1;
            const q = qMap.get(qid);
            const r = report.responses[qid] || { answer: '', isCorrect: null, marksObtained: 0, timeSpentSec: 0 };
            const meta = ud.questionMeta[qid] || { mistakes: [], note: '', revisionStatus: 'none' };
            const badge = r.isCorrect === true ? 'pill-green' : r.isCorrect === false ? 'pill-pink' : 'pill-gray';
            const label = r.isCorrect === true ? '✓ +4' : r.isCorrect === false ? '✕ -1' : '0 Skipped';
            if (!q) return '';
            return `
              <div class="card-flat">
                <div class="flex justify-between items-center flex-wrap gap-2 mb-2">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="mono font-extrabold">Q${qIdx} &middot; ${q.id}</span>
                    <span class="pill ${badge}">${label}</span>
                    <span class="pill">${escapeHtml(q.chapter)}</span>
                    <span class="pill pill-gray">${escapeHtml(q.difficulty)}</span>
                    <span class="mono text-xs text-muted">${this.formatDuration(r.timeSpentSec)}</span>
                  </div>
                  <div class="flex gap-1 flex-wrap">
                    <button class="btn btn-sm" onclick="ChemApp.openQuestionModal('${q.id}')">View Solution</button>
                    <button class="btn btn-sm ${meta.mistakes && meta.mistakes.length ? 'btn-pink' : 'btn-butter'}" onclick="ChemApp.openMistakeModal('${q.id}')">
                      ${meta.mistakes && meta.mistakes.length ? `Mistakes (${meta.mistakes.length})` : 'Classify Mistake'}
                    </button>
                    <button class="btn btn-sm ${ChemStore.isBookmarked(q.id, ud) ? 'btn-primary' : ''}" onclick="ChemApp.openBookmarkModal('${q.id}')">Bookmark</button>
                  </div>
                </div>
                <div class="q-statement text-sm">${renderRichText(q.statement)}</div>
                <div class="flex gap-3 mt-2 text-xs mono">
                  <span>Your Answer: <strong>${r.answer ? escapeHtml(r.answer) : '—'}</strong></span>
                  <span>Correct Answer: <strong>${escapeHtml(q.correctAnswer)}</strong></span>
                  <span>Subtopic: ${escapeHtml(q.subtopic)}</span>
                </div>
                ${meta.mistakes && meta.mistakes.length ? `
                  <div class="flex gap-1 flex-wrap mt-2">
                    ${meta.mistakes.map((t) => `<span class="pill pill-pink">${escapeHtml(t)}</span>`).join('')}
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  },
};

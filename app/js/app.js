// ============================================================================
// JEE Main Chemistry Prep — Main Controller, Auth Gate, Modals & Routing
// ============================================================================

window.ChemApp = {
  state: {
    route: 'dashboard',
    inExam: false,
    inPractice: false,
    activeReportId: null,
    reportFilter: 'all',
    reportChapter: 'all',
    showFilters: false,
    bankPage: 1,
    revealedIds: new Set(),
    inlineAttempts: {},
    bankFilters: {
      search: '',
      category: 'all',
      chapter: 'all',
      subtopic: 'all',
      type: 'all',
      difficulty: 'all',
      year: 'all',
      session: 'all',
      concept: 'all',
      attemptStatus: 'all',
      revisionStatus: 'all',
      source: 'all',
      relevance: 'all',
      sort: 'id',
    },
    mistakeFilters: {
      chapter: 'all',
      mistakeTag: 'all',
      revisionStatus: 'all',
      year: 'all',
      difficulty: 'all',
    },
    analyticsTab: 'overview',
    expandedChapter: null,
    compareA: null,
    compareB: null,
    selectedCollection: null,
    adminTab: 'manage',
    adminSearch: '',
    authMode: 'login',
  },

  init() {
    const user = ChemStore.getCurrentUser();
    if (user) {
      const ud = ChemStore.getUserData();
      if (ud.activeTest && Date.now() >= ud.activeTest.endTime) {
        const rep = ChemStore.submitActiveTest('timeout');
        if (rep) this.state.activeReportId = rep.id;
      }
    }
    this.render();
  },

  toast(msg, kind = 'ok') {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  },

  navigate(route) {
    this.state.route = route;
    this.state.activeReportId = null;
    this.state.inExam = false;
    this.state.inPractice = false;
    this.state.sidebarOpen = false;
    ChemExam.stopTimers();
    this.render();
  },

  render() {
    const root = document.getElementById('root');
    if (!root) return;

    // Preserve scroll positions across re-renders
    const prevExamMain = root.querySelector('.exam-main');
    const prevPalPanel = root.querySelector('.exam-palette-panel');
    const savedExamScroll = prevExamMain ? prevExamMain.scrollTop : 0;
    const savedPalScroll = prevPalPanel ? prevPalPanel.scrollTop : 0;
    const savedWinY = window.scrollY;

    const user = ChemStore.getCurrentUser();

    if (this.state.inExam) {
      const html = ChemExam.renderExamScreen();
      if (html) {
        root.innerHTML = html;
        const em = root.querySelector('.exam-main');
        const pp = root.querySelector('.exam-palette-panel');
        if (em) em.scrollTop = savedExamScroll;
        if (pp) pp.scrollTop = savedPalScroll;
      }
      return;
    }

    if (this.state.inPractice) {
      root.innerHTML = ChemExam.renderPracticeScreen();
      const em = root.querySelector('.exam-main');
      if (em) em.scrollTop = savedExamScroll;
      return;
    }

    const ud = ChemStore.getUserData();
    const a = ChemStore.computeAnalytics();
    const route = this.state.activeReportId ? 'report' : this.state.route;

    const navItems = [
      { id: 'dashboard', label: 'Dashboard', badge: '' },
      { id: 'bank', label: 'Questions', badge: String(a.totalAvailable) },
      { id: 'tests', label: '30 Tests', badge: `${a.testsAttempted}/30` },
      { id: 'analytics', label: 'Analytics', badge: '' },
      { id: 'bookmarks', label: 'Saved', badge: String(ud.bookmarkCollections.reduce((s, c) => s + c.questionIds.length, 0)) },
      { id: 'mistakes', label: 'Mistakes', badge: String(a.needsRevisionIds.length) },
      { id: 'admin', label: 'Admin', badge: '' },
    ];

    let bodyHtml = '';
    if (route === 'report') bodyHtml = ChemExam.renderTestReport(this.state.activeReportId);
    else if (route === 'dashboard') bodyHtml = ChemViews.renderDashboard();
    else if (route === 'bank') bodyHtml = ChemViews.renderQuestionBank();
    else if (route === 'tests') bodyHtml = ChemViews.renderTestSeries();
    else if (route === 'analytics') bodyHtml = ChemViews.renderAnalytics();
    else if (route === 'bookmarks') bodyHtml = ChemViews.renderBookmarks();
    else if (route === 'mistakes') bodyHtml = ChemViews.renderMistakeNotebook();
    else if (route === 'admin') bodyHtml = ChemViews.renderAdmin();

    root.innerHTML = `
      <div class="page-shell">
        <header class="top-nav-card">
          <div class="brand-row" onclick="ChemApp.navigate('dashboard')" title="Dashboard">
            <div class="brand-mark">${ChemStickers.flask}</div>
          </div>

          <nav class="nav-pills">
            ${navItems.map((it) => `
              <button class="nav-pill ${route === it.id ? 'active' : ''}" onclick="ChemApp.navigate('${it.id}')">
                <span>${it.label}</span>
                ${it.badge ? `<span class="nav-badge">${it.badge}</span>` : ''}
              </button>
            `).join('')}
          </nav>

          <button class="btn btn-sm" onclick="ChemApp.openAccountModal()">Backup</button>
        </header>

        <main>${bodyHtml}</main>
      </div>
    `;
    window.scrollTo(0, savedWinY);
  },

  // ==================== FILTER & PRACTICE ACTIONS ====================

  onBankSearch(val) {
    this.state.bankFilters.search = val;
    this.state.bankPage = 1;
    const resEl = document.getElementById('bank-results');
    const cntEl = document.getElementById('bank-match-count');
    if (resEl) {
      const { list, analytics, ud } = ChemViews.getFilteredQuestions();
      const pageSize = 20;
      const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
      const slice = list.slice(0, pageSize);
      resEl.innerHTML = ChemViews.renderBankResultsHtml(list, slice, 1, totalPages, analytics, ud);
      if (cntEl) cntEl.textContent = String(list.length);
    } else {
      this.render();
    }
  },

  onAdminSearch(val) {
    this.state.adminSearch = val;
    const el = document.getElementById('admin-results');
    if (el) {
      const all = ChemStore.getQuestions({ includeArchived: true });
      const search = (val || '').toLowerCase();
      const filtered = all.filter((q) => !search || `${q.id} ${q.chapter} ${q.statement}`.toLowerCase().includes(search)).slice(0, 40);
      el.innerHTML = ChemViews.renderAdminTableHtml(filtered);
    } else {
      this.render();
    }
  },

  submitInlineNumerical(qid) {
    const inp = document.getElementById(`inline-num-${qid}`);
    const val = inp ? inp.value.trim() : '';
    if (!val) return this.toast('Enter a numerical value first.', 'warn');
    this.answerInlineQuestion(qid, val);
  },

  drillSubtopic(chapter, subtopic) {
    const ids = ChemStore.getQuestions()
      .filter((q) => q.chapter === chapter && (q.subtopic || 'General') === subtopic)
      .map((q) => q.id);
    ChemExam.startPracticeSession({
      title: `Drill: ${subtopic}`,
      questionIds: ids,
      mode: 'practice',
    });
  },

  setBankFilter(key, val) {
    this.state.bankFilters[key] = val;
    if (key === 'chapter') {
      this.state.bankFilters.subtopic = 'all';
      this.state.bankFilters.concept = 'all';
    }
    this.state.bankPage = 1;
    this.render();
  },

  clearBankFilters() {
    this.state.bankFilters = {
      search: '',
      category: 'all',
      chapter: 'all',
      subtopic: 'all',
      type: 'all',
      difficulty: 'all',
      year: 'all',
      session: 'all',
      concept: 'all',
      attemptStatus: 'all',
      revisionStatus: 'all',
      source: 'all',
      relevance: 'all',
      sort: 'id',
    };
    this.state.bankPage = 1;
    this.render();
  },

  setBankPage(p) {
    this.state.bankPage = p;
    this.render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },

  toggleReveal(qid) {
    if (this.state.revealedIds.has(qid)) {
      this.state.revealedIds.delete(qid);
      delete this.state.inlineAttempts[qid];
    } else {
      this.state.revealedIds.add(qid);
    }
    this.render();
  },

  answerInlineQuestion(qid, letter) {
    const attempt = ChemStore.recordPracticeAttempt({
      questionId: qid,
      userAnswer: letter,
      timeSpentSec: 0,
      mode: 'practice',
    });
    if (!attempt) return;
    this.state.inlineAttempts[qid] = {
      answer: attempt.userAnswer,
      isCorrect: attempt.isCorrect,
    };
    this.state.revealedIds.add(qid);
    this.render();
  },

  launchQuick5Sprint() {
    const all = ChemStore.getQuestions();
    const a = ChemStore.computeAnalytics();
    const weakChs = new Set(
      a.chapters.filter((c) => c.status === 'Needs attention').map((c) => c.chapter)
    );
    const unattempted = all.filter((q) => !a.perQuestion.has(q.id));
    const prioritized = [
      ...unattempted.filter((q) => weakChs.has(q.chapter)),
      ...unattempted.filter((q) => !weakChs.has(q.chapter)),
      ...all,
    ];
    const picked = [];
    const seen = new Set();
    for (const q of prioritized) {
      if (!seen.has(q.id)) {
        seen.add(q.id);
        picked.push(q.id);
        if (picked.length === 5) break;
      }
    }
    ChemExam.startPracticeSession({
      title: 'Quick 5-Q Sprint',
      questionIds: picked,
      mode: 'practice',
    });
  },

  launchFilteredPractice() {
    const { list } = ChemViews.getFilteredQuestions();
    const sel = document.getElementById('practice-count-sel');
    const countVal = sel ? sel.value : '10';
    const slice = countVal === 'all' ? list : list.slice(0, Number(countVal));
    ChemExam.startPracticeSession({
      title: `Filtered Practice (${slice.length} Qs)`,
      questionIds: slice.map((q) => q.id),
      mode: 'practice',
    });
  },

  launchQuickPreset(preset) {
    const all = ChemStore.getQuestions();
    const a = ChemStore.computeAnalytics();
    const ud = ChemStore.getUserData();
    let ids = [];
    let title = '';
    if (preset === 'unattempted') {
      ids = all.filter((q) => !a.perQuestion.has(q.id)).map((q) => q.id);
      title = 'Never Attempted Questions';
    } else if (preset === 'incorrect') {
      ids = all.filter((q) => {
        const st = a.perQuestion.get(q.id);
        return st && st.lastOutcome === 'incorrect';
      }).map((q) => q.id);
      title = 'Previously Incorrect Questions';
    } else if (preset === 'bookmarked') {
      ids = all.filter((q) => ChemStore.isBookmarked(q.id, ud)).map((q) => q.id);
      title = 'Bookmarked Questions';
    }
    const sel = document.getElementById('practice-count-sel');
    const countVal = sel ? sel.value : '10';
    const slice = countVal === 'all' ? ids : ids.slice(0, Number(countVal));
    ChemExam.startPracticeSession({ title, questionIds: slice, mode: 'practice' });
  },

  launchRevisionSession(kind) {
    const a = ChemStore.computeAnalytics();
    if (kind === 'needs_revision') {
      ChemExam.startPracticeSession({
        title: `Revision Session (${a.needsRevisionIds.length} Qs)`,
        questionIds: a.needsRevisionIds,
        mode: 'revision',
      });
    }
  },

  // ==================== TEST ACTIONS ====================

  launchTest(testId) {
    const ud = ChemStore.getUserData();
    if (ud.activeTest && ud.activeTest.testId !== testId) {
      this.openModal({
        title: 'Active Test Already Running',
        narrow: true,
        body: `<p>You already have an active test (<strong>${escapeHtml(ud.activeTest.testId)}</strong>). Starting a new test will discard the unfinished one, or you can resume it.</p>`,
        footer: `
          <button class="btn" onclick="ChemApp.closeModal();ChemApp.resumeActiveTest()">Resume ${escapeHtml(ud.activeTest.testId)}</button>
          <button class="btn btn-pink" onclick="ChemApp.closeModal();ChemApp._startTestNow('${testId}')">Discard &amp; Start New</button>
        `,
      });
      return;
    }
    this._startTestNow(testId);
  },

  _startTestNow(testId) {
    ChemStore.startTest(testId);
    this.state.inExam = true;
    this.render();
    ChemExam.startTimer();
  },

  resumeActiveTest() {
    this.state.inExam = true;
    this.render();
    ChemExam.startTimer();
  },

  openTestReport(reportId) {
    this.state.activeReportId = reportId;
    this.state.inExam = false;
    this.state.reportFilter = 'all';
    this.state.reportChapter = 'all';
    this.render();
  },

  // ==================== MISTAKE & ANALYTICS ACTIONS ====================

  setMistakeFilter(k, v) {
    this.state.mistakeFilters[k] = v;
    this.render();
  },

  setAnalyticsTab(t) {
    this.state.analyticsTab = t;
    this.render();
  },

  toggleExpandedChapter(ch) {
    this.state.expandedChapter = this.state.expandedChapter === ch ? null : ch;
    this.render();
  },

  saveSlowThreshold() {
    const val = Number(document.getElementById('slow-thresh-input').value);
    if (!val || val < 10) return this.toast('Enter threshold >= 10 seconds', 'err');
    const ud = ChemStore.getUserData();
    ud.settings = { ...(ud.settings || {}), slowThresholdSec: val };
    ChemStore.saveUserData(ud);
    this.toast(`Slow question threshold updated to ${val}s`, 'ok');
    this.render();
  },

  // ==================== MODALS ====================

  openModal({ title, body, footer = '', wide = false, narrow = false }) {
    const root = document.getElementById('modal-root');
    root.innerHTML = `
      <div class="modal-backdrop" onclick="if(event.target===this)ChemApp.closeModal()">
        <div class="modal-box ${wide ? 'wide' : narrow ? 'narrow' : ''}">
          <div class="modal-header">
            <h3 class="font-display">${title}</h3>
            <button class="btn btn-sm" onclick="ChemApp.closeModal()">✕</button>
          </div>
          <div class="modal-body">${body}</div>
          ${footer ? `<div class="modal-footer">${footer}</div>` : ''}
        </div>
      </div>
    `;
  },

  closeModal() {
    const root = document.getElementById('modal-root');
    if (root) root.innerHTML = '';
  },

  openQuestionModal(qid) {
    const q = ChemStore.getQuestionById(qid);
    if (!q) return;
    this.openModal({
      title: `${q.id} — ${escapeHtml(q.chapter)}`,
      wide: true,
      body: `
        <div class="flex gap-1 flex-wrap mb-3">
          <span class="pill pill-yellow">${escapeHtml(q.type)}</span>
          <span class="pill">${escapeHtml(q.category)}</span>
          <span class="pill pill-gray">${escapeHtml(q.subtopic)}</span>
          <span class="pill">${q.year} ${escapeHtml(q.session)}</span>
          <span class="pill pill-gray">${escapeHtml(q.shift)}</span>
          <span class="pill">${escapeHtml(q.difficulty)} &middot; ★${q.relevance}/5</span>
          <span class="pill pill-gray">${escapeHtml(q.source)} (${escapeHtml(q.verificationStatus)})</span>
        </div>
        <div class="q-statement">${renderRichText(q.statement)}</div>
        ${q.type === 'MCQ' ? `
          <div class="option-list">
            ${(q.options || []).map((opt, idx) => {
              const l = ['A', 'B', 'C', 'D'][idx];
              const isAns = l === String(q.correctAnswer).toUpperCase();
              return `
                <div class="option-row ${isAns ? 'correct' : ''}" style="cursor:default">
                  <span class="option-letter">${l}</span>
                  <div style="flex:1">${renderRichText(opt, { inline: true })}</div>
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}
        <div class="solution-box">
          <div class="mono font-extrabold mb-1">Correct Answer: ${escapeHtml(q.correctAnswer)}</div>
          <div class="text-xs text-muted mb-2"><strong>Primary Concept:</strong> ${escapeHtml(q.primaryConcept)}</div>
          <div class="q-solution">${renderRichText(q.solution)}</div>
        </div>
      `,
      footer: `
        <button class="btn" onclick="ChemApp.closeModal();ChemApp.openMistakeModal('${q.id}')">Mistake / Revision</button>
        <button class="btn btn-primary" onclick="ChemApp.closeModal();ChemExam.startPracticeSession({title:'Practice ${q.id}', questionIds:['${q.id}']})">▶ Practise This</button>
      `,
    });
  },

  openMistakeModal(qid) {
    const ud = ChemStore.getUserData();
    const meta = ud.questionMeta[qid] || { mistakes: [], note: '', revisionStatus: 'none', manualNotebook: false };
    const selected = new Set(meta.mistakes || []);

    const renderGroups = () => ChemStore.MISTAKE_TAXONOMY.map((g) => `
      <div class="mb-3">
        <div class="filter-label">${escapeHtml(g.group)} Mistakes</div>
        <div class="flex gap-1 flex-wrap">
          ${g.tags.map((t) => `
            <button type="button" class="tag-btn ${selected.has(t) ? 'selected' : ''}" data-mtag="${escapeHtml(t)}" onclick="this.classList.toggle('selected')">${escapeHtml(t)}</button>
          `).join('')}
        </div>
      </div>
    `).join('');

    this.openModal({
      title: `Mistake Classification & Revision — ${qid}`,
      wide: true,
      body: `
        ${renderGroups()}
        <div class="grid grid-2 mt-3">
          <div>
            <label class="filter-label">Revision Status</label>
            <select id="m-rev-status" class="select">
              ${Object.entries(ChemStore.REVISION_LABELS).map(([k, lbl]) => `
                <option value="${k}" ${meta.revisionStatus === k ? 'selected' : ''}>${lbl}</option>
              `).join('')}
            </select>
          </div>
          <div class="flex items-end">
            <label class="flex items-center gap-2 font-bold text-sm" style="cursor:pointer;padding:8px 0">
              <input id="m-manual-nb" type="checkbox" ${meta.manualNotebook ? 'checked' : ''}>
              Pin to Mistake Notebook
            </label>
          </div>
        </div>
        <div class="mt-3">
          <label class="filter-label">Personal Note (what went wrong / key takeaway)</label>
          <textarea id="m-note" class="textarea" placeholder="Write your personal note...">${escapeHtml(meta.note || '')}</textarea>
        </div>
      `,
      footer: `
        <button class="btn" onclick="ChemApp.closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="ChemApp.saveMistakeModal('${qid}')">Save Classification</button>
      `,
    });
  },

  saveMistakeModal(qid) {
    const tags = Array.from(document.querySelectorAll('#modal-root .tag-btn.selected')).map((b) => b.getAttribute('data-mtag'));
    const revisionStatus = document.getElementById('m-rev-status').value;
    const manualNotebook = document.getElementById('m-manual-nb').checked;
    const note = document.getElementById('m-note').value;
    ChemStore.updateQuestionMeta(qid, { mistakes: tags, revisionStatus, manualNotebook, note });
    this.closeModal();
    this.toast(`Saved classification for ${qid}`, 'ok');
    this.render();
  },

  openBookmarkModal(qid) {
    const ud = ChemStore.getUserData();
    this.openModal({
      title: `Save ${qid} to Collections`,
      narrow: true,
      body: `
        <div class="flex-col gap-2">
          ${ud.bookmarkCollections.map((col) => {
            const has = col.questionIds.includes(qid);
            return `
              <button class="btn ${has ? 'btn-primary' : ''}" style="justify-content:space-between" onclick="ChemStore.toggleBookmarkInCollection('${qid}','${col.id}');ChemApp.openBookmarkModal('${qid}');ChemApp.render()">
                <span>${escapeHtml(col.name)}</span>
                <span class="mono">${has ? '✓ Saved' : '+ Add'}</span>
              </button>
            `;
          }).join('')}
        </div>
      `,
      footer: `<button class="btn btn-dark" onclick="ChemApp.closeModal()">Done</button>`,
    });
  },

  openCreateCollectionModal() {
    this.openModal({
      title: 'New Bookmark Collection',
      narrow: true,
      body: `
        <div class="mb-3">
          <label class="filter-label">Collection Name</label>
          <input id="new-col-name" class="input" placeholder="e.g. Named Organic Reactions">
        </div>
        <div>
          <label class="filter-label">Folder Tab Color</label>
          <select id="new-col-color" class="select">
            <option value="yellow">Yellow</option>
            <option value="green">Green</option>
            <option value="lime">Lime</option>
            <option value="butter">Buttercream</option>
            <option value="pink">Pink</option>
            <option value="violet">Violet</option>
          </select>
        </div>
      `,
      footer: `
        <button class="btn" onclick="ChemApp.closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="ChemApp.createCollection()">Create</button>
      `,
    });
  },

  createCollection() {
    const name = document.getElementById('new-col-name').value;
    const color = document.getElementById('new-col-color').value;
    const col = ChemStore.createBookmarkCollection(name, color);
    if (!col) return this.toast('Enter a collection name.', 'err');
    this.state.selectedCollection = col.id;
    this.closeModal();
    this.toast(`Created "${col.name}"`, 'ok');
    this.render();
  },

  selectCollection(id) {
    this.state.selectedCollection = id;
    this.render();
  },

  deleteCollection(id) {
    ChemStore.deleteBookmarkCollection(id);
    this.state.selectedCollection = null;
    this.toast('Collection deleted', 'ok');
    this.render();
  },

  removeFromCollection(qid, colId) {
    ChemStore.toggleBookmarkInCollection(qid, colId);
    this.render();
  },

  // ==================== ACCOUNT & BACKUP MODAL ====================

  openAccountModal() {
    const user = ChemStore.getCurrentUser();
    this.openModal({
      title: 'Workspace & Data Persistence',
      narrow: true,
      body: `
        <div class="card-flat mb-3">
          <div class="font-bold">${escapeHtml(user.name)}</div>
          <div class="text-xs text-muted">${escapeHtml(user.email)} &middot; Saved automatically in browser storage</div>
        </div>
        <div class="flex-col gap-2">
          <button class="btn btn-primary" onclick="ChemApp.downloadBackup()">⬇ Export Progress Backup (JSON)</button>
          <label class="btn" style="cursor:pointer">
            ⬆ Restore Backup (JSON)
            <input type="file" accept=".json" style="display:none" onchange="ChemApp.uploadBackup(this)">
          </label>
        </div>
      `,
      footer: `<button class="btn" onclick="ChemApp.closeModal()">Close</button>`,
    });
  },

  downloadBackup() {
    const json = ChemStore.exportUserBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `jee_chem_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    this.toast('Backup downloaded', 'ok');
  },

  uploadBackup(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        ChemStore.importUserBackup(reader.result);
        this.closeModal();
        this.toast('Backup restored successfully!', 'ok');
        this.render();
      } catch (err) {
        this.toast(err.message || 'Invalid backup file', 'err');
      }
    };
    reader.readAsText(file);
  },

  // ==================== ADMIN ACTIONS ====================

  setAdminTab(t) {
    this.state.adminTab = t;
    this.render();
  },

  toggleArchive(qid) {
    const archived = ChemStore.adminToggleArchive(qid);
    this.toast(archived ? `Archived ${qid}` : `Restored ${qid}`, 'ok');
    this.render();
  },

  openAdminQuestionEditor(qid) {
    const isNew = !qid;
    const q = qid ? ChemStore.getQuestionById(qid) : {
      id: `CHEM-CUSTOM-${Date.now().toString().slice(-4)}`,
      statement: '',
      options: ['', '', '', ''],
      correctAnswer: 'A',
      solution: '',
      category: 'Physical Chemistry',
      chapter: 'Some Basic Concepts in Chemistry',
      subtopic: 'General',
      primaryConcept: 'Core Concept',
      year: 2026,
      session: 'April',
      shift: 'Custom Entry',
      type: 'MCQ',
      difficulty: 'Moderate',
      source: 'Admin Added',
      syllabusStatus: 'In Syllabus',
      relevance: 4,
      verificationStatus: 'Verified',
    };

    this.openModal({
      title: isNew ? 'Add New Question' : `Edit ${q.id}`,
      wide: true,
      body: `
        <div class="grid grid-3 mb-2">
          <div><label class="filter-label">Question ID</label><input id="ed-id" class="input mono" value="${escapeHtml(q.id)}" ${!isNew ? 'disabled' : ''}></div>
          <div><label class="filter-label">Type</label><select id="ed-type" class="select"><option value="MCQ" ${q.type === 'MCQ' ? 'selected' : ''}>MCQ</option><option value="Numerical" ${q.type === 'Numerical' ? 'selected' : ''}>Numerical</option></select></div>
          <div><label class="filter-label">Correct Answer</label><input id="ed-ans" class="input mono" value="${escapeHtml(q.correctAnswer)}"></div>
        </div>
        <div class="grid grid-3 mb-2">
          <div><label class="filter-label">Category</label><select id="ed-cat" class="select"><option ${q.category === 'Physical Chemistry' ? 'selected' : ''}>Physical Chemistry</option><option ${q.category === 'Organic Chemistry' ? 'selected' : ''}>Organic Chemistry</option><option ${q.category === 'Inorganic Chemistry' ? 'selected' : ''}>Inorganic Chemistry</option></select></div>
          <div><label class="filter-label">Chapter</label><input id="ed-ch" class="input" value="${escapeHtml(q.chapter)}"></div>
          <div><label class="filter-label">Subtopic</label><input id="ed-sub" class="input" value="${escapeHtml(q.subtopic)}"></div>
        </div>
        <div class="grid grid-3 mb-2">
          <div><label class="filter-label">Year</label><input id="ed-yr" type="number" class="input" value="${q.year}"></div>
          <div><label class="filter-label">Difficulty</label><select id="ed-diff" class="select"><option ${q.difficulty === 'Easy' ? 'selected' : ''}>Easy</option><option ${q.difficulty === 'Moderate' ? 'selected' : ''}>Moderate</option><option ${q.difficulty === 'Difficult' ? 'selected' : ''}>Difficult</option></select></div>
          <div><label class="filter-label">Verification</label><select id="ed-ver" class="select"><option ${q.verificationStatus === 'Verified' ? 'selected' : ''}>Verified</option><option ${q.verificationStatus === 'Flagged' ? 'selected' : ''}>Flagged</option></select></div>
        </div>
        <div class="mb-2"><label class="filter-label">Statement</label><textarea id="ed-stmt" class="textarea">${escapeHtml(q.statement)}</textarea></div>
        <div class="grid grid-2 mb-2">
          <div><label class="filter-label">Option A</label><input id="ed-oa" class="input" value="${escapeHtml((q.options && q.options[0]) || '')}"></div>
          <div><label class="filter-label">Option B</label><input id="ed-ob" class="input" value="${escapeHtml((q.options && q.options[1]) || '')}"></div>
          <div><label class="filter-label">Option C</label><input id="ed-oc" class="input" value="${escapeHtml((q.options && q.options[2]) || '')}"></div>
          <div><label class="filter-label">Option D</label><input id="ed-od" class="input" value="${escapeHtml((q.options && q.options[3]) || '')}"></div>
        </div>
        <div><label class="filter-label">Complete Solution</label><textarea id="ed-sol" class="textarea">${escapeHtml(q.solution)}</textarea></div>
      `,
      footer: `
        <button class="btn" onclick="ChemApp.closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="ChemApp.saveAdminQuestion(${isNew})">Save Question</button>
      `,
    });
  },

  saveAdminQuestion(isNew) {
    const type = document.getElementById('ed-type').value;
    const data = {
      id: document.getElementById('ed-id').value.trim(),
      type,
      correctAnswer: document.getElementById('ed-ans').value.trim(),
      category: document.getElementById('ed-cat').value,
      chapter: document.getElementById('ed-ch').value.trim(),
      subtopic: document.getElementById('ed-sub').value.trim(),
      year: Number(document.getElementById('ed-yr').value) || 2026,
      difficulty: document.getElementById('ed-diff').value,
      verificationStatus: document.getElementById('ed-ver').value,
      statement: document.getElementById('ed-stmt').value.trim(),
      options: type === 'MCQ' ? [
        document.getElementById('ed-oa').value.trim(),
        document.getElementById('ed-ob').value.trim(),
        document.getElementById('ed-oc').value.trim(),
        document.getElementById('ed-od').value.trim(),
      ] : [],
      solution: document.getElementById('ed-sol').value.trim(),
      subject: 'Chemistry',
      primaryConcept: document.getElementById('ed-sub').value.trim(),
      session: 'April',
      shift: 'Admin Edited',
      source: 'Admin',
      syllabusStatus: 'In Syllabus',
      relevance: 4,
    };
    const res = ChemStore.adminSaveQuestion(data, isNew);
    if (!res.ok) return this.toast(res.error, 'err');
    this.closeModal();
    this.toast(`Saved ${data.id}`, 'ok');
    this.render();
  },

  loadImportFile(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      document.getElementById('import-raw').value = reader.result;
      if (file.name.toLowerCase().endsWith('.csv')) {
        document.getElementById('import-fmt').value = 'csv';
      }
    };
    reader.readAsText(file);
  },

  pendingImportValid: [],

  runImportValidation() {
    const raw = document.getElementById('import-raw').value;
    const fmt = document.getElementById('import-fmt').value;
    const out = document.getElementById('import-report');
    try {
      const res = ChemStore.validateAndParseImport(raw, fmt);
      this.pendingImportValid = res.valid;
      out.innerHTML = `
        <div class="card-flat">
          <div class="font-bold mb-2">Validation Report: ${res.valid.length} Valid / ${res.errors.length} Errors / ${res.warnings.length} Warnings (Total ${res.total})</div>
          ${res.errors.length ? `<div class="mb-2 text-xs" style="color:var(--err-ink)"><strong>Errors (will not import):</strong><br>${res.errors.map(escapeHtml).join('<br>')}</div>` : ''}
          ${res.warnings.length ? `<div class="mb-2 text-xs" style="color:var(--warn-ink)"><strong>Warnings:</strong><br>${res.warnings.map(escapeHtml).join('<br>')}</div>` : ''}
          ${res.valid.length ? `<button class="btn btn-green" onclick="ChemApp.commitImport()">Import ${res.valid.length} Valid Questions</button>` : ''}
        </div>
      `;
    } catch (err) {
      out.innerHTML = `<div class="card-flat" style="color:var(--err-ink)">Parse error: ${escapeHtml(err.message)}</div>`;
    }
  },

  commitImport() {
    if (!this.pendingImportValid.length) return;
    ChemStore.adminCommitImport(this.pendingImportValid);
    this.toast(`Imported ${this.pendingImportValid.length} questions`, 'ok');
    this.pendingImportValid = [];
    this.render();
  },

  openTestComposer(testId) {
    const test = ChemStore.getTests().find((t) => t.id === testId);
    if (!test) return;
    this.openModal({
      title: `Edit Composition — ${escapeHtml(test.title)}`,
      narrow: true,
      body: `
        <p class="text-xs text-muted mb-2">Comma-separated Question IDs (e.g. CHEM-001, CHEM-002...):</p>
        <textarea id="tc-ids" class="textarea mono" style="min-height:140px">${escapeHtml(test.questionIds.join(', '))}</textarea>
      `,
      footer: `
        <button class="btn" onclick="ChemApp.closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="ChemApp.saveTestComposer('${testId}')">Save Test</button>
      `,
    });
  },

  saveTestComposer(testId) {
    const ids = document.getElementById('tc-ids').value.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
    ChemStore.adminUpdateTestQuestions(testId, ids);
    this.closeModal();
    this.toast(`Updated ${testId} (${ids.length} Qs)`, 'ok');
    this.render();
  },
};

document.addEventListener('DOMContentLoaded', () => {
  ChemApp.init();
  document.addEventListener('keydown', (e) => ChemExam.handleKeyDown(e));
});

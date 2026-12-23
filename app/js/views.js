// ============================================================================
// JEE Main Chemistry Prep — All Section Views
// ============================================================================

window.ChemViews = {
  // ==================== 1. DASHBOARD ====================
  renderDashboard() {
    const a = ChemStore.computeAnalytics();
    const ud = ChemStore.getUserData();
    const qMap = new Map(ChemStore.getQuestions().map((q) => [q.id, q]));

    const pctPrep = a.totalAvailable > 0 ? Math.round((a.uniqueAttempted / a.totalAvailable) * 100) : 0;
    const recentTests = [...ud.testAttempts].reverse().slice(0, 4);
    const recentPractice = [...ud.practiceAttempts].reverse().slice(0, 5);
    const problematicChapters = a.chapters
      .filter((c) => c.status === 'Needs attention' || (c.accuracy !== null && c.accuracy < 60))
      .sort((x, y) => (x.accuracy ?? 100) - (y.accuracy ?? 100))
      .slice(0, 5);

    // Recent trend from last 2 tests
    let trendText = 'Take at least 2 mock tests to see score progression.';
    if (ud.testAttempts.length >= 2) {
      const prev = ud.testAttempts[ud.testAttempts.length - 2];
      const curr = ud.testAttempts[ud.testAttempts.length - 1];
      const diff = curr.score - prev.score;
      trendText = diff > 0
        ? `Improved by +${diff} marks from ${prev.testId} (${prev.score}) to ${curr.testId} (${curr.score}).`
        : diff < 0
        ? `Declined by ${diff} marks from ${prev.testId} (${prev.score}) to ${curr.testId} (${curr.score}).`
        : `Unchanged at ${curr.score}/100 across your last 2 tests.`;
    }

    return `
      <div class="hero-head">
        <div>
          <h1 class="hero-title"><span class="sticker-inline">${ChemStickers.molecule}</span>Chemistry Preparation Overview</h1>
          <div class="text-sm text-muted mt-1">Real-time tracking across ${a.totalAvailable} verified JEE Main PYQs &amp; 30 Mock Tests.</div>
        </div>
        <div class="flex gap-2 flex-wrap">
          <button class="btn btn-primary" onclick="ChemApp.launchQuick5Sprint()">▶ Quick 5-Q Sprint (~4 min)</button>
          ${a.needsRevisionIds.length > 0 ? `
            <button class="btn btn-butter" onclick="ChemApp.launchRevisionSession('needs_revision')">▶ Clear ${a.needsRevisionIds.length} Due Review${a.needsRevisionIds.length === 1 ? '' : 's'}</button>
          ` : ''}
          <button class="btn" onclick="ChemApp.navigate('bank')">Question Bank</button>
          <button class="btn btn-green" onclick="ChemApp.navigate('tests')">Start Mock Test</button>
        </div>
      </div>

      ${ud.activeTest ? `
        <div class="resume-banner">
          <div>
            <div class="font-display font-extrabold">Unfinished Mock Test in Progress</div>
            <div class="text-sm">${escapeHtml(ud.activeTest.testId)} &middot; Started ${new Date(ud.activeTest.startedAt).toLocaleString()}</div>
          </div>
          <button class="btn btn-dark" onclick="ChemApp.resumeActiveTest()">Resume Test →</button>
        </div>
      ` : ''}

      ${ud.activePractice ? `
        <div class="resume-banner" style="background:var(--pastel-peach)">
          <div>
            <div class="font-display font-extrabold">Unfinished Practice Session</div>
            <div class="text-sm">${escapeHtml(ud.activePractice.title)} &middot; ${Object.keys(ud.activePractice.responses || {}).length}/${ud.activePractice.questionIds.length} completed</div>
          </div>
          <button class="btn btn-dark" onclick="ChemExam.resumePracticeSession()">Resume Practice →</button>
        </div>
      ` : ''}

      <div class="grid grid-4 mb-4">
        <div class="folder-card tab-yellow" data-tab="Question Bank">
          <div class="folder-card-body">
            <div class="stat-top">
              <div>
                <div class="stat-label">Unique Attempted</div>
                <div class="stat-val">${a.uniqueAttempted}<span class="text-muted" style="font-size:17px">/${a.totalAvailable}</span></div>
              </div>
              <div class="icon-badge bg-yellow">${ChemStickers.beaker}</div>
            </div>
            <div class="progress-track mt-2"><div class="progress-fill yellow" style="width:${pctPrep}%"></div></div>
            <div class="stat-sub">${pctPrep}% bank coverage &middot; ${a.totalAnsweredEvents} total attempts</div>
          </div>
        </div>

        <div class="folder-card tab-green" data-tab="Accuracy">
          <div class="folder-card-body">
            <div class="stat-top">
              <div>
                <div class="stat-label">Overall Accuracy</div>
                <div class="stat-val">${a.overallAccuracy !== null ? a.overallAccuracy.toFixed(1) + '%' : '—'}</div>
              </div>
              <div class="icon-badge bg-green">${ChemStickers.benzene}</div>
            </div>
            <div class="stat-sub">${a.totalCorrectEvents} correct &middot; ${a.totalIncorrectEvents} wrong &middot; ${a.totalUnansweredInTests} skipped in tests</div>
          </div>
        </div>

        <div class="folder-card tab-violet" data-tab="Mock Tests">
          <div class="folder-card-body">
            <div class="stat-top">
              <div>
                <div class="stat-label">Tests Attempted</div>
                <div class="stat-val">${a.testsAttempted}<span class="text-muted" style="font-size:17px">/30</span></div>
              </div>
              <div class="icon-badge bg-violet">${ChemStickers.atom}</div>
            </div>
            <div class="stat-sub">Best: ${a.bestTestScore !== null ? a.bestTestScore + '/100' : '—'} &middot; Avg: ${a.avgTestScore !== null ? a.avgTestScore.toFixed(1) : '—'}</div>
          </div>
        </div>

        <div class="folder-card tab-butter" data-tab="Pace & Revision">
          <div class="folder-card-body">
            <div class="stat-top">
              <div>
                <div class="stat-label">Avg Time / Q</div>
                <div class="stat-val">${a.avgTimePerQuestion !== null ? ChemExam.formatDuration(a.avgTimePerQuestion) : '—'}</div>
              </div>
              <div class="icon-badge bg-butter">${ChemStickers.testtube}</div>
            </div>
            <div class="stat-sub">${a.needsRevisionIds.length} questions marked for revision</div>
          </div>
        </div>
      </div>

      <div class="grid grid-2 mb-4">
        <div class="folder-card tab-lime" data-tab="Recent Mock Tests">
          <div class="folder-card-body">
            <div class="flex justify-between items-center mb-3">
              <h3 class="font-display">Recently Attempted Tests</h3>
              <button class="btn btn-sm" onclick="ChemApp.navigate('tests')">All 30 Tests</button>
            </div>
            <div class="text-xs text-muted mb-2">${escapeHtml(trendText)}</div>
            ${recentTests.length === 0 ? `
              <div class="empty-state">
                <div class="empty-title">No tests attempted yet</div>
                <div class="empty-desc">Launch any of the 30 JEE Main Chemistry mock tests to generate your first report.</div>
              </div>
            ` : `
              <div class="flex-col gap-2">
                ${recentTests.map((t) => `
                  <div class="card-flat flex justify-between items-center gap-2">
                    <div>
                      <div class="font-bold text-sm">${escapeHtml(t.testTitle)}</div>
                      <div class="text-xs text-muted">${new Date(t.submittedAt).toLocaleDateString()} &middot; ${t.correctCount}✓ ${t.incorrectCount}✕ ${t.unattemptedCount}−</div>
                    </div>
                    <div class="flex items-center gap-2">
                      <span class="pill pill-yellow mono">${t.score}/100</span>
                      <button class="btn btn-sm" onclick="ChemApp.openTestReport('${t.id}')">Report</button>
                    </div>
                  </div>
                `).join('')}
              </div>
            `}
          </div>
        </div>

        <div class="folder-card tab-pink" data-tab="Needs Attention">
          <div class="folder-card-body">
            <div class="flex justify-between items-center mb-3">
              <h3 class="font-display">Problematic Chapters &amp; Revision</h3>
              <button class="btn btn-sm" onclick="ChemApp.navigate('mistakes')">Mistake Notebook</button>
            </div>
            ${problematicChapters.length === 0 && a.needsRevisionIds.length === 0 ? `
              <div class="empty-state">
                <div class="empty-title">No weak chapters flagged yet</div>
                <div class="empty-desc">Chapters with 3+ attempts and &lt;60% accuracy will surface here automatically.</div>
              </div>
            ` : `
              <div class="flex-col gap-2">
                ${problematicChapters.map((c) => `
                  <div class="card-flat flex justify-between items-center gap-2">
                    <div>
                      <div class="font-bold text-sm">${escapeHtml(c.chapter)}</div>
                      <div class="text-xs text-muted">${c.correct}/${c.correct + c.incorrect} correct &middot; ${c.pendingRevision} pending revision</div>
                    </div>
                    <span class="pill pill-pink mono">${c.accuracy !== null ? c.accuracy.toFixed(0) + '%' : '—'}</span>
                  </div>
                `).join('')}
                ${a.needsRevisionIds.length > 0 ? `
                  <button class="btn btn-butter mt-1" onclick="ChemApp.launchRevisionSession('needs_revision')">
                    Revise ${a.needsRevisionIds.length} Flagged Questions →
                  </button>
                ` : ''}
              </div>
            `}
          </div>
        </div>
      </div>

      <div class="folder-card tab-gray" data-tab="Recent Practice">
        <div class="folder-card-body">
          <div class="flex justify-between items-center mb-3">
            <h3 class="font-display">Recently Practised Questions</h3>
            <button class="btn btn-sm" onclick="ChemApp.navigate('analytics')">Full Analytics</button>
          </div>
          ${recentPractice.length === 0 ? `
            <div class="empty-state">
              <div class="empty-title">No practice attempts yet</div>
              <div class="empty-desc">Go to Question Bank to solve questions individually or launch a custom practice set.</div>
            </div>
          ` : `
            <div class="flex-col gap-2">
              ${recentPractice.map((pa) => {
                const q = qMap.get(pa.questionId);
                return `
                  <div class="card-flat flex justify-between items-center flex-wrap gap-2">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="mono font-bold">${pa.questionId}</span>
                      <span class="pill ${pa.isCorrect ? 'pill-green' : 'pill-pink'}">${pa.isCorrect ? '✓ Correct' : '✕ Incorrect'}</span>
                      <span class="text-sm font-bold">${q ? escapeHtml(q.chapter) : ''}</span>
                      <span class="text-xs text-muted">${ChemExam.formatDuration(pa.timeSpentSec)}</span>
                    </div>
                    <button class="btn btn-sm" onclick="ChemApp.openQuestionModal('${pa.questionId}')">Inspect</button>
                  </div>
                `;
              }).join('')}
            </div>
          `}
        </div>
      </div>
    `;
  },

  // ==================== 2. QUESTION BANK ====================
  getFilteredQuestions() {
    const f = ChemApp.state.bankFilters;
    const all = ChemStore.getQuestions();
    const a = ChemStore.computeAnalytics();
    const ud = ChemStore.getUserData();
    const qLower = (f.search || '').trim().toLowerCase();

    let list = all.filter((q) => {
      if (f.category !== 'all' && q.category !== f.category) return false;
      if (f.chapter !== 'all' && q.chapter !== f.chapter) return false;
      if (f.subtopic !== 'all' && q.subtopic !== f.subtopic) return false;
      if (f.type !== 'all' && q.type !== f.type) return false;
      if (f.difficulty !== 'all' && q.difficulty !== f.difficulty) return false;
      if (f.year !== 'all' && String(q.year) !== f.year) return false;
      if (f.session !== 'all' && q.session !== f.session) return false;
      if (f.concept !== 'all' && q.primaryConcept !== f.concept && !(q.secondaryConcepts || []).includes(f.concept)) return false;
      if (f.source !== 'all' && q.source !== f.source) return false;
      if (f.relevance !== 'all' && String(q.relevance) !== f.relevance) return false;

      const st = a.perQuestion.get(q.id);
      if (f.attemptStatus === 'not_attempted' && st && st.totalAttempts > 0) return false;
      if (f.attemptStatus === 'attempted' && (!st || st.totalAttempts === 0)) return false;
      if (f.attemptStatus === 'correct' && (!st || st.lastOutcome !== 'correct')) return false;
      if (f.attemptStatus === 'incorrect' && (!st || st.lastOutcome !== 'incorrect')) return false;
      if (f.attemptStatus === 'unanswered' && (!st || st.unansweredInTests === 0)) return false;

      const meta = ud.questionMeta[q.id];
      const rev = meta ? meta.revisionStatus : 'none';
      if (f.revisionStatus === 'needs_revision' && rev !== 'pending' && rev !== 'revised_once') return false;
      if (f.revisionStatus === 'revised' && rev !== 'revised_once' && rev !== 'revised_multiple') return false;
      if (f.revisionStatus === 'mastered' && rev !== 'mastered') return false;

      if (qLower) {
        const hay = `${q.id} ${q.statement} ${q.chapter} ${q.subtopic} ${q.primaryConcept} ${(q.secondaryConcepts || []).join(' ')}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });

    list.sort((x, y) => {
      if (f.sort === 'year_desc') return y.year - x.year || x.id.localeCompare(y.id);
      if (f.sort === 'year_asc') return x.year - y.year || x.id.localeCompare(y.id);
      if (f.sort === 'relevance') return (y.relevance || 0) - (x.relevance || 0);
      if (f.sort === 'difficulty') {
        const rank = { Easy: 1, Moderate: 2, Difficult: 3 };
        return (rank[x.difficulty] || 2) - (rank[y.difficulty] || 2);
      }
      return x.id.localeCompare(y.id);
    });

    return { list, analytics: a, ud };
  },

  renderQuestionBank() {
    const all = ChemStore.getQuestions();
    const f = ChemApp.state.bankFilters;
    const { list, analytics, ud } = this.getFilteredQuestions();

    const uniq = (fn) => Array.from(new Set(all.map(fn).filter(Boolean))).sort();
    const chapters = uniq((q) => q.chapter);
    const subtopics = uniq((q) => (f.chapter === 'all' || q.chapter === f.chapter ? q.subtopic : null));
    const years = Array.from(new Set(all.map((q) => q.year))).sort((a, b) => b - a);
    const sessions = uniq((q) => q.session);
    const sources = uniq((q) => q.source);
    const concepts = uniq((q) => (f.chapter === 'all' || q.chapter === f.chapter ? q.primaryConcept : null));

    const pageSize = 20;
    const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
    const page = Math.min(Math.max(1, ChemApp.state.bankPage || 1), totalPages);
    const slice = list.slice((page - 1) * pageSize, page * pageSize);

    const setFilter = (k, v) => `ChemApp.setBankFilter('${k}', ${v})`;
    const activeFilterPairs = [
      ['category', 'Category'], ['chapter', 'Chapter'], ['subtopic', 'Subtopic'],
      ['type', 'Type'], ['difficulty', 'Difficulty'], ['year', 'Year'],
      ['session', 'Session'], ['concept', 'Concept'], ['attemptStatus', 'Status'],
      ['revisionStatus', 'Revision'], ['source', 'Source'], ['relevance', 'Relevance'],
    ].filter(([k]) => f[k] && f[k] !== 'all');

    return `
      <div class="hero-head">
        <div>
          <h1 class="hero-title">Question Bank</h1>
          <div class="text-sm text-muted">Showing <strong id="bank-match-count">${list.length}</strong> of ${all.length} verified JEE Main Chemistry questions</div>
        </div>
        <div class="flex gap-2 flex-wrap">
          <select id="practice-count-sel" class="select" style="width:auto">
            <option value="5">5 Qs</option>
            <option value="10" selected>10 Qs</option>
            <option value="15">15 Qs</option>
            <option value="25">25 Qs</option>
            <option value="all">All (${list.length})</option>
          </select>
          <button class="btn btn-primary" onclick="ChemApp.launchFilteredPractice()">▶ Practise Filtered (${list.length})</button>
          <button class="btn btn-lime" onclick="ChemApp.launchQuickPreset('unattempted')">Never Attempted</button>
          <button class="btn btn-pink" onclick="ChemApp.launchQuickPreset('incorrect')">Incorrect Only</button>
          <button class="btn" onclick="ChemApp.launchQuickPreset('bookmarked')">Bookmarked</button>
        </div>
      </div>

      <div class="card mb-4">
        <div class="search-bar ${ChemApp.state.showFilters || activeFilterPairs.length ? 'mb-3' : ''}">
          <div class="search-input-wrap">
            <span class="search-prefix">#</span>
            <input
              type="text"
              class="input"
              placeholder="Search by Question ID (e.g. CHEM-042), keyword, chapter, or concept..."
              value="${escapeHtml(f.search)}"
              oninput="ChemApp.onBankSearch(this.value)"
            >
          </div>
          <div class="branch-pills">
            ${[
              ['all', 'All'],
              ['Physical Chemistry', 'Physical'],
              ['Organic Chemistry', 'Organic'],
              ['Inorganic Chemistry', 'Inorganic'],
            ].map(([val, lbl]) => `
              <button class="branch-pill ${f.category === val ? 'active' : ''}" onclick="ChemApp.setBankFilter('category', '${val}')">${lbl}</button>
            `).join('')}
          </div>
          <button class="btn ${ChemApp.state.showFilters ? 'btn-primary' : ''}" onclick="ChemApp.state.showFilters=!ChemApp.state.showFilters;ChemApp.render()">
            ${ChemApp.state.showFilters ? 'Hide Filters ▲' : `Filters${activeFilterPairs.length ? ` (${activeFilterPairs.length})` : ''} ▼`}
          </button>
          <button class="btn" onclick="ChemApp.clearBankFilters()">Reset</button>
        </div>

        ${activeFilterPairs.length ? `
          <div class="filter-chips ${ChemApp.state.showFilters ? 'mb-3' : ''}">
            ${activeFilterPairs.map(([k, lbl]) => `
              <button class="filter-chip" onclick="ChemApp.setBankFilter('${k}', 'all')">
                <span>${lbl}: ${escapeHtml(String(f[k]))}</span>
                <span>✕</span>
              </button>
            `).join('')}
          </div>
        ` : ''}

        ${ChemApp.state.showFilters ? `
        <div class="filter-grid">
          <div>
            <label class="filter-label">Category</label>
            <select class="select" onchange="${setFilter('category', 'this.value')}">
              <option value="all">All Categories</option>
              <option value="Physical Chemistry" ${f.category === 'Physical Chemistry' ? 'selected' : ''}>Physical Chemistry</option>
              <option value="Organic Chemistry" ${f.category === 'Organic Chemistry' ? 'selected' : ''}>Organic Chemistry</option>
              <option value="Inorganic Chemistry" ${f.category === 'Inorganic Chemistry' ? 'selected' : ''}>Inorganic Chemistry</option>
            </select>
          </div>
          <div>
            <label class="filter-label">Chapter</label>
            <select class="select" onchange="${setFilter('chapter', 'this.value')}">
              <option value="all">All Chapters (${chapters.length})</option>
              ${chapters.map((c) => `<option value="${escapeHtml(c)}" ${f.chapter === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="filter-label">Subtopic</label>
            <select class="select" onchange="${setFilter('subtopic', 'this.value')}">
              <option value="all">All Subtopics</option>
              ${subtopics.map((s) => `<option value="${escapeHtml(s)}" ${f.subtopic === s ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="filter-label">Question Type</label>
            <select class="select" onchange="${setFilter('type', 'this.value')}">
              <option value="all">All Types</option>
              <option value="MCQ" ${f.type === 'MCQ' ? 'selected' : ''}>Single-Correct MCQ</option>
              <option value="Numerical" ${f.type === 'Numerical' ? 'selected' : ''}>Numerical Value</option>
            </select>
          </div>
          <div>
            <label class="filter-label">Difficulty</label>
            <select class="select" onchange="${setFilter('difficulty', 'this.value')}">
              <option value="all">All Difficulties</option>
              <option value="Easy" ${f.difficulty === 'Easy' ? 'selected' : ''}>Easy</option>
              <option value="Moderate" ${f.difficulty === 'Moderate' ? 'selected' : ''}>Moderate</option>
              <option value="Difficult" ${f.difficulty === 'Difficult' ? 'selected' : ''}>Difficult</option>
            </select>
          </div>
          <div>
            <label class="filter-label">Year</label>
            <select class="select" onchange="${setFilter('year', 'this.value')}">
              <option value="all">All Years</option>
              ${years.map((y) => `<option value="${y}" ${String(f.year) === String(y) ? 'selected' : ''}>${y}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="filter-label">Session</label>
            <select class="select" onchange="${setFilter('session', 'this.value')}">
              <option value="all">All Sessions</option>
              ${sessions.map((s) => `<option value="${escapeHtml(s)}" ${f.session === s ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="filter-label">Concept</label>
            <select class="select" onchange="${setFilter('concept', 'this.value')}">
              <option value="all">All Concepts</option>
              ${concepts.map((c) => `<option value="${escapeHtml(c)}" ${f.concept === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="filter-label">Attempt Status</label>
            <select class="select" onchange="${setFilter('attemptStatus', 'this.value')}">
              <option value="all">Any Status</option>
              <option value="not_attempted" ${f.attemptStatus === 'not_attempted' ? 'selected' : ''}>Not Attempted</option>
              <option value="attempted" ${f.attemptStatus === 'attempted' ? 'selected' : ''}>Attempted</option>
              <option value="correct" ${f.attemptStatus === 'correct' ? 'selected' : ''}>Correct</option>
              <option value="incorrect" ${f.attemptStatus === 'incorrect' ? 'selected' : ''}>Incorrect</option>
              <option value="unanswered" ${f.attemptStatus === 'unanswered' ? 'selected' : ''}>Unanswered in Tests</option>
            </select>
          </div>
          <div>
            <label class="filter-label">Revision Status</label>
            <select class="select" onchange="${setFilter('revisionStatus', 'this.value')}">
              <option value="all">Any Revision</option>
              <option value="needs_revision" ${f.revisionStatus === 'needs_revision' ? 'selected' : ''}>Needs Revision</option>
              <option value="revised" ${f.revisionStatus === 'revised' ? 'selected' : ''}>Revised</option>
              <option value="mastered" ${f.revisionStatus === 'mastered' ? 'selected' : ''}>Mastered</option>
            </select>
          </div>
          <div>
            <label class="filter-label">Source</label>
            <select class="select" onchange="${setFilter('source', 'this.value')}">
              <option value="all">All Sources</option>
              ${sources.map((s) => `<option value="${escapeHtml(s)}" ${f.source === s ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="filter-label">Relevance &amp; Sort</label>
            <div class="flex gap-1">
              <select class="select" onchange="${setFilter('relevance', 'this.value')}">
                <option value="all">Rel: All</option>
                ${[5, 4, 3, 2, 1].map((r) => `<option value="${r}" ${String(f.relevance) === String(r) ? 'selected' : ''}>★ ${r}</option>`).join('')}
              </select>
              <select class="select" onchange="${setFilter('sort', 'this.value')}">
                <option value="id" ${f.sort === 'id' ? 'selected' : ''}>Sort: ID</option>
                <option value="year_desc" ${f.sort === 'year_desc' ? 'selected' : ''}>Newest</option>
                <option value="year_asc" ${f.sort === 'year_asc' ? 'selected' : ''}>Oldest</option>
                <option value="relevance" ${f.sort === 'relevance' ? 'selected' : ''}>Relevance</option>
                <option value="difficulty" ${f.sort === 'difficulty' ? 'selected' : ''}>Difficulty</option>
              </select>
            </div>
          </div>
        </div>
        ` : ''}
      </div>

      <div id="bank-results">
        ${this.renderBankResultsHtml(list, slice, page, totalPages, analytics, ud)}
      </div>
    `;
  },

  renderBankResultsHtml(list, slice, page, totalPages, analytics, ud) {
    if (slice.length === 0) {
      return `
        <div class="empty-state">
          <div class="empty-title">No questions match your current filters</div>
          <div class="empty-desc">Try clearing one or more filters to broaden your search.</div>
        </div>
      `;
    }
    return `
      <div class="flex-col gap-3">
        ${slice.map((q) => this.renderQuestionCard(q, analytics.perQuestion.get(q.id), ud)).join('')}
      </div>
      <div class="pagination">
        <span class="text-sm text-muted mono">Page ${page} of ${totalPages} (${list.length} matches)</span>
        <div class="flex gap-2">
          <button class="btn btn-sm" onclick="ChemApp.setBankPage(${page - 1})" ${page <= 1 ? 'disabled' : ''}>← Prev</button>
          <button class="btn btn-sm" onclick="ChemApp.setBankPage(${page + 1})" ${page >= totalPages ? 'disabled' : ''}>Next →</button>
        </div>
      </div>
    `;
  },

  renderQuestionCard(q, st, ud) {
    const accent = q.category === 'Physical Chemistry' ? 'mint' : q.category === 'Organic Chemistry' ? 'sky' : 'lavender';
    const bookmarked = ChemStore.isBookmarked(q.id, ud);
    const meta = ud.questionMeta[q.id] || { mistakes: [], revisionStatus: 'none' };
    const revealed = ChemApp.state.revealedIds.has(q.id);

    return `
      <div class="list-card accent-${accent}">
          <div class="flex justify-between items-center flex-wrap gap-2 mb-3">
            <div class="flex gap-1 flex-wrap items-center">
              <span class="mono font-extrabold text-sm">${q.id}</span>
              <span class="pill pill-yellow">${escapeHtml(q.type)}</span>
              <span class="pill">${escapeHtml(q.chapter)}</span>
              <span class="pill ${q.difficulty === 'Easy' ? 'pill-green' : q.difficulty === 'Moderate' ? 'pill-butter' : 'pill-pink'}">${escapeHtml(q.difficulty)}</span>
              <span class="text-xs text-muted">${q.year} ${escapeHtml(q.session)}</span>
              ${st && st.lastOutcome === 'correct' ? '<span class="pill pill-green">✓ Solved</span>' : ''}
              ${st && st.lastOutcome === 'incorrect' ? '<span class="pill pill-pink">✕ Wrong</span>' : ''}
            </div>
            <div class="flex gap-1 flex-wrap">
              <button class="btn btn-sm btn-primary" onclick="ChemExam.startPracticeSession({title:'Practice ${q.id}', questionIds:['${q.id}']})">▶ Practise</button>
              <button class="btn btn-sm ${bookmarked ? 'btn-butter' : ''}" onclick="ChemApp.openBookmarkModal('${q.id}')">${bookmarked ? '★ Saved' : '☆ Save'}</button>
              <button class="btn btn-sm" onclick="ChemApp.openMistakeModal('${q.id}')">Revision${meta.revisionStatus !== 'none' ? ' •' : ''}</button>
              <button class="btn btn-sm" onclick="ChemApp.openQuestionModal('${q.id}')">Details</button>
            </div>
          </div>

          <div class="q-statement">${renderRichText(q.statement)}</div>

          ${(() => {
            const inlineAttempt = ChemApp.state.inlineAttempts[q.id];
            const showSol = revealed || Boolean(inlineAttempt);
            return `
              ${q.type === 'MCQ' && q.options && q.options.length ? `
                <div class="option-list">
                  ${q.options.map((opt, idx) => {
                    const l = ['A', 'B', 'C', 'D'][idx];
                    const isCorrectOpt = l === String(q.correctAnswer).toUpperCase();
                    let cls = '';
                    if (showSol && isCorrectOpt) cls = 'correct';
                    else if (inlineAttempt && inlineAttempt.answer === l && !inlineAttempt.isCorrect) cls = 'incorrect';
                    return `
                      <button class="option-row ${cls}" ${showSol ? 'disabled' : ''} onclick="ChemApp.answerInlineQuestion('${q.id}', '${l}')">
                        <span class="option-letter">${l}</span>
                        <div style="flex:1">${renderRichText(opt, { inline: true })}</div>
                      </button>
                    `;
                  }).join('')}
                </div>
              ` : `
                <div class="flex items-center gap-2 mt-3 flex-wrap" style="max-width:380px">
                  <input
                    id="inline-num-${q.id}"
                    type="text"
                    inputmode="decimal"
                    class="input mono"
                    style="flex:1;min-width:160px;font-weight:700"
                    placeholder="Enter numerical answer"
                    value="${escapeHtml(inlineAttempt ? inlineAttempt.answer : '')}"
                    ${showSol ? 'disabled' : ''}
                    onkeydown="if(event.key==='Enter'){event.preventDefault();ChemApp.submitInlineNumerical('${q.id}');}"
                  >
                  ${!showSol ? `<button class="btn btn-primary btn-sm" onclick="ChemApp.submitInlineNumerical('${q.id}')">Check</button>` : ''}
                </div>
              `}

              <div class="flex justify-between items-center flex-wrap gap-2 mt-3">
                <div class="text-xs text-muted">
                  <strong>Shift:</strong> ${escapeHtml(q.shift)} &middot; <strong>Concept:</strong> ${escapeHtml(q.primaryConcept)} &middot; <strong>Syllabus:</strong> ${escapeHtml(q.syllabusStatus)}
                </div>
                <button class="btn btn-sm" onclick="ChemApp.toggleReveal('${q.id}')">
                  ${showSol ? 'Hide Answer & Solution' : 'Reveal Answer & Solution'}
                </button>
              </div>

              ${showSol ? `
                <div class="solution-box">
                  <div class="flex items-center gap-2 flex-wrap mb-1">
                    ${inlineAttempt ? (
                      inlineAttempt.isCorrect
                        ? '<span class="pill pill-green">✓ CORRECT</span>'
                        : '<span class="pill pill-pink">✕ INCORRECT</span>'
                    ) : ''}
                    <span class="mono font-extrabold">Correct Answer: ${escapeHtml(q.correctAnswer)}</span>
                  </div>
                  <div class="q-solution">${renderRichText(q.solution)}</div>
                </div>
              ` : ''}
            `;
          })()}
      </div>
    `;
  },

  // ==================== 3. TEST SERIES ====================
  renderTestSeries() {
    const tests = ChemStore.getTests();
    const ud = ChemStore.getUserData();
    const attemptsByTest = new Map();
    for (const ta of ud.testAttempts) {
      if (!attemptsByTest.has(ta.testId)) attemptsByTest.set(ta.testId, []);
      attemptsByTest.get(ta.testId).push(ta);
    }

    const tabCycle = ['sky', 'lavender', 'peach', 'mint'];

    return `
      <div class="hero-head">
        <div>
          <h1 class="hero-title">30 Chemistry Mock Tests</h1>
          <div class="text-sm text-muted">Each test: 25 Qs (20 MCQs + 5 Numericals) &middot; 100 Marks &middot; 60 Minutes &middot; +4 / -1 Scoring</div>
        </div>
      </div>

      ${ud.activeTest ? `
        <div class="resume-banner">
          <div>
            <div class="font-display font-extrabold">Active Test in Progress: ${escapeHtml(ud.activeTest.testId)}</div>
            <div class="text-sm">Your countdown timer and responses are safely preserved.</div>
          </div>
          <button class="btn btn-dark" onclick="ChemApp.resumeActiveTest()">Resume Active Test →</button>
        </div>
      ` : ''}

      <div class="grid grid-tests">
        ${tests.map((t, i) => {
          const hist = attemptsByTest.get(t.id) || [];
          const latest = hist.length ? hist[hist.length - 1] : null;
          const isActive = ud.activeTest && ud.activeTest.testId === t.id;
          const color = isActive ? 'yellow' : latest ? 'green' : tabCycle[i % tabCycle.length];

          return `
            <div class="folder-card tab-${color}" data-tab="Test ${String(t.number).padStart(2, '0')} &middot; ${t.maxMarks} Marks">
              <div class="folder-card-body">
                <div class="flex items-start gap-3">
                  <div class="icon-badge bg-${color} mono">${String(t.number).padStart(2, '0')}</div>
                  <div style="flex:1;min-width:0">
                    <div class="font-display font-extrabold" style="font-size:15px">${escapeHtml(t.title)}</div>
                    <div class="text-xs text-muted mt-1">${t.mcqCount} MCQs + ${t.numericalCount} Numericals &middot; ${t.durationMinutes} min</div>
                  </div>
                </div>

                ${latest ? `
                  <div class="card-flat mt-3" style="padding:8px 10px;background:#F3FBF5">
                    <div class="flex justify-between items-center text-xs font-bold">
                      <span>Last Score: <strong class="mono">${latest.score}/${latest.maxMarks}</strong></span>
                      <span>Acc: <strong class="mono">${latest.accuracy !== null ? latest.accuracy.toFixed(0) + '%' : '—'}</strong></span>
                    </div>
                  </div>
                ` : ''}

                <div class="flex gap-2 mt-3 flex-wrap">
                  ${isActive
                    ? `<button class="btn btn-primary btn-sm" style="flex:1" onclick="ChemApp.resumeActiveTest()">Resume Test</button>`
                    : `<button class="btn btn-sm ${latest ? '' : 'btn-primary'}" style="flex:1" onclick="ChemApp.launchTest('${t.id}')">${latest ? 'Retake Test' : 'Start Test'}</button>`
                  }
                  ${latest ? `<button class="btn btn-sm btn-green" onclick="ChemApp.openTestReport('${latest.id}')">View Report</button>` : ''}
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  },

  // ==================== 4. MISTAKE NOTEBOOK ====================
  renderMistakeNotebook() {
    const ud = ChemStore.getUserData();
    const a = ChemStore.computeAnalytics();
    const all = ChemStore.getQuestions();
    const mf = ChemApp.state.mistakeFilters;

    // Auto-collect: incorrect in practice/tests OR marked for revision OR has mistake tags OR manualNotebook
    const notebookQs = all.filter((q) => {
      const st = a.perQuestion.get(q.id);
      const meta = ud.questionMeta[q.id];
      const inBook =
        (st && st.incorrectCount > 0) ||
        (meta && (meta.manualNotebook || (meta.mistakes && meta.mistakes.length > 0) || meta.revisionStatus !== 'none'));
      if (!inBook) return false;

      if (mf.chapter !== 'all' && q.chapter !== mf.chapter) return false;
      if (mf.year !== 'all' && String(q.year) !== mf.year) return false;
      if (mf.difficulty !== 'all' && q.difficulty !== mf.difficulty) return false;
      if (mf.mistakeTag !== 'all' && (!meta || !(meta.mistakes || []).includes(mf.mistakeTag))) return false;
      if (mf.revisionStatus !== 'all' && (!meta || meta.revisionStatus !== mf.revisionStatus)) return false;
      return true;
    });

    const chapters = Array.from(new Set(all.map((q) => q.chapter))).sort();
    const years = Array.from(new Set(all.map((q) => q.year))).sort((x, y) => y - x);
    const allTags = ChemStore.MISTAKE_TAXONOMY.flatMap((g) => g.tags);

    return `
      <div class="hero-head">
        <div>
          <h1 class="hero-title">Mistake Notebook</h1>
          <div class="text-sm text-muted">Auto-collected incorrect answers, recurring mistake tags &amp; revision tracker (${notebookQs.length} questions)</div>
        </div>
        <div class="flex gap-2 flex-wrap">
          <button class="btn btn-primary" onclick="ChemExam.startPracticeSession({title:'Mistake Notebook Revision', questionIds:${JSON.stringify(notebookQs.map((q) => q.id)).replace(/"/g, '&quot;')}, mode:'revision'})" ${notebookQs.length === 0 ? 'disabled' : ''}>
            ▶ Revise Shown (${notebookQs.length})
          </button>
        </div>
      </div>

      <div class="card mb-4">
        <div class="filter-grid">
          <div>
            <label class="filter-label">Chapter</label>
            <select class="select" onchange="ChemApp.setMistakeFilter('chapter', this.value)">
              <option value="all">All Chapters</option>
              ${chapters.map((c) => `<option value="${escapeHtml(c)}" ${mf.chapter === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="filter-label">Mistake Type</label>
            <select class="select" onchange="ChemApp.setMistakeFilter('mistakeTag', this.value)">
              <option value="all">All Mistake Tags</option>
              ${allTags.map((t) => `<option value="${escapeHtml(t)}" ${mf.mistakeTag === t ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="filter-label">Revision Status</label>
            <select class="select" onchange="ChemApp.setMistakeFilter('revisionStatus', this.value)">
              <option value="all">All Statuses</option>
              <option value="pending" ${mf.revisionStatus === 'pending' ? 'selected' : ''}>Pending revision</option>
              <option value="revised_once" ${mf.revisionStatus === 'revised_once' ? 'selected' : ''}>Revised once</option>
              <option value="revised_multiple" ${mf.revisionStatus === 'revised_multiple' ? 'selected' : ''}>Revised multiple times</option>
              <option value="mastered" ${mf.revisionStatus === 'mastered' ? 'selected' : ''}>Mastered</option>
            </select>
          </div>
          <div>
            <label class="filter-label">Year</label>
            <select class="select" onchange="ChemApp.setMistakeFilter('year', this.value)">
              <option value="all">All Years</option>
              ${years.map((y) => `<option value="${y}" ${String(mf.year) === String(y) ? 'selected' : ''}>${y}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="filter-label">Difficulty</label>
            <select class="select" onchange="ChemApp.setMistakeFilter('difficulty', this.value)">
              <option value="all">All</option>
              <option value="Easy" ${mf.difficulty === 'Easy' ? 'selected' : ''}>Easy</option>
              <option value="Moderate" ${mf.difficulty === 'Moderate' ? 'selected' : ''}>Moderate</option>
              <option value="Difficult" ${mf.difficulty === 'Difficult' ? 'selected' : ''}>Difficult</option>
            </select>
          </div>
        </div>
      </div>

      ${notebookQs.length === 0 ? `
        <div class="empty-state">
          <div class="empty-title">Your Mistake Notebook is empty</div>
          <div class="empty-desc">Questions you answer incorrectly in practice or mock tests, or manually flag for revision, will automatically appear here.</div>
        </div>
      ` : `
        <div class="flex-col gap-3">
          ${notebookQs.map((q) => {
            const st = a.perQuestion.get(q.id);
            const meta = ud.questionMeta[q.id] || { mistakes: [], note: '', revisionStatus: 'pending', revisionHistory: [] };
            const revLabel = ChemStore.REVISION_LABELS[meta.revisionStatus] || 'Pending revision';
            return `
              <div class="list-card accent-blush">
                  <div class="flex justify-between items-center flex-wrap gap-2 mb-2">
                    <div class="flex gap-1 flex-wrap items-center">
                      <span class="mono font-extrabold text-sm">${q.id}</span>
                      <span class="pill">${escapeHtml(q.chapter)}</span>
                      <span class="pill pill-gray">${escapeHtml(q.subtopic)}</span>
                      <span class="pill pill-butter">${revLabel} (${(meta.revisionHistory || []).length} revisions)</span>
                      ${st ? `<span class="pill pill-gray">${st.correctCount}✓ / ${st.incorrectCount}✕</span>` : ''}
                    </div>
                    <div class="flex gap-1 flex-wrap">
                      <button class="btn btn-sm btn-primary" onclick="ChemExam.startPracticeSession({title:'Revise ${q.id}', questionIds:['${q.id}'], mode:'revision'})">Revise Now</button>
                      <button class="btn btn-sm" onclick="ChemApp.openMistakeModal('${q.id}')">Edit Tags / Status</button>
                      <button class="btn btn-sm" onclick="ChemApp.openQuestionModal('${q.id}')">Solution</button>
                    </div>
                  </div>
                  <div class="q-statement text-sm">${renderRichText(q.statement)}</div>
                  ${meta.mistakes && meta.mistakes.length ? `
                    <div class="flex gap-1 flex-wrap mt-2">
                      ${meta.mistakes.map((t) => `<span class="pill pill-pink">${escapeHtml(t)}</span>`).join('')}
                    </div>
                  ` : ''}
                  ${meta.note ? `<div class="card-flat mt-2 text-sm" style="background:#FFFDF7"><strong>Personal Note:</strong> ${escapeHtml(meta.note)}</div>` : ''}
              </div>
            `;
          }).join('')}
        </div>
      `}
    `;
  },

  // ==================== 5. PERFORMANCE ANALYSIS ====================
  renderAnalytics() {
    const a = ChemStore.computeAnalytics();
    const ud = ChemStore.getUserData();
    const tab = ChemApp.state.analyticsTab || 'overview';

    return `
      <div class="hero-head">
        <div>
          <h1 class="hero-title">Performance Analysis</h1>
          <div class="text-sm text-muted">100% derived from your recorded practice and test attempts — zero simulated data.</div>
        </div>
      </div>

      <div class="tab-bar">
        <button class="tab-btn ${tab === 'overview' ? 'active' : ''}" onclick="ChemApp.setAnalyticsTab('overview')">Overall &amp; Progression</button>
        <button class="tab-btn ${tab === 'chapters' ? 'active' : ''}" onclick="ChemApp.setAnalyticsTab('chapters')">Chapter &amp; Subtopic Analysis</button>
        <button class="tab-btn ${tab === 'mistakes' ? 'active' : ''}" onclick="ChemApp.setAnalyticsTab('mistakes')">Mistake Patterns</button>
        <button class="tab-btn ${tab === 'compare' ? 'active' : ''}" onclick="ChemApp.setAnalyticsTab('compare')">Compare Two Tests</button>
        <button class="tab-btn ${tab === 'time' ? 'active' : ''}" onclick="ChemApp.setAnalyticsTab('time')">Time Analysis</button>
      </div>

      ${tab === 'overview' ? this.renderAnalyticsOverview(a, ud) : ''}
      ${tab === 'chapters' ? this.renderAnalyticsChapters(a) : ''}
      ${tab === 'mistakes' ? this.renderAnalyticsMistakes(a) : ''}
      ${tab === 'compare' ? this.renderAnalyticsCompare(ud) : ''}
      ${tab === 'time' ? this.renderAnalyticsTime(a) : ''}
    `;
  },

  renderAnalyticsOverview(a, ud) {
    return `
      <div class="grid grid-4 mb-4">
        <div class="card">
          <div class="stat-label">Unique Qs Attempted</div>
          <div class="stat-val">${a.uniqueAttempted}/${a.totalAvailable}</div>
          <div class="stat-sub">Practice: ${a.totalPracticeAttempts} &middot; Test Qs: ${a.totalTestQuestionAttempts}</div>
        </div>
        <div class="card">
          <div class="stat-label">Overall Accuracy</div>
          <div class="stat-val">${a.overallAccuracy !== null ? a.overallAccuracy.toFixed(1) + '%' : '—'}</div>
          <div class="stat-sub">${a.totalCorrectEvents} correct / ${a.totalAnsweredEvents} answered</div>
        </div>
        <div class="card">
          <div class="stat-label">Test Score Avg / Best</div>
          <div class="stat-val">${a.avgTestScore !== null ? a.avgTestScore.toFixed(1) : '—'} <span class="text-muted" style="font-size:16px">/ ${a.bestTestScore ?? '—'}</span></div>
          <div class="stat-sub">${a.testsAttempted} mock tests completed</div>
        </div>
        <div class="card">
          <div class="stat-label">Total Study Time</div>
          <div class="stat-val">${ChemExam.formatDuration(a.totalTimeSpentSec)}</div>
          <div class="stat-sub">Avg ${a.avgTimePerQuestion !== null ? ChemExam.formatDuration(a.avgTimePerQuestion) : '—'} / Q</div>
        </div>
      </div>

      <div class="folder-card tab-yellow" data-tab="Score Progression">
        <div class="folder-card-body">
          <h3 class="font-display mb-3">Mock Test Score Progression</h3>
          ${ChemCharts.renderScoreProgression(ud.testAttempts)}
        </div>
      </div>
    `;
  },

  renderAnalyticsChapters(a) {
    const expanded = ChemApp.state.expandedChapter;
    const sorted = [...a.chapters].sort((x, y) => (y.totalAttempts - x.totalAttempts) || x.chapter.localeCompare(y.chapter));

    return `
      <div class="folder-card tab-green" data-tab="Chapter Breakdown">
        <div class="folder-card-body">
          <div class="text-sm text-muted mb-3">Click any chapter row to inspect its <strong>Subtopic-wise breakdown</strong>. Status requires at least 3 answered attempts.</div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Chapter</th>
                  <th>Category</th>
                  <th>Available</th>
                  <th>Unique Att.</th>
                  <th>Correct / Wrong</th>
                  <th>Accuracy</th>
                  <th>Avg Time</th>
                  <th>Pending Rev.</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                ${sorted.map((c) => {
                  const statusClass = c.status === 'Strong' ? 'pill-green' : c.status === 'Improving' ? 'pill-butter' : c.status === 'Needs attention' ? 'pill-pink' : 'pill-gray';
                  const isOpen = expanded === c.chapter;
                  return `
                    <tr style="cursor:pointer" onclick="ChemApp.toggleExpandedChapter('${escapeHtml(c.chapter).replace(/'/g, "\\'")}')">
                      <td class="font-bold">${isOpen ? '▼' : '▶'} ${escapeHtml(c.chapter)}</td>
                      <td class="text-xs">${escapeHtml(c.category)}</td>
                      <td class="mono">${c.totalAvailable}</td>
                      <td class="mono">${c.uniqueAttempted}</td>
                      <td class="mono">${c.correct} / ${c.incorrect}</td>
                      <td class="mono font-bold">${c.accuracy !== null ? c.accuracy.toFixed(1) + '%' : '—'}</td>
                      <td class="mono">${c.avgTime !== null ? ChemExam.formatDuration(c.avgTime) : '—'}</td>
                      <td class="mono">${c.pendingRevision}</td>
                      <td><span class="pill ${statusClass}">${c.status}</span></td>
                    </tr>
                    ${isOpen ? `
                      <tr>
                        <td colspan="9" style="background:#FAF8F5;padding:14px">
                          <div class="font-display font-bold mb-2">Subtopic Breakdown — ${escapeHtml(c.chapter)}</div>
                          <div class="table-wrap">
                            <table class="data-table">
                              <thead>
                                <tr>
                                  <th>Subtopic</th>
                                  <th>Available</th>
                                  <th>Attempts</th>
                                  <th>Correct / Wrong</th>
                                  <th>Accuracy</th>
                                  <th>Avg Time</th>
                                  <th>Recorded Mistakes</th>
                                  <th>Action</th>
                                </tr>
                              </thead>
                              <tbody>
                                ${c.subtopics.map((s) => `
                                  <tr>
                                    <td class="font-bold">${escapeHtml(s.subtopic)}</td>
                                    <td class="mono">${s.totalAvailable}</td>
                                    <td class="mono">${s.attempted}</td>
                                    <td class="mono">${s.correct} / ${s.incorrect}</td>
                                    <td class="mono">${s.accuracy !== null ? s.accuracy.toFixed(1) + '%' : '—'}</td>
                                    <td class="mono">${s.avgTime !== null ? ChemExam.formatDuration(s.avgTime) : '—'}</td>
                                    <td class="text-xs">${Object.entries(s.mistakes).map(([k, v]) => `${k} (${v})`).join(', ') || 'None'}</td>
                                    <td><button class="btn btn-sm btn-primary" onclick="event.stopPropagation();ChemApp.drillSubtopic('${escapeHtml(c.chapter).replace(/'/g, "\\'")}', '${escapeHtml(s.subtopic).replace(/'/g, "\\'")}')">▶ Drill</button></td>
                                  </tr>
                                `).join('')}
                              </tbody>
                            </table>
                          </div>
                        </td>
                      </tr>
                    ` : ''}
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  },

  renderAnalyticsMistakes(a) {
    const groupItems = Object.entries(a.mistakeGroupCounts)
      .filter(([, count]) => count > 0)
      .map(([group, count]) => ({
        label: group,
        valueLabel: `${count} questions`,
        pct: Math.min(100, count * 10),
        color: group === 'Calculation' ? 'pink' : group === 'Conceptual' ? 'violet' : group === 'Silly' ? 'yellow' : 'lime',
      }));

    return `
      <div class="grid grid-2">
        <div class="folder-card tab-pink" data-tab="Mistake Categories">
          <div class="folder-card-body">
            <h3 class="font-display mb-3">Mistake Distribution by Category</h3>
            ${ChemCharts.renderHorizontalBars(
              groupItems,
              'No mistake tags recorded yet',
              'Classify mistakes after mock tests or practice sessions to uncover recurring patterns.'
            )}
          </div>
        </div>

        <div class="folder-card tab-butter" data-tab="Observed Patterns">
          <div class="folder-card-body">
            <h3 class="font-display mb-3">Data-Derived Mistake Insights</h3>
            ${a.mistakeInsights.length === 0 ? `
              <div class="empty-state">
                <div class="empty-title">Insufficient mistake tag data</div>
                <div class="empty-desc">Tag incorrect questions with specific mistake reasons to see cross-chapter patterns here.</div>
              </div>
            ` : `
              <div class="flex-col gap-2">
                ${a.mistakeInsights.map((ins) => `<div class="card-flat text-sm font-bold">${escapeHtml(ins)}</div>`).join('')}
              </div>
            `}
          </div>
        </div>
      </div>
    `;
  },

  renderAnalyticsCompare(ud) {
    if (ud.testAttempts.length < 2) {
      return `
        <div class="empty-state">
          <div class="empty-title">Need at least 2 completed tests</div>
          <div class="empty-desc">Complete two mock tests in Test Series to compare scores, accuracy, pace, and chapter-level improvements side-by-side.</div>
        </div>
      `;
    }
    const idA = ChemApp.state.compareA || ud.testAttempts[0].id;
    const idB = ChemApp.state.compareB || ud.testAttempts[ud.testAttempts.length - 1].id;
    const cmp = ChemStore.compareTwoTests(idA, idB);

    return `
      <div class="card mb-4">
        <div class="grid grid-2">
          <div>
            <label class="filter-label">Baseline Test (A)</label>
            <select class="select" onchange="ChemApp.state.compareA=this.value;ChemApp.render()">
              ${ud.testAttempts.map((t) => `<option value="${t.id}" ${t.id === idA ? 'selected' : ''}>${escapeHtml(t.testTitle)} — ${t.score}/100 (${new Date(t.submittedAt).toLocaleDateString()})</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="filter-label">Comparison Test (B)</label>
            <select class="select" onchange="ChemApp.state.compareB=this.value;ChemApp.render()">
              ${ud.testAttempts.map((t) => `<option value="${t.id}" ${t.id === idB ? 'selected' : ''}>${escapeHtml(t.testTitle)} — ${t.score}/100 (${new Date(t.submittedAt).toLocaleDateString()})</option>`).join('')}
            </select>
          </div>
        </div>
      </div>

      ${cmp ? `
        <div class="grid grid-3 mb-4">
          <div class="card">
            <div class="stat-label">Score Difference</div>
            <div class="stat-val">${cmp.scoreDiff >= 0 ? '+' : ''}${cmp.scoreDiff}</div>
            <div class="stat-sub">${cmp.a.score} → ${cmp.b.score}</div>
          </div>
          <div class="card">
            <div class="stat-label">Accuracy Difference</div>
            <div class="stat-val">${cmp.accuracyDiff !== null ? (cmp.accuracyDiff >= 0 ? '+' : '') + cmp.accuracyDiff.toFixed(1) + '%' : '—'}</div>
            <div class="stat-sub">${cmp.a.accuracy !== null ? cmp.a.accuracy.toFixed(1) + '%' : '—'} → ${cmp.b.accuracy !== null ? cmp.b.accuracy.toFixed(1) + '%' : '—'}</div>
          </div>
          <div class="card">
            <div class="stat-label">Avg Time / Q Change</div>
            <div class="stat-val">${cmp.avgTimeDiff >= 0 ? '+' : ''}${Math.round(cmp.avgTimeDiff)}s</div>
          </div>
        </div>

        <div class="card">
          <h3 class="font-display mb-3">Chapter-wise Accuracy Comparison</h3>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Chapter</th><th>Test A Acc</th><th>Test B Acc</th><th>Delta</th></tr></thead>
              <tbody>
                ${cmp.chapterDiffs.map((d) => `
                  <tr>
                    <td class="font-bold">${escapeHtml(d.chapter)}</td>
                    <td class="mono">${d.accA !== null ? d.accA.toFixed(0) + '%' : '—'}</td>
                    <td class="mono">${d.accB !== null ? d.accB.toFixed(0) + '%' : '—'}</td>
                    <td class="mono font-bold">${d.delta !== null ? (d.delta >= 0 ? '+' : '') + d.delta.toFixed(0) + '%' : '—'}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      ` : ''}
    `;
  },

  renderAnalyticsTime(a) {
    return `
      <div class="card mb-4">
        <div class="flex justify-between items-center flex-wrap gap-3">
          <div>
            <div class="font-display font-extrabold">Configurable Slow-Question Threshold</div>
            <div class="text-xs text-muted">Questions taking longer than this threshold are flagged objectively for pace review.</div>
          </div>
          <div class="flex items-center gap-2">
            <input id="slow-thresh-input" type="number" min="30" max="600" class="input mono" style="width:100px" value="${a.slowThreshold}">
            <span class="text-sm font-bold">sec</span>
            <button class="btn btn-primary btn-sm" onclick="ChemApp.saveSlowThreshold()">Apply</button>
          </div>
        </div>
      </div>

      <div class="grid grid-3 mb-4">
        <div class="card">
          <div class="stat-label">Avg Time (Correct)</div>
          <div class="stat-val">${a.avgCorrectTime !== null ? ChemExam.formatDuration(a.avgCorrectTime) : '—'}</div>
        </div>
        <div class="card">
          <div class="stat-label">Avg Time (Incorrect)</div>
          <div class="stat-val">${a.avgIncorrectTime !== null ? ChemExam.formatDuration(a.avgIncorrectTime) : '—'}</div>
        </div>
        <div class="card">
          <div class="stat-label">Slow Questions (&gt;${a.slowThreshold}s)</div>
          <div class="stat-val">${a.slowQuestions.length}</div>
        </div>
      </div>

      <div class="grid grid-2">
        <div class="folder-card tab-butter" data-tab="Slow Questions">
          <div class="folder-card-body">
            <h3 class="font-display mb-2">Questions Taking &gt; ${a.slowThreshold}s</h3>
            ${a.slowQuestions.length === 0 ? '<div class="text-sm text-muted">None recorded above threshold.</div>' : `
              <div class="flex-col gap-2">
                ${a.slowQuestions.slice(0, 12).map((item) => `
                  <div class="card-flat flex justify-between items-center">
                    <div>
                      <span class="mono font-bold">${item.questionId}</span>
                      <span class="text-xs text-muted ml-1">${item.question ? escapeHtml(item.question.chapter) : ''}</span>
                    </div>
                    <div class="flex items-center gap-2">
                      <span class="pill pill-butter mono">${ChemExam.formatDuration(item.avgTimeSec)}</span>
                      <button class="btn btn-sm" onclick="ChemApp.openQuestionModal('${item.questionId}')">Open</button>
                    </div>
                  </div>
                `).join('')}
              </div>
            `}
          </div>
        </div>

        <div class="folder-card tab-pink" data-tab="Fast & Incorrect">
          <div class="folder-card-body">
            <h3 class="font-display mb-2">Answered Quickly (&lt; 25s) &amp; Incorrect</h3>
            ${a.fastIncorrectQuestions.length === 0 ? '<div class="text-sm text-muted">No rushed incorrect answers recorded.</div>' : `
              <div class="flex-col gap-2">
                ${a.fastIncorrectQuestions.slice(0, 12).map((item) => `
                  <div class="card-flat flex justify-between items-center">
                    <div>
                      <span class="mono font-bold">${item.questionId}</span>
                      <span class="text-xs text-muted ml-1">${item.question ? escapeHtml(item.question.chapter) : ''}</span>
                    </div>
                    <div class="flex items-center gap-2">
                      <span class="pill pill-pink mono">${ChemExam.formatDuration(item.avgTimeSec)}</span>
                      <button class="btn btn-sm" onclick="ChemApp.openQuestionModal('${item.questionId}')">Open</button>
                    </div>
                  </div>
                `).join('')}
              </div>
            `}
          </div>
        </div>
      </div>
    `;
  },

  // ==================== 6. BOOKMARKS & COLLECTIONS ====================
  renderBookmarks() {
    const ud = ChemStore.getUserData();
    const activeColId = ChemApp.state.selectedCollection || (ud.bookmarkCollections[0] && ud.bookmarkCollections[0].id);
    const activeCol = ud.bookmarkCollections.find((c) => c.id === activeColId) || ud.bookmarkCollections[0];
    const qMap = new Map(ChemStore.getQuestions().map((q) => [q.id, q]));

    return `
      <div class="hero-head">
        <div>
          <h1 class="hero-title">Bookmarks &amp; Saved Collections</h1>
          <div class="text-sm text-muted">Organise questions across multiple custom collections for targeted revision.</div>
        </div>
        <button class="btn btn-primary" onclick="ChemApp.openCreateCollectionModal()">+ New Collection</button>
      </div>

      <div class="grid grid-4 mb-4">
        ${ud.bookmarkCollections.map((col) => `
          <div class="folder-card tab-${col.color || 'yellow'} clickable" data-tab="${col.questionIds.length} Qs" onclick="ChemApp.selectCollection('${col.id}')">
            <div class="folder-card-body" style="${activeCol && activeCol.id === col.id ? 'background:#FFFDF0' : ''}">
              <div class="flex items-center gap-3">
                <div class="icon-badge sm bg-${col.color || 'yellow'}">★</div>
                <div style="min-width:0;flex:1">
                  <div class="font-display font-extrabold" style="font-size:14px">${escapeHtml(col.name)}</div>
                  <div class="text-xs text-muted">${col.questionIds.length} saved question${col.questionIds.length === 1 ? '' : 's'}</div>
                </div>
              </div>
            </div>
          </div>
        `).join('')}
      </div>

      ${activeCol ? `
        <div class="card">
          <div class="flex justify-between items-center flex-wrap gap-2 mb-3">
            <h3 class="font-display">${escapeHtml(activeCol.name)} (${activeCol.questionIds.length})</h3>
            <div class="flex gap-2">
              <button class="btn btn-sm btn-primary" ${activeCol.questionIds.length === 0 ? 'disabled' : ''} onclick="ChemExam.startPracticeSession({title:${JSON.stringify(activeCol.name).replace(/"/g, '&quot;')}, questionIds:${JSON.stringify(activeCol.questionIds).replace(/"/g, '&quot;')}, mode:'revision'})">▶ Practise Collection</button>
              ${ud.bookmarkCollections.length > 1 ? `<button class="btn btn-sm btn-pink" onclick="ChemApp.deleteCollection('${activeCol.id}')">Delete Collection</button>` : ''}
            </div>
          </div>
          ${activeCol.questionIds.length === 0 ? `
            <div class="empty-state">
              <div class="empty-title">No questions in "${escapeHtml(activeCol.name)}"</div>
              <div class="empty-desc">Use the Save / Bookmark button on any question in Question Bank, Practice, or Test Analysis.</div>
            </div>
          ` : `
            <div class="flex-col gap-2">
              ${activeCol.questionIds.map((qid) => {
                const q = qMap.get(qid);
                if (!q) return '';
                return `
                  <div class="card-flat flex justify-between items-center flex-wrap gap-2">
                    <div>
                      <span class="mono font-bold">${q.id}</span>
                      <span class="pill ml-1">${escapeHtml(q.chapter)}</span>
                      <span class="pill pill-gray">${q.year} ${escapeHtml(q.session)}</span>
                    </div>
                    <div class="flex gap-1">
                      <button class="btn btn-sm" onclick="ChemApp.openQuestionModal('${q.id}')">Inspect</button>
                      <button class="btn btn-sm btn-pink" onclick="ChemApp.removeFromCollection('${q.id}', '${activeCol.id}')">Remove</button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          `}
        </div>
      ` : ''}
    `;
  },

  // ==================== 7. ADMIN QUESTION MANAGEMENT ====================
  renderAdminTableHtml(filtered) {
    return `
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>ID</th><th>Chapter</th><th>Type</th><th>Ans</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            ${filtered.map((q) => `
              <tr>
                <td class="mono font-bold">${q.id}</td>
                <td>${escapeHtml(q.chapter)}</td>
                <td>${escapeHtml(q.type)}</td>
                <td class="mono font-bold">${escapeHtml(q.correctAnswer)}</td>
                <td>${q._archived ? '<span class="pill pill-pink">Archived</span>' : '<span class="pill pill-green">Active</span>'}</td>
                <td>
                  <div class="flex gap-1">
                    <button class="btn btn-sm" onclick="ChemApp.openAdminQuestionEditor('${q.id}')">Edit</button>
                    <button class="btn btn-sm" onclick="ChemApp.toggleArchive('${q.id}')">${q._archived ? 'Restore' : 'Archive'}</button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  },

  renderAdmin() {
    const tab = ChemApp.state.adminTab || 'manage';
    const all = ChemStore.getQuestions({ includeArchived: true });
    const admin = ChemStore.getAdminState();
    const tests = ChemStore.getTests();
    const search = (ChemApp.state.adminSearch || '').toLowerCase();
    const filtered = all.filter((q) => !search || `${q.id} ${q.chapter} ${q.statement}`.toLowerCase().includes(search)).slice(0, 40);

    return `
      <div class="hero-head">
        <div>
          <h1 class="hero-title">Admin Question Management</h1>
          <div class="text-sm text-muted">Add, edit, archive, batch-import (CSV/JSON), detect duplicates, and manage test composition.</div>
        </div>
        <button class="btn btn-primary" onclick="ChemApp.openAdminQuestionEditor(null)">+ Add Question</button>
      </div>

      <div class="tab-bar">
        <button class="tab-btn ${tab === 'manage' ? 'active' : ''}" onclick="ChemApp.setAdminTab('manage')">Questions (${all.length})</button>
        <button class="tab-btn ${tab === 'import' ? 'active' : ''}" onclick="ChemApp.setAdminTab('import')">CSV / JSON Batch Import</button>
        <button class="tab-btn ${tab === 'dupes' ? 'active' : ''}" onclick="ChemApp.setAdminTab('dupes')">Duplicate Detector</button>
        <button class="tab-btn ${tab === 'tests' ? 'active' : ''}" onclick="ChemApp.setAdminTab('tests')">Test Composition</button>
        <button class="tab-btn ${tab === 'logs' ? 'active' : ''}" onclick="ChemApp.setAdminTab('logs')">Change Log (${admin.changeLog.length})</button>
      </div>

      ${tab === 'manage' ? `
        <div class="card">
          <div class="search-bar mb-3">
            <div class="search-input-wrap">
              <span class="search-prefix">#</span>
              <input class="input" placeholder="Search by ID, chapter, or keyword..." value="${escapeHtml(ChemApp.state.adminSearch || '')}" oninput="ChemApp.onAdminSearch(this.value)">
            </div>
          </div>
          <div id="admin-results">${this.renderAdminTableHtml(filtered)}</div>
        </div>
      ` : ''}

      ${tab === 'import' ? `
        <div class="card">
          <h3 class="font-display mb-2">Validate &amp; Import CSV or JSON Batch</h3>
          <p class="text-xs text-muted mb-3">JSON expects array of question objects. CSV requires headers: <code>id,statement,options,correctAnswer,solution,category,chapter,subtopic,type,difficulty,year,session</code> (separate MCQ options with <code>||</code>).</p>
          <div class="flex gap-2 mb-2">
            <select id="import-fmt" class="select" style="width:140px">
              <option value="json">JSON</option>
              <option value="csv">CSV</option>
            </select>
            <input type="file" accept=".json,.csv,.txt" class="input" onchange="ChemApp.loadImportFile(this)">
          </div>
          <textarea id="import-raw" class="textarea mono" style="min-height:160px" placeholder="Paste JSON or CSV here..."></textarea>
          <div class="flex gap-2 mt-3">
            <button class="btn btn-primary" onclick="ChemApp.runImportValidation()">Validate Import</button>
          </div>
          <div id="import-report" class="mt-3"></div>
        </div>
      ` : ''}

      ${tab === 'dupes' ? (() => {
        const dupes = ChemStore.findDuplicateQuestions();
        return `
          <div class="card">
            <h3 class="font-display mb-2">Duplicate Question Scanner (${dupes.length} found)</h3>
            ${dupes.length === 0 ? '<div class="empty-state"><div class="empty-title">Zero duplicate statements detected</div></div>' : `
              <div class="flex-col gap-2">
                ${dupes.map((d) => `
                  <div class="card-flat flex justify-between items-center flex-wrap gap-2">
                    <div>
                      <span class="mono font-bold">${d.original.id}</span> ↔ <span class="mono font-bold">${d.duplicate.id}</span>
                      <div class="text-xs text-muted mt-1">${escapeHtml(d.original.statement.slice(0, 120))}...</div>
                    </div>
                    <button class="btn btn-sm btn-pink" onclick="ChemApp.toggleArchive('${d.duplicate.id}')">Archive ${d.duplicate.id}</button>
                  </div>
                `).join('')}
              </div>
            `}
          </div>
        `;
      })() : ''}

      ${tab === 'tests' ? `
        <div class="card">
          <h3 class="font-display mb-3">Manage Test Composition</h3>
          <div class="grid grid-3" style="gap:10px">
            ${tests.map((t) => `
              <div class="card-flat flex justify-between items-center">
                <div>
                  <div class="font-bold text-sm">${escapeHtml(t.title)}</div>
                  <div class="text-xs text-muted mono">${t.questionIds.length} Qs (${t.mcqCount} MCQ / ${t.numericalCount} Num)</div>
                </div>
                <button class="btn btn-sm" onclick="ChemApp.openTestComposer('${t.id}')">Edit</button>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}

      ${tab === 'logs' ? `
        <div class="card">
          <h3 class="font-display mb-3">Question Bank Change Log</h3>
          ${admin.changeLog.length === 0 ? '<div class="text-sm text-muted">No admin modifications recorded yet.</div>' : `
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Time</th><th>Action</th><th>Target</th><th>Detail</th></tr></thead>
                <tbody>
                  ${admin.changeLog.map((l) => `
                    <tr>
                      <td class="mono text-xs">${new Date(l.timestamp).toLocaleString()}</td>
                      <td><span class="pill pill-butter">${escapeHtml(l.action)}</span></td>
                      <td class="mono font-bold">${escapeHtml(l.targetId)}</td>
                      <td class="text-sm">${escapeHtml(l.detail)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `}
        </div>
      ` : ''}
    `;
  },
};

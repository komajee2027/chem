// ============================================================================
// JEE Main Chemistry Prep — Persistent Store, Auth, Scoring & Analytics Engine
// ============================================================================

(function () {
  const USERS_KEY = 'jee_chem_users_v1';
  const SESSION_KEY = 'jee_chem_session_v1';
  const ADMIN_KEY = 'jee_chem_admin_v1';
  const USER_DATA_PREFIX = 'jee_chem_userdata_v1_';

  const MISTAKE_TAXONOMY = [
    {
      group: 'Conceptual',
      color: 'violet',
      tags: [
        'Did not understand the concept',
        'Misapplied a concept',
        'Confused two related concepts',
        'Did not understand underlying principle',
      ],
    },
    {
      group: 'Calculation',
      color: 'pink',
      tags: [
        'Calculation error',
        'Incorrect mathematical operation',
        'Sign error',
        'Decimal or approximation error',
        'Incorrect unit conversion',
      ],
    },
    {
      group: 'Memory-related',
      color: 'butter',
      tags: [
        'Forgot a formula',
        'Forgot a reaction',
        'Forgot a reagent',
        'Forgot an exception or trend',
        'Incorrect factual recall',
      ],
    },
    {
      group: 'Silly',
      color: 'yellow',
      tags: [
        'Misread the question',
        'Misread the options',
        'Marked the wrong option',
        'Missed a negative sign',
        'Careless reading',
        'Incorrect data substitution',
      ],
    },
    {
      group: 'Examination strategy',
      color: 'lime',
      tags: [
        'Spent too much time',
        'Guessed without sufficient reasoning',
        'Changed a correct answer unnecessarily',
        'Attempted despite uncertainty',
        'Ran out of time',
      ],
    },
  ];

  const REVISION_LABELS = {
    none: 'Not flagged',
    pending: 'Pending revision',
    revised_once: 'Revised once',
    revised_multiple: 'Revised multiple times',
    mastered: 'Mastered',
  };

  function safeParse(raw, fallback) {
    try {
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  // Deterministic SHA-256 or fallback hash for offline/file:// environments
  async function hashPassword(password, salt) {
    const input = `${salt}:${password}`;
    if (window.crypto && window.crypto.subtle) {
      try {
        const enc = new TextEncoder().encode(input);
        const buf = await window.crypto.subtle.digest('SHA-256', enc);
        return Array.from(new Uint8Array(buf))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
      } catch {
        // Fallback below if insecure context
      }
    }
    let h1 = 0x811c9dc5;
    let h2 = 0xdeadbeef;
    for (let i = 0; i < input.length; i++) {
      const c = input.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193);
      h2 = Math.imul(h2 ^ c, 0x85ebca6b);
    }
    return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0'));
  }

  // ==================== ADMIN & QUESTION BANK ====================

  function getAdminState() {
    return safeParse(localStorage.getItem(ADMIN_KEY), {
      addedQuestions: [],
      editedQuestions: {},
      archivedIds: [],
      testOverrides: {},
      changeLog: [],
    });
  }

  function saveAdminState(state) {
    localStorage.setItem(ADMIN_KEY, JSON.stringify(state));
  }

  function getQuestions({ includeArchived = false } = {}) {
    const base = Array.isArray(window.CHEM_QUESTIONS) ? window.CHEM_QUESTIONS : [];
    const admin = getAdminState();
    const archivedSet = new Set(admin.archivedIds || []);
    const edits = admin.editedQuestions || {};

    const merged = base.map((q) => {
      const patch = edits[q.id];
      return patch ? { ...q, ...patch, id: q.id } : q;
    });

    for (const added of admin.addedQuestions || []) {
      const patch = edits[added.id];
      merged.push(patch ? { ...added, ...patch, id: added.id } : added);
    }

    if (includeArchived) {
      return merged.map((q) => ({ ...q, _archived: archivedSet.has(q.id) }));
    }
    return merged.filter((q) => !archivedSet.has(q.id));
  }

  function getQuestionById(id) {
    return getQuestions({ includeArchived: true }).find((q) => q.id === id) || null;
  }

  function getTests() {
    const base = Array.isArray(window.CHEM_TESTS) ? window.CHEM_TESTS : [];
    const admin = getAdminState();
    const overrides = admin.testOverrides || {};
    return base.map((t) => {
      const ov = overrides[t.id];
      return ov ? { ...t, ...ov, id: t.id } : t;
    });
  }

  function adminLog(action, targetId, detail) {
    const admin = getAdminState();
    admin.changeLog.unshift({
      id: uid('log'),
      timestamp: new Date().toISOString(),
      action,
      targetId,
      detail,
    });
    if (admin.changeLog.length > 300) admin.changeLog.length = 300;
    saveAdminState(admin);
  }

  function adminSaveQuestion(qData, isNew) {
    const admin = getAdminState();
    if (isNew) {
      if (getQuestionById(qData.id)) {
        return { ok: false, error: `Question ID "${qData.id}" already exists.` };
      }
      admin.addedQuestions.push(qData);
      saveAdminState(admin);
      adminLog('ADD_QUESTION', qData.id, `${qData.chapter} (${qData.type})`);
    } else {
      admin.editedQuestions[qData.id] = {
        ...(admin.editedQuestions[qData.id] || {}),
        ...qData,
      };
      saveAdminState(admin);
      adminLog('EDIT_QUESTION', qData.id, `Updated metadata/answer/solution`);
    }
    return { ok: true };
  }

  function adminToggleArchive(id) {
    const admin = getAdminState();
    const idx = admin.archivedIds.indexOf(id);
    if (idx >= 0) {
      admin.archivedIds.splice(idx, 1);
      saveAdminState(admin);
      adminLog('RESTORE_QUESTION', id, 'Restored from archive');
      return false;
    } else {
      admin.archivedIds.push(id);
      saveAdminState(admin);
      adminLog('ARCHIVE_QUESTION', id, 'Archived from active bank');
      return true;
    }
  }

  function adminDeleteCustomQuestion(id) {
    const admin = getAdminState();
    const before = admin.addedQuestions.length;
    admin.addedQuestions = admin.addedQuestions.filter((q) => q.id !== id);
    if (admin.addedQuestions.length < before) {
      delete admin.editedQuestions[id];
      admin.archivedIds = admin.archivedIds.filter((x) => x !== id);
      saveAdminState(admin);
      adminLog('DELETE_QUESTION', id, 'Deleted custom imported question');
      return true;
    }
    return false;
  }

  function adminUpdateTestQuestions(testId, questionIds) {
    const admin = getAdminState();
    const qsMap = new Map(getQuestions().map((q) => [q.id, q]));
    let mcqCount = 0;
    let numericalCount = 0;
    for (const qid of questionIds) {
      const q = qsMap.get(qid);
      if (q) {
        if (q.type === 'Numerical') numericalCount++;
        else mcqCount++;
      }
    }
    admin.testOverrides[testId] = {
      questionIds,
      mcqCount,
      numericalCount,
      maxMarks: questionIds.length * 4,
    };
    saveAdminState(admin);
    adminLog('EDIT_TEST', testId, `Updated composition (${questionIds.length} Qs: ${mcqCount} MCQ, ${numericalCount} Num)`);
  }

  function validateAndParseImport(rawText, format) {
    let records = [];
    if (format === 'json') {
      const parsed = JSON.parse(rawText);
      records = Array.isArray(parsed) ? parsed : [parsed];
    } else {
      // CSV parser supporting quoted fields
      const rows = [];
      let row = [];
      let cell = '';
      let inQuotes = false;
      for (let i = 0; i < rawText.length; i++) {
        const ch = rawText[i];
        const next = rawText[i + 1];
        if (inQuotes) {
          if (ch === '"' && next === '"') {
            cell += '"';
            i++;
          } else if (ch === '"') {
            inQuotes = false;
          } else {
            cell += ch;
          }
        } else {
          if (ch === '"') {
            inQuotes = true;
          } else if (ch === ',') {
            row.push(cell);
            cell = '';
          } else if (ch === '\r' && next === '\n') {
            row.push(cell);
            rows.push(row);
            row = [];
            cell = '';
            i++;
          } else if (ch === '\n' || ch === '\r') {
            row.push(cell);
            rows.push(row);
            row = [];
            cell = '';
          } else {
            cell += ch;
          }
        }
      }
      if (cell.length > 0 || row.length > 0) {
        row.push(cell);
        rows.push(row);
      }
      if (rows.length < 2) throw new Error('CSV must include a header row and at least one data row.');
      const headers = rows[0].map((h) => h.trim());
      for (let r = 1; r < rows.length; r++) {
        if (rows[r].every((c) => !c.trim())) continue;
        const obj = {};
        headers.forEach((h, idx) => {
          obj[h] = (rows[r][idx] || '').trim();
        });
        if (obj.options && typeof obj.options === 'string') {
          obj.options = obj.options.split('||').map((s) => s.trim()).filter(Boolean);
        } else if (obj.optionA || obj.optionB || obj.optionC || obj.optionD) {
          obj.options = [obj.optionA || '', obj.optionB || '', obj.optionC || '', obj.optionD || ''].filter(Boolean);
        }
        if (obj.secondaryConcepts && typeof obj.secondaryConcepts === 'string') {
          obj.secondaryConcepts = obj.secondaryConcepts.split(';').map((s) => s.trim()).filter(Boolean);
        }
        if (obj.year) obj.year = Number(obj.year) || 2025;
        if (obj.relevance) obj.relevance = Number(obj.relevance) || 4;
        records.push(obj);
      }
    }

    const existing = getQuestions({ includeArchived: true });
    const existingIds = new Set(existing.map((q) => q.id));
    const existingStmts = new Set(existing.map((q) => (q.statement || '').toLowerCase().replace(/\s+/g, ' ').trim()));
    const batchIds = new Set();

    const valid = [];
    const errors = [];
    const warnings = [];

    records.forEach((rec, idx) => {
      const rowNum = idx + 1;
      const q = {
        id: (rec.id || '').trim(),
        statement: (rec.statement || '').trim(),
        options: Array.isArray(rec.options) ? rec.options : [],
        correctAnswer: String(rec.correctAnswer ?? '').trim(),
        solution: (rec.solution || '').trim(),
        subject: rec.subject || 'Chemistry',
        category: (rec.category || '').trim(),
        chapter: (rec.chapter || '').trim(),
        subtopic: (rec.subtopic || 'General').trim(),
        primaryConcept: (rec.primaryConcept || rec.subtopic || 'Core Concept').trim(),
        secondaryConcepts: Array.isArray(rec.secondaryConcepts) ? rec.secondaryConcepts : [],
        year: Number(rec.year) || 2025,
        session: (rec.session || 'January').trim(),
        shift: (rec.shift || 'Imported').trim(),
        type: (rec.type || 'MCQ').trim(),
        difficulty: (rec.difficulty || 'Moderate').trim(),
        source: (rec.source || 'Imported').trim(),
        sourceFile: rec.sourceFile || 'Admin Import',
        syllabusStatus: rec.syllabusStatus || 'In Syllabus',
        relevance: Math.min(5, Math.max(1, Number(rec.relevance) || 4)),
        verificationStatus: rec.verificationStatus || 'Verified',
      };

      const issues = [];
      if (!q.id) issues.push('Missing Question ID');
      if (q.id && (existingIds.has(q.id) || batchIds.has(q.id))) issues.push(`Duplicate Question ID (${q.id})`);
      if (!q.statement) issues.push('Missing question statement');
      if (!q.correctAnswer) issues.push('Missing correct answer');
      if (!q.solution) issues.push('Missing solution');
      if (!q.chapter || !q.category) issues.push('Missing metadata (chapter/category)');
      if (q.type !== 'MCQ' && q.type !== 'Numerical') issues.push(`Invalid question type "${q.type}"`);
      if (q.type === 'MCQ' && q.options.length < 4) issues.push(`MCQ has ${q.options.length} options (expected 4)`);

      const normStmt = q.statement.toLowerCase().replace(/\s+/g, ' ').trim();
      if (normStmt && existingStmts.has(normStmt)) {
        warnings.push(`Row ${rowNum} (${q.id || 'no-id'}): Possible duplicate statement of an existing question.`);
      }

      if (issues.length > 0) {
        errors.push(`Row ${rowNum} (${q.id || 'no-id'}): ${issues.join('; ')}`);
      } else {
        batchIds.add(q.id);
        valid.push(q);
      }
    });

    return { total: records.length, valid, errors, warnings };
  }

  function adminCommitImport(validQuestions) {
    const admin = getAdminState();
    for (const q of validQuestions) {
      admin.addedQuestions.push(q);
    }
    saveAdminState(admin);
    adminLog('BATCH_IMPORT', `${validQuestions.length} Qs`, `Imported ${validQuestions.length} validated questions`);
  }

  function findDuplicateQuestions() {
    const qs = getQuestions();
    const seen = new Map();
    const dupes = [];
    for (const q of qs) {
      const key = (q.statement || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 140);
      if (!key) continue;
      if (seen.has(key)) {
        dupes.push({ original: seen.get(key), duplicate: q });
      } else {
        seen.set(key, q);
      }
    }
    return dupes;
  }

  // ==================== AUTHENTICATION & USER DATA ====================

  function getUsers() {
    return safeParse(localStorage.getItem(USERS_KEY), []);
  }

  function getCurrentSession() {
    return safeParse(localStorage.getItem(SESSION_KEY), null);
  }

  function getCurrentUser() {
    const sess = getCurrentSession();
    if (sess) {
      const users = getUsers();
      const found = users.find((u) => u.id === sess.userId);
      if (found) return found;
    }
    return {
      id: 'default_student',
      name: 'JEE Aspirant',
      email: 'Local Workspace',
      role: 'admin',
    };
  }

  function defaultUserData() {
    return {
      practiceAttempts: [],
      testAttempts: [],
      activeTest: null,
      activePractice: null,
      questionMeta: {},
      bookmarkCollections: [
        { id: 'col_revise', name: 'Revise Before Exam', color: 'yellow', questionIds: [] },
        { id: 'col_physical', name: 'Important Physical Chemistry', color: 'green', questionIds: [] },
        { id: 'col_organic', name: 'Organic Reactions', color: 'lime', questionIds: [] },
        { id: 'col_difficult', name: 'Difficult Questions', color: 'pink', questionIds: [] },
      ],
      settings: {
        slowThresholdSec: 120,
      },
    };
  }

  function getUserData(userId) {
    const targetId = userId || (getCurrentUser() && getCurrentUser().id);
    if (!targetId) return defaultUserData();
    const stored = safeParse(localStorage.getItem(USER_DATA_PREFIX + targetId), null);
    if (!stored) {
      const fresh = defaultUserData();
      localStorage.setItem(USER_DATA_PREFIX + targetId, JSON.stringify(fresh));
      return fresh;
    }
    return { ...defaultUserData(), ...stored };
  }

  function saveUserData(data, userId) {
    const targetId = userId || (getCurrentUser() && getCurrentUser().id);
    if (!targetId) return;
    localStorage.setItem(USER_DATA_PREFIX + targetId, JSON.stringify(data));
  }

  async function registerUser({ name, email, password, isAdmin = false }) {
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanName = (name || '').trim();
    if (!cleanName || !cleanEmail || !password || password.length < 4) {
      return { ok: false, error: 'Provide name, valid email, and password (min 4 chars).' };
    }
    const users = getUsers();
    if (users.some((u) => u.email === cleanEmail)) {
      return { ok: false, error: 'An account with this email already exists.' };
    }
    const salt = uid('salt');
    const passwordHash = await hashPassword(password, salt);
    const user = {
      id: uid('usr'),
      name: cleanName,
      email: cleanEmail,
      salt,
      passwordHash,
      role: isAdmin || users.length === 0 ? 'admin' : 'student',
      createdAt: new Date().toISOString(),
    };
    users.push(user);
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
    saveUserData(defaultUserData(), user.id);
    localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: user.id, loginAt: new Date().toISOString() }));
    return { ok: true, user };
  }

  async function loginUser({ email, password }) {
    const cleanEmail = (email || '').trim().toLowerCase();
    const users = getUsers();
    const user = users.find((u) => u.email === cleanEmail);
    if (!user) return { ok: false, error: 'Account not found.' };
    const hash = await hashPassword(password, user.salt);
    if (hash !== user.passwordHash) return { ok: false, error: 'Incorrect password.' };
    localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: user.id, loginAt: new Date().toISOString() }));
    return { ok: true, user };
  }

  function logoutUser() {
    localStorage.removeItem(SESSION_KEY);
  }

  // ==================== ANSWER EVALUATION ====================

  function evaluateAnswer(question, userAnswer) {
    if (userAnswer === null || userAnswer === undefined) return false;
    const raw = String(userAnswer).trim();
    if (!raw) return false;

    const correct = String(question.correctAnswer || '').trim();
    if (question.type === 'Numerical') {
      const uNum = Number(raw);
      const cNum = Number(correct);
      if (!Number.isNaN(uNum) && !Number.isNaN(cNum)) {
        return Math.abs(uNum - cNum) <= 0.01;
      }
      return raw.toLowerCase() === correct.toLowerCase();
    }
    return raw.toUpperCase() === correct.toUpperCase();
  }

  // ==================== QUESTION META & BOOKMARKS ====================

  function ensureQuestionMeta(ud, qid) {
    if (!ud.questionMeta[qid]) {
      ud.questionMeta[qid] = {
        mistakes: [],
        note: '',
        revisionStatus: 'none',
        revisionHistory: [],
        manualNotebook: false,
        lastAttemptedAt: null,
        lastCorrectAt: null,
      };
    }
    return ud.questionMeta[qid];
  }

  function recordPracticeAttempt({ questionId, userAnswer, timeSpentSec, mode = 'practice' }) {
    const q = getQuestionById(questionId);
    if (!q) return null;
    const isCorrect = evaluateAnswer(q, userAnswer);
    const now = new Date().toISOString();
    const ud = getUserData();

    const attempt = {
      id: uid('pa'),
      questionId,
      mode,
      userAnswer: String(userAnswer ?? '').trim(),
      isCorrect,
      timeSpentSec: Math.max(0, Math.round(timeSpentSec || 0)),
      timestamp: now,
    };
    ud.practiceAttempts.push(attempt);

    const meta = ensureQuestionMeta(ud, questionId);
    meta.lastAttemptedAt = now;
    if (isCorrect) {
      meta.lastCorrectAt = now;
    } else {
      // Auto-add to Mistake Notebook when wrong, without auto-mastering on a single correct
      if (meta.revisionStatus === 'none') meta.revisionStatus = 'pending';
    }

    if (mode === 'revision' || meta.revisionStatus !== 'none') {
      meta.revisionHistory.push({ date: now, isCorrect, source: mode });
      // Progress revision status thoughtfully (never auto-master on 1 correct!)
      if (!isCorrect && meta.revisionStatus === 'mastered') {
        meta.revisionStatus = 'pending';
      } else if (isCorrect && meta.revisionStatus === 'pending') {
        meta.revisionStatus = 'revised_once';
      } else if (isCorrect && meta.revisionStatus === 'revised_once') {
        meta.revisionStatus = 'revised_multiple';
      }
    }

    saveUserData(ud);
    return attempt;
  }

  function updateQuestionMeta(questionId, patch) {
    const ud = getUserData();
    const meta = ensureQuestionMeta(ud, questionId);
    Object.assign(meta, patch);
    saveUserData(ud);
    return meta;
  }

  function isBookmarked(questionId, udOpt) {
    const ud = udOpt || getUserData();
    return ud.bookmarkCollections.some((c) => c.questionIds.includes(questionId));
  }

  function toggleBookmarkInCollection(questionId, collectionId) {
    const ud = getUserData();
    const col = ud.bookmarkCollections.find((c) => c.id === collectionId);
    if (!col) return false;
    const idx = col.questionIds.indexOf(questionId);
    if (idx >= 0) {
      col.questionIds.splice(idx, 1);
      saveUserData(ud);
      return false;
    } else {
      col.questionIds.push(questionId);
      saveUserData(ud);
      return true;
    }
  }

  function createBookmarkCollection(name, color = 'yellow') {
    const ud = getUserData();
    const clean = (name || '').trim();
    if (!clean) return null;
    const col = { id: uid('col'), name: clean, color, questionIds: [] };
    ud.bookmarkCollections.push(col);
    saveUserData(ud);
    return col;
  }

  function deleteBookmarkCollection(collectionId) {
    const ud = getUserData();
    ud.bookmarkCollections = ud.bookmarkCollections.filter((c) => c.id !== collectionId);
    saveUserData(ud);
  }

  // ==================== TEST ENGINE ====================

  function startTest(testId) {
    const test = getTests().find((t) => t.id === testId);
    if (!test) return null;
    const ud = getUserData();
    const now = Date.now();
    const responses = {};
    for (const qid of test.questionIds) {
      responses[qid] = { answer: '', status: 'not-visited', timeSpentSec: 0, visited: false };
    }
    if (test.questionIds[0]) {
      responses[test.questionIds[0]].status = 'not-answered';
      responses[test.questionIds[0]].visited = true;
    }
    ud.activeTest = {
      testId: test.id,
      startedAt: new Date(now).toISOString(),
      endTime: now + test.durationMinutes * 60 * 1000,
      currentIdx: 0,
      responses,
      lastTickAt: now,
    };
    saveUserData(ud);
    return ud.activeTest;
  }

  function saveActiveTestState(activeTest) {
    const ud = getUserData();
    ud.activeTest = activeTest;
    saveUserData(ud);
  }

  function submitActiveTest(reason = 'manual') {
    const ud = getUserData();
    const active = ud.activeTest;
    if (!active) return null;
    const test = getTests().find((t) => t.id === active.testId);
    if (!test) return null;

    const qMap = new Map(getQuestions({ includeArchived: true }).map((q) => [q.id, q]));
    const now = new Date().toISOString();

    let score = 0;
    let correctCount = 0;
    let incorrectCount = 0;
    let unattemptedCount = 0;
    let totalTimeSec = 0;
    const finalResponses = {};

    for (const qid of test.questionIds) {
      const q = qMap.get(qid);
      const r = active.responses[qid] || { answer: '', status: 'not-visited', timeSpentSec: 0 };
      const ans = String(r.answer ?? '').trim();
      const timeSpentSec = Math.max(0, Math.round(r.timeSpentSec || 0));
      totalTimeSec += timeSpentSec;

      if (!ans) {
        unattemptedCount++;
        finalResponses[qid] = {
          answer: '',
          status: r.status,
          timeSpentSec,
          isCorrect: null,
          marksObtained: 0,
        };
      } else {
        const ok = q ? evaluateAnswer(q, ans) : false;
        if (ok) {
          correctCount++;
          score += 4;
        } else {
          incorrectCount++;
          score -= 1;
          const meta = ensureQuestionMeta(ud, qid);
          if (meta.revisionStatus === 'none') meta.revisionStatus = 'pending';
        }
        const meta = ensureQuestionMeta(ud, qid);
        meta.lastAttemptedAt = now;
        if (ok) meta.lastCorrectAt = now;

        finalResponses[qid] = {
          answer: ans,
          status: r.status,
          timeSpentSec,
          isCorrect: ok,
          marksObtained: ok ? 4 : -1,
        };
      }
    }

    const attempted = correctCount + incorrectCount;
    const accuracy = attempted > 0 ? (correctCount / attempted) * 100 : null;
    const attemptRate = test.questionIds.length > 0 ? (attempted / test.questionIds.length) * 100 : 0;

    const report = {
      id: uid('ta'),
      testId: test.id,
      testTitle: test.title,
      startedAt: active.startedAt,
      submittedAt: now,
      reason,
      totalTimeSec,
      score,
      maxMarks: test.questionIds.length * 4,
      correctCount,
      incorrectCount,
      unattemptedCount,
      attemptedCount: attempted,
      accuracy,
      attemptRate,
      responses: finalResponses,
    };

    ud.testAttempts.push(report);
    ud.activeTest = null;
    saveUserData(ud);
    return report;
  }

  // ==================== ANALYTICS ENGINE (100% REAL DATA) ====================

  function computeAnalytics() {
    const questions = getQuestions();
    const qMap = new Map(questions.map((q) => [q.id, q]));
    const ud = getUserData();
    const slowThreshold = (ud.settings && ud.settings.slowThresholdSec) || 120;

    // Build unified per-question attempt stats (distinguishing practice vs test, unique vs total)
    const perQuestion = new Map();
    const ensureQStat = (qid) => {
      if (!perQuestion.has(qid)) {
        perQuestion.set(qid, {
          questionId: qid,
          practiceAttempts: 0,
          testAttempts: 0,
          totalAttempts: 0,
          correctCount: 0,
          incorrectCount: 0,
          unansweredInTests: 0,
          totalTimeSec: 0,
          timedAttempts: 0,
          testMarksSum: 0,
          testAnsweredCount: 0,
          lastOutcome: null,
          lastAttemptAt: null,
        });
      }
      return perQuestion.get(qid);
    };

    let totalPracticeAttempts = 0;
    let totalTestQuestionAttempts = 0;
    let totalUnansweredInTests = 0;
    let totalCorrectEvents = 0;
    let totalIncorrectEvents = 0;
    let totalTimeSpentSec = 0;
    let timedEvents = 0;

    for (const pa of ud.practiceAttempts) {
      const st = ensureQStat(pa.questionId);
      st.practiceAttempts++;
      st.totalAttempts++;
      totalPracticeAttempts++;
      if (pa.isCorrect) {
        st.correctCount++;
        totalCorrectEvents++;
      } else {
        st.incorrectCount++;
        totalIncorrectEvents++;
      }
      if (pa.timeSpentSec > 0) {
        st.totalTimeSec += pa.timeSpentSec;
        st.timedAttempts++;
        totalTimeSpentSec += pa.timeSpentSec;
        timedEvents++;
      }
      st.lastOutcome = pa.isCorrect ? 'correct' : 'incorrect';
      st.lastAttemptAt = pa.timestamp;
    }

    for (const ta of ud.testAttempts) {
      for (const [qid, r] of Object.entries(ta.responses || {})) {
        const st = ensureQStat(qid);
        if (r.timeSpentSec > 0) {
          st.totalTimeSec += r.timeSpentSec;
          st.timedAttempts++;
          totalTimeSpentSec += r.timeSpentSec;
          timedEvents++;
        }
        if (r.isCorrect === null) {
          st.unansweredInTests++;
          totalUnansweredInTests++;
        } else {
          st.testAttempts++;
          st.totalAttempts++;
          totalTestQuestionAttempts++;
          st.testMarksSum += r.marksObtained;
          st.testAnsweredCount++;
          if (r.isCorrect) {
            st.correctCount++;
            totalCorrectEvents++;
          } else {
            st.incorrectCount++;
            totalIncorrectEvents++;
          }
          st.lastOutcome = r.isCorrect ? 'correct' : 'incorrect';
          st.lastAttemptAt = ta.submittedAt;
        }
      }
    }

    const uniqueAttempted = Array.from(perQuestion.values()).filter((s) => s.totalAttempts > 0).length;
    const uniqueCorrect = Array.from(perQuestion.values()).filter((s) => s.lastOutcome === 'correct').length;
    const uniqueIncorrect = Array.from(perQuestion.values()).filter((s) => s.lastOutcome === 'incorrect').length;

    const totalAnsweredEvents = totalCorrectEvents + totalIncorrectEvents;
    const overallAccuracy = totalAnsweredEvents > 0 ? (totalCorrectEvents / totalAnsweredEvents) * 100 : null;
    const avgTimePerQuestion = timedEvents > 0 ? totalTimeSpentSec / timedEvents : null;

    // Test summary
    const testsAttempted = ud.testAttempts.length;
    const bestTestScore = testsAttempted > 0 ? Math.max(...ud.testAttempts.map((t) => t.score)) : null;
    const avgTestScore =
      testsAttempted > 0 ? ud.testAttempts.reduce((acc, t) => acc + t.score, 0) / testsAttempted : null;

    // Chapter-wise & Subtopic-wise analysis
    const chaptersMap = new Map();
    for (const q of questions) {
      if (!chaptersMap.has(q.chapter)) {
        chaptersMap.set(q.chapter, {
          chapter: q.chapter,
          category: q.category,
          totalAvailable: 0,
          uniqueAttempted: 0,
          totalAttempts: 0,
          correct: 0,
          incorrect: 0,
          totalTimeSec: 0,
          timedCount: 0,
          testMarksSum: 0,
          testAnsweredCount: 0,
          pendingRevision: 0,
          subtopics: new Map(),
        });
      }
      const ch = chaptersMap.get(q.chapter);
      ch.totalAvailable++;

      const subName = q.subtopic || 'General';
      if (!ch.subtopics.has(subName)) {
        ch.subtopics.set(subName, {
          subtopic: subName,
          totalAvailable: 0,
          attempted: 0,
          correct: 0,
          incorrect: 0,
          totalTimeSec: 0,
          timedCount: 0,
          mistakes: {},
        });
      }
      const sub = ch.subtopics.get(subName);
      sub.totalAvailable++;

      const meta = ud.questionMeta[q.id];
      if (meta && (meta.revisionStatus === 'pending' || meta.revisionStatus === 'revised_once')) {
        ch.pendingRevision++;
      }

      const st = perQuestion.get(q.id);
      if (st && st.totalAttempts > 0) {
        ch.uniqueAttempted++;
        ch.totalAttempts += st.totalAttempts;
        ch.correct += st.correctCount;
        ch.incorrect += st.incorrectCount;
        ch.totalTimeSec += st.totalTimeSec;
        ch.timedCount += st.timedAttempts;
        ch.testMarksSum += st.testMarksSum;
        ch.testAnsweredCount += st.testAnsweredCount;

        sub.attempted += st.totalAttempts;
        sub.correct += st.correctCount;
        sub.incorrect += st.incorrectCount;
        sub.totalTimeSec += st.totalTimeSec;
        sub.timedCount += st.timedAttempts;
      }

      if (meta && Array.isArray(meta.mistakes)) {
        for (const tag of meta.mistakes) {
          sub.mistakes[tag] = (sub.mistakes[tag] || 0) + 1;
        }
      }
    }

    const chapters = Array.from(chaptersMap.values()).map((ch) => {
      const answered = ch.correct + ch.incorrect;
      const accuracy = answered > 0 ? (ch.correct / answered) * 100 : null;
      const avgTime = ch.timedCount > 0 ? ch.totalTimeSec / ch.timedCount : null;
      const avgMarks = ch.testAnsweredCount > 0 ? ch.testMarksSum / ch.testAnsweredCount : null;

      let status = 'Not sufficiently attempted';
      if (answered >= 3) {
        if (accuracy >= 75) status = 'Strong';
        else if (accuracy >= 50) status = 'Improving';
        else status = 'Needs attention';
      }

      const subtopics = Array.from(ch.subtopics.values()).map((s) => {
        const sa = s.correct + s.incorrect;
        return {
          ...s,
          accuracy: sa > 0 ? (s.correct / sa) * 100 : null,
          avgTime: s.timedCount > 0 ? s.totalTimeSec / s.timedCount : null,
        };
      });

      return {
        ...ch,
        accuracy,
        avgTime,
        avgMarks,
        status,
        subtopics,
      };
    });

    // Mistake pattern analysis
    const mistakeGroupCounts = {};
    const mistakeTagCounts = {};
    const mistakeTagChapters = {};
    for (const grp of MISTAKE_TAXONOMY) {
      mistakeGroupCounts[grp.group] = 0;
    }

    for (const [qid, meta] of Object.entries(ud.questionMeta || {})) {
      const q = qMap.get(qid);
      for (const tag of meta.mistakes || []) {
        mistakeTagCounts[tag] = (mistakeTagCounts[tag] || 0) + 1;
        if (q) {
          if (!mistakeTagChapters[tag]) mistakeTagChapters[tag] = new Set();
          mistakeTagChapters[tag].add(q.chapter);
        }
        const grp = MISTAKE_TAXONOMY.find((g) => g.tags.includes(tag));
        if (grp) mistakeGroupCounts[grp.group]++;
      }
    }

    const mistakeInsights = [];
    const sortedTags = Object.entries(mistakeTagCounts).sort((a, b) => b[1] - a[1]);
    for (const [tag, count] of sortedTags.slice(0, 5)) {
      const chCount = mistakeTagChapters[tag] ? mistakeTagChapters[tag].size : 0;
      mistakeInsights.push(
        `"${tag}" has been recorded in ${count} question${count > 1 ? 's' : ''} across ${chCount} chapter${chCount > 1 ? 's' : ''}.`
      );
    }

    // Time analysis
    let correctTimeSum = 0;
    let correctTimeCount = 0;
    let incorrectTimeSum = 0;
    let incorrectTimeCount = 0;
    const slowQuestions = [];
    const fastIncorrectQuestions = [];

    for (const [qid, st] of perQuestion.entries()) {
      const avgQTime = st.timedAttempts > 0 ? st.totalTimeSec / st.timedAttempts : 0;
      if (avgQTime > slowThreshold) {
        slowQuestions.push({ questionId: qid, avgTimeSec: Math.round(avgQTime), question: qMap.get(qid) });
      }
      if (st.lastOutcome === 'incorrect' && avgQTime > 0 && avgQTime < 25) {
        fastIncorrectQuestions.push({ questionId: qid, avgTimeSec: Math.round(avgQTime), question: qMap.get(qid) });
      }
    }

    for (const pa of ud.practiceAttempts) {
      if (pa.timeSpentSec > 0) {
        if (pa.isCorrect) {
          correctTimeSum += pa.timeSpentSec;
          correctTimeCount++;
        } else {
          incorrectTimeSum += pa.timeSpentSec;
          incorrectTimeCount++;
        }
      }
    }
    for (const ta of ud.testAttempts) {
      for (const r of Object.values(ta.responses || {})) {
        if (r.timeSpentSec > 0 && r.isCorrect !== null) {
          if (r.isCorrect) {
            correctTimeSum += r.timeSpentSec;
            correctTimeCount++;
          } else {
            incorrectTimeSum += r.timeSpentSec;
            incorrectTimeCount++;
          }
        }
      }
    }

    const avgCorrectTime = correctTimeCount > 0 ? correctTimeSum / correctTimeCount : null;
    const avgIncorrectTime = incorrectTimeCount > 0 ? incorrectTimeSum / incorrectTimeCount : null;

    // Needs revision list
    const needsRevisionIds = Object.entries(ud.questionMeta || {})
      .filter(([, m]) => m.revisionStatus === 'pending' || m.revisionStatus === 'revised_once' || m.revisionStatus === 'revised_multiple')
      .map(([id]) => id);

    return {
      totalAvailable: questions.length,
      uniqueAttempted,
      uniqueCorrect,
      uniqueIncorrect,
      totalPracticeAttempts,
      totalTestQuestionAttempts,
      totalAnsweredEvents,
      totalCorrectEvents,
      totalIncorrectEvents,
      totalUnansweredInTests,
      overallAccuracy,
      avgTimePerQuestion,
      totalTimeSpentSec,
      testsAttempted,
      bestTestScore,
      avgTestScore,
      perQuestion,
      chapters,
      mistakeGroupCounts,
      mistakeTagCounts,
      mistakeInsights,
      avgCorrectTime,
      avgIncorrectTime,
      slowQuestions,
      fastIncorrectQuestions,
      slowThreshold,
      needsRevisionIds,
    };
  }

  function compareTwoTests(testAttemptIdA, testAttemptIdB) {
    const ud = getUserData();
    const a = ud.testAttempts.find((t) => t.id === testAttemptIdA);
    const b = ud.testAttempts.find((t) => t.id === testAttemptIdB);
    if (!a || !b) return null;

    const qMap = new Map(getQuestions({ includeArchived: true }).map((q) => [q.id, q]));
    const chPerf = (ta) => {
      const m = new Map();
      for (const [qid, r] of Object.entries(ta.responses || {})) {
        const q = qMap.get(qid);
        if (!q || r.isCorrect === null) continue;
        if (!m.has(q.chapter)) m.set(q.chapter, { correct: 0, total: 0 });
        const c = m.get(q.chapter);
        c.total++;
        if (r.isCorrect) c.correct++;
      }
      return m;
    };

    const chA = chPerf(a);
    const chB = chPerf(b);
    const allCh = new Set([...chA.keys(), ...chB.keys()]);
    const chapterDiffs = [];
    for (const ch of allCh) {
      const pa = chA.get(ch);
      const pb = chB.get(ch);
      const accA = pa ? (pa.correct / pa.total) * 100 : null;
      const accB = pb ? (pb.correct / pb.total) * 100 : null;
      chapterDiffs.push({
        chapter: ch,
        accA,
        accB,
        delta: accA !== null && accB !== null ? accB - accA : null,
      });
    }

    const avgTimeA = a.totalTimeSec / Math.max(1, Object.keys(a.responses || {}).length);
    const avgTimeB = b.totalTimeSec / Math.max(1, Object.keys(b.responses || {}).length);

    return {
      a,
      b,
      scoreDiff: b.score - a.score,
      accuracyDiff: a.accuracy !== null && b.accuracy !== null ? b.accuracy - a.accuracy : null,
      avgTimeDiff: avgTimeB - avgTimeA,
      chapterDiffs,
    };
  }

  // ==================== EXPORT / BACKUP ====================

  function exportUserBackup() {
    const user = getCurrentUser();
    const ud = getUserData();
    return JSON.stringify({ user: user ? { name: user.name, email: user.email } : null, exportedAt: new Date().toISOString(), data: ud }, null, 2);
  }

  function importUserBackup(jsonText) {
    const parsed = JSON.parse(jsonText);
    if (!parsed || !parsed.data || !Array.isArray(parsed.data.practiceAttempts)) {
      throw new Error('Invalid backup file format.');
    }
    saveUserData({ ...defaultUserData(), ...parsed.data });
  }

  window.ChemStore = {
    MISTAKE_TAXONOMY,
    REVISION_LABELS,
    getQuestions,
    getQuestionById,
    getTests,
    getAdminState,
    adminSaveQuestion,
    adminToggleArchive,
    adminDeleteCustomQuestion,
    adminUpdateTestQuestions,
    validateAndParseImport,
    adminCommitImport,
    findDuplicateQuestions,
    getUsers,
    getCurrentUser,
    registerUser,
    loginUser,
    logoutUser,
    getUserData,
    saveUserData,
    evaluateAnswer,
    recordPracticeAttempt,
    updateQuestionMeta,
    isBookmarked,
    toggleBookmarkInCollection,
    createBookmarkCollection,
    deleteBookmarkCollection,
    startTest,
    saveActiveTestState,
    submitActiveTest,
    computeAnalytics,
    compareTwoTests,
    exportUserBackup,
    importUserBackup,
  };
})();

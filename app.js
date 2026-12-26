/* =========================================================
   بنك قضايا معاصرة — منطق التطبيق (النسخة النهائية)
   ========================================================= */
(function () {
  "use strict";

  const STORAGE_KEY = "qadaya_contemporary_v1";
  const LETTERS = ["A", "B", "C", "D"];
  const KEY_NUMS = ["1", "2", "3", "4"];

  let state = { answers: {}, theme: "dark", lastPosition: null };
  let cur = { topic: null, index: 0, selected: null, locked: false };
  let reviewTab = "wrong";
  let reviewFilter = "all";
  let currentScreen = "landing";

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const qKey = (tid, i) => tid + "::" + i;
  const getTopic = (id) => window.BANK.find((t) => t.id === id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));

  function validateBank() {
    if (!window.BANK || !Array.isArray(window.BANK)) {
      console.error("❌ window.BANK غير موجود أو ليس مصفوفة");
      return false;
    }
    const ids = new Set();
    let total = 0, bad = 0;
    window.BANK.forEach((t) => {
      if (!t.id || ids.has(t.id)) {
        console.warn("⚠️ موضوع بمعرّف مكرر أو ناقص:", t.title);
        bad++;
      }
      ids.add(t.id);
      if (!Array.isArray(t.qs)) {
        console.warn("⚠️ qs غير مصفوفة في:", t.title);
        bad++;
        return;
      }
      t.qs.forEach((q, i) => {
        total++;
        if (!Array.isArray(q) || q.length !== 3 ||
            typeof q[0] !== "string" ||
            !Array.isArray(q[1]) || q[1].length !== 4 ||
            typeof q[2] !== "number" || q[2] < 0 || q[2] > 3) {
          console.warn(`⚠️ سؤال ببنية خاطئة في ${t.title} — رقم ${i + 1}`);
          bad++;
        }
      });
    });
    console.info(`✅ بنك الأسئلة: ${window.BANK.length} موضوعات، ${total} سؤالًا، ${bad} مشكلة`);
    return bad === 0;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === "object") {
          state.answers = p.answers && typeof p.answers === "object" ? p.answers : {};
          state.theme = p.theme === "light" ? "light" : "dark";
          state.lastPosition = p.lastPosition && typeof p.lastPosition === "object" ? p.lastPosition : null;
        }
      }
    } catch (e) { console.warn("تعذّر قراءة التقدم:", e); }
  }

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch (e) { console.warn("تعذّر حفظ التقدم:", e); }
  }

  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme);
    const themeBtn = $("#themeBtn");
    if (themeBtn) themeBtn.textContent = state.theme === "dark" ? "☀️" : "🌙";
  }

  function topicStats(t) {
    let answered = 0, correct = 0;
    t.qs.forEach((_, i) => {
      const rec = state.answers[qKey(t.id, i)];
      if (rec) { answered++; if (rec.correct) correct++; }
    });
    const total = t.qs.length;
    return {
      total, answered, correct,
      wrong: answered - correct,
      pct: total ? Math.round((answered / total) * 100) : 0,
      success: answered ? Math.round((correct / answered) * 100) : 0
    };
  }

  function overallStats() {
    let total = 0, answered = 0, correct = 0;
    window.BANK.forEach((t) => {
      const s = topicStats(t);
      total += s.total; answered += s.answered; correct += s.correct;
    });
    return {
      total, answered, correct,
      wrong: answered - correct,
      completion: total ? Math.round((answered / total) * 100) : 0,
      success: answered ? Math.round((correct / answered) * 100) : 0
    };
  }

  function show(screen) {
    currentScreen = screen;
    $$(".screen").forEach((s) => s.classList.toggle("active", s.id === "screen-" + screen));
    document.body.classList.toggle("on-landing", screen === "landing");
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (screen === "landing") renderLanding();
    if (screen === "topics") renderTopics();
    if (screen === "stats") renderStats();
    if (screen === "review") renderReview();
  }

  function renderHeroMeta() {
    const total = window.BANK.reduce((a, t) => a + t.qs.length, 0);
    const o = overallStats();
    let html = `<span>📚 ${window.BANK.length} موضوعات</span>
                <span>📝 ${total} سؤالًا</span>
                <span>📊 تتبّع تلقائي للتقدم</span>`;
    if (o.answered > 0) {
      html += `<span>✅ أجبت عن ${o.answered} سؤال (${o.completion}%)</span>`;
      html += `<span>🎯 نسبة نجاحك ${o.success}%</span>`;
    }
    $("#heroMeta").innerHTML = html;
  }

  function renderLanding() {
    renderHeroMeta();
    const btn = $("#continueBtn");
    const o = overallStats();
    const canContinue = !!state.lastPosition && o.answered > 0 && getTopic(state.lastPosition.topicId);
    btn.classList.toggle("hidden", !canContinue);
    if (canContinue) {
      const t = getTopic(state.lastPosition.topicId);
      btn.textContent = `↻ متابعة «${t.title}» من السؤال ${state.lastPosition.index + 1}`;
    }
  }

  function ringHTML(pct) {
    const C = 2 * Math.PI * 15.9;
    const offset = C * (1 - pct / 100);
    return `
      <div class="ring" aria-label="نسبة الإنجاز ${pct}%">
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <defs>
            <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#5b9dff"/>
              <stop offset="100%" stop-color="#22d3ee"/>
            </linearGradient>
          </defs>
          <circle class="bg" cx="18" cy="18" r="15.9"/>
          <circle class="fg" cx="18" cy="18" r="15.9"
                  stroke-dasharray="${C.toFixed(2)}"
                  stroke-dashoffset="${offset.toFixed(2)}"/>
        </svg>
        <span>${pct}%</span>
      </div>`;
  }

  function renderTopics() {
    const grid = $("#topicsGrid");
    grid.innerHTML = window.BANK.map((t, idx) => {
      const s = topicStats(t);
      const hasProgress = s.answered > 0;
      const isComplete = s.answered === s.total;
      let btnLabel = "ابدأ الموضوع", btnClass = "btn small primary";
      if (isComplete) { btnLabel = "مراجعة الموضوع"; btnClass = "btn small"; }
      else if (hasProgress) { btnLabel = "↻ متابعة"; }
      return `
        <article class="topic-card" data-topic="${esc(t.id)}" style="animation-delay:${idx * 0.05}s">
          <button class="topic-reset" data-reset="${esc(t.id)}" title="إعادة ضبط هذا الموضوع" aria-label="إعادة ضبط ${esc(t.title)}" type="button">↻</button>
          <div class="topic-head">
            <div class="topic-icon" style="--c:${esc(t.color || "#5b9dff")}">${esc(t.icon || "📘")}</div>
            <div class="ring-wrap">${ringHTML(s.pct)}</div>
          </div>
          <h3>${esc(t.title)}</h3>
          <div class="topic-stats">
            <span><b>${s.total}</b> سؤال</span>
            <span><b>${s.answered}</b> مُجاب</span>
            <span class="ok"><b>${s.correct}</b> صحيح</span>
            <span class="bad"><b>${s.wrong}</b> خطأ</span>
          </div>
          <div class="topic-foot">
            <span class="pct">${s.pct}% إنجاز</span>
            <button class="${btnClass}" data-open="${esc(t.id)}" type="button">${btnLabel}</button>
          </div>
        </article>`;
    }).join("");
  }

  function firstUnanswered(t) {
    for (let i = 0; i < t.qs.length; i++) if (!state.answers[qKey(t.id, i)]) return i;
    return 0;
  }

  function savePosition() {
    if (cur.topic) {
      state.lastPosition = { topicId: cur.topic.id, index: cur.index };
      saveState();
    }
  }

  function openTopic(id, index) {
    const t = getTopic(id);
    if (!t) return;
    cur.topic = t;
    cur.index = (typeof index === "number" && index >= 0 && index < t.qs.length)
      ? index : firstUnanswered(t);
    savePosition();
    $("#quizBody").classList.remove("hidden");
    $("#quizFinish").classList.add("hidden");
    show("quiz");
    renderQuestion();
  }

  function renderQuestion() {
    const t = cur.topic;
    const i = cur.index;
    const q = t.qs[i];
    const rec = state.answers[qKey(t.id, i)];
    cur.selected = rec ? rec.selected : null;
    cur.locked = !!rec;

    $("#quizTopic").textContent = t.title;
    $("#quizCounter").textContent = `السؤال ${i + 1} من ${t.qs.length}`;
    $("#quizBar").style.width = ((i + 1) / t.qs.length * 100) + "%";
    $("#qText").textContent = q[0];

    const opts = q[1];
    $("#qOptions").innerHTML = opts.map((o, k) => {
      let cls = "opt";
      if (cur.locked) {
        if (k === q[2]) cls += " correct";
        else if (k === rec.selected) cls += " wrong";
        cls += " locked";
      } else if (k === cur.selected) cls += " selected";
      return `<button class="${cls}" data-k="${k}" type="button" role="radio" aria-checked="${k === cur.selected}">
                <span class="letter">${LETTERS[k]}</span>
                <span class="txt">${esc(o)}</span>
              </button>`;
    }).join("");

    const fb = $("#qFeedback");
    if (cur.locked) {
      fb.className = "feedback show " + (rec.correct ? "ok" : "bad");
      fb.innerHTML = rec.correct
        ? `<strong>✔ أحسنت! إجابة صحيحة.</strong>`
        : `<strong>✘ إجابة غير صحيحة، حاول مراجعة المعلومة.</strong>
           <span>الإجابة الصحيحة: <b>${LETTERS[q[2]]}</b> — ${esc(opts[q[2]])}</span>`;
    } else {
      fb.className = "feedback";
      fb.innerHTML = "";
    }

    $("#confirmBtn").classList.toggle("hidden", cur.locked);
    $("#confirmBtn").disabled = cur.selected === null;
    $("#nextBtn").classList.toggle("hidden", !cur.locked);
    $("#nextBtn").textContent = (i === t.qs.length - 1) ? "إنهاء الموضوع ✓" : "السؤال التالي ←";
  }

  function confirmAnswer() {
    if (cur.selected === null || cur.locked || !cur.topic) return;
    const t = cur.topic, i = cur.index, q = t.qs[i];
    const correct = cur.selected === q[2];
    state.answers[qKey(t.id, i)] = { selected: cur.selected, correct };
    saveState();
    cur.locked = true;
    renderQuestion();
  }

  function nextQuestion() {
    const t = cur.topic;
    if (cur.index < t.qs.length - 1) {
      cur.index++;
      savePosition();
      renderQuestion();
    } else {
      renderFinish();
    }
  }

  function renderFinish() {
    const t = cur.topic;
    const s = topicStats(t);
    $("#quizBody").classList.add("hidden");
    const f = $("#quizFinish");
    f.classList.remove("hidden");
    f.innerHTML = `
      <div class="finish-card">
        <div class="finish-emoji">🎉</div>
        <h2>أنهيت موضوع «${esc(t.title)}»</h2>
        <p>هذه نتيجتك في الموضوع</p>
        <div class="finish-grid">
          <div><b>${s.answered}</b><span>مُجاب</span></div>
          <div class="ok"><b>${s.correct}</b><span>صحيح</span></div>
          <div class="bad"><b>${s.wrong}</b><span>خطأ</span></div>
          <div><b>${s.success}%</b><span>نسبة النجاح</span></div>
        </div>
        <div class="finish-actions">
          <button class="btn primary" data-finish="review" type="button">مراجعة أخطائي</button>
          <button class="btn" data-finish="topics" type="button">العودة للموضوعات</button>
          <button class="btn ghost" data-finish="restart" type="button">إعادة الموضوع</button>
        </div>
      </div>`;
    window.scrollTo({ top: 0, behavior: "smooth" });
    launchConfetti();
  }

  function resetTopic(tid) {
    const t = getTopic(tid);
    if (!t) return;
    t.qs.forEach((_, i) => delete state.answers[qKey(tid, i)]);
    if (state.lastPosition && state.lastPosition.topicId === tid) state.lastPosition = null;
    saveState();
  }

  function launchConfetti() {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = document.createElement("canvas");
    canvas.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:9999";
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    document.body.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    const colors = ["#5b9dff", "#22d3ee", "#f7c948", "#22c58b", "#ff6b6b", "#a78bfa"];
    const parts = Array.from({ length: 90 }, () => ({
      x: window.innerWidth / 2 + (Math.random() - 0.5) * 80,
      y: window.innerHeight / 2,
      vx: (Math.random() - 0.5) * 14,
      vy: (Math.random() - 0.5) * 14 - 6,
      size: 5 + Math.random() * 8,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.35,
      life: 1
    }));
    let frame = 0;
    (function step() {
      frame++;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      parts.forEach((p) => {
        p.x += p.vx; p.y += p.vy; p.vy += 0.32; p.rot += p.vr; p.life -= 0.009;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      });
      if (frame < 160 && parts.some((p) => p.life > 0)) requestAnimationFrame(step);
      else canvas.remove();
    })();
  }

  function renderStats() {
    const o = overallStats();
    $("#statsOverall").innerHTML = `
      <div class="stat-card"><b>${o.total}</b><span>إجمالي الأسئلة</span></div>
      <div class="stat-card brand"><b>${o.answered}</b><span>الأسئلة المُجابة</span></div>
      <div class="stat-card ok"><b>${o.correct}</b><span>إجابات صحيحة</span></div>
      <div class="stat-card bad"><b>${o.wrong}</b><span>إجابات خاطئة</span></div>
      <div class="stat-card brand"><b>${o.success}%</b><span>نسبة النجاح</span></div>
      <div class="stat-card"><b>${o.completion}%</b><span>نسبة الإكمال</span></div>`;

    $("#statsTopics").innerHTML = window.BANK.map((t) => {
      const s = topicStats(t);
      return `
        <div class="trow">
          <div class="trow-name">${esc(t.icon || "📘")} ${esc(t.title)}
            <small>${s.answered} من ${s.total} سؤالًا</small>
          </div>
          <div class="trow-nums">
            <b>${s.pct}%</b> ·
            <span class="ok">✔ ${s.correct}</span> ·
            <span class="bad">✘ ${s.wrong}</span>
          </div>
          <div class="bar"><i style="width:${s.pct}%"></i></div>
        </div>`;
    }).join("");
  }

  function collect(filterCorrect) {
    const out = [];
    window.BANK.forEach((t) => {
      if (reviewFilter !== "all" && t.id !== reviewFilter) return;
      t.qs.forEach((q, i) => {
        const rec = state.answers[qKey(t.id, i)];
        if (rec && rec.correct === filterCorrect) out.push({ t, q, i, rec });
      });
    });
    return out;
  }

  function renderReviewFilter() {
    const sel = $("#reviewFilter");
    const current = sel.value;
    sel.innerHTML = `<option value="all">كل الموضوعات</option>` +
      window.BANK.map((t) => `<option value="${esc(t.id)}">${esc(t.icon || "📘")} ${esc(t.title)}</option>`).join("");
    sel.value = current && Array.from(sel.options).some((o) => o.value === current) ? current : "all";
    reviewFilter = sel.value;
  }

  function renderReview() {
    $$(".tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === reviewTab));
    renderReviewFilter();
    const list = collect(reviewTab === "correct");
    const box = $("#reviewList");

    if (!list.length) {
      const msg = reviewTab === "wrong"
        ? "لا توجد أخطاء حتى الآن — أحسنت! 👏"
        : "لم تُجب عن أي سؤال بشكل صحيح بعد.";
      box.innerHTML = `<div class="empty"><span class="em-emoji">📝</span>${msg}</div>`;
      return;
    }

    box.innerHTML = list.map(({ t, q, i, rec }) => {
      const chosen = rec.selected;
      const right = q[2];
      const isWrong = !rec.correct;
      return `
        <div class="review-item">
          <div class="ri-head">
            <span class="badge">${esc(t.icon || "📘")} ${esc(t.title)}</span>
            <span class="idx">سؤال ${i + 1} من ${t.qs.length}</span>
          </div>
          <p class="ri-q">${esc(q[0])}</p>
          ${isWrong
            ? `<div class="ri-ans bad">إجابتك: <b>${LETTERS[chosen]}</b> — ${esc(q[1][chosen])}</div>
               <div class="ri-ans ok">الصحيحة: <b>${LETTERS[right]}</b> — ${esc(q[1][right])}</div>
               <button class="btn small primary" data-retry="${esc(t.id)}" data-idx="${i}" type="button">إعادة حل السؤال</button>`
            : `<div class="ri-ans ok">إجابتك الصحيحة: <b>${LETTERS[chosen]}</b> — ${esc(q[1][chosen])}</div>`}
        </div>`;
    }).join("");
  }

  function retryQuestion(tid, idx) {
    delete state.answers[qKey(tid, idx)];
    saveState();
    openTopic(tid, idx);
  }

  let modalCb = null;
  function openModal(title, text, onOk, okLabel) {
    $("#modalTitle").textContent = title;
    $("#modalText").textContent = text;
    $("#modalOk").textContent = okLabel || "تأكيد";
    modalCb = onOk;
    $("#modal").classList.add("open");
    $("#modalCancel").focus();
  }

  function closeModal() {
    $("#modal").classList.remove("open");
    modalCb = null;
  }

  function resetAll() {
    state.answers = {};
    state.lastPosition = null;
    saveState();
    closeModal();
    renderTopics();
    renderStats();
    renderReview();
    renderLanding();
    show("topics");
  }

  function handleKey(e) {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;

    if (currentScreen === "landing") {
      if (e.key === "Enter" && !$("#continueBtn").classList.contains("hidden")) {
        e.preventDefault(); $("#continueBtn").click();
      } else if (e.key === "Enter") {
        e.preventDefault(); $("#startBtn").click();
      }
      return;
    }

    if ($("#modal").classList.contains("open")) {
      if (e.key === "Escape") { e.preventDefault(); closeModal(); }
      return;
    }

    if (currentScreen !== "quiz" || !cur.topic) return;

    if (e.key === "Escape") {
      e.preventDefault();
      show("topics");
      return;
    }

    if (!cur.locked) {
      if (KEY_NUMS.includes(e.key)) {
        const idx = parseInt(e.key, 10) - 1;
        const q = cur.topic.qs[cur.index];
        if (idx >= 0 && idx < q[1].length) {
          e.preventDefault();
          cur.selected = idx;
          $$("#qOptions .opt").forEach((x, k) => {
            x.classList.toggle("selected", k === idx);
            x.setAttribute("aria-checked", k === idx ? "true" : "false");
          });
          $("#confirmBtn").disabled = false;
        }
      } else if (e.key === "Enter" && cur.selected !== null) {
        e.preventDefault();
        confirmAnswer();
      }
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      nextQuestion();
    }
  }

  function bind() {
    $("#startBtn").addEventListener("click", () => show("topics"));

    $("#continueBtn").addEventListener("click", () => {
      if (state.lastPosition) openTopic(state.lastPosition.topicId, state.lastPosition.index);
    });

    $("#topbar").addEventListener("click", (e) => {
      const b = e.target.closest("[data-go]");
      if (b) show(b.dataset.go);
    });

    $("#themeBtn").addEventListener("click", () => {
      state.theme = state.theme === "dark" ? "light" : "dark";
      saveState(); applyTheme();
    });

    $("#topicsGrid").addEventListener("click", (e) => {
      const rb = e.target.closest("[data-reset]");
      if (rb) {
        e.stopPropagation();
        const tid = rb.dataset.reset;
        const t = getTopic(tid);
        openModal("إعادة هذا الموضوع",
          `سيتم حذف إجاباتك في موضوع «${t.title}» فقط. هل تريد المتابعة؟`,
          () => { resetTopic(tid); closeModal(); renderTopics(); renderLanding(); },
          "إعادة");
        return;
      }
      const b = e.target.closest("[data-open]");
      if (b) { openTopic(b.dataset.open); return; }
      const card = e.target.closest(".topic-card");
      if (card) openTopic(card.dataset.topic);
    });

    $("#backToTopics").addEventListener("click", () => show("topics"));

    $("#qOptions").addEventListener("click", (e) => {
      const b = e.target.closest(".opt");
      if (!b || cur.locked) return;
      cur.selected = parseInt(b.dataset.k, 10);
      $$("#qOptions .opt").forEach((x) => {
        const sel = x === b;
        x.classList.toggle("selected", sel);
        x.setAttribute("aria-checked", sel ? "true" : "false");
      });
      $("#confirmBtn").disabled = false;
    });

    $("#confirmBtn").addEventListener("click", confirmAnswer);
    $("#nextBtn").addEventListener("click", nextQuestion);

    $("#quizFinish").addEventListener("click", (e) => {
      const b = e.target.closest("[data-finish]");
      if (!b) return;
      const act = b.dataset.finish;
      if (act === "review") { reviewTab = "wrong"; show("review"); }
      else if (act === "topics") show("topics");
      else if (act === "restart") {
        const tid = cur.topic.id;
        openModal("إعادة الموضوع",
          "سيتم حذف إجاباتك في هذا الموضوع فقط والبدء من جديد. هل تريد المتابعة؟",
          () => { resetTopic(tid); closeModal(); openTopic(tid, 0); },
          "إعادة");
      }
    });

    $$(".tab").forEach((b) => b.addEventListener("click", () => {
      reviewTab = b.dataset.tab;
      renderReview();
    }));

    $("#reviewFilter").addEventListener("change", (e) => {
      reviewFilter = e.target.value;
      renderReview();
    });

    $("#reviewList").addEventListener("click", (e) => {
      const b = e.target.closest("[data-retry]");
      if (b) retryQuestion(b.dataset.retry, parseInt(b.dataset.idx, 10));
    });

    $("#resetBtn").addEventListener("click", () => {
      openModal("إعادة ضبط التقدم",
        "سيتم حذف جميع إجاباتك وإحصائياتك نهائيًا والعودة إلى الصفر. لا يمكن التراجع عن هذه العملية. هل أنت متأكد؟",
        resetAll, "نعم، ابدأ من الصفر");
    });

    $("#modalCancel").addEventListener("click", closeModal);
    $("#modalOk").addEventListener("click", () => { if (modalCb) modalCb(); });
    $("#modal").addEventListener("click", (e) => { if (e.target.id === "modal") closeModal(); });
    document.addEventListener("keydown", handleKey);
  }

  function init() {
    if (!validateBank()) console.warn("⚠️ تحقق من data.js قبل المتابعة");
    loadState();
    applyTheme();
    renderHeroMeta();
    renderTopics();
    bind();
    show("landing");
  }

  document.addEventListener("DOMContentLoaded", init);
})();

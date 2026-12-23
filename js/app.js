const state = {
  selectedCategories: [],
  team1Lifelines: [],
  team2Lifelines: [],
  playerCount: 4,
  tournamentSize: 4,
  activeGame: null,
  currentQuestion: null,
  timer: 60,
  timerId: null,
  activeGroup: "all"
};

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

function showToast(msg) {
  const t = $("#toast");
  if (!t) return;
  t.textContent = msg;
  t.classList.remove("hidden");
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => t.classList.add("hidden"), 2500);
}

function switchView(viewId) {
  $$(".view").forEach((v) => v.classList.remove("active"));
  const target = $(`#view-${viewId}`);
  if (target) target.classList.add("active");
  $$(".nav-link").forEach((b) => b.classList.toggle("active", b.dataset.view === viewId));
  if (viewId === "mygames") renderSavedGames();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ---------- Categories ---------- */
function renderCategories(filterText = "", group = state.activeGroup) {
  state.activeGroup = group;
  const grid = $("#categoriesGrid");
  if (!grid || typeof CATEGORIES === "undefined") return;
  grid.innerHTML = "";

  const q = filterText.trim().toLowerCase();
  const list = CATEGORIES.filter((c) => {
    const matchText = !q || c.title.toLowerCase().includes(q);
    const matchGroup = group === "all" || c.group === group;
    return matchText && matchGroup;
  });

  list.forEach((cat) => {
    const isSel = state.selectedCategories.includes(cat.id);
    const card = document.createElement("div");
    card.className = `cat-card ${isSel ? "selected" : ""}`;
    card.innerHTML = `
      <span class="cat-ribbon">باقي ${cat.gamesLeft} لعبة</span>
      <div class="cat-icon">${cat.icon}</div>
      <div class="cat-title">${cat.title}</div>
      <div class="cat-sub">${isSel ? "✓ مختارة" : "اضغط للاختيار"}</div>
    `;
    card.onclick = () => toggleCategory(cat.id);
    grid.appendChild(card);
  });

  const counter = $("#selectedCount");
  if (counter) counter.textContent = state.selectedCategories.length;
}

function toggleCategory(id) {
  const idx = state.selectedCategories.indexOf(id);
  if (idx > -1) {
    state.selectedCategories.splice(idx, 1);
  } else {
    if (state.selectedCategories.length >= 6) {
      return showToast("الحد الأقصى 6 فئات فقط!");
    }
    state.selectedCategories.push(id);
  }
  const search = $("#categorySearch");
  renderCategories(search ? search.value : "");
}

/* ---------- Lifelines ---------- */
function renderLifelines() {
  if (typeof LIFELINES === "undefined") return;
  const renderFor = (elId, arr, countElId) => {
    const el = $(elId);
    if (!el) return;
    el.innerHTML = "";
    LIFELINES.forEach((l) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `life-pill ${arr.includes(l.id) ? "selected" : ""}`;
      btn.textContent = l.label;
      btn.onclick = () => {
        const i = arr.indexOf(l.id);
        if (i > -1) arr.splice(i, 1);
        else {
          if (arr.length >= 3) return showToast("اختر 3 وسائل مساعدة فقط!");
          arr.push(l.id);
        }
        renderLifelines();
      };
      el.appendChild(btn);
    });
    const countEl = $(countElId);
    if (countEl) countEl.textContent = arr.length;
  };
  renderFor("#team1Lifelines", state.team1Lifelines, "#t1LifeCount");
  renderFor("#team2Lifelines", state.team2Lifelines, "#t2LifeCount");
}

/* ---------- Team Splitter ---------- */
function renderPlayerInputs() {
  const wrap = $("#playersInputs");
  if (!wrap) return;
  const prev = Array.from(wrap.querySelectorAll("input")).map((i) => i.value);
  wrap.innerHTML = "";
  for (let i = 0; i < state.playerCount; i++) {
    const inp = document.createElement("input");
    inp.placeholder = `اسم اللاعب ${i + 1}`;
    inp.value = prev[i] || "";
    wrap.appendChild(inp);
  }
  const countEl = $("#playerCount");
  if (countEl) countEl.textContent = state.playerCount;
}

function splitPlayers() {
  const wrap = $("#playersInputs");
  if (!wrap) return;
  const names = Array.from(wrap.querySelectorAll("input"))
    .map((i) => i.value.trim())
    .filter(Boolean);
  if (names.length < 2) return showToast("أدخل اسم لاعبين على الأقل!");

  const shuffled = [...names].sort(() => Math.random() - 0.5);
  const mid = Math.ceil(shuffled.length / 2);
  const t1 = shuffled.slice(0, mid);
  const t2 = shuffled.slice(mid);

  const res = $("#splitResult");
  if (!res) return;
  res.classList.remove("hidden");
  res.innerHTML = `
    <div class="split-team-box">
      <strong>${($("#team1Name") && $("#team1Name").value) || "الفريق الأول"}</strong>
      <p class="muted">${t1.join(" • ")}</p>
    </div>
    <div class="split-team-box">
      <strong>${($("#team2Name") && $("#team2Name").value) || "الفريق الثاني"}</strong>
      <p class="muted">${t2.join(" • ")}</p>
    </div>
  `;
}

/* ---------- Tournament ---------- */
function renderTournamentInputs() {
  const grid = $("#tournamentTeamsGrid");
  if (!grid) return;
  grid.innerHTML = "";
  for (let i = 0; i < state.tournamentSize; i++) {
    const inp = document.createElement("input");
    inp.placeholder = `اسم الفريق ${i + 1}`;
    grid.appendChild(inp);
  }
}

function generateBracket() {
  const grid = $("#tournamentTeamsGrid");
  if (!grid) return;
  const inputs = Array.from(grid.querySelectorAll("input"));
  const teams = inputs.map((i, idx) => i.value.trim() || `فريق ${idx + 1}`);
  const shuffled = [...teams].sort(() => Math.random() - 0.5);

  const container = $("#bracketContainer");
  if (!container) return;
  container.classList.remove("hidden");
  container.innerHTML = "";

  const nameInp = $("#tournamentName");
  const round = document.createElement("div");
  round.className = "bracket-round";
  round.innerHTML = `<h4>${(nameInp && nameInp.value.trim()) || "بطولة اختمها"} — الدور الأول</h4>`;

  for (let i = 0; i < shuffled.length; i += 2) {
    const match = document.createElement("div");
    match.className = "match-card";
    match.innerHTML = `
      <div class="match-team"><span>${shuffled[i]}</span><span>اضغط للفوز</span></div>
      <div class="match-team"><span>${shuffled[i + 1]}</span><span>اضغط للفوز</span></div>
    `;
    match.querySelectorAll(".match-team").forEach((el) => {
      el.onclick = () => {
        match.querySelectorAll(".match-team").forEach((x) => x.classList.remove("winner"));
        el.classList.add("winner");
      };
    });
    round.appendChild(match);
  }
  container.appendChild(round);
  showToast("تم إجراء القرعة بنجاح!");
}

/* ---------- Game Board ---------- */
function startGame() {
  if (state.selectedCategories.length !== 6) {
    return showToast("اختر 6 فئات قبل بدء اللعب!");
  }
  const gameName = $("#gameName");
  const t1Name = $("#team1Name");
  const t2Name = $("#team2Name");

  const game = {
    id: Date.now(),
    title: (gameName && gameName.value.trim()) || "سهرة اختمها",
    date: new Date().toLocaleDateString("ar-SA"),
    team1: {
      name: (t1Name && t1Name.value.trim()) || "الفريق الأول",
      score: 0,
      lifelines: state.team1Lifelines.map((id) => ({ id, used: false }))
    },
    team2: {
      name: (t2Name && t2Name.value.trim()) || "الفريق الثاني",
      score: 0,
      lifelines: state.team2Lifelines.map((id) => ({ id, used: false }))
    },
    categories: state.selectedCategories.map((id) => {
      const cat = CATEGORIES.find((c) => c.id === id);
      return {
        id: cat.id,
        title: cat.title,
        questions: cat.questions.map((q) => ({ ...q, used: false }))
      };
    })
  };

  state.activeGame = game;
  saveGameToHistory(game);
  renderBoard();
  switchView("board");
}

function renderBoard() {
  const g = state.activeGame;
  if (!g) return;
  $("#boardGameTitle").textContent = g.title;
  $("#boardT1Name").textContent = g.team1.name;
  $("#boardT2Name").textContent = g.team2.name;
  $("#boardT1Score").textContent = g.team1.score;
  $("#boardT2Score").textContent = g.team2.score;

  const renderBoardLifelines = (elId, list) => {
    const el = $(elId);
    if (!el) return;
    el.innerHTML = "";
    list.forEach((item) => {
      const meta = LIFELINES.find((l) => l.id === item.id);
      const b = document.createElement("button");
      b.className = `board-life-btn ${item.used ? "used" : ""}`;
      b.textContent = meta ? meta.label : item.id;
      b.onclick = () => {
        item.used = !item.used;
        renderBoard();
      };
      el.appendChild(b);
    });
  };
  renderBoardLifelines("#boardT1Lifelines", g.team1.lifelines);
  renderBoardLifelines("#boardT2Lifelines", g.team2.lifelines);

  const grid = $("#gameBoardGrid");
  if (!grid) return;
  grid.innerHTML = "";
  g.categories.forEach((cat, cIdx) => {
    const col = document.createElement("div");
    col.className = "board-col";
    col.innerHTML = `<div class="board-cat-head">${cat.title}</div>`;
    cat.questions.forEach((q, qIdx) => {
      const tile = document.createElement("button");
      tile.className = `point-tile ${q.used ? "used" : ""}`;
      tile.textContent = q.p;
      tile.disabled = q.used;
      tile.onclick = () => openQuestion(cIdx, qIdx);
      col.appendChild(tile);
    });
    grid.appendChild(col);
  });
}

function openQuestion(cIdx, qIdx) {
  const cat = state.activeGame.categories[cIdx];
  const q = cat.questions[qIdx];
  state.currentQuestion = { cIdx, qIdx, p: q.p };

  $("#modalMeta").textContent = `${cat.title} • ${q.p} نقطة`;
  $("#modalQuestion").textContent = q.q;
  $("#modalAnswer").textContent = q.a;
  $("#modalAnswer").classList.add("hidden");
  resetTimer();
  $("#questionModal").classList.remove("hidden");
}

function awardPoints(target) {
  if (!state.currentQuestion || !state.activeGame) return;
  const { cIdx, qIdx, p } = state.currentQuestion;
  state.activeGame.categories[cIdx].questions[qIdx].used = true;
  if (target === "t1") state.activeGame.team1.score += p;
  if (target === "t2") state.activeGame.team2.score += p;
  stopTimer();
  $("#questionModal").classList.add("hidden");
  renderBoard();
}

function startTimer() {
  if (state.timerId) return stopTimer();
  $("#btnTimerToggle").textContent = "إيقاف";
  state.timerId = setInterval(() => {
    if (state.timer <= 0) {
      stopTimer();
      showToast("انتهى الوقت!");
      return;
    }
    state.timer--;
    $("#timerDisplay").textContent = state.timer;
  }, 1000);
}

function stopTimer() {
  clearInterval(state.timerId);
  state.timerId = null;
  const btn = $("#btnTimerToggle");
  if (btn) btn.textContent = "تشغيل";
}

function resetTimer() {
  stopTimer();
  state.timer = 60;
  const disp = $("#timerDisplay");
  if (disp) disp.textContent = state.timer;
}

/* ---------- Storage ---------- */
function saveGameToHistory(game) {
  const arr = JSON.parse(localStorage.getItem("ikhtimha_games") || "[]");
  arr.unshift({ id: game.id, title: game.title, date: game.date, t1: game.team1.name, t2: game.team2.name });
  localStorage.setItem("ikhtimha_games", JSON.stringify(arr.slice(0, 20)));
}

function renderSavedGames() {
  const wrap = $("#savedGamesList");
  if (!wrap) return;
  const arr = JSON.parse(localStorage.getItem("ikhtimha_games") || "[]");
  if (!arr.length) {
    wrap.innerHTML = `<div class="setup-panel muted">لا توجد ألعاب محفوظة حالياً.</div>`;
    return;
  }
  wrap.innerHTML = arr
    .map(
      (g) => `
    <div class="saved-item">
      <div>
        <strong>${g.title}</strong>
        <div class="muted">${g.t1} ضد ${g.t2} • ${g.date}</div>
      </div>
    </div>`
    )
    .join("");
}

/* ---------- Init Events ---------- */
document.addEventListener("DOMContentLoaded", () => {
  renderCategories();
  renderLifelines();
  renderPlayerInputs();
  renderTournamentInputs();

  $$("[data-view]").forEach((btn) =>
    btn.addEventListener("click", () => switchView(btn.dataset.view))
  );

  $$("[data-filter]").forEach((btn) =>
    btn.addEventListener("click", () => {
      switchView("home");
      const search = $("#categorySearch");
      renderCategories(search ? search.value : "", btn.dataset.filter);
    })
  );

  const searchInp = $("#categorySearch");
  if (searchInp) {
    searchInp.addEventListener("input", (e) => renderCategories(e.target.value));
  }

  $("#btnRandomCategories")?.addEventListener("click", () => {
    state.selectedCategories = [...CATEGORIES]
      .sort(() => Math.random() - 0.5)
      .slice(0, 6)
      .map((c) => c.id);
    renderCategories(searchInp ? searchInp.value : "");
    showToast("تم اختيار 6 فئات عشوائياً!");
  });

  $("#btnClearCategories")?.addEventListener("click", () => {
    state.selectedCategories = [];
    renderCategories(searchInp ? searchInp.value : "");
  });

  $("#btnAddPlayer")?.addEventListener("click", () => {
    if (state.playerCount < 20) {
      state.playerCount++;
      renderPlayerInputs();
    }
  });

  $("#btnRemovePlayer")?.addEventListener("click", () => {
    if (state.playerCount > 2) {
      state.playerCount--;
      renderPlayerInputs();
    }
  });

  $("#btnSplitTeams")?.addEventListener("click", splitPlayers);
  $("#btnStartGame")?.addEventListener("click", startGame);

  $$(".format-pills .pill").forEach((pill) =>
    pill.addEventListener("click", () => {
      $$(".format-pills .pill").forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      state.tournamentSize = Number(pill.dataset.size);
      renderTournamentInputs();
    })
  );

  $("#btnGenerateBracket")?.addEventListener("click", generateBracket);

  $$("[data-score]").forEach((btn) =>
    btn.addEventListener("click", () => {
      if (!state.activeGame) return;
      const key = btn.dataset.score === "t1" ? "team1" : "team2";
      state.activeGame[key].score += Number(btn.dataset.delta);
      renderBoard();
    })
  );

  $("#btnShowAnswer")?.addEventListener("click", () => $("#modalAnswer")?.classList.toggle("hidden"));
  $("#btnAwardT1")?.addEventListener("click", () => awardPoints("t1"));
  $("#btnAwardT2")?.addEventListener("click", () => awardPoints("t2"));
  $("#btnAwardNone")?.addEventListener("click", () => awardPoints("none"));
  $("#btnTimerToggle")?.addEventListener("click", startTimer);
  $("#btnTimerReset")?.addEventListener("click", resetTimer);

  $("#btnFinishGame")?.addEventListener("click", () => {
    const g = state.activeGame;
    if (!g) return;
    const msg =
      g.team1.score > g.team2.score
        ? `الفائز: ${g.team1.name}`
        : g.team2.score > g.team1.score
        ? `الفائز: ${g.team2.name}`
        : "تعادل مستحق بين الفريقين!";
    $("#winnerText").textContent = msg;
    $("#winnerScores").innerHTML = `
      <span class="badge">${g.team1.name}: ${g.team1.score}</span>
      <span class="badge">${g.team2.name}: ${g.team2.score}</span>
    `;
    $("#winnerModal")?.classList.remove("hidden");
  });

  $("#btnCloseWinner")?.addEventListener("click", () => {
    $("#winnerModal")?.classList.add("hidden");
    switchView("home");
  });

  $("#btnExitBoard")?.addEventListener("click", () => switchView("home"));

  $("#btnClearSaved")?.addEventListener("click", () => {
    localStorage.removeItem("ikhtimha_games");
    renderSavedGames();
    showToast("تم مسح السجل");
  });

  $("#contactForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    e.target.reset();
    showToast("تم إرسال رسالتك بنجاح!");
  });
});

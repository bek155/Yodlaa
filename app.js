// ==========================================
// 1. ILOVA VERSIYASI VA YANGILANISHLAR TARIXI
// ==========================================
const APP_VERSION = "v1.0.0";

const CHANGELOG = [
  {
    version: "v1.0.0 (07.12.2026)",
    changes: [
      "Yodla ilovasining ilk versiyasi ishga tushdi!",
      "100% Offlayn ishlash (internetsiz ham barcha funksiyalar ishlaydi).",
      "4 ta o'rganish rejimi: Kartochkalar, Aqlli Yodlash (Learn), Test va Moslashtirish o'yini.",
      "Bir klikda ko'plab so'zlarni (so'z - tarjima) qo'shish va JSON fayl orqali ulashish."
    ]
  }
];

// ==========================================
// 2. MA'LUMOTLAR BAZASI (LocalStorage - Offlayn)
// ==========================================
const STORAGE_KEY = "yodla_sets_v1";

const DEFAULT_SETS = [
  {
    id: "demo-1",
    title: "Namuna: Inglizcha muhim fe'llar",
    cards: [
      { front: "Achieve", back: "Erishmoq" },
      { front: "Improve", back: "Yaxshilamoq" },
      { front: "Discover", back: "Kashf qilmoq" },
      { front: "Determine", back: "Aniqlamoq, qaror qilmoq" },
      { front: "Effort", back: "Harakat, intilish" },
      { front: "Reliable", back: "Ishonchli" }
    ]
  }
];

let sets = JSON.parse(localStorage.getItem(STORAGE_KEY)) || DEFAULT_SETS;
let activeSet = null;
let editingSetId = null;
let currentIndex = 0;

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("appVersionBadge").textContent = APP_VERSION;
  checkNewVersionNotice();
  renderSets();
  registerServiceWorker();
  setupKeyboardShortcuts();
});

function saveToLocal() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(sets));
}

// ==========================================
// 3. YANGILANISHLAR BO'LIMI VA AVTO-YANGILASH
// ==========================================
function checkNewVersionNotice() {
  const seenVersion = localStorage.getItem("yodla_seen_version");
  if (seenVersion && seenVersion !== APP_VERSION) {
    openChangelog();
  }
  localStorage.setItem("yodla_seen_version", APP_VERSION);
}

function openChangelog() {
  const list = document.getElementById("changelogList");
  list.innerHTML = CHANGELOG.map(item => `
    <div class="changelog-item">
      <h4>${item.version}</h4>
      <ul>${item.changes.map(c => `<li>${c}</li>`).join("")}</ul>
    </div>
  `).join("");
  document.getElementById("changelogModal").classList.remove("hidden");
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").then(reg => {
      reg.addEventListener("updatefound", () => {
        const newWorker = reg.installing;
        newWorker.addEventListener("statechange", () => {
          if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
            document.getElementById("updateBanner").classList.remove("hidden");
          }
        });
      });
    });

    document.getElementById("reloadBtn").addEventListener("click", () => {
      window.location.reload();
    });
  }
}

let deferredPrompt;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPrompt = e;
  const installBtn = document.getElementById("installBtn");
  installBtn.classList.remove("hidden");
  installBtn.onclick = () => {
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(() => installBtn.classList.add("hidden"));
  };
});

// ==========================================
// 4. BOSH SAHIFA VA TO'PLAMLAR (CRUD)
// ==========================================
function renderSets() {
  const grid = document.getElementById("setsGrid");
  if (sets.length === 0) {
    grid.innerHTML = `<p class="muted-text">Hozircha to‘plamlar yo‘q. "+ Yangi to‘plam" tugmasini bosing.</p>`;
    return;
  }
  grid.innerHTML = sets.map(set => `
    <div class="set-card" onclick="openSet('${set.id}')">
      <h3>${escapeHtml(set.title)}</h3>
      <div class="set-meta">
        <span>📇 ${set.cards.length} ta so‘z</span>
        <button class="delete-set-btn" onclick="event.stopPropagation(); deleteSet('${set.id}')" title="O'chirish">🗑</button>
      </div>
    </div>
  `).join("");
}

function deleteSet(id) {
  if (!confirm("Ushbu to‘plamni o‘chirmoqchimisiz?")) return;
  sets = sets.filter(s => s.id !== id);
  saveToLocal();
  renderSets();
}

function openCreateModal(setToEdit = null) {
  editingSetId = setToEdit ? setToEdit.id : null;
  document.getElementById("modalTitle").textContent = setToEdit ? "To‘plamni tahrirlash" : "Yangi to‘plam yaratish";
  document.getElementById("setTitleInput").value = setToEdit ? setToEdit.title : "";
  document.getElementById("bulkInput").value = "";

  const list = document.getElementById("cardsEditorList");
  list.innerHTML = "";
  const cards = setToEdit ? setToEdit.cards : [{ front: "", back: "" }, { front: "", back: "" }];
  cards.forEach(c => addEditorRow(c.front, c.back));

  document.getElementById("createModal").classList.remove("hidden");
}

function addEditorRow(front = "", back = "") {
  const list = document.getElementById("cardsEditorList");
  const row = document.createElement("div");
  row.className = "editor-row";
  row.innerHTML = `
    <input type="text" class="ed-front" placeholder="So'z / Atama" value="${escapeHtml(front)}" />
    <input type="text" class="ed-back" placeholder="Tarjima / Ma'no" value="${escapeHtml(back)}" />
    <button class="btn btn-ghost" onclick="this.parentElement.remove()">✕</button>
  `;
  list.appendChild(row);
}

function parseBulkInput() {
  const raw = document.getElementById("bulkInput").value.trim();
  if (!raw) return;
  const lines = raw.split("\n");
  lines.forEach(line => {
    const parts = line.split(/\s*[-–—:=]\s*/);
    if (parts.length >= 2) {
      addEditorRow(parts[0].trim(), parts.slice(1).join(" - ").trim());
    }
  });
  document.getElementById("bulkInput").value = "";
}

function saveSet() {
  const title = document.getElementById("setTitleInput").value.trim();
  if (!title) return alert("To‘plam nomini kiriting!");

  const rows = document.querySelectorAll(".editor-row");
  const cards = [];
  rows.forEach(r => {
    const front = r.querySelector(".ed-front").value.trim();
    const back = r.querySelector(".ed-back").value.trim();
    if (front && back) cards.push({ front, back });
  });

  if (cards.length < 2) return alert("Kamida 2 ta so‘z kiriting!");

  if (editingSetId) {
    const idx = sets.findIndex(s => s.id === editingSetId);
    sets[idx] = { ...sets[idx], title, cards };
    if (activeSet && activeSet.id === editingSetId) activeSet = sets[idx];
  } else {
    sets.unshift({ id: "set-" + Date.now(), title, cards });
  }

  saveToLocal();
  renderSets();
  closeModal("createModal");
  if (activeSet) openSet(activeSet.id);
}

function closeModal(id) {
  document.getElementById(id).classList.add("hidden");
}

// ==========================================
// 5. O'RGANISH REJIMLARI
// ==========================================
function openSet(id) {
  activeSet = sets.find(s => s.id === id);
  if (!activeSet) return;
  document.getElementById("homeView").classList.add("hidden");
  document.getElementById("studyView").classList.remove("hidden");
  document.getElementById("currentSetTitle").textContent = activeSet.title;
  switchMode("flashcards");
}

function goHome() {
  activeSet = null;
  clearInterval(matchInterval);
  document.getElementById("studyView").classList.add("hidden");
  document.getElementById("homeView").classList.remove("hidden");
  renderSets();
}

function editCurrentSet() {
  if (activeSet) openCreateModal(activeSet);
}

function switchMode(mode) {
  clearInterval(matchInterval);
  document.querySelectorAll(".mode-btn").forEach(b => b.classList.toggle("active", b.dataset.mode === mode));
  document.querySelectorAll(".mode-panel").forEach(p => p.classList.add("hidden"));
  document.getElementById(mode + "Mode").classList.remove("hidden");

  if (mode === "flashcards") { currentIndex = 0; renderCard(); }
  if (mode === "learn") startLearnMode();
  if (mode === "test") startTestMode();
  if (mode === "match") startMatchGame();
}

function renderCard() {
  const card = activeSet.cards[currentIndex];
  document.getElementById("flashcard").classList.remove("flipped");
  document.getElementById("cardFrontText").textContent = card.front;
  document.getElementById("cardBackText").textContent = card.back;
  document.getElementById("cardCounter").textContent = `${currentIndex + 1} / ${activeSet.cards.length}`;
}

function flipCard() {
  document.getElementById("flashcard").classList.toggle("flipped");
}

function nextCard() {
  currentIndex = (currentIndex + 1) % activeSet.cards.length;
  renderCard();
}

function prevCard() {
  currentIndex = (currentIndex - 1 + activeSet.cards.length) % activeSet.cards.length;
  renderCard();
}

function shuffleCards() {
  activeSet.cards.sort(() => Math.random() - 0.5);
  currentIndex = 0;
  renderCard();
}

function speakText(side) {
  const text = side === "front" ? activeSet.cards[currentIndex].front : activeSet.cards[currentIndex].back;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = document.getElementById("ttsLang").value;
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
}

let learnQueue = [];
let masteredCount = 0;
let currentLearnItem = null;

function startLearnMode() {
  learnQueue = activeSet.cards.map(c => ({ ...c, stage: 1 }));
  masteredCount = 0;
  nextLearnQuestion();
}

function nextLearnQuestion() {
  document.getElementById("learnRemaining").textContent = `Qoldi: ${learnQueue.length}`;
  document.getElementById("learnMastered").textContent = `Yodlandi: ${masteredCount}`;
  document.getElementById("learnFeedback").textContent = "";

  if (learnQueue.length === 0) {
    document.getElementById("learnQuestion").textContent = "🎉 Tabriklaymiz! Barcha so‘zlar to‘liq yodlandi!";
    document.getElementById("learnOptions").innerHTML = `<button class="btn btn-primary" onclick="startLearnMode()">Qaytadan boshlash</button>`;
    document.getElementById("learnWriteBox").classList.add("hidden");
    return;
  }

  currentLearnItem = learnQueue[0];
  document.getElementById("learnQuestion").textContent = currentLearnItem.front;

  if (currentLearnItem.stage === 1) {
    document.getElementById("learnWriteBox").classList.add("hidden");
    const optionsBox = document.getElementById("learnOptions");
    optionsBox.classList.remove("hidden");

    const wrongChoices = activeSet.cards
      .filter(c => c.back !== currentLearnItem.back)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .map(c => c.back);

    const choices = [currentLearnItem.back, ...wrongChoices].sort(() => Math.random() - 0.5);
    optionsBox.innerHTML = choices.map(ch => `
      <button class="option-btn" onclick="checkLearnOption(this, '${escapeHtml(ch)}')">${escapeHtml(ch)}</button>
    `).join("");
  } else {
    document.getElementById("learnOptions").classList.add("hidden");
    document.getElementById("learnWriteBox").classList.remove("hidden");
    const inp = document.getElementById("learnInput");
    inp.value = "";
    inp.focus();
  }
}

function checkLearnOption(btn, selected) {
  const isCorrect = selected === currentLearnItem.back;
  if (isCorrect) {
    btn.classList.add("correct");
    document.getElementById("learnFeedback").textContent = "✅ To‘g‘ri!";
    learnQueue.shift();
    currentLearnItem.stage = 2;
    learnQueue.push(currentLearnItem);
  } else {
    btn.classList.add("wrong");
    document.getElementById("learnFeedback").textContent = `❌ Noto‘g‘ri! To‘g‘ri javob: ${currentLearnItem.back}`;
    learnQueue.push(learnQueue.shift());
  }
  setTimeout(nextLearnQuestion, 1000);
}

function checkLearnWrite() {
  const val = document.getElementById("learnInput").value.trim().toLowerCase();
  const ans = currentLearnItem.back.trim().toLowerCase();
  if (val === ans) {
    document.getElementById("learnFeedback").textContent = "✅ Ajoyib! To‘liq yodlandi.";
    learnQueue.shift();
    masteredCount++;
  } else {
    document.getElementById("learnFeedback").textContent = `❌ To‘g‘risi: ${currentLearnItem.back}`;
    currentLearnItem.stage = 1;
    learnQueue.push(learnQueue.shift());
  }
  setTimeout(nextLearnQuestion, 1200);
}

function startTestMode() {
  const container = document.getElementById("testContainer");
  const questions = [...activeSet.cards].sort(() => Math.random() - 0.5);

  container.innerHTML = questions.map((q, idx) => {
    const wrongs = activeSet.cards.filter(c => c.back !== q.back).sort(() => Math.random() - 0.5).slice(0, 3).map(c => c.back);
    const opts = [q.back, ...wrongs].sort(() => Math.random() - 0.5);
    return `
      <div class="test-item" data-answer="${escapeHtml(q.back)}">
        <p style="margin-bottom:10px; font-weight:600;">${idx + 1}. ${escapeHtml(q.front)}</p>
        <div class="options-grid">
          ${opts.map(o => `<button class="option-btn" onclick="selectTestOpt(this)">${escapeHtml(o)}</button>`).join("")}
        </div>
      </div>
    `;
  }).join("") + `<button class="btn btn-primary" onclick="gradeTest()">Natijani tekshirish</button><p id="testResult" class="feedback-msg"></p>`;
}

function selectTestOpt(btn) {
  btn.parentElement.querySelectorAll(".option-btn").forEach(b => b.classList.remove("selected"));
  btn.style.borderColor = "var(--primary)";
  btn.dataset.chosen = "true";
}

function gradeTest() {
  const items = document.querySelectorAll(".test-item");
  let score = 0;
  items.forEach(item => {
    const correct = item.dataset.answer;
    const chosen = item.querySelector('[data-chosen="true"]');
    if (chosen) {
      if (chosen.textContent === correct) {
        chosen.classList.add("correct");
        score++;
      } else {
        chosen.classList.add("wrong");
      }
    }
  });
  document.getElementById("testResult").textContent = `Natija: ${score} / ${items.length} (${Math.round((score / items.length) * 100)}%)`;
}

let matchInterval = null;
let selectedTile = null;
let matchedPairs = 0;
let totalPairs = 0;

function startMatchGame() {
  clearInterval(matchInterval);
  selectedTile = null;
  matchedPairs = 0;
  const subset = [...activeSet.cards].sort(() => Math.random() - 0.5).slice(0, 6);
  totalPairs = subset.length;

  const tiles = [];
  subset.forEach((c, i) => {
    tiles.push({ id: i, text: c.front });
    tiles.push({ id: i, text: c.back });
  });
  tiles.sort(() => Math.random() - 0.5);

  const grid = document.getElementById("matchGrid");
  grid.innerHTML = tiles.map(t => `<div class="match-tile" data-pair="${t.id}" onclick="handleTileClick(this)">${escapeHtml(t.text)}</div>`).join("");

  let startTime = Date.now();
  matchInterval = setInterval(() => {
    document.getElementById("matchTimer").textContent = ((Date.now() - startTime) / 1000).toFixed(1);
  }, 100);
}

function handleTileClick(tile) {
  if (tile.classList.contains("matched") || tile === selectedTile) return;

  if (!selectedTile) {
    selectedTile = tile;
    tile.classList.add("selected");
  } else {
    if (selectedTile.dataset.pair === tile.dataset.pair) {
      selectedTile.classList.add("matched");
      tile.classList.add("matched");
      matchedPairs++;
      if (matchedPairs === totalPairs) {
        clearInterval(matchInterval);
        alert(`🎉 Barakalla! Barchasini ${document.getElementById("matchTimer").textContent} soniyada topdingiz!`);
      }
    } else {
      const first = selectedTile;
      tile.classList.add("wrong");
      first.classList.add("wrong");
      setTimeout(() => {
        tile.classList.remove("wrong", "selected");
        first.classList.remove("wrong", "selected");
      }, 400);
    }
    selectedTile = null;
  }
}

function openBackupModal() {
  document.getElementById("backupModal").classList.remove("hidden");
}

function exportData() {
  const blob = new Blob([JSON.stringify(sets, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `yodla-lugatlar-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
}

function importData(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const imported = JSON.parse(e.target.result);
      if (Array.isArray(imported)) {
        sets = [...imported, ...sets];
        saveToLocal();
        renderSets();
        closeModal("backupModal");
        alert("✅ Lug‘atlar muvaffaqiyatli qo‘shildi!");
      }
    } catch {
      alert("❌ Fayl formati noto‘g‘ri!");
    }
  };
  reader.readAsText(file);
}

function setupKeyboardShortcuts() {
  document.addEventListener("keydown", (e) => {
    if (!activeSet || document.getElementById("flashcardsMode").classList.contains("hidden")) return;
    if (e.code === "Space") { e.preventDefault(); flipCard(); }
    if (e.code === "ArrowRight") nextCard();
    if (e.code === "ArrowLeft") prevCard();
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

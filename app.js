import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";

// ==========================================
// Firebase 初始化
// ==========================================
const firebaseConfig = {
  apiKey: "AIzaSyA_3TWHCGXh5Zj6mp3iXEa7OY9aLriRK0w",
  authDomain: "mindoasis-6a978.firebaseapp.com",
  projectId: "mindoasis-6a978",
  storageBucket: "mindoasis-6a978.firebasestorage.app",
  messagingSenderId: "344495193625",
  appId: "1:344495193625:web:9fe9068b666298f83ff488",
  measurementId: "G-7YN129WKE9"
};

const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const db = getFirestore(firebaseApp);

let currentUser = null;

// ==========================================
// 通用「顯示 / 隱藏密碼」眼睛按鈕綁定
// ==========================================
const EYE_OPEN_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`;
const EYE_OFF_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>`;

document.querySelectorAll(".toggle-eye-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    const targetId = btn.dataset.eyeTarget;
    const input = document.getElementById(targetId);
    if (!input) return;
    const isPassword = input.type === "password";
    input.type = isPassword ? "text" : "password";
    btn.innerHTML = isPassword ? EYE_OFF_SVG : EYE_OPEN_SVG;
  });
});

// ==========================================
// 雲端資料同步引擎（Firestore <-> 本機快取雙向同步）
// ==========================================
async function syncUserDataFromCloud(uid) {
  try {
    const userDocRef = doc(db, "users", uid);
    const snap = await getDoc(userDocRef);

    if (snap.exists()) {
      const data = snap.data();
      localStorage.setItem("mindOasis_diaries", JSON.stringify(data.diaries || []));
      localStorage.setItem("mindOasis_savedQuotes", JSON.stringify(data.savedQuotes || []));
      localStorage.setItem("mindOasis_futureLetters", JSON.stringify(data.futureLetters || []));
      if (data.diaryPin) {
        localStorage.setItem("mindOasis_diaryPin", data.diaryPin);
      } else {
        localStorage.removeItem("mindOasis_diaryPin");
      }
      if (data.singleTask) {
        localStorage.setItem("mindOasis_singleTask", JSON.stringify(data.singleTask));
      }
    } else {
      await pushAllDataToCloud();
    }
  } catch (err) {
    console.warn("Firestore 讀取狀態：", err.message);
  }
}

async function pushAllDataToCloud() {
  if (!currentUser) return;
  try {
    const payload = {
      diaries: JSON.parse(localStorage.getItem("mindOasis_diaries") || "[]"),
      savedQuotes: JSON.parse(localStorage.getItem("mindOasis_savedQuotes") || "[]"),
      futureLetters: JSON.parse(localStorage.getItem("mindOasis_futureLetters") || "[]"),
      diaryPin: localStorage.getItem("mindOasis_diaryPin") || "",
      singleTask: JSON.parse(localStorage.getItem("mindOasis_singleTask") || "null"),
      updatedAt: new Date().toISOString()
    };
    await setDoc(doc(db, "users", currentUser.uid), payload, { merge: true });
  } catch (err) {
    console.warn("Firestore 寫入狀態：", err.message);
  }
}

// ==========================================
// 登入 / 註冊介面控制（含兩次確認密碼驗證）
// ==========================================
const authGateScreen = document.getElementById("auth-gate-screen");
const mainAppShell = document.getElementById("main-app-shell");
const tabLoginMode = document.getElementById("tab-login-mode");
const tabRegisterMode = document.getElementById("tab-register-mode");
const authNameField = document.getElementById("auth-name-field");
const authConfirmField = document.getElementById("auth-confirm-field");
const authDisplayNameInput = document.getElementById("auth-display-name");
const authEmailInput = document.getElementById("auth-email");
const authPasswordInput = document.getElementById("auth-password");
const authPasswordConfirmInput = document.getElementById("auth-password-confirm");
const authForm = document.getElementById("auth-form");
const authSubmitBtn = document.getElementById("auth-submit-btn");
const authErrorMsg = document.getElementById("auth-error-msg");
const userNameBadge = document.getElementById("user-name-badge");
const logoutBtn = document.getElementById("logout-btn");

let isRegisterMode = false;

function setAuthMode(register) {
  isRegisterMode = register;
  if (tabLoginMode) tabLoginMode.classList.toggle("active", !register);
  if (tabRegisterMode) tabRegisterMode.classList.toggle("active", register);
  if (authNameField) authNameField.classList.toggle("hidden", !register);
  if (authConfirmField) authConfirmField.classList.toggle("hidden", !register);
  if (authPasswordConfirmInput) authPasswordConfirmInput.required = register;
  if (authSubmitBtn) authSubmitBtn.textContent = register ? "建立專屬綠洲帳號" : "進入心靈綠洲";
  if (authErrorMsg) authErrorMsg.classList.add("hidden");
}

if (tabLoginMode) tabLoginMode.addEventListener("click", () => setAuthMode(false));
if (tabRegisterMode) tabRegisterMode.addEventListener("click", () => setAuthMode(true));

function translateFirebaseAuthError(code) {
  const map = {
    "auth/configuration-not-found": "尚未在 Firebase Console 啟用 Authentication 電子郵件登入服務，請先至後台「安全性 → Authentication」開啟。",
    "auth/invalid-email": "電子郵件格式不正確，請重新檢查。",
    "auth/user-not-found": "找不到這個帳號，請先切換到「註冊新空間」建立帳號。",
    "auth/wrong-password": "密碼不正確，請再試一次。",
    "auth/invalid-credential": "帳號或密碼不正確，請重新確認。",
    "auth/email-already-in-use": "這個電子郵件已經註冊過了，請直接登入。",
    "auth/weak-password": "密碼強度不足，請設定至少 6 個字元。",
    "auth/too-many-requests": "嘗試次數過多，請稍候一分鐘再試。"
  };
  return map[code] || `驗證發生錯誤（${code}）`;
}

if (authForm) {
  authForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = authEmailInput.value.trim();
    const password = authPasswordInput.value;
    const confirmPwd = authPasswordConfirmInput ? authPasswordConfirmInput.value : "";
    const nickname = authDisplayNameInput.value.trim();

    if (authErrorMsg) authErrorMsg.classList.add("hidden");

    if (isRegisterMode && password !== confirmPwd) {
      if (authErrorMsg) {
        authErrorMsg.textContent = "兩次輸入的密碼不一致，請重新確認。";
        authErrorMsg.classList.remove("hidden");
      }
      return;
    }

    authSubmitBtn.disabled = true;
    authSubmitBtn.textContent = isRegisterMode ? "正在建立空間..." : "正在驗證身分...";

    try {
      if (isRegisterMode) {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        if (nickname) {
          await updateProfile(cred.user, { displayName: nickname });
        }
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
      authForm.reset();
    } catch (err) {
      if (authErrorMsg) {
        authErrorMsg.textContent = translateFirebaseAuthError(err.code);
        authErrorMsg.classList.remove("hidden");
      }
    } finally {
      authSubmitBtn.disabled = false;
      authSubmitBtn.textContent = isRegisterMode ? "建立專屬綠洲帳號" : "進入心靈綠洲";
    }
  });
}

if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    if (!confirm("確定要登出目前帳號嗎？")) return;
    await signOut(auth);
  });
}

onAuthStateChanged(auth, async (user) => {
  currentUser = user;
  if (user) {
    const labelName = user.displayName || (user.email ? user.email.split("@")[0] : "旅人");
    if (userNameBadge) userNameBadge.textContent = labelName;

    await syncUserDataFromCloud(user.uid);

    if (authGateScreen) authGateScreen.classList.add("hidden");
    if (mainAppShell) mainAppShell.classList.remove("hidden");

    renderDailyTask();
    renderHomeMemories();
    renderHomeFutureLetterBanner();
    renderCalendar();
    updateDayView();
    updateQuoteBookmarkBtnUI();
  } else {
    diarySessionUnlocked = false;
    if (mainAppShell) mainAppShell.classList.add("hidden");
    if (authGateScreen) authGateScreen.classList.remove("hidden");
  }
});

// ==========================================
// 頁面切換與各分頁初始化聯動
// ==========================================
let diarySessionUnlocked = false;

function switchRelaxTab(tabName) {
  const panels = {
    art: document.getElementById("relax-art-panel"),
    sound: document.getElementById("relax-sound-panel"),
    pomodoro: document.getElementById("relax-pomodoro-panel"),
    squishy: document.getElementById("relax-squishy-panel")
  };

  document.querySelectorAll(".relax-tab").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.relaxTarget === tabName);
  });

  Object.entries(panels).forEach(([key, el]) => {
    if (el) el.classList.toggle("hidden", key !== tabName);
  });

  if (tabName === "squishy") {
    showSquishyLobby();
  }
}

document.querySelectorAll(".relax-tab").forEach(btn => {
  btn.addEventListener("click", () => switchRelaxTab(btn.dataset.relaxTarget));
});

window.navigateTo = function(targetId, relaxTab = null) {
  if (targetId !== "checkin") {
    diarySessionUnlocked = false;
  }

  document.querySelectorAll(".page").forEach(page => page.classList.remove("active"));
  const targetPage = document.getElementById(targetId);
  if (targetPage) targetPage.classList.add("active");

  document.querySelectorAll(".nav-item").forEach(nav => {
    nav.classList.toggle("active", nav.dataset.go === targetId);
  });

  if (targetId === "home") {
    renderHomeMemories();
    updateQuoteBookmarkBtnUI();
    renderHomeFutureLetterBanner();
  }

  if (targetId === "checkin") {
    checkDiaryLockState();
  }

  if (targetId === "relax-corner" && relaxTab) {
    switchRelaxTab(relaxTab);
  }

  if (targetId === "dashboard") {
    renderStressDashboard();
    renderPinSettingsUI();
    renderFutureLetters();
    renderBookmarksPanel();
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
};

document.querySelectorAll("[data-go]").forEach(el => {
  el.addEventListener("click", () => {
    window.navigateTo(el.dataset.go, el.dataset.relaxTab || null);
  });
});

const slider = document.getElementById("stress-slider");
const stressVal = document.getElementById("stress-val");
if (slider && stressVal) {
  slider.addEventListener("input", () => {
    stressVal.textContent = slider.value;
  });
}

const now = new Date();
const hour = now.getHours();
const greetingEl = document.getElementById("greeting-text");
if (greetingEl) {
  if (hour < 12) greetingEl.textContent = "早安，新的一天慢慢來就好";
  else if (hour < 18) greetingEl.textContent = "午安，忙累了就進來喘口氣吧";
  else greetingEl.textContent = "晚安，辛苦了一整天，把煩惱交給我吧";
}

const dateStr = now.toLocaleDateString("zh-TW", { month: "long", day: "numeric", weekday: "short" });
const topDate = document.getElementById("today-date");
if (topDate) topDate.textContent = dateStr;

function getLocalDateKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function escapeHTML(str) {
  return String(str).replace(/[&<>"']/g, m => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
  }[m]));
}

// ==========================================
// 首頁 1：頂部橫幅內嵌「一日一鼓勵」＋ 收藏語錄
// ==========================================
const DAILY_QUOTES = [
  { text: "你不需要隨時都保持發光，偶爾當一顆安靜休息的星星也很好。", tag: "自我接納" },
  { text: "把今天沒做完的事交給明天的自己吧，現在的你已經很努力了。", tag: "溫柔放手" },
  { text: "情緒像天氣一樣會流動，允許烏雲經過，不代表你不夠堅強。", tag: "正念覺察" },
  { text: "哪怕今天只完成了一件微不足道的小事，也值得為自己鼓掌。", tag: "微小成就" },
  { text: "別拿別人的高光時刻，來對比自己正在默默扎根的日子。", tag: "步調練習" },
  { text: "深呼吸一次，把肩膀放下來，你現在身處的地方是安全的。", tag: "身體安頓" },
  { text: "覺得累的時候就停下來喝口水，休息不是偷懶，是為了走更遠的路。", tag: "能量補給" },
  { text: "你值得被溫柔對待，尤其是被你自己溫柔對待。", tag: "自我慈悲" },
  { text: "焦慮只是大腦在提醒你「你在乎這件事」，深呼吸，我們一步一步來。", tag: "認知轉念" },
  { text: "即使步伐很慢，只要方向是照顧自己，每一寸前進都算數。", tag: "日常肯定" }
];

const quoteTextEl = document.getElementById("daily-encouragement-text");
const quoteTagEl = document.getElementById("daily-encouragement-tag");
const refreshQuoteBtn = document.getElementById("refresh-daily-quote-btn");
const bookmarkQuoteBtn = document.getElementById("bookmark-quote-btn");

const daySeed = Math.floor(Date.now() / 86400000);
let currentQuoteIdx = daySeed % DAILY_QUOTES.length;

function getSavedQuotes() {
  return JSON.parse(localStorage.getItem("mindOasis_savedQuotes") || "[]");
}

function updateQuoteBookmarkBtnUI() {
  if (!bookmarkQuoteBtn) return;
  const current = DAILY_QUOTES[currentQuoteIdx];
  const saved = getSavedQuotes();
  const isSaved = saved.some(q => q.text === current.text);
  const labelSpan = bookmarkQuoteBtn.querySelector("span");
  bookmarkQuoteBtn.classList.toggle("is-saved", isSaved);
  if (labelSpan) labelSpan.textContent = isSaved ? "已收藏" : "收藏";
}

function renderDailyQuote() {
  if (!quoteTextEl) return;
  const item = DAILY_QUOTES[currentQuoteIdx];
  quoteTextEl.textContent = item.text;
  if (quoteTagEl) quoteTagEl.textContent = `每日鼓勵 · ${item.tag}`;
  updateQuoteBookmarkBtnUI();
}

if (refreshQuoteBtn) {
  refreshQuoteBtn.addEventListener("click", () => {
    currentQuoteIdx = (currentQuoteIdx + 1) % DAILY_QUOTES.length;
    renderDailyQuote();
  });
}

if (bookmarkQuoteBtn) {
  bookmarkQuoteBtn.addEventListener("click", () => {
    const current = DAILY_QUOTES[currentQuoteIdx];
    let saved = getSavedQuotes();
    const existsIdx = saved.findIndex(q => q.text === current.text);
    if (existsIdx !== -1) {
      saved.splice(existsIdx, 1);
    } else {
      saved.unshift({
        id: Date.now(),
        text: current.text,
        tag: current.tag,
        savedDate: getLocalDateKey(new Date())
      });
    }
    localStorage.setItem("mindOasis_savedQuotes", JSON.stringify(saved));
    updateQuoteBookmarkBtnUI();
    pushAllDataToCloud();
  });
}

renderDailyQuote();

// ==========================================
// 首頁 2：每日溫柔小任務（一日 1 個任務 ＋ 可隨時換一個）
// ==========================================
const MICRO_TASK_POOL = [
  "慢慢喝完一杯溫開水，感受喉嚨與身體被滋潤",
  "離開螢幕，抬頭看看窗外或遠方景物 20 秒",
  "把不知不覺聳起的肩膀輕輕放下來，吐一口長氣",
  "伸展雙手與背部，給久坐的身體一點空間",
  "在心裡對今天辛苦的自己說一聲「你已經做得很好了」",
  "找一首喜歡的輕音樂，閉上眼睛靜靜聽完三分鐘",
  "整理桌面的一個小角落，讓視線清爽一點",
  "吃東西時放下手機，專心品嘗食物原本的味道",
  "到陽台或窗邊吹吹風，感受空氣流動的溫度",
  "今晚試著比平常提早 15 分鐘躺上床休息"
];

const tasksListEl = document.getElementById("daily-tasks-list");
const refreshTasksBtn = document.getElementById("refresh-tasks-btn");

function getDailyTaskState() {
  const todayKey = getLocalDateKey(new Date());
  const saved = JSON.parse(localStorage.getItem("mindOasis_singleTask") || "null");
  if (saved && saved.dateKey === todayKey && typeof saved.text === "string") {
    return saved;
  }
  const randomIdx = Math.floor(Math.random() * MICRO_TASK_POOL.length);
  const fresh = {
    dateKey: todayKey,
    text: MICRO_TASK_POOL[randomIdx],
    done: false
  };
  localStorage.setItem("mindOasis_singleTask", JSON.stringify(fresh));
  return fresh;
}

function renderDailyTask() {
  if (!tasksListEl) return;
  const task = getDailyTaskState();

  tasksListEl.innerHTML = `
    <label class="micro-task-item single ${task.done ? "completed" : ""}">
      <input type="checkbox" ${task.done ? "checked" : ""} onchange="toggleDailyTask()" />
      <span class="task-custom-check"></span>
      <span class="task-text">${escapeHTML(task.text)}</span>
      <span class="task-status-badge">${task.done ? "已完成" : "點擊完成"}</span>
    </label>
  `;
}

window.toggleDailyTask = function() {
  const task = getDailyTaskState();
  task.done = !task.done;
  localStorage.setItem("mindOasis_singleTask", JSON.stringify(task));
  renderDailyTask();
  pushAllDataToCloud();
};

if (refreshTasksBtn) {
  refreshTasksBtn.addEventListener("click", () => {
    const todayKey = getLocalDateKey(new Date());
    const current = getDailyTaskState();
    const candidates = MICRO_TASK_POOL.filter(t => t !== current.text);
    const nextText = candidates[Math.floor(Math.random() * candidates.length)];
    const fresh = {
      dateKey: todayKey,
      text: nextText,
      done: false
    };
    localStorage.setItem("mindOasis_singleTask", JSON.stringify(fresh));
    renderDailyTask();
    pushAllDataToCloud();
  });
}

renderDailyTask();

// ==========================================
// 獨立 AI 樹洞陪聊分頁
// ==========================================
const moodInput = document.getElementById("mood-input");
const chatHistoryEl = document.getElementById("ai-chat-history");
const followupInput = document.getElementById("chat-followup-input");
const sendFollowupBtn = document.getElementById("send-followup-btn");
const importLatestDiaryBtn = document.getElementById("import-latest-diary-btn");
const clearChatBtn = document.getElementById("clear-chat-btn");

let conversationHistory = [];
let selectedMoodTags = [];

const SYSTEM_INSTRUCTION = `
你是一位溫暖、具心理學素養的數位情緒陪伴者（結合認知行為療法 CBT 與正念引導），服務對象是台灣的大學生與年輕族群，請使用自然、溫柔、口語的繁體中文回覆（請勿使用 Emoji）。
對話原則：
1. 【先同理，絕不說教】：先接住對方的情緒，肯定他的感受合理，絕對不要用「你應該」、「往好處想」、「加油」等敷衍或說教語氣。
2. 【蘇格拉底式微提問】：每次回覆控制在 120～180 字內，精準點出他可能背負的壓力或自動化思考，並在結尾提出 1 個溫柔、低壓力的開放式小問題，引導他繼續探索或放鬆。
3. 【安全防呆】：若察覺使用者有自傷或嚴重危機傾向，請溫柔表達關心並附上台灣衛福部 1925 安心專線資訊。
`;

async function callGeminiAPI(contentsArray, requireJson = false) {
  const part1 = "AQ.Ab8RN6JEQIxsLbrhic4I0m";
  const part2 = "7tweHMCjWgPW38IOVdhByQqfDqkQ";
  const apiKey = part1 + part2;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`;
  const body = {
    systemInstruction: {
      parts: [{ text: SYSTEM_INSTRUCTION }]
    },
    contents: contentsArray,
    generationConfig: {
      temperature: 0.75,
      ...(requireJson ? { responseMimeType: "application/json" } : {})
    }
  };

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error?.message || `HTTP ${res.status}`);
  }

  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || "";
}

function getCurrentTimeStr() {
  return new Date().toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit" });
}

function appendBubble(role, text) {
  if (!chatHistoryEl) return;

  const row = document.createElement("div");
  row.className = `msg-row ${role}`;

  if (role === "ai") {
    row.innerHTML = `
      <div class="msg-avatar" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>
      </div>
      <div class="msg-content-col">
        <div class="chat-bubble ai"></div>
        <span class="msg-time">${getCurrentTimeStr()}</span>
      </div>
    `;
  } else {
    row.innerHTML = `
      <div class="msg-content-col">
        <div class="chat-bubble user"></div>
        <span class="msg-time">${getCurrentTimeStr()}</span>
      </div>
    `;
  }

  row.querySelector(".chat-bubble").textContent = text;
  chatHistoryEl.appendChild(row);
  chatHistoryEl.scrollTop = chatHistoryEl.scrollHeight;
}

function showTypingIndicator() {
  if (!chatHistoryEl) return;
  removeTypingIndicator();
  const row = document.createElement("div");
  row.id = "ai-typing-indicator";
  row.className = "msg-row ai";
  row.innerHTML = `
    <div class="msg-avatar" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>
    </div>
    <div class="chat-bubble ai typing-bubble">
      <span class="typing-dots"><i></i><i></i><i></i></span>
    </div>
  `;
  chatHistoryEl.appendChild(row);
  chatHistoryEl.scrollTop = chatHistoryEl.scrollHeight;
}

function removeTypingIndicator() {
  const el = document.getElementById("ai-typing-indicator");
  if (el) el.remove();
}

function resetChatWelcome() {
  if (!chatHistoryEl) return;
  chatHistoryEl.innerHTML = "";
  conversationHistory = [];
  appendBubble("ai", "嗨，歡迎來到安心樹洞。今天心裡有沒有什麼想找人說說、卻不知道怎麼對身邊朋友開口的事？我在這裡聽你說。");
}

resetChatWelcome();

async function sendChatMessage(customText = null) {
  const userText = (customText !== null ? customText : followupInput?.value || "").trim();
  if (!userText) return;

  checkSensitiveWords(userText);
  if (followupInput && customText === null) followupInput.value = "";
  appendBubble("user", userText);
  conversationHistory.push({ role: "user", parts: [{ text: userText }] });

  if (sendFollowupBtn) sendFollowupBtn.disabled = true;
  showTypingIndicator();

  try {
    const aiReply = await callGeminiAPI(conversationHistory, false);
    removeTypingIndicator();
    conversationHistory.push({ role: "model", parts: [{ text: aiReply }] });
    appendBubble("ai", aiReply);
  } catch (err) {
    removeTypingIndicator();
    appendBubble("ai", `連線發生一點小狀況（${err.message}），請稍後再試。`);
  } finally {
    if (sendFollowupBtn) sendFollowupBtn.disabled = false;
  }
}

async function discussDiaryWithAI(entry) {
  window.navigateTo("chat-page");
  if (!chatHistoryEl) return;

  chatHistoryEl.innerHTML = "";
  conversationHistory = [];
  checkSensitiveWords(entry.text);

  const tagsText = (entry.tags && entry.tags.length > 0) ? entry.tags.join("、") : "未標記";
  const userDisplay = `想跟你聊聊我 ${entry.dateKey} 的這篇日記（心情指數 ${entry.stress}/10，標籤：${tagsText}）：\n「${entry.text}」`;
  appendBubble("user", userDisplay);

  const structuredPrompt = `
使用者分享了一篇 ${entry.dateKey} 的情緒日記，今日心情指數為 ${entry.stress}/10（1分低落、10分晴朗輕盈），心情標籤為：【${tagsText}】，內容如下：
「${entry.text}」

請嚴格回傳以下 JSON 格式（不要加 Markdown 標記，且不要使用 Emoji）：
{
  "reply": "給使用者的溫暖同理與一個蘇格拉底式小提問",
  "artPrompts": [
    "根據這篇日記量身訂做的第一句正念繪畫引導語（25-40字）",
    "根據這篇日記量身訂做的第二句正念繪畫引導語（25-40字）"
  ]
}`;

  conversationHistory.push({ role: "user", parts: [{ text: structuredPrompt }] });

  if (sendFollowupBtn) sendFollowupBtn.disabled = true;
  showTypingIndicator();

  try {
    const rawText = await callGeminiAPI(conversationHistory, true);
    const parsed = JSON.parse(rawText);
    removeTypingIndicator();

    if (Array.isArray(parsed.artPrompts) && parsed.artPrompts.length > 0) {
      localStorage.setItem("mindOasis_aiArtGuides", JSON.stringify(parsed.artPrompts));
    }

    conversationHistory.push({ role: "model", parts: [{ text: parsed.reply }] });
    appendBubble("ai", parsed.reply);
  } catch (err) {
    removeTypingIndicator();
    appendBubble("ai", `連線發生一點小狀況（${err.message}），請稍後再試。`);
  } finally {
    if (sendFollowupBtn) sendFollowupBtn.disabled = false;
  }
}

window.discussDiaryById = function(id) {
  const target = getSavedDiaries().find(d => d.id === id);
  if (target) discussDiaryWithAI(target);
};

if (sendFollowupBtn && followupInput) {
  sendFollowupBtn.addEventListener("click", () => sendChatMessage());
  followupInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") sendChatMessage();
  });
}

document.querySelectorAll(".starter-chip").forEach(btn => {
  btn.addEventListener("click", () => {
    sendChatMessage(btn.dataset.starter);
  });
});

if (importLatestDiaryBtn) {
  importLatestDiaryBtn.addEventListener("click", () => {
    const diaries = getSavedDiaries();
    if (diaries.length === 0) {
      alert("目前還沒有儲存任何日記，也可以直接在下方輸入框跟樹洞聊天喔");
      return;
    }
    discussDiaryWithAI(diaries[0]);
  });
}

if (clearChatBtn) {
  clearChatBtn.addEventListener("click", resetChatWelcome);
}

// ==========================================
// 敏感字詞即時偵測
// ==========================================
const CRISIS_KEYWORDS = [
  "想死", "去死", "不想活", "活不下去", "自殺", "輕生", "割腕", "跳樓",
  "結束生命", "離開這個世界", "沒有意義", "撐不下去", "好想消失", "自我傷害", "自殘"
];
const diaryCrisisBanner = document.getElementById("crisis-support-banner");
const closeDiaryCrisisBtn = document.getElementById("close-crisis-btn");
const chatCrisisBanner = document.getElementById("chat-crisis-banner");
const closeChatCrisisBtn = document.getElementById("close-chat-crisis-btn");

function checkSensitiveWords(text) {
  if (!text) return;
  const hit = CRISIS_KEYWORDS.some(kw => text.includes(kw));
  if (hit) {
    if (diaryCrisisBanner) diaryCrisisBanner.classList.remove("hidden");
    if (chatCrisisBanner) chatCrisisBanner.classList.remove("hidden");
  }
}

if (moodInput) {
  moodInput.addEventListener("input", () => checkSensitiveWords(moodInput.value));
}
if (followupInput) {
  followupInput.addEventListener("input", () => checkSensitiveWords(followupInput.value));
}
if (closeDiaryCrisisBtn && diaryCrisisBanner) {
  closeDiaryCrisisBtn.addEventListener("click", () => diaryCrisisBanner.classList.add("hidden"));
}
if (closeChatCrisisBtn && chatCrisisBanner) {
  closeChatCrisisBtn.addEventListener("click", () => chatCrisisBanner.classList.add("hidden"));
}

// ==========================================
// 日記密碼鎖驗證邏輯
// ==========================================
const lockScreen = document.getElementById("diary-lock-screen");
const unlockedContent = document.getElementById("diary-unlocked-content");
const unlockInput = document.getElementById("diary-unlock-input");
const unlockBtn = document.getElementById("diary-unlock-btn");
const lockErrorMsg = document.getElementById("diary-lock-error");

function getDiaryPin() {
  return localStorage.getItem("mindOasis_diaryPin") || "";
}

function checkDiaryLockState() {
  const savedPin = getDiaryPin();
  if (!savedPin || diarySessionUnlocked) {
    if (lockScreen) lockScreen.classList.add("hidden");
    if (unlockedContent) unlockedContent.classList.remove("hidden");
    showCalendarView();
  } else {
    if (lockScreen) lockScreen.classList.remove("hidden");
    if (unlockedContent) unlockedContent.classList.add("hidden");
    if (unlockInput) {
      unlockInput.value = "";
      setTimeout(() => unlockInput.focus(), 80);
    }
    if (lockErrorMsg) lockErrorMsg.classList.add("hidden");
  }
}

function attemptUnlockDiary() {
  const savedPin = getDiaryPin();
  if (!unlockInput) return;
  if (unlockInput.value.trim() === savedPin) {
    diarySessionUnlocked = true;
    checkDiaryLockState();
  } else {
    if (lockErrorMsg) lockErrorMsg.classList.remove("hidden");
    unlockInput.value = "";
    unlockInput.focus();
  }
}

if (unlockBtn) unlockBtn.addEventListener("click", attemptUnlockDiary);
if (unlockInput) {
  unlockInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") attemptUnlockDiary();
  });
}

// ==========================================
// 多選情緒標籤互動
// ==========================================
const tagsContainer = document.getElementById("mood-tags-container");
const customMoodInput = document.getElementById("custom-mood-input");
const addMoodTagBtn = document.getElementById("add-mood-tag-btn");

function bindTagClick(btn) {
  btn.addEventListener("click", () => {
    const mood = btn.dataset.mood;
    btn.classList.toggle("selected");
    if (btn.classList.contains("selected")) {
      if (!selectedMoodTags.includes(mood)) selectedMoodTags.push(mood);
    } else {
      selectedMoodTags = selectedMoodTags.filter(m => m !== mood);
    }
  });
}

document.querySelectorAll(".mood-tag").forEach(bindTagClick);

function syncTagButtonsUI() {
  if (!tagsContainer) return;
  selectedMoodTags.forEach(tag => {
    const exists = Array.from(tagsContainer.querySelectorAll(".mood-tag"))
      .some(b => b.dataset.mood === tag);
    if (!exists) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mood-tag";
      btn.dataset.mood = tag;
      btn.textContent = tag;
      bindTagClick(btn);
      tagsContainer.appendChild(btn);
    }
  });

  tagsContainer.querySelectorAll(".mood-tag").forEach(btn => {
    btn.classList.toggle("selected", selectedMoodTags.includes(btn.dataset.mood));
  });
}

function handleAddCustomTag() {
  if (!customMoodInput || !tagsContainer) return;
  const raw = customMoodInput.value.trim().replace(/^#/, "");
  if (!raw) return;

  const existing = Array.from(tagsContainer.querySelectorAll(".mood-tag"))
    .find(b => b.dataset.mood === raw);

  if (existing) {
    if (!existing.classList.contains("selected")) existing.click();
    customMoodInput.value = "";
    return;
  }

  const newBtn = document.createElement("button");
  newBtn.type = "button";
  newBtn.className = "mood-tag selected";
  newBtn.dataset.mood = raw;
  newBtn.textContent = raw;
  bindTagClick(newBtn);

  tagsContainer.appendChild(newBtn);
  selectedMoodTags.push(raw);
  customMoodInput.value = "";
}

if (addMoodTagBtn && customMoodInput) {
  addMoodTagBtn.addEventListener("click", handleAddCustomTag);
  customMoodInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAddCustomTag();
    }
  });
}

// ==========================================
// 多張日記照片上傳 ＋ 逐張選擇「是否加入首頁微光回憶」
// ==========================================
const MAX_PHOTOS_PER_ENTRY = 10;
const photoInput = document.getElementById("diary-photo-input");
const photoSection = document.getElementById("diary-photo-section");
const photoPreviewGrid = document.getElementById("diary-photo-preview-grid");
let currentPhotoItems = [];

function normalizeEntryPhotos(item) {
  if (Array.isArray(item.photoItems)) {
    return item.photoItems.map(p => ({ src: p.src, inMemory: Boolean(p.inMemory) }));
  }
  if (Array.isArray(item.photos)) {
    return item.photos.map(src => ({ src, inMemory: Boolean(item.showOnHome) }));
  }
  if (item.photo) {
    return [{ src: item.photo, inMemory: Boolean(item.showOnHome) }];
  }
  return [];
}

function renderPhotoPreviews() {
  if (!photoPreviewGrid || !photoSection) return;
  if (currentPhotoItems.length === 0) {
    photoPreviewGrid.innerHTML = "";
    photoSection.classList.add("hidden");
    if (photoInput) photoInput.value = "";
    return;
  }

  photoSection.classList.remove("hidden");
  photoPreviewGrid.innerHTML = currentPhotoItems.map((p, idx) => `
    <div class="photo-thumb-card ${p.inMemory ? "is-pinned" : ""}">
      <div class="photo-thumb-item">
        <img src="${p.src}" alt="照片 ${idx + 1}" />
        <button type="button" class="remove-photo-btn" onclick="removePhotoAt(${idx})" title="移除這張照片">✕</button>
      </div>
      <button type="button" class="toggle-memory-btn ${p.inMemory ? "active" : ""}" onclick="togglePhotoMemoryAt(${idx})">
        ${p.inMemory ? "已加入微光回憶" : "＋ 加入微光回憶"}
      </button>
    </div>
  `).join("");
}

window.togglePhotoMemoryAt = function(index) {
  if (currentPhotoItems[index]) {
    currentPhotoItems[index].inMemory = !currentPhotoItems[index].inMemory;
    renderPhotoPreviews();
  }
};

window.removePhotoAt = function(index) {
  currentPhotoItems.splice(index, 1);
  renderPhotoPreviews();
};

function compressImageFile(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const maxW = 480;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.65));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

if (photoInput) {
  photoInput.addEventListener("change", async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const remainingSlots = Math.max(0, MAX_PHOTOS_PER_ENTRY - currentPhotoItems.length);
    if (remainingSlots === 0) {
      alert(`單篇日記最多可放 ${MAX_PHOTOS_PER_ENTRY} 張照片喔`);
      photoInput.value = "";
      return;
    }

    if (files.length > remainingSlots) {
      alert(`最多還能再加入 ${remainingSlots} 張照片，已自動為你選取前 ${remainingSlots} 張。`);
    }

    const filesToProcess = files.slice(0, remainingSlots);
    const compressedList = await Promise.all(filesToProcess.map(compressImageFile));
    compressedList.forEach(src => {
      currentPhotoItems.push({ src, inMemory: false });
    });
    renderPhotoPreviews();
    photoInput.value = "";
  });
}

// ==========================================
// 兩段式日記切換 ＋ 收藏日記功能 ＋ 雲端同步
// ==========================================
const diaryCalendarView = document.getElementById("diary-calendar-view");
const diaryEditorWrapper = document.getElementById("diary-editor-wrapper");
const editorModeTitle = document.getElementById("editor-mode-title");
const backToCalendarBtn = document.getElementById("back-to-calendar-btn");

const saveDiaryBtn = document.getElementById("save-diary-btn");
const diaryListEl = document.getElementById("diary-list");
const selectedDayHeading = document.getElementById("selected-day-heading");
const openNewDiaryBtn = document.getElementById("open-new-diary-btn");
const editModeBar = document.getElementById("edit-mode-bar");
const cancelEditBtn = document.getElementById("cancel-edit-btn");
const diaryDateLabel = document.getElementById("diary-date-label");

function formatReadableDate(dateKey) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dateObj = new Date(y, m - 1, d);
  return dateObj.toLocaleDateString("zh-TW", { year: "numeric", month: "long", day: "numeric", weekday: "short" });
}

let editingDiaryId = null;
let calYear = new Date().getFullYear();
let calMonth = new Date().getMonth();
let selectedDateKey = getLocalDateKey(new Date());

function getSavedDiaries() {
  return JSON.parse(localStorage.getItem("mindOasis_diaries") || "[]");
}

function resetEditorFields() {
  editingDiaryId = null;
  if (editModeBar) editModeBar.classList.add("hidden");
  if (saveDiaryBtn) saveDiaryBtn.textContent = "儲存這篇日記";
  if (moodInput) moodInput.value = "";
  if (slider && stressVal) {
    slider.value = 7;
    stressVal.textContent = "7";
  }
  selectedMoodTags = [];
  syncTagButtonsUI();
  currentPhotoItems = [];
  renderPhotoPreviews();
}

function showCalendarView() {
  resetEditorFields();
  if (diaryCalendarView) diaryCalendarView.classList.remove("hidden");
  if (diaryEditorWrapper) diaryEditorWrapper.classList.add("hidden");
  renderCalendar();
  updateDayView();
  renderHomeMemories();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function showEditorView(isEdit = false) {
  const readable = formatReadableDate(selectedDateKey);
  if (diaryDateLabel) diaryDateLabel.textContent = readable;
  if (editorModeTitle) {
    editorModeTitle.textContent = isEdit ? `編輯日記（${readable}）` : `新增日記（${readable}）`;
  }
  if (diaryCalendarView) diaryCalendarView.classList.add("hidden");
  if (diaryEditorWrapper) diaryEditorWrapper.classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

if (backToCalendarBtn) {
  backToCalendarBtn.addEventListener("click", showCalendarView);
}

if (cancelEditBtn) {
  cancelEditBtn.addEventListener("click", showCalendarView);
}

if (openNewDiaryBtn) {
  openNewDiaryBtn.addEventListener("click", () => {
    resetEditorFields();
    showEditorView(false);
  });
}

window.toggleBookmarkDiary = function(id) {
  const diaries = getSavedDiaries();
  const target = diaries.find(d => d.id === id);
  if (!target) return;
  target.bookmarked = !target.bookmarked;
  localStorage.setItem("mindOasis_diaries", JSON.stringify(diaries));
  updateDayView();
  renderBookmarksPanel();
  pushAllDataToCloud();
};

window.editDiary = function(id) {
  const target = getSavedDiaries().find(d => d.id === id);
  if (!target) return;

  editingDiaryId = id;
  if (moodInput) moodInput.value = target.text === "（今日僅記錄心情標籤）" ? "" : target.text;
  if (slider && stressVal) {
    slider.value = target.stress || 7;
    stressVal.textContent = slider.value;
  }
  selectedMoodTags = Array.isArray(target.tags) ? [...target.tags] : [];
  syncTagButtonsUI();
  currentPhotoItems = normalizeEntryPhotos(target);
  renderPhotoPreviews();

  if (editModeBar) editModeBar.classList.remove("hidden");
  if (saveDiaryBtn) saveDiaryBtn.textContent = "儲存修改內容";
  showEditorView(true);
};

window.deleteDiary = function(id) {
  if (!confirm("確定要刪除這篇日記嗎？")) return;
  const updated = getSavedDiaries().filter(d => d.id !== id);
  localStorage.setItem("mindOasis_diaries", JSON.stringify(updated));
  renderCalendar();
  updateDayView();
  renderHomeMemories();
  renderBookmarksPanel();
  pushAllDataToCloud();
};

function updateDayView() {
  const readable = formatReadableDate(selectedDateKey);
  const banner = document.getElementById("cal-selected-banner");
  if (banner) banner.textContent = `已選取：${readable}`;
  if (selectedDayHeading) selectedDayHeading.textContent = `${readable} 的紀錄`;

  const dayDiaries = getSavedDiaries().filter(d => d.dateKey === selectedDateKey);

  if (!diaryListEl) return;

  if (dayDiaries.length > 0) {
    diaryListEl.innerHTML = dayDiaries.map(item => {
      const tagsHTML = (item.tags && item.tags.length > 0)
        ? `<div class="entry-tags-row">${item.tags.map(t => `<span class="entry-mood-badge">${escapeHTML(t)}</span>`).join("")}</div>`
        : "";
      const photoList = normalizeEntryPhotos(item);
      const photosHTML = photoList.length > 0
        ? `<div class="entry-photos-grid">${photoList.map(p => `
            <div class="entry-photo-wrap">
              <img src="${p.src}" class="entry-photo" alt="日記照片" />
              ${p.inMemory ? '<span class="photo-corner-tag">微光回憶</span>' : ""}
            </div>
          `).join("")}</div>`
        : "";

      return `
        <div class="diary-entry-card">
          <div class="diary-entry-header">
            <span>紀錄時間 ${escapeHTML(item.timeOnly || item.date)}</span>
            <div>
              <span class="diary-stress-tag">心情指數 ${item.stress}/10</span>
              <button type="button" class="diary-edit-btn ${item.bookmarked ? "bookmarked" : ""}" onclick="toggleBookmarkDiary(${item.id})">${item.bookmarked ? "已收藏" : "收藏"}</button>
              <button type="button" class="diary-edit-btn" onclick="discussDiaryById(${item.id})">請 AI 聊聊</button>
              <button type="button" class="diary-edit-btn" onclick="editDiary(${item.id})">編輯</button>
              <button type="button" class="diary-delete-btn" onclick="deleteDiary(${item.id})" title="刪除這篇">✕</button>
            </div>
          </div>
          ${tagsHTML}
          <p class="diary-entry-text">${escapeHTML(item.text)}</p>
          ${photosHTML}
        </div>
      `;
    }).join("");
  } else {
    diaryListEl.innerHTML = `
      <div class="empty-day-card">
        <p>這一天還沒有留下任何紀錄，想寫下此刻的心情或放張照片嗎？</p>
      </div>
    `;
  }
}

function renderCalendar() {
  const grid = document.getElementById("calendar-grid");
  const monthLabel = document.getElementById("cal-month-label");
  if (!grid || !monthLabel) return;

  monthLabel.textContent = `${calYear}年 ${calMonth + 1}月`;

  const diaries = getSavedDiaries();
  const byDateMap = {};
  diaries.forEach(d => {
    if (!d.dateKey) return;
    if (!byDateMap[d.dateKey]) byDateMap[d.dateKey] = [];
    byDateMap[d.dateKey].push(d);
  });

  const firstDay = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const todayKey = getLocalDateKey(new Date());

  let html = "";
  for (let i = 0; i < firstDay; i++) {
    html += `<div class="cal-cell empty"></div>`;
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const key = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const entries = byDateMap[key] || [];
    const hasEntry = entries.length > 0;
    const isSelected = selectedDateKey === key;
    const isToday = todayKey === key;

    let coverPhoto = "";
    for (const ent of entries) {
      const ps = normalizeEntryPhotos(ent);
      if (ps.length > 0) { coverPhoto = ps[0].src; break; }
    }
    const firstTag = entries[0]?.tags?.[0] || (hasEntry ? "已紀錄" : "");

    const bgStyle = coverPhoto
      ? `style="background-image: linear-gradient(rgba(0,0,0,0.22), rgba(0,0,0,0.45)), url('${coverPhoto}');"`
      : "";

    html += `
      <button type="button"
        class="cal-cell ${hasEntry ? "has-entry" : ""} ${coverPhoto ? "has-photo" : ""} ${isSelected ? "selected" : ""} ${isToday ? "is-today" : ""}"
        data-date="${key}" ${bgStyle}>
        <span class="cal-num">${day}</span>
        ${hasEntry ? `<span class="cal-badge">${escapeHTML(firstTag)}</span>` : ""}
      </button>
    `;
  }

  grid.innerHTML = html;

  grid.querySelectorAll(".cal-cell[data-date]").forEach(btn => {
    btn.addEventListener("click", () => {
      selectedDateKey = btn.dataset.date;
      renderCalendar();
      updateDayView();
    });
  });
}

const prevMonthBtn = document.getElementById("cal-prev-month");
const nextMonthBtn = document.getElementById("cal-next-month");
const todayBtn = document.getElementById("cal-today-btn");

if (prevMonthBtn) {
  prevMonthBtn.addEventListener("click", () => {
    calMonth--;
    if (calMonth < 0) { calMonth = 11; calYear--; }
    renderCalendar();
  });
}
if (nextMonthBtn) {
  nextMonthBtn.addEventListener("click", () => {
    calMonth++;
    if (calMonth > 11) { calMonth = 0; calYear++; }
    renderCalendar();
  });
}
if (todayBtn) {
  todayBtn.addEventListener("click", () => {
    const today = new Date();
    calYear = today.getFullYear();
    calMonth = today.getMonth();
    selectedDateKey = getLocalDateKey(today);
    renderCalendar();
    updateDayView();
  });
}

if (saveDiaryBtn && moodInput) {
  saveDiaryBtn.addEventListener("click", async () => {
    const text = moodInput.value.trim();
    const stress = slider ? Number(slider.value) : 7;
    if (!text && selectedMoodTags.length === 0 && currentPhotoItems.length === 0) {
      alert("先點選心情標籤、上傳照片或寫幾句話再儲存吧");
      return;
    }

    checkSensitiveWords(text);
    const diaries = getSavedDiaries();

    try {
      if (editingDiaryId) {
        const idx = diaries.findIndex(d => d.id === editingDiaryId);
        if (idx !== -1) {
          diaries[idx] = {
            ...diaries[idx],
            stress,
            tags: [...selectedMoodTags],
            text: text || "（今日僅記錄心情標籤）",
            photoItems: currentPhotoItems.map(p => ({ ...p })),
            photos: [],
            photo: ""
          };
        }
      } else {
        const nowObj = new Date();
        const timeOnly = nowObj.toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit" });
        const readableDate = formatReadableDate(selectedDateKey);

        diaries.unshift({
          id: Date.now(),
          dateKey: selectedDateKey,
          date: `${readableDate} ${timeOnly}`,
          timeOnly,
          stress,
          tags: [...selectedMoodTags],
          text: text || "（今日僅記錄心情標籤）",
          photoItems: currentPhotoItems.map(p => ({ ...p })),
          bookmarked: false
        });
      }

      localStorage.setItem("mindOasis_diaries", JSON.stringify(diaries));
      showCalendarView();
      await pushAllDataToCloud();
    } catch (err) {
      alert("儲存空間不足，請刪除幾張舊照片後再試一次。");
    }
  });
}

// ==========================================
// 首頁 3：大型生活微光照片回憶相框
// ==========================================
let homeMemoryIndex = 0;

function getHomePinnedMemories() {
  const diaries = getSavedDiaries();
  const list = [];
  diaries.forEach(entry => {
    const ps = normalizeEntryPhotos(entry);
    ps.forEach(p => {
      if (!p.inMemory) return;
      list.push({
        src: p.src,
        dateKey: entry.dateKey,
        mood: entry.tags?.[0] || "生活片段"
      });
    });
  });
  return list;
}

function renderHomeMemories() {
  const displayBox = document.getElementById("home-memory-display");
  const emptyBox = document.getElementById("home-memory-empty");
  const navBtns = document.getElementById("memory-nav-btns");
  const imgEl = document.getElementById("home-memory-img");
  const dateEl = document.getElementById("home-memory-date");
  const moodEl = document.getElementById("home-memory-mood");

  if (!displayBox || !emptyBox) return;

  const memories = getHomePinnedMemories();
  if (memories.length === 0) {
    displayBox.classList.add("hidden");
    emptyBox.classList.remove("hidden");
    if (navBtns) navBtns.classList.add("hidden");
    return;
  }

  if (homeMemoryIndex >= memories.length) homeMemoryIndex = 0;
  if (homeMemoryIndex < 0) homeMemoryIndex = memories.length - 1;

  const item = memories[homeMemoryIndex];
  emptyBox.classList.add("hidden");
  displayBox.classList.remove("hidden");
  if (navBtns) navBtns.classList.toggle("hidden", memories.length <= 1);

  if (imgEl) imgEl.src = item.src;
  if (dateEl) dateEl.textContent = item.dateKey;
  if (moodEl) moodEl.textContent = item.mood;
}

const prevMemBtn = document.getElementById("prev-memory-btn");
const nextMemBtn = document.getElementById("next-memory-btn");
const memClickArea = document.getElementById("home-memory-click-area");

if (prevMemBtn) {
  prevMemBtn.addEventListener("click", () => {
    homeMemoryIndex--;
    renderHomeMemories();
  });
}
if (nextMemBtn) {
  nextMemBtn.addEventListener("click", () => {
    homeMemoryIndex++;
    renderHomeMemories();
  });
}
if (memClickArea) {
  memClickArea.addEventListener("click", () => {
    const memories = getHomePinnedMemories();
    const target = memories[homeMemoryIndex];
    if (target && target.dateKey) {
      selectedDateKey = target.dateKey;
      const [y, m] = target.dateKey.split("-").map(Number);
      calYear = y;
      calMonth = m - 1;
    }
    window.navigateTo("checkin");
  });
}

// ==========================================
// 頁面 4：情緒足跡趨勢圖 ＋ 密碼設定 ＋ 未來慢遞信郵筒 ＋ 珍藏櫃
// ==========================================
function renderStressDashboard() {
  const canvas = document.getElementById("stress-chart");
  const summaryBadge = document.getElementById("stats-summary-badge");
  const tagsBar = document.getElementById("top-mood-tags-bar");
  if (!canvas) return;

  const diaries = getSavedDiaries();
  if (summaryBadge) summaryBadge.textContent = `共 ${diaries.length} 篇紀錄`;

  if (tagsBar) {
    const tagCounts = {};
    diaries.forEach(d => {
      (d.tags || []).forEach(t => {
        tagCounts[t] = (tagCounts[t] || 0) + 1;
      });
    });
    const sortedTags = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]).slice(0, 6);
    tagsBar.innerHTML = sortedTags.length > 0
      ? `<span class="stats-tags-label">近期常出現的情緒標籤：</span>` +
        sortedTags.map(([tag, cnt]) => `<span class="entry-mood-badge">${escapeHTML(tag)} (${cnt})</span>`).join("")
      : `<span class="stats-tags-label">累積幾篇日記後，這裡會自動統計你最常出現的心情標籤。</span>`;
  }

  const dpr = window.devicePixelRatio || 1;
  const width = canvas.parentElement ? canvas.parentElement.clientWidth - 36 : 680;
  const height = 220;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;

  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, width, height);

  const recent = [...diaries].slice(0, 10).reverse();
  if (recent.length === 0) {
    ctx.fillStyle = "#758276";
    ctx.font = '14px "Noto Sans TC", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("還沒有心情指數紀錄，去寫第一篇日記吧", width / 2, height / 2);
    return;
  }

  const padL = 38, padR = 24, padT = 24, padB = 34;
  const chartW = width - padL - padR;
  const chartH = height - padT - padB;

  ctx.strokeStyle = "#edf2ea";
  ctx.lineWidth = 1;
  ctx.font = '11px "Noto Sans TC", sans-serif';
  ctx.fillStyle = "#8b998c";
  ctx.textAlign = "right";

  [2, 5, 8, 10].forEach(val => {
    const y = padT + chartH - ((val - 1) / 9) * chartH;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(width - padR, y);
    ctx.stroke();
    ctx.fillText(String(val), padL - 8, y + 4);
  });

  const points = recent.map((item, idx) => {
    const x = recent.length === 1
      ? padL + chartW / 2
      : padL + (idx / (recent.length - 1)) * chartW;
    const score = Math.max(1, Math.min(10, Number(item.stress || 7)));
    const y = padT + chartH - ((score - 1) / 9) * chartH;
    return { x, y, score, label: (item.dateKey || "").slice(5) };
  });

  const grad = ctx.createLinearGradient(0, padT, 0, height - padB);
  grad.addColorStop(0, "rgba(107, 158, 91, 0.25)");
  grad.addColorStop(1, "rgba(107, 158, 91, 0.01)");

  ctx.beginPath();
  ctx.moveTo(points[0].x, height - padB);
  points.forEach(p => ctx.lineTo(p.x, p.y));
  ctx.lineTo(points[points.length - 1].x, height - padB);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.beginPath();
  points.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.strokeStyle = "#6b9e5b";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = "center";
  points.forEach(p => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#6b9e5b";
    ctx.stroke();

    ctx.fillStyle = "#354236";
    ctx.font = 'bold 11px "Noto Sans TC", sans-serif';
    ctx.fillText(String(p.score), p.x, p.y - 10);

    ctx.fillStyle = "#758276";
    ctx.font = '11px "Noto Sans TC", sans-serif';
    ctx.fillText(p.label, p.x, height - 10);
  });
}

// ---- 設定 A：日記密碼保護 ----
const newPinInput = document.getElementById("new-diary-pin-input");
const confirmPinInput = document.getElementById("confirm-diary-pin-input");
const savePinBtn = document.getElementById("save-diary-pin-btn");
const removePinBtn = document.getElementById("remove-diary-pin-btn");
const pinStatusBadge = document.getElementById("pin-status-badge");

function renderPinSettingsUI() {
  const currentPin = getDiaryPin();
  if (pinStatusBadge) {
    pinStatusBadge.textContent = currentPin ? "已啟用密碼保護" : "未設定密碼";
  }
  if (removePinBtn) {
    removePinBtn.classList.toggle("hidden", !currentPin);
  }
  if (newPinInput) {
    newPinInput.value = "";
    newPinInput.placeholder = currentPin ? "輸入新 4 位數字密碼" : "輸入 4 位數字密碼";
  }
  if (confirmPinInput) {
    confirmPinInput.value = "";
  }
}

if (savePinBtn && newPinInput && confirmPinInput) {
  savePinBtn.addEventListener("click", () => {
    const val = newPinInput.value.trim();
    const confirmVal = confirmPinInput.value.trim();
    if (!/^\d{4}$/.test(val)) {
      alert("請輸入剛好 4 位數的數字密碼（例如 1234）");
      return;
    }
    if (val !== confirmVal) {
      alert("兩次輸入的 4 位數密碼不一致，請重新確認！");
      confirmPinInput.value = "";
      confirmPinInput.focus();
      return;
    }
    localStorage.setItem("mindOasis_diaryPin", val);
    diarySessionUnlocked = true;
    renderPinSettingsUI();
    pushAllDataToCloud();
    alert("日記密碼已設定並同步至雲端！下次進入「日記」分頁時會需要輸入此密碼。");
  });
}

if (removePinBtn) {
  removePinBtn.addEventListener("click", () => {
    if (!confirm("確定要移除日記密碼保護嗎？")) return;
    localStorage.removeItem("mindOasis_diaryPin");
    renderPinSettingsUI();
    pushAllDataToCloud();
  });
}

// ---- 設定 B：給未來的慢遞信 ＋ 歷史信件郵筒 ----
const toggleLetterFormBtn = document.getElementById("toggle-letter-form-btn");
const futureComposer = document.getElementById("future-letter-composer");
const futureUnlockInput = document.getElementById("future-unlock-date");
const futureLetterInput = document.getElementById("future-letter-input");
const cancelLetterBtn = document.getElementById("cancel-letter-btn");
const sealLetterBtn = document.getElementById("seal-letter-btn");
const futureLettersListEl = document.getElementById("future-letters-list");

const toggleHistoryMailboxBtn = document.getElementById("toggle-history-mailbox-btn");
const historyMailboxLabel = document.getElementById("history-mailbox-label");
const pendingViewEl = document.getElementById("future-pending-view");
const historyMailboxViewEl = document.getElementById("future-history-mailbox-view");
const historyLettersListEl = document.getElementById("history-letters-list");
const backToPendingLettersBtn = document.getElementById("back-to-pending-letters-btn");

let isMailboxViewOpen = false;

function setMailboxView(showMailbox) {
  isMailboxViewOpen = showMailbox;
  if (pendingViewEl) pendingViewEl.classList.toggle("hidden", showMailbox);
  if (historyMailboxViewEl) historyMailboxViewEl.classList.toggle("hidden", !showMailbox);
  if (toggleHistoryMailboxBtn) toggleHistoryMailboxBtn.classList.toggle("active", showMailbox);
}

if (toggleHistoryMailboxBtn) {
  toggleHistoryMailboxBtn.addEventListener("click", () => {
    setMailboxView(!isMailboxViewOpen);
  });
}

if (backToPendingLettersBtn) {
  backToPendingLettersBtn.addEventListener("click", () => {
    setMailboxView(false);
  });
}

function getFutureLetters() {
  return JSON.parse(localStorage.getItem("mindOasis_futureLetters") || "[]");
}

if (toggleLetterFormBtn && futureComposer) {
  toggleLetterFormBtn.addEventListener("click", () => {
    setMailboxView(false);
    futureComposer.classList.toggle("hidden");
    if (!futureComposer.classList.contains("hidden") && futureUnlockInput && !futureUnlockInput.value) {
      const nextWeek = new Date(Date.now() + 7 * 86400000);
      futureUnlockInput.value = getLocalDateKey(nextWeek);
    }
  });
}

if (cancelLetterBtn && futureComposer) {
  cancelLetterBtn.addEventListener("click", () => futureComposer.classList.add("hidden"));
}

if (sealLetterBtn && futureLetterInput && futureUnlockInput) {
  sealLetterBtn.addEventListener("click", () => {
    const content = futureLetterInput.value.trim();
    const unlockDate = futureUnlockInput.value;
    if (!content) {
      alert("先寫幾句想對未來自己說的話吧");
      return;
    }
    if (!unlockDate) {
      alert("請選擇預計拆封的日期");
      return;
    }

    const letters = getFutureLetters();
    letters.unshift({
      id: Date.now(),
      createdDate: getLocalDateKey(new Date()),
      unlockDate,
      content,
      opened: false
    });

    localStorage.setItem("mindOasis_futureLetters", JSON.stringify(letters));
    futureLetterInput.value = "";
    futureComposer.classList.add("hidden");
    renderFutureLetters();
    renderHomeFutureLetterBanner();
    pushAllDataToCloud();
  });
}

window.openFutureLetter = function(id) {
  const letters = getFutureLetters();
  const target = letters.find(l => l.id === id);
  if (!target) return;
  target.opened = true;
  localStorage.setItem("mindOasis_futureLetters", JSON.stringify(letters));
  renderFutureLetters();
  renderHomeFutureLetterBanner();
  pushAllDataToCloud();
};

window.deleteFutureLetter = function(id) {
  if (!confirm("確定要移除這封未來信嗎？")) return;
  const updated = getFutureLetters().filter(l => l.id !== id);
  localStorage.setItem("mindOasis_futureLetters", JSON.stringify(updated));
  renderFutureLetters();
  renderHomeFutureLetterBanner();
  pushAllDataToCloud();
};

function renderFutureLetters() {
  const letters = getFutureLetters();
  const todayKey = getLocalDateKey(new Date());

  const pendingLetters = letters.filter(item => todayKey < item.unlockDate);
  const arrivedHistoryLetters = letters.filter(item => todayKey >= item.unlockDate);

  if (historyMailboxLabel) {
    historyMailboxLabel.textContent = `歷史信件 (${arrivedHistoryLetters.length})`;
  }

  if (futureLettersListEl) {
    if (pendingLetters.length === 0) {
      futureLettersListEl.innerHTML = `
        <div class="future-empty-hint">
          目前沒有正在等待寄達的未來信。點右上角「＋ 寫一封未來信」，把心意寄給未來的自己；已到期的信件都會自動收進「歷史信件」郵筒裡。
        </div>
      `;
    } else {
      futureLettersListEl.innerHTML = pendingLetters.map(item => {
        const diffDays = Math.max(1, Math.ceil((new Date(item.unlockDate) - new Date(todayKey)) / 86400000));
        return `
          <div class="capsule-item locked">
            <div class="capsule-top">
              <span class="capsule-status-tag">封印中 · 還有 ${diffDays} 天送達</span>
              <button type="button" class="diary-delete-btn" onclick="deleteFutureLetter(${item.id})" title="刪除">✕</button>
            </div>
            <p class="capsule-meta">寫於 ${escapeHTML(item.createdDate)}，將於 <strong>${escapeHTML(item.unlockDate)}</strong> 準時投遞至歷史信件郵筒</p>
          </div>
        `;
      }).join("");
    }
  }

  if (historyLettersListEl) {
    if (arrivedHistoryLetters.length === 0) {
      historyLettersListEl.innerHTML = `
        <div class="future-empty-hint">
          郵筒目前還是空的，等未來信到達收信日期後，就會自動投遞在這裡永久保存。
        </div>
      `;
    } else {
      historyLettersListEl.innerHTML = arrivedHistoryLetters.map(item => {
        if (!item.opened) {
          return `
            <div class="capsule-item ready">
              <div class="capsule-top">
                <span class="capsule-status-tag ready">已投遞至郵筒 · 尚未拆封</span>
                <button type="button" class="diary-delete-btn" onclick="deleteFutureLetter(${item.id})" title="刪除">✕</button>
              </div>
              <p class="capsule-meta">寫於 ${escapeHTML(item.createdDate)}（收信日：${escapeHTML(item.unlockDate)}）</p>
              <button type="button" class="primary-btn" style="padding: 0.36rem 0.9rem; font-size: 0.8rem; margin-top: 0.45rem;" onclick="openFutureLetter(${item.id})">拆開這封歷史信</button>
            </div>
          `;
        }

        return `
          <div class="capsule-item opened">
            <div class="capsule-top">
              <span class="capsule-status-tag">寫於 ${escapeHTML(item.createdDate)} · 收信日 ${escapeHTML(item.unlockDate)}</span>
              <button type="button" class="diary-delete-btn" onclick="deleteFutureLetter(${item.id})" title="刪除">✕</button>
            </div>
            <p class="capsule-letter-body">${escapeHTML(item.content)}</p>
          </div>
        `;
      }).join("");
    }
  }
}

// ==========================================
// 首頁：到期未來信「你有一封來自過去的信」信封方框控制
// ==========================================
let currentHomeArrivedLetterId = null;

function renderHomeFutureLetterBanner() {
  const box = document.getElementById("home-future-letter-box");
  const metaEl = document.getElementById("home-envelope-meta");
  const sheetEl = document.getElementById("home-envelope-letter-body");
  const contentEl = document.getElementById("home-envelope-content");
  const countHintEl = document.getElementById("home-envelope-count-hint");
  const openBtn = document.getElementById("home-open-envelope-btn");

  if (!box) return;

  const todayKey = getLocalDateKey(new Date());
  const arrivedUnopened = getFutureLetters().filter(
    item => todayKey >= item.unlockDate && !item.opened
  );

  if (arrivedUnopened.length === 0) {
    box.classList.add("hidden");
    currentHomeArrivedLetterId = null;
    return;
  }

  const target = arrivedUnopened[0];
  currentHomeArrivedLetterId = target.id;

  box.classList.remove("hidden");
  if (sheetEl) sheetEl.classList.add("hidden");
  if (openBtn) openBtn.classList.remove("hidden");

  if (metaEl) {
    metaEl.textContent = `寫於 ${target.createdDate}，準時在今天為你送達`;
  }
  if (contentEl) {
    contentEl.textContent = target.content;
  }
  if (countHintEl) {
    countHintEl.textContent = arrivedUnopened.length > 1
      ? `還有另外 ${arrivedUnopened.length - 1} 封信等待拆封`
      : "已自動保存於「足跡 → 歷史信件」郵筒";
  }
}

const homeOpenEnvelopeBtn = document.getElementById("home-open-envelope-btn");
const homeArchiveEnvelopeBtn = document.getElementById("home-archive-envelope-btn");

if (homeOpenEnvelopeBtn) {
  homeOpenEnvelopeBtn.addEventListener("click", () => {
    const sheetEl = document.getElementById("home-envelope-letter-body");
    if (sheetEl) sheetEl.classList.remove("hidden");
    homeOpenEnvelopeBtn.classList.add("hidden");
  });
}

if (homeArchiveEnvelopeBtn) {
  homeArchiveEnvelopeBtn.addEventListener("click", () => {
    if (!currentHomeArrivedLetterId) return;
    const letters = getFutureLetters();
    const target = letters.find(l => l.id === currentHomeArrivedLetterId);
    if (target) {
      target.opened = true;
      localStorage.setItem("mindOasis_futureLetters", JSON.stringify(letters));
      pushAllDataToCloud();
    }
    renderHomeFutureLetterBanner();
    renderFutureLetters();
  });
}

renderHomeFutureLetterBanner();

// ---- 設定 C：我的珍藏櫃 ----
document.querySelectorAll(".bm-tab").forEach(btn => {
  btn.addEventListener("click", () => {
    const target = btn.dataset.bmTarget;
    document.querySelectorAll(".bm-tab").forEach(b => b.classList.toggle("active", b === btn));
    const dPanel = document.getElementById("bookmarked-diaries-panel");
    const qPanel = document.getElementById("bookmarked-quotes-panel");
    if (dPanel) dPanel.classList.toggle("hidden", target !== "diaries");
    if (qPanel) qPanel.classList.toggle("hidden", target !== "quotes");
  });
});

window.removeSavedQuote = function(id) {
  const updated = getSavedQuotes().filter(q => q.id !== id);
  localStorage.setItem("mindOasis_savedQuotes", JSON.stringify(updated));
  renderBookmarksPanel();
  updateQuoteBookmarkBtnUI();
  pushAllDataToCloud();
};

function renderBookmarksPanel() {
  const dPanel = document.getElementById("bookmarked-diaries-panel");
  const qPanel = document.getElementById("bookmarked-quotes-panel");

  if (dPanel) {
    const bookmarkedDiaries = getSavedDiaries().filter(d => d.bookmarked);
    if (bookmarkedDiaries.length === 0) {
      dPanel.innerHTML = `<div class="future-empty-hint">還沒有收藏任何日記。在日記紀錄卡片上點「收藏」，就能在這裡隨時回顧。</div>`;
    } else {
      dPanel.innerHTML = bookmarkedDiaries.map(d => `
        <div class="capsule-item opened">
          <div class="capsule-top">
            <span class="capsule-status-tag">${escapeHTML(d.dateKey)} · 心情指數 ${d.stress}/10</span>
            <button type="button" class="diary-edit-btn" onclick="toggleBookmarkDiary(${d.id})">取消收藏</button>
          </div>
          <p class="capsule-letter-body">${escapeHTML(d.text)}</p>
        </div>
      `).join("");
    }
  }

  if (qPanel) {
    const savedQuotes = getSavedQuotes();
    if (savedQuotes.length === 0) {
      qPanel.innerHTML = `<div class="future-empty-hint">還沒有收藏任何每日鼓勵。在首頁橫幅右上角點「收藏」，就會收進這裡。</div>`;
    } else {
      qPanel.innerHTML = savedQuotes.map(q => `
        <div class="capsule-item opened">
          <div class="capsule-top">
            <span class="capsule-status-tag">${escapeHTML(q.tag)} · 收藏於 ${escapeHTML(q.savedDate)}</span>
            <button type="button" class="diary-delete-btn" onclick="removeSavedQuote(${q.id})" title="移除">✕</button>
          </div>
          <p class="capsule-letter-body">「${escapeHTML(q.text)}」</p>
        </div>
      `).join("");
    }
  }
}

// ==========================================
// 舒壓角落：Web Audio API 療癒聲景混音器 ＋ 冥想番茄鐘
// ==========================================
(function initSoundAndPomodoro() {
  const container = document.getElementById("sound-controls");
  if (!container) return;

  let audioCtx = null;
  let chordInterval = null;
  let chordStep = 0;

  const tracks = {
    rain: {
      name: "屋簷細雨",
      desc: "低頻濾波柔和雨聲，隔絕外界干擾",
      volume: 0,
      gainNode: null,
      initialized: false
    },
    wind: {
      name: "林間微風",
      desc: "緩慢呼吸起伏的粉紅噪聲風聲",
      volume: 0,
      gainNode: null,
      initialized: false
    },
    chords: {
      name: "暖木吉他和弦",
      desc: "Fmaj7 – Em7 – Dm7 – Cmaj7 循環療癒分解和弦",
      volume: 0,
      gainNode: null,
      initialized: false
    },
    binaural: {
      name: "Alpha 放鬆腦波（432Hz）",
      desc: "雙耳 10Hz 溫柔低頻共振，幫助大腦慢下來",
      volume: 0,
      gainNode: null,
      initialized: false
    }
  };

  function ensureAudioContext() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state !== "running") {
      audioCtx.resume();
    }
    try {
      const unlockBuf = audioCtx.createBuffer(1, 1, 22050);
      const unlockSrc = audioCtx.createBufferSource();
      unlockSrc.buffer = unlockBuf;
      unlockSrc.connect(audioCtx.destination);
      unlockSrc.start(0);
    } catch (e) {}
  }

  document.addEventListener("pointerdown", () => {
    if (audioCtx && audioCtx.state !== "running") {
      audioCtx.resume();
    }
  }, { passive: true });

  function createNoiseBuffer(seconds = 4, isPink = false) {
    const bufferSize = audioCtx.sampleRate * seconds;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;

    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      if (isPink) {
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
        b6 = white * 0.115926;
      } else {
        data[i] = white * 0.35;
      }
    }
    return buffer;
  }

  function setupTrackNodes(key) {
    const t = tracks[key];
    if (t.initialized) return;

    const masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(0, audioCtx.currentTime);
    masterGain.connect(audioCtx.destination);
    t.gainNode = masterGain;

    if (key === "rain") {
      const src = audioCtx.createBufferSource();
      src.buffer = createNoiseBuffer(4, false);
      src.loop = true;

      const filter = audioCtx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 1100;

      src.connect(filter);
      filter.connect(masterGain);
      src.start(0);
    } else if (key === "wind") {
      const src = audioCtx.createBufferSource();
      src.buffer = createNoiseBuffer(4, true);
      src.loop = true;

      const filter = audioCtx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 400;
      filter.Q.value = 1.2;

      const lfo = audioCtx.createOscillator();
      const lfoGain = audioCtx.createGain();
      lfo.frequency.value = 0.14;
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      src.connect(filter);
      filter.connect(masterGain);
      src.start(0);
      lfo.start(0);
    } else if (key === "chords") {
      const progressions = [
        [174.61, 220.00, 261.63, 329.63],
        [164.81, 196.00, 246.94, 293.66],
        [146.83, 174.61, 220.00, 261.63],
        [130.81, 196.00, 246.94, 329.63]
      ];

      const playChord = () => {
        if (!audioCtx || tracks.chords.volume <= 0.01) return;
        const notes = progressions[chordStep % progressions.length];
        chordStep++;

        notes.forEach((freq, idx) => {
          const startTime = audioCtx.currentTime + idx * 0.16;
          const osc = audioCtx.createOscillator();
          const noteGain = audioCtx.createGain();

          osc.type = "triangle";
          osc.frequency.setValueAtTime(freq, startTime);

          noteGain.gain.setValueAtTime(0.0001, startTime);
          noteGain.gain.linearRampToValueAtTime(0.18, startTime + 0.3);
          noteGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 3.8);

          osc.connect(noteGain);
          noteGain.connect(masterGain);

          osc.start(startTime);
          osc.stop(startTime + 3.9);
        });
      };

      playChord();
      chordInterval = setInterval(playChord, 4000);
    } else if (key === "binaural") {
      const merger = audioCtx.createChannelMerger(2);
      const leftOsc = audioCtx.createOscillator();
      const rightOsc = audioCtx.createOscillator();
      const subGain = audioCtx.createGain();
      subGain.gain.value = 0.18;

      leftOsc.type = "sine";
      rightOsc.type = "sine";
      leftOsc.frequency.value = 216;
      rightOsc.frequency.value = 226;

      leftOsc.connect(merger, 0, 0);
      rightOsc.connect(merger, 0, 1);
      merger.connect(subGain);
      subGain.connect(masterGain);

      leftOsc.start(0);
      rightOsc.start(0);
    }

    t.initialized = true;
  }

  function updatePlayingIndicator() {
    const dot = document.getElementById("sound-playing-dot");
    const anyPlaying = Object.values(tracks).some(t => t.volume > 0);
    if (dot) dot.classList.toggle("hidden", !anyPlaying);
  }

  function setTrackVolume(key, val, fadeTime = 0.08) {
    const num = Math.max(0, Math.min(1, Number(val)));
    if (num > 0) {
      ensureAudioContext();
      setupTrackNodes(key);
    }
    tracks[key].volume = num;
    if (tracks[key].gainNode && audioCtx) {
      tracks[key].gainNode.gain.cancelScheduledValues(audioCtx.currentTime);
      tracks[key].gainNode.gain.setTargetAtTime(num, audioCtx.currentTime, fadeTime);
    }

    const sliderEl = document.getElementById(`sound-slider-${key}`);
    const pctEl = document.getElementById(`sound-pct-${key}`);
    const cardEl = document.getElementById(`sound-card-${key}`);
    if (sliderEl) sliderEl.value = Math.round(num * 100);
    if (pctEl) pctEl.textContent = `${Math.round(num * 100)}%`;
    if (cardEl) cardEl.classList.toggle("active", num > 0);

    updatePlayingIndicator();
  }

  function ringSingingBowl() {
    ensureAudioContext();
    const nowT = audioCtx.currentTime;
    const freqs = [528, 1056, 1584];
    const gains = [0.22, 0.08, 0.03];

    freqs.forEach((f, i) => {
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, nowT);

      g.gain.setValueAtTime(0.0001, nowT);
      g.gain.linearRampToValueAtTime(gains[i], nowT + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, nowT + 3.6);

      osc.connect(g);
      g.connect(audioCtx.destination);
      osc.start(nowT);
      osc.stop(nowT + 3.7);
    });
  }

  container.innerHTML = Object.entries(tracks).map(([key, item]) => `
    <div id="sound-card-${key}" class="sound-track-card">
      <div class="sound-track-top">
        <div>
          <h4>${item.name}</h4>
          <p>${item.desc}</p>
        </div>
        <span id="sound-pct-${key}" class="sound-pct-badge">0%</span>
      </div>
      <input type="range" id="sound-slider-${key}" min="0" max="100" value="0" class="sound-range" />
    </div>
  `).join("");

  Object.keys(tracks).forEach(key => {
    const s = document.getElementById(`sound-slider-${key}`);
    if (s) {
      s.addEventListener("pointerdown", ensureAudioContext);
      s.addEventListener("input", (e) => setTrackVolume(key, Number(e.target.value) / 100));
    }
  });

  const presetBtn = document.getElementById("sound-preset-rainy");
  const stopAllBtn = document.getElementById("sound-stop-all");

  if (presetBtn) {
    presetBtn.addEventListener("click", () => {
      ensureAudioContext();
      setTrackVolume("rain", 0.55);
      setTrackVolume("wind", 0.3);
      setTrackVolume("chords", 0.65);
      setTrackVolume("binaural", 0.25);
    });
  }

  if (stopAllBtn) {
    stopAllBtn.addEventListener("click", () => {
      Object.keys(tracks).forEach(k => setTrackVolume(k, 0));
    });
  }

  const pomoDisplay = document.getElementById("pomo-timer-display");
  const pomoStatus = document.getElementById("pomo-status-text");
  const pomoStartBtn = document.getElementById("pomo-start-btn");
  const pomoResetBtn = document.getElementById("pomo-reset-btn");
  const pomoWithRainBtn = document.getElementById("pomo-with-rain-btn");
  const ringBowlBtn = document.getElementById("ring-bowl-btn");
  const pomoRunningDot = document.getElementById("pomo-running-dot");

  const breathOrb = document.getElementById("breath-orb");
  const breathPhaseLabel = document.getElementById("breath-phase-label");
  const breathCueText = document.getElementById("breath-instruction-text");

  let pomoDefaultSec = 25 * 60;
  let pomoRemainingSec = pomoDefaultSec;
  let pomoInterval = null;
  let breathInterval = null;
  let pomoRunning = false;
  let breathStep = 0;

  const BREATH_PHASES = [
    { label: "吸氣 4 秒", cue: "用鼻子緩緩深吸一口氣...", state: "inhale" },
    { label: "屏息 4 秒", cue: "輕輕留住氣息，感受平靜...", state: "hold" },
    { label: "吐氣 4 秒", cue: "慢慢吐氣，把緊繃一起送走...", state: "exhale" },
    { label: "停頓 4 秒", cue: "放鬆肩膀，準備下一次呼吸...", state: "rest" }
  ];

  function startBreathingGuide() {
    stopBreathingGuide();
    breathStep = 0;
    const applyPhase = () => {
      const p = BREATH_PHASES[breathStep % BREATH_PHASES.length];
      if (breathPhaseLabel) breathPhaseLabel.textContent = p.label;
      if (breathCueText) breathCueText.textContent = p.cue;
      if (breathOrb) {
        breathOrb.classList.remove("inhale", "hold", "exhale", "rest");
        breathOrb.classList.add(p.state);
      }
      breathStep++;
    };
    applyPhase();
    breathInterval = setInterval(applyPhase, 4000);
  }

  function stopBreathingGuide() {
    if (breathInterval) {
      clearInterval(breathInterval);
      breathInterval = null;
    }
    if (breathOrb) breathOrb.classList.remove("inhale", "hold", "exhale", "rest");
    if (breathPhaseLabel) breathPhaseLabel.textContent = "正念呼吸";
    if (breathCueText) breathCueText.textContent = "準備好時按下開始";
  }

  function formatMMSS(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  function updatePomoUI() {
    if (pomoDisplay) pomoDisplay.textContent = formatMMSS(pomoRemainingSec);
    if (pomoRunningDot) pomoRunningDot.classList.toggle("hidden", !pomoRunning);
  }

  function stopPomodoroTimer() {
    if (pomoInterval) {
      clearInterval(pomoInterval);
      pomoInterval = null;
    }
    pomoRunning = false;
    stopBreathingGuide();
    if (pomoStartBtn) pomoStartBtn.textContent = "開始冥想／計時";
    updatePomoUI();
  }

  function startPomodoroLoop() {
    if (pomoRunning) return;
    ringSingingBowl();
    pomoRunning = true;
    startBreathingGuide();
    if (pomoStartBtn) pomoStartBtn.textContent = "暫停計時";
    if (pomoStatus) pomoStatus.textContent = "跟著光環節奏呼吸，把注意力溫柔帶回當下...";
    updatePomoUI();

    pomoInterval = setInterval(() => {
      pomoRemainingSec--;
      updatePomoUI();

      if (pomoRemainingSec <= 0) {
        stopPomodoroTimer();
        pomoRemainingSec = pomoDefaultSec;
        updatePomoUI();
        ringSingingBowl();
        Object.keys(tracks).forEach(k => setTrackVolume(k, 0, 1.5));
        if (pomoStatus) pomoStatus.textContent = "冥想與專注時間完成，頌缽已為你輕響，背景聲景也已溫柔淡出。";
      }
    }, 1000);
  }

  document.querySelectorAll(".pomo-preset-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      stopPomodoroTimer();
      document.querySelectorAll(".pomo-preset-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const mins = Number(btn.dataset.pomoMins || 25);
      pomoDefaultSec = mins * 60;
      pomoRemainingSec = pomoDefaultSec;
      updatePomoUI();
      if (pomoStatus) pomoStatus.textContent = `已切換為「${btn.dataset.pomoLabel}」。`;
    });
  });

  if (pomoStartBtn) {
    pomoStartBtn.addEventListener("click", () => {
      if (pomoRunning) {
        stopPomodoroTimer();
        pomoStartBtn.textContent = "繼續計時";
        if (pomoStatus) pomoStatus.textContent = "計時已暫停，隨時可以繼續。";
      } else {
        startPomodoroLoop();
      }
    });
  }

  if (pomoWithRainBtn) {
    pomoWithRainBtn.addEventListener("click", () => {
      ensureAudioContext();
      setTrackVolume("rain", 0.5);
      setTrackVolume("chords", 0.55);
      startPomodoroLoop();
    });
  }

  if (ringBowlBtn) {
    ringBowlBtn.addEventListener("click", ringSingingBowl);
  }

  if (pomoResetBtn) {
    pomoResetBtn.addEventListener("click", () => {
      stopPomodoroTimer();
      pomoRemainingSec = pomoDefaultSec;
      updatePomoUI();
      if (pomoStatus) pomoStatus.textContent = "已重設計時器。";
    });
  }
})();

// ==========================================
// 舒壓角落：捏捏樂（大廳選擇制 ＋ 4 種不同舒壓小物）
// ==========================================
function showSquishyLobby() {
  const lobby = document.getElementById("squishy-lobby");
  const stage = document.getElementById("squishy-stage");
  if (lobby) lobby.classList.remove("hidden");
  if (stage) stage.classList.add("hidden");
}

(function initSquishyToys() {
  const lobby = document.getElementById("squishy-lobby");
  const stage = document.getElementById("squishy-stage");
  const backBtn = document.getElementById("back-to-squishy-lobby");
  const titleEl = document.getElementById("current-toy-title");

  const TOY_META = {
    blob: { title: "軟綿雲朵捏捏團", viewId: "toy-view-blob" },
    bubbles: { title: "無限療癒氣泡紙", viewId: "toy-view-bubbles" },
    mokugyo: { title: "靜心木魚敲敲樂", viewId: "toy-view-mokugyo" },
    switches: { title: "機械鍵盤舒壓軸", viewId: "toy-view-switches" }
  };

  document.querySelectorAll("[data-toy-mode]").forEach(card => {
    card.addEventListener("click", () => {
      const mode = card.dataset.toyMode;
      const meta = TOY_META[mode];
      if (!meta) return;

      if (lobby) lobby.classList.add("hidden");
      if (stage) stage.classList.remove("hidden");
      if (titleEl) titleEl.textContent = meta.title;

      Object.values(TOY_META).forEach(m => {
        const el = document.getElementById(m.viewId);
        if (el) el.classList.toggle("hidden", m.viewId !== meta.viewId);
      });
    });
  });

  if (backBtn) {
    backBtn.addEventListener("click", showSquishyLobby);
  }

  let toyAudioCtx = null;
  function getToyAudio() {
    if (!toyAudioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      toyAudioCtx = new AudioContextClass();
    }
    if (toyAudioCtx.state !== "running") toyAudioCtx.resume();
    return toyAudioCtx;
  }

  function playToySound(type, pitchOffset = 0) {
    try {
      const ctx = getToyAudio();
      const nowT = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      if (type === "squish") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(210, nowT);
        osc.frequency.exponentialRampToValueAtTime(110, nowT + 0.14);
        gain.gain.setValueAtTime(0.22, nowT);
        gain.gain.exponentialRampToValueAtTime(0.001, nowT + 0.16);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(nowT);
        osc.stop(nowT + 0.17);
      } else if (type === "bubble") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(420 + Math.random() * 140, nowT);
        osc.frequency.exponentialRampToValueAtTime(95, nowT + 0.065);
        gain.gain.setValueAtTime(0.25, nowT);
        gain.gain.exponentialRampToValueAtTime(0.001, nowT + 0.07);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(nowT);
        osc.stop(nowT + 0.08);
      } else if (type === "mokugyo") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(340, nowT);
        osc.frequency.exponentialRampToValueAtTime(280, nowT + 0.12);
        gain.gain.setValueAtTime(0.32, nowT);
        gain.gain.exponentialRampToValueAtTime(0.001, nowT + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(nowT);
        osc.stop(nowT + 0.24);
      } else if (type === "keycap") {
        osc.type = "square";
        osc.frequency.setValueAtTime(520 + pitchOffset * 35, nowT);
        osc.frequency.exponentialRampToValueAtTime(180, nowT + 0.035);
        gain.gain.setValueAtTime(0.16, nowT);
        gain.gain.exponentialRampToValueAtTime(0.001, nowT + 0.045);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(nowT);
        osc.stop(nowT + 0.05);
      }
    } catch (e) {}
  }

  const blobBtn = document.getElementById("squishy-blob-btn");
  const squishBadge = document.getElementById("squish-count-badge");
  let squishCount = 0;

  if (blobBtn) {
    blobBtn.addEventListener("click", () => {
      squishCount++;
      if (squishBadge) squishBadge.textContent = `已按壓 ${squishCount} 次`;
      playToySound("squish");

      blobBtn.classList.remove("squishing");
      void blobBtn.offsetWidth;
      blobBtn.classList.add("squishing");
    });
  }

  document.querySelectorAll(".blob-tint").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".blob-tint").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      if (blobBtn) blobBtn.style.background = btn.dataset.blobBg;
    });
  });

  const bubbleGrid = document.getElementById("bubble-wrap-grid");
  const bubbleBadge = document.getElementById("bubble-count-badge");
  const resetBubblesBtn = document.getElementById("reset-bubbles-btn");
  const BUBBLE_TOTAL = 24;
  let poppedTotal = 0;

  function buildBubbleSheet() {
    if (!bubbleGrid) return;
    bubbleGrid.innerHTML = Array.from({ length: BUBBLE_TOTAL }, (_, i) => `
      <button type="button" class="bubble-cell" data-idx="${i}" aria-label="氣泡 ${i + 1}"></button>
    `).join("");

    bubbleGrid.querySelectorAll(".bubble-cell").forEach(cell => {
      cell.addEventListener("click", () => {
        if (cell.classList.contains("popped")) return;
        cell.classList.add("popped");
        poppedTotal++;
        if (bubbleBadge) bubbleBadge.textContent = `已捏破 ${poppedTotal} 顆`;
        playToySound("bubble");

        const remaining = bubbleGrid.querySelectorAll(".bubble-cell:not(.popped)").length;
        if (remaining === 0) {
          setTimeout(buildBubbleSheet, 550);
        }
      });
    });
  }

  if (resetBubblesBtn) {
    resetBubblesBtn.addEventListener("click", buildBubbleSheet);
  }
  buildBubbleSheet();

  const mokugyoBtn = document.getElementById("mokugyo-btn");
  const mokugyoBadge = document.getElementById("mokugyo-count-badge");
  const floatArea = document.getElementById("mokugyo-float-area");
  const ZEN_WORDS = ["煩惱退散", "心平氣和", "放輕鬆", "一切都會好", "深呼吸", "安住當下"];
  let zenCount = 0;

  if (mokugyoBtn) {
    mokugyoBtn.addEventListener("click", () => {
      zenCount++;
      if (mokugyoBadge) mokugyoBadge.textContent = `已敲擊 ${zenCount} 下`;
      playToySound("mokugyo");

      mokugyoBtn.classList.remove("knocking");
      void mokugyoBtn.offsetWidth;
      mokugyoBtn.classList.add("knocking");

      if (floatArea) {
        const tag = document.createElement("span");
        tag.className = "zen-float-text";
        tag.textContent = ZEN_WORDS[zenCount % ZEN_WORDS.length];
        tag.style.left = `${35 + Math.random() * 30}%`;
        floatArea.appendChild(tag);
        setTimeout(() => tag.remove(), 950);
      }
    });
  }

  const keycapGrid = document.getElementById("keycap-pad-grid");
  const keycapBadge = document.getElementById("keycap-count-badge");
  let keyPressCount = 0;

  if (keycapGrid) {
    const KEY_LABELS = ["放空", "深呼吸", "休息", "沒事的", "慢慢來", "好心情", "喝口水", "伸懶腰", "小確幸"];
    const KEY_COLORS = ["#e7f2e2", "#fdf0e6", "#eaf3f7", "#f2effa", "#eef5ea", "#fcf3e3", "#e7f2e2", "#eaf3f7", "#fdf0e6"];

    keycapGrid.innerHTML = KEY_LABELS.map((label, idx) => `
      <button type="button" class="mech-keycap" data-pitch="${idx}" style="--cap-bg: ${KEY_COLORS[idx]};">
        <span>${label}</span>
      </button>
    `).join("");

    keycapGrid.querySelectorAll(".mech-keycap").forEach(cap => {
      cap.addEventListener("click", () => {
        keyPressCount++;
        if (keycapBadge) keycapBadge.textContent = `已按壓 ${keyPressCount} 下`;
        playToySound("keycap", Number(cap.dataset.pitch || 0));
      });
    });
  }
})();
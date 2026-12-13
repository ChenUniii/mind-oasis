// ==========================================
// 頁面切換與「舒壓角落」三子分頁聯動
// ==========================================
function switchRelaxTab(tabName) {
  const panels = {
    art: document.getElementById('relax-art-panel'),
    sound: document.getElementById('relax-sound-panel'),
    squishy: document.getElementById('relax-squishy-panel')
  };

  document.querySelectorAll('.relax-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.relaxTarget === tabName);
  });

  Object.entries(panels).forEach(([key, el]) => {
    if (el) el.classList.toggle('hidden', key !== tabName);
  });
}

document.querySelectorAll('.relax-tab').forEach(btn => {
  btn.addEventListener('click', () => switchRelaxTab(btn.dataset.relaxTarget));
});

function navigateTo(targetId, relaxTab = null) {
  document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));
  const targetPage = document.getElementById(targetId);
  if (targetPage) targetPage.classList.add('active');

  document.querySelectorAll('.nav-item').forEach(nav => {
    nav.classList.toggle('active', nav.dataset.go === targetId);
  });

  if (targetId === 'home') {
    renderHomeMemories();
    renderFutureLetters();
  }

  if (targetId === 'checkin') {
    showCalendarView();
  }

  if (targetId === 'relax-corner' && relaxTab) {
    switchRelaxTab(relaxTab);
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

document.querySelectorAll('[data-go]').forEach(el => {
  el.addEventListener('click', () => {
    navigateTo(el.dataset.go, el.dataset.relaxTab || null);
  });
});

const slider = document.getElementById('stress-slider');
const stressVal = document.getElementById('stress-val');
if (slider && stressVal) {
  slider.addEventListener('input', () => {
    stressVal.textContent = slider.value;
  });
}

// 依時間顯示問候語與今日日期
const now = new Date();
const hour = now.getHours();
const greetingEl = document.getElementById('greeting-text');
if (greetingEl) {
  if (hour < 12) greetingEl.textContent = '早安，新的一天慢慢來就好';
  else if (hour < 18) greetingEl.textContent = '午安，忙累了就進來喘口氣吧';
  else greetingEl.textContent = '晚安，辛苦了一整天，把煩惱交給我吧';
}

const dateStr = now.toLocaleDateString('zh-TW', { month: 'long', day: 'numeric', weekday: 'short' });
const topDate = document.getElementById('today-date');
if (topDate) topDate.textContent = dateStr;

function getLocalDateKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function escapeHTML(str) {
  return String(str).replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}

// ==========================================
// 首頁 1：一日一鼓勵語錄卡
// ==========================================
const DAILY_QUOTES = [
  { text: '你不需要隨時都保持發光，偶爾當一顆安靜休息的星星也很好。', tag: '自我接納' },
  { text: '把今天沒做完的事交給明天的自己吧，現在的你已經很努力了。', tag: '溫柔放手' },
  { text: '情緒像天氣一樣會流動，允許烏雲經過，不代表你不夠堅強。', tag: '正念覺察' },
  { text: '哪怕今天只完成了一件微不足道的小事，也值得為自己鼓掌。', tag: '微小成就' },
  { text: '別拿別人的高光時刻，來對比自己正在默默扎根的日子。', tag: '步調練習' },
  { text: '深呼吸一次，把肩膀放下來，你現在身處的地方是安全的。', tag: '身體安頓' },
  { text: '覺得累的時候就停下來喝口水，休息不是偷懶，是為了走更遠的路。', tag: '能量補給' },
  { text: '你值得被溫柔對待，尤其是被你自己溫柔對待。', tag: '自我慈悲' },
  { text: '焦慮只是大腦在提醒你「你在乎這件事」，深呼吸，我們一步一步來。', tag: '認知轉念' },
  { text: '即使步伐很慢，只要方向是照顧自己，每一寸前進都算數。', tag: '日常肯定' }
];

const quoteTextEl = document.getElementById('daily-encouragement-text');
const quoteTagEl = document.getElementById('daily-encouragement-tag');
const refreshQuoteBtn = document.getElementById('refresh-daily-quote-btn');
const copyQuoteBtn = document.getElementById('copy-quote-btn');

const daySeed = Math.floor(Date.now() / 86400000);
let currentQuoteIdx = daySeed % DAILY_QUOTES.length;

function renderDailyQuote() {
  if (!quoteTextEl) return;
  const item = DAILY_QUOTES[currentQuoteIdx];
  quoteTextEl.textContent = item.text;
  if (quoteTagEl) quoteTagEl.textContent = `今日主題 · ${item.tag}`;
}

if (refreshQuoteBtn) {
  refreshQuoteBtn.addEventListener('click', () => {
    currentQuoteIdx = (currentQuoteIdx + 1) % DAILY_QUOTES.length;
    renderDailyQuote();
  });
}

if (copyQuoteBtn && quoteTextEl) {
  copyQuoteBtn.addEventListener('click', () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(quoteTextEl.textContent).catch(() => {});
    }
    const orig = copyQuoteBtn.textContent;
    copyQuoteBtn.textContent = '已收進心裡';
    setTimeout(() => { copyQuoteBtn.textContent = orig; }, 1600);
  });
}

renderDailyQuote();

// ==========================================
// 首頁 2：每日溫柔小任務（Micro-Care Check-in）
// ==========================================
const MICRO_TASK_POOL = [
  '慢慢喝完一杯溫開水，感受喉嚨與身體被滋潤',
  '離開螢幕，抬頭看看窗外或遠方景物 20 秒',
  '把不知不覺聳起的肩膀輕輕放下來，吐一口長氣',
  '伸展雙手與背部，給久坐的身體一點空間',
  '在心裡對今天辛苦的自己說一聲「你已經做得很好了」',
  '找一首喜歡的輕音樂，閉上眼睛靜靜聽完三分鐘',
  '整理桌面的一個小角落，讓視線清爽一點',
  '吃東西時放下手機，專心品嘗食物原本的味道',
  '到陽台或窗邊吹吹風，感受空氣流動的溫度',
  '今晚試著比平常提早 15 分鐘躺上床休息'
];

const tasksListEl = document.getElementById('daily-tasks-list');
const tasksProgressEl = document.getElementById('tasks-progress-text');
const refreshTasksBtn = document.getElementById('refresh-tasks-btn');

function getDailyTasksState() {
  const todayKey = getLocalDateKey(new Date());
  const saved = JSON.parse(localStorage.getItem('mindOasis_dailyTasks') || 'null');
  if (saved && saved.dateKey === todayKey && Array.isArray(saved.items)) {
    return saved;
  }
  // 產生今日全新的 3 件小任務
  const shuffled = [...MICRO_TASK_POOL].sort(() => Math.random() - 0.5);
  const fresh = {
    dateKey: todayKey,
    items: shuffled.slice(0, 3).map(text => ({ text, done: false }))
  };
  localStorage.setItem('mindOasis_dailyTasks', JSON.stringify(fresh));
  return fresh;
}

function renderDailyTasks() {
  if (!tasksListEl) return;
  const state = getDailyTasksState();
  const doneCount = state.items.filter(t => t.done).length;

  tasksListEl.innerHTML = state.items.map((task, idx) => `
    <label class="micro-task-item ${task.done ? 'completed' : ''}">
      <input type="checkbox" ${task.done ? 'checked' : ''} onchange="toggleDailyTask(${idx})" />
      <span class="task-custom-check"></span>
      <span class="task-text">${escapeHTML(task.text)}</span>
    </label>
  `).join('');

  if (tasksProgressEl) {
    tasksProgressEl.textContent = doneCount === state.items.length
      ? '今日 3 件微照顧全部完成，給自己一個大大的擁抱'
      : `今日已完成 ${doneCount} / ${state.items.length} 件微照顧`;
  }
}

window.toggleDailyTask = function(index) {
  const state = getDailyTasksState();
  if (state.items[index]) {
    state.items[index].done = !state.items[index].done;
    localStorage.setItem('mindOasis_dailyTasks', JSON.stringify(state));
    renderDailyTasks();
  }
};

if (refreshTasksBtn) {
  refreshTasksBtn.addEventListener('click', () => {
    const todayKey = getLocalDateKey(new Date());
    const shuffled = [...MICRO_TASK_POOL].sort(() => Math.random() - 0.5);
    const fresh = {
      dateKey: todayKey,
      items: shuffled.slice(0, 3).map(text => ({ text, done: false }))
    };
    localStorage.setItem('mindOasis_dailyTasks', JSON.stringify(fresh));
    renderDailyTasks();
  });
}

renderDailyTasks();

// ==========================================
// 首頁 3：未來信時間膠囊（未到期封印倒數，到期可拆封）
// ==========================================
const toggleLetterFormBtn = document.getElementById('toggle-letter-form-btn');
const futureComposer = document.getElementById('future-letter-composer');
const futureUnlockInput = document.getElementById('future-unlock-date');
const futureLetterInput = document.getElementById('future-letter-input');
const cancelLetterBtn = document.getElementById('cancel-letter-btn');
const sealLetterBtn = document.getElementById('seal-letter-btn');
const futureLettersListEl = document.getElementById('future-letters-list');

function getFutureLetters() {
  return JSON.parse(localStorage.getItem('mindOasis_futureLetters') || '[]');
}

if (toggleLetterFormBtn && futureComposer) {
  toggleLetterFormBtn.addEventListener('click', () => {
    futureComposer.classList.toggle('hidden');
    if (!futureComposer.classList.contains('hidden') && futureUnlockInput && !futureUnlockInput.value) {
      // 預設為 7 天後
      const nextWeek = new Date(Date.now() + 7 * 86400000);
      futureUnlockInput.value = getLocalDateKey(nextWeek);
    }
  });
}

if (cancelLetterBtn && futureComposer) {
  cancelLetterBtn.addEventListener('click', () => {
    futureComposer.classList.add('hidden');
  });
}

if (sealLetterBtn && futureLetterInput && futureUnlockInput) {
  sealLetterBtn.addEventListener('click', () => {
    const content = futureLetterInput.value.trim();
    const unlockDate = futureUnlockInput.value;
    if (!content) {
      alert('先寫幾句想對未來自己說的話吧');
      return;
    }
    if (!unlockDate) {
      alert('請選擇預計拆封的日期');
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

    localStorage.setItem('mindOasis_futureLetters', JSON.stringify(letters));
    futureLetterInput.value = '';
    futureComposer.classList.add('hidden');
    renderFutureLetters();
  });
}

window.openFutureLetter = function(id) {
  const letters = getFutureLetters();
  const target = letters.find(l => l.id === id);
  if (!target) return;
  target.opened = true;
  localStorage.setItem('mindOasis_futureLetters', JSON.stringify(letters));
  renderFutureLetters();
};

window.deleteFutureLetter = function(id) {
  if (!confirm('確定要移除這封未來信嗎？')) return;
  const updated = getFutureLetters().filter(l => l.id !== id);
  localStorage.setItem('mindOasis_futureLetters', JSON.stringify(updated));
  renderFutureLetters();
};

function renderFutureLetters() {
  if (!futureLettersListEl) return;
  const letters = getFutureLetters();
  const todayKey = getLocalDateKey(new Date());

  if (letters.length === 0) {
    futureLettersListEl.innerHTML = `
      <div class="future-empty-hint">
        還沒有封存任何未來信。寫一段話給下個月或期末考後的自己，讓時間替你保管這份心意。
      </div>
    `;
    return;
  }

  futureLettersListEl.innerHTML = letters.map(item => {
    const isUnlocked = todayKey >= item.unlockDate;

    if (!isUnlocked) {
      // 尚未到期：顯示封印倒數狀態
      const diffDays = Math.max(1, Math.ceil((new Date(item.unlockDate) - new Date(todayKey)) / 86400000));
      return `
        <div class="capsule-item locked">
          <div class="capsule-top">
            <span class="capsule-status-tag">封印中 · 還有 ${diffDays} 天解鎖</span>
            <button type="button" class="diary-delete-btn" onclick="deleteFutureLetter(${item.id})" title="刪除">✕</button>
          </div>
          <p class="capsule-meta">寫於 ${escapeHTML(item.createdDate)}，將於 <strong>${escapeHTML(item.unlockDate)}</strong> 準時送達</p>
        </div>
      `;
    }

    if (!item.opened) {
      // 已到期但尚未拆封
      return `
        <div class="capsule-item ready">
          <div class="capsule-top">
            <span class="capsule-status-tag ready">已送達 · 時間膠囊可拆封</span>
            <button type="button" class="diary-delete-btn" onclick="deleteFutureLetter(${item.id})" title="刪除">✕</button>
          </div>
          <p class="capsule-meta">來自 ${escapeHTML(item.createdDate)} 的你寄來了一封信</p>
          <button type="button" class="primary-btn" style="padding: 0.36rem 0.9rem; font-size: 0.8rem; margin-top: 0.45rem;" onclick="openFutureLetter(${item.id})">拆開這封信</button>
        </div>
      `;
    }

    // 已拆封閱讀
    return `
      <div class="capsule-item opened">
        <div class="capsule-top">
          <span class="capsule-status-tag">來自 ${escapeHTML(item.createdDate)} 的信</span>
          <button type="button" class="diary-delete-btn" onclick="deleteFutureLetter(${item.id})" title="刪除">✕</button>
        </div>
        <p class="capsule-letter-body">${escapeHTML(item.content)}</p>
      </div>
    `;
  }).join('');
}

renderFutureLetters();

// ==========================================
// 獨立 AI 樹洞陪聊分頁
// ==========================================
const moodInput = document.getElementById('mood-input');
const chatHistoryEl = document.getElementById('ai-chat-history');
const followupInput = document.getElementById('chat-followup-input');
const sendFollowupBtn = document.getElementById('send-followup-btn');
const importLatestDiaryBtn = document.getElementById('import-latest-diary-btn');
const clearChatBtn = document.getElementById('clear-chat-btn');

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
  const part1 = 'AQ.Ab8RN6JEQIxsLbrhic4I0m';
  const part2 = '7tweHMCjWgPW38IOVdhByQqfDqkQ';
  const apiKey = part1 + part2;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`;
  const body = {
    systemInstruction: {
      parts: [{ text: SYSTEM_INSTRUCTION }]
    },
    contents: contentsArray,
    generationConfig: {
      temperature: 0.75,
      ...(requireJson ? { responseMimeType: 'application/json' } : {})
    }
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error?.message || `HTTP ${res.status}`);
  }

  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
}

function getCurrentTimeStr() {
  return new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
}

function appendBubble(role, text) {
  if (!chatHistoryEl) return;

  const row = document.createElement('div');
  row.className = `msg-row ${role}`;

  if (role === 'ai') {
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

  row.querySelector('.chat-bubble').textContent = text;
  chatHistoryEl.appendChild(row);
  chatHistoryEl.scrollTop = chatHistoryEl.scrollHeight;
}

function showTypingIndicator() {
  if (!chatHistoryEl) return;
  removeTypingIndicator();
  const row = document.createElement('div');
  row.id = 'ai-typing-indicator';
  row.className = 'msg-row ai';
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
  const el = document.getElementById('ai-typing-indicator');
  if (el) el.remove();
}

function resetChatWelcome() {
  if (!chatHistoryEl) return;
  chatHistoryEl.innerHTML = '';
  conversationHistory = [];
  appendBubble('ai', '嗨，歡迎來到安心樹洞。今天心裡有沒有什麼想找人說說、卻不知道怎麼對身邊朋友開口的事？我在這裡聽你說。');
}

resetChatWelcome();

async function sendChatMessage(customText = null) {
  const userText = (customText !== null ? customText : followupInput?.value || '').trim();
  if (!userText) return;

  checkSensitiveWords(userText);
  if (followupInput && customText === null) followupInput.value = '';
  appendBubble('user', userText);
  conversationHistory.push({ role: 'user', parts: [{ text: userText }] });

  if (sendFollowupBtn) sendFollowupBtn.disabled = true;
  showTypingIndicator();

  try {
    const aiReply = await callGeminiAPI(conversationHistory, false);
    removeTypingIndicator();
    conversationHistory.push({ role: 'model', parts: [{ text: aiReply }] });
    appendBubble('ai', aiReply);
  } catch (err) {
    removeTypingIndicator();
    appendBubble('ai', `連線發生一點小狀況（${err.message}），請稍後再試。`);
  } finally {
    if (sendFollowupBtn) sendFollowupBtn.disabled = false;
  }
}

async function discussDiaryWithAI(entry) {
  navigateTo('chat-page');
  if (!chatHistoryEl) return;

  chatHistoryEl.innerHTML = '';
  conversationHistory = [];
  checkSensitiveWords(entry.text);

  const tagsText = (entry.tags && entry.tags.length > 0) ? entry.tags.join('、') : '未標記';
  const userDisplay = `想跟你聊聊我 ${entry.dateKey} 的這篇日記（緊繃度 ${entry.stress}/10，標籤：${tagsText}）：\n「${entry.text}」`;
  appendBubble('user', userDisplay);

  const structuredPrompt = `
使用者分享了一篇 ${entry.dateKey} 的情緒日記，緊繃指數為 ${entry.stress}/10，心情標籤為：【${tagsText}】，內容如下：
「${entry.text}」

請嚴格回傳以下 JSON 格式（不要加 Markdown 標記，且不要使用 Emoji）：
{
  "reply": "給使用者的溫暖同理與一個蘇格拉底式小提問",
  "artPrompts": [
    "根據這篇日記量身訂做的第一句正念繪畫引導語（25-40字）",
    "根據這篇日記量身訂做的第二句正念繪畫引導語（25-40字）"
  ]
}`;

  conversationHistory.push({ role: 'user', parts: [{ text: structuredPrompt }] });

  if (sendFollowupBtn) sendFollowupBtn.disabled = true;
  showTypingIndicator();

  try {
    const rawText = await callGeminiAPI(conversationHistory, true);
    const parsed = JSON.parse(rawText);
    removeTypingIndicator();

    if (Array.isArray(parsed.artPrompts) && parsed.artPrompts.length > 0) {
      localStorage.setItem('mindOasis_aiArtGuides', JSON.stringify(parsed.artPrompts));
    }

    conversationHistory.push({ role: 'model', parts: [{ text: parsed.reply }] });
    appendBubble('ai', parsed.reply);
  } catch (err) {
    removeTypingIndicator();
    appendBubble('ai', `連線發生一點小狀況（${err.message}），請稍後再試。`);
  } finally {
    if (sendFollowupBtn) sendFollowupBtn.disabled = false;
  }
}

window.discussDiaryById = function(id) {
  const target = getSavedDiaries().find(d => d.id === id);
  if (target) discussDiaryWithAI(target);
};

if (sendFollowupBtn && followupInput) {
  sendFollowupBtn.addEventListener('click', () => sendChatMessage());
  followupInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') sendChatMessage();
  });
}

document.querySelectorAll('.starter-chip').forEach(btn => {
  btn.addEventListener('click', () => {
    sendChatMessage(btn.dataset.starter);
  });
});

if (importLatestDiaryBtn) {
  importLatestDiaryBtn.addEventListener('click', () => {
    const diaries = getSavedDiaries();
    if (diaries.length === 0) {
      alert('目前還沒有儲存任何日記，也可以直接在下方輸入框跟樹洞聊天喔');
      return;
    }
    discussDiaryWithAI(diaries[0]);
  });
}

if (clearChatBtn) {
  clearChatBtn.addEventListener('click', resetChatWelcome);
}

// ==========================================
// 敏感字詞即時偵測
// ==========================================
const CRISIS_KEYWORDS = [
  '想死', '去死', '不想活', '活不下去', '自殺', '輕生', '割腕', '跳樓',
  '結束生命', '離開這個世界', '沒有意義', '撐不下去', '好想消失', '自我傷害', '自殘'
];
const diaryCrisisBanner = document.getElementById('crisis-support-banner');
const closeDiaryCrisisBtn = document.getElementById('close-crisis-btn');
const chatCrisisBanner = document.getElementById('chat-crisis-banner');
const closeChatCrisisBtn = document.getElementById('close-chat-crisis-btn');

function checkSensitiveWords(text) {
  if (!text) return;
  const hit = CRISIS_KEYWORDS.some(kw => text.includes(kw));
  if (hit) {
    if (diaryCrisisBanner) diaryCrisisBanner.classList.remove('hidden');
    if (chatCrisisBanner) chatCrisisBanner.classList.remove('hidden');
  }
}

if (moodInput) {
  moodInput.addEventListener('input', () => checkSensitiveWords(moodInput.value));
}
if (followupInput) {
  followupInput.addEventListener('input', () => checkSensitiveWords(followupInput.value));
}
if (closeDiaryCrisisBtn && diaryCrisisBanner) {
  closeDiaryCrisisBtn.addEventListener('click', () => diaryCrisisBanner.classList.add('hidden'));
}
if (closeChatCrisisBtn && chatCrisisBanner) {
  closeChatCrisisBtn.addEventListener('click', () => chatCrisisBanner.classList.add('hidden'));
}

// ==========================================
// 多選情緒標籤互動（預設 ＋ 自訂新增）
// ==========================================
const tagsContainer = document.getElementById('mood-tags-container');
const customMoodInput = document.getElementById('custom-mood-input');
const addMoodTagBtn = document.getElementById('add-mood-tag-btn');

function bindTagClick(btn) {
  btn.addEventListener('click', () => {
    const mood = btn.dataset.mood;
    btn.classList.toggle('selected');
    if (btn.classList.contains('selected')) {
      if (!selectedMoodTags.includes(mood)) selectedMoodTags.push(mood);
    } else {
      selectedMoodTags = selectedMoodTags.filter(m => m !== mood);
    }
  });
}

document.querySelectorAll('.mood-tag').forEach(bindTagClick);

function syncTagButtonsUI() {
  if (!tagsContainer) return;
  selectedMoodTags.forEach(tag => {
    const exists = Array.from(tagsContainer.querySelectorAll('.mood-tag'))
      .some(b => b.dataset.mood === tag);
    if (!exists) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mood-tag';
      btn.dataset.mood = tag;
      btn.textContent = tag;
      bindTagClick(btn);
      tagsContainer.appendChild(btn);
    }
  });

  tagsContainer.querySelectorAll('.mood-tag').forEach(btn => {
    btn.classList.toggle('selected', selectedMoodTags.includes(btn.dataset.mood));
  });
}

function handleAddCustomTag() {
  if (!customMoodInput || !tagsContainer) return;
  const raw = customMoodInput.value.trim().replace(/^#/, '');
  if (!raw) return;

  const existing = Array.from(tagsContainer.querySelectorAll('.mood-tag'))
    .find(b => b.dataset.mood === raw);

  if (existing) {
    if (!existing.classList.contains('selected')) existing.click();
    customMoodInput.value = '';
    return;
  }

  const newBtn = document.createElement('button');
  newBtn.type = 'button';
  newBtn.className = 'mood-tag selected';
  newBtn.dataset.mood = raw;
  newBtn.textContent = raw;
  bindTagClick(newBtn);

  tagsContainer.appendChild(newBtn);
  selectedMoodTags.push(raw);
  customMoodInput.value = '';
}

if (addMoodTagBtn && customMoodInput) {
  addMoodTagBtn.addEventListener('click', handleAddCustomTag);
  customMoodInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddCustomTag();
    }
  });
}

// ==========================================
// 多張日記照片上傳、輕量壓縮與「顯示於首頁回顧」設定
// ==========================================
const MAX_PHOTOS_PER_ENTRY = 10;
const photoInput = document.getElementById('diary-photo-input');
const photoSection = document.getElementById('diary-photo-section');
const photoPreviewGrid = document.getElementById('diary-photo-preview-grid');
const pinToHomeCheckbox = document.getElementById('pin-to-home-checkbox');
let currentPhotos = [];

function renderPhotoPreviews() {
  if (!photoPreviewGrid || !photoSection) return;
  if (currentPhotos.length === 0) {
    photoPreviewGrid.innerHTML = '';
    photoSection.classList.add('hidden');
    if (pinToHomeCheckbox) pinToHomeCheckbox.checked = false;
    if (photoInput) photoInput.value = '';
    return;
  }

  photoSection.classList.remove('hidden');
  photoPreviewGrid.innerHTML = currentPhotos.map((src, idx) => `
    <div class="photo-thumb-item">
      <img src="${src}" alt="照片 ${idx + 1}" />
      <button type="button" class="remove-photo-btn" onclick="removePhotoAt(${idx})" title="移除這張照片">✕</button>
    </div>
  `).join('');
}

window.removePhotoAt = function(index) {
  currentPhotos.splice(index, 1);
  renderPhotoPreviews();
};

function compressImageFile(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const maxW = 520;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.68));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

if (photoInput) {
  photoInput.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const remainingSlots = Math.max(0, MAX_PHOTOS_PER_ENTRY - currentPhotos.length);
    if (remainingSlots === 0) {
      alert(`單篇日記最多可放 ${MAX_PHOTOS_PER_ENTRY} 張照片喔`);
      photoInput.value = '';
      return;
    }

    if (files.length > remainingSlots) {
      alert(`最多還能再加入 ${remainingSlots} 張照片，已自動為你選取前 ${remainingSlots} 張。`);
    }

    const filesToProcess = files.slice(0, remainingSlots);
    const compressedList = await Promise.all(filesToProcess.map(compressImageFile));
    currentPhotos.push(...compressedList);
    renderPhotoPreviews();
    photoInput.value = '';
  });
}

// ==========================================
// 兩段式日記切換：先看故事月曆，點選「新增／編輯」後切換至寫日記畫面
// ==========================================
const diaryCalendarView = document.getElementById('diary-calendar-view');
const diaryEditorWrapper = document.getElementById('diary-editor-wrapper');
const editorModeTitle = document.getElementById('editor-mode-title');
const backToCalendarBtn = document.getElementById('back-to-calendar-btn');

const saveDiaryBtn = document.getElementById('save-diary-btn');
const diaryListEl = document.getElementById('diary-list');
const selectedDayHeading = document.getElementById('selected-day-heading');
const openNewDiaryBtn = document.getElementById('open-new-diary-btn');
const editModeBar = document.getElementById('edit-mode-bar');
const cancelEditBtn = document.getElementById('cancel-edit-btn');
const diaryDateLabel = document.getElementById('diary-date-label');

function formatReadableDate(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  return dateObj.toLocaleDateString('zh-TW', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' });
}

let editingDiaryId = null;
let calYear = new Date().getFullYear();
let calMonth = new Date().getMonth();
let selectedDateKey = getLocalDateKey(new Date());

function getSavedDiaries() {
  return JSON.parse(localStorage.getItem('mindOasis_diaries') || '[]');
}

function getEntryPhotos(item) {
  if (Array.isArray(item.photos)) return item.photos;
  if (item.photo) return [item.photo];
  return [];
}

function resetEditorFields() {
  editingDiaryId = null;
  if (editModeBar) editModeBar.classList.add('hidden');
  if (saveDiaryBtn) saveDiaryBtn.textContent = '儲存這篇日記';
  if (moodInput) moodInput.value = '';
  if (slider && stressVal) {
    slider.value = 5;
    stressVal.textContent = '5';
  }
  selectedMoodTags = [];
  syncTagButtonsUI();
  currentPhotos = [];
  if (pinToHomeCheckbox) pinToHomeCheckbox.checked = false;
  renderPhotoPreviews();
}

function showCalendarView() {
  resetEditorFields();
  if (diaryCalendarView) diaryCalendarView.classList.remove('hidden');
  if (diaryEditorWrapper) diaryEditorWrapper.classList.add('hidden');
  renderCalendar();
  updateDayView();
  renderHomeMemories();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showEditorView(isEdit = false) {
  const readable = formatReadableDate(selectedDateKey);
  if (diaryDateLabel) diaryDateLabel.textContent = readable;
  if (editorModeTitle) {
    editorModeTitle.textContent = isEdit ? `編輯日記（${readable}）` : `新增日記（${readable}）`;
  }
  if (diaryCalendarView) diaryCalendarView.classList.add('hidden');
  if (diaryEditorWrapper) diaryEditorWrapper.classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

if (backToCalendarBtn) {
  backToCalendarBtn.addEventListener('click', showCalendarView);
}

if (cancelEditBtn) {
  cancelEditBtn.addEventListener('click', showCalendarView);
}

if (openNewDiaryBtn) {
  openNewDiaryBtn.addEventListener('click', () => {
    resetEditorFields();
    showEditorView(false);
  });
}

window.editDiary = function(id) {
  const target = getSavedDiaries().find(d => d.id === id);
  if (!target) return;

  editingDiaryId = id;
  if (moodInput) moodInput.value = target.text === '（今日僅記錄心情標籤）' ? '' : target.text;
  if (slider && stressVal) {
    slider.value = target.stress || 5;
    stressVal.textContent = slider.value;
  }
  selectedMoodTags = Array.isArray(target.tags) ? [...target.tags] : [];
  syncTagButtonsUI();
  currentPhotos = [...getEntryPhotos(target)];
  renderPhotoPreviews();
  if (pinToHomeCheckbox) pinToHomeCheckbox.checked = Boolean(target.showOnHome);

  if (editModeBar) editModeBar.classList.remove('hidden');
  if (saveDiaryBtn) saveDiaryBtn.textContent = '儲存修改內容';
  showEditorView(true);
};

window.deleteDiary = function(id) {
  if (!confirm('確定要刪除這篇日記嗎？')) return;
  const updated = getSavedDiaries().filter(d => d.id !== id);
  localStorage.setItem('mindOasis_diaries', JSON.stringify(updated));
  renderCalendar();
  updateDayView();
  renderHomeMemories();
};

function updateDayView() {
  const readable = formatReadableDate(selectedDateKey);
  const banner = document.getElementById('cal-selected-banner');
  if (banner) banner.textContent = `已選取：${readable}`;
  if (selectedDayHeading) selectedDayHeading.textContent = `${readable} 的紀錄`;

  const dayDiaries = getSavedDiaries().filter(d => d.dateKey === selectedDateKey);

  if (!diaryListEl) return;

  if (dayDiaries.length > 0) {
    diaryListEl.innerHTML = dayDiaries.map(item => {
      const tagsHTML = (item.tags && item.tags.length > 0)
        ? `<div class="entry-tags-row">${item.tags.map(t => `<span class="entry-mood-badge">${escapeHTML(t)}</span>`).join('')}</div>`
        : '';
      const photos = getEntryPhotos(item);
      const photosHTML = photos.length > 0
        ? `<div class="entry-photos-grid">${photos.map(src => `<img src="${src}" class="entry-photo" alt="日記照片" />`).join('')}</div>`
        : '';
      const pinnedTag = (item.showOnHome && photos.length > 0)
        ? `<span class="pinned-badge">首頁回顧中</span>`
        : '';

      return `
        <div class="diary-entry-card">
          <div class="diary-entry-header">
            <span>紀錄時間 ${escapeHTML(item.timeOnly || item.date)} ${pinnedTag}</span>
            <div>
              <span class="diary-stress-tag">緊繃度 ${item.stress}/10</span>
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
    }).join('');
  } else {
    diaryListEl.innerHTML = `
      <div class="empty-day-card">
        <p>這一天還沒有留下任何紀錄，想寫下此刻的心情或放張照片嗎？</p>
      </div>
    `;
  }
}

function renderCalendar() {
  const grid = document.getElementById('calendar-grid');
  const monthLabel = document.getElementById('cal-month-label');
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

  let html = '';
  for (let i = 0; i < firstDay; i++) {
    html += `<div class="cal-cell empty"></div>`;
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const key = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const entries = byDateMap[key] || [];
    const hasEntry = entries.length > 0;
    const isSelected = selectedDateKey === key;
    const isToday = todayKey === key;

    let coverPhoto = '';
    for (const ent of entries) {
      const ps = getEntryPhotos(ent);
      if (ps.length > 0) { coverPhoto = ps[0]; break; }
    }
    const firstTag = entries[0]?.tags?.[0] || (hasEntry ? '已紀錄' : '');

    const bgStyle = coverPhoto
      ? `style="background-image: linear-gradient(rgba(0,0,0,0.22), rgba(0,0,0,0.45)), url('${coverPhoto}');"`
      : '';

    html += `
      <button type="button"
        class="cal-cell ${hasEntry ? 'has-entry' : ''} ${coverPhoto ? 'has-photo' : ''} ${isSelected ? 'selected' : ''} ${isToday ? 'is-today' : ''}"
        data-date="${key}" ${bgStyle}>
        <span class="cal-num">${day}</span>
        ${hasEntry ? `<span class="cal-badge">${escapeHTML(firstTag)}</span>` : ''}
      </button>
    `;
  }

  grid.innerHTML = html;

  grid.querySelectorAll('.cal-cell[data-date]').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedDateKey = btn.dataset.date;
      renderCalendar();
      updateDayView();
    });
  });
}

const prevMonthBtn = document.getElementById('cal-prev-month');
const nextMonthBtn = document.getElementById('cal-next-month');
const todayBtn = document.getElementById('cal-today-btn');

if (prevMonthBtn) {
  prevMonthBtn.addEventListener('click', () => {
    calMonth--;
    if (calMonth < 0) { calMonth = 11; calYear--; }
    renderCalendar();
  });
}
if (nextMonthBtn) {
  nextMonthBtn.addEventListener('click', () => {
    calMonth++;
    if (calMonth > 11) { calMonth = 0; calYear++; }
    renderCalendar();
  });
}
if (todayBtn) {
  todayBtn.addEventListener('click', () => {
    const today = new Date();
    calYear = today.getFullYear();
    calMonth = today.getMonth();
    selectedDateKey = getLocalDateKey(today);
    renderCalendar();
    updateDayView();
  });
}

if (saveDiaryBtn && moodInput) {
  saveDiaryBtn.addEventListener('click', () => {
    const text = moodInput.value.trim();
    const stress = slider ? Number(slider.value) : 5;
    if (!text && selectedMoodTags.length === 0 && currentPhotos.length === 0) {
      alert('先點選心情標籤、上傳照片或寫幾句話再儲存吧');
      return;
    }

    checkSensitiveWords(text);
    const diaries = getSavedDiaries();
    const shouldShowOnHome = Boolean(pinToHomeCheckbox && pinToHomeCheckbox.checked && currentPhotos.length > 0);

    try {
      if (editingDiaryId) {
        const idx = diaries.findIndex(d => d.id === editingDiaryId);
        if (idx !== -1) {
          diaries[idx] = {
            ...diaries[idx],
            stress,
            tags: [...selectedMoodTags],
            text: text || '（今日僅記錄心情標籤）',
            photos: [...currentPhotos],
            photo: '',
            showOnHome: shouldShowOnHome
          };
        }
        localStorage.setItem('mindOasis_diaries', JSON.stringify(diaries));
        showCalendarView();
      } else {
        const nowObj = new Date();
        const timeOnly = nowObj.toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
        const readableDate = formatReadableDate(selectedDateKey);

        diaries.unshift({
          id: Date.now(),
          dateKey: selectedDateKey,
          date: `${readableDate} ${timeOnly}`,
          timeOnly,
          stress,
          tags: [...selectedMoodTags],
          text: text || '（今日僅記錄心情標籤）',
          photos: [...currentPhotos],
          showOnHome: shouldShowOnHome
        });

        localStorage.setItem('mindOasis_diaries', JSON.stringify(diaries));
        showCalendarView();
      }
    } catch (err) {
      alert('瀏覽器本機儲存空間已滿，請刪除幾張舊照片或舊日記後再試一次。');
    }
  });
}

// ==========================================
// 首頁 4：生活微光照片回憶相框
// ==========================================
let homeMemoryIndex = 0;

function getHomePinnedMemories() {
  const diaries = getSavedDiaries();
  const list = [];
  diaries.forEach(entry => {
    if (!entry.showOnHome) return;
    const photos = getEntryPhotos(entry);
    photos.forEach(src => {
      list.push({
        src,
        dateKey: entry.dateKey,
        mood: entry.tags?.[0] || '生活片段',
        caption: entry.text
      });
    });
  });
  return list;
}

function renderHomeMemories() {
  const displayBox = document.getElementById('home-memory-display');
  const emptyBox = document.getElementById('home-memory-empty');
  const navBtns = document.getElementById('memory-nav-btns');
  const imgEl = document.getElementById('home-memory-img');
  const dateEl = document.getElementById('home-memory-date');
  const moodEl = document.getElementById('home-memory-mood');
  const captionEl = document.getElementById('home-memory-caption');

  if (!displayBox || !emptyBox) return;

  const memories = getHomePinnedMemories();
  if (memories.length === 0) {
    displayBox.classList.add('hidden');
    emptyBox.classList.remove('hidden');
    if (navBtns) navBtns.classList.add('hidden');
    return;
  }

  if (homeMemoryIndex >= memories.length) homeMemoryIndex = 0;
  if (homeMemoryIndex < 0) homeMemoryIndex = memories.length - 1;

  const item = memories[homeMemoryIndex];
  emptyBox.classList.add('hidden');
  displayBox.classList.remove('hidden');
  if (navBtns) navBtns.classList.toggle('hidden', memories.length <= 1);

  if (imgEl) imgEl.src = item.src;
  if (dateEl) dateEl.textContent = item.dateKey;
  if (moodEl) moodEl.textContent = item.mood;
  if (captionEl) captionEl.textContent = item.caption;
}

const prevMemBtn = document.getElementById('prev-memory-btn');
const nextMemBtn = document.getElementById('next-memory-btn');
const memClickArea = document.getElementById('home-memory-click-area');

if (prevMemBtn) {
  prevMemBtn.addEventListener('click', () => {
    homeMemoryIndex--;
    renderHomeMemories();
  });
}
if (nextMemBtn) {
  nextMemBtn.addEventListener('click', () => {
    homeMemoryIndex++;
    renderHomeMemories();
  });
}
if (memClickArea) {
  memClickArea.addEventListener('click', () => {
    const memories = getHomePinnedMemories();
    const target = memories[homeMemoryIndex];
    if (target && target.dateKey) {
      selectedDateKey = target.dateKey;
      const [y, m] = target.dateKey.split('-').map(Number);
      calYear = y;
      calMonth = m - 1;
    }
    navigateTo('checkin');
  });
}

renderCalendar();
updateDayView();
renderHomeMemories();

// ==========================================
// 舒壓角落：Web Audio API 療癒聲景混音器 ＋ 專注與放鬆番茄鐘
// ==========================================
(function initSoundAndPomodoro() {
  const container = document.getElementById('sound-controls');
  if (!container) return;

  let audioCtx = null;
  let chordInterval = null;
  let chordStep = 0;

  const tracks = {
    rain: {
      name: '屋簷細雨',
      desc: '低頻濾波柔和雨聲，隔絕外界干擾',
      volume: 0,
      gainNode: null,
      initialized: false
    },
    wind: {
      name: '林間微風',
      desc: '緩慢呼吸起伏的粉紅噪聲風聲',
      volume: 0,
      gainNode: null,
      initialized: false
    },
    chords: {
      name: '暖木吉他和弦',
      desc: 'Fmaj7 – Em7 – Dm7 – Cmaj7 循環療癒分解和弦',
      volume: 0,
      gainNode: null,
      initialized: false
    },
    binaural: {
      name: 'Alpha 放鬆腦波（432Hz）',
      desc: '雙耳 10Hz 溫柔低頻共振，幫助大腦慢下來',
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
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  }

  function createNoiseBuffer(seconds = 3, isPink = false) {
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
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
        b6 = white * 0.115926;
      } else {
        data[i] = white * 0.18;
      }
    }
    return buffer;
  }

  function setupTrackNodes(key) {
    const t = tracks[key];
    if (t.initialized) return;

    const masterGain = audioCtx.createGain();
    masterGain.gain.value = 0;
    masterGain.connect(audioCtx.destination);
    t.gainNode = masterGain;

    if (key === 'rain') {
      const src = audioCtx.createBufferSource();
      src.buffer = createNoiseBuffer(4, false);
      src.loop = true;

      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 950;

      src.connect(filter);
      filter.connect(masterGain);
      src.start();
    } else if (key === 'wind') {
      const src = audioCtx.createBufferSource();
      src.buffer = createNoiseBuffer(4, true);
      src.loop = true;

      const filter = audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 380;
      filter.Q.value = 1.4;

      const lfo = audioCtx.createOscillator();
      const lfoGain = audioCtx.createGain();
      lfo.frequency.value = 0.12;
      lfoGain.gain.value = 160;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      src.connect(filter);
      filter.connect(masterGain);
      src.start();
      lfo.start();
    } else if (key === 'chords') {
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
          const startTime = audioCtx.currentTime + idx * 0.18;
          const osc = audioCtx.createOscillator();
          const noteGain = audioCtx.createGain();

          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, startTime);

          noteGain.gain.setValueAtTime(0.0001, startTime);
          noteGain.gain.linearRampToValueAtTime(0.11, startTime + 0.35);
          noteGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 3.8);

          osc.connect(noteGain);
          noteGain.connect(masterGain);

          osc.start(startTime);
          osc.stop(startTime + 3.9);
        });
      };

      playChord();
      chordInterval = setInterval(playChord, 4000);
    } else if (key === 'binaural') {
      const merger = audioCtx.createChannelMerger(2);
      const leftOsc = audioCtx.createOscillator();
      const rightOsc = audioCtx.createOscillator();
      const subGain = audioCtx.createGain();
      subGain.gain.value = 0.08;

      leftOsc.type = 'sine';
      rightOsc.type = 'sine';
      leftOsc.frequency.value = 216;
      rightOsc.frequency.value = 226;

      leftOsc.connect(merger, 0, 0);
      rightOsc.connect(merger, 0, 1);
      merger.connect(subGain);
      subGain.connect(masterGain);

      leftOsc.start();
      rightOsc.start();
    }

    t.initialized = true;
  }

  function updatePlayingIndicator() {
    const dot = document.getElementById('sound-playing-dot');
    const anyPlaying = Object.values(tracks).some(t => t.volume > 0);
    if (dot) dot.classList.toggle('hidden', !anyPlaying);
  }

  function setTrackVolume(key, val, fadeTime = 0.08) {
    const num = Math.max(0, Math.min(1, Number(val)));
    if (num > 0) {
      ensureAudioContext();
      setupTrackNodes(key);
    }
    tracks[key].volume = num;
    if (tracks[key].gainNode && audioCtx) {
      tracks[key].gainNode.gain.setTargetAtTime(num, audioCtx.currentTime, fadeTime);
    }

    const sliderEl = document.getElementById(`sound-slider-${key}`);
    const pctEl = document.getElementById(`sound-pct-${key}`);
    const cardEl = document.getElementById(`sound-card-${key}`);
    if (sliderEl) sliderEl.value = Math.round(num * 100);
    if (pctEl) pctEl.textContent = `${Math.round(num * 100)}%`;
    if (cardEl) cardEl.classList.toggle('active', num > 0);

    updatePlayingIndicator();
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
  `).join('');

  Object.keys(tracks).forEach(key => {
    const s = document.getElementById(`sound-slider-${key}`);
    if (s) {
      s.addEventListener('input', (e) => setTrackVolume(key, Number(e.target.value) / 100));
    }
  });

  const presetBtn = document.getElementById('sound-preset-rainy');
  const stopAllBtn = document.getElementById('sound-stop-all');

  if (presetBtn) {
    presetBtn.addEventListener('click', () => {
      setTrackVolume('rain', 0.45);
      setTrackVolume('wind', 0.25);
      setTrackVolume('chords', 0.55);
      setTrackVolume('binaural', 0.2);
    });
  }

  if (stopAllBtn) {
    stopAllBtn.addEventListener('click', () => {
      Object.keys(tracks).forEach(k => setTrackVolume(k, 0));
    });
  }

  // ---- 專注與放鬆番茄鐘邏輯（結束時自動溫柔淡出聲音）----
  const pomoDisplay = document.getElementById('pomo-timer-display');
  const pomoStatus = document.getElementById('pomo-status-text');
  const pomoStartBtn = document.getElementById('pomo-start-btn');
  const pomoResetBtn = document.getElementById('pomo-reset-btn');

  let pomoDefaultSec = 25 * 60;
  let pomoRemainingSec = pomoDefaultSec;
  let pomoInterval = null;
  let pomoRunning = false;

  function formatMMSS(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  function updatePomoUI() {
    if (pomoDisplay) pomoDisplay.textContent = formatMMSS(pomoRemainingSec);
  }

  function stopPomodoroTimer() {
    if (pomoInterval) {
      clearInterval(pomoInterval);
      pomoInterval = null;
    }
    pomoRunning = false;
    if (pomoStartBtn) pomoStartBtn.textContent = '開始計時';
  }

  document.querySelectorAll('.pomo-preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      stopPomodoroTimer();
      document.querySelectorAll('.pomo-preset-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const mins = Number(btn.dataset.pomoMins || 25);
      pomoDefaultSec = mins * 60;
      pomoRemainingSec = pomoDefaultSec;
      updatePomoUI();
      if (pomoStatus) pomoStatus.textContent = `已設定「${btn.dataset.pomoLabel}」，倒數結束將自動淡出聲景。`;
    });
  });

  if (pomoStartBtn) {
    pomoStartBtn.addEventListener('click', () => {
      if (pomoRunning) {
        stopPomodoroTimer();
        pomoStartBtn.textContent = '繼續計時';
        if (pomoStatus) pomoStatus.textContent = '計時已暫停，隨時可以繼續。';
        return;
      }

      // 若目前完全沒有開啟任何環境音，自動貼心開啟輕柔雨聲陪伴
      const anyPlaying = Object.values(tracks).some(t => t.volume > 0);
      if (!anyPlaying) {
        setTrackVolume('rain', 0.35);
      }

      pomoRunning = true;
      pomoStartBtn.textContent = '暫停計時';
      if (pomoStatus) pomoStatus.textContent = '專注與放鬆計時進行中，安心把時間交給現在...';

      pomoInterval = setInterval(() => {
        pomoRemainingSec--;
        updatePomoUI();

        if (pomoRemainingSec <= 0) {
          stopPomodoroTimer();
          pomoRemainingSec = pomoDefaultSec;
          updatePomoUI();
          // 結束時用 1.5 秒時間常數溫柔淡出所有聲音
          Object.keys(tracks).forEach(k => setTrackVolume(k, 0, 1.5));
          if (pomoStatus) pomoStatus.textContent = '計時完成，背景聲景已為你溫柔淡出。辛苦了，起來伸個懶腰吧。';
        }
      }, 1000);
    });
  }

  if (pomoResetBtn) {
    pomoResetBtn.addEventListener('click', () => {
      stopPomodoroTimer();
      pomoRemainingSec = pomoDefaultSec;
      updatePomoUI();
      if (pomoStatus) pomoStatus.textContent = '已重設計時器。';
    });
  }
})();

// ==========================================
// 舒壓角落：捏捏樂（軟綿雲朵捏捏團 ＋ 療癒氣泡紙）
// ==========================================
(function initSquishyToys() {
  let toyAudioCtx = null;

  function playPopSound(isSquish = false) {
    try {
      if (!toyAudioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        toyAudioCtx = new AudioContextClass();
      }
      if (toyAudioCtx.state === 'suspended') toyAudioCtx.resume();

      const nowT = toyAudioCtx.currentTime;
      const osc = toyAudioCtx.createOscillator();
      const gain = toyAudioCtx.createGain();

      if (isSquish) {
        // 軟綿團低頻 Q 彈音效
        osc.type = 'sine';
        osc.frequency.setValueAtTime(210, nowT);
        osc.frequency.exponentialRampToValueAtTime(110, nowT + 0.14);
        gain.gain.setValueAtTime(0.16, nowT);
        gain.gain.exponentialRampToValueAtTime(0.001, nowT + 0.16);
        osc.connect(gain);
        gain.connect(toyAudioCtx.destination);
        osc.start(nowT);
        osc.stop(nowT + 0.17);
      } else {
        // 氣泡紙清脆「啵」一聲
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(420 + Math.random() * 140, nowT);
        osc.frequency.exponentialRampToValueAtTime(95, nowT + 0.065);
        gain.gain.setValueAtTime(0.2, nowT);
        gain.gain.exponentialRampToValueAtTime(0.001, nowT + 0.07);
        osc.connect(gain);
        gain.connect(toyAudioCtx.destination);
        osc.start(nowT);
        osc.stop(nowT + 0.08);
      }
    } catch (e) {}
  }

  // 1. 軟綿雲朵捏捏團
  const blobBtn = document.getElementById('squishy-blob-btn');
  const squishBadge = document.getElementById('squish-count-badge');
  let squishCount = 0;

  if (blobBtn) {
    blobBtn.addEventListener('click', () => {
      squishCount++;
      if (squishBadge) squishBadge.textContent = `已按壓 ${squishCount} 次`;
      playPopSound(true);

      blobBtn.classList.remove('squishing');
      void blobBtn.offsetWidth; // 觸發重繪重播動畫
      blobBtn.classList.add('squishing');
    });
  }

  document.querySelectorAll('.blob-tint').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.blob-tint').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      if (blobBtn) blobBtn.style.background = btn.dataset.blobBg;
    });
  });

  // 2. 無限療癒氣泡紙
  const bubbleGrid = document.getElementById('bubble-wrap-grid');
  const bubbleBadge = document.getElementById('bubble-count-badge');
  const resetBubblesBtn = document.getElementById('reset-bubbles-btn');
  const BUBBLE_TOTAL = 24;
  let poppedTotal = 0;

  function buildBubbleSheet() {
    if (!bubbleGrid) return;
    bubbleGrid.innerHTML = Array.from({ length: BUBBLE_TOTAL }, (_, i) => `
      <button type="button" class="bubble-cell" data-idx="${i}" aria-label="氣泡 ${i + 1}"></button>
    `).join('');

    bubbleGrid.querySelectorAll('.bubble-cell').forEach(cell => {
      cell.addEventListener('click', () => {
        if (cell.classList.contains('popped')) return;
        cell.classList.add('popped');
        poppedTotal++;
        if (bubbleBadge) bubbleBadge.textContent = `已捏破 ${poppedTotal} 顆`;
        playPopSound(false);

        const remaining = bubbleGrid.querySelectorAll('.bubble-cell:not(.popped)').length;
        if (remaining === 0) {
          setTimeout(buildBubbleSheet, 550);
        }
      });
    });
  }

  if (resetBubblesBtn) {
    resetBubblesBtn.addEventListener('click', buildBubbleSheet);
  }

  buildBubbleSheet();
})();
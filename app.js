// ==========================================
// 頁面切換與「舒壓角落」子分頁聯動
// ==========================================
function switchRelaxTab(tabName) {
  const artPanel = document.getElementById('relax-art-panel');
  const soundPanel = document.getElementById('relax-sound-panel');
  document.querySelectorAll('.relax-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.relaxTarget === tabName);
  });
  if (artPanel && soundPanel) {
    artPanel.classList.toggle('hidden', tabName !== 'art');
    soundPanel.classList.toggle('hidden', tabName !== 'sound');
  }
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

// ==========================================
// 獨立 AI 樹洞陪聊分頁（精緻訊息列 ＋ 呼吸思考動畫 ＋ 聯動繪畫引導）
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

// 初始化預設歡迎訊息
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
// 多張日記照片上傳與輕量壓縮（上限 10 張）
// ==========================================
const MAX_PHOTOS_PER_ENTRY = 10;
const photoInput = document.getElementById('diary-photo-input');
const photoPreviewGrid = document.getElementById('diary-photo-preview-grid');
let currentPhotos = [];

function renderPhotoPreviews() {
  if (!photoPreviewGrid) return;
  if (currentPhotos.length === 0) {
    photoPreviewGrid.innerHTML = '';
    photoPreviewGrid.classList.add('hidden');
    if (photoInput) photoInput.value = '';
    return;
  }

  photoPreviewGrid.classList.remove('hidden');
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

function getLocalDateKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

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

function escapeHTML(str) {
  return String(str).replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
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
  renderPhotoPreviews();
}

function showCalendarView() {
  resetEditorFields();
  if (diaryCalendarView) diaryCalendarView.classList.remove('hidden');
  if (diaryEditorWrapper) diaryEditorWrapper.classList.add('hidden');
  renderCalendar();
  updateDayView();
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

      return `
        <div class="diary-entry-card">
          <div class="diary-entry-header">
            <span>紀錄時間 ${escapeHTML(item.timeOnly || item.date)}</span>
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
            photo: ''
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
          photos: [...currentPhotos]
        });

        localStorage.setItem('mindOasis_diaries', JSON.stringify(diaries));
        showCalendarView();
      }
    } catch (err) {
      alert('瀏覽器本機儲存空間已滿，請刪除幾張舊照片或舊日記後再試一次。');
    }
  });
}

renderCalendar();
updateDayView();

// ==========================================
// 舒壓角落：Web Audio API 療癒和弦與白噪音混音器
// ==========================================
(function initSoundMixer() {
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

  function setTrackVolume(key, val) {
    const num = Math.max(0, Math.min(1, Number(val)));
    if (num > 0) {
      ensureAudioContext();
      setupTrackNodes(key);
    }
    tracks[key].volume = num;
    if (tracks[key].gainNode && audioCtx) {
      tracks[key].gainNode.gain.setTargetAtTime(num, audioCtx.currentTime, 0.08);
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
})();
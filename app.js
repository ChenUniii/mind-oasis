// ==========================================
// 頁面切換與基礎互動
// ==========================================
function navigateTo(targetId) {
  document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));
  const targetPage = document.getElementById(targetId);
  if (targetPage) targetPage.classList.add('active');

  document.querySelectorAll('.nav-item').forEach(nav => {
    nav.classList.toggle('active', nav.dataset.go === targetId);
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

document.querySelectorAll('[data-go]').forEach(el => {
  el.addEventListener('click', () => navigateTo(el.dataset.go));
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
  if (hour < 12) greetingEl.textContent = '☀️ 早安，新的一天慢慢來就好';
  else if (hour < 18) greetingEl.textContent = '🌤️ 午安，忙累了就進來喘口氣吧';
  else greetingEl.textContent = '🌙 晚安，辛苦了一整天，把煩惱交給我吧';
}

const dateStr = now.toLocaleDateString('zh-TW', { month: 'long', day: 'numeric', weekday: 'short' });
const topDate = document.getElementById('today-date');
const diaryDate = document.getElementById('diary-date-label');
if (topDate) topDate.textContent = dateStr;
if (diaryDate) diaryDate.textContent = `📅 ${dateStr}`;

// ==========================================
// 🔑 Gemini API Key 儲存與讀取
// ==========================================
const apiKeyInput = document.getElementById('gemini-api-key');
const saveKeyBtn = document.getElementById('save-api-key');

if (apiKeyInput) {
  apiKeyInput.value = localStorage.getItem('mindOasis_geminiKey') || '';
}
if (saveKeyBtn && apiKeyInput) {
  saveKeyBtn.addEventListener('click', () => {
    const key = apiKeyInput.value.trim();
    if (!key) return alert('請先貼上 Gemini API Key');
    localStorage.setItem('mindOasis_geminiKey', key);
    alert('✅ API Key 已儲存在你的瀏覽器中！');
  });
}

// ==========================================
// 💬 日記 AI 心理陪伴（CBT 引導 ＋ 多輪深聊 ＋ 聯動繪畫引導）
// ==========================================
const analyzeBtn = document.getElementById('analyze-btn');
const moodInput = document.getElementById('mood-input');
const chatContainer = document.getElementById('ai-chat-container');
const chatHistoryEl = document.getElementById('ai-chat-history');
const followupInput = document.getElementById('chat-followup-input');
const sendFollowupBtn = document.getElementById('send-followup-btn');

let conversationHistory = [];

const SYSTEM_INSTRUCTION = `
你是一位溫暖、具心理學素養的數位情緒陪伴者（結合認知行為療法 CBT 與正念引導），服務對象是台灣的大學生與年輕族群，請使用自然、溫柔、口語的繁體中文回覆。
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

function appendBubble(role, text) {
  const div = document.createElement('div');
  div.className = `chat-bubble ${role}`;
  div.textContent = text;
  chatHistoryEl.appendChild(div);
  chatHistoryEl.scrollTop = chatHistoryEl.scrollHeight;
}

if (analyzeBtn && moodInput) {
  analyzeBtn.addEventListener('click', async () => {
    const diaryText = moodInput.value.trim();
    const stress = slider ? slider.value : 5;
    if (!diaryText) {
      alert('先在日記本裡寫幾句話吧，哪怕只有幾個字也沒關係 🌿');
      return;
    }

    chatContainer.classList.remove('hidden');
    chatHistoryEl.innerHTML = '';
    conversationHistory = [];
    analyzeBtn.disabled = true;
    analyzeBtn.textContent = '🌿 AI 正在用心閱讀你的日記...';

    const firstPrompt = `
使用者目前的緊繃指數為 ${stress}/10，寫下了這篇情緒日記：
「${diaryText}」

請嚴格回傳以下 JSON 格式（不要加 Markdown 標記）：
{
  "reply": "給使用者的溫暖同理與一個蘇格拉底式小提問",
  "artPrompts": [
    "根據這篇日記量身訂做的第一句正念繪畫引導語（25-40字）",
    "根據這篇日記量身訂做的第二句正念繪畫引導語（25-40字）"
  ]
}`;

    conversationHistory.push({ role: 'user', parts: [{ text: firstPrompt }] });

    try {
      const rawText = await callGeminiAPI(conversationHistory, true);
      const parsed = JSON.parse(rawText);

      if (Array.isArray(parsed.artPrompts) && parsed.artPrompts.length > 0) {
        localStorage.setItem('mindOasis_aiArtGuides', JSON.stringify(parsed.artPrompts));
      }

      conversationHistory.push({ role: 'model', parts: [{ text: parsed.reply }] });
      appendBubble('ai', parsed.reply);
    } catch (err) {
      if (err.message === 'NO_KEY') {
        appendBubble('ai', '⚠️ 尚未設定 Gemini API Key！請點開上方的「🔑 設定 Gemini API Key」貼上金鑰後再試一次喔。');
      } else {
        appendBubble('ai', `連線發生一點小狀況（${err.message}），請確認 API Key 是否正確或稍後再試。`);
      }
    } finally {
      analyzeBtn.disabled = false;
      analyzeBtn.textContent = '✨ 重新分析這篇日記';
    }
  });
}

async function handleFollowup() {
  const userReply = followupInput.value.trim();
  if (!userReply) return;

  followupInput.value = '';
  appendBubble('user', userReply);
  conversationHistory.push({ role: 'user', parts: [{ text: userReply }] });

  sendFollowupBtn.disabled = true;
  try {
    const aiReply = await callGeminiAPI(conversationHistory, false);
    conversationHistory.push({ role: 'model', parts: [{ text: aiReply }] });
    appendBubble('ai', aiReply);
  } catch (err) {
    appendBubble('ai', `回覆失敗：${err.message}`);
  } finally {
    sendFollowupBtn.disabled = false;
  }
}

if (sendFollowupBtn && followupInput) {
  sendFollowupBtn.addEventListener('click', handleFollowup);
  followupInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleFollowup();
  });}

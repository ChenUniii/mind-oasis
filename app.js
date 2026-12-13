// 統一頁面切換函式（支援首頁卡片、返回按鈕、底部導覽列連動）
function navigateTo(targetId) {
  // 切換頁面顯示
  document.querySelectorAll('.page').forEach(page => {
    page.classList.remove('active');
  });
  const targetPage = document.getElementById(targetId);
  if (targetPage) {
    targetPage.classList.add('active');
  }

  // 同步更新底部導覽列亮起狀態
  document.querySelectorAll('.nav-item').forEach(nav => {
    nav.classList.toggle('active', nav.dataset.go === targetId);
  });

  // 切換頁面時自動捲動回頂部，還原真實 App 手感
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// 綁定所有帶有 data-go 屬性的卡片與按鈕
document.querySelectorAll('[data-go]').forEach(el => {
  el.addEventListener('click', () => {
    navigateTo(el.dataset.go);
  });
});

// 壓力滑桿數值即時顯示
const slider = document.getElementById('stress-slider');
const stressVal = document.getElementById('stress-val');
if (slider && stressVal) {
  slider.addEventListener('input', () => {
    stressVal.textContent = slider.value;
  });
}

// 依時間自動顯示暖心問候語與今日日期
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
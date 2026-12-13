// 分頁切換邏輯
const tabBtns = document.querySelectorAll('.tab-btn');
const sections = document.querySelectorAll('.tab-section');

tabBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    tabBtns.forEach(b => b.classList.remove('active'));
    sections.forEach(s => s.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.target).classList.add('active');
  });
});

// 壓力滑桿數值即時顯示
const slider = document.getElementById('stress-slider');
const stressVal = document.getElementById('stress-val');
slider.addEventListener('input', () => {
  stressVal.textContent = slider.value;
});
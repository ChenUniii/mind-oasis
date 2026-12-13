// ==========================================
// 模組二：繪畫療癒小館（曼陀羅 / 魔法填色 / 星空流光）
// ==========================================
(function initArtStudio() {
  const lobby = document.getElementById('art-lobby');
  const stage = document.getElementById('art-stage');
  const stageTitle = document.getElementById('current-art-title');
  const backLobbyBtn = document.getElementById('back-to-art-lobby');
  const canvas = document.getElementById('mandala-canvas');
  if (!canvas || !lobby || !stage) return;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const colorPicker = document.getElementById('brush-color');
  const symmetrySelect = document.getElementById('symmetry-count');
  const templateSelect = document.getElementById('coloring-template');
  const clearBtn = document.getElementById('clear-canvas');

  let currentMode = 'mandala'; // 'mandala' | 'coloring' | 'starlight'
  let isDrawing = false;
  let lastX = 0;
  let lastY = 0;
  let particles = [];
  let animFrameId = null;

  // 1. 馬卡龍色票快速選色
  document.querySelectorAll('.swatch').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.swatch').forEach(s => s.classList.remove('active'));
      btn.classList.add('active');
      if (colorPicker) colorPicker.value = btn.dataset.color;
    });
  });

  if (colorPicker) {
    colorPicker.addEventListener('input', () => {
      document.querySelectorAll('.swatch').forEach(s => s.classList.remove('active'));
    });
  }

  // 2. 調整畫布尺寸並依目前模式初始化畫面
  function setupCanvasForMode() {
    if (animFrameId) {
      cancelAnimationFrame(animFrameId);
      animFrameId = null;
    }
    particles = [];

    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width > 0 ? Math.round(rect.width) : 600;
    canvas.height = rect.height > 0 ? Math.round(rect.height) : 480;

    if (currentMode === 'mandala') {
      canvas.style.background = 'radial-gradient(circle at center, #252d28 0%, #171c19 100%)';
      drawMandalaGuide();
    } else if (currentMode === 'coloring') {
      canvas.style.background = '#fffdf9';
      drawColoringTemplate(templateSelect ? templateSelect.value : 'plant');
    } else if (currentMode === 'starlight') {
      canvas.style.background = 'radial-gradient(circle at bottom, #1b2845 0%, #0d1321 100%)';
      startStarlightLoop();
    }
  }

  // 3. 大廳卡片點擊進入對應遊戲
  const modeNames = {
    mandala: '🌸 對稱曼陀羅',
    coloring: '🖍️ 療癒魔法填色',
    starlight: '✨ 星空流光塗鴉'
  };

  document.querySelectorAll('[data-art-mode]').forEach(card => {
    card.addEventListener('click', () => {
      currentMode = card.dataset.artMode;
      stageTitle.textContent = modeNames[currentMode];

      // 顯示對應模式的專屬控制項
      document.querySelectorAll('.mode-opt').forEach(opt => {
        opt.classList.toggle('hidden', opt.dataset.for !== currentMode);
      });

      lobby.classList.add('hidden');
      stage.classList.remove('hidden');

      // 等畫面顯示後立刻抓出實際寬高並初始化畫布
      requestAnimationFrame(() => {
        setupCanvasForMode();
      });
    });
  });

  // 返回選擇大廳
  if (backLobbyBtn) {
    backLobbyBtn.addEventListener('click', () => {
      if (animFrameId) cancelAnimationFrame(animFrameId);
      stage.classList.add('hidden');
      lobby.classList.remove('hidden');
    });
  }

  // 每次點進底部導覽列的「繪畫」時，預設回到大廳讓使用者挑模式
  document.querySelectorAll('[data-go="mandala"]').forEach(btn => {
    btn.addEventListener('click', () => {
      stage.classList.add('hidden');
      lobby.classList.remove('hidden');
    });
  });

  // ==========================================
  // 模式 A：對稱曼陀羅
  // ==========================================
  function drawMandalaGuide() {
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const slices = parseInt(symmetrySelect?.value, 10) || 8;
    const radius = Math.min(cx, cy) * 0.9;

    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.lineWidth = 1;
    for (let i = 0; i < slices; i++) {
      const angle = (i * Math.PI * 2) / slices;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(163, 217, 145, 0.7)';
    ctx.fill();
    ctx.restore();
  }

  function drawSymmetricStroke(x1, y1, x2, y2) {
    const slices = parseInt(symmetrySelect?.value, 10) || 8;
    const angleStep = (Math.PI * 2) / slices;
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const rx1 = x1 - cx, ry1 = y1 - cy;
    const rx2 = x2 - cx, ry2 = y2 - cy;
    const color = colorPicker.value;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.shadowBlur = 12;
    ctx.shadowColor = color;

    for (let i = 0; i < slices; i++) {
      ctx.save();
      ctx.rotate(i * angleStep);
      ctx.beginPath();
      ctx.moveTo(rx1, ry1);
      ctx.lineTo(rx2, ry2);
      ctx.stroke();

      ctx.scale(1, -1);
      ctx.beginPath();
      ctx.moveTo(rx1, ry1);
      ctx.lineTo(rx2, ry2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  // ==========================================
  // 模式 B：療癒魔法填色（線稿 + 點擊區塊自動填色）
  // ==========================================
  function drawColoringTemplate(type) {
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;

    // 先填滿純白底色（確保像素填色演算法邊界精準）
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#2c3531';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (type === 'plant') {
      // 可愛微笑小盆栽線稿
      // 花盆主體
      ctx.beginPath();
      ctx.moveTo(cx - 75, cy + 30);
      ctx.lineTo(cx + 75, cy + 30);
      ctx.lineTo(cx + 55, cy + 140);
      ctx.lineTo(cx - 55, cy + 140);
      ctx.closePath();
      ctx.stroke();

      // 花盆邊緣
      ctx.beginPath();
      ctx.rect(cx - 85, cy + 10, 170, 20);
      ctx.stroke();

      // 中央葉片
      ctx.beginPath();
      ctx.ellipse(cx, cy - 55, 28, 65, 0, 0, Math.PI * 2);
      ctx.stroke();

      // 左葉片
      ctx.beginPath();
      ctx.ellipse(cx - 55, cy - 35, 24, 52, -0.55, 0, Math.PI * 2);
      ctx.stroke();

      // 右葉片
      ctx.beginPath();
      ctx.ellipse(cx + 55, cy - 35, 24, 52, 0.55, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // 雲朵與彎月線稿
      // 大圓月亮
      ctx.beginPath();
      ctx.arc(cx - 20, cy - 35, 70, 0, Math.PI * 2);
      ctx.stroke();

      // 蓬鬆雲朵（由三個重疊圓與底部直線組成閉合區塊）
      ctx.beginPath();
      ctx.arc(cx - 55, cy + 65, 38, Math.PI * 0.5, Math.PI * 1.65);
      ctx.arc(cx, cy + 45, 48, Math.PI * 1.1, Math.PI * 1.9);
      ctx.arc(cx + 58, cy + 65, 38, Math.PI * 1.35, Math.PI * 0.5);
      ctx.closePath();
      ctx.stroke();

      // 小星星
      drawStarOutline(cx + 95, cy - 75, 5, 24, 11);
      drawStarOutline(cx - 110, cy - 85, 5, 18, 8);
    }
  }

  function drawStarOutline(cx, cy, spikes, outerR, innerR) {
    let rot = (Math.PI / 2) * 3;
    let step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerR);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
      rot += step;
    }
    ctx.closePath();
    ctx.stroke();
  }

  // 油漆桶區域填色演算法 (Flood Fill)
  function floodFill(startX, startY, hexColor) {
    const x0 = Math.floor(startX);
    const y0 = Math.floor(startY);
    const w = canvas.width;
    const h = canvas.height;
    if (x0 < 0 || x0 >= w || y0 < 0 || y0 >= h) return;

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    const idx0 = (y0 * w + x0) * 4;
    const targetR = data[idx0], targetG = data[idx0 + 1], targetB = data[idx0 + 2];

    // 點到深色線條框線時不填色
    if (targetR < 70 && targetG < 70 && targetB < 70) return;

    const fillR = parseInt(hexColor.slice(1, 3), 16);
    const fillG = parseInt(hexColor.slice(3, 5), 16);
    const fillB = parseInt(hexColor.slice(5, 7), 16);

    if (Math.abs(targetR - fillR) < 5 && Math.abs(targetG - fillG) < 5 && Math.abs(targetB - fillB) < 5) return;

    const stack = [[x0, y0]];
    const visited = new Uint8Array(w * h);

    while (stack.length > 0) {
      const [x, y] = stack.pop();
      const pos = y * w + x;
      if (visited[pos]) continue;

      const idx = pos * 4;
      const dr = Math.abs(data[idx] - targetR);
      const dg = Math.abs(data[idx + 1] - targetG);
      const db = Math.abs(data[idx + 2] - targetB);

      if (dr <= 35 && dg <= 35 && db <= 35) {
        visited[pos] = 1;
        data[idx] = fillR;
        data[idx + 1] = fillG;
        data[idx + 2] = fillB;
        data[idx + 3] = 255;

        if (x > 0) stack.push([x - 1, y]);
        if (x < w - 1) stack.push([x + 1, y]);
        if (y > 0) stack.push([x, y - 1]);
        if (y < h - 1) stack.push([x, y + 1]);
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  // ==========================================
  // 模式 C：星空流光塗鴉（會呼吸漂浮的星塵粒子）
  // ==========================================
  function spawnStarParticles(x, y) {
    const color = colorPicker.value;
    for (let i = 0; i < 4; i++) {
      particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 1.4,
        vy: (Math.random() - 0.5) * 1.4 - 0.3,
        size: Math.random() * 4 + 2,
        alpha: 1,
        color
      });
    }
  }

  function startStarlightLoop() {
    function render() {
      ctx.fillStyle = 'rgba(13, 19, 33, 0.14)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= 0.008;

        if (p.alpha <= 0) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.shadowBlur = 14;
        ctx.shadowColor = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      animFrameId = requestAnimationFrame(render);
    }
    render();
  }

  // ==========================================
  // 統一指針事件（滑鼠 / 觸控板 / 手機觸控）
  // ==========================================
  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  canvas.addEventListener('pointerdown', (e) => {
    const pos = getPos(e);
    if (currentMode === 'coloring') {
      floodFill(pos.x, pos.y, colorPicker.value);
      return;
    }

    isDrawing = true;
    canvas.setPointerCapture(e.pointerId);
    lastX = pos.x;
    lastY = pos.y;

    if (currentMode === 'mandala') {
      drawSymmetricStroke(lastX, lastY, lastX + 0.5, lastY + 0.5);
    } else if (currentMode === 'starlight') {
      spawnStarParticles(pos.x, pos.y);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!isDrawing) return;
    const pos = getPos(e);

    if (currentMode === 'mandala') {
      drawSymmetricStroke(lastX, lastY, pos.x, pos.y);
    } else if (currentMode === 'starlight') {
      spawnStarParticles(pos.x, pos.y);
    }
    lastX = pos.x;
    lastY = pos.y;
  });

  canvas.addEventListener('pointerup', (e) => {
    isDrawing = false;
    if (canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
  });

  // 切換對稱軸數或填色圖案時重置畫布
  if (symmetrySelect) symmetrySelect.addEventListener('change', setupCanvasForMode);
  if (templateSelect) templateSelect.addEventListener('change', setupCanvasForMode);
  if (clearBtn) clearBtn.addEventListener('click', setupCanvasForMode);
})();
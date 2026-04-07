// 瞑想アプリ メインロジック
(function () {
  'use strict';

  // --- State ---
  let selectedMinutes = 3;
  let remainingSec = 0;
  let timerInterval = null;
  let audio = new MeditationAudio();
  let calendarDate = new Date();

  // --- Storage ---
  const STORAGE_KEY = 'meditation_records';

  function getRecords() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    } catch (_) {
      return {};
    }
  }

  function saveRecord(date) {
    const records = getRecords();
    const key = formatDateKey(date);
    if (!records[key]) {
      records[key] = [];
    }
    records[key].push({
      time: date.toTimeString().slice(0, 5),
      duration: selectedMinutes
    });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  }

  function formatDateKey(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  // --- Screen Navigation ---
  const tabBar = () => document.getElementById('tab-bar');

  function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');

    // 瞑想中はタブバーを非表示
    if (id === 'screen-meditation') {
      tabBar().classList.add('hidden');
    } else {
      tabBar().classList.remove('hidden');
    }

    // タブのアクティブ状態を更新
    document.querySelectorAll('.tab').forEach(t => {
      t.classList.toggle('active', t.dataset.screen === id);
    });
  }

  // --- Timer ---
  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function startMeditation() {
    remainingSec = selectedMinutes * 60;
    document.getElementById('timer-display').textContent = formatTime(remainingSec);
    showScreen('screen-meditation');

    audio.start(remainingSec);

    timerInterval = setInterval(() => {
      remainingSec--;
      document.getElementById('timer-display').textContent = formatTime(remainingSec);

      if (remainingSec <= 0) {
        completeMeditation();
      }
    }, 1000);
  }

  function completeMeditation() {
    clearInterval(timerInterval);
    timerInterval = null;

    audio.playEndBells();
    saveRecord(new Date());

    setTimeout(() => {
      audio.stop();
      showScreen('screen-home');
    }, 5000);
  }

  function stopMeditation() {
    clearInterval(timerInterval);
    timerInterval = null;
    audio.stop();
    showScreen('screen-home');
  }

  // --- Calendar ---
  function renderCalendar() {
    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();

    document.getElementById('calendar-title').textContent =
      `${year}年 ${month + 1}月`;

    const grid = document.getElementById('calendar-grid');
    grid.innerHTML = '';

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const records = getRecords();
    const today = new Date();
    const todayKey = formatDateKey(today);

    let meditatedCount = 0;

    for (let i = 0; i < firstDay; i++) {
      const empty = document.createElement('div');
      empty.className = 'calendar-day empty';
      grid.appendChild(empty);
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dayEl = document.createElement('div');
      dayEl.className = 'calendar-day';
      dayEl.textContent = d;

      const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

      if (key === todayKey) {
        dayEl.classList.add('today');
      }
      if (records[key]) {
        dayEl.classList.add('meditated');
        meditatedCount++;
      }

      grid.appendChild(dayEl);
    }

    document.getElementById('month-stats').textContent =
      meditatedCount > 0 ? `${meditatedCount}日 瞑想しました` : '';
  }

  // --- Icon Generation ---
  function setupIcons() {
    const canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');
    const size = 192;

    ctx.fillStyle = '#1a1a2e';
    ctx.beginPath();
    ctx.arc(96, 96, 96, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#e2b96f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(96, 96, 67, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#e2b96f';
    ctx.beginPath();
    ctx.arc(96, 96, 12, 0, Math.PI * 2);
    ctx.fill();

    const appleIcon = document.querySelector('link[rel="apple-touch-icon"]');
    if (appleIcon) appleIcon.href = canvas.toDataURL('image/png');
  }

  // --- PWA Registration ---
  function registerSW() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  // --- Event Listeners ---
  function init() {
    // 時間選択ボタン
    document.querySelectorAll('.duration-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.duration-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        selectedMinutes = parseInt(btn.dataset.minutes, 10);
      });
    });

    // スタートボタン
    document.getElementById('btn-start').addEventListener('click', startMeditation);

    // ストップボタン
    document.getElementById('btn-stop').addEventListener('click', stopMeditation);

    // タブバー
    document.querySelectorAll('.tab').forEach(tab => {
      tab.addEventListener('click', () => {
        const screen = tab.dataset.screen;
        if (screen === 'screen-calendar') {
          calendarDate = new Date();
          renderCalendar();
        }
        showScreen(screen);
      });
    });

    // 月移動
    document.getElementById('btn-prev-month').addEventListener('click', () => {
      calendarDate.setMonth(calendarDate.getMonth() - 1);
      renderCalendar();
    });

    document.getElementById('btn-next-month').addEventListener('click', () => {
      calendarDate.setMonth(calendarDate.getMonth() + 1);
      renderCalendar();
    });

    setupIcons();
    registerSW();
  }

  document.addEventListener('DOMContentLoaded', init);
})();

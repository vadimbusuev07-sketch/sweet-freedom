(function () {
  // Ждём полной загрузки базового скрипта
  function boot() {
    if (typeof state === 'undefined' || typeof save !== 'function') {
      return setTimeout(boot, 120);
    }

    if (!state.dayNotes) state.dayNotes = {};
    if (!state.theme) state.theme = 'light';
    if (!state.voiceEnabled) state.voiceEnabled = false;
    if (!state.lastSmartWaterNotif) state.lastSmartWaterNotif = null;
    if (!state.voiceAutoRead) state.voiceAutoRead = true;

    // ---------- 1. Тёмная тема ----------
    function applyTheme() {
      const dark = state.theme === 'dark';
      document.body.classList.toggle('dark-mode', dark);
      const btn = document.getElementById('themeToggleBtn');
      if (btn) btn.textContent = dark ? '☀️' : '🌙';
      const sBtn = document.getElementById('settingsThemeToggle');
      if (sBtn) {
        sBtn.textContent = dark ? 'Тёмная ☀️' : 'Светлая 🌙';
        sBtn.className = 'px-4 py-1.5 rounded-full text-xs font-medium border ' +
          (dark ? 'border-amber-400 text-white bg-amber-500' : 'border-amber-300 text-amber-700 bg-white');
      }
    }
    function toggleTheme() {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      save();
      applyTheme();
    }

    const headerActions = document.querySelector('header .flex.items-center.gap-2');
    if (headerActions && !document.getElementById('themeToggleBtn')) {
      const btn = document.createElement('button');
      btn.id = 'themeToggleBtn';
      btn.title = 'Сменить тему';
      btn.className = 'w-9 h-9 rounded-full bg-white/70 border border-amber-200 flex items-center justify-center text-lg hover:bg-amber-50';
      btn.textContent = '🌙';
      btn.addEventListener('click', toggleTheme);
      headerActions.insertBefore(btn, headerActions.firstChild);
    }

    // Добавляем переключатель темы в настройки
    const settingsSpace = document.querySelector('#settingsModal .modal-content .space-y-4');
    if (settingsSpace && !document.getElementById('settingsThemeToggle')) {
      const box = document.createElement('div');
      box.className = 'border-t border-amber-100 pt-4 flex items-center justify-between';
      box.innerHTML = '<span class="text-sm font-medium text-amber-900">Тема оформления</span>';
      const sBtn = document.createElement('button');
      sBtn.id = 'settingsThemeToggle';
      sBtn.type = 'button';
      sBtn.addEventListener('click', toggleTheme);
      box.appendChild(sBtn);
      settingsSpace.appendChild(box);
    }

    // ---------- 2. Заметки к дням ----------
    let noteModal = document.getElementById('dayNoteModal');
    if (!noteModal) {
      noteModal = document.createElement('div');
      noteModal.id = 'dayNoteModal';
      noteModal.className = 'modal-overlay hidden';
      noteModal.innerHTML = `
        <div class="modal-content">
          <div class="flex items-center justify-between mb-2">
            <h2 class="text-lg font-semibold text-amber-900" id="dayNoteTitle">Заметка</h2>
            <button id="closeDayNote" class="w-8 h-8 rounded-full hover:bg-amber-100 text-amber-800 text-xl">×</button>
          </div>
          <p class="text-xs text-amber-600 mb-3">Запиши, как прошёл день, что ел или что чувствовал 💛</p>
          <div class="flex flex-wrap gap-2 mb-3 note-tags-row" id="dayNoteTags">
            <button type="button" class="note-tag-btn" data-tag="Был сильный стресс">😰 Стресс</button>
            <button type="button" class="note-tag-btn" data-tag="Съел(а) сладкое">🍫 Сладкое</button>
            <button type="button" class="note-tag-btn" data-tag="Хороший день без срывов">✨ Хороший день</button>
            <button type="button" class="note-tag-btn" data-tag="Пил(а) много воды">💧 Много воды</button>
            <button type="button" class="note-tag-btn" data-tag="Было трудно удержаться">💪 Было трудно</button>
            <button type="button" class="note-tag-btn" data-tag="Отличное настроение">😊 Отлично</button>
          </div>
          <textarea id="dayNoteText" rows="4" class="w-full px-3 py-2 rounded-xl border border-amber-200 focus:outline-none focus:border-amber-400 text-sm bg-amber-50/50" placeholder="Например: вечером хотелось шоколада, но выпил воды..."></textarea>
          <div class="flex gap-2 mt-4">
            <button id="saveDayNote" class="flex-1 py-2.5 rounded-xl bg-amber-500 text-white text-sm font-medium hover:bg-amber-600">Сохранить</button>
            <button id="deleteDayNote" class="px-4 py-2.5 rounded-xl bg-red-50 text-red-700 text-sm font-medium border border-red-100 hover:bg-red-100">Удалить</button>
          </div>
        </div>`;
      document.body.appendChild(noteModal);
    }
    let currentNoteKey = null;

    function openNote(key) {
      currentNoteKey = key;
      document.getElementById('dayNoteTitle').textContent = 'Заметка на ' + key;
      document.getElementById('dayNoteText').value = state.dayNotes[key] || '';
      noteModal.classList.remove('hidden');
    }
    function closeNote() {
      noteModal.classList.add('hidden');
      currentNoteKey = null;
    }

    document.getElementById('closeDayNote').addEventListener('click', closeNote);
    noteModal.addEventListener('click', (e) => { if (e.target === noteModal) closeNote(); });

    document.querySelectorAll('#dayNoteTags .note-tag-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const ta = document.getElementById('dayNoteText');
        const t = btn.dataset.tag;
        ta.value = ta.value ? (ta.value.trim() + ' • ' + t) : t;
      });
    });

    document.getElementById('saveDayNote').addEventListener('click', () => {
      if (!currentNoteKey) return;
      const txt = document.getElementById('dayNoteText').value.trim();
      if (txt) state.dayNotes[currentNoteKey] = txt;
      else delete state.dayNotes[currentNoteKey];
      save();
      closeNote();
      decorateCalendar();
      renderMonthNotes();
      if (typeof toast === 'function') toast(state.lang === 'ru' ? 'Заметка сохранена 💛' : 'Note saved 💛');
    });

    document.getElementById('deleteDayNote').addEventListener('click', () => {
      if (!currentNoteKey) return;
      delete state.dayNotes[currentNoteKey];
      save();
      closeNote();
      decorateCalendar();
      renderMonthNotes();
    });

    function decorateCalendar() {
      const grid = document.getElementById('calendarGrid');
      if (!grid) return;
      const parts = (state.currentMonth || '').split('-');
      const year = parts[0], month = parts[1];
      if (!year || !month) return;

      Array.from(grid.children).forEach(cell => {
        const dayNum = cell.textContent.trim();
        if (!/^\d{1,2}$/.test(dayNum)) return;
        const key = year + '-' + month + '-' + String(Number(dayNum)).padStart(2, '0');
        cell.dataset.day = key;
        cell.classList.toggle('has-note', !!state.dayNotes[key]);
        if (state.dayNotes[key]) cell.title = state.dayNotes[key];
        if (!cell._noteBound) {
          cell._noteBound = true;
          cell.addEventListener('click', () => openNote(cell.dataset.day));
        }
      });
    }

    function renderMonthNotes() {
      const calTab = document.getElementById('tab-calendar');
      if (!calTab) return;
      let card = document.getElementById('monthNotesCard');
      if (!card) {
        card = document.createElement('div');
        card.id = 'monthNotesCard';
        card.className = 'card cal-dark p-4';
        calTab.insertBefore(card, calTab.children[1] || null);
      }
      const parts = (state.currentMonth || '').split('-');
      const prefix = parts[0] + '-' + parts[1] + '-';
      const entries = Object.entries(state.dayNotes)
        .filter(([k]) => k.startsWith(prefix))
        .sort((a, b) => a[0].localeCompare(b[0]));

      if (!entries.length) {
        card.innerHTML = '<div class="text-xs text-stone-400 text-center">📝 Заметок за этот месяц пока нет. Нажми на любой день в календаре, чтобы добавить запись.</div>';
        return;
      }
      card.innerHTML = '<div class="text-sm font-semibold text-amber-200 mb-2">📝 Заметки за месяц</div>' +
        entries.map(([k, v]) =>
          '<div class="note-list-item mb-1.5" data-note-day="' + k + '">' +
            '<span class="font-medium text-amber-300">' + k.slice(8) + '.' + k.slice(5, 7) + '</span>' +
            '<span class="flex-1 text-left opacity-90 truncate">' + escapeHtml(v) + '</span>' +
            '<span class="opacity-60">✎</span>' +
          '</div>'
        ).join('');
      card.querySelectorAll('[data-note-day]').forEach(el => {
        el.addEventListener('click', () => openNote(el.dataset.noteDay));
      });
    }

    // ---------- 3. Голос Bausch (TTS + STT) ----------
    let lastSpokenText = '';
    let recognition = null;
    let isRecording = false;

    function speakText(text) {
      if (!('speechSynthesis' in window) || !text) return;
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = state.lang === 'en' ? 'en-US' : 'ru-RU';
        u.rate = 1.02;
        u.pitch = 1.06;
        const voices = window.speechSynthesis.getVoices();
        const preferred = voices.find(v => v.lang && v.lang.startsWith(u.lang.slice(0, 2)) && /female|жен|irina|milena|google/i.test(v.name)) ||
                          voices.find(v => v.lang && v.lang.startsWith(u.lang.slice(0, 2)));
        if (preferred) u.voice = preferred;
        window.speechSynthesis.speak(u);
      } catch (e) {}
    }

    function addVoiceButtons() {
      const assistantCard = document.querySelector('#tab-assistant .card');
      if (assistantCard && !document.getElementById('voiceToggleBtn')) {
        const btn = document.createElement('button');
        btn.id = 'voiceToggleBtn';
        btn.type = 'button';
        btn.className = 'mt-1 px-3 py-1 rounded-full text-xs font-medium border border-amber-300 text-amber-700';
        btn.textContent = '🔊 Озвучка: выкл';
        btn.addEventListener('click', () => {
          state.voiceEnabled = !state.voiceEnabled;
          save();
          updateVoiceUI();
          if (!state.voiceEnabled && 'speechSynthesis' in window) window.speechSynthesis.cancel();
        });
        assistantCard.appendChild(btn);
      }

      const form = document.getElementById('chatForm');
      if (form && !document.getElementById('micBtn')) {
        const mic = document.createElement('button');
        mic.id = 'micBtn';
        mic.type = 'button';
        mic.className = 'mic-btn';
        mic.title = 'Сказать голосом';
        mic.textContent = '🎤';
        form.insertBefore(mic, form.querySelector('button[type="submit"]'));

        mic.addEventListener('click', toggleMic);
      }
    }

    function updateVoiceUI() {
      const btn = document.getElementById('voiceToggleBtn');
      if (btn) {
        btn.textContent = state.voiceEnabled ? '🔊 Озвучка: вкл' : '🔊 Озвучка: выкл';
        btn.classList.toggle('voice-btn-active', state.voiceEnabled);
      }
    }

    function toggleMic() {
      const mic = document.getElementById('micBtn');
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) {
        toast(state.lang === 'ru' ? 'Голосовой ввод не поддерживается браузером' : 'Voice input not supported');
        return;
      }
      if (isRecording && recognition) {
        recognition.stop();
        return;
      }
      recognition = new SR();
      recognition.lang = state.lang === 'en' ? 'en-US' : 'ru-RU';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      isRecording = true;
      if (mic) mic.classList.add('recording');

      recognition.onresult = (e) => {
        const text = e.results[0][0].transcript;
        const inp = document.getElementById('chatInput');
        if (inp) inp.value = text;
        if (text && typeof window.sendChat === 'function') {
          window.sendChat(text);
          if (inp) inp.value = '';
        }
      };
      recognition.onend = () => {
        isRecording = false;
        if (mic) mic.classList.remove('recording');
      };
      recognition.onerror = () => {
        isRecording = false;
        if (mic) mic.classList.remove('recording');
      };
      try { recognition.start(); } catch (e) {}
    }

    // Наблюдаем за чатом: озвучка новых сообщений бота
    const chatBox = document.getElementById('chatBox');
    if (chatBox) {
      let lastCount = (state.chat || []).length;
      const obs = new MutationObserver(() => {
        const len = (state.chat || []).length;
        if (len > lastCount) {
          const last = state.chat[len - 1];
          if (last && last.role === 'bot' && state.voiceEnabled && last.text !== lastSpokenText) {
            lastSpokenText = last.text;
            speakText(last.text);
          }
        }
        lastCount = len;
      });
      obs.observe(chatBox, { childList: true });
    }

    // ---------- 4. Расширенная аналитика ----------
    function getWeekRange(offsetWeeks) {
      const now = new Date();
      const day = (now.getDay() + 6) % 7; // Пн=0
      const mon = new Date(now);
      mon.setDate(now.getDate() - day + offsetWeeks * 7);
      mon.setHours(0, 0, 0, 0);
      const sun = new Date(mon);
      sun.setDate(mon.getDate() + 6);
      return { start: mon, end: sun };
    }
    function countInRange(start, end) {
      let clean = 0, relapse = 0;
      const d = new Date(start);
      const tk = todayKey();
      while (d <= end) {
        const k = dateKey(d);
        if (k <= tk) {
          const st = getDayStatus(k);
          if (st === 'clean') clean++;
          else if (st === 'relapse') relapse++;
        }
        d.setDate(d.getDate() + 1);
      }
      return { clean, relapse };
    }

    function renderAnalytics() {
      const calTab = document.getElementById('tab-calendar');
      if (!calTab) return;
      let card = document.getElementById('analyticsCard');
      if (!card) {
        card = document.createElement('div');
        card.id = 'analyticsCard';
        card.className = 'card p-4';
        calTab.appendChild(card);
      }

      const thisWeek = getWeekRange(0);
      const lastWeek = getWeekRange(-1);
      const tw = countInRange(thisWeek.start, thisWeek.end);
      const lw = countInRange(lastWeek.start, lastWeek.end);
      const diff = tw.clean - lw.clean;

      let compareText;
      if (diff > 0) compareText = '🔥 На этой неделе на ' + diff + ' дн. больше, чем на прошлой!';
      else if (diff < 0) compareText = '💛 На этой неделе пока на ' + Math.abs(diff) + ' дн. меньше. Всё получится!';
      else compareText = '✨ На этой неделе столько же чистых дней, как и на прошлой.';

      // 8 недель
      const weeks = [];
      for (let i = -7; i <= 0; i++) {
        const r = getWeekRange(i);
        const c = countInRange(r.start, r.end);
        weeks.push({ label: i === 0 ? 'Сейчас' : ('-' + Math.abs(i) + 'н'), clean: c.clean });
      }
      const maxClean = Math.max(7, ...weeks.map(w => w.clean));

      card.innerHTML = `
        <div class="flex items-center justify-between mb-2">
          <div class="text-sm font-semibold text-amber-900">📈 Расширенная аналитика</div>
          <button id="yearViewBtn" class="text-xs px-3 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200">Годовой обзор</button>
        </div>
        <div class="text-xs text-amber-800 mb-2">${compareText}</div>
        <div class="text-[11px] text-amber-600 mb-1">Чистые дни за 8 недель:</div>
        <div class="analytics-bars">
          ${weeks.map(w => `
            <div class="ab-col">
              <div class="ab-fill" style="height:${Math.round(w.clean / maxClean * 100)}%"></div>
              <div class="ab-lbl">${w.label}</div>
            </div>
          `).join('')}
        </div>
      `;
      const yBtn = document.getElementById('yearViewBtn');
      if (yBtn) yBtn.addEventListener('click', openYearModal);
    }

    let yearModal = document.getElementById('yearModal');
    if (!yearModal) {
      yearModal = document.createElement('div');
      yearModal.id = 'yearModal';
      yearModal.className = 'modal-overlay hidden';
      yearModal.innerHTML = `
        <div class="modal-content cal-dark" style="max-width:520px;">
          <div class="flex items-center justify-between mb-2">
            <h2 id="yearModalTitle" class="text-lg font-semibold text-amber-200">Годовой обзор</h2>
            <button id="closeYearModal" class="w-8 h-8 rounded-full hover:bg-stone-700 text-amber-300 text-xl">×</button>
          </div>
          <div id="yearGrid" class="year-grid"></div>
        </div>`;
      document.body.appendChild(yearModal);
      document.getElementById('closeYearModal').addEventListener('click', () => yearModal.classList.add('hidden'));
      yearModal.addEventListener('click', (e) => { if (e.target === yearModal) yearModal.classList.add('hidden'); });
    }

    function openYearModal() {
      const year = new Date().getFullYear();
      document.getElementById('yearModalTitle').textContent = 'Годовой обзор — ' + year;
      const grid = document.getElementById('yearGrid');
      const tk = todayKey();
      const mNames = (window.T && T[state.lang] && T[state.lang].months) || ['Янв','Фев','Мар','Апр','Май','Июн','Июл','Авг','Сен','Окт','Ноя','Дек'];
      let html = '';
      for (let m = 0; m < 12; m++) {
        const daysInMonth = new Date(year, m + 1, 0).getDate();
        let daysHtml = '';
        for (let d = 1; d <= daysInMonth; d++) {
          const key = year + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
          const st = getDayStatus(key);
          let cls = 'yd';
          if (st === 'clean') cls += ' clean';
          else if (st === 'relapse') cls += ' relapse';
          if (key === tk) cls += ' today';
          daysHtml += '<div class="' + cls + '" title="' + key + '"></div>';
        }
        html += '<div class="year-month"><div class="year-month-title">' + mNames[m] + '</div><div class="year-days">' + daysHtml + '</div></div>';
      }
      grid.innerHTML = html;
      yearModal.classList.remove('hidden');
    }

    // ---------- 5. Умные напоминания о воде ----------
    setInterval(() => {
      if (!state.notificationsEnabled) return;
      if (!('Notification' in window) || Notification.permission !== 'granted') return;
      const now = new Date();
      const hour = now.getHours();
      const minute = now.getMinutes();
      if (minute > 1) return;
      if (typeof inQuietHours === 'function' && inQuietHours(hour)) return;
      if (hour < 8 || hour > 21) return;

      const tk = todayKey();
      const cur = state.water[tk] || 0;
      const remaining = state.waterGoal - cur;
      if (remaining <= 0) return;

      const key = tk + '-' + hour;
      if (state.lastSmartWaterNotif === key) return;

      // отправляем в нечётные часы, чтобы дополнять базовые (чётные)
      if (hour % 2 === 1) {
        const glasses = Math.ceil(remaining / 250);
        const title = state.lang === 'ru' ? 'Умное напоминание о воде 💧' : 'Smart water reminder 💧';
        const body = state.lang === 'ru'
          ? `До цели осталось ${remaining} мл (это ещё ~${glasses} стак.). Сделай небольшой глоток 💛`
          : `Remaining: ${remaining} ml (~${glasses} glasses). Take a small sip 💛`;
        if (typeof sendNotif === 'function') sendNotif(title, body);
        state.lastSmartWaterNotif = key;
        save();
      }
    }, 60000);

    // ---------- Наблюдатели за DOM ----------
    const calGrid = document.getElementById('calendarGrid');
    if (calGrid) {
      const calObs = new MutationObserver(() => {
        decorateCalendar();
        renderMonthNotes();
        renderAnalytics();
      });
      calObs.observe(calGrid, { childList: true });
    }

    // Перехватываем смену вкладок/месяцев для актуализации
    const origRenderAll = window.renderAll;
    if (typeof origRenderAll === 'function') {
      window.renderAll = function () {
        origRenderAll();
        decorateCalendar();
        renderMonthNotes();
        renderAnalytics();
        updateVoiceUI();
        applyTheme();
      };
    }

    // Первичный запуск
    applyTheme();
    addVoiceButtons();
    updateVoiceUI();
    decorateCalendar();
    renderMonthNotes();
    renderAnalytics();
  }

  boot();
})();
(function () {
  const MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b'];

  function getKey() {
    return (typeof state !== 'undefined' && state.geminiKey ? state.geminiKey : '').trim();
  }

  function buildSystemPrompt(isRelapse) {
    const lang = state.lang || 'ru';
    const streak = computeStreak();
    const tk = todayKey();
    const water = state.water[tk] || 0;
    const goal = state.waterGoal || 3000;
    const recent = recentRelapse();
    const notes = state.dayNotes && state.dayNotes[tk] ? ('\n- Заметка пользователя за сегодня: ' + state.dayNotes[tk]) : '';

    if (lang === 'en') {
      return `You are Bausch, a warm, affectionate, cheerful robot assistant in the "Sweet Freedom" app. You help the user reduce sugar consumption and drink water.
Personality: warm, caring, gentle, slightly playful, gentle jokes, always supportive, never judgmental. Reply briefly (1-3 sentences), with warmth and emojis 💛/💧/🤗.
User context:
- Sugar-free streak: ${streak} days.
- Water today: ${water} / ${goal} ml.
- Recent relapse: ${recent || isRelapse ? 'yes, be especially gentle and supportive, no guilt' : 'no'}.${notes}
If the user says they relapsed/ate sugar — first briefly show sadness/compassion, then comfort and support, remind that it's not the end and tomorrow is a new day. Never scold.`;
    }

    return `Ты — Bausch, добрый, ласковый и жизнерадостный робот-помощник в приложении «Сладкая Свобода». Ты помогаешь пользователю сократить потребление сахара и пить воду.
Твои черты: тёплый, заботливый, мягкий, слегка игривый, умеешь ласково шутить, всегда поддерживаешь и никогда не осуждаешь. Обращайся ласково (солнышко, дружок, милый и т.п. умеренно). Отвечай коротко (1–3 предложения), по-человечески, с теплом и эмодзи 💛/💧/🤗.
Текущий контекст пользователя:
- Серия без сахара: ${streak} дн.
- Вода сегодня: ${water} из ${goal} мл.
- Был ли срыв недавно: ${recent || isRelapse ? 'да, недавно был срыв — будь особенно бережным и поддержи его, без чувства вины' : 'нет'}.${notes}
Если пользователь пишет, что сорвался/съел сладкое — сначала коротко расстройся/посочувствуй, затем утешь и поддержи, скажи что это не конец, завтра новый день. Никогда не ругай.`;
  }

  async function askViaProxy(messages) {
    try {
      const resp = await fetch('/.netlify/functions/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages, model: MODELS[0] })
      });
      if (resp.status === 404 || resp.status === 405 || resp.status === 501) {
        state.disableProxy = true;
        save();
        return null;
      }
      if (!resp.ok) return null;
      const data = await resp.json();
      if (data && data.reply) return data.reply.trim();
      if (data && data.choices && data.choices[0] && data.choices[0].message) {
        return (data.choices[0].message.content || '').trim() || null;
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  async function askGroq(userText, isRelapse) {
    const key = getKey();
    const history = (state.chat || []).slice(-10).map(m => ({
      role: m.role === 'user' ? 'user' : 'assistant',
      content: m.text
    }));
    const messages = [
      { role: 'system', content: buildSystemPrompt(isRelapse) },
      ...history
    ];

    // 1. Сначала пробуем серверный прокси (если задеплоена функция)
    const proxyReply = await askViaProxy(messages);
    if (proxyReply) return proxyReply;

    if (!key) {
      if (typeof toast === 'function') {
        toast(state.lang === 'ru' ? 'Вставь ключ Groq в ⚙️ Настройках' : 'Enter Groq key in ⚙️ Settings');
      }
      return null;
    }

    // 2. Прямой запрос к Groq с ключом пользователя
    for (const model of MODELS) {
      try {
        const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + key
          },
          body: JSON.stringify({
            model: model,
            messages: messages,
            temperature: 0.85,
            max_tokens: 220
          })
        });

        if (!resp.ok) {
          const errText = await resp.text().catch(() => '');
          console.error('Groq error', resp.status, errText);
          if (resp.status === 401) {
            if (typeof toast === 'function') {
              toast(state.lang === 'ru' ? 'Groq: неверный ключ (401)' : 'Groq: invalid key (401)');
            }
            return null;
          }
          continue;
        }

        const data = await resp.json();
        const text = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
        if (text) return text.trim();
      } catch (e) {
        console.error('Groq fetch failed', e);
      }
    }

    if (typeof toast === 'function') {
      toast(state.lang === 'ru' ? 'Groq не ответил — смотрю консоль' : 'Groq failed — check console');
    }
    return null;
  }

  window.sendChat = async function (text) {
    if (!text) return;
    state.chat.push({ role: 'user', text });
    save();
    renderChat();

    const isRelapse = detectRelapse(text);
    const isJoke = /(шутк|анекдот|joke|funny|рассмеши)/i.test(text);

    if (isRelapse) {
      setTimeout(() => {
        setRobotState('surprised');
        setTimeout(() => {
          setRobotState('sad');
          setTimeout(() => {
            showReasonModal();
          }, 1400);
        }, 400);
      }, 300);
      return;
    }

    setRobotState(isJoke ? 'laughing' : 'thinking');
    let reply = await askGroq(text, false);
    if (!reply) reply = getBotReply(text, state.lang, false);
    state.chat.push({ role: 'bot', text: reply });
    save();
    renderChat();
    setRobotState('happy');
    setTimeout(() => setRobotState(''), 900);
  };

  window.onReasonPick = async function (reason) {
    hideReasonModal();
    markRelapseToday(reason);
    setRobotState('sad');
    let reply = await askGroq('Я сорвался, причина: ' + reason, true);
    if (!reply) reply = getBotReply('relapse', state.lang, true);
    state.chat.push({ role: 'bot', text: reply });
    save();
    renderChat();
    setTimeout(() => {
      setRobotState('happy');
      setTimeout(() => setRobotState(''), 1000);
    }, 600);
  };

  function bindKeyUI() {
    const saveBtn = document.getElementById('saveGeminiKey');
    const inp = document.getElementById('geminiKeyInput');
    if (!saveBtn || !inp || saveBtn._bound) return;
    saveBtn._bound = true;
    saveBtn.addEventListener('click', () => {
      state.geminiKey = inp.value.trim();
      save();
      if (typeof toast === 'function') {
        toast(state.lang === 'ru' ? 'Ключ сохранён — Bausch ожил! 💛' : 'Key saved — Bausch is alive! 💛');
      }
    });
  }

  function ensureKeyUI() {
    if (document.getElementById('geminiKeyInput')) {
      bindKeyUI();
      return;
    }
    const container = document.querySelector('#settingsModal .modal-content .space-y-4') || document.querySelector('#settingsModal .modal-content');
    if (!container) return;
    const div = document.createElement('div');
    div.className = 'border-t border-amber-100 pt-4';
    div.innerHTML = `
      <label class="block text-sm font-medium text-amber-900 mb-1">Ключ Groq (для Bausch AI)</label>
      <div class="flex gap-2">
        <input id="geminiKeyInput" type="password" placeholder="gsk_..." class="flex-1 px-3 py-2 rounded-xl border border-amber-200 focus:outline-none focus:border-amber-400 text-sm">
        <button id="saveGeminiKey" type="button" class="px-4 py-2 rounded-xl bg-amber-500 text-white text-sm font-medium hover:bg-amber-600">Сохранить</button>
      </div>
      <div class="text-xs text-amber-600 mt-1">Бесплатный ключ: console.groq.com/keys</div>
    `;
    container.appendChild(div);
    bindKeyUI();
  }

  window.addEventListener('load', () => {
    ensureKeyUI();
    const settingsBtn = document.getElementById('settingsBtn');
    if (settingsBtn) {
      settingsBtn.addEventListener('click', () => {
        ensureKeyUI();
        const inp = document.getElementById('geminiKeyInput');
        if (inp) inp.value = state.geminiKey || '';
      });
    }
  });
})();
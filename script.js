// script.js
// Chat logic + FAQ search + typeahead suggestions + nav tabs/year

// -------- DOM REFERENCES -----------------------------------------------------

const chatWindow = document.getElementById('chatWindow');
const typingIndicator = document.getElementById('typingIndicator');
const sendBtn = document.getElementById('sendBtn');
const resetBtn = document.getElementById('resetBtn');
const userInput = document.getElementById('userInput');

// Suggestions container
const ddRoot = document.getElementById('questionSelect');
const ddMenu = ddRoot ? ddRoot.querySelector('[data-dropdown-menu]') : null;

// Nav / views / footer year
const navTabs = document.querySelectorAll('.nav-tab');
const viewChat = document.getElementById('view-chat');
const viewAbout = document.getElementById('view-about');
const yearEl = document.getElementById('year');

// -------- DATA / INDEX -------------------------------------------------------

// faq.json entries look like:
// {
//   "category": "personal" | "technical" | "other",
//   "question": "What is my DOB?",
//   "answer": "Your DOB is stored securely...",
//   "aliases": [...],
//   "keywords": [...],
//   ...
// }
let FAQ = [];

// searchIndex: array of { question, answer, tokens:Set<string> }
let searchIndex = [];

// -------- TEXT HELPERS -------------------------------------------------------

function norm(s) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')   // strip accents
    .replace(/['’]/g, '')             // strip apostrophes
    .replace(/[^a-z0-9\s]/g, ' ')     // non-alphanum → space
    .replace(/\s+/g, ' ')             // collapse whitespace
    .trim();
}

function canonicalize(s) {
  return norm(s);
}

function tokenize(str) {
  const t = canonicalize(str);
  if (!t) return [];
  return t.split(/\s+/).filter(Boolean);
}

function normalizeKeywordList(arr) {
  if (!Array.isArray(arr)) return [];
  return arr
    .map(k => canonicalize(k))
    .filter(Boolean);
}

// -------- INDEX BUILDING -----------------------------------------------------

function buildIndex(entries) {
  searchIndex = entries.map(e => {
    const question = e.question || '';
    const answer = e.answer || '';

    const aliases = Array.isArray(e.aliases) ? e.aliases : [];
    const keywords = normalizeKeywordList(e.keywords);

    // Forms we want to match against: main question + all aliases
    const forms = [question, ...aliases];

    const tokenBag = new Set([
      // tokens from question
      ...forms.flatMap(tokenize),
      // normalized keyword strings
      ...keywords,
    ]);

    return {
      question,
      answer,
      tokens: tokenBag,
    };
  });
}

// -------- SEARCH / MATCHING --------------------------------------------------

function findBestEntry(query) {
  const text = canonicalize(query);
  if (!text) return null;

  const qTokens = text.split(/\s+/);
  if (!qTokens.length) return null;

  let best = null;
  let bestScore = 0;

  for (const entry of searchIndex) {
    let hits = 0;
    for (const t of qTokens) {
      if (entry.tokens.has(t)) hits++;
    }
    if (hits > bestScore) {
      bestScore = hits;
      best = entry;
    }
  }

  // Require at least one keyword overlap
  if (best && bestScore > 0) return best;
  return null;
}

function findBestAnswer(query) {
  const entry = findBestEntry(query);
  return entry?.answer ?? null;
}

// -------- CHAT UI ------------------------------------------------------------

function appendMessage(msg, who) {
  if (!chatWindow) return;
  const el = document.createElement('div');
  el.className = 'msg ' + who;
  el.textContent = msg;
  chatWindow.querySelector('.empty')?.remove();
  chatWindow.appendChild(el);
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

// Generic send path (used when user types manually and presses Enter/Send)
function handleSend(textOverride) {
  const displayText = (textOverride ?? userInput.value).trim();
  if (!displayText) return;

  appendMessage(displayText, 'user');
  userInput.value = '';
  hideSuggestions();
  typingIndicator?.classList.remove('hidden');

  setTimeout(() => {
    const ans =
      findBestAnswer(displayText) ||
      'This is a placeholder response. In a real scenario, AI would generate a precise answer.';
    appendMessage(ans, 'ai');
    typingIndicator?.classList.add('hidden');
  }, 160);
}

// Path used when user clicks a suggestion from dropdown
function answerFromEntry(entry) {
  if (!entry) return;
  appendMessage(entry.question, 'user');
  userInput.value = '';
  hideSuggestions();
  typingIndicator?.classList.remove('hidden');

  setTimeout(() => {
    appendMessage(entry.answer, 'ai');
    typingIndicator?.classList.add('hidden');
  }, 160);
}

// -------- TYPEAHEAD SUGGESTIONS ---------------------------------------------

function getSuggestions(query, limit = 6) {
  const text = canonicalize(query);
  if (!text) return [];
  const qTokens = text.split(/\s+/);
  if (!qTokens.length) return [];

  const scored = [];

  for (const entry of searchIndex) {
    let hits = 0;
    for (const t of qTokens) {
      if (entry.tokens.has(t)) hits++;
    }
    if (hits > 0) {
      scored.push({ entry, score: hits });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map(s => s.entry);
}

function hideSuggestions() {
  if (!ddRoot) return;
  ddRoot.classList.remove('open');
  if (ddMenu) ddMenu.innerHTML = '';
}

function showSuggestions(query) {
  if (!ddRoot || !ddMenu) return;

  ddMenu.innerHTML = '';

  const suggestions = getSuggestions(query);
  if (!suggestions.length) {
    hideSuggestions();
    return;
  }

  ddRoot.classList.add('open');

  suggestions.forEach(entry => {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.className = 'opt';
    btn.type = 'button';
    btn.textContent = entry.question;

    btn.addEventListener('click', ev => {
      ev.stopPropagation();
      hideSuggestions();
      // Directly use that entry's answer
      answerFromEntry(entry);
    });

    li.appendChild(btn);
    ddMenu.appendChild(li);
  });
}

// Show / filter suggestions while typing
if (userInput) {
  userInput.addEventListener('input', e => {
    const q = e.target.value;
    if (!q.trim()) {
      hideSuggestions();
    } else {
      showSuggestions(q);
    }
  });

  userInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSend();
    }
  });
}

// -------- BUTTONS / OUTSIDE CLICK -------------------------------------------

sendBtn?.addEventListener('click', () => handleSend());

resetBtn?.addEventListener('click', () => {
  if (chatWindow) {
    chatWindow.innerHTML = '<div class="empty">Start a conversation...</div>';
  }
  if (userInput) userInput.value = '';
  hideSuggestions();
});

// Close suggestions when clicking outside
document.addEventListener('click', e => {
  if (!ddRoot) return;
  if (!ddRoot.contains(e.target) && e.target !== userInput) {
    hideSuggestions();
  }
});

// -------- NAV TABS + YEAR ----------------------------------------------------

if (yearEl) {
  yearEl.textContent = new Date().getFullYear();
}

if (navTabs.length && viewChat && viewAbout) {
  navTabs.forEach(btn => {
    btn.addEventListener('click', () => {
      navTabs.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const view = btn.dataset.view;
      if (view === 'chat') {
        viewChat.classList.remove('hidden');
        viewAbout.classList.add('hidden');
      } else {
        viewAbout.classList.remove('hidden');
        viewChat.classList.add('hidden');
      }
    });
  });
}

// -------- BOOTSTRAP (load faq.json) -----------------------------------------

async function boot() {
  try {
    const res = await fetch('./faq.json', { cache: 'no-cache' });
    FAQ = await res.json();
    buildIndex(FAQ);
  } catch (err) {
    console.error('Failed to load FAQ:', err);
  }
}

boot();

// Optional: expose handleSend globally (if you ever need it)
window.handleSend = handleSend;

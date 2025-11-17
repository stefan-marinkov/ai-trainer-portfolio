const chatWindow = document.getElementById('chatWindow');
const typingIndicator = document.getElementById('typingIndicator');
const sendBtn = document.getElementById('sendBtn');
const resetBtn = document.getElementById('resetBtn');
const userInput = document.getElementById('userInput');

const catBar = document.getElementById('categoryBar');
const selectRoot = document.getElementById('questionSelect');
const selectTrigger = selectRoot.querySelector('[data-trigger]');
const selectMenu = selectRoot.querySelector('[data-menu]');
const selectLabel = selectRoot.querySelector('[data-label]');

let FAQ = [];
let categories = [];
let currentCategory = null;
let indexByCategory = {};

function norm(s) {
  return s
    .toLowerCase()
    .normalize('NFD').replace(/\p{Diacritic}/gu, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const PHRASE_MAP = [
  { from: /\bdate of birth\b/g, to: 'dob' },
  { from: /\bbirth ?date\b/g, to: 'dob' },
  { from: /\bbirthday\b/g, to: 'dob' },
  { from: /\bd\.?o\.?b\.?\b/g, to: 'dob' }
];

function canonicalize(s) {
  let t = norm(s);
  for (const r of PHRASE_MAP) t = t.replace(r.from, r.to);
  return t.trim();
}

function buildGroups(query) {
  const text = canonicalize(query);
  if (!text) return [];
  const tokens = text.split(/\s+/);
  return tokens.map(t => [t]);
}

function buildIndex(entries) {
  indexByCategory = {};
  categories = [...new Set(entries.map(e => e.category))];
  categories.forEach(cat => (indexByCategory[cat] = []));

  for (const e of entries) {
    const aliases = Array.isArray(e.aliases) ? e.aliases : [];
    const keywords = Array.isArray(e.keywords) ? e.keywords : [];
    const fields = [
      e.question,
      ...aliases,
      ...keywords,
      e.answer
    ].filter(Boolean);
    const hay = canonicalize(fields.join(' '));
    indexByCategory[e.category].push({
      question: e.question,
      answer: e.answer,
      hay
    });
  }
}

function entryMatches(entry, groups) {
  const hay = entry.hay;
  for (const g of groups) {
    let hit = false;
    for (const variant of g) {
      if (hay.includes(variant)) {
        hit = true;
        break;
      }
    }
    if (!hit) return false;
  }
  return true;
}

function findAnswer(query, category) {
  const cat = category || currentCategory;
  const entries = indexByCategory[cat] || [];
  if (!entries.length) return null;

  const groups = buildGroups(query);
  if (!groups.length) return null;

  for (const entry of entries) {
    if (entryMatches(entry, groups)) return entry.answer;
  }
  return null;
}

function appendMessage(msg, who) {
  const el = document.createElement('div');
  el.className = 'msg ' + who;
  el.textContent = msg;
  chatWindow.querySelector('.empty')?.remove();
  chatWindow.appendChild(el);
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

function handleSend(textOverride, opts = {}) {
  const text = (textOverride ?? userInput.value).trim();
  if (!text || !currentCategory) return;

  appendMessage(text, 'user');
  userInput.value = '';
  typingIndicator.classList.remove('hidden');

  setTimeout(() => {
    const ans =
      findAnswer(text, currentCategory) ||
      "This is a placeholder response. In a real scenario, AI would generate a precise answer.";
    appendMessage(ans, 'ai');
    typingIndicator.classList.add('hidden');
    if (opts.resetDropdown) selectLabel.textContent = 'Choose a question';
  }, 160);
}

function populateDropdown() {
  selectMenu.innerHTML = '';
  const rows = FAQ.filter(e => e.category === currentCategory);
  rows.forEach(e => {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.className = 'opt';
    btn.type = 'button';
    btn.textContent = e.question;
    btn.addEventListener('click', ev => {
      ev.stopPropagation();
      selectRoot.classList.remove('open');
      handleSend(e.question, { resetDropdown: true });
    });
    li.appendChild(btn);
    selectMenu.appendChild(li);
  });
}

selectTrigger.addEventListener('click', e => {
  e.stopPropagation();
  selectRoot.classList.toggle('open');
  selectTrigger.setAttribute(
    'aria-expanded',
    selectRoot.classList.contains('open') ? 'true' : 'false'
  );
});

document.addEventListener('click', e => {
  if (!selectRoot.contains(e.target)) {
    selectRoot.classList.remove('open');
    selectTrigger.setAttribute('aria-expanded', 'false');
  }
});

sendBtn.addEventListener('click', () => handleSend());
userInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') handleSend();
});

resetBtn.addEventListener('click', () => {
  chatWindow.innerHTML = '<div class="empty">Start a conversation...</div>';
});

catBar.addEventListener('click', e => {
  const btn = e.target.closest('.chip');
  if (!btn) return;
  currentCategory = btn.dataset.cat;
  catBar.querySelectorAll('.chip').forEach(x => x.classList.remove('active'));
  btn.classList.add('active');
  selectLabel.textContent = 'Choose a question';
  populateDropdown();
});

async function boot() {
  const res = await fetch('./faq.json', { cache: 'no-cache' });
  FAQ = await res.json();
  buildIndex(FAQ);

  currentCategory = FAQ[0]?.category || 'personal';
  const firstChip = document.querySelector(`.chip[data-cat="${currentCategory}"]`);
  if (firstChip) firstChip.classList.add('active');

  populateDropdown();
}

boot();

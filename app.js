const chatWindow = document.getElementById('chatWindow');
const typingIndicator = document.getElementById('typingIndicator');
const sendBtn = document.getElementById('sendBtn');
const resetBtn = document.getElementById('resetBtn');
const userInput = document.getElementById('userInput');

const catBar = document.getElementById('categoryBar');

const ddRoot = document.getElementById('questionSelect');
const ddTrigger = ddRoot.querySelector('[data-dropdown-trigger]');
const ddMenu = ddRoot.querySelector('[data-dropdown-menu]');
const ddLabel = ddRoot.querySelector('[data-dropdown-label]');

const navTabs = document.querySelectorAll('.nav-tab');
const viewChat = document.getElementById('view-chat');
const viewAbout = document.getElementById('view-about');

const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();

let FAQ = [];
let categories = [];
let indexByCategory = {};
let currentScope = 'all';

function norm(s) {
  return s
    .toLowerCase()
    .normalize('NFD').replace(/\p{Diacritic}/gu, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function canonicalize(s) {
  return norm(s);
}

function tokenizeKeywords(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.map(k => canonicalize(k)).filter(Boolean);
}

function buildIndex(entries) {
  indexByCategory = {};
  categories = [...new Set(entries.map(e => e.category))];
  categories.forEach(cat => (indexByCategory[cat] = []));

  for (const e of entries) {
    const kwTokens = new Set(tokenizeKeywords(e.keywords));
    indexByCategory[e.category].push({
      question: e.question,
      answer: e.answer,
      keywords: kwTokens
    });
  }
}

function findAnswerByKeywords(query, scope) {
  const text = canonicalize(query);
  if (!text) return null;
  const tokens = text.split(/\s+/);
  if (!tokens.length) return null;

  const cats = scope === 'all' ? categories : [scope];
  const pool = [];
  for (const c of cats) {
    const list = indexByCategory[c];
    if (list) pool.push(...list);
  }
  if (!pool.length) return null;

  let best = null;
  let bestScore = 0;

  for (const entry of pool) {
    let hits = 0;
    for (const t of tokens) {
      if (entry.keywords.has(t)) hits++;
    }
    if (hits > bestScore) {
      bestScore = hits;
      best = entry;
    }
  }

  if (best && bestScore > 0) return best.answer;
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
  const displayText = (textOverride ?? userInput.value).trim();
  if (!displayText) return;

  appendMessage(displayText, 'user');
  userInput.value = '';
  typingIndicator.classList.remove('hidden');

  const searchText = opts.keyword || displayText;

  setTimeout(() => {
    const ans =
      findAnswerByKeywords(searchText, currentScope) ||
      'This is a placeholder response. In a real scenario, AI would generate a precise answer.';
    appendMessage(ans, 'ai');
    typingIndicator.classList.add('hidden');
    if (opts.resetDropdown) ddLabel.textContent = 'Choose a question';
  }, 160);
}

function populateDropdown() {
  ddMenu.innerHTML = '';
  let rows;
  if (currentScope === 'all') rows = FAQ;
  else rows = FAQ.filter(e => e.category === currentScope);

  rows.forEach(e => {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.className = 'opt';
    btn.type = 'button';
    btn.textContent = e.question;

    const primaryKeyword =
      Array.isArray(e.keywords) && e.keywords.length
        ? e.keywords[0]
        : e.question;

    btn.addEventListener('click', ev => {
      ev.stopPropagation();
      ddRoot.classList.remove('open');
      handleSend(e.question, {
        keyword: primaryKeyword,
        resetDropdown: true
      });
    });

    li.appendChild(btn);
    ddMenu.appendChild(li);
  });
}

ddTrigger.addEventListener('click', e => {
  e.stopPropagation();
  ddRoot.classList.toggle('open');
  ddTrigger.setAttribute(
    'aria-expanded',
    ddRoot.classList.contains('open') ? 'true' : 'false'
  );
});

document.addEventListener('click', e => {
  if (!ddRoot.contains(e.target)) {
    ddRoot.classList.remove('open');
    ddTrigger.setAttribute('aria-expanded', 'false');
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
  const scope = btn.dataset.scope;
  if (!scope) return;
  currentScope = scope;
  catBar.querySelectorAll('.chip').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  ddLabel.textContent = 'Choose a question';
  populateDropdown();
});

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

async function boot() {
  const res = await fetch('./faq.json', { cache: 'no-cache' });
  FAQ = await res.json();
  buildIndex(FAQ);
  populateDropdown();
}

boot();

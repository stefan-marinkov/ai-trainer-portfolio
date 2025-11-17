(function () {
  const dd = document.querySelector('[data-dropdown]');
  if (!dd) return;

  const trigger = dd.querySelector('[data-dropdown-trigger]');
  const menu    = dd.querySelector('[data-dropdown-menu]');
  const label   = dd.querySelector('[data-dropdown-label]');
  const options = Array.from(dd.querySelectorAll('[data-option]'));

  function open() {
    dd.classList.add('open');
    trigger.setAttribute('aria-expanded', 'true');
    (menu.querySelector('button') || trigger).focus();
  }
  function close() {
    dd.classList.remove('open');
    trigger.setAttribute('aria-expanded', 'false');
  }

  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    dd.classList.contains('open') ? close() : open();
  });

  // Close when clicking outside
  document.addEventListener('click', (e) => {
    if (!dd.contains(e.target)) close();
  });

  // Choose option → send immediately + reset label
  options.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const value =
        btn.value ||
        btn.getAttribute('data-value') ||
        btn.textContent.trim();

      if (label) label.textContent = 'Choose a question';
      close();

      if (typeof window.handleSend === 'function') {
        window.handleSend(value, { resetDropdown: true });
      }
    });
  });

  // Accessibility niceties
  dd.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });

  // Optional nav toggle if present
  const navBtn = document.querySelector('.nav-toggle');
  const nav    = document.querySelector('.nav');
  if (navBtn && nav) navBtn.addEventListener('click', () => {
    nav.classList.toggle('open');
  });
})();

(() => {
  const panel = document.querySelector('#ask-panel');
  const launch = document.querySelector('#ask-launch');
  const form = document.querySelector('#ask-form');
  const input = document.querySelector('#ask-question');
  const status = document.querySelector('#ask-status');
  const log = document.querySelector('#ask-log');
  const endpoint = document.querySelector('meta[name="portfolio-chat-endpoint"]').content;
  if (!panel.showModal) return;
  const invite = document.querySelector('#ask-invite');
  const hero = document.querySelector('#ask-hero');
  const example = document.querySelector('#ask-example');
  const mobile = matchMedia('(max-width: 640px)');
  let opener;
  invite.hidden = false;
  form.hidden = example.hidden = !endpoint;
  if (!endpoint) status.textContent = 'Chat is offline. Use the links below.';

  function syncLauncher() {
    launch.hidden = panel.open || invite.getBoundingClientRect().bottom > 0;
  }
  window.addEventListener('scroll', syncLauncher, {passive: true});
  window.addEventListener('resize', syncLauncher);
  syncLauncher();

  function openChat(button) {
    opener = button;
    if (!panel.open) {
      if (mobile.matches) panel.showModal();
      else panel.show();
    }
    syncLauncher();
  }
  hero.onclick = () => openChat(hero);
  launch.onclick = () => openChat(launch);
  example.onclick = () => {
    openChat(example);
    if (!input.disabled) {
      input.value = example.textContent;
      form.requestSubmit();
    }
  };
  mobile.addEventListener('change', () => { if (panel.open) panel.close(); });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && panel.open && !document.querySelector('dialog:modal')) panel.close();
  });
  panel.addEventListener('close', () => {
    syncLauncher();
    if (opener) (launch.hidden ? (opener === example ? example : hero) : launch).focus({preventScroll:true});
    opener = null;
  });
  document.querySelector('#ask-close').onclick = () => panel.close();
  panel.querySelectorAll('nav a').forEach(link => link.addEventListener('click', () => { opener = null; panel.close(); }));

  function append(speaker, message) {
    const line = document.createElement('p');
    const label = document.createElement('strong');
    label.textContent = speaker;
    log.querySelector('.ask-welcome')?.remove();
    line.className = speaker === 'You' ? 'ask-user' : 'ask-answer';
    line.append(label, message);
    log.append(line);
    log.scrollTop = log.scrollHeight;
  }

  let previous;
  form.onsubmit = async event => {
    event.preventDefault();
    const question = input.value.trim();
    if (!question || input.disabled || !endpoint) return;
    input.disabled = form.querySelector('button').disabled = true;
    append('You', question);
    status.textContent = 'Thinking…';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 24000);
    try {
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, previous }), signal: controller.signal
      });
      if (response.status === 429) {
        status.textContent = 'Chat is busy. Try again later or use the links below.';
        return;
      }
      if (!response.ok) throw new Error();
      const { answer } = await response.json();
      if (typeof answer !== 'string' || !answer.trim()) throw new Error();
      append('Assistant', answer);
      previous = { question, answer: answer.slice(0, 1500) };
      input.value = '';
      status.textContent = '';
    } catch {
      status.textContent = 'Couldn’t get a reply. Try again or use the links below.';
    } finally {
      clearTimeout(timeout);
      input.disabled = form.querySelector('button').disabled = false;
      if (panel.open && panel.contains(document.activeElement)) input.focus();
    }
  };
})();

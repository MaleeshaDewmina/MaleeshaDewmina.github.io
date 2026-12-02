(() => {
  const panel = document.querySelector('#ask-panel');
  const launch = document.querySelector('#ask-launch');
  const form = document.querySelector('#ask-form');
  const input = document.querySelector('#ask-question');
  const status = document.querySelector('#ask-status');
  const log = document.querySelector('#ask-log');
  const endpoint = document.querySelector('meta[name="portfolio-chat-endpoint"]').content;
  if (!panel.showModal) return;
  launch.hidden = false;
  form.hidden = !endpoint;
  if (!endpoint) status.textContent = 'Live chat is offline. You can still use the links above.';
  launch.onclick = () => panel.showModal();
  document.querySelector('#ask-close').onclick = () => panel.close();
  panel.querySelectorAll('nav a').forEach(link => link.addEventListener('click', () => panel.close()));

  function append(speaker, message) {
    const line = document.createElement('p');
    const label = document.createElement('strong');
    label.textContent = speaker + ' · ';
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
        status.textContent = 'Chat is busy. Try again later or use the links above.';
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
      status.textContent = 'Couldn’t get a reply. Try again or use the links above.';
    } finally {
      clearTimeout(timeout);
      input.disabled = form.querySelector('button').disabled = false;
      if (panel.open) input.focus();
    }
  };
})();

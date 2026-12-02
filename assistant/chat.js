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

  function appendInline(element, text) {
    const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    parts.forEach((part, index) => {
      if (index % 2 === 0) {
        element.append(part);
        return;
      }
      const bold = part.startsWith('**');
      const span = document.createElement(bold ? 'strong' : 'code');
      span.textContent = bold ? part.slice(2, -2) : part.slice(1, -1);
      element.append(span);
    });
  }

  function tableCells(line = '') {
    return line.includes('|')
      ? line.trim().replace(/^\||\|$/g, '').split('|').map(cell => cell.trim())
      : [];
  }

  function renderAnswer(element, message) {
    const lines = message.split(/\r?\n/);
    for (let index = 0; index < lines.length; index++) {
      const line = lines[index].trim();
      if (!line) continue;
      const headings = tableCells(line);
      const divider = tableCells(lines[index + 1]);
      if (headings.length > 1 && divider.length === headings.length &&
          divider.every(cell => /^:?-{3,}:?$/.test(cell))) {
        const wrapper = document.createElement('div');
        wrapper.className = 'ask-table';
        wrapper.tabIndex = 0;
        wrapper.setAttribute('role', 'region');
        wrapper.setAttribute('aria-label', 'Scrollable answer table');
        const table = document.createElement('table');
        const header = table.createTHead().insertRow();
        for (const heading of headings) {
          const cell = document.createElement('th');
          cell.scope = 'col';
          appendInline(cell, heading);
          header.append(cell);
        }
        const body = table.createTBody();
        index += 1;
        let values = tableCells(lines[index + 1]);
        while (values.length === headings.length) {
          const row = body.insertRow();
          values.forEach(value => appendInline(row.insertCell(), value));
          index += 1;
          values = tableCells(lines[index + 1]);
        }
        wrapper.append(table);
        element.append(wrapper);
      } else {
        const paragraph = document.createElement('p');
        appendInline(paragraph, line.replace(/^#{1,6}\s+/, ''));
        element.append(paragraph);
      }
    }
  }

  function append(speaker, message) {
    const isQuestion = speaker === 'You';
    const entry = document.createElement(isQuestion ? 'p' : 'div');
    const label = document.createElement('strong');
    label.className = 'ask-speaker';
    label.textContent = speaker;
    log.querySelector('.ask-welcome')?.remove();
    entry.className = isQuestion ? 'ask-user' : 'ask-answer';
    entry.append(label);
    if (isQuestion) entry.append(message);
    else renderAnswer(entry, message);
    log.append(entry);
    if (isQuestion) log.scrollTop = log.scrollHeight;
    else log.scrollTop += entry.getBoundingClientRect().top - log.getBoundingClientRect().top - 8;
  }

  function introductionReply(question) {
    const text = question.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    if (/^(?:(?:hi|hey|hello) )?(?:how are you(?: doing)?|how are things|hows it going|whats up)$/.test(text)) {
      return 'Thanks for asking! What would you like to know about Maleesha’s work?';
    }
    if (/^(?:hi|hey|hello|good morning|good afternoon|good evening)(?: there)?$/.test(text)) {
      return 'Hi! What would you like to know about Maleesha’s projects or experience?';
    }
    if (/^(?:what(?: is|s) this(?: (?:ai|chat|assistant|chatbot|bot))?|who are you|what are you|what can you (?:do|help me with)|how (?:can you help|does this (?:ai|chat|assistant|chatbot) work))$/.test(text)) {
      return 'I’m Maleesha’s portfolio assistant. Ask me about his projects, skills, or experience. Try “What did he build with EduMind AI?”';
    }
  }

  let previous;
  form.onsubmit = async event => {
    event.preventDefault();
    const question = input.value.trim();
    if (!question || input.disabled || !endpoint) return;
    append('You', question);
    const reply = introductionReply(question);
    if (reply) {
      append('Assistant', reply);
      input.value = '';
      status.textContent = '';
      input.focus({preventScroll: true});
      return;
    }
    input.disabled = form.querySelector('button').disabled = true;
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
      if (panel.open && panel.contains(document.activeElement)) input.focus({preventScroll: true});
    }
  };
})();

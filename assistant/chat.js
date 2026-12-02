(() => {
  const panel = document.querySelector('#ask-panel');
  const launch = document.querySelector('#ask-launch');
  const form = document.querySelector('#ask-form');
  const input = document.querySelector('#ask-question');
  const status = document.querySelector('#ask-status');
  const log = document.querySelector('#ask-log');
  const endpoint = document.querySelector('meta[name="portfolio-chat-endpoint"]').content;
  if (!panel.showModal) return;
  const mobile = matchMedia('(max-width: 640px)');
  let restoreLauncherFocus = true;
  launch.hidden = false;
  form.hidden = !endpoint;
  if (!endpoint) status.textContent = 'Chat is offline. Use the links below.';

  launch.onclick = () => {
    if (mobile.matches) panel.showModal();
    else panel.show();
    launch.hidden = true;
  };
  mobile.addEventListener('change', () => { if (panel.open) panel.close(); });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && panel.open && !document.querySelector('dialog:modal')) panel.close();
  });
  panel.addEventListener('close', () => {
    launch.hidden = false;
    if (restoreLauncherFocus && !document.activeElement.closest('.project-card')) launch.focus({preventScroll: true});
    restoreLauncherFocus = true;
  });
  document.querySelector('#ask-close').onclick = () => panel.close();
  panel.querySelectorAll('nav a').forEach(link => link.addEventListener('click', () => {
    restoreLauncherFocus = false;
    panel.close();
  }));

  const starters = log.querySelector('.ask-starters');
  starters.hidden = !endpoint;
  starters.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || input.disabled) return;
    input.value = button.textContent;
    form.requestSubmit();
  });

  const projects = window.PORTFOLIO_PROJECTS || [];

  function projectLink(index, label) {
    const link = document.createElement('a');
    link.href = '#projects';
    link.dataset.projectJump = index;
    link.textContent = label;
    return link;
  }

  function normalize(text) {
    return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function appendProjectLinks(entry, message) {
    const text = ' ' + normalize(message) + ' ';
    const aliases = {
      'EduMind AI': 'edumind',
      'HealthTrack Pro': 'healthtrack',
      'SmartMed Pharmacy ERP': 'smartmed',
      'Smart Route Management & Scheduling': 'srmss',
      'Dream Book Shop — Data Analysis': 'dream book shop'
    };
    const matches = projects.flatMap((project, index) => {
      const names = [normalize(project.title), aliases[project.title]];
      return names.some(name => name && text.includes(' ' + name + ' ')) ? [index] : [];
    });
    if (!matches.length) return;
    const links = document.createElement('div');
    links.className = 'ask-project-links';
    matches.forEach(index => links.append(projectLink(index, 'View ' + projects[index].title)));
    entry.append(links);
  }

  function portfolioSummary(asTable) {
    const rows = projects.map((project, index) => ({
      index, title: project.title, stack: project.tags.join(', '),
      highlight: project.highlights?.[0] || project.desc
    }));
    const summary = document.createElement(asTable ? 'div' : 'ul');
    if (asTable) {
      const lines = ['| Project | Technologies | Highlight |', '| --- | --- | --- |',
        ...rows.map(row => '| ' + [row.title, row.stack, row.highlight].map(value => value.replaceAll('|', '/')).join(' | ') + ' |')];
      renderAnswer(summary, lines.join('\n'));
      summary.querySelectorAll('tbody tr').forEach((tr, index) => tr.cells[0].replaceChildren(projectLink(index, rows[index].title)));
    } else {
      summary.className = 'ask-project-summary';
      for (const row of rows) {
        const item = document.createElement('li');
        const tech = document.createElement('small');
        tech.textContent = row.stack;
        item.append(projectLink(row.index, row.title), tech, row.highlight);
        summary.append(item);
      }
    }
    return summary;
  }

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

  function append(speaker, message, question = '') {
    const isQuestion = speaker === 'You';
    const entry = document.createElement(isQuestion ? 'p' : 'div');
    const label = document.createElement('strong');
    label.className = 'ask-speaker';
    label.textContent = speaker;
    log.querySelector('.ask-welcome')?.remove();
    starters.remove();
    entry.className = isQuestion ? 'ask-user' : 'ask-answer';
    entry.append(label);
    if (isQuestion) entry.append(message);
    else if (typeof message === 'string') {
      renderAnswer(entry, message);
      appendProjectLinks(entry, message + ' ' + question);
    } else entry.append(message);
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
    const normalizedQuestion = normalize(question);
    const broadSummary = /\b(?:all (?:of )?(?:(?:his|your|the|maleesha s) )?(?:work|projects)|(?:summari[sz]e|summary|overview|list)\b.*\b(?:his|your|the|maleesha s) (?:work|projects))\b/.test(normalizedQuestion) || /^(?:what projects (?:has|did) (?:maleesha|he|you) (?:built|build|worked on|work on)|(?:list|summarize|summarise) (?:the )?projects)$/.test(normalizedQuestion);
    const reply = introductionReply(question) || (broadSummary && projects.length
      ? portfolioSummary(/\b(?:table|grid|comparison|compare)\b/.test(normalizedQuestion)) : null);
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
      append('Assistant', answer, question);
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

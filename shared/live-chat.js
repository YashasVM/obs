// Unified native YouTube Live Chat renderer for all OBS scenes.
// Polls /api/chat?v=<videoId> from serve.mjs and renders in yash0.in studio style.
window.mountYashasChat = function mountYashasChat(container, opts = {}) {
  if (!container) return;
  const qs = new URLSearchParams(location.search);
  const explicitVideoId = (qs.get('v') || '').trim();
  const fallbackVideoId = (opts.videoId || '').trim();
  const demo = qs.get('demo') === '1' || Boolean(opts.demo);
  const hideHeader = Boolean(opts.hideHeader);
  const maxVisible = Number(opts.maxVisible || 18);

  const DEMO_MESSAGES = [
    { id: 'd1', author: 'arjun_dev', time: '20:24', runs: [{ type: 'text', text: 'yo! camera & overlay look super crisp today' }] },
    { id: 'd2', author: 'mira.k', isMod: true, time: '20:25', runs: [{ type: 'text', text: 'welcome in everyone! drop your questions in chat' }] },
    { id: 'd3', author: 'kieran', time: '20:26', runs: [{ type: 'text', text: 'that liquid chrome & ember webcam rim is insane' }] },
    { id: 'd4', author: 'yashas', isOwner: true, time: '20:27', runs: [{ type: 'text', text: 'going live in a sec — chat matches the whole setup now!' }] },
  ];

  container.innerHTML = `
    <div class="yc-shell">
      ${hideHeader ? '' : `
      <div class="yc-head">
        <div class="yc-head-l"><i class="yc-dot" data-yc-dot></i><span>live chat</span></div>
        <span class="yc-status" data-yc-status>${demo ? 'preview' : 'connecting'}</span>
      </div>`}
      <div class="yc-body">
        <div class="yc-empty" data-yc-empty>
          <span class="yc-empty-dots"><i></i><i></i><i></i></span>
          <p>chat is open</p>
          <small>messages from youtube will appear here</small>
        </div>
        <div class="yc-list" data-yc-list hidden></div>
      </div>
    </div>
  `;

  const dotEl = container.querySelector('[data-yc-dot]');
  const statusEl = opts.externalStatusEl || container.querySelector('[data-yc-status]');
  const emptyEl = container.querySelector('[data-yc-empty]');
  const listEl = container.querySelector('[data-yc-list]');
  const rendered = new Set();

  function esc(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function renderRuns(runs) {
    if (!Array.isArray(runs)) return '';
    return runs.map((r) => {
      if (r.type === 'emoji' && r.url) {
        return `<img class="yc-emoji" src="${esc(r.url)}" alt="${esc(r.alt || '')}">`;
      }
      return esc(r.text || '');
    }).join('');
  }

  function appendMessages(msgs) {
    if (!Array.isArray(msgs) || msgs.length === 0) return;
    let added = false;
    for (const m of msgs.slice(-maxVisible)) {
      if (!m || !m.id || rendered.has(m.id)) continue;
      rendered.add(m.id);
      const cls = ['yc-msg'];
      if (m.isOwner) cls.push('owner');
      if (m.isMod) cls.push('mod');
      if (m.kind === 'superchat') cls.push('superchat');
      else if (m.kind === 'member') cls.push('member');

      const badge = m.isOwner ? '· host' : (m.isMod ? '· mod' : (m.isMember ? '· member' : ''));
      const el = document.createElement('div');
      el.className = cls.join(' ');
      el.innerHTML = `
        <div class="yc-meta">
          <span class="yc-author">${esc(m.author || 'viewer')}</span>
          ${badge ? `<span class="yc-badge">${badge}</span>` : ''}
          ${m.amount ? `<span class="yc-amount">${esc(m.amount)}</span>` : ''}
          <span class="yc-time">${esc(m.time || '')}</span>
        </div>
        <div class="yc-text">${renderRuns(m.runs)}</div>
      `;
      listEl.appendChild(el);
      added = true;
    }
    while (listEl.children.length > maxVisible) {
      listEl.removeChild(listEl.firstElementChild);
    }
    if (added || listEl.children.length > 0) {
      emptyEl.hidden = true;
      listEl.hidden = false;
    }
  }

  if (demo) {
    if (statusEl) statusEl.textContent = 'preview';
    appendMessages(DEMO_MESSAGES);
    return;
  }

  if (!location.protocol.startsWith('http')) {
    if (statusEl) statusEl.textContent = 'offline';
    return;
  }

  let activeVideoId = '';

  async function poll() {
    try {
      const chatUrl = explicitVideoId
        ? `/api/chat?v=${encodeURIComponent(explicitVideoId)}`
        : (fallbackVideoId ? `/api/chat?fallback=${encodeURIComponent(fallbackVideoId)}` : '/api/chat');
      const res = await fetch(chatUrl, { cache: 'no-store' });
      if (!res.ok) throw new Error('chat unavailable');
      const data = await res.json();
      if (data.videoId && data.videoId !== activeVideoId) {
        activeVideoId = data.videoId;
        rendered.clear();
        listEl.innerHTML = '';
        listEl.hidden = true;
        emptyEl.hidden = false;
      }
      const isLive = data.status === 'live';
      if (dotEl) dotEl.classList.toggle('live', isLive);
      if (statusEl) statusEl.textContent = isLive ? 'live' : (data.status === 'offline' ? 'offline' : 'waiting');
      if (Array.isArray(data.messages) && data.messages.length > 0) {
        appendMessages(data.messages);
      }
    } catch {
      if (dotEl) dotEl.classList.remove('live');
      if (statusEl) statusEl.textContent = 'offline';
    }
  }

  poll();
  setInterval(poll, 1500);
};

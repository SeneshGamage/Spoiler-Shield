(() => {
  const SELECTORS = [
    'article[data-testid="tweet"]',            // X
    'shreddit-post', 'shreddit-comment', 'div.thing', // Reddit
    'div[role="article"]',                      // Facebook
    'article',                                  // Instagram / generic
    'ytd-rich-item-renderer', 'ytd-video-renderer', 'ytd-compact-video-renderer',
    'ytd-comment-thread-renderer', 'ytd-reel-item-renderer', // YouTube
    'div[data-e2e="recommend-list-item-container"]', // TikTok
    'div[data-pressable-container="true"]'      // Threads
  ].join(',');

  // Posts containing these look "movie-adjacent" and get sent to the AI judge.
  const BASE_HINTS = /\b(ending|finale|credits|that scene|leak(ed|s)?|spoiler|theat(er|re)|premiere|episode|season|trailer|cameo|dies|died|twist|reveal(ed)?)\b/i;

  let state = { active: false, keywords: [], ai: false, regex: null, topicRe: null };
  const seen = new WeakSet();
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  function buildRegex() {
    const kws = state.keywords.filter(Boolean).map(esc);
    state.regex = kws.length ? new RegExp('(?:^|[^\\w])(' + kws.join('|') + ')(?![\\w])', 'i') : null;
  }

  async function load() {
    const s = await chrome.storage.local.get(['endTime', 'keywords', 'ai', 'enabled', 'topic']);
    const words = (s.topic || '').split(/[^\w]+/).filter(w => w.length > 3).map(esc);
    state.topicRe = words.length ? new RegExp('\\b(' + words.join('|') + ')\\b', 'i') : null;
    state.active = !!s.enabled && Date.now() < (s.endTime || 0);
    state.keywords = s.keywords || [];
    state.ai = !!s.ai;
    buildRegex();
  }

  function postText(el) {
    let t = (el.innerText || '').slice(0, 1500);
    el.querySelectorAll('img[alt], a[aria-label], [aria-label]').forEach(n => {
      const a = n.getAttribute('alt') || n.getAttribute('aria-label');
      if (a) t += ' ' + a;
    });
    return t.slice(0, 2000);
  }

  function hide(el, reason) {
    if (el.querySelector(':scope > .ds-overlay')) return;
    el.classList.add('ds-host', 'ds-hidden');
    const o = document.createElement('div');
    o.className = 'ds-overlay';
    o.innerHTML = '<div>Hidden by Doomsday Shield' + (reason ? ' (' + reason + ')' : '') + '</div>';
    const b = document.createElement('button');
    b.textContent = 'Show anyway';
    b.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); unhide(el); });
    o.appendChild(b);
    el.appendChild(o);
  }

  function unhide(el) {
    el.classList.remove('ds-hidden');
    el.querySelector(':scope > .ds-overlay')?.remove();
  }

  function clearAll() {
    document.querySelectorAll('.ds-hidden').forEach(unhide);
  }

  async function check(el) {
    if (seen.has(el)) return;
    const text = postText(el);
    if (text.length < 3) return;
    seen.add(el);
    if (state.regex && state.regex.test(text)) { hide(el, 'keyword'); return; }
    if (state.ai && (BASE_HINTS.test(text) || (state.topicRe && state.topicRe.test(text)))) {
      hide(el, 'checking…');                       // safe default while the judge decides
      try {
        const r = await chrome.runtime.sendMessage({ type: 'judge', text });
        if (r && r.spoiler) {
          el.querySelector(':scope > .ds-overlay div').textContent = 'Hidden by Doomsday Shield (AI)';
        } else {
          unhide(el);
        }
      } catch { /* leave hidden on error */ }
    }
  }

  let timer;
  function scan() {
    if (!state.active) return;
    clearTimeout(timer);
    timer = setTimeout(() => document.querySelectorAll(SELECTORS).forEach(check), 250);
  }

  chrome.storage.onChanged.addListener(async () => {
    await load();
    if (!state.active) { clearAll(); return; }
    document.querySelectorAll(SELECTORS).forEach(el => seen.delete(el));
    scan();
  });

  load().then(() => {
    new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
    scan();
  });
})();

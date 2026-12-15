const DEFAULT_KEYWORDS = [
  'avengers doomsday', 'avengers: doomsday', 'doomsday', '#avengersdoomsday', 'avengersdoomsday',
  'doctor doom', 'dr doom', 'victor von doom', 'robert downey', 'rdj', 'russo brothers',
  'post-credits', 'post credits', 'mid-credits', 'mid credits',
  'avengers', 'secret wars', 'marvel leak', 'mcu leak'
];

async function hash(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
}

function systemPrompt(topic) {
  return 'You filter social media posts for someone avoiding spoilers for: ' + topic + '. ' +
    'Decide if the post is likely to spoil or discuss it (plot, cast, leaks, reactions, endings, bonus scenes, ' +
    'vague "that ending!" posts, thinly veiled references). Unrelated posts or other titles are NOT spoilers. ' +
    'Reply ONLY with JSON: {"spoiler":true|false,"confidence":0-1,"new_terms":["short distinctive keyword", ...]} ' +
    'new_terms = up to 3 specific names/slang/hashtags from the post worth auto-filtering, or [].';
}

async function callModel(cfg, topic, text) {
  const sys = systemPrompt(topic), user = 'Post:\n' + text;
  if (cfg.provider === 'gemini') {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(cfg.model) + ':generateContent', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': cfg.apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: sys }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 200 }
      })
    });
    if (!r.ok) throw new Error('gemini ' + r.status);
    const d = await r.json();
    return d.candidates[0].content.parts.map(p => p.text || '').join('');
  }
  if (cfg.provider === 'ollama') {
    const r = await fetch('http://localhost:11434/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: cfg.model, stream: false, format: 'json',
        messages: [{ role: 'system', content: sys }, { role: 'user', content: user }] })
    });
    if (!r.ok) throw new Error('ollama ' + r.status);
    return (await r.json()).message.content;
  }
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': cfg.apiKey,
      'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify({ model: cfg.model || 'claude-haiku-5-5', max_tokens: 200, system: sys,
      messages: [{ role: 'user', content: user }] })
  });
  if (!r.ok) throw new Error('anthropic ' + r.status);
  return (await r.json()).content.map(c => c.text || '').join('');
}

async function judge(text) {
  const cfg = await chrome.storage.local.get(['provider', 'model', 'apiKey', 'judgeCache', 'keywords', 'topic']);
  cfg.provider = cfg.provider || 'anthropic';
  const topic = cfg.topic || 'Avengers: Doomsday';
  const judgeCache = cfg.judgeCache || {}, keywords = cfg.keywords || [];
  if (cfg.provider !== 'ollama' && !cfg.apiKey) return { spoiler: true, reason: 'no key' };   // safe default
  if (!cfg.model && cfg.provider !== 'anthropic') return { spoiler: true, reason: 'no model' };
  const key = await hash(topic + '|' + text);
  if (judgeCache[key]) return judgeCache[key];

  let out;
  try {
    const raw = (await callModel(cfg, topic, text)).replace(/```json|```/g, '').trim();
    out = JSON.parse(raw);
  } catch { return { spoiler: true, reason: 'error' }; }

  const result = { spoiler: !!out.spoiler && (out.confidence ?? 1) >= 0.4 };
  judgeCache[key] = result;
  const update = { judgeCache };
  if (result.spoiler && Array.isArray(out.new_terms) && out.new_terms.length) {
    const set = new Set(keywords.map(k => k.toLowerCase()));
    out.new_terms.forEach(t => { t = String(t).trim().toLowerCase(); if (t.length > 2 && t.length < 40) set.add(t); });
    update.keywords = [...set];
  }
  await chrome.storage.local.set(update);
  return result;
}

chrome.runtime.onMessage.addListener((msg, _s, send) => {
  if (msg.type === 'judge') { judge(msg.text).then(send).catch(() => send({ spoiler: true })); return true; }
});

async function start(hours) {
  const { keywords } = await chrome.storage.local.get('keywords');
  const end = Date.now() + hours * 3600 * 1000;
  await chrome.storage.local.set({ enabled: true, endTime: end, keywords: keywords?.length ? keywords : DEFAULT_KEYWORDS });
  chrome.alarms.create('expire', { when: end });
}

async function stop() {
  await chrome.storage.local.set({ enabled: false, judgeCache: {} });
  chrome.alarms.clear('expire');
}

chrome.alarms.onAlarm.addListener(a => { if (a.name === 'expire') stop(); });
chrome.runtime.onMessage.addListener(msg => {
  if (msg.type === 'start') start(msg.hours || 48);
  if (msg.type === 'extend') chrome.storage.local.get('endTime').then(({ endTime }) => {
    const end = Math.max(endTime || Date.now(), Date.now()) + 24 * 3600 * 1000;
    chrome.storage.local.set({ enabled: true, endTime: end });
    chrome.alarms.create('expire', { when: end });
  });
  if (msg.type === 'stop') stop();
});

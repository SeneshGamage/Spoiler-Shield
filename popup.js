const $ = id => document.getElementById(id);

async function render() {
  const s = await chrome.storage.local.get(['enabled', 'endTime', 'ai', 'apiKey', 'keywords', 'topic', 'provider', 'model']);
  const left = (s.endTime || 0) - Date.now();
  $('status').textContent = s.enabled && left > 0
    ? 'Active: ' + Math.floor(left / 3600000) + 'h ' + Math.floor(left % 3600000 / 60000) + 'm left'
    : 'Off';
  $('ai').checked = !!s.ai;
  $('topic').value = s.topic || '';
  $('provider').value = s.provider || 'gemini';
  $('model').value = s.model || '';
  $('key').style.display = $('provider').value === 'ollama' ? 'none' : '';
  $('key').value = s.apiKey || '';
  $('kw').value = (s.keywords || []).join('\n');
}

$('start').onclick = async () => {
  await chrome.storage.local.set({ topic: $('topic').value.trim() });
  await chrome.runtime.sendMessage({ type: 'start', hours: Number($('hours').value) || 48 });
  setTimeout(render, 300);
};
$('clear').onclick = async () => { await chrome.storage.local.set({ keywords: [], judgeCache: {} }); render(); };
$('extend').onclick = async () => { await chrome.runtime.sendMessage({ type: 'extend' }); setTimeout(render, 300); };
$('stop').onclick = async () => { await chrome.runtime.sendMessage({ type: 'stop' }); setTimeout(render, 300); };
$('save').onclick = async () => {
  await chrome.storage.local.set({
    ai: $('ai').checked,
    provider: $('provider').value,
    model: $('model').value.trim(),
    topic: $('topic').value.trim(),
    apiKey: $('key').value.trim(),
    keywords: $('kw').value.split('\n').map(s => s.trim().toLowerCase()).filter(Boolean)
  });
  render();
};
render();

$('provider').onchange = () => { $('key').style.display = $('provider').value === 'ollama' ? 'none' : ''; };

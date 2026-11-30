import { analyzeMessageOnDevice, analyzeUrlOnDevice } from './engine.js';

const tabUrl = document.getElementById('tab-url');
const tabMsg = document.getElementById('tab-msg');
const panelUrl = document.getElementById('panel-url');
const panelMsg = document.getElementById('panel-msg');

const urlInput = document.getElementById('url-input');
const urlScore = document.getElementById('url-score');
const urlBadge = document.getElementById('url-badge');
const urlDomain = document.getElementById('url-domain');
const urlReasons = document.getElementById('url-reasons');

const msgInput = document.getElementById('msg-input');
const msgResult = document.getElementById('msg-result');
const msgScore = document.getElementById('msg-score');
const msgBadge = document.getElementById('msg-badge');
const msgClass = document.getElementById('msg-class');

function badgeClass(level) {
  if (level === 'Critical' || level === 'High') return 'high';
  if (level === 'Medium') return 'med';
  return 'low';
}

function showTab(which) {
  const isUrl = which === 'url';
  tabUrl.classList.toggle('active', isUrl);
  tabMsg.classList.toggle('active', !isUrl);
  panelUrl.classList.toggle('hidden', !isUrl);
  panelMsg.classList.toggle('hidden', isUrl);
}

tabUrl.addEventListener('click', () => showTab('url'));
tabMsg.addEventListener('click', () => showTab('msg'));

async function scanUrl(target) {
  if (!target) return;
  const res = await analyzeUrlOnDevice(target);
  urlScore.textContent = `${res.score} / 100`;
  urlBadge.textContent = `${res.level} Risk`;
  urlBadge.className = `badge ${badgeClass(res.level)}`;
  urlDomain.textContent = res.domain;
  urlReasons.innerHTML = '';
  for (const r of res.reasons) {
    const li = document.createElement('li');
    li.textContent = r;
    urlReasons.appendChild(li);
  }
}

async function scanMessage(text) {
  if (!text) return;
  const res = await analyzeMessageOnDevice(text);
  msgResult.classList.remove('hidden');
  msgScore.textContent = `${res.score} / 100`;
  msgBadge.textContent = `${res.level} Risk`;
  msgBadge.className = `badge ${badgeClass(res.level)}`;
  msgClass.textContent = res.classification;
}

document.getElementById('scan-url-btn').addEventListener('click', () => scanUrl(urlInput.value));
document.getElementById('scan-msg-btn').addEventListener('click', () => scanMessage(msgInput.value));

async function init() {
  chrome.action.setBadgeText({ text: '' });
  const stored = await chrome.storage.local.get('lastContextScan');
  if (stored?.lastContextScan && Date.now() - stored.lastContextScan.timestamp < 30000) {
    const { mode, input } = stored.lastContextScan;
    await chrome.storage.local.remove('lastContextScan');
    if (mode === 'message') {
      showTab('msg');
      msgInput.value = input;
      await scanMessage(input);
      return;
    }
    urlInput.value = input;
    await scanUrl(input);
    return;
  }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const activeUrl = tab?.url && tab.url.startsWith('http') ? tab.url : 'https://secure-login-verify.net/auth';
  urlInput.value = activeUrl;
  await scanUrl(activeUrl);
}

init();

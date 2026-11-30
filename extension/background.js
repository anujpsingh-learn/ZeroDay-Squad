import { analyzeMessageOnDevice, analyzeUrlOnDevice } from './engine.js';

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'cybershield-scan-selection',
    title: 'Scan with CyberShield AI (On-Device)',
    contexts: ['selection', 'link'],
  });
});

chrome.contextMenus.onClicked.addListener(async (info) => {
  if (info.menuItemId !== 'cybershield-scan-selection') return;
  const target = info.linkUrl || info.selectionText || '';
  if (!target) return;

  const isUrl = /^https?:\/\//i.test(target.trim());
  const result = isUrl ? await analyzeUrlOnDevice(target) : await analyzeMessageOnDevice(target);

  await chrome.storage.local.set({
    lastContextScan: {
      mode: isUrl ? 'url' : 'message',
      input: target,
      result,
      timestamp: Date.now(),
    },
  });

  const badgeText = result.score >= 60 ? 'RISK' : result.score >= 25 ? 'WARN' : 'SAFE';
  const badgeColor = result.score >= 60 ? '#BA1A1A' : result.score >= 25 ? '#B45309' : '#047857';
  await chrome.action.setBadgeText({ text: badgeText });
  await chrome.action.setBadgeBackgroundColor({ color: badgeColor });
});

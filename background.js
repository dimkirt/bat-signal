let channelId = null;

function generateChannelId() {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let id = 'bat-';
  for (let i = 0; i < 16; i++) {
    id += chars[Math.floor(Math.random() * chars.length)];
  }
  return id;
}

function generatePin() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

async function init() {
  const result = await chrome.storage.local.get(['channelId', 'pin', 'lastPollTime']);
  channelId = result.channelId || generateChannelId();
  const pin = result.pin || generatePin();
  const lastPollTime = result.lastPollTime || Math.floor(Date.now() / 1000);
  await chrome.storage.local.set({ channelId, pin, lastPollTime });
}

async function getChannelId() {
  if (channelId) return channelId;
  await init();
  return channelId;
}

async function pollMessages() {
  const id = await getChannelId();
  const { lastPollTime } = await chrome.storage.local.get('lastPollTime');
  const since = lastPollTime || Math.floor(Date.now() / 1000);

  try {
    const response = await fetch(
      `https://ntfy.sh/${id}/json?since=${since}&poll=1`
    );
    const text = await response.text();
    const now = Math.floor(Date.now() / 1000);
    await chrome.storage.local.set({ lastPollTime: now, connectionStatus: 'connected' });

    if (!text.trim()) return;

    // ntfy returns one JSON object per line
    const lines = text.trim().split('\n');
    for (const line of lines) {
      try {
        const msg = JSON.parse(line);
        console.log('[bat-signal] received:', msg);
        if (msg.event === 'message' && msg.message) {
          await verifyAndHandle(msg.message);
        }
      } catch (e) {
        console.error('[bat-signal] parse error:', e);
      }
    }
  } catch (err) {
    console.error('[bat-signal] poll failed:', err);
    await chrome.storage.local.set({ connectionStatus: 'disconnected' });
  }
}

async function verifyAndHandle(rawMessage) {
  const { pin } = await chrome.storage.local.get('pin');

  const separatorIndex = rawMessage.indexOf(':');
  if (separatorIndex === -1) return;

  const msgPin = rawMessage.substring(0, separatorIndex);
  const senderName = rawMessage.substring(separatorIndex + 1).trim();

  if (msgPin !== pin || !senderName) return;

  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: 'BAT SIGNAL',
    message: senderName + ' needs you to call them!',
    priority: 2,
    requireInteraction: true
  });

  await playAlarm();
  await openAlertWindow(senderName);
}

async function ensureOffscreenDocument() {
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT']
  });
  if (contexts.length > 0) return;

  await chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['AUDIO_PLAYBACK'],
    justification: 'Play alarm sound for Bat Signal'
  });
}

async function playAlarm() {
  await ensureOffscreenDocument();
  chrome.runtime.sendMessage({ action: 'playAlarm' });
}

async function stopAlarm() {
  await ensureOffscreenDocument();
  chrome.runtime.sendMessage({ action: 'stopAlarm' });
}

let alertWindowId = null;

async function openAlertWindow(senderName) {
  // Close existing alert window if any
  if (alertWindowId) {
    try { await chrome.windows.remove(alertWindowId); } catch {}
    alertWindowId = null;
  }

  const url = 'alert.html?sender=' + encodeURIComponent(senderName);
  const win = await chrome.windows.create({
    url,
    type: 'popup',
    width: 480,
    height: 360,
    focused: true
  });
  alertWindowId = win.id;
}

// Clean up alertWindowId when the window is closed
chrome.windows.onRemoved.addListener((windowId) => {
  if (windowId === alertWindowId) {
    alertWindowId = null;
  }
});

// Poll every 30 seconds (minimum chrome.alarms allows)
chrome.alarms.create('poll', { periodInMinutes: 0.5 });

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'poll') {
    await pollMessages();
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'testAlarm') {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title: 'BAT SIGNAL',
      message: 'Test — this is what it looks like!',
      priority: 2,
      requireInteraction: true
    });
    playAlarm();
    openAlertWindow('Test');
    sendResponse({ ok: true });
  }
  if (message.action === 'stopAlarm') {
    stopAlarm();
  }
  if (message.action === 'getStatus') {
    chrome.storage.local.get(['connectionStatus', 'channelId', 'pin'], (result) => {
      sendResponse(result);
    });
    return true;
  }
});

chrome.runtime.onInstalled.addListener(async () => {
  await init();
  await pollMessages();
});

chrome.runtime.onStartup.addListener(async () => {
  await init();
  await pollMessages();
});

// Poll on first load too
init().then(() => pollMessages());

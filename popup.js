const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const channelIdEl = document.getElementById('channelId');
const pinEl = document.getElementById('pin');
const copyBtn = document.getElementById('copyBtn');
const toast = document.getElementById('toast');
const testBtn = document.getElementById('testBtn');

chrome.runtime.sendMessage({ action: 'getStatus' }, (result) => {
  if (result) {
    const connected = result.connectionStatus === 'connected';
    statusDot.className = 'status-dot ' + (connected ? 'connected' : 'disconnected');
    statusText.textContent = connected ? 'Connected' : 'Disconnected';
    if (result.channelId) channelIdEl.textContent = result.channelId;
    if (result.pin) pinEl.textContent = result.pin;
  }
});

copyBtn.addEventListener('click', async () => {
  const result = await chrome.storage.local.get(['channelId', 'pin']);
  if (result.channelId) {
    const text = 'Bat Signal setup:\n'
      + 'Channel: ' + result.channelId + '\n'
      + 'PIN: ' + result.pin + '\n\n'
      + 'Open the sender page I sent you and enter these, '
      + 'or use HTTP Shortcuts app with:\n'
      + 'POST https://ntfy.sh/' + result.channelId + '\n'
      + 'Body: ' + result.pin + ':YourName';
    await navigator.clipboard.writeText(text);
    toast.textContent = 'Copied setup info!';
    setTimeout(() => { toast.textContent = ''; }, 3000);
  }
});

testBtn.addEventListener('click', () => {
  chrome.runtime.sendMessage({ action: 'testAlarm' });
});

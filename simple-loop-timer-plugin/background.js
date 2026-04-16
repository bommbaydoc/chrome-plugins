const TIMER_ALARM = 'timerDone';

// Set defaults on first install and optionally auto-start
chrome.runtime.onInstalled.addListener(async () => {
  const data = await chrome.storage.local.get(['interval', 'autoStart']);
  const defaults = {};
  if (data.interval === undefined) defaults.interval = 30;
  if (data.autoStart === undefined) defaults.autoStart = true;
  if (Object.keys(defaults).length) {
    await chrome.storage.local.set(defaults);
  }

  const { autoStart, interval } = await chrome.storage.local.get(['autoStart', 'interval']);
  if (autoStart) {
    await startTimer(interval || 30);
  }
});

// Auto-start when Chrome launches (if setting is on)
chrome.runtime.onStartup.addListener(async () => {
  const { autoStart, interval } = await chrome.storage.local.get(['autoStart', 'interval']);
  if (autoStart) {
    await startTimer(interval || 30);
  }
});

async function startTimer(minutes) {
  await chrome.alarms.clear(TIMER_ALARM);
  const mins = Number(minutes);
  const endTime = Date.now() + mins * 60 * 1000;
  await chrome.storage.local.set({ endTime, running: true, chirping: false });
  chrome.alarms.create(TIMER_ALARM, { delayInMinutes: mins });
}

async function stopTimer() {
  await chrome.alarms.clear(TIMER_ALARM);
  await chrome.storage.local.set({ running: false, chirping: false, endTime: null });
}

// Handle alarm firing
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== TIMER_ALARM) return;

  // Mark as chirping so popup can show "Chirping..."
  await chrome.storage.local.set({ running: false, chirping: true, endTime: null });

  // Ensure offscreen document is alive and trigger chirps
  await ensureOffscreen();
  chrome.runtime.sendMessage({ target: 'offscreen', type: 'playChirps' }).catch(() => {
    // Popup or other pages may not be open — ignore errors
  });

  // Wait for 5 chirps (5 × 1s apart) plus a small buffer
  await sleep(5500);

  await chrome.storage.local.set({ chirping: false });

  // Auto-restart the next cycle
  const { interval } = await chrome.storage.local.get('interval');
  await startTimer(interval || 30);
});

// Handle messages from popup
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'start') {
    startTimer(message.minutes).then(() => sendResponse({ ok: true }));
    return true; // keep channel open for async response
  }

  if (message.type === 'stop') {
    stopTimer().then(() => sendResponse({ ok: true }));
    return true;
  }

  if (message.type === 'getState') {
    chrome.storage.local
      .get(['endTime', 'running', 'interval', 'autoStart', 'chirping'])
      .then(sendResponse);
    return true;
  }
});

async function ensureOffscreen() {
  const hasDoc = await chrome.offscreen.hasDocument();
  if (!hasDoc) {
    await chrome.offscreen.createDocument({
      url: chrome.runtime.getURL('offscreen.html'),
      reasons: ['AUDIO_PLAYBACK'],
      justification: 'Play timer alarm chirps when the cycle completes',
    });
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

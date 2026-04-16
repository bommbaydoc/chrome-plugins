const countdownEl = document.getElementById('countdown');
const statusEl = document.getElementById('status');
const intervalInput = document.getElementById('intervalInput');
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const autoStartToggle = document.getElementById('autoStartToggle');

let tickInterval = null;

// Load state from background and initialise UI
async function init() {
  const state = await getState();
  intervalInput.value = state.interval || 30;
  autoStartToggle.checked = !!state.autoStart;

  if (state.chirping) {
    setChirpingUI();
  } else if (state.running && state.endTime) {
    setRunningUI(state.endTime);
  } else {
    setStoppedUI();
  }
}

function getState() {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: 'getState' }, (resp) => {
      resolve(resp || {});
    });
  });
}

// Periodically re-sync with storage in case background changed state
// (e.g. chirping → running again)
function startSync() {
  stopSync();
  tickInterval = setInterval(async () => {
    const state = await getState();
    if (state.chirping) {
      setChirpingUI();
    } else if (state.running && state.endTime) {
      updateCountdown(state.endTime);
      setRunning(true);
    } else {
      setStoppedUI();
      stopSync();
    }
  }, 500);
}

function stopSync() {
  if (tickInterval !== null) {
    clearInterval(tickInterval);
    tickInterval = null;
  }
}

function setRunningUI(endTime) {
  updateCountdown(endTime);
  setRunning(true);
  startSync();
}

function setChirpingUI() {
  countdownEl.textContent = '00:00';
  countdownEl.classList.add('chirping');
  statusEl.textContent = 'Chirping...';
  statusEl.className = 'status chirping';
  startBtn.disabled = true;
  stopBtn.disabled = false;
  intervalInput.disabled = true;
  startSync(); // keep syncing so we catch when it restarts
}

function setStoppedUI() {
  countdownEl.textContent = '--:--';
  countdownEl.classList.remove('chirping');
  statusEl.textContent = 'Stopped';
  statusEl.className = 'status';
  startBtn.disabled = false;
  stopBtn.disabled = true;
  intervalInput.disabled = false;
  stopSync();
}

function setRunning(on) {
  startBtn.disabled = on;
  stopBtn.disabled = !on;
  intervalInput.disabled = on;
  if (on) {
    countdownEl.classList.remove('chirping');
    statusEl.textContent = 'Running';
    statusEl.className = 'status running';
  }
}

function updateCountdown(endTime) {
  const remaining = Math.max(0, endTime - Date.now());
  const totalSecs = Math.ceil(remaining / 1000);
  const m = Math.floor(totalSecs / 60);
  const s = totalSecs % 60;
  countdownEl.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// Start button
startBtn.addEventListener('click', async () => {
  const minutes = parseInt(intervalInput.value, 10);
  if (!minutes || minutes < 1) return;

  startBtn.disabled = true;
  await chrome.runtime.sendMessage({ type: 'start', minutes });

  const state = await getState();
  if (state.running && state.endTime) {
    setRunningUI(state.endTime);
  }
});

// Stop button
stopBtn.addEventListener('click', async () => {
  stopBtn.disabled = true;
  await chrome.runtime.sendMessage({ type: 'stop' });
  setStoppedUI();
});

// Interval input — save new value to storage immediately
// (takes effect at next cycle start)
intervalInput.addEventListener('change', () => {
  const minutes = parseInt(intervalInput.value, 10);
  if (minutes && minutes >= 1) {
    chrome.storage.local.set({ interval: minutes });
  }
});

// Auto-start toggle
autoStartToggle.addEventListener('change', () => {
  chrome.storage.local.set({ autoStart: autoStartToggle.checked });
});

init();

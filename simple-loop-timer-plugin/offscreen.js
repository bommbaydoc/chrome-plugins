// Offscreen document — handles audio playback for the timer alarm.
// Service workers cannot play audio, so we delegate here via chrome.runtime.sendMessage.

chrome.runtime.onMessage.addListener((message) => {
  if (message.target !== 'offscreen') return;
  if (message.type === 'playChirps') {
    playChirps();
  }
});

async function playChirps() {
  for (let i = 0; i < 5; i++) {
    playBell();
    if (i < 4) {
      await sleep(1000);
    }
  }
}

// Synthesize a short bell/chirp tone using Web Audio API — no external file needed.
function playBell() {
  const ctx = new AudioContext();

  // Main tone — descending pitch gives a "ding" quality
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.type = 'sine';
  osc.frequency.setValueAtTime(1047, ctx.currentTime);        // C6
  osc.frequency.exponentialRampToValueAtTime(523, ctx.currentTime + 0.6); // C5

  gain.gain.setValueAtTime(0.6, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.7);

  osc.start(ctx.currentTime);
  osc.stop(ctx.currentTime + 0.7);
  osc.onended = () => ctx.close();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

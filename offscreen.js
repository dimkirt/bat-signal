let currentCtx = null;

chrome.runtime.onMessage.addListener((message) => {
  if (message.action === 'playAlarm') {
    playNokia();
  }
  if (message.action === 'stopAlarm') {
    stopAlarm();
  }
});

function stopAlarm() {
  if (currentCtx) {
    currentCtx.close().catch(() => {});
    currentCtx = null;
  }
}

function playNokia() {
  stopAlarm();

  const ctx = new AudioContext();
  currentCtx = ctx;
  const master = ctx.createGain();
  master.gain.value = 1.0; // MAX volume
  master.connect(ctx.destination);

  const beat = 133; // ms
  const notes = [
    [659.25, 1], [587.33, 1], [369.99, 2], [415.30, 2],
    [523.25, 1], [466.16, 1], [293.66, 2], [329.63, 2],
    [466.16, 1], [415.30, 1], [261.63, 2], [329.63, 2],
    [415.30, 4],
  ];

  let time = ctx.currentTime + 0.05;

  // Play it 6 times — make it impossible to ignore
  for (let r = 0; r < 6; r++) {
    for (const [freq, dur] of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(1.0, time);
      gain.gain.exponentialRampToValueAtTime(0.01, time + dur * (beat / 1000) - 0.01);
      osc.connect(gain);
      gain.connect(master);
      osc.start(time);
      osc.stop(time + dur * (beat / 1000));
      time += dur * (beat / 1000);
    }
    time += 0.3; // pause between repeats
  }

  const totalMs = (time - ctx.currentTime + 1) * 1000;
  setTimeout(() => {
    if (currentCtx === ctx) {
      ctx.close().catch(() => {});
      currentCtx = null;
    }
  }, totalMs);
}

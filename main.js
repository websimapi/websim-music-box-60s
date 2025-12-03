// Main player logic using WebAudio. Starts immediately when user taps box (required gesture).
import { SONGS } from './songs.js';

const DURATION = 60_000; // 60 seconds
const box = document.getElementById('musicBox');
const stateIcon = document.getElementById('stateIcon');
const timeLabel = document.getElementById('timeLabel');
const remaining = document.getElementById('remaining');
const stopBtn = document.getElementById('stopBtn');
const songListEl = document.getElementById('songList');
const progressCircle = document.querySelector('.progress');

let audioCtx = null;
let masterGain = null;
let running = false;
let startTime = 0;
let pausedAt = 0;
let scheduledEvents = [];
let currentSong = SONGS[0];
let raf = null;

// populate song buttons
SONGS.forEach((s, i) => {
  const btn = document.createElement('button');
  btn.className = 'song-btn';
  btn.textContent = s.name;
  btn.setAttribute('role','radio');
  btn.setAttribute('aria-checked', i===0 ? 'true' : 'false');
  btn.onclick = () => {
    if (running) return; // only allow switching while paused
    document.querySelectorAll('.song-btn').forEach(b=>b.setAttribute('aria-checked','false'));
    btn.setAttribute('aria-checked','true');
    currentSong = s;
    // fully stop any audio and reset when changing songs
    fullReset(true);
  };
  songListEl.appendChild(btn);
});

function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.20; // raised for better audibility
    masterGain.connect(audioCtx.destination);
  }
}

function scheduleNote(freq, when, dur) {
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  // use waveform from current song, default to sine
  osc.type = (currentSong && currentSong.wave) ? currentSong.wave : 'sine';
  osc.frequency.setValueAtTime(freq, when);
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(1, when + 0.005);
  g.gain.linearRampToValueAtTime(0.0001, when + dur/1000);
  osc.connect(g); g.connect(masterGain);
  osc.start(when);
  osc.stop(when + dur/1000 + 0.02);
  scheduledEvents.push({osc, g});
}

function scheduleSong(startOffsetMs) {
  // schedule notes to fill until DURATION
  const now = audioCtx.currentTime;
  const remainingMs = DURATION - startOffsetMs;
  if (remainingMs <= 0) return;
  const notes = currentSong.notes;
  let cursor = 0;
  let baseWhen = now;
  // play through notes repeatedly until reach remainingMs
  let t = 0;
  while (t < remainingMs) {
    const n = notes[cursor % notes.length];
    const dur = n[1];
    scheduleNote(n[0], baseWhen + t/1000, dur);
    t += dur;
    cursor++;
    // safety cap
    if (scheduledEvents.length > 2000) break;
  }
}

function clearScheduled() {
  // stop and disconnect any scheduled nodes immediately
  scheduledEvents.forEach(({osc, g}) => {
    try {
      // stop if still running
      if (osc && typeof osc.stop === 'function') {
        try { osc.stop(); } catch(e) { /* might already be stopped */ }
      }
      if (osc && osc.disconnect) osc.disconnect();
      if (g && g.disconnect) g.disconnect();
    } catch(e){}
  });
  scheduledEvents = [];
}

function startPlayback(fromMs=0) {
  initAudio();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  running = true;
  startTime = performance.now() - fromMs;
  pausedAt = 0;
  stateIcon.textContent = '⏸';
  // schedule via AudioContext
  scheduleSong(fromMs);
  tick();
}

function pausePlayback() {
  running = false;
  pausedAt = performance.now() - startTime;
  stateIcon.textContent = '▶';
  clearScheduled();
  cancelAnimationFrame(raf);
  // best-effort: suspend audio context to stop sound quickly
  if (audioCtx && audioCtx.state === 'running') {
    audioCtx.suspend();
  }
}

// new hard reset that fully stops playback and optionally closes the AudioContext
function fullReset(closeContext = true) {
  running = false;
  pausedAt = 0;
  startTime = performance.now();
  cancelAnimationFrame(raf);
  clearScheduled();
  if (audioCtx) {
    try {
      if (closeContext) {
        // close the context so any lingering scheduled audio is fully discarded
        const ctx = audioCtx;
        audioCtx = null;
        masterGain = null;
        ctx.close().catch(() => {});
      } else {
        if (audioCtx.state === 'running') {
          audioCtx.suspend();
        }
      }
    } catch (e) {}
  }
  stateIcon.textContent = '▶';
  updateUI(0);
}

function formatTime(ms) {
  const s = Math.max(0, Math.floor(ms/1000));
  const mm = String(Math.floor(s/60)).padStart(2,'0');
  const ss = String(s%60).padStart(2,'0');
  return `${mm}:${ss}`;
}

function updateUI(elapsedMs) {
  const remainingMs = Math.max(0, DURATION - elapsedMs);
  timeLabel.textContent = formatTime(elapsedMs);
  remaining.textContent = `Remaining: ${Math.ceil(remainingMs/1000)}s`;
  const circumference = 2 * Math.PI * 54;
  const fraction = Math.min(1, elapsedMs / DURATION);
  progressCircle.style.strokeDashoffset = String(circumference * (1 - fraction));
}

function tick() {
  const elapsed = performance.now() - startTime;
  updateUI(elapsed);
  if (elapsed >= DURATION) {
    // finished
    running = false;
    stateIcon.textContent = '▶';
    if (audioCtx && audioCtx.state === 'running') audioCtx.suspend();
    clearScheduled();
    cancelAnimationFrame(raf);
    return;
  }
  raf = requestAnimationFrame(tick);
}

// tap handler toggles play/pause. On first play, it schedules from pausedAt.
box.addEventListener('click', async (e) => {
  // single-tap toggle
  if (!audioCtx) initAudio();
  if (!running) {
    // start or resume
    // if finished, reset
    if (pausedAt >= DURATION) {
      pausedAt = 0;
    }
    // when we start/resume, we must schedule fresh events from the current offset
    // ensure audioContext resumed
    if (audioCtx.state === 'suspended') await audioCtx.resume();
    // clear previous scheduled, then schedule from pausedAt
    clearScheduled();
    startPlayback(pausedAt);
  } else {
    pausePlayback();
  }
});

// reset button
stopBtn.addEventListener('click', () => {
  fullReset(true);
  document.querySelectorAll('.song-btn').forEach(b=>b.disabled=false);
});

// initialize UI
(function initUI(){
  const circumference = 2 * Math.PI * 54;
  progressCircle.style.strokeDasharray = String(circumference);
  progressCircle.style.strokeDashoffset = String(circumference);
  updateUI(0);
})();
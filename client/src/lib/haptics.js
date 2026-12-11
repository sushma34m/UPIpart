export function haptic(pattern = 10) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Vibration is a bonus, never a requirement.
  }
}

let audioCtx = null;

function tone(freq, start, duration, gain = 0.06) {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const amp = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  const t0 = audioCtx.currentTime + start;
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(amp);
  amp.connect(audioCtx.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.05);
}

function ensureAudio() {
  if (typeof window === 'undefined') return false;
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return false;
  if (!audioCtx) {
    try {
      audioCtx = new AudioCtor();
    } catch {
      return false;
    }
  }
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return true;
}

export function playSuccess() {
  haptic([12, 40, 18]);
  if (!ensureAudio()) return;
  tone(880, 0, 0.12);
  tone(1174.66, 0.1, 0.16);
  tone(1567.98, 0.22, 0.22, 0.05);
}

export function playError() {
  haptic([30, 60, 30]);
  if (!ensureAudio()) return;
  tone(220, 0, 0.18, 0.08);
  tone(164.81, 0.16, 0.26, 0.07);
}

export function playCoin() {
  haptic(14);
  if (!ensureAudio()) return;
  tone(1318.5, 0, 0.09, 0.05);
  tone(1760, 0.08, 0.14, 0.04);
}

/**
 * Short UI tones via Web Audio API, plus sample WAV files.
 * Tone choice lives in Settings → Sounds / Welcome.
 */

import alertBellsUrl from "../assets/sounds/alert-bells.wav";
import upliftingFluteUrl from "../assets/sounds/uplifting-flute.wav";
import epicSoundUrl from "../assets/welcome/epic_sound.wav";
import introTransitionUrl from "../assets/welcome/intro-transition.wav";

/** Sample-based tones from assets/sounds and assets/welcome. */
const SAMPLE_URLS = {
  alertBells: alertBellsUrl,
  upliftingFlute: upliftingFluteUrl,
  epic: epicSoundUrl,
  introTransition: introTransitionUrl,
};

let sharedCtx = null;
/** @type {HTMLAudioElement | null} */
let activeSample = null;
/** Master volume 0–1 for synth tones and WAV samples (Sounds + Welcome). */
let masterVolume = 0.8;

/**
 * @param {number} percent 0–100
 */
export function setMasterVolume(percent) {
  const n = Number(percent);
  if (!Number.isFinite(n)) return;
  masterVolume = Math.min(1, Math.max(0, n / 100));
  if (activeSample) {
    activeSample.volume = masterVolume;
  }
}

function getAudioContext() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  return sharedCtx;
}

/** Unlock audio after a user gesture (iOS / autoplay policies). */
export function unlockWarningAudio() {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    void ctx.resume();
  }
}

/** @type {OscillatorNode[]} */
let activeOscs = [];

function stopActiveSamples() {
  if (!activeSample) return;
  try {
    activeSample.pause();
    activeSample.currentTime = 0;
  } catch {
    // Already stopped.
  }
  activeSample = null;
}

function stopActiveTones() {
  stopActiveSamples();
  const ending = activeOscs;
  activeOscs = [];
  for (const osc of ending) {
    try {
      osc.stop();
    } catch {
      // Already stopped.
    }
  }
}

/** @param {string} url */
function playSample(url) {
  stopActiveTones();
  const audio = new Audio(url);
  audio.volume = masterVolume;
  activeSample = audio;
  audio.onended = () => {
    if (activeSample === audio) activeSample = null;
  };
  void audio.play().catch(() => {
    // Audio may be blocked; ignore.
  });
}

/**
 * @param {AudioContext} ctx
 * @param {number} start
 * @param {number} freq
 * @param {number} duration
 * @param {{ type?: OscillatorType, peak?: number, attack?: number, endFreq?: number }} [options]
 */
function tone(ctx, start, freq, duration, options = {}) {
  const type = options.type || "sine";
  const peak = (options.peak ?? 0.18) * masterVolume;
  const attack = Math.min(options.attack ?? 0.03, duration * 0.45);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  gain.connect(ctx.destination);

  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(freq, 1), start);
  if (options.endFreq) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(options.endFreq, 1),
      start + duration,
    );
  }
  osc.connect(gain);
  osc.start(start);
  osc.stop(start + duration + 0.02);
  activeOscs.push(osc);
  osc.onended = () => {
    activeOscs = activeOscs.filter((item) => item !== osc);
  };
}

/** @type {Record<string, (ctx: AudioContext, now: number) => void>} */
const TONE_PLAYERS = {
  alert(ctx, now) {
    tone(ctx, now, 880, 0.16, { peak: 0.22 });
    tone(ctx, now + 0.16, 1175, 0.22, { peak: 0.22 });
  },
  chime(ctx, now) {
    tone(ctx, now, 1046, 0.28, { peak: 0.2 });
  },
  rise(ctx, now) {
    tone(ctx, now, 523, 0.16);
    tone(ctx, now + 0.14, 784, 0.2);
  },
  fall(ctx, now) {
    tone(ctx, now, 784, 0.16);
    tone(ctx, now + 0.14, 523, 0.2);
  },
  ping(ctx, now) {
    tone(ctx, now, 1568, 0.12, { peak: 0.16 });
  },
  knock(ctx, now) {
    tone(ctx, now, 180, 0.09, { type: "triangle", peak: 0.32 });
    tone(ctx, now + 0.12, 140, 0.1, { type: "triangle", peak: 0.28 });
  },
  bell(ctx, now) {
    tone(ctx, now, 660, 0.45);
    tone(ctx, now, 990, 0.32, { peak: 0.07 });
  },
  blip(ctx, now) {
    tone(ctx, now, 988, 0.08, { peak: 0.16 });
    tone(ctx, now + 0.1, 988, 0.08, { peak: 0.16 });
    tone(ctx, now + 0.2, 1318, 0.1, { peak: 0.16 });
  },
  soft(ctx, now) {
    tone(ctx, now, 392, 0.36, { peak: 0.14, attack: 0.06 });
  },
  triad(ctx, now) {
    tone(ctx, now, 523, 0.14);
    tone(ctx, now + 0.12, 659, 0.14);
    tone(ctx, now + 0.24, 784, 0.18);
  },
  glass(ctx, now) {
    tone(ctx, now, 1760, 0.22, { peak: 0.12, attack: 0.01 });
    tone(ctx, now, 2349, 0.16, { peak: 0.05, attack: 0.01 });
  },
  pop(ctx, now) {
    tone(ctx, now, 620, 0.16, { type: "triangle", peak: 0.2, endFreq: 240, attack: 0.01 });
  },
  drop(ctx, now) {
    tone(ctx, now, 1480, 0.32, { peak: 0.14, endFreq: 740, attack: 0.01 });
  },
  bubble(ctx, now) {
    tone(ctx, now, 420, 0.34, { peak: 0.16, endFreq: 980, attack: 0.02 });
  },
  tap(ctx, now) {
    tone(ctx, now, 1320, 0.09, { peak: 0.12, attack: 0.005 });
  },
  click(ctx, now) {
    tone(ctx, now, 2100, 0.05, { peak: 0.1, attack: 0.004 });
    tone(ctx, now, 700, 0.04, { type: "triangle", peak: 0.08, attack: 0.004 });
  },
  coin(ctx, now) {
    tone(ctx, now, 1319, 0.16, { peak: 0.14 });
    tone(ctx, now + 0.09, 1976, 0.28, { peak: 0.12 });
  },
  notice(ctx, now) {
    tone(ctx, now, 523, 0.45, { peak: 0.14, attack: 0.04 });
    tone(ctx, now + 0.28, 784, 0.7, { peak: 0.12, attack: 0.05 });
  },
  message(ctx, now) {
    tone(ctx, now, 523, 0.28, { peak: 0.13, attack: 0.03 });
    tone(ctx, now + 0.22, 659, 0.28, { peak: 0.12, attack: 0.03 });
    tone(ctx, now + 0.44, 784, 0.32, { peak: 0.12, attack: 0.03 });
    tone(ctx, now + 0.7, 659, 0.4, { peak: 0.1, attack: 0.04 });
  },
  confirm(ctx, now) {
    tone(ctx, now, 392, 0.4, { peak: 0.13, attack: 0.04 });
    tone(ctx, now + 0.32, 523, 0.4, { peak: 0.13, attack: 0.04 });
    tone(ctx, now + 0.64, 659, 0.55, { peak: 0.14, attack: 0.04 });
  },
  spark(ctx, now) {
    tone(ctx, now, 1568, 0.2, { peak: 0.08, attack: 0.01 });
    tone(ctx, now + 0.22, 1976, 0.22, { peak: 0.07, attack: 0.01 });
    tone(ctx, now + 0.46, 2349, 0.28, { peak: 0.06, attack: 0.01 });
    tone(ctx, now + 0.72, 1760, 0.3, { peak: 0.05, attack: 0.02 });
  },
  ripple(ctx, now) {
    [880, 740, 622, 523].forEach((freq, index) => {
      tone(ctx, now + index * 0.28, freq, 0.4, { peak: 0.12, attack: 0.03 });
    });
  },
  breeze(ctx, now) {
    tone(ctx, now, 349, 1.6, { peak: 0.08, attack: 0.25 });
    tone(ctx, now, 440, 1.6, { peak: 0.06, attack: 0.35 });
  },
  glow(ctx, now) {
    tone(ctx, now, 262, 1.8, { peak: 0.08, attack: 0.3 });
    tone(ctx, now, 330, 1.8, { peak: 0.06, attack: 0.4 });
    tone(ctx, now + 0.2, 392, 1.6, { peak: 0.05, attack: 0.35 });
  },
  pulse(ctx, now) {
    [0, 0.4, 0.8, 1.2].forEach((at) => {
      tone(ctx, now + at, 587, 0.32, { peak: 0.12, attack: 0.04 });
    });
  },
  wave(ctx, now) {
    tone(ctx, now, 330, 1.8, { peak: 0.12, attack: 0.12, endFreq: 660 });
  },
  chord(ctx, now) {
    tone(ctx, now, 349, 1.7, { peak: 0.08, attack: 0.15 });
    tone(ctx, now, 440, 1.7, { peak: 0.07, attack: 0.18 });
    tone(ctx, now, 523, 1.7, { peak: 0.06, attack: 0.22 });
  },
  melody(ctx, now) {
    [523, 587, 659, 784, 659].forEach((freq, index) => {
      tone(ctx, now + index * 0.38, freq, 0.42, { peak: 0.13, attack: 0.03 });
    });
  },
  bells(ctx, now) {
    tone(ctx, now, 880, 1.15, { peak: 0.12, attack: 0.01 });
    tone(ctx, now, 1320, 0.8, { peak: 0.04, attack: 0.01 });
    tone(ctx, now + 0.85, 1175, 1.15, { peak: 0.11, attack: 0.01 });
    tone(ctx, now + 0.85, 1760, 0.7, { peak: 0.035, attack: 0.01 });
  },
  night(ctx, now) {
    tone(ctx, now, 196, 2, { peak: 0.07, attack: 0.4 });
    tone(ctx, now + 0.15, 247, 1.85, { peak: 0.05, attack: 0.5 });
    tone(ctx, now + 0.4, 294, 1.6, { peak: 0.04, attack: 0.45 });
  },
  arrival(ctx, now) {
    [392, 494, 587, 784].forEach((freq, index) => {
      tone(ctx, now + index * 0.42, freq, 0.72, { peak: 0.11, attack: 0.04 });
    });
    tone(ctx, now + 1.7, 523, 1.25, { peak: 0.08, attack: 0.08 });
    tone(ctx, now + 1.7, 659, 1.25, { peak: 0.07, attack: 0.1 });
    tone(ctx, now + 1.7, 784, 1.25, { peak: 0.06, attack: 0.12 });
  },
  harbor(ctx, now) {
    tone(ctx, now, 220, 3, { peak: 0.07, attack: 0.5 });
    tone(ctx, now, 330, 3, { peak: 0.05, attack: 0.65 });
    tone(ctx, now + 1.15, 440, 1.85, { peak: 0.06, attack: 0.4 });
  },
  lantern(ctx, now) {
    [523, 659, 784, 1046].forEach((freq, index) => {
      tone(ctx, now + index * 0.68, freq, 1.05, { peak: 0.1, attack: 0.02 });
      tone(ctx, now + index * 0.68, freq * 2, 0.6, { peak: 0.03, attack: 0.02 });
    });
  },
  home(ctx, now) {
    [349, 392, 440, 523, 494, 440, 392].forEach((freq, index) => {
      tone(ctx, now + index * 0.4, freq, 0.58, { peak: 0.12, attack: 0.03 });
    });
  },
  dusk(ctx, now) {
    tone(ctx, now, 494, 1.6, { peak: 0.09, attack: 0.22, endFreq: 370 });
    tone(ctx, now, 370, 3, { peak: 0.07, attack: 0.4 });
    tone(ctx, now + 1.25, 294, 1.75, { peak: 0.08, attack: 0.28 });
  },
};

/**
 * @param {string} toneId
 */
export function playTone(toneId) {
  try {
    const sampleUrl = SAMPLE_URLS[toneId];
    if (sampleUrl) {
      unlockWarningAudio();
      playSample(sampleUrl);
      return;
    }

    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    stopActiveTones();
    const play = TONE_PLAYERS[toneId] || TONE_PLAYERS.alert;
    play(ctx, ctx.currentTime);
  } catch {
    // Audio may be blocked; ignore.
  }
}

/** Previous warning beep. */
export function playWarningSound() {
  playTone("alert");
}

/**
 * Play the tone saved for an event. Mute skips it. Disabled rows stay silent.
 * @param {Object} settings
 * @param {string} eventId
 * @param {{ muted?: boolean }} [options]
 */
export function playConfiguredSound(settings, eventId, options = {}) {
  if (options.muted) return;
  const row = settings?.[eventId];
  if (!row?.enabled) return;
  playTone(row.tone);
}

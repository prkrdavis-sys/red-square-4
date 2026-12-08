import Phaser from 'phaser';

import { THEMES, type Theme } from '../config';
import { applySettings, loadSettings, onSettingsApplied } from '../data/settings';
import { makeSeamlessLoop, recordedThemeUrl } from './music-loop';
import { themeBuffer } from './music';

type SfxName =
  | 'jump'
  | 'swim'
  | 'stomp'
  | 'block'
  | 'hurt'
  | 'poof'
  | 'victory'
  | 'drop'
  | 'map'
  | 'select'
  | 'boss'
  | 'explode'
  | 'special'
  | 'collect'
  | 'coin'
  | 'phase'
  | 'enemy-shot'
  | 'firework'
  | 'firework-burst'
  | 'celebrate'
  | 'teammate-bump'
  | 'teammate-stomp'
  | 'boss-death'
  | 'noclip'
  | 'entity-shriek'
  | 'entity-fall'
  | 'ufo-beam'
  | 'button'
  | 'abduct-pop';

type SafariAudioState = AudioContextState | 'interrupted';

type AudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

const UNLOCK_EVENTS = ['pointerdown', 'mousedown', 'touchstart', 'click', 'keydown'] as const;

let audioCtx: AudioContext | null = null;
let unlockInstalled = false;

function audioContextConstructor(): typeof AudioContext | undefined {
  const audioWindow = window as AudioWindow;
  return window.AudioContext ?? audioWindow.webkitAudioContext;
}

function ctx(): AudioContext | null {
  if (audioCtx && audioCtx.state !== 'closed') {
    return audioCtx;
  }
  const Ctor = audioContextConstructor();
  if (!Ctor) {
    return null;
  }
  try {
    audioCtx = new Ctor();
  } catch {
    audioCtx = null;
  }
  return audioCtx;
}

function sceneContext(scene?: Phaser.Scene): AudioContext | null {
  if (audioCtx && audioCtx.state !== 'closed') {
    return audioCtx;
  }
  const fromPhaser = (scene?.sound as { context?: AudioContext } | undefined)?.context;
  if (fromPhaser && fromPhaser.state !== 'closed') {
    audioCtx = fromPhaser;
    return audioCtx;
  }
  return ctx();
}

function needsResume(context: AudioContext): boolean {
  const state = context.state as SafariAudioState;
  return state === 'suspended' || state === 'interrupted';
}

function prime(context: AudioContext): void {
  try {
    const buffer = context.createBuffer(1, 1, context.sampleRate || 44100);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.start(0);
  } catch {
    // Safari throws here when the context is not yet allowed to run.
  }
}

function peak(base: number): number {
  const settings = loadSettings();
  if (!settings.sfx) {
    return 0;
  }
  return base * settings.volume;
}

function envGain(context: AudioContext, duration: number, gainPeak: number): GainNode {
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, gainPeak), context.currentTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
  gain.connect(context.destination);
  return gain;
}

function beep(freq: number, duration: number, type: OscillatorType, gainPeak = 0.12, slide = 0): void {
  const scaled = peak(gainPeak);
  const context = ctx();
  if (scaled <= 0 || !context) {
    return;
  }
  const osc = context.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, context.currentTime);
  if (slide !== 0) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), context.currentTime + duration);
  }
  osc.connect(envGain(context, duration, scaled));
  osc.start();
  osc.stop(context.currentTime + duration + 0.02);
}

function noiseBurst(duration: number, gainPeak: number, freq = 900): void {
  const scaled = peak(gainPeak);
  const context = ctx();
  if (scaled <= 0 || !context) {
    return;
  }
  const bufferSize = Math.floor(context.sampleRate * duration);
  const buffer = context.createBuffer(1, bufferSize, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  const src = context.createBufferSource();
  src.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = freq;
  src.connect(filter);
  filter.connect(envGain(context, duration, scaled));
  src.start();
}

function beastGroan(): void {
  const scaled = peak(0.4);
  const context = ctx();
  if (scaled <= 0 || !context) {
    return;
  }
  const now = context.currentTime;
  const dur = 1.12;
  const master = context.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(scaled, now + 0.05);
  master.gain.exponentialRampToValueAtTime(scaled * 0.62, now + 0.42);
  master.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  master.connect(context.destination);

  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(480, now);
  filter.frequency.exponentialRampToValueAtTime(86, now + dur);
  filter.Q.setValueAtTime(2.6, now);
  filter.connect(master);

  const throat = context.createOscillator();
  throat.type = 'sawtooth';
  throat.frequency.setValueAtTime(122, now);
  throat.frequency.exponentialRampToValueAtTime(44, now + dur);

  const formant = context.createOscillator();
  formant.type = 'triangle';
  formant.frequency.setValueAtTime(184, now);
  formant.frequency.exponentialRampToValueAtTime(58, now + dur);

  const chest = context.createOscillator();
  chest.type = 'sine';
  chest.frequency.setValueAtTime(72, now);
  chest.frequency.exponentialRampToValueAtTime(30, now + dur);

  const throatGain = context.createGain();
  throatGain.gain.value = 0.52;
  const formantGain = context.createGain();
  formantGain.gain.value = 0.36;
  const chestGain = context.createGain();
  chestGain.gain.value = 0.48;
  throat.connect(throatGain);
  throatGain.connect(filter);
  formant.connect(formantGain);
  formantGain.connect(filter);
  chest.connect(chestGain);
  chestGain.connect(master);

  const lfo = context.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.setValueAtTime(5.4, now);
  lfo.frequency.linearRampToValueAtTime(3.1, now + dur);
  const lfoGain = context.createGain();
  lfoGain.gain.value = 10;
  lfo.connect(lfoGain);
  lfoGain.connect(throat.frequency);
  lfoGain.connect(formant.frequency);

  const gritSize = Math.floor(context.sampleRate * 0.5);
  const grit = context.createBuffer(1, gritSize, context.sampleRate);
  const gritData = grit.getChannelData(0);
  for (let i = 0; i < gritSize; i += 1) {
    gritData[i] = Math.random() * 2 - 1;
  }
  const gritSrc = context.createBufferSource();
  gritSrc.buffer = grit;
  const gritFilter = context.createBiquadFilter();
  gritFilter.type = 'bandpass';
  gritFilter.frequency.setValueAtTime(220, now);
  gritFilter.frequency.exponentialRampToValueAtTime(90, now + 0.7);
  const gritGain = context.createGain();
  gritGain.gain.setValueAtTime(scaled * 0.22, now);
  gritGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
  gritSrc.connect(gritFilter);
  gritFilter.connect(gritGain);
  gritGain.connect(master);

  throat.start(now);
  formant.start(now);
  chest.start(now);
  lfo.start(now);
  gritSrc.start(now);
  throat.stop(now + dur + 0.02);
  formant.stop(now + dur + 0.02);
  chest.stop(now + dur + 0.02);
  lfo.stop(now + dur + 0.02);
  gritSrc.stop(now + 0.72);
}

function synth(name: SfxName): void {
  switch (name) {
    case 'jump':
      beep(280, 0.12, 'square', 0.08, 220);
      break;
    case 'swim':
      beep(400, 0.09, 'triangle', 0.07, 280);
      window.setTimeout(() => beep(620, 0.08, 'sine', 0.05, 140), 40);
      break;
    case 'stomp':
      beep(160, 0.09, 'triangle', 0.14, -80);
      noiseBurst(0.08, 0.1, 700);
      break;
    case 'block':
      beep(640, 0.06, 'square', 0.06, -40);
      beep(980, 0.05, 'triangle', 0.05, 20);
      noiseBurst(0.04, 0.035, 1600);
      break;
    case 'hurt':
      beep(420, 0.22, 'sawtooth', 0.1, -280);
      break;
    case 'explode':
      noiseBurst(0.62, 0.46, 160);
      beep(46, 0.78, 'sine', 0.3, -10);
      beep(78, 0.42, 'triangle', 0.24, -28);
      beep(150, 0.2, 'sawtooth', 0.18, -100);
      window.setTimeout(() => noiseBurst(0.38, 0.3, 380), 45);
      window.setTimeout(() => beep(36, 0.95, 'sine', 0.2, -8), 70);
      window.setTimeout(() => noiseBurst(0.24, 0.2, 980), 110);
      window.setTimeout(() => beep(210, 0.14, 'square', 0.1, -170), 170);
      break;
    case 'poof':
      noiseBurst(0.28, 0.16, 500);
      beep(90, 0.2, 'triangle', 0.08, -40);
      break;
    case 'drop':
      beep(180, 0.08, 'square', 0.05, -60);
      break;
    case 'map':
      beep(520, 0.06, 'square', 0.05, 40);
      break;
    case 'select':
      beep(660, 0.08, 'square', 0.07, 80);
      break;
    case 'boss':
      noiseBurst(0.18, 0.14, 500);
      beep(140, 0.16, 'sawtooth', 0.16, -40);
      window.setTimeout(() => beep(220, 0.1, 'square', 0.12, 80), 70);
      window.setTimeout(() => beep(330, 0.12, 'square', 0.13, 40), 150);
      window.setTimeout(() => beep(98, 0.32, 'triangle', 0.14, -20), 240);
      break;
    case 'special':
      beep(240, 0.18, 'triangle', 0.1, 420);
      window.setTimeout(() => beep(620, 0.12, 'sine', 0.08, 120), 70);
      break;
    case 'collect':
      beep(740, 0.08, 'square', 0.08, 130);
      window.setTimeout(() => beep(1040, 0.12, 'triangle', 0.07, 100), 80);
      break;
    case 'coin':
      noiseBurst(0.05, 0.08, 1700);
      beep(196, 0.05, 'square', 0.05, -60);
      window.setTimeout(() => {
        beep(1318.51, 0.18, 'triangle', 0.11);
        beep(1975.53, 0.28, 'sine', 0.09);
      }, 46);
      window.setTimeout(() => beep(2637.02, 0.2, 'sine', 0.06), 90);
      break;
    case 'phase':
      noiseBurst(0.15, 0.1, 800);
      beep(180, 0.3, 'sawtooth', 0.12, 260);
      break;
    case 'enemy-shot':
      beep(330, 0.09, 'square', 0.045, -120);
      break;
    case 'victory':
      beep(523.25, 0.13, 'square', 0.09);
      beep(261.63, 0.28, 'triangle', 0.055);
      window.setTimeout(() => {
        beep(659.25, 0.13, 'square', 0.09);
        beep(329.63, 0.18, 'triangle', 0.04);
      }, 110);
      window.setTimeout(() => {
        beep(783.99, 0.13, 'square', 0.1);
        beep(392.0, 0.22, 'sawtooth', 0.045);
      }, 220);
      window.setTimeout(() => {
        beep(1046.5, 0.24, 'square', 0.12);
        beep(523.25, 0.3, 'triangle', 0.06);
      }, 330);
      window.setTimeout(() => beep(783.99, 0.1, 'square', 0.08), 560);
      window.setTimeout(() => beep(1046.5, 0.1, 'square', 0.09), 660);
      window.setTimeout(() => {
        beep(1318.51, 0.42, 'square', 0.12);
        beep(659.25, 0.48, 'triangle', 0.07);
        beep(523.25, 0.5, 'sine', 0.05);
        noiseBurst(0.07, 0.035, 2600);
      }, 760);
      break;
    case 'boss-death':
      beastGroan();
      break;
    case 'firework':
      noiseBurst(0.14, 0.04, 1100);
      beep(380, 0.14, 'sine', 0.035, 420);
      break;
    case 'firework-burst':
      noiseBurst(0.09, 0.055, 2600);
      beep(980, 0.07, 'triangle', 0.04, -320);
      window.setTimeout(() => {
        noiseBurst(0.06, 0.03, 3200);
        beep(1480, 0.05, 'sine', 0.025, -500);
      }, 35);
      break;
    case 'celebrate':
      beep(784, 0.055, 'square', 0.038);
      window.setTimeout(() => beep(988, 0.055, 'square', 0.038), 55);
      window.setTimeout(() => beep(1318.5, 0.09, 'triangle', 0.042), 110);
      break;
    case 'teammate-bump':
      beep(190, 0.08, 'triangle', 0.08, -70);
      noiseBurst(0.045, 0.04, 520);
      break;
    case 'teammate-stomp':
      beep(240, 0.08, 'square', 0.08, 110);
      window.setTimeout(() => beep(430, 0.09, 'triangle', 0.06, 90), 38);
      noiseBurst(0.05, 0.045, 850);
      break;
    case 'noclip':
      beep(1200, 0.5, 'sawtooth', 0.06, -1100);
      noiseBurst(0.4, 0.16, 2400);
      window.setTimeout(() => beep(60, 0.9, 'sine', 0.2, -20), 120);
      window.setTimeout(() => noiseBurst(0.25, 0.1, 600), 380);
      break;
    case 'entity-shriek':
      beep(1780, 0.7, 'sawtooth', 0.05, -900);
      beep(2320, 0.55, 'square', 0.03, -1400);
      noiseBurst(0.6, 0.12, 3800);
      break;
    case 'entity-fall':
      beep(900, 0.9, 'sawtooth', 0.05, -840);
      window.setTimeout(() => noiseBurst(0.3, 0.14, 300), 520);
      window.setTimeout(() => beep(48, 0.5, 'sine', 0.18, -10), 560);
      break;
    case 'ufo-beam':
      beep(220, 1.4, 'sine', 0.1, 660);
      beep(223, 1.4, 'triangle', 0.06, 700);
      window.setTimeout(() => beep(880, 0.9, 'sine', 0.05, -300), 300);
      break;
    case 'button':
      beep(120, 0.08, 'square', 0.12, -40);
      noiseBurst(0.06, 0.1, 1200);
      window.setTimeout(() => beep(880, 0.2, 'square', 0.07), 90);
      window.setTimeout(() => beep(660, 0.3, 'square', 0.07), 300);
      break;
    case 'abduct-pop':
      beep(420, 0.12, 'sine', 0.12, 1400);
      noiseBurst(0.08, 0.06, 2800);
      break;
    default: {
      const neverName: never = name;
      return neverName;
    }
  }
}

function emit(scene: Phaser.Scene, name: SfxName): void {
  const settings = loadSettings();
  if (!settings.sfx) {
    return;
  }
  const cacheKey = `sfx-${name}`;
  if (scene.cache.audio.exists(cacheKey) && !scene.sound.locked) {
    const base = name === 'victory' || name === 'explode' || name === 'boss-death' ? 0.7 : 0.45;
    scene.sound.play(cacheKey, { volume: base * settings.volume });
    return;
  }
  synth(name);
}

let musicSource: AudioBufferSourceNode | null = null;
let musicGain: GainNode | null = null;
let currentTheme: Theme | null = null;
let pendingTheme: Theme = 'grass';
let musicDuck = 1;
let musicHeld = false;

const recordedBuffers = new WeakMap<AudioContext, Map<Theme, AudioBuffer>>();
const recordedLoads = new WeakMap<AudioContext, Map<Theme, Promise<AudioBuffer | null>>>();

function musicLevel(): number {
  const settings = loadSettings();
  if (!settings.music) {
    return 0;
  }
  return 0.18 * settings.volume * musicDuck;
}

function applyMusicMix(): void {
  if (!musicGain) {
    return;
  }
  try {
    musicGain.gain.setTargetAtTime(Math.max(0.0001, musicLevel()), musicGain.context.currentTime, 0.05);
  } catch {
    // Context may already be closed.
  }
}

function stopMusicSource(): void {
  try {
    musicSource?.stop();
  } catch {
    // Already stopped.
  }
  musicSource?.disconnect();
  musicGain?.disconnect();
  musicSource = null;
  musicGain = null;
  currentTheme = null;
}

function playBuffer(context: AudioContext, theme: Theme, buffer: AudioBuffer): void {
  if (currentTheme === theme && musicSource && musicGain) {
    applyMusicMix();
    return;
  }
  stopMusicSource();
  musicGain = context.createGain();
  musicGain.gain.setValueAtTime(Math.max(0.0001, musicLevel()), context.currentTime);
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.connect(musicGain);
  musicGain.connect(context.destination);
  source.start();
  musicSource = source;
  currentTheme = theme;
  source.onended = () => {
    if (musicSource === source) {
      musicSource = null;
      currentTheme = null;
    }
  };
}

async function decodeRecordedTheme(context: AudioContext, theme: Theme): Promise<AudioBuffer | null> {
  const url = recordedThemeUrl(theme);
  if (!url) {
    return null;
  }
  try {
    const response = await fetch(url);
    if (!response.ok) {
      return null;
    }
    const bytes = await response.arrayBuffer();
    const decoded = await context.decodeAudioData(bytes.slice(0));
    return makeSeamlessLoop(context, decoded);
  } catch {
    return null;
  }
}

function loadRecordedTheme(context: AudioContext, theme: Theme): Promise<AudioBuffer | null> {
  const cached = recordedBuffers.get(context)?.get(theme);
  if (cached) {
    return Promise.resolve(cached);
  }
  let loads = recordedLoads.get(context);
  if (!loads) {
    loads = new Map();
    recordedLoads.set(context, loads);
  }
  const pending = loads.get(theme);
  if (pending) {
    return pending;
  }
  const load = decodeRecordedTheme(context, theme).then((buffer) => {
    if (buffer) {
      let cache = recordedBuffers.get(context);
      if (!cache) {
        cache = new Map();
        recordedBuffers.set(context, cache);
      }
      cache.set(theme, buffer);
    }
    loads.delete(theme);
    return buffer;
  });
  loads.set(theme, load);
  return load;
}

function prefetchRecordedThemes(): void {
  const context = ctx();
  if (!context) {
    return;
  }
  for (const theme of THEMES) {
    if (recordedThemeUrl(theme)) {
      void loadRecordedTheme(context, theme);
    }
  }
}

function startTheme(theme: Theme): void {
  if (musicHeld) {
    return;
  }
  if (!loadSettings().music) {
    stopMusicSource();
    return;
  }
  const context = ctx();
  if (!context) {
    return;
  }
  if (currentTheme === theme && musicSource && musicGain) {
    applyMusicMix();
    return;
  }
  if (recordedThemeUrl(theme)) {
    const recorded = recordedBuffers.get(context)?.get(theme);
    if (recorded) {
      playBuffer(context, theme, recorded);
      return;
    }
    void loadRecordedTheme(context, theme).then((buffer) => {
      if (musicHeld || pendingTheme !== theme || !loadSettings().music) {
        return;
      }
      playBuffer(context, theme, buffer ?? themeBuffer(context, theme));
    });
    return;
  }
  playBuffer(context, theme, themeBuffer(context, theme));
}

function syncMusic(): void {
  if (musicHeld) {
    stopMusicSource();
    return;
  }
  if (!loadSettings().music) {
    stopMusicSource();
    return;
  }
  const context = ctx();
  if (!context || needsResume(context)) {
    applyMusicMix();
    return;
  }
  startTheme(pendingTheme);
}

export const audio = {
  ensureContext(): AudioContext | null {
    return ctx();
  },

  install(): void {
    if (unlockInstalled) {
      return;
    }
    unlockInstalled = true;
    prefetchRecordedThemes();
    onSettingsApplied(() => {
      syncMusic();
    });
    const resume = () => {
      void this.unlock();
    };
    for (const type of UNLOCK_EVENTS) {
      window.addEventListener(type, resume, { capture: true });
    }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && audioCtx) {
        resume();
      }
    });
  },

  unlock(scene?: Phaser.Scene): Promise<boolean> {
    this.install();
    const context = sceneContext(scene);
    if (scene?.sound.locked) {
      scene.sound.unlock();
    }
    if (!context) {
      return Promise.resolve(false);
    }
    prime(context);
    if (!needsResume(context)) {
      syncMusic();
      return Promise.resolve(context.state === 'running');
    }
    return context
      .resume()
      .then(() => {
        prime(context);
        syncMusic();
        return context.state === 'running';
      })
      .catch(() => false);
  },

  playTheme(scene: Phaser.Scene, theme: Theme): void {
    pendingTheme = theme;
    musicDuck = 1;
    applySettings(scene);
    void this.unlock(scene).then(() => {
      if (pendingTheme === theme && loadSettings().music) {
        startTheme(theme);
      }
    });
  },

  setMusicDuck(amount: number): void {
    musicDuck = Math.min(1, Math.max(0, amount));
    applyMusicMix();
  },

  /** While held, theme playback stays stopped. Releasing resumes the pending theme. */
  holdMusic(held: boolean): void {
    musicHeld = held;
    if (held) {
      stopMusicSource();
      return;
    }
    syncMusic();
  },

  /** Heavy barefoot thump; `loudness` 0-1 comes from how close the stalker is. */
  footstep(loudness: number): void {
    const level = Math.min(1, Math.max(0, loudness));
    if (level <= 0.02) {
      return;
    }
    beep(70 + level * 20, 0.12, 'sine', 0.16 * level, -30);
    noiseBurst(0.06, 0.07 * level, 420);
  },

  play(scene: Phaser.Scene, name: SfxName): void {
    applySettings(scene);
    const settings = loadSettings();
    if (!settings.sfx) {
      return;
    }
    const context = sceneContext(scene);
    if (context && !needsResume(context) && !scene.sound.locked) {
      emit(scene, name);
      return;
    }
    void this.unlock(scene).then(() => {
      if (loadSettings().sfx) {
        emit(scene, name);
      }
    });
  },
};

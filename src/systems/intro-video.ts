import { loadSettings } from '../data/settings';
import { audio } from './audio';

const INTRO_SRC = '/intro.mp4';

type IntroWindow = Window & { __rs4SkipIntro?: boolean };

let launchPromise: Promise<void> | null = null;
let active: Promise<void> | null = null;
let playing = false;

export function isIntroPlaying(): boolean {
  return playing;
}

export function shouldSkipIntro(): boolean {
  if (typeof window === 'undefined') {
    return true;
  }
  if ((window as IntroWindow).__rs4SkipIntro === true) {
    return true;
  }
  try {
    return new URLSearchParams(window.location.search).get('skipIntro') === '1';
  } catch {
    return false;
  }
}

/** Starts the launch intro once. Later calls share that same result. */
export function playLaunchIntro(): Promise<void> {
  if (!launchPromise) {
    audio.holdMusic(true);
    launchPromise = shouldSkipIntro() ? Promise.resolve() : mountIntro();
  }
  return launchPromise;
}

export function whenIntroSettled(): Promise<void> {
  return playLaunchIntro();
}

/** Plays the intro again from the title menu and restores theme music afterward. */
export function replayIntro(): Promise<void> {
  if (playing) {
    return mountIntro();
  }
  audio.holdMusic(true);
  return mountIntro().finally(() => {
    audio.holdMusic(false);
  });
}

function mountIntro(): Promise<void> {
  if (active) {
    return active;
  }
  playing = true;
  active = new Promise<void>((resolve) => {
    let finished = false;
    let armed = false;
    let swallowClick = false;
    const overlay = document.createElement('div');
    overlay.id = 'intro';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Intro');
    const stage = document.createElement('div');
    stage.className = 'intro-stage';
    const video = document.createElement('video');
    video.autoplay = true;
    video.playsInline = true;
    video.controls = false;
    video.preload = 'auto';
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    video.src = INTRO_SRC;
    video.volume = loadSettings().volume;
    const skip = document.createElement('button');
    skip.id = 'intro-skip';
    skip.type = 'button';
    skip.textContent = 'SKIP';
    skip.setAttribute('aria-hidden', 'true');
    stage.append(video, skip);
    overlay.append(stage);
    document.body.append(overlay);

    const finish = (): void => {
      if (finished) {
        return;
      }
      finished = true;
      playing = false;
      window.removeEventListener('keydown', onKey, true);
      video.pause();
      video.removeAttribute('src');
      overlay.remove();
      resolve();
    };

    const onKey = (event: KeyboardEvent): void => {
      if (!playing) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (!armed) {
        return;
      }
      if (event.code === 'Enter' || event.code === 'Space' || event.code === 'Escape') {
        finish();
      }
    };

    const reveal = (): void => {
      if (armed) {
        return;
      }
      armed = true;
      swallowClick = true;
      overlay.classList.add('is-armed');
      skip.setAttribute('aria-hidden', 'false');
      if (video.muted) {
        video.muted = false;
        video.volume = loadSettings().volume;
        void video.play()?.catch(() => undefined);
      }
      window.setTimeout(() => {
        swallowClick = false;
      }, 0);
    };

    overlay.addEventListener('pointerdown', (event) => {
      if (event.target === skip && armed) {
        return;
      }
      reveal();
    });
    skip.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (!armed || swallowClick) {
        return;
      }
      finish();
    });
    video.addEventListener('ended', finish);
    video.addEventListener('error', finish);
    window.addEventListener('keydown', onKey, true);
    void beginPlayback(video, finish);
  }).finally(() => {
    active = null;
  });
  return active;
}

async function beginPlayback(video: HTMLVideoElement, finish: () => void): Promise<void> {
  video.volume = loadSettings().volume;
  video.muted = false;
  if (await playOrFalse(video)) {
    return;
  }
  if (!playing) {
    return;
  }
  video.muted = true;
  if (await playOrFalse(video)) {
    return;
  }
  if (!playing) {
    return;
  }
  finish();
}

async function playOrFalse(video: HTMLVideoElement): Promise<boolean> {
  try {
    const pending = video.play();
    if (pending && typeof pending.then === 'function') {
      await pending;
    }
    return true;
  } catch {
    return false;
  }
}

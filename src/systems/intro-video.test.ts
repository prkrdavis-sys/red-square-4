import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type IntroWindow = Window & { __rs4SkipIntro?: boolean };

async function loadIntro(): Promise<typeof import('./intro-video')> {
  vi.resetModules();
  return import('./intro-video');
}

function video(): HTMLVideoElement {
  const element = document.querySelector('#intro video');
  if (!(element instanceof HTMLVideoElement)) {
    throw new Error('intro video missing');
  }
  return element;
}

function skipButton(): HTMLButtonElement {
  const element = document.getElementById('intro-skip');
  if (!(element instanceof HTMLButtonElement)) {
    throw new Error('skip button missing');
  }
  return element;
}

describe('intro video', () => {
  beforeEach(() => {
    delete (window as IntroWindow).__rs4SkipIntro;
    window.history.replaceState(null, '', '/');
    localStorage.clear();
  });

  afterEach(() => {
    document.getElementById('intro')?.remove();
    vi.restoreAllMocks();
  });

  it('plays with sound at the saved volume', async () => {
    localStorage.setItem('red-square-4-settings-v1', JSON.stringify({ volume: 0.4, music: false, sfx: true }));
    const play = vi.spyOn(HTMLVideoElement.prototype, 'play').mockResolvedValue(undefined);
    const intro = await loadIntro();

    const done = intro.playLaunchIntro();

    expect(intro.isIntroPlaying()).toBe(true);
    expect(video().muted).toBe(false);
    expect(video().volume).toBeCloseTo(0.4);
    expect(video().playsInline).toBe(true);
    expect(video().controls).toBe(false);
    expect(video().getAttribute('src')).toBe('/intro.mp4');
    expect(play).toHaveBeenCalledOnce();
    expect(skipButton().textContent).toBe('SKIP');
    video().dispatchEvent(new Event('ended'));
    await done;
    expect(document.getElementById('intro')).toBeNull();
    expect(intro.isIntroPlaying()).toBe(false);
  });

  it('retries muted when the browser blocks sound', async () => {
    const play = vi
      .spyOn(HTMLVideoElement.prototype, 'play')
      .mockRejectedValueOnce(new DOMException('blocked', 'NotAllowedError'))
      .mockResolvedValue(undefined);
    const intro = await loadIntro();

    void intro.playLaunchIntro();
    await vi.waitFor(() => {
      expect(video().muted).toBe(true);
    });
    expect(play).toHaveBeenCalledTimes(2);
    expect(intro.isIntroPlaying()).toBe(true);
  });

  it('reveals Skip on the first tap and unmutes in that gesture', async () => {
    vi.spyOn(HTMLVideoElement.prototype, 'play')
      .mockRejectedValueOnce(new DOMException('blocked', 'NotAllowedError'))
      .mockResolvedValue(undefined);
    const intro = await loadIntro();
    void intro.playLaunchIntro();
    await vi.waitFor(() => {
      expect(video().muted).toBe(true);
    });

    document.getElementById('intro')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));

    const overlay = document.getElementById('intro');
    expect(overlay?.classList.contains('is-armed')).toBe(true);
    expect(video().muted).toBe(false);
    expect(intro.isIntroPlaying()).toBe(true);
    skipButton().click();
    expect(intro.isIntroPlaying()).toBe(true);
  });

  it('leaves for the menu on Skip, Enter, or when the video ends', async () => {
    vi.spyOn(HTMLVideoElement.prototype, 'play').mockResolvedValue(undefined);
    const intro = await loadIntro();
    const done = intro.playLaunchIntro();
    document.getElementById('intro')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowDown', bubbles: true, cancelable: true }));
    expect(intro.isIntroPlaying()).toBe(true);
    await new Promise((resolve) => {
      window.setTimeout(resolve, 0);
    });
    skipButton().click();
    await done;
    expect(intro.isIntroPlaying()).toBe(false);

    const replay = intro.replayIntro();
    document.getElementById('intro')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    await new Promise((resolve) => {
      window.setTimeout(resolve, 0);
    });
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', bubbles: true, cancelable: true }));
    await replay;
    expect(document.getElementById('intro')).toBeNull();

    const ended = intro.replayIntro();
    video().dispatchEvent(new Event('ended'));
    await ended;
    expect(intro.isIntroPlaying()).toBe(false);
  });

  it('drops the overlay when the file fails to load', async () => {
    vi.spyOn(HTMLVideoElement.prototype, 'play').mockResolvedValue(undefined);
    const intro = await loadIntro();
    const done = intro.playLaunchIntro();
    video().dispatchEvent(new Event('error'));
    await done;
    expect(document.getElementById('intro')).toBeNull();
    expect(intro.isIntroPlaying()).toBe(false);
  });

  it('drops the overlay when playback is rejected twice', async () => {
    vi.spyOn(HTMLVideoElement.prototype, 'play').mockRejectedValue(new DOMException('nope', 'NotAllowedError'));
    const intro = await loadIntro();
    await intro.playLaunchIntro();
    expect(document.getElementById('intro')).toBeNull();
    expect(intro.isIntroPlaying()).toBe(false);
  });

  it('settles immediately when the skip flag is set', async () => {
    (window as IntroWindow).__rs4SkipIntro = true;
    const play = vi.spyOn(HTMLVideoElement.prototype, 'play').mockResolvedValue(undefined);
    const intro = await loadIntro();
    await intro.playLaunchIntro();
    expect(document.querySelector('video')).toBeNull();
    expect(play).not.toHaveBeenCalled();
    expect(intro.isIntroPlaying()).toBe(false);
  });

  it('settles immediately for skipIntro=1', async () => {
    window.history.replaceState(null, '', '/?skipIntro=1');
    const intro = await loadIntro();
    expect(intro.shouldSkipIntro()).toBe(true);
    await intro.playLaunchIntro();
    expect(document.querySelector('#intro')).toBeNull();
  });
});

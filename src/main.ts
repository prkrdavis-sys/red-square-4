import Phaser from 'phaser';
import { registerSW } from 'virtual:pwa-register';
import './style.css';
import { GAME_HEIGHT, GAME_WIDTH, TILE } from './config';
import { installCoopSmokeApi } from './network/coop-smoke-api';
import { BootScene } from './scenes/BootScene';
import { CoopScene } from './scenes/CoopScene';
import { CreditsScene } from './scenes/CreditsScene';
import { PlayScene } from './scenes/PlayScene';
import { SettingsScene } from './scenes/SettingsScene';
import { SkinsScene } from './scenes/SkinsScene';
import { TitleScene } from './scenes/TitleScene';
import { WorldMapScene } from './scenes/WorldMapScene';
import { audio } from './systems/audio';
import { dismissBootSplash } from './systems/boot-splash';
import { playLaunchIntro, whenIntroSettled } from './systems/intro-video';
import { bootHudPause, layoutHudPause } from './systems/hud-pause';
import { bindForcedLandscapeInput, setForcedLandscapeTouchProbe } from './systems/forced-landscape';
import { bindTouchGame, bootTouchControls, isTouchFirst } from './systems/touch-controls';
import { bindGameToViewport, bootViewport } from './systems/viewport';

function registerProductionSW(): void {
  if (!import.meta.env.PROD) {
    return;
  }
  const start = (): void => {
    registerSW({ immediate: true });
  };
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(start, { timeout: 2500 });
    return;
  }
  globalThis.setTimeout(start, 2500);
}

registerProductionSW();
audio.install();
playLaunchIntro();

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'app',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#5c94fc',
  pixelArt: true,
  roundPixels: true,
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 1800 },
      fps: 120,
      tileBias: TILE,
    },
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    expandParent: false,
    autoRound: true,
  },
  input: {
    activePointers: 3,
  },
  scene: [BootScene, TitleScene, WorldMapScene, PlayScene, CoopScene, SettingsScene, SkinsScene, CreditsScene],
};

setForcedLandscapeTouchProbe(isTouchFirst);
bootViewport();
bootTouchControls();
bootHudPause();
const game = new Phaser.Game(config);
bindForcedLandscapeInput(game);
bindGameToViewport(game);
bindTouchGame(game);
game.scale.on('resize', layoutHudPause);
const bootDeadline = performance.now() + 3500;
void whenIntroSettled().finally(() => {
  const delay = Math.max(0, bootDeadline - performance.now());
  globalThis.setTimeout(() => {
    if (game.scene.isActive('BootScene') && !game.scene.isActive('TitleScene')) {
      game.scene.stop('BootScene');
      game.scene.start('TitleScene');
      audio.holdMusic(false);
    }
    dismissBootSplash();
  }, delay);
});
if (import.meta.env.DEV) {
  Object.assign(window, { __rs4: game });
  installCoopSmokeApi(game);
}

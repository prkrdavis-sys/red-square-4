import Phaser from 'phaser';
import { hydrateSave } from '../data/progress';
import { applySettings } from '../data/settings';
import { audio } from '../systems/audio';
import { dismissBootSplash } from '../systems/boot-splash';
import { whenIntroSettled } from '../systems/intro-video';
import { preloadMeadowFrog } from '../systems/enemies';
import { applySkin, createGameTextures } from '../systems/textures';
import { waitForUiFont } from '../ui/font';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload(): void {
    preloadMeadowFrog(this);
  }

  create(): void {
    createGameTextures(this);
    applySettings(this);
    const saveReady = hydrateSave();
    void Promise.all([saveReady, waitForUiFont(), whenIntroSettled()]).then(([save]) => {
      applySkin(this, save.equippedSkin);
      if (this.scene.isActive()) {
        this.scene.start('TitleScene');
        audio.holdMusic(false);
      }
      dismissBootSplash();
    });
  }
}

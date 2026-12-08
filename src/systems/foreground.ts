import Phaser from 'phaser';
import {
  ALL_THEMES,
  GAME_HEIGHT,
  GAME_WIDTH,
  activeSeason,
  isChristmas,
  isHalloween,
  TILE,
  type Season,
  type Theme,
} from '../config';

/** Near-camera dressing may never rise more than three tiles off the bottom of the view. */
export const FOREGROUND_MAX_TILES = 3;
export const FOREGROUND_MAX_PX = FOREGROUND_MAX_TILES * TILE;

const LIP_W = 384;
const LIP_H = 96;
const NEAR_FACTOR = 1.24;
const FRINGE_FACTOR = 1.4;
const NEAR_DEPTH = 33;
const FRINGE_DEPTH = 36;

type PropMotion = 'still' | 'sway' | 'flicker' | 'bob';
type PropSize = 'small' | 'large';

interface PropSpec {
  id: string;
  w: number;
  h: number;
  motion: PropMotion;
  alpha: number;
  weight: number;
  footprint: number;
  size: PropSize;
}

function css(color: number, alpha = 1): string {
  const r = (color >> 16) & 0xff;
  const g = (color >> 8) & 0xff;
  const b = color & 0xff;
  return `rgba(${r},${g},${b},${alpha})`;
}

function paintCanvas(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  paint: (ctx: CanvasRenderingContext2D) => void,
): void {
  if (h > FOREGROUND_MAX_PX || w < 8 || h < 8) {
    return;
  }
  if (scene.textures.exists(key)) {
    scene.textures.remove(key);
  }
  const texture = scene.textures.createCanvas(key, w, h);
  if (!texture) {
    return;
  }
  paint(texture.getContext());
  texture.refresh();
}

function fillEllipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number): void {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.6, rx), Math.max(0.6, ry), 0, 0, Math.PI * 2);
  ctx.fill();
}

function fillCircle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  fillEllipse(ctx, x, y, r, r);
}

function wrapDraw(x: number, width: number, pad: number, draw: (ox: number) => void): void {
  draw(0);
  if (x < pad) {
    draw(width);
  }
  if (x > width - pad) {
    draw(-width);
  }
}

function propKey(theme: Theme, id: string): string {
  return `fg-${theme}-${id}`;
}

export function foregroundLipKey(theme: Theme): string {
  return `fg-${theme}-lip`;
}

function baseKit(theme: Theme): PropSpec[] {
  switch (theme) {
    case 'grass':
      return [
        { id: 'tuft', w: 70, h: 52, motion: 'sway', alpha: 0.96, weight: 3.2, footprint: 1, size: 'small' },
        { id: 'stone', w: 72, h: 40, motion: 'still', alpha: 0.96, weight: 1.2, footprint: 1, size: 'small' },
        { id: 'daisy', w: 78, h: 96, motion: 'sway', alpha: 0.94, weight: 1.8, footprint: 1, size: 'small' },
        { id: 'flowers', w: 86, h: 88, motion: 'sway', alpha: 0.92, weight: 1.5, footprint: 1, size: 'small' },
        { id: 'shroom', w: 52, h: 58, motion: 'still', alpha: 0.96, weight: 0.8, footprint: 1, size: 'small' },
        { id: 'clump', w: 140, h: 92, motion: 'still', alpha: 0.9, weight: 2.2, footprint: 2, size: 'large' },
        { id: 'fern', w: 108, h: 132, motion: 'sway', alpha: 0.88, weight: 1.3, footprint: 2, size: 'large' },
        { id: 'bush', w: 136, h: 112, motion: 'still', alpha: 0.88, weight: 1.7, footprint: 2, size: 'large' },
        { id: 'bush-lg', w: 180, h: 158, motion: 'still', alpha: 0.86, weight: 1.0, footprint: 3, size: 'large' },
      ];
    case 'snow':
      return [
        { id: 'tuft', w: 62, h: 44, motion: 'sway', alpha: 0.94, weight: 2.6, footprint: 1, size: 'small' },
        { id: 'cap', w: 88, h: 48, motion: 'still', alpha: 0.95, weight: 1.6, footprint: 1, size: 'small' },
        { id: 'rock', w: 82, h: 54, motion: 'still', alpha: 0.94, weight: 1.2, footprint: 1, size: 'small' },
        { id: 'mound', w: 124, h: 80, motion: 'still', alpha: 0.92, weight: 2.0, footprint: 2, size: 'small' },
        { id: 'drift', w: 150, h: 62, motion: 'still', alpha: 0.92, weight: 1.6, footprint: 2, size: 'small' },
        { id: 'crystals', w: 74, h: 100, motion: 'flicker', alpha: 0.88, weight: 1.0, footprint: 1, size: 'small' },
        { id: 'snowman', w: 70, h: 108, motion: 'still', alpha: 0.92, weight: 0.6, footprint: 1, size: 'large' },
        { id: 'pine', w: 96, h: 184, motion: 'sway', alpha: 0.86, weight: 1.2, footprint: 2, size: 'large' },
      ];
    case 'desert':
      return [
        { id: 'grass', w: 64, h: 50, motion: 'sway', alpha: 0.94, weight: 2.4, footprint: 1, size: 'small' },
        { id: 'ridge', w: 128, h: 46, motion: 'still', alpha: 0.94, weight: 1.8, footprint: 2, size: 'small' },
        { id: 'rock', w: 86, h: 50, motion: 'still', alpha: 0.94, weight: 1.4, footprint: 1, size: 'small' },
        { id: 'bloom', w: 58, h: 86, motion: 'sway', alpha: 0.92, weight: 1.1, footprint: 1, size: 'small' },
        { id: 'skull', w: 62, h: 44, motion: 'still', alpha: 0.95, weight: 0.6, footprint: 1, size: 'small' },
        { id: 'pot', w: 52, h: 54, motion: 'still', alpha: 0.94, weight: 0.5, footprint: 1, size: 'small' },
        { id: 'tumble', w: 60, h: 60, motion: 'still', alpha: 0.88, weight: 0.7, footprint: 1, size: 'small' },
        { id: 'pear', w: 84, h: 118, motion: 'still', alpha: 0.88, weight: 1.2, footprint: 2, size: 'large' },
        { id: 'cactus', w: 76, h: 176, motion: 'sway', alpha: 0.86, weight: 1.4, footprint: 2, size: 'large' },
      ];
    case 'ocean':
      return [
        { id: 'grass', w: 68, h: 58, motion: 'sway', alpha: 0.9, weight: 2.6, footprint: 1, size: 'small' },
        { id: 'reed', w: 48, h: 110, motion: 'sway', alpha: 0.86, weight: 1.6, footprint: 1, size: 'small' },
        { id: 'shell', w: 54, h: 40, motion: 'still', alpha: 0.94, weight: 1.0, footprint: 1, size: 'small' },
        { id: 'star', w: 52, h: 44, motion: 'still', alpha: 0.92, weight: 0.8, footprint: 1, size: 'small' },
        { id: 'stone', w: 90, h: 48, motion: 'still', alpha: 0.94, weight: 1.3, footprint: 1, size: 'small' },
        { id: 'anemone', w: 64, h: 86, motion: 'bob', alpha: 0.88, weight: 1.3, footprint: 1, size: 'small' },
        { id: 'fan', w: 100, h: 128, motion: 'sway', alpha: 0.84, weight: 1.2, footprint: 2, size: 'large' },
        { id: 'coral', w: 118, h: 112, motion: 'still', alpha: 0.86, weight: 1.4, footprint: 2, size: 'large' },
        { id: 'kelp', w: 58, h: 176, motion: 'sway', alpha: 0.82, weight: 1.5, footprint: 1, size: 'large' },
      ];
    case 'castle':
      return [
        { id: 'rubble', w: 86, h: 48, motion: 'still', alpha: 0.94, weight: 2.0, footprint: 1, size: 'small' },
        { id: 'cobble', w: 110, h: 52, motion: 'still', alpha: 0.94, weight: 1.6, footprint: 2, size: 'small' },
        { id: 'bones', w: 66, h: 40, motion: 'still', alpha: 0.94, weight: 0.8, footprint: 1, size: 'small' },
        { id: 'spike', w: 74, h: 88, motion: 'still', alpha: 0.9, weight: 1.1, footprint: 1, size: 'small' },
        { id: 'bramble', w: 108, h: 92, motion: 'sway', alpha: 0.86, weight: 1.3, footprint: 2, size: 'large' },
        { id: 'fence', w: 140, h: 118, motion: 'still', alpha: 0.82, weight: 1.2, footprint: 2, size: 'large' },
        { id: 'column', w: 58, h: 128, motion: 'still', alpha: 0.9, weight: 0.8, footprint: 1, size: 'large' },
        { id: 'candelabra', w: 66, h: 156, motion: 'flicker', alpha: 0.9, weight: 0.9, footprint: 1, size: 'large' },
        { id: 'gargoyle', w: 90, h: 100, motion: 'still', alpha: 0.9, weight: 0.6, footprint: 2, size: 'large' },
      ];
    case 'rainforest':
      return [
        { id: 'tuft', w: 72, h: 56, motion: 'sway', alpha: 0.95, weight: 2.8, footprint: 1, size: 'small' },
        { id: 'bank', w: 132, h: 58, motion: 'still', alpha: 0.94, weight: 1.8, footprint: 2, size: 'small' },
        { id: 'moss', w: 96, h: 56, motion: 'still', alpha: 0.94, weight: 1.5, footprint: 1, size: 'small' },
        { id: 'shroom', w: 70, h: 68, motion: 'flicker', alpha: 0.92, weight: 1.0, footprint: 1, size: 'small' },
        { id: 'orchid', w: 80, h: 104, motion: 'sway', alpha: 0.9, weight: 1.1, footprint: 1, size: 'small' },
        { id: 'bloom', w: 72, h: 110, motion: 'sway', alpha: 0.9, weight: 0.9, footprint: 1, size: 'small' },
        { id: 'drip', w: 92, h: 140, motion: 'sway', alpha: 0.86, weight: 1.2, footprint: 2, size: 'large' },
        { id: 'vine', w: 124, h: 92, motion: 'sway', alpha: 0.86, weight: 1.3, footprint: 2, size: 'large' },
        { id: 'fern', w: 140, h: 176, motion: 'sway', alpha: 0.86, weight: 1.5, footprint: 2, size: 'large' },
        { id: 'leaf', w: 156, h: 190, motion: 'sway', alpha: 0.84, weight: 1.2, footprint: 2, size: 'large' },
      ];
    case 'beach':
      return [
        { id: 'tuft', w: 70, h: 48, motion: 'sway', alpha: 0.95, weight: 2.8, footprint: 1, size: 'small' },
        { id: 'shell', w: 54, h: 36, motion: 'still', alpha: 0.94, weight: 1.2, footprint: 1, size: 'small' },
        { id: 'star', w: 50, h: 42, motion: 'still', alpha: 0.92, weight: 0.9, footprint: 1, size: 'small' },
        { id: 'stone', w: 86, h: 44, motion: 'still', alpha: 0.94, weight: 1.3, footprint: 1, size: 'small' },
        { id: 'drift', w: 120, h: 52, motion: 'still', alpha: 0.92, weight: 1.5, footprint: 2, size: 'small' },
        { id: 'grass', w: 64, h: 86, motion: 'sway', alpha: 0.9, weight: 1.2, footprint: 1, size: 'small' },
        { id: 'palm', w: 96, h: 176, motion: 'sway', alpha: 0.86, weight: 1.1, footprint: 2, size: 'large' },
        { id: 'umbrella', w: 110, h: 140, motion: 'sway', alpha: 0.88, weight: 0.8, footprint: 2, size: 'large' },
      ];
    case 'rainy-city':
      return [
        { id: 'puddle', w: 120, h: 38, motion: 'flicker', alpha: 0.82, weight: 2.2, footprint: 2, size: 'small' },
        { id: 'trash', w: 72, h: 66, motion: 'still', alpha: 0.94, weight: 1.5, footprint: 1, size: 'small' },
        { id: 'hydrant', w: 62, h: 82, motion: 'still', alpha: 0.96, weight: 1.0, footprint: 1, size: 'small' },
        { id: 'barrier', w: 132, h: 82, motion: 'still', alpha: 0.92, weight: 1.2, footprint: 2, size: 'large' },
        { id: 'umbrella', w: 118, h: 142, motion: 'sway', alpha: 0.88, weight: 1.1, footprint: 2, size: 'large' },
        { id: 'neon-sign', w: 104, h: 178, motion: 'flicker', alpha: 0.86, weight: 0.8, footprint: 2, size: 'large' },
        { id: 'cables', w: 150, h: 106, motion: 'sway', alpha: 0.82, weight: 0.7, footprint: 3, size: 'large' },
      ];
    case 'backrooms':
      return [
        { id: 'stain', w: 132, h: 30, motion: 'still', alpha: 0.7, weight: 2.4, footprint: 2, size: 'small' },
        { id: 'bottle', w: 30, h: 64, motion: 'still', alpha: 0.95, weight: 0.8, footprint: 1, size: 'small' },
        { id: 'box', w: 92, h: 70, motion: 'still', alpha: 0.94, weight: 1.1, footprint: 2, size: 'small' },
        { id: 'wet-sign', w: 64, h: 104, motion: 'still', alpha: 0.95, weight: 0.9, footprint: 1, size: 'large' },
        { id: 'chair', w: 84, h: 128, motion: 'still', alpha: 0.9, weight: 0.6, footprint: 2, size: 'large' },
      ];
    default: {
      const neverTheme: never = theme;
      return neverTheme;
    }
  }
}

const HALLOWEEN_PUMPKIN: PropSpec = {
  id: 'pumpkin',
  w: 70,
  h: 64,
  motion: 'still',
  alpha: 0.96,
  weight: 2.6,
  footprint: 1,
  size: 'small',
};
const HALLOWEEN_JACK: PropSpec = {
  id: 'jack',
  w: 68,
  h: 72,
  motion: 'flicker',
  alpha: 0.96,
  weight: 2.4,
  footprint: 1,
  size: 'small',
};

function halloweenExtras(theme: Theme): PropSpec[] {
  const shared = [HALLOWEEN_PUMPKIN, HALLOWEEN_JACK];
  switch (theme) {
    case 'grass':
      return [
        ...shared,
        { id: 'scarecrow', w: 108, h: 172, motion: 'sway', alpha: 0.9, weight: 1.4, footprint: 2, size: 'large' },
        { id: 'corn', w: 84, h: 150, motion: 'sway', alpha: 0.9, weight: 1.5, footprint: 2, size: 'large' },
      ];
    case 'snow':
      return [
        ...shared,
        { id: 'ice-jack', w: 72, h: 78, motion: 'flicker', alpha: 0.94, weight: 1.6, footprint: 1, size: 'small' },
        { id: 'snow-ghost', w: 70, h: 120, motion: 'sway', alpha: 0.92, weight: 1.4, footprint: 1, size: 'large' },
      ];
    case 'desert':
      return [
        ...shared,
        { id: 'cactus-jack', w: 78, h: 150, motion: 'sway', alpha: 0.9, weight: 1.5, footprint: 2, size: 'large' },
        { id: 'cairn', w: 80, h: 96, motion: 'still', alpha: 0.94, weight: 1.4, footprint: 1, size: 'small' },
      ];
    case 'ocean':
      return [
        ...shared,
        { id: 'ghost-jelly', w: 78, h: 110, motion: 'bob', alpha: 0.86, weight: 1.5, footprint: 1, size: 'large' },
        { id: 'buoy', w: 64, h: 120, motion: 'bob', alpha: 0.92, weight: 1.4, footprint: 1, size: 'large' },
      ];
    case 'castle':
      return [
        { id: 'pumpkin', w: 70, h: 64, motion: 'still', alpha: 0.96, weight: 2.8, footprint: 1, size: 'small' },
        { id: 'jack', w: 68, h: 72, motion: 'flicker', alpha: 0.96, weight: 2.6, footprint: 1, size: 'small' },
        { id: 'grave', w: 58, h: 86, motion: 'still', alpha: 0.94, weight: 1.9, footprint: 1, size: 'small' },
        { id: 'candy', w: 84, h: 48, motion: 'still', alpha: 0.95, weight: 1.7, footprint: 1, size: 'small' },
        { id: 'web', w: 96, h: 110, motion: 'still', alpha: 0.82, weight: 1.4, footprint: 2, size: 'large' },
        { id: 'lantern', w: 54, h: 160, motion: 'flicker', alpha: 0.92, weight: 1.3, footprint: 1, size: 'large' },
        { id: 'scarecrow', w: 108, h: 172, motion: 'sway', alpha: 0.9, weight: 1.2, footprint: 2, size: 'large' },
      ];
    case 'rainforest':
      return [
        ...shared,
        { id: 'mask', w: 72, h: 130, motion: 'sway', alpha: 0.92, weight: 1.4, footprint: 1, size: 'large' },
        { id: 'spore', w: 74, h: 96, motion: 'flicker', alpha: 0.92, weight: 1.5, footprint: 1, size: 'small' },
      ];
    case 'beach':
      return [
        ...shared,
        { id: 'coconut', w: 70, h: 72, motion: 'still', alpha: 0.95, weight: 1.6, footprint: 1, size: 'small' },
        { id: 'sand-tomb', w: 100, h: 78, motion: 'still', alpha: 0.94, weight: 1.4, footprint: 2, size: 'small' },
      ];
    case 'rainy-city':
      return [
        ...shared,
        { id: 'neon-jack', w: 88, h: 140, motion: 'flicker', alpha: 0.9, weight: 1.5, footprint: 2, size: 'large' },
        { id: 'alley-ghost', w: 72, h: 128, motion: 'sway', alpha: 0.9, weight: 1.4, footprint: 1, size: 'large' },
      ];
    case 'backrooms':
      return [
        ...shared,
        { id: 'yellow-jack', w: 70, h: 74, motion: 'flicker', alpha: 0.94, weight: 1.6, footprint: 1, size: 'small' },
        { id: 'drip-ghost', w: 72, h: 130, motion: 'sway', alpha: 0.88, weight: 1.4, footprint: 1, size: 'large' },
      ];
    default: {
      const neverTheme: never = theme;
      return neverTheme;
    }
  }
}

const CHRISTMAS_PRESENT: PropSpec = {
  id: 'present',
  w: 64,
  h: 58,
  motion: 'still',
  alpha: 0.96,
  weight: 2.4,
  footprint: 1,
  size: 'small',
};
const CHRISTMAS_CANE: PropSpec = {
  id: 'cane',
  w: 40,
  h: 96,
  motion: 'still',
  alpha: 0.96,
  weight: 2.2,
  footprint: 1,
  size: 'small',
};

function christmasExtras(theme: Theme): PropSpec[] {
  const shared = [CHRISTMAS_PRESENT, CHRISTMAS_CANE];
  switch (theme) {
    case 'grass':
      return [
        ...shared,
        { id: 'wreath-post', w: 72, h: 150, motion: 'still', alpha: 0.94, weight: 1.5, footprint: 1, size: 'large' },
        { id: 'yard-fir', w: 96, h: 168, motion: 'sway', alpha: 0.94, weight: 1.6, footprint: 2, size: 'large' },
      ];
    case 'snow':
      return [
        { ...CHRISTMAS_PRESENT, weight: 2.2 },
        { ...CHRISTMAS_CANE, weight: 2.2 },
        { id: 'lit-fir', w: 108, h: 180, motion: 'sway', alpha: 0.96, weight: 2.6, footprint: 2, size: 'large' },
        { id: 'lamp-post', w: 64, h: 176, motion: 'flicker', alpha: 0.94, weight: 2.2, footprint: 1, size: 'large' },
        { id: 'sleigh-prop', w: 120, h: 78, motion: 'still', alpha: 0.96, weight: 2.4, footprint: 2, size: 'small' },
        { id: 'stocking-post', w: 70, h: 132, motion: 'sway', alpha: 0.94, weight: 2.1, footprint: 1, size: 'large' },
      ];
    case 'desert':
      return [
        ...shared,
        { id: 'cactus-lights', w: 84, h: 156, motion: 'sway', alpha: 0.92, weight: 1.6, footprint: 2, size: 'large' },
        { id: 'dune-star', w: 72, h: 120, motion: 'still', alpha: 0.94, weight: 1.4, footprint: 1, size: 'large' },
      ];
    case 'ocean':
      return [
        ...shared,
        { id: 'wreath-buoy', w: 70, h: 128, motion: 'bob', alpha: 0.92, weight: 1.5, footprint: 1, size: 'large' },
        { id: 'drift-gift', w: 68, h: 64, motion: 'bob', alpha: 0.94, weight: 1.6, footprint: 1, size: 'small' },
      ];
    case 'castle':
      return [
        { ...CHRISTMAS_PRESENT, weight: 2.4 },
        { ...CHRISTMAS_CANE, weight: 2.2 },
        { id: 'gate-wreath', w: 78, h: 140, motion: 'still', alpha: 0.94, weight: 1.8, footprint: 1, size: 'large' },
        { id: 'garland', w: 120, h: 64, motion: 'sway', alpha: 0.9, weight: 1.6, footprint: 2, size: 'small' },
        { id: 'yule-lantern', w: 54, h: 160, motion: 'flicker', alpha: 0.92, weight: 1.5, footprint: 1, size: 'large' },
      ];
    case 'rainforest':
      return [
        ...shared,
        { id: 'trunk-bow', w: 80, h: 150, motion: 'sway', alpha: 0.92, weight: 1.5, footprint: 2, size: 'large' },
        { id: 'vine-lights', w: 88, h: 160, motion: 'flicker', alpha: 0.9, weight: 1.5, footprint: 2, size: 'large' },
      ];
    case 'beach':
      return [
        ...shared,
        { id: 'palm-lights', w: 100, h: 170, motion: 'sway', alpha: 0.92, weight: 1.6, footprint: 2, size: 'large' },
        { id: 'sand-gift', w: 80, h: 64, motion: 'still', alpha: 0.95, weight: 1.5, footprint: 2, size: 'small' },
      ];
    case 'rainy-city':
      return [
        ...shared,
        { id: 'shop-wreath', w: 78, h: 140, motion: 'sway', alpha: 0.92, weight: 1.5, footprint: 1, size: 'large' },
        { id: 'neon-tree', w: 90, h: 160, motion: 'flicker', alpha: 0.9, weight: 1.6, footprint: 2, size: 'large' },
      ];
    case 'backrooms':
      return [
        ...shared,
        { id: 'damp-garland', w: 120, h: 56, motion: 'sway', alpha: 0.82, weight: 1.4, footprint: 2, size: 'small' },
        { id: 'wet-present', w: 68, h: 60, motion: 'still', alpha: 0.9, weight: 1.6, footprint: 1, size: 'small' },
      ];
    default: {
      const neverTheme: never = theme;
      return neverTheme;
    }
  }
}

function kitFor(theme: Theme, season: Season): PropSpec[] {
  const base = baseKit(theme);
  switch (season) {
    case 'halloween':
      return [...base, ...halloweenExtras(theme)];
    case 'christmas':
      return [...base, ...christmasExtras(theme)];
    case 'none':
      return base;
    default: {
      const neverSeason: never = season;
      return neverSeason;
    }
  }
}

/** Prop ids for a theme, with the everyday kit or a seasonal set. */
export function foregroundPropIds(theme: Theme, season: Season = activeSeason()): readonly string[] {
  return kitFor(theme, season).map((spec) => spec.id);
}

function specsFor(theme: Theme): PropSpec[] {
  return kitFor(theme, activeSeason());
}

function paintLip(ctx: CanvasRenderingContext2D, theme: Theme): void {
  switch (theme) {
    case 'grass':
      paintGrassLip(ctx);
      break;
    case 'snow':
      paintSnowLip(ctx);
      break;
    case 'desert':
      paintDesertLip(ctx);
      break;
    case 'ocean':
      paintOceanLip(ctx);
      break;
    case 'castle':
      paintCastleLip(ctx);
      break;
    case 'rainforest':
      paintRainforestLip(ctx);
      break;
    case 'beach':
      paintBeachLip(ctx);
      break;
    case 'rainy-city':
      paintRainyCityLip(ctx);
      break;
    case 'backrooms':
      paintBackroomsLip(ctx);
      break;
    default: {
      const neverTheme: never = theme;
      return neverTheme;
    }
  }
  paintHalloweenFringe(ctx);
  paintChristmasFringe(ctx);
}

function paintProp(ctx: CanvasRenderingContext2D, theme: Theme, id: string, w: number, h: number): void {
  if (paintSeasonalProp(ctx, theme, id, w, h)) {
    return;
  }
  switch (theme) {
    case 'grass':
      paintGrassProp(ctx, id, w, h);
      return;
    case 'snow':
      paintSnowProp(ctx, id, w, h);
      return;
    case 'desert':
      paintDesertProp(ctx, id, w, h);
      return;
    case 'ocean':
      paintOceanProp(ctx, id, w, h);
      return;
    case 'castle':
      paintCastleProp(ctx, id, w, h);
      return;
    case 'rainforest':
      paintRainforestProp(ctx, id, w, h);
      return;
    case 'beach':
      paintBeachProp(ctx, id, w, h);
      return;
    case 'rainy-city':
      paintRainyCityProp(ctx, id, w, h);
      return;
    case 'backrooms':
      paintBackroomsProp(ctx, id, w, h);
      return;
    default: {
      const neverTheme: never = theme;
      return neverTheme;
    }
  }
}

function stampBush(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  scale: number,
  outline: number,
  body: number,
  highlight: number,
): void {
  const r = 30 * scale;
  ctx.fillStyle = css(outline);
  fillEllipse(ctx, cx + 2, baseY - r * 0.78, r * 1.12, r * 0.92);
  fillEllipse(ctx, cx - r * 0.72, baseY - r * 0.5, r * 0.72, r * 0.6);
  fillEllipse(ctx, cx + r * 0.74, baseY - r * 0.48, r * 0.7, r * 0.58);
  ctx.fillStyle = css(body);
  fillEllipse(ctx, cx, baseY - r * 0.86, r * 1.04, r * 0.86);
  fillEllipse(ctx, cx - r * 0.7, baseY - r * 0.56, r * 0.66, r * 0.54);
  fillEllipse(ctx, cx + r * 0.72, baseY - r * 0.54, r * 0.64, r * 0.52);
  ctx.fillStyle = css(highlight, 0.55);
  fillEllipse(ctx, cx - r * 0.28, baseY - r * 1.18, r * 0.42, r * 0.28);
}

function stampBlades(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  count: number,
  tall: number,
  color: number,
  shade: number,
): void {
  for (let i = 0; i < count; i += 1) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const lean = (t - 0.5) * 16;
    const h = tall * (0.7 + (i % 3) * 0.12);
    ctx.fillStyle = css(i % 2 === 0 ? color : shade);
    ctx.beginPath();
    ctx.moveTo(x + (t - 0.5) * 18, baseY);
    ctx.quadraticCurveTo(x + lean * 0.3, baseY - h * 0.55, x + lean, baseY - h);
    ctx.quadraticCurveTo(x + lean * 0.15 + 2, baseY - h * 0.5, x + (t - 0.5) * 18 + 3.4, baseY);
    ctx.closePath();
    ctx.fill();
  }
}

function paintFringeBank(ctx: CanvasRenderingContext2D, bank: number, top: number): void {
  ctx.fillStyle = css(bank);
  ctx.fillRect(0, LIP_H - 28, LIP_W, 28);
  ctx.fillStyle = css(top);
  ctx.beginPath();
  ctx.moveTo(0, LIP_H);
  for (let x = 0; x <= LIP_W; x += 6) {
    ctx.lineTo(x, LIP_H - 24 - 5 * Math.sin(x * 0.09) - 2.5 * Math.sin(x * 0.21));
  }
  ctx.lineTo(LIP_W, LIP_H);
  ctx.closePath();
  ctx.fill();
}

function paintGrassLip(ctx: CanvasRenderingContext2D): void {
  paintFringeBank(ctx, 0x246218, 0x3d9e2f);
  const clumps = [18, 46, 78, 112, 148, 186, 224, 258, 296, 332, 362];
  for (const x of clumps) {
    wrapDraw( x, LIP_W, 28, (ox) => {
      stampBlades(ctx, x + ox, LIP_H, 5, 28 + (x % 17), 0x3d9e2f, 0x2d7a22);
      stampBlades(ctx, x + ox + 6, LIP_H, 3, 36, 0x58c43c, 0x3d9e2f);
    });
  }
  ctx.fillStyle = css(0xffe066, 0.95);
  for (const flower of [
    { x: 64, y: 38 },
    { x: 190, y: 34 },
    { x: 310, y: 40 },
  ]) {
    wrapDraw( flower.x, LIP_W, 10, (ox) => {
      fillCircle(ctx, flower.x + ox, flower.y, 3.2);
      ctx.fillStyle = css(0xff7aa2, 0.95);
      fillCircle(ctx, flower.x + ox + 22, flower.y + 6, 2.6);
      ctx.fillStyle = css(0xffe066, 0.95);
    });
  }
}

function paintGrassProp(ctx: CanvasRenderingContext2D, id: string, w: number, h: number): void {
  const cx = w / 2;
  switch (id) {
    case 'tuft':
      stampBlades(ctx, cx, h, 6, 34, 0x3d9e2f, 0x246218);
      stampBlades(ctx, cx + 4, h, 4, 40, 0x6bcc3a, 0x4aa028);
      return;
    case 'flowers':
      stampBlades(ctx, cx, h, 5, 46, 0x2d7a22, 0x3d9e2f);
      for (const bloom of [
        { x: cx - 16, y: h - 58, c: 0xfff4c4 },
        { x: cx + 2, y: h - 70, c: 0xff7aa2 },
        { x: cx + 18, y: h - 52, c: 0xffe066 },
      ]) {
        ctx.strokeStyle = css(0x2d7a22);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx + (bloom.x - cx) * 0.2, h);
        ctx.quadraticCurveTo(bloom.x, (bloom.y + h) / 2, bloom.x, bloom.y + 6);
        ctx.stroke();
        ctx.fillStyle = css(bloom.c);
        fillCircle(ctx, bloom.x, bloom.y, 6);
        ctx.fillStyle = css(0xfff8e0);
        fillCircle(ctx, bloom.x - 1, bloom.y - 1, 2.2);
      }
      return;
    case 'shroom':
      ctx.fillStyle = css(0xe8d8b8);
      fillEllipse(ctx, cx, h - 14, 7, 16);
      ctx.fillStyle = css(0xd44a4a);
      fillEllipse(ctx, cx, h - 30, 20, 14);
      ctx.fillStyle = css(0xc03838);
      ctx.fillRect(cx - 20, h - 30, 40, 10);
      ctx.fillStyle = css(0xfff1d8);
      fillCircle(ctx, cx - 8, h - 34, 3);
      fillCircle(ctx, cx + 7, h - 28, 2.4);
      fillCircle(ctx, cx + 2, h - 36, 2);
      return;
    case 'fern':
      for (const frond of [
        { lean: -36, h: 100, shade: 0x245c28 },
        { lean: -12, h: 112, shade: 0x3d8a3a },
        { lean: 18, h: 104, shade: 0x2f6e32 },
        { lean: 38, h: 88, shade: 0x4aa028 },
      ]) {
        ctx.strokeStyle = css(frond.shade);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx, h);
        ctx.quadraticCurveTo(cx + frond.lean * 0.35, h - frond.h * 0.5, cx + frond.lean, h - frond.h);
        ctx.stroke();
        for (let i = 1; i <= 7; i += 1) {
          const t = i / 7;
          const px = cx + frond.lean * t * t;
          const py = h - frond.h * t;
          const leaf = 10 * (1 - t * 0.55);
          ctx.fillStyle = css(i % 2 ? 0x58c43c : frond.shade);
          ctx.beginPath();
          ctx.ellipse(px + (frond.lean > 0 ? leaf : -leaf), py, leaf, 4, frond.lean * 0.02, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      return;
    case 'bush':
      stampBush(ctx, cx, h, 1, 0x245818, 0x3d9e2f, 0x8ee06a);
      ctx.fillStyle = css(0xc43a4a);
      fillCircle(ctx, cx - 18, h - 54, 3);
      fillCircle(ctx, cx + 14, h - 42, 2.6);
      return;
    case 'bush-lg':
      stampBush(ctx, cx - 34, h, 0.92, 0x1e4a14, 0x2d7a22, 0x6bcc3a);
      stampBush(ctx, cx + 28, h, 1.12, 0x245818, 0x3d9e2f, 0x8ee06a);
      ctx.fillStyle = css(0xff7aa2);
      fillCircle(ctx, cx - 8, h - 88, 3.4);
      fillCircle(ctx, cx + 36, h - 70, 3);
      return;
    case 'daisy':
      ctx.strokeStyle = css(0x2d7a22);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, h);
      ctx.quadraticCurveTo(cx - 6, h - 40, cx + 2, h - 72);
      ctx.stroke();
      stampBlades(ctx, cx - 8, h, 3, 28, 0x3d9e2f, 0x246218);
      for (let i = 0; i < 8; i += 1) {
        const a = (Math.PI * 2 * i) / 8;
        ctx.fillStyle = css(0xfff8e8);
        fillEllipse(ctx, cx + 2 + Math.cos(a) * 12, h - 74 + Math.sin(a) * 10, 8, 5);
      }
      ctx.fillStyle = css(0xffe066);
      fillCircle(ctx, cx + 2, h - 74, 7);
      ctx.fillStyle = css(0xfff4c4);
      fillCircle(ctx, cx, h - 76, 2.4);
      return;
    case 'stone':
      ctx.fillStyle = css(0x6a7a48);
      fillEllipse(ctx, cx, h - 12, 28, 14);
      ctx.fillStyle = css(0x4a5a32);
      fillEllipse(ctx, cx + 10, h - 10, 14, 10);
      ctx.fillStyle = css(0xa8b878, 0.45);
      fillEllipse(ctx, cx - 8, h - 18, 10, 5);
      return;
    case 'clump':
      stampBush(ctx, cx - 22, h, 0.86, 0x1e4a14, 0x2d7a22, 0x58c43c);
      stampBush(ctx, cx + 26, h, 1.05, 0x245818, 0x3d9e2f, 0x8ee06a);
      stampBlades(ctx, cx, h, 5, 34, 0x6bcc3a, 0x3d9e2f);
      ctx.fillStyle = css(0xffe066);
      fillCircle(ctx, cx + 8, h - 64, 3);
      return;
    default:
      return;
  }
}

function paintSnowLip(ctx: CanvasRenderingContext2D): void {
  paintFringeBank(ctx, 0xb4d0e2, 0xf4fbff);
  ctx.fillStyle = css(0xf4fbff, 0.95);
  ctx.beginPath();
  ctx.moveTo(0, LIP_H);
  for (let x = 0; x <= LIP_W; x += 8) {
    ctx.lineTo(x, LIP_H - 16 - 6 * Math.sin(x * 0.05) - 3 * Math.sin(x * 0.13));
  }
  ctx.lineTo(LIP_W, LIP_H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = css(0xffffff, 0.7);
  for (const spark of [40, 98, 160, 230, 290, 348]) {
    wrapDraw( spark, LIP_W, 8, (ox) => {
      fillCircle(ctx, spark + ox, LIP_H - 22 - (spark % 9), 1.6);
    });
  }
  const tufts = [28, 120, 210, 300, 360];
  for (const x of tufts) {
    wrapDraw( x, LIP_W, 16, (ox) => {
      stampBlades(ctx, x + ox, LIP_H - 8, 3, 18, 0xb7d0c4, 0x8aa8a0);
    });
  }
}

function paintSnowProp(ctx: CanvasRenderingContext2D, id: string, w: number, h: number): void {
  const cx = w / 2;
  switch (id) {
    case 'tuft':
      stampBlades(ctx, cx, h, 5, 30, 0xc5dcd0, 0x8aa8b4);
      ctx.fillStyle = css(0xffffff, 0.8);
      fillEllipse(ctx, cx, h - 6, 18, 5);
      return;
    case 'mound':
      stampBush(ctx, cx, h, 0.86, 0x9bb8c8, 0xe8f4fc, 0xffffff);
      ctx.fillStyle = css(0xffffff, 0.7);
      fillEllipse(ctx, cx - 10, h - 58, 16, 8);
      return;
    case 'rock':
      ctx.fillStyle = css(0x7a9bb4);
      fillEllipse(ctx, cx, h - 16, 28, 16);
      ctx.fillStyle = css(0x5d7c94);
      fillEllipse(ctx, cx + 10, h - 14, 16, 12);
      ctx.fillStyle = css(0xffffff);
      fillEllipse(ctx, cx - 4, h - 26, 22, 8);
      return;
    case 'crystals':
      for (const shard of [
        { x: cx - 14, h: 70, w: 10, c: 0x9ad4f0 },
        { x: cx + 2, h: 86, w: 12, c: 0xc8f0ff },
        { x: cx + 16, h: 58, w: 9, c: 0x7eb8d8 },
      ]) {
        ctx.fillStyle = css(0x4a7a98, 0.85);
        ctx.beginPath();
        ctx.moveTo(shard.x, h);
        ctx.lineTo(shard.x - shard.w / 2, h - shard.h * 0.35);
        ctx.lineTo(shard.x, h - shard.h);
        ctx.lineTo(shard.x + shard.w / 2, h - shard.h * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = css(shard.c, 0.92);
        ctx.beginPath();
        ctx.moveTo(shard.x, h - 4);
        ctx.lineTo(shard.x - shard.w * 0.28, h - shard.h * 0.35);
        ctx.lineTo(shard.x, h - shard.h + 6);
        ctx.lineTo(shard.x + shard.w * 0.18, h - shard.h * 0.4);
        ctx.closePath();
        ctx.fill();
      }
      return;
    case 'snowman':
      ctx.fillStyle = css(0xe8f2fa);
      fillCircle(ctx, cx, h - 22, 20);
      fillCircle(ctx, cx, h - 52, 15);
      ctx.fillStyle = css(0xffffff);
      fillEllipse(ctx, cx - 5, h - 58, 8, 6);
      ctx.fillStyle = css(0x2a2420);
      fillCircle(ctx, cx - 5, h - 54, 1.8);
      fillCircle(ctx, cx + 5, h - 54, 1.8);
      fillCircle(ctx, cx, h - 24, 1.6);
      fillCircle(ctx, cx, h - 18, 1.6);
      ctx.fillStyle = css(0xe07a30);
      ctx.beginPath();
      ctx.moveTo(cx, h - 50);
      ctx.lineTo(cx + 12, h - 48);
      ctx.lineTo(cx, h - 47);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = css(0x5a3a20);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 18, h - 36);
      ctx.lineTo(cx - 30, h - 46);
      ctx.moveTo(cx + 16, h - 36);
      ctx.lineTo(cx + 28, h - 30);
      ctx.stroke();
      return;
    case 'pine':
      ctx.fillStyle = css(0x5a3a20);
      ctx.fillRect(cx - 5, h - 28, 10, 28);
      const tiers = [
        { y: h - 40, hw: 40, hh: 36, c: 0x2a5a3a },
        { y: h - 78, hw: 32, hh: 34, c: 0x347048 },
        { y: h - 114, hw: 24, hh: 32, c: 0x3d8a52 },
        { y: h - 146, hw: 16, hh: 28, c: 0x4aa062 },
      ];
      for (const tier of tiers) {
        ctx.fillStyle = css(tier.c);
        ctx.beginPath();
        ctx.moveTo(cx, tier.y - tier.hh);
        ctx.lineTo(cx + tier.hw, tier.y + 8);
        ctx.lineTo(cx - tier.hw, tier.y + 8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = css(0xffffff, 0.88);
        ctx.beginPath();
        ctx.moveTo(cx, tier.y - tier.hh);
        ctx.lineTo(cx + tier.hw * 0.42, tier.y - tier.hh + 14);
        ctx.lineTo(cx - tier.hw * 0.38, tier.y - tier.hh + 12);
        ctx.closePath();
        ctx.fill();
      }
      return;
    case 'cap':
      ctx.fillStyle = css(0xd8ecf8);
      fillEllipse(ctx, cx, h - 14, 36, 16);
      ctx.fillStyle = css(0xffffff);
      fillEllipse(ctx, cx - 6, h - 22, 22, 10);
      stampBlades(ctx, cx + 8, h - 8, 3, 22, 0xc5dcd0, 0x8aa8b4);
      return;
    case 'drift':
      ctx.fillStyle = css(0xcfe7f7);
      fillEllipse(ctx, cx - 20, h - 16, 48, 18);
      fillEllipse(ctx, cx + 28, h - 12, 36, 14);
      ctx.fillStyle = css(0xffffff, 0.85);
      fillEllipse(ctx, cx - 8, h - 26, 30, 10);
      fillEllipse(ctx, cx + 24, h - 20, 18, 7);
      return;
    default:
      return;
  }
}

function paintDesertLip(ctx: CanvasRenderingContext2D): void {
  paintFringeBank(ctx, 0xa67428, 0xe0b05a);
  ctx.fillStyle = css(0xd4a24a, 0.55);
  for (let x = 0; x <= LIP_W; x += 2) {
    const y = LIP_H - 10 - 4 * Math.sin(x * 0.04) - 2 * Math.sin(x * 0.11);
    ctx.fillRect(x, y, 2, LIP_H - y);
  }
  ctx.fillStyle = css(0x8a5a22, 0.8);
  for (const pebble of [36, 88, 150, 214, 270, 328]) {
    wrapDraw( pebble, LIP_W, 10, (ox) => {
      fillEllipse(ctx, pebble + ox, LIP_H - 8, 5 + (pebble % 5), 3);
    });
  }
  for (const x of [54, 170, 248, 350]) {
    wrapDraw( x, LIP_W, 14, (ox) => {
      stampBlades(ctx, x + ox, LIP_H, 3, 20, 0xc4a05a, 0x8a6a30);
    });
  }
}

function paintDesertProp(ctx: CanvasRenderingContext2D, id: string, w: number, h: number): void {
  const cx = w / 2;
  switch (id) {
    case 'grass':
      stampBlades(ctx, cx, h, 5, 36, 0xc4a05a, 0x8a6a30);
      return;
    case 'rock':
      ctx.fillStyle = css(0xb8863a);
      fillEllipse(ctx, cx, h - 14, 30, 14);
      ctx.fillStyle = css(0x8a5a22);
      fillEllipse(ctx, cx + 12, h - 12, 16, 10);
      ctx.fillStyle = css(0xf0d48a, 0.45);
      fillEllipse(ctx, cx - 8, h - 20, 12, 5);
      return;
    case 'skull':
      ctx.fillStyle = css(0xe8d8b0);
      fillEllipse(ctx, cx, h - 20, 16, 12);
      ctx.fillStyle = css(0x3a2a18);
      fillCircle(ctx, cx - 6, h - 22, 3.2);
      fillCircle(ctx, cx + 6, h - 22, 3.2);
      ctx.fillRect(cx - 2, h - 16, 4, 5);
      ctx.fillStyle = css(0xe8d8b0);
      ctx.fillRect(cx - 10, h - 10, 5, 8);
      ctx.fillRect(cx + 5, h - 10, 5, 8);
      return;
    case 'pot':
      ctx.fillStyle = css(0xa45a2a);
      fillEllipse(ctx, cx, h - 16, 16, 14);
      ctx.fillRect(cx - 16, h - 22, 32, 10);
      ctx.fillStyle = css(0xc4783a);
      fillEllipse(ctx, cx, h - 28, 12, 6);
      ctx.fillStyle = css(0x5a3014);
      ctx.beginPath();
      ctx.moveTo(cx + 6, h - 34);
      ctx.lineTo(cx + 18, h - 18);
      ctx.lineTo(cx + 8, h - 14);
      ctx.closePath();
      ctx.fill();
      return;
    case 'tumble':
      ctx.strokeStyle = css(0x8a6a38);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, h - 26, 22, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 7; i += 1) {
        const a = (Math.PI * 2 * i) / 7;
        ctx.beginPath();
        ctx.moveTo(cx, h - 26);
        ctx.lineTo(cx + Math.cos(a) * 20, h - 26 + Math.sin(a) * 20);
        ctx.stroke();
      }
      return;
    case 'pear':
      const pads = [
        { x: cx, y: h - 28, rx: 18, ry: 22 },
        { x: cx - 16, y: h - 58, rx: 16, ry: 20 },
        { x: cx + 14, y: h - 72, rx: 15, ry: 18 },
        { x: cx + 4, y: h - 96, rx: 12, ry: 14 },
      ];
      for (const pad of pads) {
        ctx.fillStyle = css(0x3d7a2a);
        fillEllipse(ctx, pad.x, pad.y, pad.rx, pad.ry);
        ctx.fillStyle = css(0x58a040, 0.55);
        fillEllipse(ctx, pad.x - 4, pad.y - 4, pad.rx * 0.45, pad.ry * 0.4);
        ctx.strokeStyle = css(0xe8d8a0, 0.7);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pad.x + pad.rx - 2, pad.y);
        ctx.lineTo(pad.x + pad.rx + 5, pad.y - 4);
        ctx.stroke();
      }
      ctx.fillStyle = css(0xe85a7a);
      fillCircle(ctx, cx + 8, h - 108, 3);
      return;
    case 'cactus':
      ctx.fillStyle = css(0x2d6a28);
      fillEllipse(ctx, cx, h - 70, 16, 70);
      fillEllipse(ctx, cx - 22, h - 88, 10, 28);
      fillEllipse(ctx, cx + 20, h - 108, 9, 24);
      ctx.fillStyle = css(0x3d8a34, 0.5);
      ctx.fillRect(cx - 3, h - 130, 3, 110);
      ctx.strokeStyle = css(0xe8d8a8, 0.65);
      ctx.lineWidth = 1;
      for (let y = h - 20; y > h - 140; y -= 14) {
        ctx.beginPath();
        ctx.moveTo(cx + 14, y);
        ctx.lineTo(cx + 20, y - 5);
        ctx.stroke();
      }
      ctx.fillStyle = css(0xf0a0c8);
      fillCircle(ctx, cx, h - 148, 6);
      ctx.fillStyle = css(0xffe066);
      fillCircle(ctx, cx, h - 148, 2.4);
      return;
    case 'ridge':
      ctx.fillStyle = css(0xc4923e);
      fillEllipse(ctx, cx - 16, h - 12, 44, 14);
      ctx.fillStyle = css(0xe0b05a);
      fillEllipse(ctx, cx + 18, h - 16, 36, 16);
      ctx.fillStyle = css(0xf0d48a, 0.55);
      fillEllipse(ctx, cx, h - 22, 28, 8);
      return;
    case 'bloom':
      stampBlades(ctx, cx, h, 3, 28, 0xc4a05a, 0x8a6a30);
      ctx.strokeStyle = css(0x8a6a30);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx, h);
      ctx.quadraticCurveTo(cx + 8, h - 40, cx - 2, h - 70);
      ctx.stroke();
      ctx.fillStyle = css(0xe85a3a);
      fillCircle(ctx, cx - 2, h - 74, 8);
      ctx.fillStyle = css(0xffe066);
      fillCircle(ctx, cx - 3, h - 74, 3);
      return;
    default:
      return;
  }
}

function paintOceanLip(ctx: CanvasRenderingContext2D): void {
  paintFringeBank(ctx, 0x07141c, 0x143848);
  ctx.fillStyle = css(0x1a4050, 0.7);
  ctx.beginPath();
  ctx.moveTo(0, LIP_H);
  for (let x = 0; x <= LIP_W; x += 6) {
    ctx.lineTo(x, LIP_H - 12 - 5 * Math.sin(x * 0.06));
  }
  ctx.lineTo(LIP_W, LIP_H);
  ctx.closePath();
  ctx.fill();
  for (const x of [24, 70, 118, 168, 220, 268, 318, 360]) {
    wrapDraw( x, LIP_W, 16, (ox) => {
      stampBlades(ctx, x + ox, LIP_H, 4, 26, 0x1e8a6a, 0x0a4a40);
    });
  }
  ctx.fillStyle = css(0xe07a6a);
  for (const nug of [50, 200, 340]) {
    wrapDraw( nug, LIP_W, 10, (ox) => {
      fillEllipse(ctx, nug + ox, LIP_H - 10, 8, 6);
    });
  }
}

function paintOceanProp(ctx: CanvasRenderingContext2D, id: string, w: number, h: number): void {
  const cx = w / 2;
  switch (id) {
    case 'grass':
      stampBlades(ctx, cx, h, 6, 44, 0x1e8a6a, 0x0c3a38);
      return;
    case 'shell':
      ctx.fillStyle = css(0xe8c8a0);
      ctx.beginPath();
      ctx.moveTo(cx + 16, h - 6);
      for (let i = 0; i <= 8; i += 1) {
        const a = Math.PI * 1.15 + i * 0.28;
        const r = 6 + i * 1.6;
        ctx.lineTo(cx + Math.cos(a) * r, h - 14 + Math.sin(a) * r * 0.7);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = css(0xc49868, 0.7);
      ctx.lineWidth = 1.4;
      ctx.stroke();
      return;
    case 'star':
      ctx.fillStyle = css(0xf0a04a);
      ctx.beginPath();
      for (let i = 0; i < 5; i += 1) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        const b = a + Math.PI / 5;
        ctx.lineTo(cx + Math.cos(a) * 18, h - 18 + Math.sin(a) * 16);
        ctx.lineTo(cx + Math.cos(b) * 8, h - 18 + Math.sin(b) * 7);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = css(0xffd08a);
      fillCircle(ctx, cx, h - 18, 4);
      return;
    case 'anemone':
      ctx.fillStyle = css(0xa03a58);
      fillEllipse(ctx, cx, h - 14, 16, 12);
      for (let i = 0; i < 9; i += 1) {
        const t = i / 8;
        const lean = (t - 0.5) * 36;
        ctx.strokeStyle = css(i % 2 ? 0xf090b0 : 0xd06088);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx + (t - 0.5) * 14, h - 18);
        ctx.quadraticCurveTo(cx + lean * 0.4, h - 44, cx + lean, h - 68);
        ctx.stroke();
        ctx.fillStyle = css(0xffe0f0);
        fillCircle(ctx, cx + lean, h - 68, 2.4);
      }
      return;
    case 'fan':
      ctx.fillStyle = css(0x8a3a88, 0.9);
      ctx.beginPath();
      ctx.moveTo(cx, h);
      ctx.quadraticCurveTo(cx - 50, h - 40, cx - 40, h - 108);
      ctx.quadraticCurveTo(cx, h - 88, cx + 42, h - 110);
      ctx.quadraticCurveTo(cx + 50, h - 40, cx, h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = css(0xe8a0e0, 0.55);
      ctx.lineWidth = 1.4;
      for (let i = -3; i <= 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(cx, h - 4);
        ctx.quadraticCurveTo(cx + i * 6, h - 50, cx + i * 12, h - 104);
        ctx.stroke();
      }
      return;
    case 'coral':
      ctx.fillStyle = css(0xc45a4a);
      fillEllipse(ctx, cx - 16, h - 28, 28, 22);
      fillEllipse(ctx, cx + 18, h - 36, 24, 20);
      fillEllipse(ctx, cx, h - 58, 22, 24);
      ctx.fillStyle = css(0xe87868, 0.5);
      fillEllipse(ctx, cx - 10, h - 64, 10, 8);
      ctx.strokeStyle = css(0xf0a898);
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + 8, h - 70);
      ctx.lineTo(cx + 6, h - 96);
      ctx.moveTo(cx + 6, h - 90);
      ctx.lineTo(cx - 10, h - 100);
      ctx.moveTo(cx + 8, h - 88);
      ctx.lineTo(cx + 22, h - 102);
      ctx.stroke();
      return;
    case 'kelp':
      const steps = 16;
      const left: [number, number][] = [];
      const right: [number, number][] = [];
      for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        const y = h - (h - 8) * t;
        const sway = Math.sin(t * Math.PI * 2.2) * (6 + t * 16);
        const half = Math.max(1.4, 7 - t * 5);
        left.push([cx + sway - half, y]);
        right.push([cx + sway + half, y]);
      }
      ctx.fillStyle = css(0x0a3a38);
      ctx.beginPath();
      ctx.moveTo(left[0][0], left[0][1]);
      for (const p of left) {
        ctx.lineTo(p[0], p[1]);
      }
      for (let i = right.length - 1; i >= 0; i -= 1) {
        ctx.lineTo(right[i][0], right[i][1]);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = css(0x1a7a58, 0.7);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      left.forEach((p, i) => {
        const mid = (p[0] + right[i][0]) * 0.5;
        if (i === 0) {
          ctx.moveTo(mid, p[1]);
        } else {
          ctx.lineTo(mid, p[1]);
        }
      });
      ctx.stroke();
      return;
    case 'reed':
      for (const reed of [
        { x: cx - 8, h: 92, lean: -10 },
        { x: cx + 4, h: 104, lean: 6 },
        { x: cx + 12, h: 78, lean: 14 },
      ]) {
        ctx.strokeStyle = css(0x1e8a6a);
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(reed.x, h);
        ctx.quadraticCurveTo(reed.x + reed.lean * 0.4, h - reed.h * 0.5, reed.x + reed.lean, h - reed.h);
        ctx.stroke();
        ctx.fillStyle = css(0x3ecf8e);
        fillEllipse(ctx, reed.x + reed.lean, h - reed.h, 5, 3);
      }
      return;
    case 'stone':
      ctx.fillStyle = css(0x2a5c68);
      fillEllipse(ctx, cx, h - 14, 32, 16);
      ctx.fillStyle = css(0x163b45);
      fillEllipse(ctx, cx + 12, h - 12, 16, 10);
      ctx.fillStyle = css(0x7bebf3, 0.35);
      fillEllipse(ctx, cx - 8, h - 20, 10, 5);
      return;
    default:
      return;
  }
}

function paintCastleLip(ctx: CanvasRenderingContext2D): void {
  paintFringeBank(ctx, 0x0a060c, 0x2a1a28);
  ctx.fillStyle = css(0x1a1018, 0.85);
  ctx.fillRect(0, LIP_H - 18, LIP_W, 18);
  ctx.strokeStyle = css(0x3a2438, 0.9);
  ctx.lineWidth = 2;
  for (let x = 0; x < LIP_W; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, LIP_H - 18);
    ctx.lineTo(x + 18, LIP_H);
    ctx.stroke();
  }
  ctx.fillStyle = css(0x2a1a28);
  for (const brick of [22, 70, 140, 200, 268, 330]) {
    wrapDraw( brick, LIP_W, 14, (ox) => {
      ctx.fillRect(brick + ox, LIP_H - 16 - (brick % 10), 16, 8);
    });
  }
  ctx.fillStyle = css(0x4a3048, 0.45);
  for (const moss of [48, 160, 250, 356]) {
    wrapDraw( moss, LIP_W, 12, (ox) => {
      fillEllipse(ctx, moss + ox, LIP_H - 8, 12, 4);
    });
  }
}

function paintHalloweenFringe(ctx: CanvasRenderingContext2D): void {
  if (!isHalloween()) {
    return;
  }
  for (const pumpkin of [36, 118, 210, 292]) {
    wrapDraw(pumpkin, LIP_W, 16, (ox) => {
      ctx.fillStyle = css(0xe06810);
      fillEllipse(ctx, pumpkin + ox, LIP_H - 18, 12, 10);
      ctx.fillStyle = css(0x2f8a32);
      ctx.fillRect(pumpkin + ox - 2, LIP_H - 30, 4, 8);
    });
  }
}

function paintChristmasFringe(ctx: CanvasRenderingContext2D): void {
  if (!isChristmas()) {
    return;
  }
  for (const spot of [40, 128, 214, 300]) {
    wrapDraw(spot, LIP_W, 18, (ox) => {
      paintCane(ctx, spot + ox, LIP_H + 8);
      paintHolly(ctx, spot + ox + 22, LIP_H - 22, 8);
    });
  }
}

function paintPresent(ctx: CanvasRenderingContext2D, cx: number, h: number, damp: boolean): void {
  const top = h - 46;
  ctx.fillStyle = css(damp ? 0x7a2830 : 0xc42832);
  ctx.fillRect(cx - 22, top + 12, 44, 32);
  ctx.fillStyle = css(0xf6f1e4);
  ctx.fillRect(cx - 4, top + 12, 8, 32);
  ctx.fillRect(cx - 22, top + 24, 44, 7);
  ctx.strokeStyle = css(0x1f8a3a);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 12, top + 8);
  ctx.quadraticCurveTo(cx - 2, top - 4, cx, top + 10);
  ctx.moveTo(cx + 12, top + 6);
  ctx.quadraticCurveTo(cx + 2, top - 6, cx, top + 10);
  ctx.stroke();
  ctx.fillStyle = css(0x1f8a3a);
  fillEllipse(ctx, cx, top + 8, 7, 5);
  if (damp) {
    ctx.fillStyle = css(0x9fd4ff, 0.4);
    fillEllipse(ctx, cx + 8, top + 30, 8, 4);
  }
}

function paintCane(ctx: CanvasRenderingContext2D, cx: number, h: number): void {
  ctx.strokeStyle = css(0xf7f4ee);
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + 2, h - 6);
  ctx.lineTo(cx + 2, 26);
  ctx.arc(cx - 8, 26, 10, 0, Math.PI, true);
  ctx.stroke();
  ctx.strokeStyle = css(0xd02028);
  ctx.lineWidth = 7;
  for (let y = 34; y < h - 10; y += 16) {
    ctx.beginPath();
    ctx.moveTo(cx + 2, y);
    ctx.lineTo(cx + 2, y + 7);
    ctx.stroke();
  }
}

function paintHolly(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number): void {
  ctx.fillStyle = css(0x1f8a3a);
  fillEllipse(ctx, x - scale, y, scale * 1.3, scale * 0.7);
  fillEllipse(ctx, x + scale, y, scale * 1.3, scale * 0.7);
  ctx.fillStyle = css(0xd02028);
  fillCircle(ctx, x, y + scale * 0.2, scale * 0.45);
}

function paintWreath(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.strokeStyle = css(0x1f8a3a);
  ctx.lineWidth = Math.max(4, r * 0.38);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = css(0xd02028);
  fillCircle(ctx, x, y + r * 0.72, r * 0.22);
  fillCircle(ctx, x - r * 0.28, y + r * 0.62, r * 0.16);
  ctx.fillStyle = css(0xc42832);
  ctx.beginPath();
  ctx.moveTo(x, y + r + 2);
  ctx.lineTo(x - r * 0.45, y + r + r * 0.7);
  ctx.lineTo(x - r * 0.08, y + r);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x, y + r + 2);
  ctx.lineTo(x + r * 0.45, y + r + r * 0.7);
  ctx.lineTo(x + r * 0.08, y + r);
  ctx.fill();
}

function paintLitFir(ctx: CanvasRenderingContext2D, cx: number, h: number): void {
  ctx.fillStyle = css(0x6a3a18);
  ctx.fillRect(cx - 5, h - 24, 10, 24);
  ctx.fillStyle = css(0x146b32);
  ctx.beginPath();
  ctx.moveTo(cx, 6);
  ctx.lineTo(cx + 26, h * 0.48);
  ctx.lineTo(cx - 26, h * 0.48);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = css(0x1f8a3a);
  ctx.beginPath();
  ctx.moveTo(cx, h * 0.28);
  ctx.lineTo(cx + 36, h - 22);
  ctx.lineTo(cx - 36, h - 22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = css(0xffe36a);
  fillCircle(ctx, cx, 8, 4);
  const lights: Array<[number, number, number]> = [
    [cx - 8, h * 0.32, 0xffd24a],
    [cx + 10, h * 0.46, 0xe03030],
    [cx - 14, h * 0.62, 0x4aa0ff],
    [cx + 12, h * 0.7, 0xffffff],
    [cx - 4, h * 0.78, 0xffd24a],
  ];
  for (const [x, y, color] of lights) {
    ctx.fillStyle = css(color);
    fillCircle(ctx, x, y, 3);
  }
}

function paintChristmasProp(
  ctx: CanvasRenderingContext2D,
  theme: Theme,
  id: string,
  w: number,
  h: number,
): boolean {
  const cx = w / 2;
  if (id === 'present' || id === 'drift-gift') {
    paintPresent(ctx, cx, h, false);
    return true;
  }
  if (id === 'cane') {
    paintCane(ctx, cx, h);
    return true;
  }
  if (id === 'wet-present') {
    paintPresent(ctx, cx, h, true);
    return true;
  }
  switch (theme) {
    case 'grass':
      return paintGrassChristmas(ctx, id, cx, h);
    case 'snow':
      return paintSnowChristmas(ctx, id, cx, h);
    case 'desert':
      return paintDesertChristmas(ctx, id, cx, h);
    case 'ocean':
      return paintOceanChristmas(ctx, id, cx, h);
    case 'castle':
      return paintCastleChristmas(ctx, id, cx, h);
    case 'rainforest':
      return paintRainforestChristmas(ctx, id, cx, h);
    case 'beach':
      return paintBeachChristmas(ctx, id, cx, w, h);
    case 'rainy-city':
      return paintCityChristmas(ctx, id, cx, h);
    case 'backrooms':
      return paintBackroomsChristmas(ctx, id, cx, w, h);
    default: {
      const neverTheme: never = theme;
      return neverTheme;
    }
  }
}

function paintGrassChristmas(ctx: CanvasRenderingContext2D, id: string, cx: number, h: number): boolean {
  switch (id) {
    case 'wreath-post':
      ctx.fillStyle = css(0x6a3a18);
      ctx.fillRect(cx - 4, 36, 8, h - 36);
      paintWreath(ctx, cx, 48, 22);
      return true;
    case 'yard-fir':
      paintLitFir(ctx, cx, h);
      return true;
    default:
      return false;
  }
}

function paintSnowChristmas(ctx: CanvasRenderingContext2D, id: string, cx: number, h: number): boolean {
  switch (id) {
    case 'lit-fir':
      paintLitFir(ctx, cx, h);
      ctx.fillStyle = css(0xf4fbff);
      fillEllipse(ctx, cx, h - 6, 34, 8);
      return true;
    case 'lamp-post':
      ctx.fillStyle = css(0x2a241c);
      ctx.fillRect(cx - 3, 28, 6, h - 28);
      ctx.fillRect(cx - 16, h - 8, 32, 8);
      ctx.fillStyle = css(0x1a1612);
      ctx.fillRect(cx - 3, 22, 28, 5);
      ctx.fillStyle = css(0xffe08a, 0.35);
      fillCircle(ctx, cx + 22, 36, 16);
      ctx.fillStyle = css(0xfff1b0);
      fillCircle(ctx, cx + 22, 34, 7);
      paintHolly(ctx, cx + 8, 48, 6);
      return true;
    case 'sleigh-prop':
      ctx.fillStyle = css(0x8b1e24);
      ctx.beginPath();
      ctx.moveTo(cx - 40, h - 28);
      ctx.lineTo(cx + 36, h - 28);
      ctx.quadraticCurveTo(cx + 48, h - 28, cx + 40, h - 14);
      ctx.lineTo(cx - 28, h - 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = css(0xf6f1e4);
      ctx.fillRect(cx - 8, h - 46, 22, 16);
      ctx.fillStyle = css(0x1f8a3a);
      ctx.fillRect(cx + 1, h - 46, 4, 16);
      ctx.strokeStyle = css(0xc8d0d8);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 36, h - 12);
      ctx.quadraticCurveTo(cx - 10, h - 4, cx + 8, h - 12);
      ctx.moveTo(cx - 4, h - 12);
      ctx.quadraticCurveTo(cx + 18, h - 4, cx + 40, h - 12);
      ctx.stroke();
      return true;
    case 'stocking-post':
      ctx.fillStyle = css(0x5a4632);
      ctx.fillRect(cx - 28, 18, 56, 8);
      ctx.fillStyle = css(0xc42832);
      ctx.fillRect(cx - 16, 26, 16, 36);
      ctx.fillRect(cx + 6, 26, 16, 36);
      ctx.fillStyle = css(0xf6f1e4);
      ctx.fillRect(cx - 16, 26, 16, 8);
      ctx.fillRect(cx + 6, 26, 16, 8);
      ctx.fillStyle = css(0x1f8a3a);
      fillEllipse(ctx, cx - 4, 62, 8, 6);
      fillEllipse(ctx, cx + 18, 62, 8, 6);
      return true;
    default:
      return false;
  }
}

function paintDesertChristmas(ctx: CanvasRenderingContext2D, id: string, cx: number, h: number): boolean {
  switch (id) {
    case 'cactus-lights':
      ctx.fillStyle = css(0x2f8a32);
      ctx.fillRect(cx - 8, 28, 16, h - 28);
      ctx.fillRect(cx - 28, 58, 22, 10);
      ctx.fillRect(cx + 8, 78, 22, 10);
      ctx.fillRect(cx - 28, 40, 10, 28);
      ctx.fillRect(cx + 18, 60, 10, 28);
      for (const [x, y, color] of [
        [cx, 40, 0xffd24a],
        [cx - 22, 56, 0xe03030],
        [cx + 22, 86, 0x4aa0ff],
        [cx, 90, 0xffffff],
      ] as Array<[number, number, number]>) {
        ctx.fillStyle = css(color);
        fillCircle(ctx, x, y, 3);
      }
      return true;
    case 'dune-star':
      ctx.fillStyle = css(0xc9953f);
      fillEllipse(ctx, cx, h - 16, 28, 10);
      ctx.fillStyle = css(0x6a3a18);
      ctx.fillRect(cx - 2, 36, 4, h - 52);
      ctx.fillStyle = css(0xffe36a);
      ctx.beginPath();
      ctx.moveTo(cx, 8);
      ctx.lineTo(cx + 8, 28);
      ctx.lineTo(cx + 28, 28);
      ctx.lineTo(cx + 12, 40);
      ctx.lineTo(cx + 18, 60);
      ctx.lineTo(cx, 48);
      ctx.lineTo(cx - 18, 60);
      ctx.lineTo(cx - 12, 40);
      ctx.lineTo(cx - 28, 28);
      ctx.lineTo(cx - 8, 28);
      ctx.closePath();
      ctx.fill();
      return true;
    default:
      return false;
  }
}

function paintOceanChristmas(ctx: CanvasRenderingContext2D, id: string, cx: number, h: number): boolean {
  switch (id) {
    case 'wreath-buoy':
      ctx.fillStyle = css(0xc42832);
      fillEllipse(ctx, cx, h - 70, 16, 22);
      ctx.fillStyle = css(0xf6f1e4);
      ctx.fillRect(cx - 16, h - 72, 32, 6);
      ctx.strokeStyle = css(0x8a5a22);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, h - 48);
      ctx.lineTo(cx, h - 8);
      ctx.stroke();
      paintWreath(ctx, cx, h - 96, 18);
      return true;
    default:
      return false;
  }
}

function paintCastleChristmas(ctx: CanvasRenderingContext2D, id: string, cx: number, h: number): boolean {
  switch (id) {
    case 'gate-wreath':
      ctx.fillStyle = css(0x2a1c32);
      ctx.fillRect(cx - 6, 20, 12, h - 20);
      ctx.fillRect(cx - 22, h - 10, 44, 10);
      paintWreath(ctx, cx, 58, 24);
      return true;
    case 'garland':
      ctx.strokeStyle = css(0x1f8a3a);
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(8, 18);
      ctx.quadraticCurveTo(cx, 48, ctx.canvas.width - 8, 16);
      ctx.stroke();
      for (const x of [24, cx, ctx.canvas.width - 24]) {
        ctx.fillStyle = css(0xffe36a);
        fillCircle(ctx, x, 30, 4);
        paintHolly(ctx, x, 40, 6);
      }
      return true;
    case 'yule-lantern':
      ctx.fillStyle = css(0x2a241c);
      ctx.fillRect(cx - 3, 24, 6, h - 24);
      ctx.fillStyle = css(0x1a1612);
      ctx.fillRect(cx - 12, 16, 24, 8);
      ctx.fillStyle = css(0xc42832, 0.85);
      ctx.fillRect(cx - 8, 28, 7, 12);
      ctx.fillStyle = css(0x1f8a3a, 0.85);
      ctx.fillRect(cx + 1, 28, 7, 12);
      ctx.fillStyle = css(0xffe08a, 0.9);
      fillCircle(ctx, cx, 48, 5);
      paintHolly(ctx, cx + 10, 36, 5);
      return true;
    default:
      return false;
  }
}

function paintRainforestChristmas(ctx: CanvasRenderingContext2D, id: string, cx: number, h: number): boolean {
  switch (id) {
    case 'trunk-bow':
      ctx.fillStyle = css(0x5a3a22);
      ctx.fillRect(cx - 10, 10, 20, h - 10);
      ctx.fillStyle = css(0xc42832);
      ctx.beginPath();
      ctx.moveTo(cx, 48);
      ctx.lineTo(cx - 22, 70);
      ctx.lineTo(cx - 4, 52);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx, 48);
      ctx.lineTo(cx + 22, 70);
      ctx.lineTo(cx + 4, 52);
      ctx.fill();
      ctx.fillStyle = css(0xffe36a);
      fillCircle(ctx, cx, 50, 5);
      paintHolly(ctx, cx, 34, 7);
      return true;
    case 'vine-lights':
      ctx.strokeStyle = css(0x2f6a28);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - 20, 8);
      ctx.quadraticCurveTo(cx + 10, h * 0.45, cx - 8, h - 8);
      ctx.stroke();
      for (const [x, y, color] of [
        [cx - 12, 28, 0xffd24a],
        [cx + 4, 62, 0xe03030],
        [cx - 2, 100, 0x4aa0ff],
        [cx + 2, 136, 0xffffff],
      ] as Array<[number, number, number]>) {
        ctx.fillStyle = css(color);
        fillCircle(ctx, x, y, 3.5);
      }
      return true;
    default:
      return false;
  }
}

function paintBeachChristmas(
  ctx: CanvasRenderingContext2D,
  id: string,
  cx: number,
  w: number,
  h: number,
): boolean {
  switch (id) {
    case 'palm-lights':
      ctx.strokeStyle = css(0x8a5a22);
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx, h - 8);
      ctx.quadraticCurveTo(cx + 8, h * 0.4, cx - 6, 28);
      ctx.stroke();
      ctx.fillStyle = css(0x2f8a32);
      for (const rot of [-0.8, -0.2, 0.4, 1]) {
        ctx.save();
        ctx.translate(cx - 6, 28);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.ellipse(18, 0, 22, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      for (const [x, y, color] of [
        [cx, 48, 0xffd24a],
        [cx + 6, 80, 0xe03030],
        [cx - 2, 112, 0xffffff],
      ] as Array<[number, number, number]>) {
        ctx.fillStyle = css(color);
        fillCircle(ctx, x, y, 3);
      }
      return true;
    case 'sand-gift':
      ctx.fillStyle = css(0xf4d890);
      fillEllipse(ctx, cx, h - 10, w * 0.4, 10);
      paintPresent(ctx, cx, h - 6, false);
      return true;
    default:
      return false;
  }
}

function paintCityChristmas(ctx: CanvasRenderingContext2D, id: string, cx: number, h: number): boolean {
  switch (id) {
    case 'shop-wreath':
      ctx.fillStyle = css(0x29344b);
      ctx.fillRect(cx - 16, 8, 32, h - 8);
      ctx.fillStyle = css(0x63e8ff, 0.35);
      ctx.fillRect(cx - 10, 18, 20, 28);
      paintWreath(ctx, cx, 78, 20);
      return true;
    case 'neon-tree':
      ctx.strokeStyle = css(0x39f0a0);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, 10);
      ctx.lineTo(cx + 28, h - 24);
      ctx.lineTo(cx - 28, h - 24);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, 48);
      ctx.lineTo(cx + 36, h - 16);
      ctx.lineTo(cx - 36, h - 16);
      ctx.closePath();
      ctx.stroke();
      ctx.strokeStyle = css(0xff5ad5);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = css(0xff5ad5);
      fillCircle(ctx, cx, 12, 4);
      return true;
    default:
      return false;
  }
}

function paintBackroomsChristmas(
  ctx: CanvasRenderingContext2D,
  id: string,
  cx: number,
  w: number,
  h: number,
): boolean {
  switch (id) {
    case 'damp-garland':
      ctx.strokeStyle = css(0x6a8a48, 0.8);
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(6, 16);
      ctx.quadraticCurveTo(cx, h - 8, w - 6, 14);
      ctx.stroke();
      ctx.fillStyle = css(0xc8b060, 0.7);
      for (const x of [20, cx, w - 20]) {
        fillCircle(ctx, x, 22, 3);
      }
      return true;
    default:
      return false;
  }
}

function paintSeasonalProp(
  ctx: CanvasRenderingContext2D,
  theme: Theme,
  id: string,
  w: number,
  h: number,
): boolean {
  const cx = w / 2;
  if (id === 'pumpkin') {
    paintPumpkinProp(ctx, cx, h, false);
    return true;
  }
  if (id === 'jack') {
    paintPumpkinProp(ctx, cx, h, true);
    return true;
  }
  if (paintChristmasProp(ctx, theme, id, w, h)) {
    return true;
  }
  switch (theme) {
    case 'grass':
      return paintGrassHalloween(ctx, id, cx, h);
    case 'snow':
      return paintSnowHalloween(ctx, id, cx, h);
    case 'desert':
      return paintDesertHalloween(ctx, id, cx, h);
    case 'ocean':
      return paintOceanHalloween(ctx, id, cx, h);
    case 'castle':
      return false;
    case 'rainforest':
      return paintRainforestHalloween(ctx, id, cx, h);
    case 'beach':
      return paintBeachHalloween(ctx, id, cx, h);
    case 'rainy-city':
      return paintCityHalloween(ctx, id, cx, h);
    case 'backrooms':
      return paintBackroomsHalloween(ctx, id, cx, h);
    default: {
      const neverTheme: never = theme;
      return neverTheme;
    }
  }
}

function paintGrassHalloween(ctx: CanvasRenderingContext2D, id: string, cx: number, h: number): boolean {
  switch (id) {
    case 'scarecrow':
      ctx.fillStyle = css(0x6a4a28);
      ctx.fillRect(cx - 3, 40, 6, h - 40);
      ctx.strokeStyle = css(0xc4a05a);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - 42, 86);
      ctx.lineTo(cx + 42, 70);
      ctx.stroke();
      ctx.fillStyle = css(0x3d9e2f);
      ctx.fillRect(cx - 16, 58, 32, 28);
      ctx.fillStyle = css(0xe06810);
      fillCircle(ctx, cx, 34, 16);
      ctx.fillStyle = css(0x1a0808);
      fillCircle(ctx, cx - 6, 32, 2.4);
      fillCircle(ctx, cx + 6, 32, 2.4);
      ctx.fillStyle = css(0xc4a05a);
      ctx.fillRect(cx - 20, 12, 40, 8);
      ctx.fillRect(cx - 10, 4, 20, 10);
      return true;
    case 'corn':
      ctx.strokeStyle = css(0x2d7a22);
      ctx.lineWidth = 4;
      for (const lean of [-16, 0, 14]) {
        ctx.beginPath();
        ctx.moveTo(cx + lean * 0.2, h);
        ctx.quadraticCurveTo(cx + lean, h - 70, cx + lean * 1.4, h - 130);
        ctx.stroke();
      }
      ctx.fillStyle = css(0xf0d24a);
      fillEllipse(ctx, cx - 10, h - 78, 10, 18);
      fillEllipse(ctx, cx + 12, h - 96, 9, 16);
      ctx.fillStyle = css(0x3d9e2f);
      fillEllipse(ctx, cx - 10, h - 78, 6, 16);
      return true;
    default:
      return false;
  }
}

function paintSnowHalloween(ctx: CanvasRenderingContext2D, id: string, cx: number, h: number): boolean {
  switch (id) {
    case 'ice-jack':
      ctx.fillStyle = css(0x9ec8e0);
      fillEllipse(ctx, cx, h - 24, 30, 24);
      ctx.fillStyle = css(0xd8f4ff);
      fillEllipse(ctx, cx - 8, h - 26, 10, 18);
      fillEllipse(ctx, cx + 8, h - 26, 10, 18);
      ctx.fillStyle = css(0xffffff);
      ctx.fillRect(cx - 8, h - 50, 16, 8);
      ctx.fillStyle = css(0x1a3040);
      ctx.beginPath();
      ctx.moveTo(cx - 12, h - 30);
      ctx.lineTo(cx - 4, h - 30);
      ctx.lineTo(cx - 8, h - 20);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + 4, h - 30);
      ctx.lineTo(cx + 12, h - 30);
      ctx.lineTo(cx + 8, h - 20);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = css(0x7ad0ff, 0.7);
      fillCircle(ctx, cx, h - 14, 3);
      return true;
    case 'snow-ghost':
      ctx.fillStyle = css(0xf4fbff);
      ctx.beginPath();
      ctx.moveTo(cx, h - 8);
      ctx.quadraticCurveTo(cx - 28, h - 40, cx - 18, h - 78);
      ctx.quadraticCurveTo(cx, h - 108, cx + 18, h - 78);
      ctx.quadraticCurveTo(cx + 28, h - 40, cx, h - 8);
      ctx.fill();
      ctx.fillStyle = css(0xffffff);
      fillEllipse(ctx, cx, h - 96, 22, 10);
      ctx.fillStyle = css(0x243040);
      fillCircle(ctx, cx - 6, h - 72, 3);
      fillCircle(ctx, cx + 7, h - 70, 3);
      return true;
    default:
      return false;
  }
}

function paintDesertHalloween(ctx: CanvasRenderingContext2D, id: string, cx: number, h: number): boolean {
  switch (id) {
    case 'cactus-jack':
      ctx.fillStyle = css(0x2a7028);
      ctx.fillRect(cx - 10, h - 120, 20, 112);
      ctx.fillRect(cx - 28, h - 88, 18, 10);
      ctx.fillRect(cx - 28, h - 110, 10, 24);
      ctx.fillRect(cx + 10, h - 78, 18, 10);
      ctx.fillRect(cx + 18, h - 98, 10, 22);
      ctx.fillStyle = css(0xff8a1a);
      ctx.beginPath();
      ctx.moveTo(cx - 6, h - 78);
      ctx.lineTo(cx - 1, h - 78);
      ctx.lineTo(cx - 3.5, h - 70);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + 1, h - 78);
      ctx.lineTo(cx + 6, h - 78);
      ctx.lineTo(cx + 3.5, h - 70);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - 4, h - 62);
      ctx.lineTo(cx + 4, h - 62);
      ctx.lineTo(cx, h - 54);
      ctx.fill();
      return true;
    case 'cairn':
      ctx.fillStyle = css(0xc9953f);
      fillEllipse(ctx, cx, h - 14, 34, 12);
      ctx.fillStyle = css(0xe0b05a);
      fillEllipse(ctx, cx - 6, h - 28, 22, 12);
      ctx.fillStyle = css(0xa06e24);
      fillEllipse(ctx, cx + 4, h - 42, 14, 10);
      ctx.fillStyle = css(0xf4efe4);
      fillEllipse(ctx, cx + 2, h - 56, 12, 10);
      ctx.fillStyle = css(0x2a1c10);
      fillCircle(ctx, cx - 1, h - 58, 1.6);
      fillCircle(ctx, cx + 5, h - 58, 1.6);
      return true;
    default:
      return false;
  }
}

function paintOceanHalloween(ctx: CanvasRenderingContext2D, id: string, cx: number, h: number): boolean {
  switch (id) {
    case 'ghost-jelly':
      ctx.fillStyle = css(0xd8fbff, 0.85);
      ctx.beginPath();
      ctx.ellipse(cx, h - 70, 28, 22, 0, Math.PI, 0);
      ctx.quadraticCurveTo(cx + 22, h - 48, cx, h - 40);
      ctx.quadraticCurveTo(cx - 22, h - 48, cx - 28, h - 70);
      ctx.fill();
      ctx.strokeStyle = css(0x9af0ff, 0.8);
      ctx.lineWidth = 2;
      for (const lean of [-16, -6, 6, 16]) {
        ctx.beginPath();
        ctx.moveTo(cx + lean * 0.4, h - 42);
        ctx.quadraticCurveTo(cx + lean, h - 24, cx + lean * 0.6, h - 8);
        ctx.stroke();
      }
      ctx.fillStyle = css(0x1a3048);
      fillCircle(ctx, cx - 8, h - 64, 2.6);
      fillCircle(ctx, cx + 8, h - 64, 2.6);
      return true;
    case 'buoy':
      ctx.fillStyle = css(0x163b45);
      ctx.fillRect(cx - 3, h - 70, 6, 62);
      ctx.fillStyle = css(0xe06810);
      fillCircle(ctx, cx, h - 78, 16);
      ctx.fillStyle = css(0x1a100c);
      ctx.fillRect(cx - 16, h - 80, 32, 5);
      ctx.fillStyle = css(0xffe08a);
      fillCircle(ctx, cx, h - 98, 6);
      ctx.fillStyle = css(0xff8a1a, 0.45);
      fillCircle(ctx, cx, h - 98, 12);
      return true;
    default:
      return false;
  }
}

function paintRainforestHalloween(ctx: CanvasRenderingContext2D, id: string, cx: number, h: number): boolean {
  switch (id) {
    case 'mask':
      ctx.strokeStyle = css(0x2a7028);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, 8);
      ctx.quadraticCurveTo(cx + 8, 36, cx, 70);
      ctx.stroke();
      ctx.fillStyle = css(0x6a4420);
      fillEllipse(ctx, cx, h - 48, 26, 34);
      ctx.fillStyle = css(0xe8d8b0);
      fillEllipse(ctx, cx, h - 46, 18, 24);
      ctx.fillStyle = css(0x1a1008);
      fillEllipse(ctx, cx - 7, h - 52, 5, 7);
      fillEllipse(ctx, cx + 7, h - 52, 5, 7);
      ctx.fillStyle = css(0xc43a3a);
      fillEllipse(ctx, cx, h - 36, 6, 4);
      return true;
    case 'spore':
      ctx.fillStyle = css(0xe8d8b8);
      fillEllipse(ctx, cx, h - 16, 8, 20);
      ctx.fillStyle = css(0xff8a1a);
      fillEllipse(ctx, cx, h - 40, 28, 18);
      ctx.fillStyle = css(0xffe08a);
      fillCircle(ctx, cx - 8, h - 44, 3);
      fillCircle(ctx, cx + 8, h - 38, 2.4);
      fillCircle(ctx, cx, h - 48, 2);
      ctx.fillStyle = css(0xfff4c4, 0.45);
      fillCircle(ctx, cx, h - 40, 16);
      return true;
    default:
      return false;
  }
}

function paintBeachHalloween(ctx: CanvasRenderingContext2D, id: string, cx: number, h: number): boolean {
  switch (id) {
    case 'coconut':
      ctx.fillStyle = css(0x2f8a32);
      ctx.fillRect(cx - 3, h - 62, 6, 14);
      ctx.fillStyle = css(0x6a3a18);
      fillEllipse(ctx, cx, h - 28, 26, 22);
      ctx.fillStyle = css(0x8a5428);
      fillEllipse(ctx, cx - 6, h - 30, 10, 16);
      ctx.fillStyle = css(0xffe08a);
      ctx.beginPath();
      ctx.moveTo(cx - 10, h - 32);
      ctx.lineTo(cx - 2, h - 32);
      ctx.lineTo(cx - 6, h - 22);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + 2, h - 32);
      ctx.lineTo(cx + 10, h - 32);
      ctx.lineTo(cx + 6, h - 22);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - 6, h - 16);
      ctx.lineTo(cx + 6, h - 16);
      ctx.lineTo(cx, h - 8);
      ctx.fill();
      return true;
    case 'sand-tomb':
      ctx.fillStyle = css(0xe0b05a);
      fillEllipse(ctx, cx, h - 16, 42, 16);
      ctx.fillStyle = css(0xf4d890);
      fillEllipse(ctx, cx - 4, h - 28, 28, 14);
      ctx.fillStyle = css(0x8a5a22);
      ctx.fillRect(cx - 2, h - 58, 4, 28);
      ctx.fillRect(cx - 10, h - 50, 20, 4);
      ctx.fillStyle = css(0xfff4c4);
      fillEllipse(ctx, cx + 22, h - 14, 8, 5);
      return true;
    default:
      return false;
  }
}

function paintCityHalloween(ctx: CanvasRenderingContext2D, id: string, cx: number, h: number): boolean {
  switch (id) {
    case 'neon-jack':
      ctx.fillStyle = css(0x101522);
      ctx.fillRect(cx - 3, 36, 6, h - 36);
      ctx.fillStyle = css(0x1a2438);
      ctx.fillRect(cx - 28, 8, 56, 64);
      ctx.strokeStyle = css(0xff8a1a);
      ctx.lineWidth = 3;
      ctx.strokeRect(cx - 24, 12, 48, 56);
      ctx.fillStyle = css(0xff8a1a);
      ctx.beginPath();
      ctx.moveTo(cx - 12, 28);
      ctx.lineTo(cx - 4, 28);
      ctx.lineTo(cx - 8, 40);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + 4, 28);
      ctx.lineTo(cx + 12, 28);
      ctx.lineTo(cx + 8, 40);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - 8, 48);
      ctx.lineTo(cx + 8, 48);
      ctx.lineTo(cx, 58);
      ctx.fill();
      return true;
    case 'alley-ghost':
      ctx.fillStyle = css(0xf4f7ff, 0.92);
      ctx.beginPath();
      ctx.moveTo(cx - 22, h - 8);
      ctx.lineTo(cx - 18, h - 78);
      ctx.quadraticCurveTo(cx, h - 108, cx + 18, h - 78);
      ctx.lineTo(cx + 22, h - 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = css(0xd84cff);
      fillCircle(ctx, cx - 6, h - 70, 3);
      fillCircle(ctx, cx + 7, h - 68, 3);
      ctx.fillStyle = css(0x63e8ff, 0.35);
      fillEllipse(ctx, cx, h - 6, 24, 5);
      return true;
    default:
      return false;
  }
}

function paintBackroomsHalloween(ctx: CanvasRenderingContext2D, id: string, cx: number, h: number): boolean {
  switch (id) {
    case 'yellow-jack':
      ctx.fillStyle = css(0x8a7434);
      fillEllipse(ctx, cx, h - 24, 28, 22);
      ctx.fillStyle = css(0xc8b060);
      fillEllipse(ctx, cx - 8, h - 26, 10, 16);
      fillEllipse(ctx, cx + 8, h - 26, 10, 16);
      ctx.fillStyle = css(0x3a3014);
      ctx.beginPath();
      ctx.moveTo(cx - 10, h - 28);
      ctx.lineTo(cx - 2, h - 28);
      ctx.lineTo(cx - 6, h - 18);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + 2, h - 28);
      ctx.lineTo(cx + 10, h - 28);
      ctx.lineTo(cx + 6, h - 18);
      ctx.fill();
      ctx.fillStyle = css(0xe8d88a, 0.5);
      ctx.fillRect(cx - 16, h - 8, 32, 4);
      return true;
    case 'drip-ghost':
      ctx.fillStyle = css(0xe8dcc0, 0.9);
      ctx.beginPath();
      ctx.moveTo(cx - 20, h - 6);
      ctx.lineTo(cx - 16, h - 80);
      ctx.quadraticCurveTo(cx, h - 112, cx + 16, h - 80);
      ctx.lineTo(cx + 20, h - 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = css(0xc9b458);
      fillEllipse(ctx, cx - 8, h - 10, 4, 10);
      fillEllipse(ctx, cx + 6, h - 8, 3, 12);
      ctx.fillStyle = css(0x3a3014);
      fillCircle(ctx, cx - 6, h - 74, 2.6);
      fillCircle(ctx, cx + 6, h - 72, 2.6);
      return true;
    default:
      return false;
  }
}

function paintPumpkinProp(ctx: CanvasRenderingContext2D, cx: number, h: number, face: boolean): void {
  ctx.fillStyle = css(0xc44808);
  fillEllipse(ctx, cx, h - 22, 28, 22);
  ctx.fillStyle = css(face ? 0xff8a1a : 0xe06810);
  fillEllipse(ctx, cx - 10, h - 22, 10, 20);
  fillEllipse(ctx, cx, h - 22, 12, 22);
  fillEllipse(ctx, cx + 10, h - 22, 10, 20);
  ctx.fillStyle = css(0x2f8a32);
  ctx.fillRect(cx - 3, h - 48, 6, 12);
  if (!face) {
    return;
  }
  ctx.fillStyle = css(0x1a0808);
  ctx.beginPath();
  ctx.moveTo(cx - 12, h - 28);
  ctx.lineTo(cx - 4, h - 28);
  ctx.lineTo(cx - 8, h - 18);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 4, h - 28);
  ctx.lineTo(cx + 12, h - 28);
  ctx.lineTo(cx + 8, h - 18);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - 8, h - 12);
  ctx.lineTo(cx + 8, h - 12);
  ctx.lineTo(cx, h - 4);
  ctx.closePath();
  ctx.fill();
}

function paintCastleProp(ctx: CanvasRenderingContext2D, id: string, w: number, h: number): void {
  const cx = w / 2;
  switch (id) {
    case 'rubble':
      ctx.fillStyle = css(0x4e3e5c);
      ctx.fillRect(cx - 28, h - 16, 22, 12);
      ctx.fillStyle = css(0x6a5a78);
      ctx.fillRect(cx - 8, h - 22, 26, 16);
      ctx.fillStyle = css(0x3a2a44);
      ctx.fillRect(cx + 10, h - 12, 18, 10);
      ctx.fillStyle = css(0x9a88a8, 0.4);
      ctx.fillRect(cx - 6, h - 20, 10, 3);
      return;
    case 'bones':
      ctx.fillStyle = css(0xd8c8b0);
      ctx.fillRect(cx - 22, h - 10, 36, 5);
      fillCircle(ctx, cx - 24, h - 8, 5);
      fillCircle(ctx, cx + 16, h - 8, 5);
      ctx.fillRect(cx + 4, h - 22, 4, 18);
      fillCircle(ctx, cx + 6, h - 24, 4);
      return;
    case 'bramble':
      stampBush(ctx, cx, h, 0.78, 0x1a0810, 0x3a1830, 0x6a3048);
      ctx.strokeStyle = css(0x2a1018);
      ctx.lineWidth = 2;
      for (const thorn of [
        { x: cx - 28, y: h - 50 },
        { x: cx + 22, y: h - 62 },
        { x: cx - 6, y: h - 74 },
      ]) {
        ctx.beginPath();
        ctx.moveTo(thorn.x, thorn.y);
        ctx.lineTo(thorn.x + 8, thorn.y - 10);
        ctx.stroke();
      }
      ctx.fillStyle = css(0x8a2030);
      fillCircle(ctx, cx + 10, h - 48, 3);
      return;
    case 'fence':
      ctx.fillStyle = css(0x1a1218);
      ctx.fillRect(8, h - 14, w - 16, 10);
      ctx.strokeStyle = css(0x3a3038);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(12, h - 18);
      ctx.lineTo(w - 12, h - 18);
      ctx.moveTo(12, h - 48);
      ctx.lineTo(w - 12, h - 48);
      ctx.stroke();
      for (let i = 0; i < 6; i += 1) {
        const x = 16 + i * 20;
        ctx.fillStyle = css(0x2a2228);
        ctx.fillRect(x, h - 96, 6, 86);
        ctx.beginPath();
        ctx.moveTo(x - 2, h - 96);
        ctx.lineTo(x + 3, h - 110);
        ctx.lineTo(x + 8, h - 96);
        ctx.closePath();
        ctx.fill();
      }
      return;
    case 'column':
      ctx.fillStyle = css(0x3a2a44);
      ctx.fillRect(cx - 16, h - 18, 32, 18);
      ctx.fillStyle = css(0x5a4a68);
      ctx.fillRect(cx - 11, h - 100, 22, 84);
      ctx.fillStyle = css(0x2a1a32);
      ctx.fillRect(cx - 14, h - 108, 28, 12);
      ctx.fillStyle = css(0x9a88a8, 0.35);
      ctx.fillRect(cx - 8, h - 96, 4, 70);
      ctx.fillStyle = css(0x4e3e5c);
      ctx.beginPath();
      ctx.moveTo(cx + 12, h - 70);
      ctx.lineTo(cx + 22, h - 40);
      ctx.lineTo(cx + 10, h - 40);
      ctx.closePath();
      ctx.fill();
      return;
    case 'candelabra':
      ctx.fillStyle = css(0x2a2228);
      ctx.fillRect(cx - 14, h - 10, 28, 10);
      ctx.fillRect(cx - 3, h - 88, 6, 80);
      ctx.fillRect(cx - 22, h - 92, 44, 5);
      ctx.fillRect(cx - 20, h - 108, 4, 16);
      ctx.fillRect(cx - 2, h - 118, 4, 26);
      ctx.fillRect(cx + 16, h - 108, 4, 16);
      for (const flame of [
        { x: cx - 18, y: h - 118 },
        { x: cx, y: h - 128 },
        { x: cx + 18, y: h - 118 },
      ]) {
        ctx.fillStyle = css(0xff6622);
        fillEllipse(ctx, flame.x, flame.y, 5, 10);
        ctx.fillStyle = css(0xffe08a);
        fillEllipse(ctx, flame.x, flame.y - 3, 2.4, 5);
      }
      return;
    case 'gargoyle':
      ctx.fillStyle = css(0x3a2a40);
      ctx.fillRect(cx - 22, h - 16, 44, 16);
      fillEllipse(ctx, cx, h - 40, 22, 18);
      ctx.fillStyle = css(0x2a1a30);
      fillEllipse(ctx, cx + 4, h - 58, 14, 16);
      ctx.beginPath();
      ctx.moveTo(cx - 8, h - 68);
      ctx.lineTo(cx - 22, h - 86);
      ctx.lineTo(cx - 4, h - 70);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = css(0x1a0810);
      fillCircle(ctx, cx + 8, h - 60, 2.4);
      ctx.fillStyle = css(0x5a4a68, 0.5);
      fillEllipse(ctx, cx - 6, h - 46, 8, 4);
      return;
    case 'cobble':
      ctx.fillStyle = css(0x3e2e4c);
      fillEllipse(ctx, cx - 18, h - 12, 28, 14);
      ctx.fillStyle = css(0x6a5a78);
      fillEllipse(ctx, cx + 16, h - 16, 24, 16);
      ctx.fillStyle = css(0x4e3e5c);
      fillEllipse(ctx, cx, h - 22, 18, 12);
      ctx.fillStyle = css(0x9a88a8, 0.4);
      fillEllipse(ctx, cx - 10, h - 18, 8, 4);
      return;
    case 'spike':
      ctx.fillStyle = css(0x1a1218);
      ctx.fillRect(cx - 18, h - 10, 36, 10);
      for (const x of [cx - 14, cx - 2, cx + 12]) {
        ctx.fillStyle = css(0x2a2228);
        ctx.fillRect(x, h - 72, 5, 64);
        ctx.beginPath();
        ctx.moveTo(x - 2, h - 72);
        ctx.lineTo(x + 2.5, h - 86);
        ctx.lineTo(x + 7, h - 72);
        ctx.closePath();
        ctx.fill();
      }
      return;
    case 'pumpkin':
      paintPumpkinProp(ctx, cx, h, false);
      return;
    case 'jack':
      paintPumpkinProp(ctx, cx, h, true);
      return;
    case 'grave':
      ctx.fillStyle = css(0x6a6470);
      ctx.fillRect(cx - 16, h - 58, 32, 50);
      ctx.beginPath();
      ctx.arc(cx, h - 58, 16, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = css(0x8a8490);
      ctx.fillRect(cx - 12, h - 48, 24, 6);
      ctx.fillStyle = css(0x2a2428);
      ctx.fillRect(cx - 2, h - 40, 4, 16);
      return;
    case 'candy':
      for (const [ox, color] of [
        [-22, 0xff8a1a],
        [0, 0xfff4c4],
        [22, 0xe04020],
      ] as const) {
        ctx.fillStyle = css(color);
        ctx.beginPath();
        ctx.moveTo(cx + ox, h - 8);
        ctx.lineTo(cx + ox - 12, h - 28);
        ctx.lineTo(cx + ox + 12, h - 28);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = css(0xfff6ea);
        ctx.fillRect(cx + ox - 8, h - 22, 16, 4);
      }
      return;
    case 'web':
      ctx.strokeStyle = css(0xe8e0d8, 0.85);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(8, 8);
      ctx.lineTo(w - 6, h - 8);
      ctx.moveTo(w - 8, 10);
      ctx.lineTo(10, h - 6);
      ctx.moveTo(w / 2, 6);
      ctx.lineTo(w / 2, h - 4);
      ctx.moveTo(6, h / 2);
      ctx.lineTo(w - 6, h / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 16, 0, Math.PI * 2);
      ctx.arc(w / 2, h / 2, 32, 0, Math.PI * 2);
      ctx.stroke();
      return;
    case 'lantern':
      ctx.fillStyle = css(0x2a1c18);
      ctx.fillRect(cx - 3, 28, 6, h - 28);
      ctx.fillStyle = css(0x1a100c);
      ctx.fillRect(cx - 16, h - 10, 32, 10);
      ctx.fillStyle = css(0xff8a1a);
      ctx.fillRect(cx - 12, 8, 24, 28);
      ctx.fillStyle = css(0xffe08a, 0.8);
      ctx.fillRect(cx - 6, 14, 12, 16);
      ctx.fillStyle = css(0x2a1408);
      ctx.fillRect(cx - 14, 6, 28, 4);
      ctx.fillRect(cx - 14, 34, 28, 4);
      return;
    case 'scarecrow':
      ctx.fillStyle = css(0x6a4a28);
      ctx.fillRect(cx - 3, 36, 6, h - 36);
      ctx.strokeStyle = css(0xc4a05a);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - 40, 78);
      ctx.lineTo(cx + 40, 62);
      ctx.stroke();
      ctx.fillStyle = css(0xe06810);
      fillCircle(ctx, cx, 28, 16);
      ctx.fillStyle = css(0x1a0808);
      fillCircle(ctx, cx - 6, 26, 2.4);
      fillCircle(ctx, cx + 6, 26, 2.4);
      ctx.fillStyle = css(0x3a2414);
      ctx.fillRect(cx - 18, 8, 36, 8);
      ctx.fillRect(cx - 10, 2, 20, 8);
      return;
    default:
      return;
  }
}

function stampElephantEar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rot: number,
  body: number,
  vein: number,
  gloss: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = css(body);
  ctx.beginPath();
  ctx.moveTo(0, ry);
  ctx.quadraticCurveTo(rx * 1.05, ry * 0.42, rx * 0.88, -ry * 0.12);
  ctx.quadraticCurveTo(rx * 0.42, -ry * 1.02, 0, -ry * 0.32);
  ctx.quadraticCurveTo(-rx * 0.42, -ry * 1.02, -rx * 0.88, -ry * 0.12);
  ctx.quadraticCurveTo(-rx * 1.05, ry * 0.42, 0, ry);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = css(gloss, 0.38);
  ctx.beginPath();
  ctx.ellipse(-rx * 0.22, -ry * 0.04, rx * 0.3, ry * 0.34, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = css(vein, 0.82);
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, ry * 0.82);
  ctx.quadraticCurveTo(3, ry * 0.1, 0, -ry * 0.22);
  ctx.stroke();
  ctx.lineWidth = 1.15;
  for (const side of [-1, 1]) {
    for (const t of [0.28, 0.5, 0.7]) {
      const py = ry * (0.7 - t * 1.05);
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.quadraticCurveTo(side * rx * 0.35, py - 4, side * rx * 0.72, py - ry * 0.08);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function stampMistOrchid(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  petal: number,
  inner: number,
  scale: number,
): void {
  ctx.fillStyle = css(petal);
  for (const a of [-1.15, -0.55, 0, 0.55, 1.15]) {
    fillEllipse(ctx, x + Math.sin(a) * 7.2 * scale, y + Math.cos(a) * 3.4 * scale, 5.6 * scale, 3.6 * scale);
  }
  ctx.fillStyle = css(0x2a6b28, 0.9);
  fillEllipse(ctx, x, y + 5.2 * scale, 3.1 * scale, 4.8 * scale);
  ctx.fillStyle = css(inner);
  fillCircle(ctx, x, y, 2.5 * scale);
}

function paintRainforestLip(ctx: CanvasRenderingContext2D): void {
  paintFringeBank(ctx, 0x0a2818, 0x1a4a18);
  ctx.fillStyle = css(0x0a2818, 0.84);
  ctx.beginPath();
  ctx.moveTo(0, LIP_H);
  for (let x = 0; x <= LIP_W; x += 6) {
    ctx.lineTo(x, LIP_H - 16 - 6 * Math.sin(x * 0.065) - 3 * Math.sin(x * 0.17));
  }
  ctx.lineTo(LIP_W, LIP_H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = css(0x1a4a18, 0.72);
  ctx.beginPath();
  ctx.moveTo(0, LIP_H);
  for (let x = 0; x <= LIP_W; x += 6) {
    ctx.lineTo(x, LIP_H - 10 - 4 * Math.sin(x * 0.09 + 0.6));
  }
  ctx.lineTo(LIP_W, LIP_H);
  ctx.closePath();
  ctx.fill();
  for (const x of [18, 54, 92, 132, 176, 218, 258, 300, 340, 368]) {
    wrapDraw(x, LIP_W, 18, (ox) => {
      stampBlades(ctx, x + ox, LIP_H, 5, 28 + (x % 13), 0x1e5a28, 0x14382c);
      stampBlades(ctx, x + ox + 6, LIP_H, 3, 36, 0x3d8a32, 0x2a6b28);
    });
  }
  ctx.fillStyle = css(0x6a8a32, 0.8);
  for (const moss of [36, 124, 214, 308]) {
    wrapDraw(moss, LIP_W, 14, (ox) => {
      fillEllipse(ctx, moss + ox, LIP_H - 9, 16, 5);
    });
  }
  ctx.fillStyle = css(0x8ab05a, 0.72);
  for (const moss of [70, 168, 252, 348]) {
    wrapDraw(moss, LIP_W, 12, (ox) => {
      fillEllipse(ctx, moss + ox, LIP_H - 11, 11, 4);
    });
  }
  ctx.fillStyle = css(0xc8e8d8, 0.55);
  for (const glint of [48, 150, 240, 332]) {
    wrapDraw(glint, LIP_W, 6, (ox) => {
      fillCircle(ctx, glint + ox, LIP_H - 18 - (glint % 7), 1.5);
    });
  }
  for (const bloom of [
    { x: 88, y: 28, c: 0xc8e8d8, inner: 0x8ee36d },
    { x: 198, y: 24, c: 0xfff4c4, inner: 0x6ad08a },
    { x: 318, y: 30, c: 0x7aaa90, inner: 0xfff4c4 },
  ]) {
    wrapDraw(bloom.x, LIP_W, 10, (ox) => {
      stampMistOrchid(ctx, bloom.x + ox, bloom.y, bloom.c, bloom.inner, 0.72);
    });
  }
}

function paintRainforestProp(ctx: CanvasRenderingContext2D, id: string, w: number, h: number): void {
  const cx = w / 2;
  switch (id) {
    case 'tuft':
      stampBlades(ctx, cx, h, 7, 40, 0x14382c, 0x0a2818);
      stampBlades(ctx, cx + 5, h, 5, 46, 0x2a6b28, 0x1e5a28);
      stampBlades(ctx, cx - 4, h, 3, 34, 0x3d8a32, 0x2a7028);
      return;
    case 'moss':
      ctx.fillStyle = css(0x2a1c10);
      fillEllipse(ctx, cx, h - 18, 34, 18);
      ctx.fillStyle = css(0x3a2814);
      fillEllipse(ctx, cx - 8, h - 22, 22, 14);
      ctx.fillStyle = css(0x4a3420);
      fillEllipse(ctx, cx + 14, h - 14, 18, 12);
      ctx.fillStyle = css(0x1e5a28, 0.92);
      fillEllipse(ctx, cx - 10, h - 30, 20, 10);
      ctx.fillStyle = css(0x6a8a32, 0.88);
      fillEllipse(ctx, cx + 6, h - 28, 16, 8);
      ctx.fillStyle = css(0x8ab05a, 0.75);
      fillEllipse(ctx, cx - 4, h - 34, 10, 5);
      ctx.fillStyle = css(0x6ad08a, 0.82);
      fillCircle(ctx, cx - 12, h - 32, 2.2);
      fillCircle(ctx, cx + 10, h - 26, 1.8);
      fillCircle(ctx, cx + 2, h - 36, 1.6);
      ctx.fillStyle = css(0x8ab0c0, 0.7);
      fillEllipse(ctx, cx + 18, h - 20, 2, 4);
      return;
    case 'shroom':
      for (const cap of [
        { x: cx - 14, y: h - 18, stem: 16, rw: 13, rh: 9, body: 0x4a3420, spot: 0x8ee36d },
        { x: cx + 4, y: h - 30, stem: 24, rw: 17, rh: 11, body: 0x1e5a28, spot: 0x6ad08a },
        { x: cx + 18, y: h - 16, stem: 12, rw: 10, rh: 7, body: 0x6a8a32, spot: 0xfff4c4 },
      ]) {
        ctx.fillStyle = css(0xc8d0a8);
        fillEllipse(ctx, cap.x, cap.y, 4.2, cap.stem);
        ctx.fillStyle = css(cap.body);
        fillEllipse(ctx, cap.x, cap.y - cap.stem + 4, cap.rw, cap.rh);
        ctx.fillStyle = css(0x0a2818, 0.35);
        ctx.fillRect(cap.x - cap.rw, cap.y - cap.stem + 4, cap.rw * 2, 5);
        ctx.fillStyle = css(cap.spot, 0.92);
        fillCircle(ctx, cap.x - 4, cap.y - cap.stem, 2);
        fillCircle(ctx, cap.x + 5, cap.y - cap.stem + 3, 1.5);
        fillCircle(ctx, cap.x, cap.y - cap.stem + 1, 1.2);
      }
      return;
    case 'orchid':
      stampBlades(ctx, cx, h, 3, 42, 0x14382c, 0x1e5a28);
      for (const bloom of [
        { x: cx - 16, y: h - 68, c: 0xc8e8d8, inner: 0x8ee36d },
        { x: cx + 2, y: h - 86, c: 0xfff4c4, inner: 0x6ad08a },
        { x: cx + 18, y: h - 58, c: 0x7aaa90, inner: 0xfff4c4 },
      ]) {
        ctx.strokeStyle = css(0x1a4a18);
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(cx, h);
        ctx.quadraticCurveTo(bloom.x, (bloom.y + h) * 0.55, bloom.x, bloom.y + 8);
        ctx.stroke();
        stampMistOrchid(ctx, bloom.x, bloom.y, bloom.c, bloom.inner, 1);
      }
      return;
    case 'bloom': {
      stampBlades(ctx, cx - 10, h, 3, 28, 0x1e5a28, 0x14382c);
      ctx.fillStyle = css(0x1a4a18);
      ctx.fillRect(cx - 2.4, h - 32, 4.8, 32);
      const bracts = [
        { y: h - 40, rx: 16, ry: 12, c: 0x1e5a28 },
        { y: h - 54, rx: 18, ry: 13, c: 0x2a6b28 },
        { y: h - 70, rx: 16, ry: 12, c: 0x3d8a32 },
        { y: h - 84, rx: 13, ry: 10, c: 0x8ab05a },
        { y: h - 94, rx: 9, ry: 8, c: 0xc8e8d8 },
      ];
      for (const bract of bracts) {
        ctx.fillStyle = css(bract.c);
        fillEllipse(ctx, cx, bract.y, bract.rx, bract.ry);
        ctx.fillStyle = css(0xfff4c4, 0.35);
        fillEllipse(ctx, cx - 4, bract.y - 3, bract.rx * 0.38, bract.ry * 0.4);
      }
      ctx.fillStyle = css(0x8ee36d);
      fillCircle(ctx, cx, h - 100, 3.2);
      ctx.fillStyle = css(0xfff4c4);
      fillCircle(ctx, cx - 1, h - 101, 1.4);
      return;
    }
    case 'vine':
      ctx.strokeStyle = css(0x4a3018);
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 46, h);
      ctx.quadraticCurveTo(cx - 22, h - 44, cx - 2, h - 16);
      ctx.quadraticCurveTo(cx + 22, h - 58, cx + 38, h - 20);
      ctx.quadraticCurveTo(cx + 48, h - 6, cx + 50, h);
      ctx.stroke();
      ctx.strokeStyle = css(0x1e5a28);
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(cx - 44, h - 2);
      ctx.quadraticCurveTo(cx - 20, h - 40, cx, h - 14);
      ctx.quadraticCurveTo(cx + 20, h - 52, cx + 36, h - 18);
      ctx.stroke();
      ctx.strokeStyle = css(0x14382c);
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cx - 18, h);
      ctx.quadraticCurveTo(cx - 4, h - 52, cx + 16, h - 30);
      ctx.quadraticCurveTo(cx + 30, h - 72, cx + 8, h - 78);
      ctx.stroke();
      ctx.fillStyle = css(0x2a6b28);
      fillEllipse(ctx, cx + 10, h - 80, 12, 7);
      fillEllipse(ctx, cx - 8, h - 46, 9, 5);
      ctx.fillStyle = css(0x3d8a32);
      fillEllipse(ctx, cx + 22, h - 36, 8, 5);
      ctx.fillStyle = css(0x8ab05a, 0.8);
      fillEllipse(ctx, cx + 6, h - 54, 7, 3.4);
      ctx.fillStyle = css(0xc8e8d8);
      fillCircle(ctx, cx + 18, h - 62, 2.4);
      ctx.fillStyle = css(0x8ee36d);
      fillCircle(ctx, cx + 18, h - 62, 1.1);
      return;
    case 'fern':
      for (const frond of [
        { lean: -50, h: 142, shade: 0x0a2818, leaflet: 0x1e5a28 },
        { lean: -24, h: 156, shade: 0x14382c, leaflet: 0x2a6b28 },
        { lean: 4, h: 160, shade: 0x1a4a18, leaflet: 0x3d8a32 },
        { lean: 28, h: 148, shade: 0x1e5a28, leaflet: 0x8ab05a },
        { lean: 50, h: 118, shade: 0x14382c, leaflet: 0x2a6b28 },
      ]) {
        ctx.strokeStyle = css(frond.shade);
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(cx, h);
        ctx.quadraticCurveTo(cx + frond.lean * 0.3, h - frond.h * 0.5, cx + frond.lean, h - frond.h);
        ctx.stroke();
        for (let i = 1; i <= 9; i += 1) {
          const t = i / 9;
          const px = cx + frond.lean * t * t;
          const py = h - frond.h * t;
          const leaf = 13 * (1 - t * 0.48);
          ctx.fillStyle = css(i % 2 ? frond.leaflet : frond.shade);
          ctx.beginPath();
          ctx.ellipse(px + (frond.lean > 0 ? leaf : -leaf), py, leaf, 4.4, frond.lean * 0.016, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      return;
    case 'leaf':
      ctx.fillStyle = css(0x4a3018);
      ctx.fillRect(cx - 3, h - 40, 6, 40);
      ctx.fillStyle = css(0x1a4a18);
      ctx.fillRect(cx - 2, h - 40, 2, 40);
      stampElephantEar(ctx, cx - 30, h - 78, 30, 46, -0.38, 0x14382c, 0x0a2818, 0x3d8a32);
      stampElephantEar(ctx, cx + 26, h - 96, 34, 52, 0.3, 0x1e5a28, 0x0a2818, 0x8ab05a);
      stampElephantEar(ctx, cx - 6, h - 128, 26, 40, -0.12, 0x2a6b28, 0x1a4a18, 0x6ad08a);
      stampElephantEar(ctx, cx + 18, h - 150, 22, 34, 0.16, 0x3d8a32, 0x1e5a28, 0xc8e8d8);
      return;
    case 'bank':
      ctx.fillStyle = css(0x2a1c10);
      fillEllipse(ctx, cx, h - 16, 52, 18);
      ctx.fillStyle = css(0x1a4a18);
      fillEllipse(ctx, cx - 10, h - 24, 36, 14);
      ctx.fillStyle = css(0x6a8a32, 0.8);
      fillEllipse(ctx, cx + 8, h - 28, 22, 10);
      ctx.fillStyle = css(0x8ee36d, 0.45);
      fillCircle(ctx, cx - 16, h - 30, 3);
      fillCircle(ctx, cx + 18, h - 26, 2.4);
      return;
    case 'drip':
      ctx.fillStyle = css(0x4a3018);
      ctx.fillRect(cx - 3, h - 28, 6, 28);
      stampElephantEar(ctx, cx + 4, h - 96, 28, 58, 0.18, 0x1e5a28, 0x0a2818, 0x6ad08a);
      ctx.fillStyle = css(0x8ab0c0, 0.55);
      fillCircle(ctx, cx + 18, h - 48, 2.6);
      return;
    default:
      return;
  }
}

function paintBeachLip(ctx: CanvasRenderingContext2D): void {
  paintFringeBank(ctx, 0xb88632, 0xe0b05a);
  ctx.fillStyle = css(0xe0b05a, 0.9);
  ctx.beginPath();
  ctx.moveTo(0, LIP_H);
  for (let x = 0; x <= LIP_W; x += 6) {
    ctx.lineTo(x, LIP_H - 12 - 5 * Math.sin(x * 0.07));
  }
  ctx.lineTo(LIP_W, LIP_H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = css(0xfff4c4, 0.55);
  for (const x of [24, 80, 148, 220, 292, 352]) {
    wrapDraw(x, LIP_W, 12, (ox) => fillEllipse(ctx, x + ox, LIP_H - 8, 14, 3));
  }
}

function paintBeachProp(ctx: CanvasRenderingContext2D, id: string, w: number, h: number): void {
  const cx = w / 2;
  switch (id) {
    case 'tuft':
      stampBlades(ctx, cx, h, 6, 32, 0x6a8a32, 0x4a6a22);
      stampBlades(ctx, cx + 4, h, 4, 26, 0x8ab05a, 0x6a8a32);
      return;
    case 'shell':
      ctx.fillStyle = css(0xf0c48a);
      fillEllipse(ctx, cx, h - 12, 18, 12);
      ctx.fillStyle = css(0xffe08a);
      fillEllipse(ctx, cx - 2, h - 14, 12, 8);
      ctx.fillStyle = css(0xc45a28, 0.7);
      fillEllipse(ctx, cx + 4, h - 12, 6, 4);
      return;
    case 'star':
      ctx.fillStyle = css(0xf0714f);
      for (let i = 0; i < 5; i += 1) {
        const a = (Math.PI * 2 * i) / 5 - Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(cx, h - 18);
        ctx.lineTo(cx + Math.cos(a - 0.4) * 6, h - 18 + Math.sin(a - 0.4) * 6);
        ctx.lineTo(cx + Math.cos(a) * 16, h - 18 + Math.sin(a) * 16);
        ctx.lineTo(cx + Math.cos(a + 0.4) * 6, h - 18 + Math.sin(a + 0.4) * 6);
        ctx.closePath();
        ctx.fill();
      }
      return;
    case 'stone':
      ctx.fillStyle = css(0x8a7a68);
      fillEllipse(ctx, cx, h - 16, 28, 14);
      ctx.fillStyle = css(0xb8a898);
      fillEllipse(ctx, cx - 6, h - 18, 16, 8);
      return;
    case 'drift':
      ctx.fillStyle = css(0x8a5a22);
      fillEllipse(ctx, cx, h - 18, 48, 12);
      ctx.fillStyle = css(0xc9953f);
      fillEllipse(ctx, cx - 8, h - 20, 30, 8);
      return;
    case 'grass':
      stampBlades(ctx, cx, h, 5, 50, 0x4a8a3a, 0x2a6a28);
      return;
    case 'palm':
      ctx.fillStyle = css(0x8a5a22);
      ctx.fillRect(cx - 4, h - 90, 8, 90);
      ctx.fillStyle = css(0x2a8a3a);
      for (const lean of [-28, -10, 10, 28]) {
        ctx.beginPath();
        ctx.moveTo(cx, h - 88);
        ctx.quadraticCurveTo(cx + lean, h - 120, cx + lean * 1.3, h - 70);
        ctx.quadraticCurveTo(cx + lean * 0.3, h - 86, cx, h - 88);
        ctx.fill();
      }
      return;
    case 'umbrella':
      ctx.fillStyle = css(0xc45a28);
      ctx.fillRect(cx - 2, h - 90, 4, 90);
      ctx.fillStyle = css(0x3aa0d8);
      fillEllipse(ctx, cx, h - 92, 44, 16);
      ctx.fillStyle = css(0xffe08a);
      fillEllipse(ctx, cx, h - 96, 18, 6);
      return;
    default:
      return;
  }
}

function paintRainyCityLip(ctx: CanvasRenderingContext2D): void {
  paintFringeBank(ctx, 0x0c1322, 0x25324a);
  ctx.fillStyle = css(0x63e8ff, 0.3);
  ctx.fillRect(0, LIP_H - 27, LIP_W, 5);
  ctx.fillStyle = css(0xb850d8, 0.22);
  for (const x of [24, 86, 154, 238, 310, 366]) {
    wrapDraw(x, LIP_W, 24, (ox) => fillEllipse(ctx, x + ox, LIP_H - 14, 22, 5));
  }
  ctx.fillStyle = css(0xf0c84a, 0.7);
  for (let x = 16; x < LIP_W; x += 72) {
    ctx.fillRect(x, LIP_H - 8, 34, 3);
  }
}

function paintRainyCityProp(ctx: CanvasRenderingContext2D, id: string, w: number, h: number): void {
  const cx = w / 2;
  switch (id) {
    case 'puddle':
      ctx.fillStyle = css(0x071323, 0.75);
      fillEllipse(ctx, cx, h - 9, w * 0.44, 9);
      ctx.fillStyle = css(0x63e8ff, 0.38);
      fillEllipse(ctx, cx - 12, h - 12, w * 0.28, 4);
      return;
    case 'trash':
      ctx.fillStyle = css(0x111827);
      fillEllipse(ctx, cx, h - 18, 24, 18);
      ctx.fillStyle = css(0x46536c);
      ctx.fillRect(cx - 18, h - 46, 36, 32);
      ctx.fillStyle = css(0x71809a);
      ctx.fillRect(cx - 22, h - 50, 44, 7);
      return;
    case 'hydrant':
      ctx.fillStyle = css(0x7c1838);
      ctx.fillRect(cx - 14, h - 52, 28, 50);
      ctx.fillStyle = css(0xe34463);
      fillCircle(ctx, cx, h - 56, 18);
      ctx.fillStyle = css(0xff8293, 0.55);
      ctx.fillRect(cx - 8, h - 66, 12, 5);
      return;
    case 'barrier':
      ctx.fillStyle = css(0x20283a);
      ctx.fillRect(10, h - 22, w - 20, 12);
      ctx.fillStyle = css(0xf0c84a);
      ctx.fillRect(8, h - 64, w - 16, 22);
      ctx.fillStyle = css(0x111827);
      for (let x = 16; x < w - 12; x += 28) {
        ctx.fillRect(x, h - 64, 12, 22);
      }
      return;
    case 'umbrella':
      ctx.strokeStyle = css(0x20283a);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx, h - 92);
      ctx.lineTo(cx, h - 8);
      ctx.stroke();
      ctx.fillStyle = css(0xb850d8);
      fillEllipse(ctx, cx, h - 96, 48, 18);
      ctx.fillStyle = css(0x63e8ff, 0.65);
      fillEllipse(ctx, cx - 15, h - 100, 18, 6);
      return;
    case 'neon-sign':
      ctx.fillStyle = css(0x111827);
      ctx.fillRect(cx - 7, h - 104, 14, 104);
      ctx.fillStyle = css(0x20283a);
      ctx.fillRect(8, 6, w - 16, 76);
      ctx.strokeStyle = css(0x63e8ff);
      ctx.lineWidth = 5;
      ctx.strokeRect(15, 14, w - 30, 58);
      ctx.fillStyle = css(0xb850d8);
      ctx.fillRect(25, 31, w - 50, 8);
      ctx.fillRect(25, 49, w - 50, 8);
      return;
    case 'cables':
      ctx.strokeStyle = css(0x101522);
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.quadraticCurveTo(cx, h - 18, w, 12);
      ctx.stroke();
      ctx.strokeStyle = css(0x63e8ff, 0.35);
      ctx.lineWidth = 2;
      ctx.stroke();
      return;
    default:
      return;
  }
}

function paintBackroomsLip(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = css(0x5a4c1c);
  ctx.fillRect(0, LIP_H - 26, LIP_W, 26);
  ctx.fillStyle = css(0x8a7632);
  ctx.fillRect(0, LIP_H - 26, LIP_W, 6);
  ctx.fillStyle = css(0x3e3412, 0.55);
  for (let x = 0; x < LIP_W; x += 4) {
    const tuft = 2 + ((x * 7) % 5);
    ctx.fillRect(x, LIP_H - 20 + ((x * 3) % 4), 2, tuft);
  }
  ctx.fillStyle = css(0x2e2610, 0.4);
  for (const x of [40, 150, 262, 330]) {
    wrapDraw(x, LIP_W, 40, (ox) => fillEllipse(ctx, x + ox, LIP_H - 10, 34, 5));
  }
}

function paintBackroomsProp(ctx: CanvasRenderingContext2D, id: string, w: number, h: number): void {
  const cx = w / 2;
  switch (id) {
    case 'stain':
      ctx.fillStyle = css(0x3e3412, 0.55);
      fillEllipse(ctx, cx, h - 12, w * 0.46, 10);
      ctx.fillStyle = css(0x2a220c, 0.45);
      fillEllipse(ctx, cx + 14, h - 12, w * 0.24, 6);
      ctx.fillStyle = css(0xc9b458, 0.25);
      fillEllipse(ctx, cx - 24, h - 15, w * 0.12, 2.5);
      return;
    case 'bottle':
      ctx.fillStyle = css(0x2a2a2a, 0.35);
      fillEllipse(ctx, cx, h - 3, 12, 3);
      ctx.fillStyle = css(0xe8f2f4, 0.9);
      ctx.fillRect(cx - 9, h - 46, 18, 43);
      ctx.fillRect(cx - 5, h - 56, 10, 10);
      ctx.fillStyle = css(0x3a7ad8);
      ctx.fillRect(cx - 6, h - 62, 12, 7);
      ctx.fillStyle = css(0xf2e0b0);
      ctx.fillRect(cx - 9, h - 34, 18, 16);
      ctx.fillStyle = css(0x8a5a22);
      ctx.fillRect(cx - 6, h - 30, 12, 3);
      ctx.fillRect(cx - 4, h - 25, 8, 2);
      ctx.fillStyle = css(0xffffff, 0.6);
      ctx.fillRect(cx - 7, h - 44, 3, 26);
      return;
    case 'box':
      ctx.fillStyle = css(0x2a220c, 0.35);
      fillEllipse(ctx, cx, h - 4, w * 0.46, 5);
      ctx.fillStyle = css(0x9a7040);
      ctx.fillRect(8, h - 52, w - 16, 48);
      ctx.fillStyle = css(0xb88a52);
      ctx.fillRect(8, h - 62, w - 16, 12);
      ctx.fillStyle = css(0x7a5430);
      ctx.fillRect(cx - 4, h - 62, 8, 58);
      ctx.fillStyle = css(0xd8c8a0, 0.9);
      ctx.fillRect(18, h - 38, 26, 12);
      ctx.fillStyle = css(0x2a2a2a, 0.7);
      ctx.fillRect(21, h - 35, 18, 2);
      ctx.fillRect(21, h - 31, 12, 2);
      return;
    case 'wet-sign':
      ctx.fillStyle = css(0x2a220c, 0.35);
      fillEllipse(ctx, cx, h - 4, 28, 5);
      ctx.fillStyle = css(0xe8c21a);
      ctx.beginPath();
      ctx.moveTo(cx, 6);
      ctx.lineTo(w - 6, h - 6);
      ctx.lineTo(6, h - 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = css(0xb8920a);
      ctx.fillRect(cx - 2, 10, 4, h - 18);
      ctx.fillStyle = css(0x1a1a1a);
      ctx.fillRect(cx - 14, h - 58, 28, 5);
      ctx.fillRect(cx - 10, h - 48, 20, 4);
      fillCircle(ctx, cx, h - 32, 7);
      ctx.fillRect(cx - 12, h - 20, 24, 4);
      return;
    case 'chair':
      ctx.fillStyle = css(0x2a220c, 0.35);
      fillEllipse(ctx, cx, h - 5, 34, 5);
      ctx.fillStyle = css(0x1c1c20);
      ctx.fillRect(cx - 3, h - 44, 6, 32);
      ctx.fillRect(cx - 30, h - 12, 60, 5);
      fillCircle(ctx, cx - 30, h - 6, 5);
      fillCircle(ctx, cx + 30, h - 6, 5);
      fillCircle(ctx, cx, h - 6, 5);
      ctx.fillStyle = css(0x3a3a44);
      ctx.fillRect(cx - 30, h - 58, 60, 16);
      ctx.save();
      ctx.translate(cx + 20, h - 60);
      ctx.rotate(0.22);
      ctx.fillRect(-10, -58, 20, 58);
      ctx.fillStyle = css(0x4a4a56);
      ctx.fillRect(-24, -64, 34, 44);
      ctx.restore();
      return;
    default:
      return;
  }
}

export function createForegroundTextures(scene: Phaser.Scene): void {
  for (const theme of ALL_THEMES) {
    paintCanvas(scene, foregroundLipKey(theme), LIP_W, LIP_H, (ctx) => paintLip(ctx, theme));
    for (const spec of specsFor(theme)) {
      paintCanvas(scene, propKey(theme, spec.id), spec.w, spec.h, (ctx) => {
        paintProp(ctx, theme, spec.id, spec.w, spec.h);
      });
    }
  }
}

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted(specs: PropSpec[], roll: number): PropSpec {
  const total = specs.reduce((sum, spec) => sum + spec.weight, 0);
  let cursor = roll * total;
  for (const spec of specs) {
    cursor -= spec.weight;
    if (cursor <= 0) {
      return spec;
    }
  }
  return specs[specs.length - 1] ?? specs[0];
}

function nearScale(spec: PropSpec): number {
  const want = spec.size === 'large' ? 1.08 : 1.22;
  return Math.min(want, FOREGROUND_MAX_PX / spec.h);
}

function attachMotion(
  scene: Phaser.Scene,
  sprite: Phaser.GameObjects.Image,
  motion: PropMotion,
  salt: number,
  scale: number,
): void {
  switch (motion) {
    case 'still':
      return;
    case 'sway':
      scene.tweens.add({
        targets: sprite,
        angle: { from: -2.8, to: 2.8 },
        duration: 1500 + (salt % 900),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
        delay: salt % 420,
      });
      return;
    case 'bob':
      scene.tweens.add({
        targets: sprite,
        scaleY: { from: scale * 0.96, to: scale * 1.05 },
        duration: 1300 + (salt % 700),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
        delay: salt % 360,
      });
      return;
    case 'flicker':
      scene.tweens.add({
        targets: sprite,
        alpha: { from: sprite.alpha * 0.7, to: sprite.alpha },
        duration: 110 + (salt % 90),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      return;
    default: {
      const neverMotion: never = motion;
      return neverMotion;
    }
  }
}

/** Camera-near dressing, independent of the playfield tiles the player runs on. */
export class Foreground {
  private readonly fringe: Phaser.GameObjects.TileSprite | undefined;

  constructor(scene: Phaser.Scene, theme: Theme, widthPx: number, world: number, stage: number) {
    const lipKey = foregroundLipKey(theme);
    if (scene.textures.exists(lipKey)) {
      this.fringe = scene.add
        .tileSprite(0, GAME_HEIGHT + 6, GAME_WIDTH, LIP_H, lipKey)
        .setOrigin(0, 1)
        .setScrollFactor(0)
        .setDepth(FRINGE_DEPTH)
        .setAlpha(0.96);
    }

    const rand = mulberry32(world * 7919 + stage * 104729 + theme.charCodeAt(0) + 17);
    const kit = specsFor(theme);
    const span = widthPx * NEAR_FACTOR + GAME_WIDTH * 0.4;
    let x = 28;
    while (x < span) {
      const spec = pickWeighted(kit, rand());
      const key = propKey(theme, spec.id);
      if (!scene.textures.exists(key)) {
        x += 48;
        continue;
      }
      const scale = nearScale(spec);
      const sprite = scene.add
        .image(x, GAME_HEIGHT + 10, key)
        .setOrigin(0.5, 1)
        .setScrollFactor(NEAR_FACTOR, 0)
        .setDepth(spec.size === 'large' ? NEAR_DEPTH : NEAR_DEPTH - 1)
        .setAlpha(spec.alpha)
        .setScale(scale)
        .setFlipX(rand() > 0.5);
      attachMotion(scene, sprite, spec.motion, Math.floor(rand() * 4000), scale);
      const castlePacked = theme === 'castle' && isHalloween();
      const snowPacked = theme === 'snow' && isChristmas();
      const packed = castlePacked || snowPacked;
      const seasonal = (isHalloween() || isChristmas()) && !packed;
      const gap = packed ? 16 : seasonal ? 24 : 36;
      const jitter = packed ? 28 : seasonal ? 48 : 70;
      const overlap = packed ? 0.55 : seasonal ? 0.64 : 0.72;
      x += spec.w * scale * overlap + gap + rand() * jitter;
    }
  }

  update(scrollX: number): void {
    if (this.fringe) {
      this.fringe.tilePositionX = scrollX * FRINGE_FACTOR;
    }
  }
}

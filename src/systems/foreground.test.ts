import { describe, expect, it } from 'vitest';
import { activeSeason, ALL_THEMES, type Theme } from '../config';
import { foregroundPropIds } from './foreground';

const HALLOWEEN_ESSENTIALS = ['pumpkin', 'jack'] as const;
const CHRISTMAS_ESSENTIALS = ['present', 'cane'] as const;

const BASE_IDS: Record<Theme, readonly string[]> = {
  grass: ['tuft', 'stone', 'daisy', 'flowers', 'shroom', 'clump', 'fern', 'bush', 'bush-lg'],
  snow: ['tuft', 'cap', 'rock', 'mound', 'drift', 'crystals', 'snowman', 'pine'],
  desert: ['grass', 'ridge', 'rock', 'bloom', 'skull', 'pot', 'tumble', 'pear', 'cactus'],
  ocean: ['grass', 'reed', 'shell', 'star', 'stone', 'anemone', 'fan', 'coral', 'kelp'],
  castle: ['rubble', 'cobble', 'bones', 'spike', 'bramble', 'fence', 'column', 'candelabra', 'gargoyle'],
  rainforest: ['tuft', 'bank', 'moss', 'shroom', 'orchid', 'bloom', 'drip', 'vine', 'fern', 'leaf'],
  beach: ['tuft', 'shell', 'star', 'stone', 'drift', 'grass', 'palm', 'umbrella'],
  'rainy-city': ['puddle', 'trash', 'hydrant', 'barrier', 'umbrella', 'neon-sign', 'cables'],
  backrooms: ['stain', 'bottle', 'box', 'wet-sign', 'chair'],
};

describe('seasonal foreground props', () => {
  it('keeps the everyday kit when the seasonal set is off', () => {
    for (const theme of ALL_THEMES) {
      expect(foregroundPropIds(theme, 'none')).toEqual(BASE_IDS[theme]);
    }
  });

  it('gives every theme pumpkins plus at least two biome props', () => {
    for (const theme of ALL_THEMES) {
      const ids = foregroundPropIds(theme, 'halloween');
      const base = new Set(foregroundPropIds(theme, 'none'));
      expect(new Set(ids).size, theme).toBe(ids.length);
      expect(ids, theme).toEqual(expect.arrayContaining([...HALLOWEEN_ESSENTIALS]));
      const extras = ids.filter(
        (id) => !base.has(id) && !HALLOWEEN_ESSENTIALS.includes(id as (typeof HALLOWEEN_ESSENTIALS)[number]),
      );
      expect(extras.length, `${theme} ${extras.join(',')}`).toBeGreaterThanOrEqual(2);
    }
  });

  it('gives every theme presents and canes plus at least two biome props', () => {
    for (const theme of ALL_THEMES) {
      const ids = foregroundPropIds(theme, 'christmas');
      const base = new Set(foregroundPropIds(theme, 'none'));
      expect(new Set(ids).size, theme).toBe(ids.length);
      expect(ids, theme).toEqual(expect.arrayContaining([...CHRISTMAS_ESSENTIALS]));
      const extras = ids.filter(
        (id) => !base.has(id) && !CHRISTMAS_ESSENTIALS.includes(id as (typeof CHRISTMAS_ESSENTIALS)[number]),
      );
      const minimum = theme === 'snow' ? 4 : 2;
      expect(extras.length, `${theme} ${extras.join(',')}`).toBeGreaterThanOrEqual(minimum);
    }
  });

  it('draws the christmas kit while that season is on', () => {
    expect(activeSeason()).toBe('christmas');
    expect(foregroundPropIds('snow')).toEqual(foregroundPropIds('snow', 'christmas'));
    expect(foregroundPropIds('grass', 'halloween')).not.toEqual(foregroundPropIds('grass'));
  });
});

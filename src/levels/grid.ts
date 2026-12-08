import {
  GROUND_Y,
  JUMP_REACH_TILES,
  MAP_ROWS,
  enemiesForWorld,
  isChristmas,
  isHalloween,
  type Edition,
  enemyRole,
  enemyThreatensTile,
  hazardForTheme,
  puzzleForTheme,
  specialForTheme,
  type EnemyKind,
  type MiniBossVariant,
  type PuzzleKind,
  type SpecialKind,
  type Theme,
} from '../config';
import {
  extraHillsForTraps,
  hazardFacing,
  hazardMount,
  hazardThreatensTile,
  hillHeightAt,
  type TerrainHazardSpawn,
} from '../entities/terrain-hazard';
import { arenaVariantFor, getArenaLayout, paddedArenaWidth, stampArena, type ArenaVariant } from './arena';

/** Convert tiles-above-ground to a row index. A held jump from the floor reaches 2.5 tiles. */
export function rowAboveGround(tilesUp: number): number {
  return GROUND_Y - tilesUp;
}

function isSolidAirCell(ch: string | undefined): boolean {
  return ch === '#' || ch === 'W' || ch === 'G' || ch === '@' || ch === 'b';
}

/** True when every air row in the column is a solid, so the player cannot pass. */
export function airColumnSealed(rows: readonly string[], x: number): boolean {
  for (let y = 0; y < GROUND_Y; y += 1) {
    if (!isSolidAirCell(rows[y]?.[x])) {
      return false;
    }
  }
  return true;
}

/** Jumpable ledge heights in tiles above the floor. */
export const LEDGE = {
  hop: 1,
  low: JUMP_REACH_TILES,
  mid: JUMP_REACH_TILES * 2,
  high: JUMP_REACH_TILES * 3,
  /** Hanging slab at row 1. Fly-over still fits in row 0. */
  cap: GROUND_Y - 1,
  /** World-top seal at row 0. Combined with `hangs` this closes the sky. */
  lid: GROUND_Y,
} as const;

/** Rows filled by `hangs` — the only band that blocks a 36px player at the world top. */
export const HANG_ROWS = [0, 1] as const;

/** Jump window punched in a fully sealed pillar: 2 tiles starting at `low`. */
export const WALL_PASS_UP = JUMP_REACH_TILES;
export const WALL_PASS_TILES = 2;

/** Ocean down-current field size. Run-up tiles on each side stay jumpable. */
export const NO_JUMP_ZONE_WIDTH = 8;
export const NO_JUMP_ZONE_RUNUP = JUMP_REACH_TILES;

export class Grid {
  cells: string[][];

  constructor(width: number) {
    this.cells = Array.from({ length: MAP_ROWS }, () => Array(width).fill('.'));
    this.fillGround();
  }

  get width(): number {
    return this.cells[0]?.length ?? 0;
  }

  fillGround(): void {
    for (let y = GROUND_Y; y < MAP_ROWS; y += 1) {
      this.cells[y].fill('#');
    }
  }

  fillFloor(x: number, w: number): void {
    for (let i = 0; i < w; i += 1) {
      for (let y = GROUND_Y; y < MAP_ROWS; y += 1) {
        this.set(x + i, y, '#');
      }
    }
  }

  arenaFloor(x: number, w: number): void {
    this.fillFloor(x, w);
    for (let i = 0; i < w; i += 1) {
      this.set(x + i, GROUND_Y, '@');
    }
  }

  clearAbove(x: number, w: number): void {
    for (let i = 0; i < w; i += 1) {
      for (let y = 0; y < GROUND_Y; y += 1) {
        this.set(x + i, y, '.');
      }
    }
  }

  pit(x: number, w: number): void {
    for (let i = 0; i < w; i += 1) {
      for (let y = GROUND_Y; y < MAP_ROWS; y += 1) {
        this.set(x + i, y, '.');
      }
    }
  }

  lava(x: number, w: number): void {
    this.pit(x, w);
    for (let i = 0; i < w; i += 1) {
      this.set(x + i, MAP_ROWS - 1, '~');
    }
  }

  plat(x: number, y: number, w: number, oneWay = true, tile?: string): void {
    const cell = tile ?? (oneWay ? '=' : '#');
    for (let i = 0; i < w; i += 1) {
      this.set(x + i, y, cell);
    }
  }

  stairs(x: number, steps: number, dir = 1, tile = '#'): void {
    for (let i = 0; i < steps; i += 1) {
      const height = i + 1;
      for (let h = 0; h < height; h += 1) {
        this.set(x + i * dir, GROUND_Y - 1 - h, tile);
      }
    }
  }

  hill(x: number, w: number, tilesHigh: number, tile = '#'): void {
    for (let i = 0; i < w; i += 1) {
      for (let t = 1; t <= tilesHigh; t += 1) {
        this.set(x + i, GROUND_Y - t, tile);
      }
    }
  }

  wall(x: number, tilesHigh: number, tile = '#'): void {
    this.column(x, rowAboveGround(tilesHigh), GROUND_Y - 1, tile);
  }

  /** Two-row ceiling from the top of the map. Too tight to swim over. */
  hang(x: number, w: number, tile = '#'): void {
    for (const y of HANG_ROWS) {
      this.plat(x, y, w, false, tile);
    }
  }

  /** Open a jump gap in any air column that is solid from the sky to the floor. */
  openSealedColumns(): void {
    const fromY = rowAboveGround(WALL_PASS_UP + WALL_PASS_TILES - 1);
    const toY = rowAboveGround(WALL_PASS_UP);
    for (let x = 0; x < this.width; x += 1) {
      if (!this.airColumnSealed(x)) {
        continue;
      }
      for (let y = fromY; y <= toY; y += 1) {
        this.set(x, y, '.');
      }
    }
  }

  private airColumnSealed(x: number): boolean {
    for (let y = 0; y < GROUND_Y; y += 1) {
      if (!isSolidAirCell(this.cells[y]?.[x])) {
        return false;
      }
    }
    return true;
  }

  column(x: number, fromY: number, toY: number, tile = '#'): void {
    for (let y = fromY; y <= toY; y += 1) {
      this.set(x, y, tile);
    }
  }

  set(x: number, y: number, ch: string): void {
    if (y < 0 || y >= MAP_ROWS || x < 0 || x >= this.width) {
      return;
    }
    this.cells[y][x] = ch;
  }

  put(x: number, y: number, ch: string): void {
    this.set(x, y, ch);
  }

  lines(): string[] {
    return this.cells.map((row) => row.join(''));
  }
}

export interface MoverSpec {
  /** Left tile of the plate at the midpoint of its travel. */
  x: number;
  tilesUp: number;
  w: number;
  axis: 'x' | 'y';
  /** Peak-to-peak travel in tiles. */
  span: number;
  periodMs: number;
  /** 0-1 offset into the cycle, so neighbouring plates can run out of step. */
  phase?: number;
  oneWay?: boolean;
}

/** A mover with every optional field resolved, ready for the scene to build. */
export interface MoverSpawn {
  x: number;
  tilesUp: number;
  w: number;
  axis: 'x' | 'y';
  span: number;
  periodMs: number;
  phase: number;
  oneWay: boolean;
}

export interface CourseSpec {
  width: number;
  playerX?: number;
  pits?: [number, number][];
  lava?: [number, number][];
  /** One-way ledges: [x, tilesAboveGround, width]. A held jump reaches 2.5 tiles. */
  plats?: [number, number, number][];
  /** Solid ledges: [x, tilesAboveGround, width]. */
  solids?: [number, number, number][];
  /** Raised floor: [x, width, tilesHigh]. Height 2 is jumpable from the ground. */
  hills?: [number, number, number][];
  /** Solid pillars on the ground: [x, tilesHigh]. Height 3+ blocks a running jump. Height 9 seals the sky. */
  walls?: [number, number][];
  /** Hanging ceiling: [x, width] fills rows 0–1 so fly-through cannot skip the span. */
  hangs?: [number, number][];
  stairs?: [number, number, number?][];
  /** Riding platforms. Not tile chars, so they never affect collider merging or sky seals. */
  movers?: MoverSpec[];
  /** Breakable blocks: [x, tilesAboveGround, width]. Destroyed by a head-bump from below. */
  bricks?: [number, number, number][];
  enemies?: number[];
  /** [x, tilesAboveGround] — stands on a ledge of that height. */
  airEnemies?: [number, number][];
  /** World-unique embedded traps. Kind comes from theme. */
  traps?: number[];
  mini?: number;
  boss?: number;
  /** Which boss-court silhouette to stamp. Set by `compileCourse`. */
  arenaVariant?: ArenaVariant;
  /** Optional warp into this world's `W-?` specialty course. */
  secretPortal?: { x: number; tilesUp: number };
  /** True for hidden `W-?` gauntlets. */
  secret?: boolean;
  /** Floor column whose tile drops the player into Level 0. Snaps to the nearest open floor. */
  noclipTile?: number;
}

export interface EnemySpawn {
  x: number;
  tilesUp: number;
  kind: EnemyKind;
}

export interface CoursePickup {
  x: number;
  tilesUp: number;
}

export type { PuzzleKind };

export interface PuzzleFeature {
  /** Left tile of the feature. Walls are one tile; down-currents span `width`. */
  x: number;
  kind: PuzzleKind;
  height: number;
  width: number;
}

export interface CompiledCourse {
  rows: string[];
  enemies: EnemySpawn[];
  movers: MoverSpawn[];
  traps: TerrainHazardSpawn[];
  checkpoints: CoursePickup[];
  /** Three stars on every campaign course; the Level 0 chase has none. */
  collectibles: CoursePickup[];
  shield: CoursePickup | undefined;
  special: SpecialKind;
  puzzles: PuzzleFeature[];
  miniVariant: MiniBossVariant | undefined;
  secretPortal?: { x: number; tilesUp: number };
  secret?: boolean;
  /** Column of the `'N'` floor tile, when the course hides the Backrooms entrance. */
  noclipTile?: number;
  /** Level 0 chase metadata; present only on the Backrooms course. */
  chase?: ChaseLayout;
  arenaVariant: ArenaVariant;
}

export interface ChaseLayout {
  /** Pits the stalker falls into and claws its way back out of: [x, width]. */
  trapPits: [number, number][];
  /** Final pit that swallows the stalker for good: [x, width]. */
  voidPit: [number, number];
  /** Column of the red-button escape console. */
  console: number;
}

/** A Level 0 course: plain floor, obstacles, and pits laid out for the chase. */
export interface ChaseCourseSpec extends CourseSpec, ChaseLayout {}

/** Floor cell that looks like Backrooms carpet and swallows a player who lands on it. */
export const NOCLIP_CELL = 'N';

/** Early stages keep one mid-course flag. Stages 3–4 and secrets split the run across two. */
export function checkpointFractionsForStage(stage: number, secret = false): readonly number[] {
  return secret || stage >= 3 ? [0.32, 0.62] : [0.5];
}

/**
 * Platforming difficulty tier, 0 at 1-1 and rising to the campaign peak at 8-4.
 * Within a world the order is stage 1 < 2 < 3 < 4 < the hidden `W-?` gauntlet.
 */
export function courseDifficulty(world: number, stage: number, secret = false): number {
  const stageStep = secret ? 1.6 : (stage - 1) * 0.4;
  return Math.min(10, (world - 1) * 1.05 + stageStep);
}

/** Widest floor gap, in tiles, that a course at `tier` is allowed to ask for. */
export function maxGapForTier(tier: number): number {
  if (tier >= 6) {
    return 4;
  }
  if (tier >= 2) {
    return 3;
  }
  return 2;
}

/** Stage 3–4 gauntlets add enemies as worlds get later. Specs are the floor. */
export function lateStageEnemyQuota(world: number, stage: number, secret = false): number {
  if (secret) {
    return 17 + world;
  }
  if (stage === 3) {
    return 12 + world;
  }
  if (stage === 4) {
    return 14 + world;
  }
  return 0;
}

const EXTRA_ENEMY_SPACING = 6;
const EXTRA_ENEMY_SPACING_FALLBACK = 4;

function columnOpen(taken: ReadonlySet<number>, x: number, spacing: number): boolean {
  for (let i = x - spacing + 1; i <= x + spacing - 1; i += 1) {
    if (taken.has(i)) {
      return false;
    }
  }
  return true;
}

function nearestOpenSpawn(
  candidates: ReadonlyArray<{ x: number; tilesUp: number }>,
  desired: number,
  taken: ReadonlySet<number>,
  spacing: number,
): { x: number; tilesUp: number } | undefined {
  let best: { x: number; tilesUp: number; dist: number } | undefined;
  for (const candidate of candidates) {
    if (!columnOpen(taken, candidate.x, spacing)) {
      continue;
    }
    const dist = Math.abs(candidate.x - desired);
    if (!best || dist < best.dist) {
      best = { x: candidate.x, tilesUp: candidate.tilesUp, dist };
    }
  }
  return best ? { x: best.x, tilesUp: best.tilesUp } : undefined;
}

function groundSpawnCandidates(
  rows: string[],
  minX: number,
  maxX: number,
): Array<{ x: number; tilesUp: number }> {
  const found: Array<{ x: number; tilesUp: number }> = [];
  for (const span of walkableSpans(rows)) {
    const start = Math.max(span.start, minX);
    const end = Math.min(span.end, maxX + 1);
    for (let x = start; x < end; x += 1) {
      found.push({ x, tilesUp: 0 });
    }
  }
  return found;
}

function ledgeSpawnCandidates(
  rows: string[],
  minX: number,
  maxX: number,
): Array<{ x: number; tilesUp: number }> {
  const width = rows[0]?.length ?? 0;
  const found: Array<{ x: number; tilesUp: number }> = [];
  for (let y = 1; y < GROUND_Y; y += 1) {
    const row = rows[y] ?? '';
    const above = rows[y - 1] ?? '';
    const tilesUp = GROUND_Y - y;
    if (tilesUp < JUMP_REACH_TILES) {
      continue;
    }
    for (let x = Math.max(0, minX); x <= Math.min(maxX, width - 1); x += 1) {
      const cell = row[x];
      if ((cell === '=' || cell === '#') && above[x] === '.') {
        found.push({ x, tilesUp });
      }
    }
  }
  return found;
}

function topUpLateStageEnemies(
  world: number,
  stage: number,
  spec: CourseSpec,
  rows: string[],
  rawSpawns: Array<{ x: number; tilesUp: number }>,
  spawnX: number,
  theme: Theme,
): Array<{ x: number; tilesUp: number }> {
  const needed = lateStageEnemyQuota(world, stage, spec.secret === true) - rawSpawns.length;
  if (needed <= 0) {
    return [];
  }
  const fightX = spec.boss ?? spec.mini ?? spec.width;
  const minX = 10;
  const mapWidth = rows[0]?.length ?? spec.width;
  const bossX = spec.boss ?? spec.mini;
  const variant = spec.arenaVariant ?? arenaVariantFor(stage, spec.secret === true);
  const arenaCap =
    bossX !== undefined ? getArenaLayout(bossX, theme, mapWidth, variant).gateX - 3 : fightX - 12;
  const maxX = Math.max(minX + 8, Math.min(fightX - 12, arenaCap));
  const taken = new Set<number>();
  occupy(taken, spawnX, 4);
  for (const spawn of rawSpawns) {
    taken.add(spawn.x);
  }
  for (const trap of spec.traps ?? []) {
    occupy(taken, trap, 2);
  }
  const ground = groundSpawnCandidates(rows, minX, maxX);
  const air = ledgeSpawnCandidates(rows, minX, maxX);
  const extras: Array<{ x: number; tilesUp: number }> = [];
  for (const spacing of [EXTRA_ENEMY_SPACING, EXTRA_ENEMY_SPACING_FALLBACK]) {
    while (extras.length < needed) {
      const index = extras.length;
      const desired = minX + ((index + 1) / (needed + 1)) * (maxX - minX);
      const preferAir = index % 3 === 2;
      const primary = preferAir ? air : ground;
      const fallback = preferAir ? ground : air;
      const picked =
        nearestOpenSpawn(primary, desired, taken, spacing) ??
        nearestOpenSpawn(fallback, desired, taken, spacing);
      if (!picked) {
        break;
      }
      extras.push(picked);
      taken.add(picked.x);
    }
  }
  return extras;
}

export function buildCourse(spec: CourseSpec, theme: Theme = 'grass'): string[] {
  const fightX = spec.boss ?? spec.mini;
  const variant = spec.arenaVariant ?? arenaVariantFor(spec.boss !== undefined ? 4 : 1, spec.secret === true);
  const grid = new Grid(paddedArenaWidth(spec.width, fightX, variant));
  const playerX = spec.playerX ?? 3;
  grid.put(playerX, GROUND_Y - 1, 'P');

  for (const [x, w] of spec.pits ?? []) {
    grid.pit(x, w);
  }
  for (const [x, w] of spec.lava ?? []) {
    grid.lava(x, w);
  }
  for (const [x, w, tilesHigh] of spec.hills ?? []) {
    grid.hill(x, w, tilesHigh);
  }
  for (const [x, tilesHigh] of spec.walls ?? []) {
    grid.wall(x, tilesHigh);
  }
  for (const stair of spec.stairs ?? []) {
    grid.stairs(stair[0], stair[1], stair[2] ?? 1);
  }
  for (const [x, tilesUp, w] of spec.solids ?? []) {
    grid.plat(x, rowAboveGround(tilesUp), w, false);
  }
  for (const [x, tilesUp, w] of spec.plats ?? []) {
    grid.plat(x, rowAboveGround(tilesUp), w, true);
  }
  for (const [x, tilesUp, w] of spec.bricks ?? []) {
    grid.plat(x, rowAboveGround(tilesUp), w, false, 'b');
  }
  for (const [x, w] of spec.hangs ?? []) {
    grid.hang(x, w);
  }
  grid.openSealedColumns();
  for (const x of spec.enemies ?? []) {
    grid.put(x, GROUND_Y - 1, 'e');
  }
  for (const [x, tilesUp] of spec.airEnemies ?? []) {
    grid.put(x, rowAboveGround(tilesUp) - 1, 'e');
  }
  if (fightX !== undefined) {
    stampArena(grid, fightX, theme, variant);
  }
  if (spec.mini !== undefined) {
    grid.put(spec.mini, GROUND_Y - 1, 'm');
  }
  if (spec.boss !== undefined) {
    grid.put(spec.boss, GROUND_Y - 1, 'B');
  }
  return grid.lines();
}

function occupy(blocked: Set<number>, x: number, radius: number): void {
  for (let i = x - radius; i <= x + radius; i += 1) {
    blocked.add(i);
  }
}

function occupyTrapThreats(
  blocked: Set<number>,
  trapXs: readonly number[],
  theme: Theme,
  width: number,
): void {
  const kind = hazardForTheme(theme);
  const facing = hazardFacing(kind);
  for (const trapX of trapXs) {
    occupy(blocked, trapX, 1);
    for (let x = 0; x < width; x += 1) {
      if (hazardThreatensTile(kind, trapX, x, facing)) {
        blocked.add(x);
      }
    }
  }
}

function isSolidPuzzle(kind: PuzzleKind): boolean {
  switch (kind) {
    case 'ice-wall':
    case 'sand-wall':
    case 'shadow-wall':
    case 'moss-curtain':
    case 'driftwood-wall':
    case 'blackout-gate':
      return true;
    case 'vine-bed':
    case 'down-current':
      return false;
    default: {
      const neverKind: never = kind;
      return neverKind;
    }
  }
}

function isWalkColumn(rows: string[], x: number): boolean {
  const ground = rows[GROUND_Y]?.[x];
  const above = rows[GROUND_Y - 1]?.[x];
  return (ground === '#' || ground === 'G' || ground === 'W' || ground === NOCLIP_CELL) && above === '.';
}

function stampCell(rows: string[], x: number, y: number, ch: string): void {
  const row = rows[y];
  if (row === undefined || x < 0 || x >= row.length) {
    return;
  }
  rows[y] = `${row.slice(0, x)}${ch}${row.slice(x + 1)}`;
}

/** Inclusive-start, exclusive-end spans of floor the player can walk without jumping. */
export function walkableSpans(rows: string[]): Array<{ start: number; end: number }> {
  const width = rows[0]?.length ?? 0;
  const spans: Array<{ start: number; end: number }> = [];
  let start = -1;
  for (let x = 0; x < width; x += 1) {
    if (isWalkColumn(rows, x)) {
      if (start < 0) {
        start = x;
      }
    } else if (start >= 0) {
      spans.push({ start, end: x });
      start = -1;
    }
  }
  if (start >= 0) {
    spans.push({ start, end: width });
  }
  return spans;
}

function zoneClear(blocked: ReadonlySet<number>, x: number, width: number): boolean {
  for (let i = 0; i < width; i += 1) {
    if (blocked.has(x + i)) {
      return false;
    }
  }
  return true;
}

function bestNoJumpPlacement(
  desired: number,
  blocked: ReadonlySet<number>,
  width: number,
  runup: number,
  spans: Array<{ start: number; end: number }>,
): { x: number; width: number } | undefined {
  let best: { x: number; width: number; dist: number } | undefined;
  for (const span of spans) {
    const innerStart = span.start + runup;
    const innerEnd = span.end - runup;
    if (innerEnd - innerStart < width) {
      continue;
    }
    for (let x = innerStart; x <= innerEnd - width; x += 1) {
      if (!zoneClear(blocked, x, width)) {
        continue;
      }
      const center = x + (width - 1) / 2;
      const dist = Math.abs(center - desired);
      if (!best || dist < best.dist) {
        best = { x, width, dist };
      }
    }
  }
  return best ? { x: best.x, width: best.width } : undefined;
}

/** Place a no-jump field on solid ground near `desired`, leaving jump run-up on both sides. */
export function placeNoJumpZone(
  rows: string[],
  desired: number,
  blocked: ReadonlySet<number> = new Set(),
  width = NO_JUMP_ZONE_WIDTH,
  runup = NO_JUMP_ZONE_RUNUP,
): { x: number; width: number } | undefined {
  const spans = walkableSpans(rows);
  for (let w = width; w >= 5; w -= 1) {
    const placed = bestNoJumpPlacement(desired, blocked, w, runup, spans);
    if (placed) {
      return placed;
    }
  }
  return bestNoJumpPlacement(desired, blocked, 4, 1, spans);
}

function safeFloorX(rows: string[], desired: number, blocked: ReadonlySet<number> = new Set()): number {
  const width = rows[0]?.length ?? 1;
  const find = (respectBlocked: boolean): number | undefined => {
    for (let radius = 0; radius < width; radius += 1) {
      const candidates = radius === 0 ? [desired] : [desired - radius, desired + radius];
      for (const candidate of candidates) {
        if (candidate < 2 || candidate >= width - 2) {
          continue;
        }
        if (respectBlocked && blocked.has(candidate)) {
          continue;
        }
        const ground = rows[GROUND_Y]?.[candidate];
        const above = rows[GROUND_Y - 1]?.[candidate];
        if ((ground === '#' || ground === '@' || ground === 'G' || ground === 'W') && above === '.') {
          return candidate;
        }
      }
    }
    return undefined;
  };
  return find(true) ?? find(false) ?? 3;
}

const CHECKPOINT_GAP_TILES = 20;

function placeCourseCheckpoints(
  rows: string[],
  spec: CourseSpec,
  stage: number,
  blocked: Set<number>,
): CoursePickup[] {
  const fightX = spec.boss ?? spec.mini ?? spec.width;
  const playableEnd = Math.max(24, Math.min(spec.width - 8, fightX - 10));
  const placed: CoursePickup[] = [];
  let minX = 8;
  for (const fraction of checkpointFractionsForStage(stage, spec.secret === true)) {
    const desired = Math.max(minX, Math.floor(playableEnd * fraction));
    const x = safeFloorX(rows, desired, blocked);
    occupy(blocked, x, 1);
    placed.push({ x, tilesUp: 0 });
    minX = x + CHECKPOINT_GAP_TILES;
  }
  return placed;
}

function assignEnemyKinds(world: number, stage: number, count: number, edition: Edition): EnemyKind[] {
  const roster = enemiesForWorld(world, edition);
  const walkers = roster.filter((kind) => enemyRole(kind) === 'movement');
  const ranged = roster.find((kind) => enemyRole(kind) === 'ranged');
  const walking = walkers.length > 0 ? walkers : [roster[0]];
  const available = stage === 1 || ranged === undefined ? walking : [...walking, ranged];
  return Array.from({ length: count }, (_, index) => available[index % available.length] ?? walking[0]);
}

function assignSafeEnemyKinds(
  world: number,
  stage: number,
  spawns: Array<{ x: number }>,
  originXs: number[],
  edition: Edition,
): EnemyKind[] {
  const movement = enemiesForWorld(world, edition)[0];
  const assigned = assignEnemyKinds(world, stage, spawns.length, edition);
  const threatens = (tileX: number, kind: EnemyKind): boolean =>
    originXs.some((origin) => enemyThreatensTile(kind, tileX, origin));

  for (let index = 0; index < assigned.length; index += 1) {
    const kind = assigned[index];
    const spawnX = spawns[index]?.x;
    if (kind === undefined || spawnX === undefined || !threatens(spawnX, kind)) {
      continue;
    }
    const swapAt = assigned.findIndex(
      (candidateKind, candidateIndex) =>
        candidateIndex !== index &&
        enemyRole(candidateKind) === 'movement' &&
        !threatens(spawns[candidateIndex]?.x ?? 0, kind),
    );
    if (swapAt >= 0) {
      assigned[index] = assigned[swapAt] ?? movement;
      assigned[swapAt] = kind;
      continue;
    }
    assigned[index] = movement;
  }

  for (const needed of new Set(assignEnemyKinds(world, stage, 3, edition))) {
    if (assigned.includes(needed)) {
      continue;
    }
    let best = -1;
    let bestDist = -1;
    for (let index = 0; index < assigned.length; index += 1) {
      const spawnX = spawns[index]?.x ?? 0;
      if (enemyRole(assigned[index] ?? movement) !== 'movement' || threatens(spawnX, needed)) {
        continue;
      }
      const dist = Math.min(...originXs.map((origin) => Math.abs(spawnX - origin)));
      if (dist > bestDist) {
        bestDist = dist;
        best = index;
      }
    }
    if (best >= 0) {
      assigned[best] = needed;
    }
  }
  return assigned;
}

function airCellOpen(rows: readonly string[], x: number, tilesUp: number): boolean {
  const row = GROUND_Y - 1 - tilesUp;
  if (row < 1 || row >= GROUND_Y) {
    return false;
  }
  const cell = rows[row]?.[x];
  return cell === '.' || cell === 'P';
}

function swoopBatSpawns(
  rows: readonly string[],
  width: number,
  spawnX: number,
  checkpointXs: readonly number[],
  fightX: number,
): EnemySpawn[] {
  const limit = Math.min(width - 4, fightX - 6);
  const bats: EnemySpawn[] = [];
  for (let x = 16; x < limit; x += 18) {
    if (Math.abs(x - spawnX) <= 8) {
      continue;
    }
    if (checkpointXs.some((checkpoint) => Math.abs(x - checkpoint) <= 4)) {
      continue;
    }
    const tilesUp = [4, 3, 5, 2].find((height) => airCellOpen(rows, x, height));
    if (tilesUp === undefined) {
      continue;
    }
    bats.push({ x, tilesUp, kind: 'swoop-bat' });
  }
  if (bats.length > 0) {
    return bats;
  }
  const fallback = Math.min(Math.max(spawnX + 12, 16), Math.max(16, limit - 1));
  const tilesUp = [4, 3, 5, 2].find((height) => airCellOpen(rows, fallback, height)) ?? 4;
  return [{ x: fallback, tilesUp, kind: 'swoop-bat' }];
}

function nutcrackerSpawns(
  rows: readonly string[],
  width: number,
  spawnX: number,
  checkpointXs: readonly number[],
  fightX: number,
  blocked: ReadonlySet<number>,
): EnemySpawn[] {
  const limit = Math.min(width - 4, fightX - 6);
  const used = new Set(blocked);
  const spawned: EnemySpawn[] = [];
  for (let desired = 22; desired < limit; desired += 26) {
    if (Math.abs(desired - spawnX) <= 8) {
      continue;
    }
    if (checkpointXs.some((checkpoint) => Math.abs(desired - checkpoint) <= 4)) {
      continue;
    }
    const x = safeFloorX(rows as string[], desired, used);
    if (x < 12 || x >= limit) {
      continue;
    }
    if (Math.abs(x - spawnX) <= 6) {
      continue;
    }
    if (checkpointXs.some((checkpoint) => Math.abs(x - checkpoint) <= 3)) {
      continue;
    }
    if (spawned.some((spawn) => Math.abs(spawn.x - x) < 8)) {
      continue;
    }
    occupy(used, x, 2);
    spawned.push({ x, tilesUp: 0, kind: 'nutcracker' });
  }
  return spawned;
}

export function compileCourse(
  world: number,
  stage: number,
  spec: CourseSpec,
  theme: Theme,
  edition: Edition = 'current',
): CompiledCourse {
  const groundEnemyX = spec.enemies ?? [];
  const airEnemyPositions = spec.airEnemies ?? [];
  const trapXs = spec.traps ?? [];
  const extraHills = extraHillsForTraps(theme, trapXs, spec.hills ?? []);
  const hills = [...(spec.hills ?? []), ...extraHills];
  const secret = spec.secret === true;
  const arenaVariant = arenaVariantFor(stage, secret);
  const rows = buildCourse({ ...spec, hills, enemies: [], airEnemies: [], arenaVariant }, theme);
  const rawSpawns = [
    ...groundEnemyX.map((x) => ({ x, tilesUp: 0 })),
    ...airEnemyPositions.map(([x, tilesUp]) => ({ x, tilesUp })),
  ];
  const spawnX = spec.playerX ?? 3;
  rawSpawns.push(...topUpLateStageEnemies(world, stage, { ...spec, arenaVariant }, rows, rawSpawns, spawnX, theme));
  const blocked = new Set<number>();
  occupy(blocked, spawnX, 3);
  for (const spawn of rawSpawns) {
    if (spawn.tilesUp === 0) {
      occupy(blocked, spawn.x, 2);
    }
  }
  occupyTrapThreats(blocked, trapXs, theme, spec.width);
  let noclipTile: number | undefined;
  if (spec.noclipTile !== undefined && edition !== 'classic') {
    noclipTile = safeFloorX(rows, spec.noclipTile, blocked);
    stampCell(rows, noclipTile, GROUND_Y, NOCLIP_CELL);
    occupy(blocked, noclipTile, 2);
  }
  const checkpoints = placeCourseCheckpoints(rows, spec, stage, blocked);
  const originXs = [spawnX, ...checkpoints.map((checkpoint) => checkpoint.x)];
  const kinds = assignSafeEnemyKinds(world, stage, rawSpawns, originXs, edition);
  const enemies = rawSpawns.map((spawn, index) => ({
    ...spawn,
    kind: kinds[index] ?? enemiesForWorld(world, edition)[0],
  }));
  if (edition === 'current' && isHalloween()) {
    const fightX = spec.boss ?? spec.mini ?? spec.width;
    enemies.push(
      ...swoopBatSpawns(
        rows,
        spec.width,
        spawnX,
        checkpoints.map((checkpoint) => checkpoint.x),
        fightX,
      ),
    );
  }
  const featureBlocked = new Set(blocked);
  for (const checkpoint of checkpoints) {
    occupy(featureBlocked, checkpoint.x, 1);
  }
  const collectibleA = safeFloorX(rows, Math.floor(spec.width * 0.23), featureBlocked);
  occupy(featureBlocked, collectibleA, 1);
  const collectibleB = safeFloorX(rows, Math.floor(spec.width * 0.51), featureBlocked);
  occupy(featureBlocked, collectibleB, 1);
  const collectibleC = safeFloorX(rows, Math.floor(spec.width * 0.76), featureBlocked);
  occupy(featureBlocked, collectibleC, 1);
  const shieldX = safeFloorX(rows, Math.floor(spec.width * 0.68), featureBlocked);
  occupy(featureBlocked, shieldX, 1);
  const puzzleKind = puzzleForTheme(theme);
  const puzzleBlocked = new Set(blocked);
  if (isSolidPuzzle(puzzleKind) || puzzleKind === 'down-current') {
    for (const checkpoint of checkpoints) {
      occupy(puzzleBlocked, checkpoint.x, 1);
    }
  }
  const puzzleCount = secret ? 4 : stage === 4 ? 1 : stage;
  const puzzles = Array.from({ length: puzzleCount }, (_, index) => {
    const desired = Math.floor(spec.width * ((index + 1) / (puzzleCount + 1)));
    if (puzzleKind === 'down-current') {
      const placed = placeNoJumpZone(rows, desired, puzzleBlocked);
      const x = placed?.x ?? safeFloorX(rows, desired, puzzleBlocked);
      const width = placed?.width ?? 1;
      for (let i = 0; i < width; i += 1) {
        puzzleBlocked.add(x + i);
      }
      return { x, kind: puzzleKind, height: Math.min(4, 1 + Math.max(stage, secret ? 4 : 0)), width };
    }
    const x = safeFloorX(rows, desired, puzzleBlocked);
    occupy(puzzleBlocked, x, 1);
    return { x, kind: puzzleKind, height: Math.min(4, 1 + Math.max(stage, secret ? 4 : 0)), width: 1 };
  });
  if (edition === 'current' && isChristmas() && theme === 'snow') {
    const nutBlocked = new Set(blocked);
    for (const puzzle of puzzles) {
      for (let i = 0; i < puzzle.width; i += 1) {
        occupy(nutBlocked, puzzle.x + i, 1);
      }
    }
    const fightX = spec.boss ?? spec.mini ?? spec.width;
    enemies.push(
      ...nutcrackerSpawns(
        rows,
        spec.width,
        spawnX,
        checkpoints.map((checkpoint) => checkpoint.x),
        fightX,
        nutBlocked,
      ),
    );
  }
  const kind = hazardForTheme(theme);
  const traps: TerrainHazardSpawn[] = trapXs.map((x) => ({
    x,
    kind,
    mount: hazardMount(kind),
    facing: hazardFacing(kind),
    tilesHigh: hillHeightAt(hills, x),
  }));
  const movers: MoverSpawn[] = (spec.movers ?? []).map((mover) => ({
    ...mover,
    phase: mover.phase ?? 0,
    oneWay: mover.oneWay ?? false,
  }));
  return {
    rows,
    enemies,
    movers,
    traps,
    checkpoints,
    collectibles: [
      { x: collectibleA, tilesUp: 2 },
      { x: collectibleB, tilesUp: stage >= 2 || secret ? 3 : 2 },
      { x: collectibleC, tilesUp: stage >= 3 || secret ? 4 : 2 },
    ],
    shield: { x: shieldX, tilesUp: 1 },
    special: specialForTheme(theme),
    puzzles,
    miniVariant: secret || stage >= 4 ? undefined : (stage as MiniBossVariant),
    secretPortal: spec.secretPortal,
    secret,
    noclipTile,
    arenaVariant,
  };
}

/** Floor kept clear on each side of a chase pit so flags never sit on the lip. */
const CHASE_PIT_MARGIN = 2;

/**
 * Compile the Level 0 chase. No puzzles, enemies, pickups, or arena: just floor,
 * obstacles the stalker can leap, and the pits it can be lured into.
 */
export function compileChaseCourse(spec: ChaseCourseSpec, theme: Theme): CompiledCourse {
  const pits = [...(spec.pits ?? []), ...spec.trapPits, spec.voidPit];
  const rows = buildCourse(
    { ...spec, pits, enemies: [], airEnemies: [], traps: [], mini: undefined, boss: undefined },
    theme,
  );
  const blocked = new Set<number>();
  occupy(blocked, spec.playerX ?? 3, 3);
  occupy(blocked, spec.console, 3);
  for (const [x, w] of pits) {
    for (let i = x - CHASE_PIT_MARGIN; i < x + w + CHASE_PIT_MARGIN; i += 1) {
      blocked.add(i);
    }
  }
  const checkpoints = placeCourseCheckpoints(rows, { ...spec, secret: true }, 0, blocked);
  return {
    rows,
    enemies: [],
    movers: [],
    traps: [],
    checkpoints,
    collectibles: [],
    shield: undefined,
    special: specialForTheme(theme),
    puzzles: [],
    miniVariant: undefined,
    secret: true,
    chase: { trapPits: spec.trapPits, voidPit: spec.voidPit, console: spec.console },
    arenaVariant: 1,
  };
}

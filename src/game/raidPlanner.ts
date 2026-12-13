// The rivals' war council: which island attacks, how many men it sends against the player's army, what it comes for,
// and which buildings its bands go for once ashore.
import { BUILDINGS, CONQUEST_MAX_GAP, CONQUEST_MIN_STAGE, RAID, RAID_SIZE, RAID_START_STAGE, RIVAL, type AttackKind } from './defs';
import { difficulty } from './difficulty';
import type { Game } from './game';
import { crossings, landingSites, type Site } from './raidSites';
import type { Rival } from './rivals';
import { costEntries, type Building } from './types';

export interface RaidPlan {
  rival: Rival;
  kind: AttackKind;
  byLand: boolean;
  sites: Site[];
  /** Raiders in each band, and the strength of each. */
  band: number;
  strength: number;
}

/** The next attack, if a rival is able (none under the player's siege): the one with a score to settle (`avenger`) goes first. */
export function planRaid(game: Game, avenger?: number): RaidPlan | null {
  if (!difficulty.spec.raids) return null;
  const besieged = (r: Rival) => game.expeditions.besieging(r);
  const pay = avenger === undefined ? null : game.rivals.list[avenger];
  const rival = pay && !pay.annexed && !besieged(pay) && pay.stage >= RAID_START_STAGE ? pay : game.rivals.raider(RAID_START_STAGE, besieged);
  if (!rival || !RAID_SIZE[rival.stage].raiders) return null;
  const strength = rival.strength;
  const raiders = raidSize(game, rival, strength);
  if (raiders < 1) return null;
  const byLand = rival.bordering;
  const fronts = Math.max(RAID_SIZE[rival.stage].fronts, Math.ceil(raiders / RAID.bandSize));
  const sites = byLand ? crossings(rival, fronts) : landingSites(game, fronts, rival);
  if (!sites.length) return null;
  return { rival, kind: chooseKind(game, rival), byLand, sites, band: Math.max(1, Math.round(raiders / sites.length)), strength };
}

/**
 * Raiders enough to match the difficulty's share of the player's whole army (those away on an expedition too:
 * a raid that finds them gone meets little resistance), never fewer than the rival's usual raid nor more than it can muster:
 * its raiders are the hoplites of its barracks.
 */
function raidSize(game: Game, rival: Rival, strength: number) {
  const spec = difficulty.spec;
  const army = game.hoplites();
  const power = (army.count + game.expeditions.away) * army.strength;
  const usual = RAID_SIZE[rival.stage].raiders * spec.raidSize;
  const most = RIVAL.maxRaiders[rival.stage] * spec.raidSize;
  return Math.floor(Math.min(rival.garrison, most, Math.max(usual, (spec.threat * power) / strength)));
}

/** What the rival comes for, as the difficulty weighs it; only a strong rival tries to conquer. */
function chooseKind(game: Game, rival: Rival): AttackKind {
  const w = { ...difficulty.spec.attacks };
  if (rival.stage < CONQUEST_MIN_STAGE || rival.stage < game.stage - CONQUEST_MAX_GAP || game.tribute.current) w.conquest = 0;
  let roll = Math.random() * (w.raid + w.destroy + w.conquest);
  for (const k of ['raid', 'destroy', 'conquest'] as const) if ((roll -= w[k]) < 0) return k;
  return 'raid';
}

/** What a building cost to put up: what the raiders most like to burn. */
function worth(b: Building) {
  return costEntries(BUILDINGS[b.type].cost).reduce((n, [, v]) => n + v, 0);
}

/** The building a band would most like to burn from (x, y): the costliest, weighed against the walk (never the Agora, nor the Great Temple: not even raiders dare). */
export function burnTarget(game: Game, x: number, y: number): Building | null {
  let best: Building | null = null;
  let bestScore = -Infinity;
  for (const b of game.buildings) {
    if (b.type === 'hall' || b.wonder) continue;
    const score = worth(b) / (1 + Math.hypot(b.x - x, b.y - y) * RAID.burnReach);
    if (score > bestScore) [best, bestScore] = [b, score];
  }
  return best;
}

/** The store nearest (x, y), where a band goes to pillage: a storehouse, or the Agora. */
export function lootTarget(game: Game, x: number, y: number): Building | null {
  let best: Building | null = null;
  let bestDist = Infinity;
  for (const b of game.buildings) {
    const d = Math.hypot(b.x - x, b.y - y);
    if (BUILDINGS[b.type].depot && d < bestDist) [best, bestDist] = [b, d];
  }
  return best;
}

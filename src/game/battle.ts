// Hoplites against a raiding band: how they are shared among the bands, and the blows each side lands in a fight or a chase.
import { RAID } from './defs';
import type { RaidFront } from './raids';

/** Raiders slain and hoplites' lives lost (fractions are the wounded) in one step. */
export interface Blows {
  slain: number;
  wounds: number;
}

/** A band still on the island, holding its ground or running for its ship. */
export const onFoot = (f: RaidFront) => f.phase === 'ashore' || f.phase === 'retreating';

/** Every raider of the band fell: its ship sails home empty. */
export function wipeOut(f: RaidFront) {
  f.raiders = 0;
  f.phase = 'sailing';
}

/** The hoplites still standing split evenly among the bands still on foot; the larger bands get any left over. */
export function deployHoplites(fronts: RaidFront[], hoplites: number) {
  const fighting = fronts.filter((f) => onFoot(f) && f.raiders > 0).sort((a, b) => b.raiders - a.raiders);
  for (const f of fronts) f.defenders = 0;
  const k = fighting.length;
  fighting.forEach((f, i) => (f.defenders = Math.floor(hoplites / k) + (i < hoplites % k ? 1 : 0)));
}

/** Only the front ranks of each side can strike: both lose men in proportion to the strength of the other's front. */
export function fight(f: RaidFront, strength: number, foeStrength: number, dt: number): Blows {
  const hit = RAID.killRate * dt;
  const theirs = Math.min(f.raiders, RAID.frontage) * foeStrength;
  return { slain: strike(f, strength, hit), wounds: Math.min(f.defenders, theirs * hit) };
}

/** Raiders on the run do not turn to fight: the hoplites who catch them strike without loss, though less often. */
export function pursue(f: RaidFront, strength: number, dt: number): Blows {
  return { slain: strike(f, strength, RAID.killRate * RAID.pursuit * dt), wounds: 0 };
}

function strike(f: RaidFront, strength: number, hit: number) {
  const before = f.raiders;
  f.raiders = Math.max(0, f.raiders - Math.min(f.defenders, RAID.frontage) * strength * hit);
  return before - f.raiders;
}

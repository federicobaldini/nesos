// The messages of an enemy attack: the warning when it is sighted and the report when it leaves.
import { RAID, TRIBUTE, type AttackKind } from './defs';
import type { RaidState } from './raids';

export function sightedText(name: string, kind: AttackKind, byLand: boolean, bands: number) {
  const aim = kind === 'conquest' ? 'to take your agora' : kind === 'destroy' ? 'to burn your island' : 'to plunder your stores';
  if (byLand) return `An army from ${name} marches on the border ${aim}! It crosses in ${RAID.warning} seconds.`;
  const where = bands > 1 ? `${bands} ships` : 'A ship';
  return `Black sails from ${name}! ${where} of raiders come ${aim}, landing in ${RAID.warning} seconds.`;
}

/** What the raid cost the island, and its rival (named `name`) when few of its raiders came home. */
export function raidReport(s: RaidState, name: string, stage: number, losses: number): { text: string; kind: 'good' | 'error' } {
  const fell = s.fallen ? ` ${s.fallen} hoplite${s.fallen > 1 ? 's' : ''} fell in battle.` : '';
  const cost = losses >= 1 ? ` None of them made it back: ${name} will take a long time to recover.` : losses >= 0.5 ? ` Few made it back to ${name}.` : '';
  if (s.conquered) {
    const rate = TRIBUTE.paid[stage];
    return { text: `The army of ${name} took your agora: you must pay ${rate} drachmae a second for ${TRIBUTE.paidTime / 60} minutes. Win an attack against ${name} to throw it off.${fell}`, kind: 'error' };
  }
  const back = s.byLand ? 'back across the border' : 'back into the sea';
  if (s.burned === 0 && s.stolen + s.gold < 1) return { text: `The ${s.kind === 'conquest' ? 'army' : 'raiders'} from ${name} were driven ${back}!${cost}${fell}`, kind: 'good' };
  const loot = [s.stolen >= 1 ? `${Math.round(s.stolen)} goods` : '', s.gold >= 1 ? `${Math.round(s.gold)} drachmae` : ''].filter(Boolean).join(' and ');
  const fires = s.burned ? `${loot ? ', and ' : ''}burned ${s.burned} building${s.burned > 1 ? 's' : ''}` : '';
  return { text: `The raiders ${s.byLand ? 'marched' : 'sailed'} back to ${name}${loot ? ` with ${loot}` : ''}${fires}.${cost}${fell}`, kind: 'error' };
}

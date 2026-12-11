// Boons of the gods: offerings at the Sanctuary, the boons granted, and the rules of the game they bend.
import { BOON, BOONS, BUILDINGS, GODS, ROAD_COST, type BoonDef, type BoonId, type BuildingId, type Cost } from './defs';
import { BoonEvents, under } from './boonEvents';
import { layoutBonuses } from './boonLayout';
import type { Game } from './game';
import type { RaidFront } from './raids';
import { costEntries, type Building, type GameEvent } from './types';

export interface BoonSave {
  granted: BoonId[];
  /** Stage whose first attack the Aegis already turned back. */
  aegisStage?: number;
}

const FOLD_OUTPUT: Cost = { ...BUILDINGS.fold.produces, wine: BOON.goatsWine };

export class Boons {
  readonly granted = new Set<BoonId>();
  readonly events: BoonEvents;
  private aegisStage = -1;
  private layout = new Map<number, number>();
  /** Map revision and boon count the layout bonuses were worked out for. */
  private layoutKey = '';

  constructor(
    private game: Game,
    private notify: (e: GameEvent) => void,
  ) {
    this.events = new BoonEvents(game, (id) => this.has(id), notify);
  }

  has(id: BoonId) {
    return this.granted.has(id);
  }

  load(save: BoonSave | undefined) {
    for (const id of save?.granted ?? []) if (BOONS.some((b) => b.id === id)) this.granted.add(id);
    this.aegisStage = save?.aegisStage ?? -1;
  }
  toSave(): BoonSave {
    return { granted: [...this.granted], ...(this.aegisStage >= 0 ? { aegisStage: this.aegisStage } : {}) };
  }

  tick(dt: number) {
    this.events.tick(dt);
  }

  // ---------- offerings ----------
  /** A Sanctuary with its priestess at work: without one the gods hear no prayers. */
  get altar() {
    return this.game.buildings.some((b) => b.type === 'sanctuary' && b.status === 'ok');
  }

  /** What the gods ask for a boon now: more with every boon already granted. */
  cost(def: BoonDef): Cost {
    const k = BOON.costGrowth ** this.granted.size * this.game.bonuses.offeringCostMult;
    const out: Cost = {};
    for (const [r, v] of costEntries(def.cost)) out[r] = Math.ceil(v * k);
    return out;
  }

  state(def: BoonDef): 'done' | 'available' | 'locked' {
    if (this.has(def.id)) return 'done';
    if (this.game.stage < def.stage) return 'locked';
    if (def.god === 'pandora') return this.godFulfilled() ? 'available' : 'locked';
    const before = BOONS.find((b) => b.god === def.god && b.tier === def.tier - 1);
    return !before || this.has(before.id) ? 'available' : 'locked';
  }

  /** Pandora's jar opens once a god has granted all its boons. */
  private godFulfilled() {
    return GODS.some((g) => g.id !== 'pandora' && BOONS.every((b) => b.god !== g.id || this.has(b.id)));
  }

  offer(id: BoonId): boolean {
    const def = BOONS.find((b) => b.id === id);
    if (!def || this.state(def) !== 'available') return false;
    if (!this.altar) {
      this.notify({ type: 'toast', text: 'Build a Sanctuary and give it a priestess to make offerings.', kind: 'error' });
      return false;
    }
    const cost = this.cost(def);
    if (!this.game.canAfford(cost)) return false;
    this.game.pay(cost);
    this.granted.add(id);
    if (id === 'seabed') this.game.raiseLand();
    this.notify({ type: 'toast', text: `${def.name}: ${def.desc}`, kind: 'good' });
    return true;
  }

  // ---------- costs ----------
  /** Sea-foam: coastal buildings need no marble. */
  buildCost(type: BuildingId, cost: Cost): Cost {
    if (!this.has('seaFoam') || BUILDINGS[type].placement !== 'coast') return cost;
    const out = { ...cost };
    delete out.stone;
    return out;
  }
  get roadCost(): Cost {
    return this.has('sandals') ? BOON.sandalsRoadCost : ROAD_COST;
  }
  get stageCostMult() {
    return this.has('aegis') ? BOON.aegisStageCost : 1;
  }
  /** Share of a building's cost given back on demolishing, and the fee for it. */
  demolishTerms(fee: number) {
    return this.has('salvage') ? { fee: 0, refund: 1 } : { fee, refund: 0.5 };
  }

  // ---------- economy ----------
  /** What a click gathers: now and then a lucky find. */
  clickAmount(base: number) {
    return this.has('obol') && Math.random() < BOON.obol.chance ? base * BOON.obol.mult : base;
  }
  get freeHaul() {
    return this.has('sandals');
  }
  /** Extra land radius around the island at a stage. */
  get extraRadius() {
    return this.has('seabed') ? BOON.seabed.radius : 0;
  }
  /** Share of the citizens who will work. */
  get workShare() {
    return this.has('revel') ? 1 - BOON.revel.idleShare : 1;
  }
  /** Buildings that work with a full crew of bronze automatons: the first linked one of each kind. */
  automatons(linked: Building[]) {
    const out = new Set<Building>();
    if (!this.has('automatons')) return out;
    const seen = new Set<BuildingId>();
    for (const b of linked) {
      if (seen.has(b.type)) continue;
      seen.add(b.type);
      out.add(b);
    }
    return out;
  }
  outputs(type: BuildingId): Cost | undefined {
    return type === 'fold' && this.has('goats') ? FOLD_OUTPUT : BUILDINGS[type].produces;
  }
  stalled(b: Building) {
    return under(this.events.burning, b);
  }
  inspired(b: Building) {
    return under(this.events.inspired, b);
  }

  /** Output multiplier the boons give one producing building. */
  prodMult(b: Building) {
    let m = this.layoutMult(b);
    if (this.inspired(b)) m *= BOON.theatre.mult;
    if (this.has('revel')) m *= BOON.revel.prodMult;
    if (this.has('pandora')) m *= BOON.pandora.prodMult;
    if (b.type === 'foundry' && this.has('forge')) m *= BOON.forge.mult;
    if (b.type === 'fishery' && this.has('seabed')) m *= BOON.seabed.fishMult;
    return m;
  }

  private layoutMult(b: Building) {
    const key = `${this.game.mapRevision}:${this.granted.size}`;
    if (key !== this.layoutKey) {
      this.layout = layoutBonuses(this.game, (id) => this.has(id));
      this.layoutKey = key;
    }
    return this.layout.get(b.id) ?? 1;
  }

  // ---------- raids ----------
  /** The Aegis turns back the first attack of each stage. True if it turned this one back. */
  turnBack() {
    if (!this.has('aegis') || this.aegisStage === this.game.stage) return false;
    this.aegisStage = this.game.stage;
    this.notify({ type: 'toast', text: 'The enemy sails turn back at the flash of the Aegis!', kind: 'good' });
    return true;
  }

  /** Raiders lost on landing: drowned by the kraken, led off by the maenads, crushed by Talos. */
  thinBands(fronts: RaidFront[], bySea: boolean) {
    let lost = 0;
    for (const f of fronts) {
      const before = f.raiders;
      if (bySea && this.has('kraken')) f.raiders *= 1 - BOON.krakenShare;
      if (this.has('maenads')) f.raiders -= this.maenads(f.raiders);
      if (this.has('talos') && this.events.talosAwake) f.raiders -= BOON.talos.crush;
      f.raiders = Math.max(0, Math.round(f.raiders));
      lost += before - f.raiders;
    }
    if (lost > 0) this.notify({ type: 'toast', text: `The gods take ${lost} raider${lost > 1 ? 's' : ''} before the fight.`, kind: 'good' });
  }

  private maenads(raiders: number) {
    const { winePerRaider, maxShare } = BOON.maenads;
    const merry = Math.min(Math.floor(raiders * maxShare), Math.floor(this.game.res.wine / winePerRaider));
    this.game.res.wine -= merry * winePerRaider;
    return merry;
  }

  /** Hermes robs the raiders the hoplites slay. */
  slain(raiders: number) {
    if (this.has('thief')) this.game.res.gold += raiders * BOON.thiefGold;
  }
}


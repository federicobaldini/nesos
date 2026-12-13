// Technology bonuses: what the researched discoveries add up to, recomputed only when a new one is researched.
import { HAUL_FREE_TILES, RESOURCES, TECHS, type BuildingId, type Cost, type ResourceId, type TechEffect } from './defs';

type Match = (e: TechEffect) => number | undefined;

export class TechBonuses {
  private effects: TechEffect[] = [];
  /** How many technologies `effects` was gathered from: discoveries are never lost, so a new count means a new one. */
  private counted = -1;

  /** What the land of the island gives, whatever is researched. */
  private innate: readonly TechEffect[] = [];

  constructor(private techs: ReadonlySet<string>) {}

  setInnate(effects: readonly TechEffect[]) {
    this.innate = effects;
    this.counted = -1;
  }

  private all() {
    if (this.counted !== this.techs.size) {
      this.effects = [...this.innate, ...TECHS.filter((t) => this.techs.has(t.id)).flatMap((t) => t.effects)];
      this.counted = this.techs.size;
    }
    return this.effects;
  }
  /** Product of the multipliers researched technologies give for one kind of effect. */
  private mult(match: Match) {
    let m = 1;
    for (const e of this.all()) m *= match(e) ?? 1;
    return m;
  }
  private sum(match: Match) {
    let n = 0;
    for (const e of this.all()) n += match(e) ?? 0;
    return n;
  }

  prodMult(type: BuildingId) {
    return this.mult((e) => (e.kind === 'allProduction' ? e.mult : e.kind === 'production' && e.building === type ? e.mult : undefined));
  }
  get sellMult() {
    return this.mult((e) => (e.kind === 'sell' ? e.mult : undefined));
  }
  get buyPriceMult() {
    return this.mult((e) => (e.kind === 'buyPrice' ? e.mult : undefined));
  }
  get routeCostMult() {
    return this.mult((e) => (e.kind === 'routeCost' ? e.mult : undefined));
  }
  get clickPower() {
    return this.mult((e) => (e.kind === 'click' ? e.mult : undefined));
  }
  get buildCostMult() {
    return this.mult((e) => (e.kind === 'buildCost' ? e.mult : undefined));
  }
  get foodUseMult() {
    return this.mult((e) => (e.kind === 'foodUse' ? e.mult : undefined));
  }
  get growthMult() {
    return this.mult((e) => (e.kind === 'growth' ? e.mult : undefined));
  }
  get soldierStrength() {
    return this.mult((e) => (e.kind === 'soldierStrength' ? e.mult : undefined));
  }
  get raidLootMult() {
    return this.mult((e) => (e.kind === 'raidLoot' ? e.mult : undefined));
  }
  get raidIntervalMult() {
    return this.mult((e) => (e.kind === 'raidInterval' ? e.mult : undefined));
  }
  /** Multiplies the time the barracks take to send a fresh hoplite into a raid. */
  get reinforceMult() {
    return this.mult((e) => (e.kind === 'reinforce' ? e.mult : undefined));
  }
  get hopliteRestMult() {
    return this.mult((e) => (e.kind === 'hopliteRest' ? e.mult : undefined));
  }
  get fleetSpeed() {
    return this.mult((e) => (e.kind === 'fleetSpeed' ? e.mult : undefined));
  }
  get expeditionLootMult() {
    return this.mult((e) => (e.kind === 'expeditionLoot' ? e.mult : undefined));
  }
  get offeringCostMult() {
    return this.mult((e) => (e.kind === 'offeringCost' ? e.mult : undefined));
  }
  get requestPayMult() {
    return this.mult((e) => (e.kind === 'requestPay' ? e.mult : undefined));
  }
  get rivalOutputMult() {
    return this.mult((e) => (e.kind === 'rivalOutput' ? e.mult : undefined));
  }
  /** Value of one unit of a good in drachmae: trade partners pay and ask multiples of it. */
  price(r: ResourceId) {
    return RESOURCES[r].price * this.mult((e) => (e.kind === 'price' && e.res === r ? e.mult : undefined));
  }
  /** Goods a building makes beside its own. */
  byproducts(type: BuildingId): Cost {
    const out: Cost = {};
    for (const e of this.all()) if (e.kind === 'byproduct' && e.building === type) out[e.res] = (out[e.res] ?? 0) + e.rate;
    return out;
  }
  /** Happiness of every cottage, in percent, whatever stands around it. */
  get mood() {
    return this.sum((e) => (e.kind === 'mood' ? e.add : undefined));
  }
  get moodCap() {
    return this.all().reduce((m, e) => (e.kind === 'moodCap' ? Math.min(m, e.max) : m), 100);
  }
  /** How much more buildings make in a fully happy town. */
  get happyOutput() {
    return this.sum((e) => (e.kind === 'happyOutput' ? e.max : undefined));
  }
  /** Output multiplier of a crop with a different one beside it. */
  companionMult(type: BuildingId) {
    return this.mult((e) => (e.kind === 'companions' && e.building === type ? e.mult : undefined));
  }
  get sandFarms() {
    return this.all().some((e) => e.kind === 'sandFarms');
  }
  get feastLastsMult() {
    return this.mult((e) => (e.kind === 'feast' ? e.lasts : undefined));
  }
  get feastRestMult() {
    return this.mult((e) => (e.kind === 'feast' ? e.rest : undefined));
  }
  get wonderSpeed() {
    return this.mult((e) => (e.kind === 'wonderSpeed' ? e.mult : undefined));
  }
  get haulFreeTiles() {
    return HAUL_FREE_TILES + this.sum((e) => (e.kind === 'haulFree' ? e.add : undefined));
  }
  get housingBonus() {
    return this.sum((e) => (e.kind === 'housing' ? e.add : undefined));
  }
  get transportTier() {
    return this.all().reduce((t, e) => (e.kind === 'transport' ? Math.max(t, e.tier) : t), 0);
  }
}

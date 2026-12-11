// One simulation step: feed and grow the population, staff buildings, run production, and sell at the harbors.
import {
  BEACON_SELL_MULT,
  BUILDINGS,
  EDIBLES,
  FOOD_PER_POP,
  MAX_ADJACENT_NODES,
  POP_GROWTH,
  RESOURCE_IDS,
  RESOURCES,
  type ResourceId,
} from './defs';
import type { Game } from './game';
import { costEntries, crewMult, zeroRes, type Building } from './types';

/** Below this share of its inputs a workshop counts as starved. */
const STARVED = 0.05;
/** How fast the HUD's per-second rates follow the real ones. */
const RATE_SMOOTHING = 1.5;

type Flow = Record<ResourceId, number>;

export function simulate(game: Game, dt: number) {
  if (dt <= 0) return;
  const flow = zeroRes();
  feed(game, dt, flow);
  // hungry people work at half speed
  const morale = 0.5 + 0.5 * game.fed;
  game.workersFree = staff(game);
  game.network.refreshHaul();
  const beacon = game.buildings.some((b) => b.type === 'lighthouse' && b.status === 'ok');
  let sellCap = 0;
  for (const b of game.buildings) sellCap += runBuilding(game, b, morale, beacon, dt, flow);
  sell(game, sellCap * dt, dt, flow);
  const k = Math.min(1, dt * RATE_SMOOTHING);
  for (const r of RESOURCE_IDS) game.rates[r] += (flow[r] - game.rates[r]) * k;
}

/** Feed the population; it grows only while everyone has eaten. */
function feed(game: Game, dt: number, flow: Flow) {
  const need = game.pop * FOOD_PER_POP * game.bonuses.foodUseMult * dt;
  const eaten = eat(game, need, flow, dt);
  game.fed = need > 0 ? eaten / need : 1;
  const cap = game.popCap();
  const growth = POP_GROWTH * game.bonuses.growthMult;
  if (game.fed > 0.99) game.pop = Math.min(cap, game.pop + growth * dt);
  if (game.pop > cap) game.pop = cap;
}

/** Eat from every edible good in proportion to its stock, so a varied pantry drains evenly. Returns the amount eaten. */
function eat(game: Game, need: number, flow: Flow, dt: number) {
  const stock = game.foodStock();
  if (stock <= 0 || need <= 0) return 0;
  const share = Math.min(1, need / stock);
  for (const r of EDIBLES) {
    const used = game.res[r] * share;
    game.res[r] -= used;
    flow[r] -= used / dt;
  }
  return Math.min(need, stock);
}

/** First one worker each, in building order, then fill them up to capacity. Returns the idle citizens. */
function staff(game: Game) {
  let free = Math.floor(game.pop + 1e-6);
  for (const b of game.buildings) b.assigned = 0;
  const linked = game.buildings.filter((b) => BUILDINGS[b.type].workers > 0 && !b.paused && game.isLinked(b));
  for (const b of linked) {
    if (free <= 0) break;
    b.assigned = 1;
    free--;
  }
  for (const b of linked) {
    const more = Math.min(free, BUILDINGS[b.type].workers - b.assigned);
    if (more <= 0) continue;
    b.assigned += more;
    free -= more;
  }
  return free;
}

/** Why a building is not working at all this step, if it isn't. */
function idleStatus(game: Game, b: Building) {
  if (!game.isLinked(b)) return 'noRoad';
  if (b.paused) return 'paused';
  if (BUILDINGS[b.type].workers > 0 && b.assigned === 0) return 'noWorkers';
  return null;
}

/** Run one building: use its inputs, make its outputs. Returns the goods per second it can sell. */
function runBuilding(game: Game, b: Building, morale: number, beacon: boolean, dt: number, flow: Flow) {
  const def = BUILDINGS[b.type];
  if (def.decor) return 0;
  const idle = idleStatus(game, b);
  if (idle) {
    b.status = idle;
    b.eff = 0;
    return 0;
  }
  let mult = morale * crewMult(def, b.assigned);
  if (def.workers > 0 && !def.depot) mult *= 1 - game.haulLoss(b);
  if (def.needsAdjacent) mult *= Math.min(MAX_ADJACENT_NODES, game.adjacentNodes(b.x, b.y, def.needsAdjacent));
  if (def.produces) mult *= game.bonuses.prodMult(b.type);
  if (def.sells && beacon) mult *= BEACON_SELL_MULT;
  const ratio = def.consumes ? consume(game, def.consumes, mult, dt, flow) : 1;
  for (const [r, rate] of costEntries(def.produces ?? {})) {
    const made = rate * mult * dt * ratio;
    game.res[r] += made;
    flow[r] += made / dt;
  }
  b.eff = mult * ratio;
  b.status = def.needsAdjacent && mult === 0 ? 'noNodes' : def.consumes && ratio < STARVED ? 'noInput' : 'ok';
  return def.sells ? def.sells * mult * game.bonuses.sellMult : 0;
}

/** Take a workshop's inputs; returns the share of them that was available (0-1). */
function consume(game: Game, inputs: Partial<Flow>, mult: number, dt: number, flow: Flow) {
  let ratio = 1;
  for (const [r, rate] of costEntries(inputs)) {
    const want = rate * mult * dt;
    if (want > 0) ratio = Math.min(ratio, game.res[r] / want);
  }
  ratio = Math.max(0, Math.min(1, ratio));
  for (const [r, rate] of costEntries(inputs)) {
    const used = rate * mult * dt * ratio;
    game.res[r] -= used;
    flow[r] -= used / dt;
  }
  return ratio;
}

/** Harbors ship the most valuable selected goods first, up to their capacity. */
function sell(game: Game, budget: number, dt: number, flow: Flow) {
  const order = RESOURCE_IDS.filter((r) => game.sell[r] && RESOURCES[r].price > 0).sort((a, b) => game.bonuses.price(b) - game.bonuses.price(a));
  for (const r of order) {
    if (budget <= 0) break;
    const amt = Math.min(budget, game.res[r]);
    if (amt <= 0) continue;
    game.res[r] -= amt;
    budget -= amt;
    const gold = amt * game.bonuses.price(r);
    game.res.gold += gold;
    flow[r] -= amt / dt;
    flow.gold += gold / dt;
  }
}

// One simulation step of a town, the player's or a rival's: feed and grow the population, staff buildings, run production, and trade at the harbors.
import {
  BEACON_SELL_MULT,
  BUILDINGS,
  CROPS,
  EDIBLES,
  FEAST,
  FOOD_PER_POP,
  MAX_ADJACENT_NODES,
  POP_GROWTH,
  RESOURCE_IDS,
  type ResourceId,
} from './defs';
import { foodStock, hasCompanion, haulLoss, outputsOf, popCap, type Town } from './town';
import { costEntries, crewMult, zeroRes, type Building } from './types';
import { isResting } from './wonder';

/** Below this share of its inputs a workshop counts as starved. */
const STARVED = 0.05;
/** How fast the HUD's per-second rates follow the real ones. */
const RATE_SMOOTHING = 1.5;

type Flow = Record<ResourceId, number>;

export function simulate(game: Town, dt: number) {
  if (dt <= 0) return;
  const flow = zeroRes();
  game.happiness.tick(dt);
  feed(game, dt, flow);
  // hungry people work at half speed
  const morale = 0.5 + 0.5 * game.fed;
  game.workersFree = staff(game);
  game.network.refreshHaul();
  const beacon = game.buildings.some((b) => b.type === 'lighthouse' && b.status === 'ok');
  let sellCap = 0;
  for (const b of game.buildings) sellCap += runBuilding(game, b, morale, beacon, dt, flow);
  game.trade.step(sellCap * dt, dt, flow);
  const k = Math.min(1, dt * RATE_SMOOTHING);
  for (const r of RESOURCE_IDS) game.rates[r] += (flow[r] - game.rates[r]) * k;
}

/** Feed the population; it grows only while everyone has eaten, faster in happy cottages. */
function feed(game: Town, dt: number, flow: Flow) {
  const need = game.pop * FOOD_PER_POP * game.bonuses.foodUseMult * dt;
  const eaten = eat(game, need, flow, dt);
  game.fed = need > 0 ? eaten / need : 1;
  const cap = popCap(game);
  const growth = POP_GROWTH * game.bonuses.growthMult * game.happiness.growthMult;
  if (game.fed > 0.99) game.pop = Math.min(cap, game.pop + growth * dt);
  if (game.pop > cap) game.pop = cap;
}

/** Eat from every edible good in proportion to its stock, so a varied pantry drains evenly. Returns the amount eaten. */
function eat(game: Town, need: number, flow: Flow, dt: number) {
  const stock = foodStock(game);
  if (stock <= 0 || need <= 0) return 0;
  const share = Math.min(1, need / stock);
  for (const r of EDIBLES) {
    const used = game.res[r] * share;
    game.res[r] -= used;
    flow[r] -= used / dt;
  }
  return Math.min(need, stock);
}

/** The Great Temple's builders first, then one worker each in building order, then fill them up to capacity. Returns the idle citizens. */
function staff(game: Town) {
  let free = Math.floor(game.pop * game.boons.workShare + 1e-6);
  for (const b of game.buildings) b.assigned = 0;
  const all = game.buildings.filter((b) => BUILDINGS[b.type].workers > 0 && !b.paused && !isResting(b) && game.isLinked(b));
  const automatons = game.boons.automatons(all);
  for (const b of automatons) b.assigned = BUILDINGS[b.type].workers;
  const linked = all.filter((b) => !automatons.has(b));
  for (const b of linked.filter((b) => b.wonder)) {
    b.assigned = Math.min(free, BUILDINGS[b.type].workers);
    free -= b.assigned;
  }
  for (const b of linked) {
    if (free <= 0) break;
    if (b.assigned) continue;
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

/** Why a building is not working at all this step, if it isn't ('ok' when it has nothing to do). */
function idleStatus(game: Town, b: Building) {
  if (!game.isLinked(b)) return 'noRoad';
  if (b.paused) return 'paused';
  if (isResting(b)) return 'ok';
  if (BUILDINGS[b.type].workers > 0 && b.assigned === 0) return 'noWorkers';
  if (game.boons.stalled(b)) return 'fire';
  return null;
}

/** Run one building: use its inputs, make its outputs. Returns the goods per second it can ship. */
function runBuilding(game: Town, b: Building, morale: number, beacon: boolean, dt: number, flow: Flow) {
  const def = BUILDINGS[b.type];
  if (def.decor) return 0;
  const idle = idleStatus(game, b);
  if (idle) {
    b.status = idle;
    b.eff = 0;
    return 0;
  }
  let mult = morale * crewMult(def, b.assigned);
  if (def.workers > 0 && !def.depot && !b.wonder) mult *= 1 - haulLoss(game, b);
  if (def.needsAdjacent) mult *= Math.min(MAX_ADJACENT_NODES, game.adjacentNodes(b.x, b.y, def.needsAdjacent));
  if (def.produces) mult *= game.bonuses.prodMult(b.type) * game.boons.prodMult(b) * (1 + game.bonuses.happyOutput * game.happiness.value);
  if (CROPS.has(b.type) && hasCompanion(game, b)) mult *= game.bonuses.companionMult(b.type);
  if ((def.produces || b.wonder) && game.feasting) mult *= FEAST.prodMult;
  if (def.sells && beacon) mult *= BEACON_SELL_MULT;
  const ratio = def.consumes ? consume(game, def.consumes, mult, dt, flow) : 1;
  for (const [r, rate] of costEntries(outputsOf(game, b.type))) {
    const made = rate * mult * dt * ratio;
    game.res[r] += made;
    flow[r] += made / dt;
  }
  b.eff = mult * ratio;
  b.status = def.needsAdjacent && mult === 0 ? 'noNodes' : def.consumes && ratio < STARVED ? 'noInput' : 'ok';
  return def.sells ? def.sells * mult * game.bonuses.sellMult : 0;
}

/** Take a workshop's inputs; returns the share of them that was available (0-1). */
function consume(game: Town, inputs: Partial<Flow>, mult: number, dt: number, flow: Flow) {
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

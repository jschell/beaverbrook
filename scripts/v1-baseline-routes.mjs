import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import {
  freshHabitat, habitatMove, habitatAction, loadHabitat, PATCHES, homeStatus,
} from '../playtest/habitat-rules.mjs';
import { LODGE, SITES } from '../playtest/explore-rules.mjs';
import { MEADOW_DAM, siteForecast } from '../playtest/founding-rules.mjs';
import { makeDamPlan, previewDam } from '../playtest/dam-placement.mjs';
import { floodStatus } from '../playtest/flood-rules.mjs';
import { mudWithinReach } from '../playtest/founding-rules.mjs';

export const DT = 0.05;
const sourceById = id => PATCHES.find(p => p.id === id);
const crossings = [{ x: -4, z: 0 }, { x: -4, z: -7 }];
const homePoint = (id) => id === 'lodge' ? LODGE : SITES.find(p => p.id === id);
const routePoints = (home, source) => {
  if (home === 'bend' && source.id === 'aspen') return [{ x: 6, z: 8 }, { x: 4, z: 4 }, { x: 4, z: -4 }, source];
  if (home === 'bend') return [{ x: 4, z: 8 }, { x: 0, z: 4 }, ...crossings, source];
  if (home === 'meadow') return [{ x: -4, z: -4 }, { x: -4, z: -7 }, source];
  return source.id === 'willow' ? [source] : [...crossings, source];
};

// These are explicit, validator-checked starting fixtures. They isolate recurring
// travel from the one-time construction journey; all measured locomotion and
// harvest/delivery actions after fixture creation use the real rules.
export function routeFixture(home, weatherDay, meadowTarget = 0) {
  let state = freshHabitat({ flexible: true, construction: true });
  state.day = weatherDay;
  if (home === 'lodge') {
    state.entrance = 1;
  } else {
    const site = state.founding.sites[home];
    site.stage = 2;
    state.founding.home = home;
    state.founding.movedDay = 1;
    if (home === 'bend') site.dug = 1;
    if (home === 'meadow') {
      for (let x = -6; x <= 4; x++) state.explored[x + ',-3'] = true;
      const plan = makeDamPlan(state, MEADOW_DAM.a, MEADOW_DAM.b, meadowTarget);
      if (plan.error) throw new Error(`Authored meadow plan failed: ${plan.error}`);
      const preview = previewDam(state, plan.dam);
      state = preview.state;
      // Account for the validator-checked completed dam and shelter costs.
      state.ledger.woodHarvested = preview.woodNeeded + 4;
      state.ledger.woodUsed = preview.woodNeeded + 4;
      state.mudBanks.near -= preview.mudNeeded + 2;
      state.ledger.mudGathered = preview.mudNeeded + 2;
      state.ledger.mudUsed = preview.mudNeeded + 2;
    } else {
      state.ledger.woodHarvested = 4;
      state.ledger.woodUsed = 4;
      state.mudBanks.near -= 2;
      state.ledger.mudGathered = 2;
      state.ledger.mudUsed = 2;
    }
  }
  const p = homePoint(home);
  state.x = home === 'lodge' ? -7 : home === 'meadow' ? p.x - 0.6 : home === 'bend' ? p.x + 1.5 : p.x;
  state.z = home === 'lodge' ? 4 : home === 'meadow' ? p.z + 2 : home === 'bend' ? p.z - 0.5 : p.z + 2.2;
  const checked = loadHabitat(JSON.stringify(state));
  if (!checked) throw new Error(`Invalid ${home} fixture at day ${weatherDay}`);
  return checked;
}

function distance(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }
function moveTo(state, target, trace, crossingTrial) {
  const before = { walking: state.walking, swimming: state.swimming, distance: state.distance };
  let steps = 0;
  while (distance(state, target) > 0.48 && steps < 12000) {
    const dx = target.x - state.x, dz = target.z - state.z;
    const prior = state;
    state = habitatMove(state, { x: dx, z: dz }, DT, crossingTrial ? { crossingTrial: true } : undefined);
    if (state === prior || (state.x === prior.x && state.z === prior.z)) {
      throw new Error(`Blocked route at (${state.x.toFixed(2)}, ${state.z.toFixed(2)}) toward ${target.x},${target.z}`);
    }
    trace.steps += 1;
    if (state.cargo) trace.ladenSteps += 1;
    steps += 1;
  }
  if (steps >= 12000) throw new Error('Route step limit reached');
  trace.walking += state.walking - before.walking;
  trace.swimming += state.swimming - before.swimming;
  return state;
}

function action(state, id) {
  const result = habitatAction(state, id);
  if (result.state === state) throw new Error(`${id} blocked: ${result.message}`);
  return result.state;
}

export function runTrace(home, day, target = 0, sourceId = 'alder', { crossingTrial = false } = {}) {
  let state = routeFixture(home, day, target);
  const source = sourceById(sourceId);
  const trace = { home, day, target, sourcePatch: source.id, sourceStockAtStart: state.patches[source.id].stock, crossingTrial,
    steps: 0, ladenSteps: 0, walking: 0, swimming: 0 };
  const start = { x: state.x, z: state.z };
  const out = routePoints(home, source);
  const outlook = floodStatus(state), homeNow = homeStatus(state);
  trace.homeDepth = Number(homeNow.depth.toFixed(3));
  trace.homeProtected = homeNow.protected;
  trace.homeFlooded = outlook.flooded;
  trace.peakClearance = outlook.peakClearance;
  for (const point of out) state = moveTo(state, point, trace, crossingTrial);
  state = action(state, 'fell');
  const pile = state.loose.find(p => p.wood > 0 && p.food > 0);
  if (!pile) throw new Error('Felling did not produce a mixed load');
  state = moveTo(state, pile, trace, crossingTrial);
  state = action(state, 'pickup');
  const ladenStart = { walking: state.walking, swimming: state.swimming };
  const back = home === 'bend' && source.id === 'aspen'
    ? [{ x: 4, z: -4 }, { x: 4, z: 4 }, { x: 6, z: 8 }, { x: 10, z: 8 }]
    : home === 'bend'
    ? [{ x: -7, z: -9 }, { x: -7, z: -6 }, { x: -4, z: -6 }, { x: -4, z: 0 }, { x: 0, z: 4 }, { x: 4, z: 8 }, { x: 10, z: 8 }]
    : home === 'meadow' ? [{ x: -4, z: -9 }, { x: -2, z: -8 }, { x: -2, z: -5 }, { x: -4, z: -4 }, { x: -4, z: -5 }, { x: -6, z: -5 }, { x: -8, z: -5 }]
    : source.id === 'willow' ? [] : [{ x: -7, z: -9 }, { x: -7, z: -6 }, { x: -4, z: -6 }, { x: -4, z: 0 }];
  for (const point of back) state = moveTo(state, point, trace, crossingTrial);
  state = moveTo(state, start, trace, crossingTrial);
  trace.ladenDistance = Number(((state.walking - ladenStart.walking) + (state.swimming - ladenStart.swimming)).toFixed(2));
  state = action(state, home === 'lodge' ? 'store' : 'siteDeposit');
  const deliveredEffort = state.effort;
  trace.foodAfterDelivery = state.food;
  state = action(state, 'rest');
  trace.totalDistance = Number((trace.walking + trace.swimming).toFixed(2));
  trace.walkSeconds = Number((trace.steps * DT).toFixed(2));
  trace.walking = Number(trace.walking.toFixed(2));
  trace.swimming = Number(trace.swimming.toFixed(2));
  trace.foodAfterRest = state.food;
  trace.sourceStockAfter = state.patches[source.id].stock;
  trace.mudWithinReachAfter = mudWithinReach(state);
  trace.effortUsed = deliveredEffort;
  trace.nextDay = state.day;
  trace.validAfter = Boolean(loadHabitat(JSON.stringify(state)));
  if (!trace.validAfter) throw new Error('Trace result failed save validation');
  return trace;
}

export function runCrossingProbe(target, crossingTrial) {
  const state = routeFixture('meadow', 1, target);
  state.x = 0; state.z = -4;
  if (!loadHabitat(JSON.stringify(state))) throw new Error(`Invalid seeded crossing probe for target ${target}`);
  const start = { x: state.x, z: state.z }, end = { x: 0, z: -1.5 };
  let current = state, steps = 0, blocked = false;
  while (Math.hypot(current.x - end.x, current.z - end.z) > 0.48 && steps < 200) {
    const next = habitatMove(current, { x: end.x - current.x, z: end.z - current.z }, DT,
      crossingTrial ? { crossingTrial: true } : undefined);
    if (next.x === current.x && next.z === current.z) { blocked = true; break; }
    current = next; steps++;
  }
  return { target, crossingTrial, from: start, to: end, actual: { x: current.x, z: current.z },
    steps, blocked, reached: Math.hypot(current.x - end.x, current.z - end.z) <= 0.48,
    validAfter: Boolean(loadHabitat(JSON.stringify(current))) };
}

export function runMatrix({ crossingTrial = false } = {}) {
  const rows = [];
  const measure = (home, day, target = 0, sourceId = 'alder', routeClass = 'matched-alder') => {
    try { rows.push({ status: 'completed', routeClass, ...runTrace(home, day, target, sourceId, { crossingTrial }) }); }
    catch (error) { rows.push({ status: 'blocked', routeClass, home, day, target, sourcePatch: sourceId, reason: String(error.message || error),
      advantage: 'not established; route was not completed' }); }
  };
  for (const day of [1, 4, 8]) {
    measure('lodge', day);
    measure('meadow', day, 1);
    measure('meadow', day, 2);
    measure('bend', day);
    measure('lodge', day, 0, 'willow', 'closest-stocked-source');
    measure('meadow', day, 1, 'alder', 'closest-stocked-source');
    measure('bend', day, 0, 'aspen', 'closest-stocked-source');
  }
  const forecast = siteForecast(freshHabitat({ flexible: true, construction: true }), 'meadow');
  return { fixedStepSeconds: DT, fixedSteps: true, route: 'home → food patch → same home', rows,
    crossingProbes: [1, 2].flatMap(target => [runCrossingProbe(target, false), runCrossingProbe(target, true)]),
    oneTimeSetup: { lodge: { wood: 0, mud: 0, effort: 3, action: 'entrance' },
      meadowLow: forecast[1] && { damWood: forecast[1].wood, damMud: forecast[1].mud, damEffort: forecast[1].work, shelterWood: 4, shelterMud: 2, shelterEffort: 2 },
      meadowMedium: forecast[2] && { damWood: forecast[2].wood, damMud: forecast[2].mud, damEffort: forecast[2].work, shelterWood: 4, shelterMud: 2, shelterEffort: 2 },
      bend: { dig: { wood: 0, mud: 0, effort: 3, action: 'siteDig' }, shelter: { wood: 4, mud: 2, effort: 2 } } },
    breakEven: { timeTrips: null, reason: 'The one-time route construction trip was not measured.',
      materialTrips: null, materialReason: 'Recurring harvest and regrowth are not a resource-cost comparator.' },
    limits: ['Seeded, validator-checked completed-home fixtures isolate recurring trips.',
      'Each completed trace uses real habitatMove at 0.05 s and habitatAction for felling, pickup, delivery, and rest.',
      'No route teleporting; blocked traces stay blocked and cannot support an advantage claim.',
      'Crossing probes are separate seeded movement checks across the meadow line; the trial option is off in route measurements.',
      'Low/peak comparisons are point-in-time authored water states.',
      'Not a construction replay, player study, or claim of enjoyment.'] };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const crossingTrial = process.argv.includes('--crossing-trial');
  const result = runMatrix({ crossingTrial });
  const name = crossingTrial ? 'G3-ROUTE-CROSSING-TRIAL.json' : 'V1-ROUTE-BASELINE.json';
  const out = resolve(dirname(fileURLToPath(import.meta.url)), '../playtest/' + name);
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, JSON.stringify(result, null, 2) + '\n');
  console.log(`Wrote ${result.rows.length} fixed-step traces to ${out}`);
}

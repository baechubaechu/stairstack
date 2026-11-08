// The drop order: which member the crane brings next. It is drawn, not fixed — a weighted draw
// from the members the run has opened so far (ORDER_TIERS), so a run starts on plain members and
// the tricky ones come in as the climber gets higher.
//
// A member's type is settled the moment it joins the queue, never when it reaches the hook: the
// queue shows QUEUE_AHEAD members ahead, and what the player has been shown coming must be what
// comes. So a tier opened now first shows up at the far end of the queue.
//
// When a tier opens, its members each come once straight away (a debut), so the player meets
// every new material soon after earning it — and its first-time tip with it — instead of
// whenever the draw happens to land on it.
import { MEMBER_BY_ID, ORDER_OPENING, ORDER_SEED, ORDER_TIERS, QUEUE_AHEAD } from "./constants";

// A small seeded generator (mulberry32): the same seed gives the same draws, so a run's order
// depends only on how it is played.
function nextRandom(state) {
  state.orderRng = (state.orderRng + 0x6d2b79f5) >>> 0;
  let t = state.orderRng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// A fresh order for a new run: nothing queued, only the first tier open.
export function resetOrder(state, seed = ORDER_SEED) {
  state.order = [];
  state.orderRng = seed >>> 0;
  state.tiers = 0;
  state.debuts = [];
}

// Open every tier the climber's best height has reached, lining up its members' debuts.
function openTiers(state) {
  while (state.tiers < ORDER_TIERS.length && state.best >= ORDER_TIERS[state.tiers].at) {
    if (state.tiers > 0) state.debuts.push(...Object.keys(ORDER_TIERS[state.tiers].members));
    state.tiers += 1;
  }
}

// One weighted draw from everything open. The same member twice running is drawn again once, so
// runs of one member are rare without being impossible.
function draw(state) {
  const pool = [];
  let total = 0;
  for (let i = 0; i < state.tiers; i++) {
    for (const [id, w] of Object.entries(ORDER_TIERS[i].members)) {
      pool.push([id, w]);
      total += w;
    }
  }
  const pick = () => {
    let r = nextRandom(state) * total;
    for (const [id, w] of pool) {
      r -= w;
      if (r < 0) return id;
    }
    return pool[pool.length - 1][0];
  };
  const last = state.order[state.order.length - 1];
  const id = pick();
  return id === last ? pick() : id;
}

// The id of the next member to join the queue.
function nextId(state) {
  const n = state.order.length;
  if (n < ORDER_OPENING.length) return ORDER_OPENING[n];
  openTiers(state);
  if (state.debuts.length) return state.debuts.shift();
  return draw(state);
}

// Keep the queue full: the member on the hook and QUEUE_AHEAD after it.
export function fillOrder(state) {
  while (state.order.length < state.dropped + QUEUE_AHEAD + 1) state.order.push(nextId(state));
}

// The ids from the member on the hook onward: the hook's first, then the ones waiting.
export function queueIds(state) {
  fillOrder(state);
  return state.order.slice(state.dropped, state.dropped + QUEUE_AHEAD + 1);
}

// The type of the member `ahead` places after the one on the hook (0 is the hook's).
export function orderType(state, ahead = 0) {
  fillOrder(state);
  return MEMBER_BY_ID[state.order[state.dropped + ahead]];
}

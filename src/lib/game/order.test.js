import { describe, expect, it } from "vitest";
import { ORDER_OPENING, ORDER_TIERS, QUEUE_AHEAD } from "./constants";
import { fillOrder, queueIds, resetOrder } from "./order";

function freshState() {
  const state = { dropped: 0, best: 0 };
  resetOrder(state);
  return state;
}

// Drop `n` members at the state's current best height, and return the ids that came. Like the
// engine, the queue is topped up the moment a member leaves the hook.
function dropMany(state, n) {
  const came = [];
  fillOrder(state);
  for (let i = 0; i < n; i++) {
    came.push(state.order[state.dropped]);
    state.dropped += 1;
    fillOrder(state);
  }
  return came;
}

const tierIds = (upTo) => new Set(ORDER_TIERS.slice(0, upTo + 1).flatMap((t) => Object.keys(t.members)));

describe("drop order", () => {
  it("opens with the fixed opening, then draws only first-tier members while the climber is low", () => {
    const state = freshState();
    const came = dropMany(state, 200);
    expect(came.slice(0, ORDER_OPENING.length)).toEqual(ORDER_OPENING);
    const easy = tierIds(0);
    for (const id of came) expect(easy.has(id)).toBe(true);
    // and every first-tier member does come
    expect(new Set(came)).toEqual(easy);
  });

  it("is the same for the same climb", () => {
    const a = freshState();
    const b = freshState();
    expect(dropMany(a, 50)).toEqual(dropMany(b, 50));
  });

  it("opens a tier at its height, debuts each new member once, then draws them all", () => {
    const state = freshState();
    dropMany(state, 10);
    state.best = ORDER_TIERS[1].at;
    // the queue already holds QUEUE_AHEAD + 1 members settled before the tier opened
    const came = dropMany(state, QUEUE_AHEAD + 1 + 2);
    const debuts = came.slice(QUEUE_AHEAD + 1);
    expect(debuts).toEqual(Object.keys(ORDER_TIERS[1].members));
    for (const id of came.slice(0, QUEUE_AHEAD + 1)) expect(tierIds(0).has(id)).toBe(true);
    const later = new Set(dropMany(state, 300));
    expect(later).toEqual(tierIds(1));
  });

  it("never changes a member once the queue has shown it", () => {
    const state = freshState();
    dropMany(state, 5);
    const shown = queueIds(state);
    state.best = 99; // every tier opens at once
    expect(queueIds(state)).toEqual(shown);
    state.dropped += 1;
    expect(queueIds(state).slice(0, QUEUE_AHEAD)).toEqual(shown.slice(1));
  });

  it("opens every tier the climber has passed at once, debuts in tier order", () => {
    const state = freshState();
    dropMany(state, 5);
    state.best = 99;
    const came = dropMany(state, QUEUE_AHEAD + 1 + 5);
    expect(came.slice(QUEUE_AHEAD + 1)).toEqual(ORDER_TIERS.slice(1).flatMap((t) => Object.keys(t.members)));
  });
});

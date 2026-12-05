// Rival cranes: a dev-only trial of the battle idea (stairstack-roblox: docs/design-ko.md). Each rival picks a
// spot near the worker, shows it for a moment, then lets a member go from the top of the window —
// a step for the worker if it lands well, a blow on the head if they stand under it. They are off
// unless turned on (`setBots`), so an ordinary run, and the engine snapshot, never meet them.
//
// The draws are seeded like the drop order, so the engine stays deterministic with rivals on too.
import { BOT_EVERY, BOT_MEMBERS, BOT_REACH, BOT_SEED, BOT_WARN, FACES, MEMBER_BY_ID } from "./constants";
import { clearOf } from "./drop";
import { addMember, footprint, releaseY, snapAxis, topUnder } from "./world";

function nextRandom(bots) {
  bots.rng = (bots.rng + 0x6d2b79f5) >>> 0;
  let t = bots.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const between = (bots, [a, b]) => a + (b - a) * nextRandom(bots);

// `count` rival cranes, each first waiting a different while so they don't all strike together.
export function resetBots(state, count = 0) {
  const bots = { rng: BOT_SEED >>> 0, cranes: [] };
  for (let i = 0; i < count; i++) bots.cranes.push({ wait: between(bots, BOT_EVERY) * (1 + i * 0.5), target: null });
  state.bots = bots;
}

export const botsOn = (state) => Boolean(state.bots && state.bots.cranes.length);

// A spot near the worker: within BOT_REACH of them along the face being read, anywhere across
// the plan's depth (the drone camera has no near or far, so depth doesn't matter to the worker),
// snapped to the grid like the player's own drops.
function pickTarget(g, bots) {
  const type = MEMBER_BY_ID[BOT_MEMBERS[Math.floor(nextRandom(bots) * BOT_MEMBERS.length)]];
  const quarter = nextRandom(bots) < 0.5 ? 0 : 1;
  const { fx, fz } = footprint(type, quarter);
  const f = FACES[g.state.face];
  const along = f.sign * (g.character.x + (nextRandom(bots) * 2 - 1) * BOT_REACH);
  const across = (nextRandom(bots) * 2 - 1) * 4;
  const [x, z] = f.axis === "x" ? [along, across] : [across, along];
  return { type, yaw: quarter * (Math.PI / 2), x: snapAxis(x, fx), z: snapAxis(z, fz), warn: BOT_WARN };
}

// Each rival's clock: wait, aim (shown for BOT_WARN), drop. They hold still while the guide holds
// the run, like the lava.
export function stepBots(g, dt) {
  const { state } = g;
  if (!botsOn(state) || state.lavaHeld) return;
  const bots = state.bots;
  for (const crane of bots.cranes) {
    if (crane.target) {
      crane.target.warn -= dt;
      if (crane.target.warn > 0) continue;
      const { type, x, z, yaw } = crane.target;
      const y = clearOf(g, type, x, releaseY(g) + type.h / 2, z, yaw);
      addMember(g, type, x, y, z, { x: 0, y: yaw, z: 0 });
      crane.target = null;
      crane.wait = between(bots, BOT_EVERY);
    } else {
      crane.wait -= dt;
      if (crane.wait <= 0) crane.target = pickTarget(g, bots);
    }
  }
}

// Where each rival is about to drop, for the views: the member, its spot, the height it will let
// go from and roughly where it will land, and how far the warning has run (0 → 1).
export function botTargets(g) {
  const { state } = g;
  if (!botsOn(state)) return [];
  const top = releaseY(g);
  return state.bots.cranes
    .filter((c) => c.target)
    .map(({ target: t }) => ({
      type: t.type,
      x: t.x,
      z: t.z,
      yaw: t.yaw,
      y: top + t.type.h / 2,
      landing: topUnder(g, t.x, t.z, t.type, top) + t.type.h / 2,
      progress: 1 - Math.max(0, t.warn) / BOT_WARN,
    }));
}

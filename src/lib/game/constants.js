// STAIRSTACK — world constants and member catalogue.

// Site materials in model colours: bright, fully opaque, each read as what it is — birch
// plywood, pale glass, fired brick, galvanised pipe and grey structural steel.
// Every member is measured in plan cells (CELL): width and depth are whole cells, heights whole
// quarter-metres, so members butt up against each other and stack flush.
//
// `w` × `h` × `d` is the member's bounding box — what snaps to the grid, what the queue shows,
// how high it stands. A member that is not a plain box lists its `parts`: boxes in the member's
// own frame, each `{ x, y, z }` (its centre's offset from the member's centre) and
// `{ hx, hy, hz }` (its half sizes), all inside the bounding box. Without `parts` a member is one
// box filling it. `material` names an entry of MATERIALS.
export const MEMBER_TYPES = [
  // a bundle of plywood sheets, strapped for lifting
  { id: "plywood", label: "Plywood", w: 2.5, h: 0.25, d: 1.5, color: 0xd9ad6c, hex: "#d9ad6c", material: "timber" },
  // a crate of glass panes, lowered flat
  { id: "glass", label: "Glass", w: 3.5, h: 0.25, d: 1.0, color: 0x8fc3c9, hex: "#8fc3c9", material: "glass" },
  // a pallet stacked with bricks
  { id: "bricks", label: "Bricks", w: 1.5, h: 1.0, d: 1.5, color: 0xbf5b3f, hex: "#bf5b3f", material: "masonry" },
  // a bundle of steel pipes, strapped together
  { id: "pipes", label: "Pipes", w: 2.0, h: 0.5, d: 1.0, color: 0x9aa7ae, hex: "#9aa7ae", material: "pipes" },
  // a steel H beam lying on its flange: top and bottom flanges and the web between them, so seen
  // end on it is an H
  {
    id: "hbeam", label: "H beam", w: 4.0, h: 0.5, d: 0.5, color: 0x5f6f7c, hex: "#5f6f7c", material: "steel",
    parts: [
      { x: 0, y: 0.1875, z: 0, hx: 2.0, hy: 0.0625, hz: 0.25 },
      { x: 0, y: 0, z: 0, hx: 2.0, hy: 0.125, hz: 0.0625 },
      { x: 0, y: -0.1875, z: 0, hx: 2.0, hy: 0.0625, hz: 0.25 },
    ],
  },
  // a pallet of cement bags
  { id: "cement", label: "Cement bags", w: 1.5, h: 0.75, d: 1.5, color: 0xc9bfa8, hex: "#c9bfa8", material: "cement" },
  // a precast concrete stair: a full-length lower step and an upper step on one half
  {
    id: "stairs", label: "Stairs", w: 2.0, h: 1.0, d: 1.0, color: 0xb3aea4, hex: "#b3aea4", material: "concrete",
    parts: [
      { x: 0, y: -0.25, z: 0, hx: 1.0, hy: 0.25, hz: 0.5 },
      { x: 0.5, y: 0.25, z: 0, hx: 0.5, hy: 0.25, hz: 0.5 },
    ],
  },
  // an L of formwork panels: a base and a wall standing at one end — its weight leans that way
  {
    id: "lform", label: "L formwork", w: 1.5, h: 1.0, d: 1.0, color: 0xb4623a, hex: "#b4623a", material: "timber",
    parts: [
      { x: 0, y: -0.375, z: 0, hx: 0.75, hy: 0.125, hz: 0.5 },
      { x: -0.625, y: 0.125, z: 0, hx: 0.125, hy: 0.375, hz: 0.5 },
    ],
  },
  // a ribbed steel deck plate: long, wide and thin
  { id: "deck", label: "Deck plate", w: 4.0, h: 0.25, d: 1.5, color: 0x7c8a97, hex: "#7c8a97", material: "steel" },
  // a scaffold board: the ramp the run opens with (never dropped from the crane)
  { id: "board", label: "Scaffold board", w: 3.5, h: 0.25, d: 1.0, color: 0xc8954f, hex: "#c8954f", material: "timber" },
  // a pipe bundle a heavy member has burst open: the same pipes laid out flat side by side (never
  // dropped from the crane, only made by a landing — see loads.js)
  { id: "pipesFlat", label: "Spread pipes", w: 2.0, h: 0.25, d: 1.5, color: 0x9aa7ae, hex: "#9aa7ae", material: "pipesSpread" },
];

export const MEMBER_BY_ID = Object.fromEntries(MEMBER_TYPES.map((t) => [t.id, t]));

// What a member is made of. The solver sees every material the same way — heavy for its size,
// grippy (a member that tips pivots over an edge rather than sliding off it) and barely bouncing —
// since members locked square against one another stay steady only that way. What differs is
// what the game makes of it:
// - `weight` 1 light · 2 medium · 3 heavy: how fast it sinks and falls (WEIGHT_FALL), and what it
//   does to what it lands on (HEAVY)
// - `fragile`: a heavy member landing on it breaks it — it is gone
// - `spreadsTo`: a heavy member landing on it bursts it open into that member type, lower and wider
// - `slippery`: a climber standing on it hardly slows down
// - `steady`: it never tips — it settles level wherever it lands
const SOLID = { density: 1.4, friction: 1.2, restitution: 0.02 };
export const MATERIALS = {
  standard: { ...SOLID, weight: 2 },
  timber: { ...SOLID, weight: 1 },
  glass: { ...SOLID, weight: 1, fragile: true, slippery: true },
  masonry: { ...SOLID, weight: 3 },
  pipes: { ...SOLID, weight: 2, spreadsTo: "pipesFlat" },
  pipesSpread: { ...SOLID, weight: 2 },
  steel: { ...SOLID, weight: 3 },
  cement: { ...SOLID, weight: 2, steady: true },
  concrete: { ...SOLID, weight: 3 },
};
// The weight from which a landing breaks what is fragile and bursts what is bundled.
export const HEAVY = 3;
// How much faster than the rest a heavy member sinks from the crane and falls once dropped.
export const WEIGHT_FALL = { 1: 1, 2: 1, 3: 1.3 };
// A climber on something slippery speeds up and slows down this much slower than on firm ground.
export const SLIP_ACCEL = 0.45;
export const SLIP_DECEL = 0.15;

export const materialOf = (type) => MATERIALS[type.material] ?? MATERIALS.standard;

// The boxes a member type is made of (see MEMBER_TYPES): its own `parts`, or one box filling its
// bounding box.
export function partsOf(type) {
  return type.parts ?? [{ x: 0, y: 0, z: 0, hx: type.w / 2, hy: type.h / 2, hz: type.d / 2 }];
}

// Where a member type's weight sits in its own frame: the parts' centres, each weighted by its
// volume (a member is all one material). A plain box's is its middle; a stair's leans toward its
// upper step.
export function comOf(type) {
  let v = 0;
  const c = { x: 0, y: 0, z: 0 };
  for (const p of partsOf(type)) {
    const pv = p.hx * p.hy * p.hz;
    v += pv;
    c.x += p.x * pv;
    c.y += p.y * pv;
    c.z += p.z * pv;
  }
  return { x: c.x / v, y: c.y / v, z: c.z / v };
}

// The drop order (see order.js). A run opens on plain, forgiving members and earns the tricky ones
// by climbing: each tier opens once the climber has stood that high (the run's best height), and
// from then on its members are drawn too. The beta's runs reach a median best height of about
// 2 m and a quarter of them pass 5 m, so the first player meets glass and pipes in their first
// minute or so of climbing, not on their second drop.
// `weight` is how often a member is drawn against the others open at the time.
export const ORDER_TIERS = [
  // a slab to step onto, blocks to jump onto, bags that never tip, a stair that climbs itself
  { at: 0, members: { plywood: 3, cement: 2, bricks: 2, stairs: 1.5 } },
  // a wide heavy plate, and the pipe bundle that bursts open under one
  { at: 1.5, members: { deck: 1.5, pipes: 1.5 } },
  // glass that breaks under the heavy ones, and the long beam that breaks it
  { at: 3, members: { glass: 1.5, hbeam: 1.2 } },
  // the L whose weight leans to one side
  { at: 5, members: { lform: 1.2 } },
];
// Every run opens with these, in this order, before the draw starts: the guide's first drop is
// a flat slab the worker can step onto.
export const ORDER_OPENING = ["plywood"];
// The draw is seeded, so a run's order depends only on how it is played (the engine stays
// deterministic, and every player gets the same draw for the same climb).
export const ORDER_SEED = 0x5a1757;
// How many members after the one in play the queue between the two views shows.
export const QUEUE_AHEAD = 3;

export const GROUND_HALF = 6;

// Placement on the plan: the mouse may roam this far from the centre, and each wheel notch turns
// the member this many degrees. The member itself snaps to the CELL grid (see placement() in
// world.js): its edges land on grid lines and its whole footprint stays on the plate.
export const AIM_LIMIT = 6;
export const ROTATE_STEP_DEG = 90;
export const CELL = 0.5;

// Endless survival: the run is scored by how long it lasts, and the floor is giving way.
// The lava surfaces under the floor line, floods the ground first, then climbs the stack.
// Whatever it closes over completely sets hard into basalt — fixed ground the rest of the
// tower keeps standing on — so the race is to build up faster than it rises. Touch the lava
// and the run is over.
// The opening is gentle: the lava holds still for LAVA_DELAY seconds while the first members
// come down, then creeps up slowly and gathers pace — it floods the floor about half a
// minute in, and only becomes the real threat after that.
export const LAVA_START = -1;
export const LAVA_DELAY = 5; // s before the lava starts to rise at all
export const LAVA_SPEED = 0.02; // m/s it rises once it starts
export const LAVA_ACCEL = 0.0012; // m/s² — and it keeps gaining
// The score is two scores added up: time survived, and the best height the climber's feet have
// reached this run — so lasting and climbing both count.
export const SCORE_PER_SECOND = 10; // survival score: a point every tenth of a second
export const SCORE_PER_METRE = 100; // height score: a point per centimetre of best height

// What a swallowed member becomes, and when it can go: basalt deeper than BURY_DEPTH under the
// lava that has also dropped out of the bottom of the elevation window is removed outright —
// it is fixed, so nothing it held up can fall, and nobody can see or reach it any more.
export const STONE = { hex: "#4b4542", color: 0x4b4542 };
export const BURY_DEPTH = 1;

// Members sink in faster the longer a run lasts — AUTO_FALL_SECONDS at the first second,
// down to 1 / FALL_MAX of that once the ramp bottoms out.
export const FALL_RAMP = 0.025; // per second
export const FALL_MAX = 2.5; // × faster at the cap, about a minute in

// Members are released from the very top of the play area — the top of the elevation
// window — so every drop reads as a full fall down onto the stack.
export const DROP_Y = 8.6;

// The elevation window follows the climber up once their feet are more than VIEW_FOLLOW metres
// above the floor, rising by the excess — and members are released that much higher too, so
// they still fall in from the top of the window however high the climb has got.
export const VIEW_FOLLOW = 3.2;
// How far below the floor the elevation window reaches before it has risen at all.
export const VIEW_BOTTOM = -1.1;

// How long an unattended member takes to sink from the release height to the stack:
// it descends on its own at a slow, steady rate, and a click drops it at once instead.
export const AUTO_FALL_SECONDS = 5;

// The elevation turns to the next face over this long — and turns straight back over the
// same time when the climber's place on that face is already taken.
export const TURN_SECONDS = 0.5;

// The climber has to keep pushing into one end of the view for this long before the elevation
// turns: a graze, a slide, or a body shoved into them must never turn the world on its own.
export const EDGE_DWELL = 0.1;

// The line the turn opens on — the furthest the climber can walk before the view changes face.
// The elevation draws it, so the edge that turns the world is seen instead of guessed at.
export const EDGE_LINE = GROUND_HALF - 0.15;

// How long the "that face is already taken" feedback stays up after a turn folds back.
export const BLOCKED_SECONDS = 1.2;

export const CHARACTER = { w: 0.5, h: 0.9 };
// Faster across the board: the climber moves and jumps quicker, and the world pulls
// members down harder, so a drop lands with weight instead of drifting.
export const CHAR_GRAVITY = -25;
export const MOVE_SPEED = 6.3;
export const JUMP_V = 11.2;
export const MEMBER_GRAVITY = -18;
export const SPAWN = { x: -5, y: 0.46 };

// Jump forgiveness. A jump still counts for COYOTE_TIME after the climber's feet leave an edge,
// and a press up to JUMP_BUFFER before landing fires the moment they touch down. Only a fresh
// press jumps — holding the key doesn't bounce the climber along.
export const COYOTE_TIME = 0.1;
export const JUMP_BUFFER = 0.12;
// Jump shape. Letting go early cuts the rise (a tap is a hop, a hold is a full jump); near the
// top of a held jump gravity eases off so the apex hangs a moment; and the fall comes down
// harder than the rise, so a jump reads crisp rather than floaty.
export const JUMP_CUT = 0.45; // share of upward speed kept when the key is released mid-rise
export const APEX_BAND = 1.6; // m/s: below this vertical speed, a held jump is "at the top"
export const APEX_GRAVITY = 0.55; // × gravity while hanging at the top
export const FALL_GRAVITY = 1.45; // × gravity on the way down
export const MAX_FALL = 26; // m/s
// Running ramps up and down instead of snapping: full speed in about a tenth of a second on
// the ground, a little looser in the air so a jump can still be steered.
export const RUN_ACCEL = 60; // m/s² toward the held direction, on the ground
export const RUN_DECEL = 80; // m/s² to a stop with no key held, on the ground
export const AIR_ACCEL = 38;
export const AIR_DECEL = 20;
// Walking into a low ledge steps up onto it without a jump: anything up to STEP_UP above the
// feet (a slab or a plank lying flat), searched in STEP_PROBE increments. Taller members — a
// step on edge, a block — still need a jump.
export const STEP_UP = 0.35;
export const STEP_PROBE = 0.02;

export const PHYS_STEP = 1 / 60;
export const CHAR_STEP = 1 / 120;

// Four-face traversal. Every face reads the same rigid bodies from another side:
// `axis` is the world horizontal the view measures, and `sign` says which way the
// screen's +x runs (looking at the right face from +X, world +Z runs screen-left).
// Walking off one end of a face turns the world to that neighbour — `right` / `left`
// are the faces that end leads to — and enters it from the far side, so holding the
// same direction walks the whole tower instead of spinning on the spot.
//
// The compass is the plan view's: north is −Z (up the plan), east is +X (to its right).
// Each face is the side of the tower you look at from that compass point — the front
// elevation from the SOUTH, the right from the EAST, the back from the NORTH and the
// left from the WEST.
export const COMPASS = { N: "NORTH", E: "EAST", S: "SOUTH", W: "WEST" };

export const FACES = {
  front: { label: "FRONT", compass: "S", axis: "x", sign: 1, right: "right", left: "left" },
  right: { label: "RIGHT", compass: "E", axis: "z", sign: -1, right: "back", left: "front" },
  back: { label: "BACK", compass: "N", axis: "x", sign: -1, right: "left", left: "right" },
  left: { label: "LEFT", compass: "W", axis: "z", sign: 1, right: "front", left: "back" },
};

// Floor slabs (see floors.js): the first storey's underside sits at FLOOR_FIRST, each next one
// FLOOR_STOREY above the top of the last one stood on, each with a FLOOR_GAP-wide strip left
// open along one edge — the only way up past it.
export const FLOOR = { id: "floor", label: "Floor", h: 0.3, color: 0xcfc8bc, hex: "#cfc8bc" };
export const FLOOR_FIRST = 6.5;
export const FLOOR_STOREY = 6;
export const FLOOR_GAP = 2;
// Rival cranes (bots.js), a dev-only trial of the battle idea in stairstack-roblox (docs/design-ko.md): each
// one picks a spot near the worker every BOT_EVERY seconds (a range, drawn per drop), shows where
// for BOT_WARN seconds, then lets a member go from the top of the window. They draw from
// BOT_MEMBERS, never from the player's queue, so the player's order is untouched.
export const BOT_EVERY = [3, 6];
export const BOT_WARN = 1.6;
// How far either side of the worker, along the face being read, a rival aims (metres).
export const BOT_REACH = 2.5;
export const BOT_MEMBERS = ["plywood", "board", "cement", "bricks", "pipes"];
export const BOT_SEED = 0xb07c4a;
// Battle rules (on while rival cranes are): a member coming down on the worker's head no longer
// ends the run — it stuns them for STUN_SECONDS (no control) and knocks them KNOCK_V sideways,
// away from the member, with a little hop. Only the lava kills.
export const STUN_SECONDS = 1.2;
export const KNOCK_V = 7;
export const KNOCK_HOP = 3.5;

// STAIRSTACK engine: exactly ONE Rapier 3D world. Both views read the same rigid
// bodies — the elevation is a projection of them, never a second simulation.
//
// Every module works on one shared game object `g`:
//   RAPIER, world, input       the physics library, its world, and the held keys
//   members, preview           the placed rigid bodies, and where the member in play is aimed
//   character, state, views    the climber, the run's state, and the derived projections
import { BLOCKED_SECONDS, CHAR_STEP, COMPASS, FACES, LAVA_START, MEMBER_BY_ID, PHYS_STEP } from "./constants";
import { queueIds, resetOrder } from "./order";
import { aimOverHead, charStep, createCharacter, headStrike, knock, respawn } from "./climber";
import { botTargets, botsOn, resetBots, stepBots } from "./bots";
import { forecastTip, settle } from "./tipping";
import { applyLoads, effect, removeMember } from "./loads";
import { descend, release, spawnActive } from "./drop";
import { seedFloor, stepFloors, underSlab } from "./floors";
import { advanceRun, buryDeep, petrify, reachHeight, resetRun } from "./survival";
import { advanceTurn, blockedView, turnInfo, turnView } from "./turn";
import { createViews, refresh, viewFor } from "./views";
import { addMember, charWorld, clearMembers, createWorld, placement, towerTop } from "./world";

// The climber's last few seconds, kept so a game over can show how they got there.
const TRAIL_SECONDS = 4;
const TRAIL_EVERY = 0.1;
// How far back the game-over summary looks for "what happened just before".
const LOOKBACK = 3;

function createState() {
  return {
    mode: "menu",
    physSteps: 0, // physics steps taken, so per-frame answers can tell when the world has moved
    trail: [], // [{t, x, feet, face, lava}] every TRAIL_EVERY s, the last TRAIL_SECONDS of them
    death: null, // how the run ended, for the game-over feedback (see gameOver)
    elapsed: 0,
    clock: 0, // the run's counted time: stands still while the guide holds the run
    best: 0, // the highest the climber's feet have been this run
    timeScore: 0,
    heightScore: 0,
    score: 0, // timeScore + heightScore
    lava: LAVA_START,
    cause: null,
    physAcc: 0,
    charAcc: 0,
    active: null,
    face: "front",
    turn: null,
    blockedDir: 0,
    paused: false,
    held: false, // a guide card is up: the run stands still like a pause, with no pause menu
    edgeHold: 0,
    blockedFace: null,
    blockedPulse: 0,
    dropped: 0, // members dropped this run — the hook's member is order[dropped] (see order.js)
    manualDrops: 0,
    autoDropHeld: false,
    floors: 0, // floor slabs stood on this run
    turns: 0, // face turns committed this run (refused ones don't count)
    landings: [], // members that landed this step, for loads.js to judge
    headShield: false, // while on, a member coming down on the worker is caught (the guide)
    caught: 0, // members caught that way this run
    effects: [], // glass shattered and bundles burst lately, for the views to draw
  };
}

export function createEngine(RAPIER, input) {
  const g = {
    RAPIER,
    world: createWorld(RAPIER),
    input,
    members: [],
    preview: { x: -2.5, z: 0, yaw: 0 },
    character: createCharacter(),
    state: createState(),
    views: createViews(),
  };
  const { state, character } = g;
  resetOrder(state);
  // how many rival cranes a run has (dev only, see bots.js); kept across restarts
  let botCount = 0;
  resetBots(state, botCount);

  function seedStarter() {
    // on the grid like everything dropped later; the plank leans from the floor onto the block
    addMember(g, MEMBER_BY_ID.plywood, -3.25, 0.13, -2.25, { x: 0, y: 0, z: 0 });
    addMember(g, MEMBER_BY_ID.plywood, -0.75, 0.13, -0.75, { x: 0, y: 0, z: 0 });
    addMember(g, MEMBER_BY_ID.bricks, 1.75, 0.5, 0.25, { x: 0, y: 0, z: 0 });
    addMember(g, MEMBER_BY_ID.board, -0.25, 0.62, 1.0, { x: 0, y: 0, z: 0.3 });
    seedFloor(g);
    refresh(g);
  }

  function resetCharacter() {
    state.trail = [];
    state.death = null;
    state.face = "front";
    respawn(character);
    character.grounded = false;
    state.cause = null;
    state.charAcc = 0;
    if (state.mode === "over") state.mode = "play";
    state.turn = null;
    state.blockedDir = 0;
    state.edgeHold = 0;
    state.blockedFace = null;
    state.blockedPulse = 0;
    refresh(g);
  }

  // Game Start. The world starts running here: from this moment the climber is live and
  // members arrive on their own timer.
  function start() {
    if (state.mode === "play") return;
    state.mode = "play";
    state.paused = false;
    state.physAcc = 0;
    state.charAcc = 0;
    resetRun(state);
    character.vx = 0;
    character.vy = 0;
    spawnActive(g);
    refresh(g);
  }

  function restart() {
    clearMembers(g);
    state.physAcc = 0;
    state.face = "front"; // the first storey's gap is hidden from the face a run opens on
    resetRun(state);
    resetBots(state, botCount);
    seedStarter();
    resetCharacter();
    state.mode = "play";
    state.paused = false;
    spawnActive(g);
    refresh(g);
  }

  function drop() {
    if (state.mode !== "play" || state.paused || state.held) return false;
    const released = release(g);
    if (released) state.manualDrops += 1;
    return released;
  }

  // Freeze the run where it stands: the world, the sinking member and the climber all hold
  // still until it is resumed.
  function togglePause() {
    if (state.mode !== "play") return;
    state.paused = !state.paused;
  }

  // How the run ended, kept for the game-over screen and the freeze-frame: where the climber went
  // down, what got them, and how the last few seconds went — how much they climbed, how much the
  // lava rose.
  function gameOver(cause, killer = null) {
    const feet = character.y - character.hh;
    const then = state.trail.find((p) => p.t >= state.elapsed - LOOKBACK) ?? state.trail[0];
    state.death = {
      cause,
      face: state.face,
      x: character.x,
      feet,
      lava: state.lava,
      killer: killer ? g.members.indexOf(killer) : -1,
      killerType: killer ? killer.type.id : null,
      climbed: then ? feet - then.feet : 0,
      lavaRose: then ? state.lava - then.lava : 0,
    };
    state.cause = cause;
    state.mode = "over";
    state.paused = false;
  }

  function step(rawDt) {
    const dt = Math.min(rawDt, 0.05);
    if (state.mode !== "play" || state.paused || state.held) return;
    if (state.blockedPulse > 0) state.blockedPulse = Math.max(0, state.blockedPulse - dt / BLOCKED_SECONDS);

    // The run's own clock: time survived, the score it earns, and the lava climbing.
    advanceRun(state, dt);

    // Physics first, on its own fixed clock.
    state.physAcc += dt;
    let n = 0;
    let struck = null;
    while (state.physAcc >= PHYS_STEP && n < 5) {
      g.world.step();
      state.physSteps += 1;
      settle(g); // members that just landed decide whether, and which way, they tip
      applyLoads(g); // and what their weight does to what they landed on
      state.physAcc -= PHYS_STEP;
      n += 1;
      // Judged on the frame it happens, so the world can freeze with the fatal
      // member exactly where it struck.
      struck = headStrike(g);
      // While the head is shielded (the first-run guide), the crane catches a member coming down
      // on the worker at the last moment and swings it away: the run goes on, and the guide says
      // why it was close.
      if (struck && state.headShield) {
        effect(g, "caught", struck);
        removeMember(g, struck);
        state.caught += 1;
        struck = null;
      }
      // Battle rules (on while rival cranes are): a blow on the head stuns and knocks the worker
      // aside instead of ending the run — only the lava kills.
      if (struck && botsOn(state)) {
        knock(g, struck);
        struck = null;
      }
      if (struck) break;
    }
    if (state.physAcc > PHYS_STEP) state.physAcc = 0;

    // Anything the lava has closed over completely sets into basalt ground, and basalt buried
    // deep out of sight is cleared away.
    petrify(g);
    buryDeep(g);

    refresh(g);
    if (struck) {
      gameOver("head", struck);
      return;
    }

    // While the elevation turns the climber holds their place; the controls come back the
    // moment the world has settled on a face.
    if (state.turn) {
      advanceTurn(g, dt);
    } else {
      state.charAcc += dt;
      let c = 0;
      while (state.charAcc >= CHAR_STEP && c < 12) {
        charStep(g, CHAR_STEP);
        state.charAcc -= CHAR_STEP;
        c += 1;
      }
      if (state.charAcc > CHAR_STEP) state.charAcc = 0;
    }
    // standing on a pencilled floor slab makes it real — and lays the next storey above
    if (stepFloors(g)) refresh(g);
    // only a height the climber is standing on counts — a jump on the spot earns nothing — and
    // none while the guide holds the run (see advanceRun): the guide's steps score nothing
    if (character.grounded && !state.lavaHeld) reachHeight(state, character.y - character.hh);

    descend(g, dt);
    stepBots(g, dt);

    // the trail the game-over screen draws: a point every TRAIL_EVERY s, the last few seconds
    const last = state.trail[state.trail.length - 1];
    if (!last || state.elapsed - last.t >= TRAIL_EVERY) {
      state.trail.push({ t: state.elapsed, x: character.x, feet: character.y - character.hh, face: state.face, lava: state.lava });
      while (state.trail.length && state.trail[0].t < state.elapsed - TRAIL_SECONDS) state.trail.shift();
    }

    // The lava is the floor now: touch it and the run is over.
    if (character.y - character.hh <= state.lava) gameOver("lava");
  }

  function stats() {
    const [nowId, ...nextIds] = queueIds(state);
    return {
      caught: state.caught,
      x: character.x,
      top: towerTop(g),
      members: g.members.filter((m) => !m.floor).length,
      floors: state.floors,
      dropped: state.dropped,
      manualDrops: state.manualDrops,
      turns: state.turns,
      yaw: g.preview.yaw,
      score: state.score,
      timeScore: state.timeScore,
      heightScore: state.heightScore,
      best: state.best,
      // the run's counted time (what the score is made of); `elapsed` also counts the guide
      time: state.clock,
      elapsed: state.elapsed,
      lava: state.lava,
      cause: state.cause,
      mode: state.mode,
      over: state.mode === "over",
      paused: state.paused,
      held: state.held,
      face: state.face,
      faceLabel: FACES[state.face].label,
      faceSide: COMPASS[FACES[state.face].compass],
      nowId,
      // the members after it, nearest first, for the queue between the two views
      nextIds,
    };
  }

  seedStarter();
  resetCharacter();
  let forecastMemo = { key: null, value: null };

  return {
    world: g.world,
    members: g.members,
    preview: g.preview,
    character,
    get mode() {
      return state.mode;
    },
    get face() {
      return state.face;
    },
    // The lava's surface, in metres above the floor — what both the elevation and the HUD read.
    // Shatters and bursts of the last moments ({ id, kind, x, y, z, w, hex }), for drawing.
    get effects() {
      return state.effects;
    },
    get lava() {
      return state.lava;
    },
    // How the run ended (null while it lasts), and the climber's last few seconds.
    get death() {
      return state.death;
    },
    get trail() {
      return state.trail;
    },
    get turnView() {
      return turnView(state);
    },
    get turnInfo() {
      return turnInfo(state);
    },
    get blockedView() {
      return blockedView(state);
    },
    get plans() {
      return g.views.plans;
    },
    // Which way the member in play would tip if it landed where it is aimed: { axis, sign } or null.
    // Both views ask every frame; the answer only changes when the world steps or the aim moves.
    tipForecast() {
      if (!state.active) return null;
      const p = placement(g);
      const key = `${state.physSteps}|${p.x}|${p.z}|${p.yaw}|${p.type.id}|${p.y.toFixed(3)}`;
      if (forecastMemo.key !== key) forecastMemo = { key, value: forecastTip(g, p) };
      return forecastMemo.value;
    },
    // Hold the run (true) or let it go (false): while held the lava stays where it is and the run's
    // clock — its time score, the speed-up — and its height score stand still; see advanceRun.
    holdLava(on) {
      state.lavaHeld = Boolean(on);
    },
    // Whether the member in play, dropped where it is aimed, would come down on the climber.
    aimOverHead: () => aimOverHead(g),
    // Whether the climber's head is up against a pencilled floor slab on the face being read.
    underSlab: () => underSlab(g),
    // Shield the worker's head (true) or not: while shielded, a member that would come down on
    // them is caught and taken away instead of ending the run (see step).
    shieldHead(on) {
      state.headShield = Boolean(on);
    },
    // Rival cranes (dev only, see bots.js): `n` of them from now on, and the battle rules with them.
    setBots(n) {
      botCount = Math.max(0, Math.floor(n) || 0);
      resetBots(state, botCount);
    },
    // Where the rivals are about to drop, for the views.
    botTargets: () => botTargets(g),
    // How long the worker stays stunned (seconds; 0 when they have control).
    get stun() {
      return character.stun ?? 0;
    },
    holdAutoDrop(on) {
      state.autoDropHeld = Boolean(on);
    },
    // Hold the whole run (true) or let it go (false) while a guide card covers the screen: the
    // same freeze as a pause — the world, the member in play, the clock — but it is the card, not
    // the pause menu, that the player is reading, and closing the card is what lets it go.
    holdRun(on) {
      state.held = Boolean(on);
    },
    placement: () => placement(g),
    viewFor: (faceId) => viewFor(g, faceId),
    charWorld: () => charWorld(g),
    start,
    drop,
    restart,
    togglePause,
    stats,
    step,
    free: () => g.world.free(),
  };
}

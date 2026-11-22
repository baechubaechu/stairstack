// The first-run guide. A first-time player gets one short prompt at a time over the view it is
// about, and each goes away when they have done the thing it asks: drop a member, then climb onto
// one. The run is held until both are done — the lava still, and nothing scored (see advanceRun) —
// so nobody is burnt before they can move and nobody earns points by waiting; then it is let go,
// and the lava warning says that the lava and the score start now.
//
// Two things are worth stopping the run for, each once, as a card over the whole screen
// (engine.holdRun) until the player closes it — the beta showed small bubbles go unread:
// - the basics, as the guide opens: dropping, climbing, and that a drop in the worker's line on
//   the drone lands on their head;
// - turning a corner, the first time their head meets a floor slab — the moment the face they are
//   on has no way up and turning is the answer: walk off the end to turn, and the turn folds back
//   when the spot they would arrive on is taken. (Finding a way on another face is the heart of
//   the game, so it is taught when it is needed.)
// Everything else is a bubble that doesn't stop play, with its worked example playing small
// beside the text: the edge tip (whoever walks off an end before they have met a slab) and the
// first of each special material. Everything is remembered per browser; the pause menu can start
// the guide over.
import { useCallback, useEffect, useRef, useState } from "react";
import { EDGE_LINE, HEAVY, MEMBER_BY_ID, materialOf } from "@/lib/game/constants";
import { track } from "@/lib/telemetry";

const DONE_KEY = "stairstack.guide";
const TIPS_KEY = "stairstack.guide.tips";
const CARDS_KEY = "stairstack.guide.cards";
// The steps in order: what each asks for, and which view it points at.
export const STEPS = [
  { id: "drop", target: "plan" },
  { id: "climb", target: "elevation" },
  { id: "lava", target: "elevation" },
];
// The steps during which the run is held.
const HELD = new Set(["drop", "climb"]);
// The card each step opens with, the first time it comes up.
const STEP_CARD = { drop: "basics" };
// Every card there is (see GuideCard).
const CARD_IDS = ["basics", "turn"];
// How high the climber's feet must stand to count as having climbed onto a member, in metres.
const CLIMBED = 0.2;
const TIP_TARGET = { edge: "elevation", matGlass: "plan", matPipes: "plan", matCement: "plan", matHeavy: "plan" };
// The material tips: which one the member on the hook calls for, the first time one like it comes.
function materialTip(typeId) {
  const type = MEMBER_BY_ID[typeId];
  if (!type) return null;
  const mat = materialOf(type);
  if (mat.fragile) return "matGlass";
  if (mat.spreadsTo) return "matPipes";
  if (mat.steady) return "matCement";
  if (mat.weight >= HEAVY) return "matHeavy";
  return null;
}
// How long the lava warning and each tip stay up, in seconds of play.
const SHOW_FOR = 8;
// How near the end of the view the climber must come for the edge tip, in metres.
const EDGE_NEAR = 1.4;

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key, value) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // without storage the guide simply shows again next visit
  }
}
const readSet = (key) => new Set((read(key) ?? "").split(",").filter(Boolean));
const writeSet = (key, set) => write(key, [...set].join(","));

export function useGuide(engineRef, stats) {
  const [step, setStep] = useState(() => (read(DONE_KEY) ? null : "drop"));
  const [tip, setTip] = useState(null);
  // the card over the screen, if one is up: { id, opened }
  const [card, setCard] = useState(null);
  const tipsShown = useRef(readSet(TIPS_KEY));
  const cardsShown = useRef(readSet(CARDS_KEY));
  const since = useRef(0); // run time the current lava warning or tip went up

  // (a card up holds the run, so nothing the guide watches moves while it is open)
  const live = stats.mode === "play" && !stats.paused && !stats.over && !stats.held;

  const finishSteps = useCallback((how) => {
    write(DONE_KEY, "1");
    setStep(null);
    track("guide", { step: "steps", event: how });
  }, []);

  // Put a card up unless it has been seen before. It counts as seen once it is closed, so a card
  // left open when the tab goes comes back next time.
  const openCard = useCallback((id) => {
    if (cardsShown.current.has(id)) return;
    setCard({ id, opened: performance.now() });
  }, []);

  // Dev builds can put any card up from the console to look at it: __guideCard("turn").
  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    window.__guideCard = (id) => setCard({ id, opened: performance.now() });
    return () => delete window.__guideCard;
  }, []);

  const closeCard = useCallback(() => {
    setCard((c) => {
      if (!c) return c;
      cardsShown.current.add(c.id);
      writeSet(CARDS_KEY, cardsShown.current);
      // how long it was read for, against how the step goes afterwards
      track("guide", { step: c.id, event: "card", s: Number(((performance.now() - c.opened) / 1000).toFixed(1)) });
      return null;
    });
    engineRef.current?.holdRun(false);
  }, [engineRef]);

  // Hold the run while the first three steps are open, and the whole of it while a card is up.
  // Applied on every update, because a restart resets the engine's holds.
  useEffect(() => {
    const eng = engineRef.current;
    if (eng && stats.mode === "play") {
      eng.holdLava(HELD.has(step));
      eng.holdAutoDrop(step === "drop");
      // while the steps are on, a drop onto the worker is caught instead of ending the run
      eng.shieldHead(HELD.has(step));
      eng.holdRun(Boolean(card) && !stats.over);
    }
  }, [engineRef, step, card, stats.mode, stats.over, stats.elapsed]);

  // A step's card, the first time the step comes up.
  useEffect(() => {
    if (stats.mode !== "play" || stats.over || !STEP_CARD[step] || card) return;
    openCard(STEP_CARD[step]);
  }, [step, card, stats.mode, stats.over, openCard]);

  // The corner card, the first time the climber's head meets a pencilled slab — whenever that is.
  useEffect(() => {
    if (!live || card || cardsShown.current.has("turn")) return;
    if (engineRef.current?.underSlab()) {
      // the edge tip has nothing left to teach once the card has
      tipsShown.current.add("edge");
      writeSet(TIPS_KEY, tipsShown.current);
      setTip((t) => (t === "edge" ? null : t));
      openCard("turn");
    }
  }, [live, card, stats.elapsed, engineRef, openCard]);

  // Move through the steps as the player does what they ask. (While the run is held the height
  // score stands still, so the climb is judged by where the climber stands, not by the score.)
  useEffect(() => {
    if (!live || !step) return;
    const c = engineRef.current?.character;
    const at = Number(stats.elapsed.toFixed(1));
    if (step === "drop" && stats.manualDrops >= 1) {
      track("guide", { step: "drop", event: "done", t: at });
      setStep("climb");
    } else if (step === "climb" && c && c.grounded && c.y - c.hh >= CLIMBED) {
      track("guide", { step: "climb", event: "done", t: at });
      since.current = stats.time;
      setStep("lava");
    } else if (step === "lava" && stats.time - since.current > SHOW_FOR) {
      finishSteps("done");
    }
  }, [live, step, stats.manualDrops, stats.elapsed, stats.time, engineRef, finishSteps]);

  // Count the drops the shield caught, so we can see how often new players aim onto the worker.
  const caughtBefore = useRef(0);
  useEffect(() => {
    if (stats.caught > caughtBefore.current) track("guide", { step, event: "caught", n: stats.caught });
    caughtBefore.current = stats.caught;
  }, [stats.caught, step]);

  // The tips, once the steps are behind them: each the first time it applies, for a few seconds.
  useEffect(() => {
    if (!live || step) return;
    if (tip) {
      if (stats.time - since.current > SHOW_FOR) setTip(null);
      return;
    }
    const eng = engineRef.current;
    if (!eng) return;
    const shown = tipsShown.current;
    const c = eng.character;
    let next = null;
    if (!shown.has("edge") && !eng.turnInfo && Math.abs(c.x) > EDGE_LINE - EDGE_NEAR) next = "edge";
    else {
      const mat = materialTip(stats.nowId);
      if (mat && !shown.has(mat)) next = mat;
    }
    if (!next) return;
    shown.add(next);
    writeSet(TIPS_KEY, shown);
    since.current = stats.time;
    setTip(next);
  }, [live, step, tip, stats.time, stats.nowId, engineRef]);

  const skip = useCallback(() => {
    for (const id of Object.keys(TIP_TARGET)) tipsShown.current.add(id);
    writeSet(TIPS_KEY, tipsShown.current);
    for (const id of CARD_IDS) cardsShown.current.add(id);
    writeSet(CARDS_KEY, cardsShown.current);
    setTip(null);
    setCard(null);
    engineRef.current?.holdRun(false);
    if (step) finishSteps(`skip:${step}`);
  }, [step, finishSteps, engineRef]);

  // From the pause menu: forget it all, so the next run starts the guide over.
  const restartGuide = useCallback(() => {
    write(DONE_KEY, null);
    write(TIPS_KEY, null);
    write(CARDS_KEY, null);
    tipsShown.current = new Set();
    cardsShown.current = new Set();
    setTip(null);
    setCard(null);
    setStep("drop");
  }, []);

  // Called synchronously after every start/restart, before the first simulation frame.
  const onRunStart = useCallback(() => {
    const next = read(DONE_KEY) ? null : "drop";
    since.current = 0;
    setTip(null);
    // A run that opens on a step puts that step's card up here rather than waiting for the step to
    // change: "show the guide again" from the first step leaves the step as it was, so nothing
    // else would notice the card has been forgotten. A card a restart cut short comes back too,
    // since it was never closed and so never counted as seen.
    const cardId = STEP_CARD[next];
    const opening = cardId && !cardsShown.current.has(cardId) ? { id: cardId, opened: performance.now() } : null;
    setCard(opening);
    engineRef.current?.holdRun(Boolean(opening));
    setStep(next);
    engineRef.current?.holdLava(next === "drop");
    engineRef.current?.holdAutoDrop(next === "drop");
    engineRef.current?.shieldHead(next === "drop");
  }, [engineRef]);

  const current = step ?? tip;
  return {
    id: live ? current : null,
    target: current ? (step ? STEPS.find((s) => s.id === step).target : TIP_TARGET[tip]) : null,
    index: step ? STEPS.findIndex((s) => s.id === step) : -1,
    total: STEPS.length,
    // the card over the whole screen, if one is up (only while a run is live)
    card: card && stats.mode === "play" && !stats.over ? card : null,
    closeCard,
    skip,
    restartGuide,
    onRunStart,
  };
}

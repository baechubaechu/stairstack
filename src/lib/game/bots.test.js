import RAPIER from "@dimforge/rapier3d-compat";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createEngine } from "./engine";

const DT = 1 / 60;
let engine;

beforeAll(async () => {
  await RAPIER.init();
});

beforeEach(() => {
  engine = createEngine(RAPIER, { left: false, right: false, jump: false });
});

afterEach(() => engine.free());

function run(seconds, each) {
  for (let t = 0; t < seconds; t += DT) {
    engine.step(DT);
    if (engine.stats().over) return;
    each?.();
  }
}

describe("rival cranes", () => {
  it("stay away unless turned on", () => {
    engine.start();
    run(20);
    expect(engine.botTargets()).toEqual([]);
  });

  it("warn where they will drop, then drop there", () => {
    engine.setBots(2);
    engine.start();
    let warned = 0;
    const before = engine.members.length;
    run(15, () => {
      warned = Math.max(warned, engine.botTargets().length);
    });
    expect(warned).toBeGreaterThan(0);
    // more members than the player's own drops alone account for
    expect(engine.members.length - before).toBeGreaterThan(engine.stats().dropped);
  });

  it("knock the worker aside instead of ending the run: only the lava kills", () => {
    engine.setBots(3);
    engine.start();
    let stunned = false;
    run(60, () => {
      if (engine.stun > 0) stunned = true;
    });
    expect(stunned).toBe(true);
    expect(engine.stats().cause ?? "lava").toBe("lava");
  });

  it("repeat exactly: their draws are seeded", () => {
    const trace = () => {
      const e = createEngine(RAPIER, { left: false, right: false, jump: false });
      e.setBots(2);
      e.start();
      for (let t = 0; t < 12; t += DT) e.step(DT);
      const out = e.members.map((m) => {
        const p = m.body.translation();
        return [m.type.id, p.x.toFixed(3), p.y.toFixed(3), p.z.toFixed(3)];
      });
      e.free();
      return out;
    };
    expect(trace()).toEqual(trace());
  });
});

import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";
import { steady as sailSteady } from "./steady";
import { turn as sailTurn } from "./turn";
import { plane as sailPlane } from "./plane";
import { prepareWake as sailPrepareWake } from "./prepareWake";

/** Assert a condition, naming the check. */
function predicate(title: string, condition: boolean): void {
  assert.ok(condition, title);
}

/** Assert deep equality, naming the check. */
function equals<T>(title: string, actual: T, expected: T): void {
  assert.deepEqual(actual, expected, title);
}

/**
 * Pins the public choice between drawing, luffing and excessive heel.
 *
 * Scenarios
 *
 * 1. With a 25° luff limit, 26° off the wind draws and 24° refuses.
 * 2. A loaded sail at the drawing heading exceeds a zero heel limit.
 * 3. Removing the only sail refuses the sail configuration.
 */
describe("entity sail", () => {
  const BOAT = {
    hull: {
      mass: 900,
      length: 6,
      beam: 2,
      wetted: 12,
      metacentre: 1,
      keel: 1,
      depth: 1,
      vanishing: 75,
    },
    sails: [{ area: 10, height: 3 }],
    wind: { x: 0, y: 0, z: 8 },
    heading: 154,
  } as const satisfies Parameters<typeof sailSteady>[0];

  test("pins the public choice between drawing, luffing and excessive heel", () => {
    steady();
    turn();
    plane();
    wake();
  });


  function steady(): void {
    const drawing = sailSteady(BOAT);
    if (!drawing.success) throw new Error(drawing.errors.map(({ path, reason }) => path + ": " + reason).join("\n"));
    predicate(
      "drawing sail drives forward with heel on the matching side",
      drawing.value.speed > 0 &&
        drawing.value.heel > 0 &&
        drawing.value.boom < 0,
    );

    const luff = sailSteady({ ...BOAT, heading: 156 });
    predicate(
      "luff reports a feasible heading range",
      !luff.success &&
        luff.errors[0]!.cause === "luff" &&
        luff.errors[0]!.axis === "heading" &&
        luff.errors[0]!.feasible?.kind === "range" &&
        luff.errors[0]!.feasible.minimum !== null &&
        luff.errors[0]!.feasible.maximum !== null &&
        nclose(luff.errors[0]!.feasible.maximum - luff.errors[0]!.feasible.minimum, 310),
    );

    const capsize = sailSteady({
      ...BOAT,
      hull: { ...BOAT.hull, vanishing: 0 },
    });
    predicate(
      "heel beyond the hull limit refuses the sail load",
      !capsize.success && capsize.errors[0]!.cause === "capsize" && capsize.errors[0]!.axis === "sails",
    );

    const empty = sailSteady({ ...BOAT, sails: [] });
    predicate(
      "a steady plan requires a sail",
      !empty.success && empty.errors[0]!.cause === "size" && empty.errors[0]!.axis === "sails",
    );
  }

  /**
   * Pins bow and stern crossings on a shared film clock.
   *
   * Scenarios
   *
   * 1. Two symmetric 100° turns start at second 3, cross at 9 and end at 15.
   * 2. The boom changes side and the crossing reads identically out of order.
   * 3. Two drawing headings on the same side of the wind refuse the turn.
   * 4. The same tack passes at 10 deg/s and exceeds the heel limit at 100 deg/s.
   */
  function turn(): void {
    const turns = [
      { type: "tack", from: 130, to: 230, through: 180 },
      { type: "jibe", from: -50, to: 50, through: 0 },
    ] as const;
    for (const turn of turns) {
      const prepared = sailTurn({
        before: { ...BOAT, heading: turn.from },
        heading: turn.to,
        start: 3,
        rate: 10,
        acceleration: 5,
      });
      if (!prepared.success) throw new Error(prepared.errors.map(({ path, reason }) => path + ": " + reason).join("\n"));
      const plan = prepared.value;
      equals("crossing type", plan.type, turn.type);
      // Each ramp takes two seconds and covers 10°. The middle 80° takes eight.
      predicate(
        "crossing and end use film seconds",
        nclose(plan.crossing, 9, 1e-8) && nclose(plan.end, 15, 1e-8),
      );

      const crossing = plan.at(plan.crossing);
      const exit = plan.at(plan.end);
      const entry = plan.at(3);
      const replay = plan.at(plan.crossing);
      predicate(
        "the boom crosses between the authored headings",
        nclose(entry.heading, turn.from) &&
          nclose(exit.heading, turn.to) &&
          entry.tack !== exit.tack &&
          entry.boom * exit.boom < 0 &&
          nclose(crossing.heading, turn.through, 1e-7) &&
          nclose(crossing.boom, 0, 1e-7),
      );
      predicate(
        "crossing replays after a later and an earlier read",
        nclose(replay.heading, crossing.heading, 1e-12) &&
          nclose(replay.boom, crossing.boom, 1e-12) &&
          nclose(replay.heel, crossing.heel, 1e-12) &&
          replay.tack === crossing.tack,
      );
    }

    const sameSide = sailTurn({
      before: { ...BOAT, heading: 130 },
      heading: 140,
      start: 3,
      rate: 10,
      acceleration: 5,
    });
    predicate(
      "a heading change short of a crossing is refused",
      !sameSide.success && sameSide.errors[0]!.cause === "luff" && sameSide.errors[0]!.axis === "heading",
    );

    const limited = {
      before: { ...BOAT, heading: 130, hull: { ...BOAT.hull, vanishing: 4 } },
      heading: 230,
      start: 3,
      rate: 10,
      acceleration: 100,
    };
    const slower = sailTurn(limited);
    if (!slower.success) throw new Error(slower.errors.map(({ path, reason }) => path + ": " + reason).join("\n"));
    const faster = sailTurn({ ...limited, rate: 100 });
    predicate(
      "a faster tack refuses on the turn rate",
      !faster.success && faster.errors[0]!.cause === "capsize" && faster.errors[0]!.axis === "rate",
    );
  }

  /**
   * Pins the static waterline datum and the planing admission diagnostics.
   *
   * Scenarios
   *
   * 1. Measured and equilibrium draft both provide the datum for rise.
   * 2. A negative depth refuses on the draft axis.
   * 3. The same hull refuses a speed below its planing range.
   * 4. Moving the mass aft in the chart range refuses an unstable trim.
   */
  function plane(): void {
    const hull = { mass: 600, beam: 2, centre: 2, speed: 16, deadrise: 0 };
    const equilibrium = sailPlane({
      ...hull,
      draft: 0.1,
    });
    const measured = sailPlane({
      ...hull,
      draft: 0.15,
    });
    if (!equilibrium.success) throw new Error(equilibrium.errors.map(({ path, reason }) => path + ": " + reason).join("\n"));
    if (!measured.success) throw new Error(measured.errors.map(({ path, reason }) => path + ": " + reason).join("\n"));
    predicate(
      "another static datum changes the reference for rise by 5 cm",
      nclose(measured.value.rise - equilibrium.value.rise, 0.05, 1e-12) &&
        nclose(measured.value.trim, equilibrium.value.trim, 1e-12),
    );

    const invalid = sailPlane({
      ...hull,
      draft: -0.01,
    });
    predicate(
      "a negative static depth gives the engine's size refusal",
      !invalid.success && invalid.errors[0]!.cause === "size" && invalid.errors[0]!.axis === "draft",
    );

    const tooSlow = sailPlane({
      ...hull,
      speed: 2,
      draft: 0.15,
    });
    predicate(
      "the low-speed refusal retains a feasible range",
      !tooSlow.success &&
        tooSlow.errors[0]!.cause === "speed" &&
        tooSlow.errors[0]!.axis === "speed" &&
        tooSlow.errors[0]!.feasible?.kind === "range" &&
        tooSlow.errors[0]!.feasible.minimum !== null &&
        tooSlow.errors[0]!.feasible.maximum !== null &&
        tooSlow.errors[0]!.feasible.minimum > 2 &&
        tooSlow.errors[0]!.feasible.minimum < hull.speed &&
        hull.speed < tooSlow.errors[0]!.feasible.maximum,
    );

    const loaded: Parameters<typeof sailPlane>[0] = {
      ...hull,
      mass: 4175,
      centre: 4,
      draft: 0.4,
    };
    const forward = sailPlane(loaded);
    if (!forward.success) throw new Error(forward.errors.map(({ path, reason }) => path + ": " + reason).join("\n"));
    const aft = sailPlane({ ...loaded, centre: 0.5 });
    predicate(
      "the aft centre of mass yields a porpoising refusal",
      !aft.success && aft.errors[0]!.cause === "porpoise" && aft.errors[0]!.axis === "centre",
    );
  }

  /**
   * Pins the wake reader's hull frame and the low-speed fade boundary.
   *
   * Scenarios
   *
   * 1. A reader sees a positive bow crest and replays it after an astern read.
   * 2. The same hull switches from flat at 0.4 m/s to active above 0.4 m/s.
   */
  function wake(): void {
    const bow: IAutoMovieVector3 = { x: 0, y: 0, z: 2.4 };
    const hull = { length: 3.8, height: 1.45 };
    const wake = sailPrepareWake({ ...hull, speed: 5 });
    const crest: number = wake(bow);
    const astern: number = wake({ x: 1.5, y: 0, z: -3 });
    predicate(
      "the bow crest in metres replays after an astern read",
      crest > 0 && !nclose(crest, astern) && nclose(wake(bow), crest, 1e-12),
    );
    const calm = sailPrepareWake({ ...hull, speed: 0.4 });
    const moving = sailPrepareWake({ ...hull, speed: 0.41 });
    predicate(
      "still water gives way to the bow crest above the fade threshold",
      calm(bow) === 0 && moving(bow) > 0,
    );
  }
});

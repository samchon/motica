import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import type { IHumanPlan } from "../action-preparation/IHumanPlan";
import type { IBasePhaseKey } from "./IBasePhaseKey";
import { retimeBasePhasePlan } from "./retimeBasePhasePlan";

/**
 * Source seconds 0, 0.5, 1.5 and 2 shown at 0, 1, 3 and 4 s: collinear keys,
 * so the monotone clock between them is the line source = time / 2.
 */
const KEYS: readonly IBasePhaseKey[] = [
  { time: 0, source: 0 },
  { time: 1, source: 0.5 },
  { time: 3, source: 1.5 },
  { time: 4, source: 2 },
];

/** A posture whose root's x is the source second it was read at. */
function read(t: number): IAutoMovieMotionHumanPosture {
  return { root: { x: t, y: 0, z: 0 }, yaw: 0, pitch: 0, roll: 0, joints: {}, limbs: {} };
}

function contact(
  part: IAutoMovieMotionHumanContactWindow["part"],
  start: number,
  end: number,
): IAutoMovieMotionHumanContactWindow {
  return { part, kind: "plant", start, end, support: { kind: "ground" } };
}

const PLAN: IHumanPlan = {
  end: 2,
  events: [{ name: "source", time: 1 }],
  posture: read,
  contacts: [
    contact("leftFoot", 0, 1),
    contact("rightFoot", 0.25, 0.75),
    contact("leftHand", 0.2, 0.9),
  ],
  still: { start: 0.5, end: 1.5 },
  legsStill: { start: -1, end: 5 },
};

test("moves the plan onto the authored clock: its end, events and still windows", (): void => {
  const retimed: IHumanPlan = requireMotionValue(retimeBasePhasePlan(PLAN, KEYS, 4, [{ name: "shown", time: 2 }]));
  assert.equal(retimed.end, 4);
  assert.deepEqual(retimed.events, [{ name: "shown", time: 2 }]);
  // Source seconds on a key take the key's time; beyond the keys, the ends'.
  assert.deepEqual(retimed.still, { start: 1, end: 3 });
  assert.deepEqual(retimed.legsStill, { start: 0, end: 4 });
  assert.equal(retimed.preparePosture, undefined);
});

test("keeps whole-action contact ends and retimes the shares between them", (): void => {
  const [whole, keyed, between]: IHumanPlan["contacts"] = requireMotionValue(retimeBasePhasePlan(PLAN, KEYS, 4, [])).contacts;
  assert.deepEqual([whole!.start, whole!.end], [0, 1]);
  // Source 0.5 s and 1.5 s sit on keys at 1 s and 3 s of 4 s.
  assert.deepEqual([keyed!.start, keyed!.end], [0.25, 0.75]);
  // Source 0.4 s and 1.8 s lie between keys: 0.8 s and 3.6 s on the line.
  assert.ok(Math.abs(between!.start * 4 - 0.8) < 1e-8);
  assert.ok(Math.abs(between!.end * 4 - 3.6) < 1e-8);
});

test("reads the source posture at the source second each authored second maps to", (): void => {
  const retimed: IHumanPlan = requireMotionValue(retimeBasePhasePlan(
    { ...PLAN, preparePosture: (): typeof read => read },
    KEYS,
    4,
    [],
  ));
  assert.equal(retimed.posture(1).root.x, 0.5);
  assert.equal(retimed.posture(3).root.x, 1.5);
  assert.ok(Math.abs(retimed.posture(2).root.x - 1) < 1e-12);
  assert.equal(retimed.preparePosture!(["root"])(3).root.x, 1.5);
  // The retimed contact times read back their source shares: a round trip.
  const between: IAutoMovieMotionHumanContactWindow = retimed.contacts[2]!;
  assert.ok(Math.abs(retimed.posture(between.start * 4).root.x - 0.2 * 2) < 1e-8);
});

test("rejects coincident phase keys at the performer before preparing contact windows", (): void => {
  const failed: ReturnType<typeof retimeBasePhasePlan> = retimeBasePhasePlan(
    PLAN,
    [{ time: 0, source: 0 }, { time: 0, source: 1 }],
    4,
    [],
    { subject: "performer", offset: 2 },
  );
  assert.ok(!failed.success);
  assert.equal(failed.value, null);
  assert.equal(failed.errors[0]!.performer, "performer");
  assert.equal(failed.errors[0]!.location?.filmTime, 2);
});

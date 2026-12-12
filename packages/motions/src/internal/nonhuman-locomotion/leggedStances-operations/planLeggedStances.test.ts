import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineMotionTrajectoryPlanner } from "@automovie/engine";
import type {
  IAutoMovieGaitTable,
  IAutoMovieMotionLegged,
  IAutoMovieMotionTrajectory,
} from "@automovie/interface";

import type { ILeggedStride } from "../leggedStrides-operations/ILeggedStride";
import { planLeggedStrides } from "../leggedStrides-operations/planLeggedStrides";
import { prepareLeggedStrideDuring } from "../leggedStrides-operations/prepareLeggedStrideDuring";
import type { ILeggedTablePair } from "../leggedTable-operations/ILeggedTablePair";
import type { ILeggedTableReading } from "../leggedTable-operations/ILeggedTableReading";
import { prepareLeggedTableReading } from "../leggedTable-operations/prepareLeggedTableReading";
import { readLeggedTablePairs } from "../leggedTable-operations/readLeggedTablePairs";
import { prepareLeggedLead } from "../prepareLeggedLead";
import { planLeggedStances } from "./planLeggedStances";

type Effector = "lh" | "lf" | "rh" | "rf";

const trot: IAutoMovieGaitTable.IGait<Effector, string> = {
  rows: [
    { speed: 0.5, stride: 0.8, deviation: 0, stance: 0.5 },
    { speed: 3, stride: 0.6, deviation: 0, stance: 0.4 },
  ],
  phases: { lh: 0, rf: 0, rh: 0.5, lf: 0.5 },
  bob: 0,
  nod: { range: 0, timing: "bob" },
  fold: { fore: 0, hind: 0 },
  lift: { fore: 0, hind: 0 },
};

/** A trotting quadruped's strides along a 6 m straight, with its reading. */
function planned(
  endSpeed: number,
): {
  reading: ILeggedTableReading<"trot", Effector>;
  strides: ILeggedStride<"trot">[];
  trajectory: IAutoMovieMotionTrajectory.IPlan;
} {
  const result = AutoMovieEngineMotionTrajectoryPlanner.plan({
    start: { x: 0, z: 0, heading: 0 },
    legs: [{ kind: "straight", length: 6 }],
    cruise: 2,
    acceleration: 2,
    deceleration: 2,
    startSpeed: 0,
    endSpeed,
  });
  assert.ok(result.success);
  const trajectory: IAutoMovieMotionTrajectory.IPlan = result.value;
  const reading = prepareLeggedTableReading<"trot", Effector>({
    table: {
      limbs: [
        { effector: "lh", pair: "hind", side: "left" },
        { effector: "lf", pair: "fore", side: "left" },
        { effector: "rh", pair: "hind", side: "right" },
        { effector: "rf", pair: "fore", side: "right" },
      ],
      order: ["trot"],
      gaits: { trot },
      reference: 1,
      hysteresis: 0,
      follow: { fore: 0, hind: 0 },
    },
    body: { withers: 1, hip: 0.9 },
    trajectory,
  });
  const strides = planLeggedStrides({
    reading,
    trajectory,
    profile: trajectory.profile!,
    cues: [],
    direct: 1,
    dissociating: 2.5,
    lead: prepareLeggedLead(trajectory),
    standing: true,
  });
  assert.ok(Array.isArray(strides));
  return { reading, strides, trajectory };
}

function stances(
  input: ReturnType<typeof planned>,
  pairs: readonly (readonly ILeggedTablePair<Effector>[])[] = input.strides.map((stride) =>
    readLeggedTablePairs(input.reading, stride.slots),
  ),
  during: (t: number) => ILeggedStride<"trot"> = prepareLeggedStrideDuring(input.strides),
) {
  const result = planLeggedStances({ ...input, pairs, during });
  assert.ok(!("success" in result), "success" in result ? result.reason : "");
  return result;
}

describe("planLeggedStances", () => {
  test("stands every foot at the departure and halts each down for good at the stop", () => {
    const input = planned(0);
    const { stances: all } = stances(input);
    const finish: number = input.trajectory.knots[input.trajectory.knots.length - 1]!;
    for (const effector of ["lh", "lf", "rh", "rf"] as const) {
      const own: IAutoMovieMotionLegged.IStance<Effector>[] = all.filter(
        (entry) => entry.effector === effector,
      );
      assert.ok(own.length >= 3);
      assert.equal(own[0]!.start, input.strides[0]!.start);
      assert.deepEqual(
        own.map((entry) => entry.count),
        own.map((_, k: number): number => k + 1),
      );
      // Each stance lifts before the next lands.
      for (let k: number = 1; k < own.length; ++k) assert.ok(own[k]!.start >= own[k - 1]!.end);
      // The last stays down for good: a foot in the air at the stop finishes
      // its swing within a stride at the slowest cadence, 0.8 s at this body.
      assert.equal(own[own.length - 1]!.end, Infinity);
      assert.ok(own[own.length - 1]!.start <= finish + 0.8);
    }
    for (let k: number = 1; k < all.length; ++k) assert.ok(all[k]!.start >= all[k - 1]!.start);
  });

  test("lands each foot past a moving end once and names no cue past it", () => {
    const input = planned(2);
    const { stances: all, instants } = stances(input);
    const finish: number = input.trajectory.knots[input.trajectory.knots.length - 1]!;
    for (const effector of ["lh", "lf", "rh", "rf"] as const) {
      const own = all.filter((entry) => entry.effector === effector);
      assert.ok(own[own.length - 1]!.start > finish);
      assert.ok(own.slice(0, -1).every((entry) => entry.start <= finish));
    }
    assert.ok(instants.length > 0);
    assert.ok(instants.every((instant) => instant.time <= finish));
  });

  test("cues the pairs it is given, and reads the stride in progress from the lookup it is given", () => {
    const input = planned(0);
    const given = stances(input);
    assert.ok(given.instants.some((instant) => instant.name === "leftDiagonalOn1"));
    const asked: number[] = [];
    const prepared = prepareLeggedStrideDuring(input.strides);
    const none = stances(
      input,
      input.strides.map((): ILeggedTablePair<Effector>[] => []),
      (t: number): ILeggedStride<"trot"> => {
        asked.push(t);
        return prepared(t);
      },
    );
    assert.ok(!none.instants.some((instant) => /Diagonal|Lateral/.test(instant.name)));
    // The halt at the stop reads the gait in force there.
    assert.ok(asked.length > 0);
    // Everything else is the same plan.
    assert.deepEqual(none.stances, given.stances);
    assert.deepEqual(
      none.instants,
      given.instants.filter((instant) => !/Diagonal|Lateral/.test(instant.name)),
    );
  });
});

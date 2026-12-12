import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineMotionCycle, AutoMovieEngineMotionTrajectoryPlanner } from "@automovie/engine";
import type { IAutoMovieMotionCycle, IAutoMovieMotionLegged } from "@automovie/interface";

import type { ILeggedStride } from "../leggedStrides-operations/ILeggedStride";
import type { ILeggedTablePair } from "../leggedTable-operations/ILeggedTablePair";
import { planLeggedStanceCues } from "./planLeggedStanceCues";

type Gait = "trot" | "canter";
type Effector = "lf" | "rh";



/** A clock of strides `length` metres long along a steady 1 m/s straight of 20 m. */
function clock(length: number): IAutoMovieMotionCycle.IPlannedDistance {
  const planned = AutoMovieEngineMotionTrajectoryPlanner.plan({
    start: { x: 0, z: 0, heading: 0 },
    legs: [{ kind: "straight", length: 20 }],
    cruise: 1,
    startSpeed: 1,
    endSpeed: 1,
  });
  assert.ok(planned.success);
  const cycle = AutoMovieEngineMotionCycle.prepareFromDistance({
    name: "walk",
    profile: planned.value.profile!,
    strides: [{ speed: 1, length }],
  });
  assert.ok(cycle.success);
  return cycle.value;
}

const CYCLE: IAutoMovieMotionCycle.IPlannedDistance = clock(1);

function stride(index: number, gait: Gait, lead: IAutoMovieMotionLegged.Lead): ILeggedStride<Gait> {
  return {
    index,
    start: index,
    end: index + 1,
    gait,
    lead,
    cycle: CYCLE,
    base: index,
    span: 1,
    slots: [],
    settled: 0,
    speed: 1,
    departs: false,
  };
}

function stance(effector: Effector, count: number, start: number, end: number): IAutoMovieMotionLegged.IStance<Effector> {
  return { effector, count, stride: 0, start, end };
}

const DIAGONAL: ILeggedTablePair<Effector> = {
  fore: 0,
  pair: { type: "diagonal", side: "left", fore: "lf", hind: "rh" },
};

describe("planLeggedStanceCues", () => {
  test("names each touchdown and lift-off after the start and up to the horizon, in time order", () => {
    const instants = planLeggedStanceCues<Gait, Effector>(
      [stride(0, "trot", "left")],
      [[]],
      [
        stance("lf", 1, 0, 0.4),
        stance("rh", 1, 0.2, 0.7),
        stance("lf", 2, 0.9, 1.5),
        stance("rh", 2, 1.3, Infinity),
      ],
      [[undefined, undefined]],
      0,
      1.4,
    );
    assert.deepEqual(instants, [
      // The foot standing at the start gives no touchdown cue.
      { name: "rhOn1", time: 0.2 },
      { name: "lfOff1", time: 0.4 },
      { name: "rhOff1", time: 0.7 },
      { name: "lfOn2", time: 0.9 },
      // lfOff2 at 1.5 lies past the horizon, and rh never lifts again.
      { name: "rhOn2", time: 1.3 },
    ]);
  });

  test("counts the given pairs' landings per side and type, after the start only", () => {
    const instants = planLeggedStanceCues<Gait, Effector>(
      [stride(0, "trot", "left"), stride(1, "trot", "left"), stride(2, "trot", "left")],
      [[DIAGONAL], [DIAGONAL], [DIAGONAL]],
      [],
      [[0], [1.2], [undefined]],
      0,
      Infinity,
    );
    assert.deepEqual(instants, [{ name: "leftDiagonalOn1", time: 1.2 }]);
  });

  test("names no pair the caller did not give, whatever the strides' rows", () => {
    const instants = planLeggedStanceCues<Gait, Effector>(
      [stride(0, "trot", "left")],
      [[]],
      [],
      [[0.5, 0.5]],
      0,
      Infinity,
    );
    assert.deepEqual(instants, []);
  });

  test("names a change of gait, or else of lead, at the stride that takes it", () => {
    const instants = planLeggedStanceCues<Gait, Effector>(
      [
        stride(0, "trot", "left"),
        stride(1, "canter", "left"),
        stride(2, "canter", "right"),
        stride(3, "trot", "left"),
      ],
      [[], [], [], []],
      [],
      [[], [], [], []],
      0,
      Infinity,
    );
    assert.deepEqual(instants, [
      { name: "gait:trot-canter", time: 1 },
      { name: "lead:left-right", time: 2 },
      { name: "gait:canter-trot", time: 3 },
    ]);
  });
});

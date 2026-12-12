import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanSeated,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { crossAnkleEntry } from "./crossAnkleEntry";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("crossAnkleEntry", () => {
  const seat: IAutoMovieMotionHumanSeated.ISeat = { at: { x: 0, y: 0.45, z: -0.1 }, yaw: 0 };
  const chair: IAutoMovieMotionHumanEntryState.ISupport = {
    part: "seat",
    kind: "seat",
    support: { kind: "ground", height: seat.at.y },
  };
  const feet: IAutoMovieMotionHumanEntryState.ISupport[] = [
    { part: "leftFoot", kind: "plant", support: { kind: "ground" } },
    { part: "rightFoot", kind: "plant", support: { kind: "ground" } },
  ];
  function refusesBase(result: ReturnType<typeof crossAnkleEntry>): void {
    assert.equal(result.value, null);
    const error = readMotionFinding(result);
    assert.ok(
      error.kind === "base" &&
      error.path === "base" &&
      error.feasible?.kind === "alternatives" &&
      error.feasible.values.join() === "sit"
    );
  }

  test("admits a chair with both soles grounded and returns their plants, for either crossing leg", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {}, { base: { kind: "seated", seat }, supports: [...feet, chair] });
    for (const side of ["left", "right"] as const)
      assert.deepEqual(requireMotionValue(crossAnkleEntry(context, side)), feet, side);
  });

  test("refuses an entry that is not seated, has no seat or sits astride", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const bases: readonly IAutoMovieMotionHumanBase[] = [
      { kind: "standing" },
      { kind: "seated" },
      { kind: "seated", seat: { ...seat, astride: true } },
    ];
    for (const base of bases)
      refusesBase(crossAnkleEntry(motionActionContext(body, {}, { base, supports: [...feet, chair] }), "left"));
  });

  test("refuses a chair the entry does not bear on, or a sole that is not planted on the ground", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    for (const supports of [feet, [feet[0]!, chair], [feet[1]!, chair]])
      refusesBase(crossAnkleEntry(motionActionContext(body, {}, { base: { kind: "seated", seat }, supports }), "right"));
  });
});

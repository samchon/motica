import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex, AutoMovieEngineMath } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

import type { AutoMovieMotionHumanExpressive } from "../../expressive/AutoMovieMotionHumanExpressive";
import { expressiveMimeWall } from "./expressiveMimeWall";

/**
 * A right palm on a wall facing the performer, 0.25 m below and 0.45 m before
 * the right shoulder: 0.75 s approach, 0.5 s hold and 0.75 s recovery.
 */
describe("expressiveMimeWall", () => {
  test("touches the wall after the approach and releases it after the hold", async () => {
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(expressiveMimeWall(await context(0)));
    assert.ok(nclose(plan.end, 0.75 + 0.5 + 0.75));
    assert.equal(plan.decisive, "wallTouched");
    assert.deepEqual(plan.events.map(({ name }) => name), ["wallTouched", "wallReleased"]);
    assert.ok(nclose(plan.events[0]!.time, 0.75));
    assert.ok(nclose(plan.events[1]!.time, 1.25));
    for (const action of ["stand", "walk"] as const)
      assert.equal(plan.interrupts[action]?.[0]?.window.start, "wallReleased");
  });

  test("leaves only the entered foot plants as material contact: the wall is imaginary", async () => {
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(expressiveMimeWall(await context(0)));
    assert.deepEqual(
      plan.contacts.map(({ part, kind, support }) => [part, kind, support.kind]),
      [["leftFoot", "plant", "ground"], ["rightFoot", "plant", "ground"]],
    );
  });

  test("refuses a wall beyond the arm's reach", async () => {
    const far = await context(2);
    assert.equal(readMotionFinding(expressiveMimeWall(far)).kind, "reach");
  });
});

/** The wall context, pushed `beyond` metres further forward. */
async function context(
  beyond: number,
): Promise<IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanExpressive.IMimeWall>> {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const entry: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
  const shoulder: IAutoMovieVector3 = body.poseResolution
    .prepareBones(["rightUpperArm"])
    .map(entry.entry.pose)[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
  return {
    ...entry,
    params: {
      side: "right",
      wall: {
        type: "world",
        transform: {
          position: { x: shoulder.x, y: shoulder.y - 0.25, z: shoulder.z + 0.45 + beyond },
          rotation: AutoMovieEngineMath.rotationBetween({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -1 }),
        },
      },
      approach: 0.75,
      hold: 0.5,
      recover: 0.75,
    },
  };
}

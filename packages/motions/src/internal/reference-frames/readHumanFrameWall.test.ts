import assert from "node:assert/strict";
import { test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanObject } from "../../perform/AutoMovieMotionHumanObject";
import { readHumanFrameWall } from "./readHumanFrameWall";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { createHumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";

const up = { x: 0, y: 1, z: 0 };
const forward = { x: 0, y: 0, z: 1 };
const request: IAutoMovieMotionHumanFrame.IWallProps = {
  wall: "wall",
  side: "left",
  time: 0,
  height: 0.5,
  along: 0.2,
};
const body = humanFixtureBody("m-average");

test("a corrupt wall record stays distinct from a missing wall", async (): Promise<void> => {
  const corrupt: ReturnType<typeof createHumanMotionAbort> = createHumanMotionAbort({
    structural: true,
    kind: "affordance",
    axis: "wall",
    value: request.wall,
    reason: "the wall record has a damaged surface index",
    fix: "rebuild the surface index",
  });
  const input: IAutoMovieMotionHumanActionContext = {
    ...await context(),
    prop(): never {
      throw corrupt;
    },
  };
  assert.throws(
    (): ReturnType<typeof readHumanFrameWall> => readHumanFrameWall(input, request),
    (error: unknown): boolean => error === corrupt,
  );
});

function close(a: IAutoMovieVector3, b: IAutoMovieVector3): void {
  assert(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1e-10);
}

async function context(
  rotation: IAutoMovieQuaternion = { x: -Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 },
): Promise<IAutoMovieMotionHumanActionContext> {
  const face: IAutoMovieAffordance = {
    id: "face",
    kind: "surface",
    extent: null,
    width: 2,
    depth: 0.8,
    frame: {
      translation: { x: 0, y: 0.4, z: 0 },
      rotation,
      scale: { x: 1, y: 1, z: 1 },
    },
  };
  const wall = AutoMovieMotionHumanObject.prop(
    "wall",
    { affordances: [face] },
    { at: { x: 0, y: 0.4, z: 1.85 }, yaw: 0, fixed: true },
  );
  return motionActionContext(await body, {}, {
    at: { x: 0, y: 0.4, z: 0 },
    props: [wall],
  });
}

test("keeps the displayed toe's horizontal coordinate and uses the planted floor", async (): Promise<void> => {
  const planted = await context();
  const bones = planted.body.poseResolution.resolveMap(planted.entry.pose);
  const toe = bones[AutoMovieEngineBoneIndex.leftToes];
  assert(toe);
  const found = readHumanFrameWall(planted, request);
  assert(found.success && found.value !== null);
  close(found.value.position, { x: toe.worldPosition.x - 0.2, y: 0.9, z: 1.85 });
  close(AutoMovieEngineQuaternion.rotateVector(found.value.rotation, up), {
    x: 0,
    y: 0,
    z: -1,
  });
  close(AutoMovieEngineQuaternion.rotateVector(found.value.rotation, forward), up);
});

test("rejects points outside either rectangle dimension and horizontal surfaces", async (): Promise<void> => {
  const vertical = await context();
  const horizontal = await context({ x: 0, y: 0, z: 0, w: 1 });
  for (const [input, props, kind, axis] of [
    [vertical, { ...request, height: 0.81 }, "reach", "height"],
    [vertical, { ...request, along: 2 }, "reach", "height"],
    [vertical, { ...request, wall: "missing" }, "participant", "wall"],
    [horizontal, request, "affordance", "wall"],
  ] as const) {
    const refusal = readHumanFrameWall(input, props);
    assert(!refusal.success);
    assert.equal(refusal.errors[0]!.kind, kind);
    assert.equal(refusal.errors[0]!.axis, axis);
  }
});

test("a blocked wall joint retains its material warning and cannot place the foot", async (): Promise<void> => {
  const planted: IAutoMovieMotionHumanActionContext = await context();
  const wall: IAutoMovieMotionHumanPropReader = planted.prop("wall");
  const blocked: IAutoMovieMotionError = toHumanMotionError({
    kind: "affordance", axis: "face.joint", value: "wall",
    reason: "the face is still folding", fix: "finish opening before planting",
  }, 2.5);
  const warning: IAutoMovieMotionError = toHumanMotionError({
    kind: "reach", axis: "face.travel", value: "wall",
    reason: "the hinge is at its limit", fix: "reduce the angle",
  }, 2.5, undefined, "warning");
  const reader: IAutoMovieMotionHumanPropReader = {
    ...wall,
    prepareSite(site: string): ReturnType<NonNullable<typeof wall.prepareSite>> {
      assert.equal(site, "face");
      return (film: number): ReturnType<ReturnType<NonNullable<typeof wall.prepareSite>>> => ({
        success: false, value: wall.frame(film), errors: [blocked], warnings: [warning],
      });
    },
  };
  const result: ReturnType<typeof readHumanFrameWall> = readHumanFrameWall({
    ...planted, offset: 2, prop: (): IAutoMovieMotionHumanPropReader => reader,
  }, { ...request, time: 0.5 });
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.equal(result.errors.length, 1);
  assert.equal(result.errors[0], blocked);
  assert.equal(result.warnings?.length, 1);
  assert.equal(result.warnings?.[0], warning);
});

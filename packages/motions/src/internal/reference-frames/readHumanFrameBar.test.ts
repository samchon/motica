import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanObject } from "../../perform/AutoMovieMotionHumanObject";
import { readHumanFrameBar } from "./readHumanFrameBar";

const target: IAutoMovieMotionFrameTargetSite = {
  type: "site",
  entity: "rope",
  site: "line",
};
const origin = { x: 0, y: 0, z: 0 };
const identity = { x: 0, y: 0, z: 0, w: 1 };
const quarter = { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 };
const declaration: IAutoMovieAffordance = {
  id: "line",
  kind: "bar",
  length: 4,
  frame: {
    translation: { x: 0, y: 4, z: 0 },
    rotation: quarter,
    scale: { x: 1, y: 1, z: 1 },
  },
  extent: null,
};

function withRope(at: (film: number) => IAutoMovieRigidTransform) {
  const prop = AutoMovieMotionHumanObject.prop(
    "rope",
    { affordances: [declaration] },
    { type: "rigid", ...at(0) },
    (film) => ({ type: "rigid", ...at(film) }),
  );
  const reader: IAutoMovieMotionHumanPropReader = {
    prop,
    frame: (film) => prop.motion?.(film) ?? prop.frame,
  };
  return {
    offset: 1,
    entry: { posture: { root: origin } },
    prop: () => reader,
  };
}

function close(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z)
      < 1e-12,
  );
}

test("reads the displayed bar midpoint, both inclusive ends and the facing across them", (): void => {
  const context = withRope((film) => ({
    position: { x: 0, y: film, z: 2 },
    rotation: identity,
  }));
  for (const [height, expected] of [[7.5, 7.5], [undefined, 5.5], [3.5, 3.5]] as const) {
    const result = readHumanFrameBar(context, {
      target,
      time: 0.5,
      ...(height === undefined ? {} : { height }),
    });
    assert(result.success && result.value !== null);
    close(result.value.position, { x: 0, y: expected, z: 2 });
    close(
      AutoMovieEngineQuaternion.rotateVector(result.value.rotation, { x: 0, y: 0, z: 1 }),
      { x: 0, y: 1, z: 0 },
    );
    close(
      AutoMovieEngineQuaternion.rotateVector(result.value.rotation, { x: 0, y: 1, z: 0 }),
      { x: 0, y: 0, z: -1 },
    );
  }
  const outside = readHumanFrameBar(context, { target, time: 0.5, height: 7.51 });
  assert(!outside.success);
  assert.equal(outside.errors[0]!.kind, "reach");
  assert.equal(outside.errors[0]!.axis, "height");
});

test("reads a level bar at its midpoint and refuses other heights or missing sites", (): void => {
  const context = withRope(() => ({
    position: { x: 0, y: 2, z: 2 },
    rotation: quarter,
  }));
  const grip = readHumanFrameBar(context, { target, time: 0, height: 2 });
  assert(grip.success && grip.value !== null);
  close(grip.value.position, { x: -4, y: 2, z: 2 });

  const tooHigh = readHumanFrameBar(context, { target, time: 0, height: 2.01 });
  assert(!tooHigh.success);
  assert.equal(tooHigh.errors[0]!.kind, "reach");
  assert.equal(tooHigh.errors[0]!.axis, "height");

  const noSite = readHumanFrameBar(context, {
    target: { ...target, site: "missing" },
    time: 0,
  });
  assert(!noSite.success);
  assert.equal(noSite.errors[0]!.kind, "affordance");
  assert.equal(noSite.errors[0]!.axis, "target");
});

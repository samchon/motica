import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanProp,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanObject } from "../../perform/AutoMovieMotionHumanObject";
import { readHumanFrameBeyond } from "./readHumanFrameBeyond";

const body = humanFixtureBody("m-average");
const origin = { x: 0, y: 0, z: 0 };
const up = { x: 0, y: 1, z: 0 };
const forward = { x: 0, y: 0, z: 1 };
const identity = { x: 0, y: 0, z: 0, w: 1 };
const request: IAutoMovieMotionHumanFrame.IBeyondProps = {
  obstacle: "departure",
  landing: "destination",
};

function close(a: IAutoMovieVector3, b: IAutoMovieVector3): void {
  assert(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1e-10);
}

function deck(subject: string, at: IAutoMovieVector3, width = 1.4): IAutoMovieMotionHumanProp {
  const top: IAutoMovieAffordance = {
    id: "top",
    kind: "surface",
    width,
    depth: 2,
    extent: null,
    frame: {
      translation: origin,
      rotation: identity,
      scale: { x: 1, y: 1, z: 1 },
    },
  };
  return AutoMovieMotionHumanObject.prop(
    subject, { affordances: [top] }, { at, yaw: 0, fixed: true },
  );
}

test("reads the far solid boundary in the rotated approach's floor frame", async (): Promise<void> => {
  const solid = AutoMovieMotionHumanObject.prop(
    "wall",
    {
      affordances: [],
      shapes: () => [{
        kind: "box",
        id: "wall",
        material: "concrete",
        halfExtents: { x: 1, y: 0.4, z: 0.15 },
        transform: { position: { x: 0, y: 0.4, z: 0 }, rotation: identity },
      }],
    },
    { at: { x: 2, y: 0, z: 0 }, yaw: 90, fixed: true },
  );
  const context = motionActionContext(await body, {}, {
    at: { x: 0, y: 0.25, z: 0 },
    yaw: 90,
    props: [solid],
  });
  const accepted = readHumanFrameBeyond(context, { obstacle: "wall" });
  assert(accepted.success && accepted.value !== null);
  close(accepted.value.position, { x: 2.25, y: 0, z: 0 });
  close(AutoMovieEngineQuaternion.rotateVector(accepted.value.rotation, forward), { x: 1, y: 0, z: 0 });
  const negative = readHumanFrameBeyond(context, { obstacle: "wall", clearance: -0.01 });
  assert(!negative.success);
  assert.equal(negative.errors[0]!.axis, "clearance");
  assert.equal(negative.errors[0]!.kind, "reach");
});

test("admits exact foot room at the elevated edge and supplies precise missing and range failures", async (): Promise<void> => {
  const rig = await body;
  const foot = rig.measure.footLength;
  const context = motionActionContext(rig, {}, {
    props: [
      deck("departure", origin),
      deck("destination", { x: 0, y: 0.5, z: 3 }),
      deck("narrow", { x: 0, y: 0.5, z: 3 }, 0.12),
    ],
  });
  const after = readHumanFrameBeyond(context, request);
  assert(after.success && after.value !== null);
  close(after.value.position, { x: 0, y: 0.5, z: 2.1 });
  close(AutoMovieEngineQuaternion.rotateVector(after.value.rotation, up), up);
  const inclusive = 2 - foot;
  const far = readHumanFrameBeyond(context, { ...request, clearance: inclusive });
  assert(far.success && far.value !== null);
  close(far.value.position, { x: 0, y: 0.5, z: 4 - foot });
  for (const [props, kind, axis] of [
    [{ ...request, clearance: inclusive + 0.01 }, "reach", "clearance"],
    [{ ...request, landing: "absent" }, "participant", "landing"],
    [{ ...request, landing: "narrow" }, "reach", "landing"],
  ] as const) {
    const failure = readHumanFrameBeyond(context, props);
    assert(!failure.success);
    assert.equal(failure.errors[0]!.kind, kind);
    assert.equal(failure.errors[0]!.axis, axis);
  }
  const independent = readHumanFrameBeyond(context, {
    obstacle: "absentDeparture",
    landing: "absentLanding",
    clearance: -0.1,
  });
  assert(!independent.success);
  assert.deepEqual(independent.errors.map(({ path }) => path), [
    "obstacle", "landing", "clearance",
  ]);
});

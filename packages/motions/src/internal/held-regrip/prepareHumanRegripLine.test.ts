import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionHumanProp,
  IAutoMoviePhysicalShapeSphere,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { IHumanRegripLine } from "./IHumanRegripLine";
import { prepareHumanRegripLine } from "./prepareHumanRegripLine";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const ROTATION: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
const FRAME: IAutoMovieRigidTransform = {
  position: { x: 10, y: 20, z: 30 },
  rotation: { x: 0, y: 1, z: 0, w: 0 },
};
const PROP: IAutoMovieMotionHumanProp = {
  subject: "brush",
  frame: FRAME,
  points: {},
  affordances: [
    {
      id: "shaft",
      kind: "bar",
      length: 4,
      extent: null,
      frame: {
        translation: { x: 1, y: 0, z: 0 },
        rotation: ROTATION,
        scale: { x: 1, y: 1, z: 1 },
      },
    },
  ],
};

test("turns the line into world space around the prop's projected midpoint", (): void => {
  const localShaft: IHumanRegripLine = requireMotionValue(prepareHumanRegripLine(PROP, "shaft"))(FRAME);
  assert.deepEqual(localShaft, {
    pivot: { x: 9, y: 20, z: 30 },
    direction: { x: -1, y: 0, z: 0 },
  });
  const withShapes = { ...PROP, shapes: [end("grip", 0.5), end("tip", 3.5)] };
  // The two half-metre ends span local X from 0 to 4, centred one metre from the site.
  assert.deepEqual(requireMotionValue(prepareHumanRegripLine(withShapes, "shaft"))(FRAME), {
    pivot: { x: 8, y: 20, z: 30 },
    direction: { x: -1, y: 0, z: 0 },
  });
});

test("refuses an unknown regrip axis and identifies the available site", (): void => {
  const result: ReturnType<typeof prepareHumanRegripLine> = prepareHumanRegripLine(PROP, "missing");
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]!.kind, "affordance");
  assert.equal(result.errors[0]!.axis, "move");
  assert.equal(result.errors[0]!.value, "missing");
  assert.deepEqual(result.errors[0]!.feasible, { kind: "alternatives", values: ["shaft"] });
});

function end(id: string, x: number): IAutoMoviePhysicalShapeSphere {
  return {
    id,
    kind: "sphere",
    material: "wood",
    radius: 0.5,
    transform: { position: { x, y: 0, z: 0 }, rotation: ROTATION },
  };
}

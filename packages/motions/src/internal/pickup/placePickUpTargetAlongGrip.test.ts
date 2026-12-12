import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieMotionHumanGrasp } from "@automovie/interface";


import { placePickUpTargetAlongGrip } from "./placePickUpTargetAlongGrip";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IPickUpAlongPropRead } from "./IPickUpAlongPropRead";

const TARGET: Pick<IAutoMovieMotionHumanGrasp.ITarget, "point" | "axis" | "width"> = {
  point: { x: 3, y: 1, z: 0 },
  axis: { x: 0, y: 1, z: 0 },
  width: 0.03,
};
const BAND: IAutoMovieAffordance = {
  id: "handle",
  kind: "bar",
  extent: null,
  length: 0.8,
  frame: {
    translation: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
  },
};

test("uses the handle length to shift only the grip point", (): void => {
  const placed: typeof TARGET = requireMotionValue(placePickUpTargetAlongGrip(
    {
      params: { prop: "case", handle: "handle", along: 0.75 },
      prop: (name: string): IPickUpAlongPropRead => {
        assert.equal(name, "case");
        return { prop: { affordances: [BAND] } };
      },
    },
    TARGET,
  ));
  assert.deepEqual(placed, { ...TARGET, point: { x: 3, y: 1.2, z: 0 } });
  assert.equal(TARGET.point.y, 1);
});

test("refuses an out-of-range share before reading the prop", (): void => {
  const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(
    placePickUpTargetAlongGrip(
        {
          params: { prop: "case", handle: "handle", along: -0.1 },
          prop: () => assert.fail("the prop must only be read after admission"),
        },
        TARGET,
    ),
  );
  assert.equal(refusal.kind, "parameter");
  assert.equal(refusal.axis, "along");
});

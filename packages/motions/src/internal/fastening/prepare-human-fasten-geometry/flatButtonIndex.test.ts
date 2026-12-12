import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineFilmTolerance } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePhysicalShapeBox,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { testAffordance } from "../../test/motions/testAffordance";
import { ORIGIN } from "../../reference-frames/ORIGIN";
import { flatButtonIndex } from "./flatButtonIndex";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

const HALF: number = Math.SQRT1_2;
const DEG: number = Math.PI / 180;
const CENTRE: IAutoMovieVector3 = { x: 0.01, y: 0.02, z: 0.03 };
const THICK: number = 0.0015;
const UPRIGHT: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
// A half turn about +X: the site's outward +Y faces world -Y.
const DOWN: IAutoMovieQuaternion = { x: 1, y: 0, z: 0, w: 0 };
const SLIDER: IAutoMovieAffordance = testAffordance("slider", "slider", CENTRE);
const TARGET: IAutoMovieMotionFrameTargetSite = {
  type: "site",
  entity: "fastener",
  site: "index",
};

/** A 12 by 3 by 12 mm button, its broad faces along its local Y. */
function box(rotation: IAutoMovieQuaternion = UPRIGHT): IAutoMoviePhysicalShapeBox {
  return {
    id: "button",
    kind: "box",
    material: "plastic",
    halfExtents: { x: 0.006, y: THICK, z: 0.006 },
    transform: { position: CENTRE, rotation },
  };
}

function face(
  id: string,
  offset: IAutoMovieVector3,
  rotation: IAutoMovieQuaternion,
  extra: Partial<IAutoMovieAffordance> = {},
): IAutoMovieAffordance {
  return testAffordance(
    id,
    "surface",
    {
      x: CENTRE.x + offset.x,
      y: CENTRE.y + offset.y,
      z: CENTRE.z + offset.z,
    },
    rotation,
    { materialPart: "button", ...extra },
  );
}

const THUMB: IAutoMovieAffordance = face("thumb", { x: 0, y: THICK, z: 0 }, UPRIGHT);
const INDEX: IAutoMovieAffordance = face(
  "index",
  { x: 0, y: -THICK, z: 0 },
  DOWN,
  { rides: "slider" },
);

function reader(index: IAutoMovieAffordance = INDEX): IAutoMovieMotionHumanPropReader {
  return {
    prop: {
      subject: "fastener",
      frame: ORIGIN,
      points: {},
      affordances: [SLIDER, THUMB, index],
    },
    frame: (): IAutoMovieRigidTransform => ORIGIN,
  };
}

function about(axis: IAutoMovieVector3, degrees: number): IAutoMovieQuaternion {
  const s: number = Math.sin((degrees * DEG) / 2);
  return { x: axis.x * s, y: axis.y * s, z: axis.z * s, w: Math.cos((degrees * DEG) / 2) };
}

function refused(value: (value: unknown) => boolean, run: () => Parameters<typeof readMotionFinding>[0]): void {
  const error: ReturnType<typeof readMotionFinding> = readMotionFinding(run());
  assert.equal(error.kind, "affordance");
  assert.equal(error.axis, "fastener.button");
  assert.ok(value(error.value));
}

describe("flatButtonIndex", () => {
  test("returns the index face opposite the thumb on the slider's box", () => {
    assert.equal(requireMotionValue(flatButtonIndex(reader(), TARGET, SLIDER, box(), THUMB)), INDEX);
    // The thumb on the box's -Y face takes the index onto its +Y face.
    const under: IAutoMovieAffordance = face("thumb", { x: 0, y: -THICK, z: 0 }, DOWN);
    const over: IAutoMovieAffordance = face("index", { x: 0, y: THICK, z: 0 }, UPRIGHT, {
      rides: "slider",
    });
    assert.equal(requireMotionValue(flatButtonIndex(reader(over), TARGET, SLIDER, box(), under)), over);
    // A box turned a quarter about +Z carries its broad faces onto world X.
    const turned: IAutoMovieQuaternion = { x: 0, y: 0, z: HALF, w: HALF };
    const left: IAutoMovieAffordance = face("thumb", { x: -THICK, y: 0, z: 0 }, turned);
    const right: IAutoMovieAffordance = face(
      "index",
      { x: THICK, y: 0, z: 0 },
      { x: 0, y: 0, z: -HALF, w: HALF },
      { rides: "slider" },
    );
    assert.equal(requireMotionValue(flatButtonIndex(reader(right), TARGET, SLIDER, box(turned), left)), right);
  });

  test("admits faces within the opposition and refinement bounds", () => {
    // cos 7 deg = 0.9925 clears the 0.99 opposition; cos 9 deg = 0.9877 fails.
    const tilted = (degrees: number): IAutoMovieAffordance =>
      face("thumb", { x: 0, y: THICK, z: 0 }, about({ x: 1, y: 0, z: 0 }, degrees));
    requireMotionValue(flatButtonIndex(reader(), TARGET, SLIDER, box(), tilted(7)));
    refused((value) => value === "thumb", () =>
      flatButtonIndex(reader(), TARGET, SLIDER, box(), tilted(9)),
    );
    const refinement: number = AutoMovieEngineFilmTolerance.REFINEMENT;
    const shifted = (by: number): IAutoMovieAffordance =>
      face("index", { x: by, y: -THICK, z: 0 }, DOWN, { rides: "slider" });
    requireMotionValue(flatButtonIndex(reader(shifted(0.9 * refinement)), TARGET, SLIDER, box(), THUMB));
    refused((value) => value === "index", () =>
      flatButtonIndex(reader(shifted(1.1 * refinement)), TARGET, SLIDER, box(), THUMB),
    );
  });

  test("refuses an index on the thumb's own face", () => {
    for (const index of [
      // Beside the thumb, facing into the box.
      face("index", { x: 0, y: THICK, z: 0 }, DOWN, { rides: "slider" }),
      // Beside the thumb, facing out with it.
      face("index", { x: 0, y: THICK, z: 0 }, UPRIGHT, { rides: "slider" }),
    ])
      refused((value) => value === "index", () =>
        flatButtonIndex(reader(index), TARGET, SLIDER, box(), THUMB),
      );
  });

  test("refuses a target that is not another face on the same prop", () => {
    for (const target of [
      { ...TARGET, entity: "other" },
      { ...TARGET, entity: undefined },
      { ...TARGET, site: "thumb" },
    ])
      refused((value) => value === target, () =>
        flatButtonIndex(reader(), target, SLIDER, box(), THUMB),
      );
    refused((value) => value === "missing", () =>
      flatButtonIndex(reader(), { ...TARGET, site: "missing" }, SLIDER, box(), THUMB),
    );
  });

  test("refuses faces that do not both ride the slider's box", () => {
    const indices: IAutoMovieAffordance[] = [
      { ...INDEX, kind: "handle" },
      { ...INDEX, rides: "other" },
      { ...INDEX, rides: undefined },
      { ...INDEX, follows: { type: "ratio", id: "slider", ratio: 1 } },
      { ...INDEX, materialPart: "cuff" },
    ];
    for (const index of indices)
      refused((value) => value === TARGET, () =>
        flatButtonIndex(reader(index), TARGET, SLIDER, box(), THUMB),
      );
    for (const thumb of [
      { ...THUMB, kind: "handle" as const },
      { ...THUMB, materialPart: undefined },
    ])
      refused((value) => value === TARGET, () =>
        flatButtonIndex(reader(), TARGET, SLIDER, box(), thumb),
      );
  });
});

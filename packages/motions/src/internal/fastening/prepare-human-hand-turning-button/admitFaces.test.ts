import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineFilmTolerance } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMoviePhysicalShapeBox,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { testAffordance } from "../../test/motions/testAffordance";
import { admitFaces } from "./admitFaces";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

const DEG: number = Math.PI / 180;
const CENTRE: IAutoMovieVector3 = { x: 0.01, y: 0.02, z: 0.03 };
const THICK: number = 0.0015;
// A third of a turn about (1, 1, 1): local X, Y and Z land on world Y, Z
// and X, so the box's broad faces face world +Z and -Z.
const CYCLE: IAutoMovieQuaternion = { x: 0.5, y: 0.5, z: 0.5, w: 0.5 };
const BOX: IAutoMoviePhysicalShapeBox = {
  id: "button",
  kind: "box",
  material: "plastic",
  halfExtents: { x: 0.006, y: THICK, z: 0.006 },
  transform: { position: CENTRE, rotation: CYCLE },
};
const HINGE: IAutoMovieAffordance = testAffordance("hinge", "hinge", CENTRE);

/** A site's rotation whose outward +Y is world +Z tilted `degrees` about +X. */
function about(degrees: number): IAutoMovieQuaternion {
  const half: number = ((90 - degrees) * DEG) / 2;
  return { x: Math.sin(half), y: 0, z: 0, w: Math.cos(half) };
}

const OUT: IAutoMovieQuaternion = about(0);
// A half turn about +X from `OUT`: outward +Y is world -Z.
const IN: IAutoMovieQuaternion = { x: -OUT.x, y: 0, z: 0, w: OUT.w };

/** A face offset from the box centre, turned `rotation`. */
function face(
  id: string,
  offset: IAutoMovieVector3,
  rotation: IAutoMovieQuaternion,
): IAutoMovieAffordance {
  return testAffordance(
    id,
    "surface",
    { x: CENTRE.x + offset.x, y: CENTRE.y + offset.y, z: CENTRE.z + offset.z },
    rotation,
    { rides: "hinge", materialPart: "button" },
  );
}

const TOP: IAutoMovieVector3 = { x: 0, y: 0, z: THICK };
const BOTTOM: IAutoMovieVector3 = { x: 0, y: 0, z: -THICK };
const THUMB: IAutoMovieAffordance = face("thumb", TOP, OUT);
const INDEX: IAutoMovieAffordance = face("index", BOTTOM, IN);

function refused(id: string, thumb: IAutoMovieAffordance, index: IAutoMovieAffordance): void {
  const error: ReturnType<typeof readMotionFinding> = readMotionFinding(admitFaces(BOX, HINGE, thumb, index));
  assert.equal(error.kind, "affordance");
  assert.equal(error.axis, "fastener.button");
  assert.equal(error.value, id);
}

describe("admitFaces", () => {
  test("admits outward faces at the opposite broad face centres", () => {
    requireMotionValue(admitFaces(BOX, HINGE, THUMB, INDEX));
    // The thumb's side picks the box's face: the swapped pair is admitted.
    requireMotionValue(admitFaces(BOX, HINGE, face("thumb", BOTTOM, IN), face("index", TOP, OUT)));
  });

  test("bounds the normal by its opposition and the centre by the refinement", () => {
    // cos 7 deg = 0.9925 clears the 0.99 opposition; cos 9 deg = 0.9877 fails.
    requireMotionValue(admitFaces(BOX, HINGE, face("thumb", TOP, about(7)), INDEX));
    refused("thumb", face("thumb", TOP, about(9)), INDEX);
    const refinement: number = AutoMovieEngineFilmTolerance.REFINEMENT;
    const shifted = (by: number): IAutoMovieAffordance =>
      face("index", { ...BOTTOM, x: by }, IN);
    requireMotionValue(admitFaces(BOX, HINGE, THUMB, shifted(0.9 * refinement)));
    refused("index", THUMB, shifted(1.1 * refinement));
  });

  test("refuses faces off the hinged box's material or motion", () => {
    const thumbs: IAutoMovieAffordance[] = [
      { ...THUMB, kind: "handle" },
      { ...THUMB, rides: "slider" },
      { ...THUMB, follows: { type: "ratio", id: "hinge", ratio: 1 } },
      { ...THUMB, materialPart: "cuff" },
    ];
    for (const thumb of thumbs) refused("thumb", thumb, INDEX);
    refused("index", THUMB, { ...INDEX, rides: undefined });
    refused("index", THUMB, { ...INDEX, materialPart: undefined });
  });

  test("refuses an index on the thumb's face and a thumb in the mid-plane", () => {
    // Beside the thumb, facing into the box or out with it.
    refused("index", THUMB, face("index", TOP, IN));
    refused("index", THUMB, face("index", TOP, OUT));
    // A thumb on neither broad face names no side.
    refused("thumb", face("thumb", { x: 0, y: 0, z: 0 }, OUT), INDEX);
  });
});

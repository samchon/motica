import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieMotionHumanInteractionMesh, IAutoMovieVector3 } from "@automovie/interface";

import { HUMAN_BODY_FIT_TOLERANCE } from "../body-fit/HUMAN_BODY_FIT_TOLERANCE";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { humanInteractionMeshAdapt } from "./humanInteractionMeshAdapt";

function signedSixVolume(
  a: IAutoMovieVector3,
  b: IAutoMovieVector3,
  c: IAutoMovieVector3,
  d: IAutoMovieVector3,
): number {
  return AutoMovieEngineVector3.dot(
    AutoMovieEngineVector3.subtract(b, a),
    AutoMovieEngineVector3.cross(
      AutoMovieEngineVector3.subtract(c, a),
      AutoMovieEngineVector3.subtract(d, a),
    ),
  );
}

describe("humanInteractionMeshAdapt", () => {
  test("adapts a 4-point tetrahedron to satisfy stretched bone lengths, contact offsets and world anchors without inversion", () => {
    const reference: readonly IAutoMovieVector3[] = [
      { x: 0, y: 0, z: 0 },
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 1, z: 0 },
      { x: 0, y: 0, z: 1 },
    ];
    const refSign: number = Math.sign(
      signedSixVolume(reference[0]!, reference[1]!, reference[2]!, reference[3]!),
    );

    const adapted: IAutoMovieMotionHumanInteractionMesh.IResult = requireMotionValue(humanInteractionMeshAdapt({
      reference,
      bones: [{ from: 0, to: 1, length: 1.25 }],
      contacts: [{ a: 3, b: 0, offset: { x: 0, y: 0, z: 1.1 } }],
      anchors: [{ index: 0, point: { x: 0.2, y: -0.1, z: 0.3 } }],
    }));

    assert.equal(adapted.points.length, 4);
    assert.ok(
      AutoMovieEngineVector3.distance(adapted.points[0]!, { x: 0.2, y: -0.1, z: 0.3 }) <=
        HUMAN_BODY_FIT_TOLERANCE,
    );
    assert.ok(
      Math.abs(
        AutoMovieEngineVector3.distance(adapted.points[0]!, adapted.points[1]!) - 1.25,
      ) <= HUMAN_BODY_FIT_TOLERANCE,
    );
    assert.ok(
      AutoMovieEngineVector3.distance(
        AutoMovieEngineVector3.subtract(adapted.points[3]!, adapted.points[0]!),
        { x: 0, y: 0, z: 1.1 },
      ) <= HUMAN_BODY_FIT_TOLERANCE,
    );
    const newVol: number = signedSixVolume(
      adapted.points[0]!,
      adapted.points[1]!,
      adapted.points[2]!,
      adapted.points[3]!,
    );
    assert.equal(Math.sign(newVol), refSign);
  });

  test("rejects meshes with fewer than four points, non-positive bone lengths, or out-of-range indices", () => {
    const four: readonly IAutoMovieVector3[] = [
      { x: 0, y: 0, z: 0 },
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 1, z: 0 },
      { x: 0, y: 0, z: 1 },
    ];
    const finding: IAutoMovieMotionError = readMotionFinding(
      humanInteractionMeshAdapt({ reference: four.slice(0, 3), bones: [], contacts: [] }),
    );
    assert.match(finding.reason, /at least four points/u);
    assert.equal(finding.path, "pose");
    assert.throws(
      () =>
        humanInteractionMeshAdapt({
          reference: four,
          bones: [{ from: 0, to: 1, length: 0 }],
          contacts: [],
        }),
      /positive length/u,
    );
    assert.throws(
      () =>
        humanInteractionMeshAdapt({
          reference: four,
          bones: [],
          contacts: [{ a: 0, b: 4 }],
        }),
      /needs two points/u,
    );
  });
});

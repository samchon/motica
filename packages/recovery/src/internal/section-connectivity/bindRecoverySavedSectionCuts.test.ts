import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieMeshPlaneContour,
  IAutoMoviePlaneFrame,
  IAutoMovieRecoveryIndexedMesh,
  IAutoMovieRecoverySavedSection,
  IAutoMovieRecoverySavedSectionCutsBinding,
  IAutoMovieRecoverySourceLineage,
} from "@automovie/interface";

import { prepareRecoveryMeshIncidence } from "../chart-topology/prepareRecoveryMeshIncidence";
import { prepareCutExact } from "../mesh-observations/prepareCutExact";
import { bindRecoverySavedSectionCuts } from "./bindRecoverySavedSectionCuts";

describe("bindRecoverySavedSectionCuts", (): void => {
  /** A closed right tetrahedron cut at z = 1 mm: one closed triangle crossing faces 1, 2 and 3. */
  const skin: IAutoMovieRecoveryIndexedMesh = {
    vertices: [[0, 0, 0], [3, 0, 0], [0, 3, 0], [0, 0, 3]],
    triangles: [[0, 2, 1], [0, 1, 3], [0, 3, 2], [1, 2, 3]],
    canon: Int32Array.of(0, 1, 2, 3),
  };
  const frame: IAutoMoviePlaneFrame = { origin: [0, 0, 0], n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] };
  const contours: IAutoMovieMeshPlaneContour[] = prepareCutExact(
    skin,
    skin.vertices.map((p: AutoMovieVector3Tuple): number => p[2]),
    true,
  )(frame, 1);
  const prepared = prepareRecoveryMeshIncidence({ triangles: skin.triangles, exactCoordinateAliases: false }, skin.vertices);
  const closed: IAutoMovieRecoverySourceLineage = {
    coordinateMm: 1,
    contourIndex: 0,
    sourceTriangleIds: [3, 1, 2],
    exactSourceTriangleIds: [1, 2, 3],
    publication: { success: true, type: "closed", loopIndex: 0, curveName: "tet" },
  };
  function bind(
    lineage: IAutoMovieRecoverySourceLineage[],
    raw: IAutoMovieMeshPlaneContour[] = contours,
  ): IAutoMovieRecoverySavedSectionCutsBinding.IResult {
    const saved: IAutoMovieRecoverySavedSection = {
      coordinateMm: 1,
      sourceIdentity: "source",
      sourceSelectionIdentity: "selection",
      observationIdentity: "observation",
      frame: { originMm: frame.origin, n: frame.n, u: frame.u, v: frame.v },
      exactCoordinateAliases: false,
      sourceLineage: lineage,
    };
    return bindRecoverySavedSectionCuts({ saved, contours: raw, prepared, checkpoint: (): undefined => undefined });
  }
  function refusal(lineage: IAutoMovieRecoverySourceLineage[], raw?: IAutoMovieMeshPlaneContour[]): string {
    const result = bind(lineage, raw);
    assert.ok(!result.success);
    assert.equal(result.value, null);
    return result.errors[0]!.reason;
  }

  test("binds the saved closed loop to the fresh cut's face support", (): void => {
    const result = bind([closed]);
    assert.ok(result.success && result.value !== null);
    const [lineage] = result.value.sourceLineage;
    assert.ok(lineage !== undefined);
    assert.deepEqual(
      [result.value.coordinateMm, result.value.observationIdentity, [...lineage.sourceTriangleIds].sort()],
      [1, "observation", [1, 2, 3]],
    );
    assert.deepEqual([...(lineage.exactSourceTriangleIds ?? [])].sort(), [1, 2, 3]);
    assert.deepEqual(lineage.publication, closed.publication);
    assert.deepEqual(result.value.rawContours, [
      { contourIndex: 0, closed: true, observationCount: 3, savedClosureCompared: true },
    ]);
  });

  test("leaves a failed publication's closure uncompared", (): void => {
    const result = bind([{ ...closed, publication: { success: false, type: "failed", diagnostic: "fit refused" } }]);
    assert.ok(result.success && result.value !== null);
    assert.equal(result.value.rawContours[0]?.savedClosureCompared, false);
  });

  test("refuses a saved population that is not the fresh cut's", (): void => {
    assert.equal(refusal([]), "Saved section 1: saved and raw contour counts differ");
    assert.equal(refusal([{ ...closed, coordinateMm: 2 }]), "Saved section 1: invalid, repeated or foreign raw contour ordinal");
    assert.equal(refusal([{ ...closed, contourIndex: 1 }]), "Saved section 1: invalid, repeated or foreign raw contour ordinal");
    assert.equal(refusal([{ ...closed, sourceTriangleIds: [1, 2, 4] }]), "Saved section 1: invalid original face-address population");
    assert.equal(refusal([{ ...closed, exactSourceTriangleIds: [1, 1, 2] }]), "Saved section 1: invalid original face-address population");
    assert.equal(
      refusal([{ ...closed, publication: { success: true, type: "closed", loopIndex: 0, curveName: " " } }]),
      "Saved section 1: invalid or repeated caller curve reference",
    );
    assert.equal(
      refusal([{ ...closed, publication: { success: false, type: "failed", diagnostic: "" } }]),
      "Saved section 1: failed publication has no saved diagnostic",
    );
    assert.equal(
      refusal([{ ...closed, publication: { success: true, type: "closed", loopIndex: 1, curveName: "tet" } }]),
      "Saved section 1: saved curve ordinals are not a complete publication population",
    );
  });

  test("refuses incidence and closure that disagree with the fresh cut", (): void => {
    assert.equal(refusal([{ ...closed, sourceTriangleIds: [1, 2] }]), "Saved section 1: broad source incidence differs at contour 0");
    assert.equal(refusal([{ ...closed, exactSourceTriangleIds: [0, 1, 2] }]), "Saved section 1: exact source incidence differs at contour 0");
    assert.equal(
      refusal([{ ...closed, publication: { success: true, type: "open", reportIndex: 0, curveName: "tet" } }]),
      "Saved section 1: saved closure/contact classification differs at contour 0",
    );
    assert.equal(
      refusal([{ ...closed, publication: { success: false, type: "degenerate" } }]),
      "Saved section 1: saved closure/contact classification differs at contour 0",
    );
  });

  test("throws when the cut omitted exact provenance", (): void => {
    const plain: IAutoMovieMeshPlaneContour[] = contours.map(
      (contour: IAutoMovieMeshPlaneContour): IAutoMovieMeshPlaneContour => ({ closed: contour.closed, pts: contour.pts }),
    );
    assert.throws(() => bind([closed], plain), /omitted exact source provenance/u);
  });
});

import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMoviePlaneFrame,
  IAutoMovieRecoveryIndexedMesh,
  IAutoMovieRecoverySectionObservation,
} from "@automovie/interface";

import { findRecoverySourceOrientation } from "../mesh-measurement/findRecoverySourceOrientation";
import { cutExact } from "../mesh-observations/cutExact";
import { observeRecoverySection } from "./observeRecoverySection";
import { requireRecoveryValue } from "../test/requireRecoveryValue";

describe("observeRecoverySection", (): void => {
  /** A closed right tetrahedron with outward faces and legs of 3 mm. */
  const skin: IAutoMovieRecoveryIndexedMesh = {
    vertices: [[0, 0, 0], [3, 0, 0], [0, 3, 0], [0, 0, 3]],
    triangles: [[0, 2, 1], [0, 1, 3], [0, 3, 2], [1, 2, 3]],
    canon: Int32Array.of(0, 1, 2, 3),
  };
  const key = (a: number, b: number): string => (a < b ? `${a},${b}` : `${b},${a}`);
  const faceEdges: Map<string, Set<number>> = new Map();
  const vertexFaces: Map<number, Set<number>> = new Map();
  skin.triangles.forEach((t: [number, number, number], face: number): void => {
    for (let k: number = 0; k < 3; k++) {
      const edge: string = key(t[k], t[(k + 1) % 3]);
      faceEdges.set(edge, (faceEdges.get(edge) ?? new Set()).add(face));
      vertexFaces.set(t[k], (vertexFaces.get(t[k]) ?? new Set()).add(face));
    }
  });
  function at(z: number): IAutoMovieRecoverySectionObservation.IInput {
    const plane: IAutoMoviePlaneFrame = { origin: [0, 0, z], n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] };
    return {
      coordinateMm: z,
      plane,
      contours: cutExact(skin, plane),
      faceEdges,
      vertexFaces,
      orientation: findRecoverySourceOrientation(skin),
      policy: { cornerDegrees: 45, toleranceMm: 0.01, maxSpans: 16 },
      name: "tet",
    };
  }

  test("fits the closed triangular section on its plane and reports its supporting faces", (): void => {
    const observed: IAutoMovieRecoverySectionObservation.IResult = requireRecoveryValue(observeRecoverySection(at(1)));
    assert.equal(observed.section.coordinateMm, 1);
    assert.equal(observed.section.loops.length, 1);
    assert.equal(observed.report.fits.length, 1);
    const curve = observed.section.loops[0].curve;
    assert.equal(curve.closed, true);
    assert.ok(curve.name.startsWith("tet"));
    // Every control of a fitted planar section stays on z = 1.
    for (const span of curve.spans) for (const point of span) assert.ok(Math.abs(point[2] - 1) <= 1e-9);
    // The z = 1 cut crosses edges 0-3, 1-3 and 2-3: their endpoints support the loop, and the
    // three side faces that share those edges carry it.
    assert.deepEqual([...observed.supports[0]].sort(), [0, 1, 2, 3]);
    assert.deepEqual([...observed.faces[0]].sort(), [1, 2, 3]);
    assert.ok(observed.observations > 0 && observed.spans >= curve.spans.length);
  });

  test("retains an isolated apex contact as an unsupported defect instead of a curve", (): void => {
    const observed: IAutoMovieRecoverySectionObservation.IResult = requireRecoveryValue(observeRecoverySection(at(3)));
    assert.equal(observed.section.loops.length, 0);
    assert.deepEqual(observed.report.isolatedContactsMm, [[0, 0, 3]]);
    assert.deepEqual(observed.report.diagnostics, ["Degenerate contour or isolated contact retained as unsupported"]);
    assert.equal(observed.defects.length, 1);
  });
});

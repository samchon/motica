import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieBicubicAtlasGeometry } from "@automovie/interface";

import { admitBicubicAtlas } from "./admitBicubicAtlas";

/** One affine unit-square patch over a 4 x 4 control grid, plus two spare controls. */
const plane = (): IAutoMovieBicubicAtlasGeometry => ({
  type: "bicubic-atlas",
  topologyDomain: "generic-plane",
  controls: [
    ...Array.from({ length: 16 }, (_: unknown, i: number): { x: number; y: number; z: number } => ({ x: (i % 4) / 3, y: Math.floor(i / 4) / 3, z: 0 })),
    { x: 5, y: 5, z: 5 },
    { x: 6, y: 6, z: 6 },
  ],
  patches: [{ id: "plane", controlIds: Array.from({ length: 16 }, (_: unknown, i: number): number => i) }],
  tolerance: 0.001,
  maxCells: 16,
  maxVertices: 128,
});

describe("admitBicubicAtlas", () => {
  test("keeps a valid patch and lists only the controls it uses", () => {
    const admitted = admitBicubicAtlas(plane());
    assert.ok(admitted.success);
    assert.deepEqual(admitted.value, {
      patches: [0],
      controls: Array.from({ length: 16 }, (_: unknown, i: number): number => i),
      diagnostics: [],
      boundaryAuthorities: [],
      boundaryBindings: [],
    });
  });

  test("omits invalid patches, unrepresentable controls and their dependants with diagnostics", () => {
    const atlas: IAutoMovieBicubicAtlasGeometry = plane();
    atlas.controls[16] = { x: 1e306, y: 0, z: 0 };
    atlas.patches.push(
      { id: "plane", controlIds: atlas.patches[0]!.controlIds },
      { id: "short", controlIds: [0, 1, 2] },
      { id: "bad", controlIds: [16, ...atlas.patches[0]!.controlIds.slice(1)] },
    );
    const admitted = admitBicubicAtlas(atlas);
    assert.ok(!admitted.success);
    assert.deepEqual(admitted.value?.patches, [0]);
    assert.deepEqual(admitted.errors.map((finding) => finding.reason), [
      "Unrepresentable model-metre coefficient at controls[16]",
      "Omitted structurally invalid patch at patches[1]",
      "Omitted structurally invalid patch at patches[2]",
      "Omitted structurally invalid patch at patches[3]",
    ]);
  });

  test("keeps a bound boundary authority's controls and drops an invalid binding's patch", () => {
    const atlas: IAutoMovieBicubicAtlasGeometry = plane();
    atlas.boundaryAuthorities = [{ id: "seam", controlIds: [0, 1, 2, 17] }];
    atlas.boundaryBindings = [{ patch: "plane", side: 0, authority: "seam", normalFan: "fan", start: 0, end: 1 }];
    const bound = admitBicubicAtlas(atlas);
    assert.ok(bound.success);
    assert.deepEqual(bound.value.boundaryAuthorities, atlas.boundaryAuthorities);
    assert.equal(bound.value.boundaryBindings.length, 1);
    assert.deepEqual(bound.value.controls, [...Array.from({ length: 16 }, (_: unknown, i: number): number => i), 17]);
    // A binding whose start equals its end omits its patch and leaves the authority unused.
    atlas.boundaryBindings = [{ ...atlas.boundaryBindings[0]!, end: 0 }];
    const omitted = admitBicubicAtlas(atlas);
    assert.ok(!omitted.success);
    assert.equal(omitted.value, null);
    assert.deepEqual(omitted.errors.map((finding) => finding.reason), ["Omitted incident patch for invalid canonical boundary binding plane:0"]);
  });

  test("reports empty input and source-fit metadata", () => {
    const empty = admitBicubicAtlas({ ...plane(), patches: [] });
    assert.ok(!empty.success);
    assert.equal(empty.value, null);
    assert.deepEqual(empty.errors.map((finding) => finding.reason), [
      "No declared bicubic patches; empty generated geometry is incomplete and has no source fallback",
    ]);
    const fit = (sourceFit: IAutoMovieBicubicAtlasGeometry["sourceFit"]): string[] => {
      const result = admitBicubicAtlas({ ...plane(), sourceFit });
      assert.ok(result.success);
      return result.warnings?.map((finding) => finding.reason) ?? [];
    };
    assert.deepEqual(fit({ qualified: false, maximumResidual: 0.5, diagnostics: ["coarse"], unqualifiedPatches: ["plane"] }), [
      "source-fit: coarse",
      "source-fit unqualified; 1 affected patches remain display candidates",
    ]);
    assert.deepEqual(fit({ qualified: true, maximumResidual: -1, diagnostics: [], unqualifiedPatches: [] }), [
      "Malformed source-fit qualification metadata; structural geometry remains displayable",
    ]);
  });

  test("refuses a blank domain and nonpositive or unrepresentable budgets", () => {
    for (const patch of [{ topologyDomain: " " }, { tolerance: 0 }, { tolerance: 1e306 }, { maxCells: 0 }, { maxVertices: 2 }]) {
      const result = admitBicubicAtlas({ ...plane(), ...patch });
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.match(result.errors[0]!.reason, /positive tolerance representable in millimetres/);
    }
  });
});

import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieCreateEllipticLoftAtlas, IAutoMovieEllipticLoftSpan } from "@automovie/interface";

import { createEllipticLoftAtlas } from "./createEllipticLoftAtlas";

const span = (lowerY: number, upperY: number, radius: [number, number, number, number] = [1, 1, 1, 1]): IAutoMovieEllipticLoftSpan => ({
  interval: { lowerY, upperY },
  radiusX: radius,
  radiusZ: [...radius],
  centreX: [0, 0, 0, 0],
  centreZ: [0, 0, 0, 0],
});
const input = (spans: IAutoMovieEllipticLoftSpan[]): IAutoMovieCreateEllipticLoftAtlas.IInput => ({
  loft: { spans },
  topologyDomain: "trunk",
  tolerance: 0.001,
  maxCells: 64,
  maxVertices: 512,
});

describe("createEllipticLoftAtlas", (): void => {
  test("rings each span row with twelve circle controls and four quarter patches", (): void => {
    const result = createEllipticLoftAtlas(input([span(0, 1, [2, 2, 2, 2])]));
    assert.ok(result.success);
    const { geometry, arcDeviationBound } = result.value;
    assert.equal(geometry.controls.length, 4 * 12);
    assert.deepEqual(geometry.patches.map((patch) => patch.id), ["span.0.quarter.0", "span.0.quarter.1", "span.0.quarter.2", "span.0.quarter.3"]);
    assert.deepEqual(geometry.patches[0]!.controlIds.slice(0, 4), [0, 1, 2, 3]);
    // The last quarter closes the ring back to the first control.
    assert.deepEqual(geometry.patches[3]!.controlIds.slice(0, 4), [9, 10, 11, 0]);
    assert.deepEqual(geometry.controls[0], { x: 2, y: 0, z: 0 });
    assert.deepEqual(geometry.controls[12 + 3], { x: 0, y: 1 / 3, z: -2 });
    assert.deepEqual(geometry.controls[36]!.y, 1);
    // Neighbouring quarters share one meridian side each.
    assert.equal(geometry.boundaryAuthorities!.length, 4 * 4 - 4);
    assert.equal(arcDeviationBound, 0.000273 * 2);
  });

  test("shares the seam row between adjacent spans", (): void => {
    const result = createEllipticLoftAtlas(input([span(0, 1), span(1, 3)]));
    assert.ok(result.success);
    const { geometry } = result.value;
    assert.equal(geometry.controls.length, 4 * 12 + 3 * 12);
    assert.equal(geometry.patches.length, 8);
    // The second span's first row is the first span's last row.
    assert.deepEqual(geometry.patches[4]!.controlIds.slice(0, 4), [36, 37, 38, 39]);
  });

  test("refuses empty or unbudgeted lofts, gapped intervals, flat radii and broken seams", (): void => {
    refuses(createEllipticLoftAtlas(input([])), /^An ordered elliptic loft, identity and positive atlas budgets are required$/);
    refuses(createEllipticLoftAtlas({ ...input([span(0, 1)]), topologyDomain: " " }), /identity and positive atlas budgets/);
    refuses(createEllipticLoftAtlas(input([span(0, 1), span(1.5, 2)])), /^Elliptic loft intervals must be increasing and exactly adjacent$/);
    refuses(createEllipticLoftAtlas(input([span(1, 1)])), /^Elliptic loft intervals must be increasing and exactly adjacent$/);
    refuses(createEllipticLoftAtlas(input([span(0, 1, [1, 0, 1, 1])])), /^Elliptic radii need positive controls$/);
    refuses(
      createEllipticLoftAtlas(input([span(0, 1), span(1, 2, [2, 2, 2, 2])])),
      /^Adjacent elliptic profiles must share their endpoint coefficients exactly$/,
    );
  });
});

function refuses(result: ReturnType<typeof createEllipticLoftAtlas>, reason: RegExp): void {
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.match(result.errors[0]!.reason, reason);
}

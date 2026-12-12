import assert from "node:assert/strict";
import { describe, it } from "vitest";

import { throwsError } from "@automovie/config";

import type { IHumanSelfContactMeasurement } from "./IHumanSelfContactMeasurement";
import type { IHumanSelfContactPocket } from "./IHumanSelfContactPocket";
import type { IHumanSelfContactSurface } from "./IHumanSelfContactSurface";
import type { IHumanSelfContactSurfaceQuery } from "./IHumanSelfContactSurfaceQuery";
import { prepareHumanSelfContactSurface } from "./prepareHumanSelfContactSurface";

describe("prepareHumanSelfContactSurface", (): void => {
  /**
   * @evidence contracts/development/common.md#meaningful-documentation Deepening a vertical dent should not make a distant sheet corner a nearest-feature candidate.
   * @evidence contracts/development/testing.md#behavioral-verification Count the first corner's X reads while moving the centre of a cup below a flat sheet. Keep its rim and all crossings fixed.
   * @evidence contracts/development/testing.md#independent-expectations The projection stays inside a sheet cell at (4, 6) mm. The opposite corner at (-20, -20) mm is farther away at every depth and needs only the same preparation work.
   */
  it("keeps a remote corner out of a deep pocket search", (): void => {
    const plane: Omit<IPiece, "region"> = sheet(18, 0.04 / 18, 0, false);
    const surface: IHumanSelfContactSurface = join([
      { region: 0, ...plane },
      { region: 1, ...cup(0.003, 0.001, 0.002, 0.004) },
    ]);
    const query: IHumanSelfContactSurfaceQuery =
      prepareHumanSelfContactSurface(surface);
    const centreZ: number = plane.positions.length + 2;
    function reads(depth: number): number {
      let count: number = 0;
      const posed: ArrayLike<number> = {
        ...surface.positions,
        length: surface.positions.length,
        [centreZ]: -depth,
        get 0(): number {
          ++count;
          return surface.positions[0]!;
        },
      };
      const [pair] = query.measure(posed).pairs;
      assert.ok(Math.abs(pair!.depth - depth) < 1e-12);
      return count;
    }
    assert.equal(reads(0.024), reads(0.002));
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Lateral overhang beyond an open region is not penetration depth.
   * @evidence contracts/development/testing.md#behavioral-verification Cross a finite square with a sloping triangle whose low edge extends beyond the square.
   * @evidence contracts/development/testing.md#independent-expectations The low edge is two millimetres below the sheet. Its near endpoint projects inside the square. The far endpoint lies 25 mm beyond the rim. One picometre covers rounding in closest point projection.
   */
  it("does not flood a crossing pocket beyond the opposing rim", (): void => {
    const surface: IHumanSelfContactSurface = join([
      { region: 0, ...sheet(4, 0.01, 0, false) },
      {
        region: 1,
        positions: [
          0.002, 0.003, -0.002,
          0.002, 0.009, 0.004,
          0.045, 0.003, -0.002,
        ],
        indices: [0, 1, 2],
      },
    ]);
    const [pair] = prepareHumanSelfContactSurface(surface).measure(
      surface.positions,
    ).pairs;
    assert.ok(pair!.crossings > 0);
    assert.ok(Math.abs(pair!.depth - 0.002) < 1e-12, String(pair!.depth));
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation A projection onto a rim vertex is independent of the order of its incident faces.
   * @evidence contracts/development/testing.md#behavioral-verification Repeat the two-millimetre crossing at a three-face fan, alternating between an interior and a boundary face first.
   * @evidence contracts/development/testing.md#independent-expectations The vertex on the rim is 25 mm sideways from the low tip. The other end of its horizontal edge remains two millimetres inside the sheet, to a picometre of rounding.
   */
  it("recognizes an open fan even through an interior incident face", (): void => {
    for (const order of [
      [0, 2, 3, 0, 1, 2, 0, 3, 4],
      [0, 3, 4, 0, 1, 2, 0, 2, 3],
    ]) {
      const surface: IHumanSelfContactSurface = join([
        {
          region: 0,
          positions: [
            0.02, 0.003, 0,
            0.02, 0.02, 0,
            -0.02, 0.02, 0,
            -0.02, -0.02, 0,
            0.02, -0.02, 0,
          ],
          indices: order,
        },
        {
          region: 1,
          positions: [
            0.002, 0.003, -0.002,
            0.002, 0.009, 0.004,
            0.045, 0.003, -0.002,
          ],
          indices: [0, 1, 2],
        },
      ]);
      const [pair] = prepareHumanSelfContactSurface(surface).measure(
        surface.positions,
      ).pairs;
      assert.ok(pair!.crossings > 0);
      assert.ok(Math.abs(pair!.depth - 0.002) < 1e-12, String(pair!.depth));
    }
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation The cone pierces a flat sheet at a known depth.
   * @evidence contracts/development/testing.md#behavioral-verification Bind and measure two named pieces as one surface.
   * @evidence contracts/development/testing.md#independent-expectations The tip projects inside the sheet. Its six-millimetre drop gives the depth to within a picometre of rounding.
   */
  it("reads a cone pressed through a sheet as one pair at the tip's depth", (): void => {
    const depth: number = 0.006;
    const surface: IHumanSelfContactSurface = join([
      { region: 0, ...sheet(4, 0.01, 0, false) },
      { region: 1, ...cone(0.004, 0.006, -depth, [0.004, 0.006]) },
    ]);
    const query = prepareHumanSelfContactSurface(surface);
    const measured: IHumanSelfContactMeasurement = query.measure(
      surface.positions,
    );
    assert.equal(measured.pairs.length, 1);
    const [pair] = measured.pairs;
    assert.deepEqual(pair!.regions, ["sheet", "cone"]);
    assert.ok(pair!.crossings > 0);
    assert.ok(pair!.crossingArea > 0);
    assert.ok(pair!.contactArea > 0);
    // The tip lies straight below the sheet's face, so its depth is exact.
    assert.ok(Math.abs(pair!.depth - depth) < 1e-12, `${pair!.depth}`);
    assert.ok(
      pair!.triangles.every(
        (t: number): boolean =>
          query.triangleRegions[t] === 0 || query.triangleRegions[t] === 1,
      ),
    );
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation The deepest part of a pocket can lie away from the crossing triangles.
   * @evidence contracts/development/testing.md#behavioral-verification Measure a cup with its centre below the first ring.
   * @evidence contracts/development/testing.md#independent-expectations The centre is nine millimetres below the plane. The six-millimetre ring cannot satisfy the picometre rounding allowance.
   */
  it("measures the depth of the deepest vertex, not the crossing corners", (): void => {
    // A ring of corners at a shallow depth around a deeper centre.
    const surface: IHumanSelfContactSurface = join([
      { region: 0, ...sheet(4, 0.01, 0, false) },
      { region: 1, ...cup(0.003, 0.006, 0.009, 0.004) },
    ]);
    const measured: IHumanSelfContactMeasurement = prepareHumanSelfContactSurface(
      surface,
    ).measure(surface.positions);
    assert.equal(measured.pairs.length, 1);
    assert.ok(Math.abs(measured.pairs[0]!.depth - 0.009) < 1e-12);
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation A single pair can have pockets in both directions, each with its own deepest point.
   * @evidence contracts/development/testing.md#behavioral-verification Measure two separated cone and sheet crossings with exchanged owners. Reuse the query with just one tip raised.
   * @evidence contracts/development/testing.md#independent-expectations The first plate has 25 points, the cone has 13 and the next plate has 25. The tips at combined vertices 25 and 63 are respectively six and three millimetres below the plates. Raising the second alone removes only its pocket.
   */
  it("keeps both deepest vertices in region order through a refit", (): void => {
    const plane: Omit<IPiece, "region"> = sheet(4, 0.01, 0, false);
    const shifted: number[] = plane.positions.map(
      (x: number, i: number): number => i % 3 === 0 ? x + 0.1 : x,
    );
    const surface: IHumanSelfContactSurface = join([
      { region: 0, ...plane },
      { region: 1, ...cone(0.004, 0.006, -0.006, [0.004, 0.006]) },
      { region: 1, positions: shifted, indices: plane.indices },
      { region: 0, ...cone(0.004, 0.006, -0.003, [0.104, 0.006]) },
    ]);
    const query: IHumanSelfContactSurfaceQuery = prepareHumanSelfContactSurface(surface);
    const first: IHumanSelfContactMeasurement = query.measure(surface.positions);
    const raised: Float64Array = Float64Array.from(surface.positions);
    raised[3 * 63 + 2] = 0.002;
    const second: IHumanSelfContactMeasurement = query.measure(raised);
    assert.equal(first.pairs[0]!.pockets?.[0]?.vertex, 63);
    assert.equal(first.pairs[0]!.pockets?.[1]?.vertex, 25);
    assert.ok(Math.abs(first.pairs[0]!.pockets![0]!.depth - 0.003) < 1e-12);
    assert.ok(Math.abs(first.pairs[0]!.pockets![1]!.depth - 0.006) < 1e-12);
    assert.equal(second.pairs[0]!.pockets?.[0], null);
    assert.equal(second.pairs[0]!.pockets?.[1]?.vertex, 25);
    assert.equal(first.pairs[0]!.depth, second.pairs[0]!.depth);
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation A welded tip can have two seam copies in the penetrating region even when the physical point's first copy belongs to the other region.
   * @evidence contracts/development/testing.md#behavioral-verification Swap the two tip copies across alternating faces of a cone. Keep their coordinates, labels and physical identity fixed.
   * @evidence contracts/development/testing.md#independent-expectations The 25 sheet vertices and the first physical copy precede the first cone-owned tip at index 26. Both copies reach six millimetres into the plane. Triangle order cannot change their canonical witness.
   */
  it("uses the first regional copy of a shared tip in either face order", (): void => {
    const tips: number[] = [];
    for (const reverse of [false, true]) {
      const piece: Omit<IPiece, "region"> = cone(0.004, 0.006, -0.006, [0.004, 0.006]);
      const tip: number[] = piece.positions.slice(0, 3);
      const copy: number = piece.positions.length / 3;
      piece.positions.push(...tip);
      for (let at: number = 0; at < piece.indices.length; at += 3)
        if ((at % 6 === 0) === reverse) piece.indices[at] = copy;
      const surface: IHumanSelfContactSurface = join([
        { region: 0, ...sheet(4, 0.01, 0, false) },
        { region: 0, positions: tip, indices: [] },
        { region: 1, ...piece },
      ]);
      const vertices: (number | null)[] = new Array<number | null>(
        surface.vertexRegions.length,
      ).fill(null);
      for (const v of [25, 26, 26 + copy]) vertices[v] = 0;
      surface.physicalVertices = { sources: [{ domain: "tip", id: 1 }], vertices };
      const result: IHumanSelfContactMeasurement =
        prepareHumanSelfContactSurface(surface).measure(surface.positions);
      const pocket: IHumanSelfContactPocket = result.pairs[0]!.pockets![1]!;
      assert.ok(Math.abs(pocket.depth - 0.006) < 1e-12);
      tips.push(pocket.vertex);
    }
    assert.deepEqual(tips, [26, 26]);
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation A boundary triangle's minority corner belongs to a different skin region.
   * @evidence contracts/development/testing.md#behavioral-verification Give the piercing cone's tip to the sheet. Its ring and every cone triangle still belong to the other region.
   * @evidence contracts/development/testing.md#independent-expectations The triangles still cross. Every cone-owned vertex lies above the sheet and every sheet grid point lies outside the cone. Neither direction has a penetrating vertex.
   */
  it("does not give a region another region's deepest corner", (): void => {
    const surface: IHumanSelfContactSurface = join([
      { region: 0, ...sheet(4, 0.01, 0, false) },
      { region: 1, ...cone(0.004, 0.006, -0.006, [0.004, 0.006]) },
    ]);
    surface.vertexRegions[25] = 0;
    const measured: IHumanSelfContactMeasurement =
      prepareHumanSelfContactSurface(surface).measure(surface.positions);
    assert.ok(measured.pairs[0]!.crossings > 0);
    assert.equal(measured.pairs[0]!.depth, 0);
    assert.deepEqual(measured.pairs[0]!.pockets, [null, null]);
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation A severe deep penetration must not read as a light surface press.
   * @evidence contracts/development/testing.md#behavioral-verification Measure a narrow cup whose first ring lies only one millimetre below the sheet.
   * @evidence contracts/development/testing.md#independent-expectations The centre projects inside the sheet sixty millimetres below its plane, with one picometre allowed for rounding.
   */
  it("follows a connected pocket beyond the allowed skin compression", (): void => {
    const surface: IHumanSelfContactSurface = join([
      { region: 0, ...sheet(4, 0.01, 0, false) },
      { region: 1, ...cup(0.003, 0.001, 0.06, 0.004) },
    ]);
    const [pair] = prepareHumanSelfContactSurface(surface).measure(
      surface.positions,
    ).pairs;
    assert.ok(Math.abs(pair!.depth - 0.06) < 1e-12, String(pair!.depth));
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Two opposed sheets are near each other and separate.
   * @evidence contracts/development/testing.md#behavioral-verification Measure square grids half a millimetre apart.
   * @evidence contracts/development/testing.md#independent-expectations The sheets cover one square of side forty millimetres. The area allowance of 1e-15 square metres covers summation error across both grids.
   */
  it("counts sheets facing within a millimetre as contact without crossing", (): void => {
    const surface: IHumanSelfContactSurface = join([
      { region: 0, ...sheet(4, 0.01, 0, false) },
      { region: 1, ...sheet(4, 0.01, 0.0005, true) },
    ]);
    const measured: IHumanSelfContactMeasurement = prepareHumanSelfContactSurface(
      surface,
    ).measure(surface.positions);
    assert.equal(measured.pairs.length, 1);
    const [pair] = measured.pairs;
    assert.equal(pair!.crossings, 0);
    assert.equal(pair!.depth, 0);
    assert.equal(pair!.crossingArea, 0);
    // Every triangle of both sheets faces the other: one sheet's area.
    assert.ok(Math.abs(pair!.contactArea - 0.04 * 0.04) < 1e-15);
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation A gap beyond the contact margin leaves no pair.
   * @evidence contracts/development/testing.md#behavioral-verification Place facing sheets five millimetres apart.
   * @evidence contracts/development/testing.md#independent-expectations Parallel planes remain five times the one-millimetre contact distance apart everywhere.
   */
  it("reports nothing for regions apart", (): void => {
    const surface: IHumanSelfContactSurface = join([
      { region: 0, ...sheet(4, 0.01, 0, false) },
      { region: 1, ...sheet(4, 0.01, 0.005, true) },
    ]);
    assert.deepEqual(
      prepareHumanSelfContactSurface(surface).measure(surface.positions).pairs,
      [],
    );
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation One prepared surface follows the cone into the sheet.
   * @evidence contracts/development/testing.md#behavioral-verification Reuse the query after lowering only the cone.
   * @evidence contracts/development/testing.md#independent-expectations Eight millimetres of travel consumes two millimetres of free space and leaves six of penetration, allowing a picometre of roundoff.
   */
  it("measures posed positions against the rest it was prepared on", (): void => {
    const rest: IHumanSelfContactSurface = join([
      { region: 0, ...sheet(4, 0.01, 0, false) },
      { region: 1, ...cone(0.004, 0.009, 0.002, [0.004, 0.006]) },
    ]);
    const query = prepareHumanSelfContactSurface(rest);
    assert.deepEqual(query.measure(rest.positions).pairs, []);
    // The cone lowered by eight millimetres presses its tip six below.
    const posed: number[] = Array.from(rest.positions);
    for (let v: number = 25; v < posed.length / 3; ++v)
      posed[3 * v + 2] = posed[3 * v + 2]! - 0.008;
    const [pair] = query.measure(posed).pairs;
    assert.ok(Math.abs(pair!.depth - 0.006) < 1e-12);
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation A single region can cross itself.
   * @evidence contracts/development/testing.md#behavioral-verification Assign both the cone and sheet to the same region.
   * @evidence contracts/development/testing.md#independent-expectations The tip sits three millimetres behind the sheet, with a picometre allowed for rounding.
   */
  it("reads a region crossing itself by its deepest crossing corner", (): void => {
    // The cone crosses one sheet triangle, below whose face its tip lies.
    const surface: IHumanSelfContactSurface = join([
      { region: 0, ...sheet(4, 0.01, 0, false) },
      { region: 0, ...cone(0.004, 0.006, -0.003, [0.003, 0.007]) },
    ]);
    const [pair] = prepareHumanSelfContactSurface(surface).measure(
      surface.positions,
    ).pairs;
    assert.deepEqual(pair!.regions, ["sheet", "sheet"]);
    assert.ok(pair!.crossings > 0);
    assert.ok(Math.abs(pair!.depth - 0.003) < 1e-12);
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Each posed vertex needs one region on the prepared surface.
   * @evidence contracts/development/testing.md#behavioral-verification Shorten the pose and the region map independently.
   * @evidence contracts/development/testing.md#independent-expectations A single vertex or label cannot describe all nine vertices of the grid.
   */
  it("refuses a pose or a region map of another vertex count", (): void => {
    const surface: IHumanSelfContactSurface = join([
      { region: 0, ...sheet(2, 0.01, 0, false) },
    ]);
    const query = prepareHumanSelfContactSurface(surface);
    assert.ok(throwsError(() => query.measure([0, 0, 0]), "vertex count"));
    assert.ok(
      throwsError(
        () =>
          prepareHumanSelfContactSurface({
            ...surface,
            vertexRegions: new Int32Array(1),
          }),
        "one region per vertex",
      ),
    );
  });
});

interface IPiece {
  region: number;
  positions: number[];
  indices: number[];
}

/** Square sheet of `n` by `n` cells at height `z`, facing +Z or, flipped, -Z. */
function sheet(
  n: number,
  cell: number,
  z: number,
  flipped: boolean,
): Omit<IPiece, "region"> {
  const positions: number[] = [];
  const indices: number[] = [];
  const half: number = (n * cell) / 2;
  for (let j: number = 0; j <= n; ++j)
    for (let i: number = 0; i <= n; ++i)
      positions.push(i * cell - half, j * cell - half, z);
  for (let j: number = 0; j < n; ++j)
    for (let i: number = 0; i < n; ++i) {
      const a: number = j * (n + 1) + i;
      const b: number = a + 1;
      const c: number = a + n + 1;
      const d: number = c + 1;
      if (flipped) indices.push(a, c, b, b, c, d);
      else indices.push(a, b, d, a, d, c);
    }
  return { positions, indices };
}

/**
 * Open cone of twelve sides, tip down at height `tip` below a ring of radius
 * `radius` at height `ring`, wound outward, its axis at `axis`.
 */
function cone(
  radius: number,
  ring: number,
  tip: number,
  axis: readonly [number, number],
): Omit<IPiece, "region"> {
  const sides: number = 12;
  const positions: number[] = [axis[0], axis[1], tip];
  const indices: number[] = [];
  for (let k: number = 0; k < sides; ++k) {
    const angle: number = (2 * Math.PI * k) / sides;
    positions.push(
      axis[0] + radius * Math.cos(angle),
      axis[1] + radius * Math.sin(angle),
      ring,
    );
  }
  for (let k: number = 0; k < sides; ++k)
    indices.push(0, 1 + ((k + 1) % sides), 1 + k);
  return { positions, indices };
}

/**
 * Open cup, axis at (4, 6) millimetres: a centre `deep` below the sheet, a
 * ring of radius `inner` `shallow` below it and a rim of radius `outer` above,
 * wound outward.
 */
function cup(
  inner: number,
  shallow: number,
  deep: number,
  outer: number,
): Omit<IPiece, "region"> {
  const sides: number = 12;
  const positions: number[] = [0.004, 0.006, -deep];
  for (const [radius, z] of [
    [inner, -shallow],
    [outer, 0.005],
  ] as const)
    for (let k: number = 0; k < sides; ++k) {
      const angle: number = (2 * Math.PI * k) / sides;
      positions.push(
        0.004 + radius * Math.cos(angle),
        0.006 + radius * Math.sin(angle),
        z,
      );
    }
  const indices: number[] = [];
  for (let k: number = 0; k < sides; ++k) {
    const next: number = (k + 1) % sides;
    indices.push(0, 1 + next, 1 + k);
    indices.push(1 + k, 1 + next, 1 + sides + next);
    indices.push(1 + k, 1 + sides + next, 1 + sides + k);
  }
  return { positions, indices };
}

/** One surface of the pieces, regions `sheet` and `cone`. */
function join(pieces: IPiece[]): IHumanSelfContactSurface {
  const positions: number[] = [];
  const indices: number[] = [];
  const regions: number[] = [];
  for (const piece of pieces) {
    const offset: number = positions.length / 3;
    positions.push(...piece.positions);
    indices.push(...piece.indices.map((index: number): number => index + offset));
    for (let v: number = 0; v < piece.positions.length / 3; ++v)
      regions.push(piece.region);
  }
  return {
    positions,
    indices,
    regions: ["sheet", "cone"],
    vertexRegions: Int32Array.from(regions),
  };
}

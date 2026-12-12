import { readGeometryFailureReason } from "../internal/geometry-result/readGeometryFailureReason";
import assert from "node:assert/strict";
import { requireGeometryValue } from "../internal/test/engine/geometry/requireGeometryValue";
import { describe, test } from "vitest";
import type {
  IAutoMovieConstructionRealization,
  IAutoMovieConstructionSplit,
  IAutoMovieConstructionSplitSeam,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineConstructionSplitSeam } from "../index";
import {
  ConstructionRead,
} from "../internal/test/engine/construction/ConstructionRead";
import {
  ConstructionSplitSeam as S,
} from "../internal/test/engine/construction/ConstructionSplitSeam";

describe("AutoMovieEngineConstructionSplitSeam.create", (): void => {
  /**
   * A split with a curved seam realizes its two bands along the seam and the
   * host's arcs.
   *
   * Fixture: `ConstructionSplitSeam` (host end circle R = 25 sqrt(1 - (30 /
   * 80)^2) mm at z = -30 split along [0, pi], forks A = (R, 0, -30) and B = (-R,
   * 0, -30), seam plane y = 0, legs at y = +-0.0105 with rails 0.03 m, profile
   * knots [0.008, 0.005], [0.0232, 0.006], [0.0383, 0.005] m, corner pi / 8, 32
   * columns, 4 rows).
   *
   * Scenarios:
   *
   * 1. No diagnostic; the faces are the host, both legs and both bands.
   * 2. Arc columns outside the corner window (2 <= k <= 14): the band copies the
   *    host's 2-jet (point within 1e-6 mm of the host's circle, cross direction
   *    and `uu / |u|^2` within 1e-9).
   * 3. Seam columns (17 <= k <= 31): the point lies in y = 0 within 1e-9 mm and on
   *    the seam within 1e-6 mm of `seam.at` at its arclength share; for 19 <= k
   *    <= 29 the cross direction is (0, 1, 0) for band a and (0, -1, 0) for band
   *    b within 1e-9 and the second derivative vanishes.
   * 4. Band a's chord column k is band b's 48 - k in the start cycles.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names host arc jets, seam-plane rulings, reversed band correspondence and face population.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes a curved-seam split and reads both band jets and start cycles against its host and seam curves.
   * @evidence contracts/development/testing.md#independent-expectations The authored host circle determines arc points. Straight cross-seam rulings have opposite y directions and zero second derivatives, and the reversed seam column is 48−k.
   */
  test("a split with a curved seam realizes its two bands along the seam and the host's arcs", (): void => {
    const n: number = S.COLUMNS;
    const m: number = n / 2;
    const real: IAutoMovieConstructionRealization.IRealization = S.realize(
      S.split(S.profile()),
    );
    assert.equal(real.diagnostics.length, 0, "diagnostics");
    const names: string = real.body.faces
      .map((f: { chain: string }): string => f.chain)
      .sort((x: string, y: string): number => (x < y ? -1 : x > y ? 1 : 0))
      .join(",");
    assert.equal(names, "band.a,band.b,leg.a,leg.b,trunk", "faces");
    const trunk: IAutoMovieSolidSurface = ConstructionRead.surface(real, "trunk");
    const made = AutoMovieEngineConstructionSplitSeam.create({
      host: trunk,
      station: 30,
      into: 1,
      seam: { startPhaseRad: 0, endPhaseRad: Math.PI },
      normal: [0, 0, -1],
      knots: S.KNOTS.map(({ alongM, depthM }) => ({
        alongMm: alongM * 1000,
        depthMm: depthM * 1000,
      })),
    });
    if (!made.success) throw new Error(`seam refused: ${readGeometryFailureReason(made)}`);
    const seam = made.value;

    const seamSides: [string, number, boolean][] = [
      ["band.a", 1, true],
      ["band.b", -1, false],
    ];
    for (const [name, side, reversed] of seamSides) {
      const band: IAutoMovieSolidSurface = ConstructionRead.surface(real, name);
      for (let k: number = m + 1; k < n; ++k) {
        const f: number = (k - m) / m;
        const b: IAutoMovieSolidSurface.IJet = requireGeometryValue(band.jet(0, S.clock(k)));
        assert.ok(Math.abs(b.p[1]) <= 1e-9, `${name} seam ${k} plane`);
        assert.ok(S.len(S.sub(b.p, seam.at(reversed ? 1 - f : f).point)) <= 1e-6, `${name} seam ${k} on the seam`);
        if (k >= m + 3 && k <= n - 3) {
          assert.ok(S.off(b.u, [0, side, 0]) <= 1e-9, `${name} seam ${k} ruling`);
          assert.ok(S.len(b.uu) <= 1e-9, `${name} seam ${k} second derivative`);
        }
      }
    }
    const arcs: [string, number][] = [
      ["band.a", 0],
      ["band.b", Math.PI],
    ];
    for (const [name, alpha] of arcs) {
      const band: IAutoMovieSolidSurface = ConstructionRead.surface(real, name);
      for (let k: number = 2; k <= m - 2; ++k) {
        const phi: number = alpha + (Math.PI * k) / m;
        const b: IAutoMovieSolidSurface.IJet = requireGeometryValue(band.jet(0, S.clock(k)));
        const h: IAutoMovieSolidSurface.IJet = requireGeometryValue(trunk.jet(30, phi));
        assert.ok(S.len(S.sub(b.p, [S.R * Math.cos(phi), S.R * Math.sin(phi), -30])) <=
            1e-6, `${name} arc ${k} point`);
        assert.ok(S.off(b.u, h.u) <= 1e-9, `${name} arc ${k} direction`);
        assert.ok(S.len(S.sub(S.bend(b), S.bend(h))) <= 1e-9, `${name} arc ${k} curvature`);
      }
    }
    function cycle(face: string, kind: string): number[] {
      return (
        real.body.faces
          .find((f: { chain: string }): boolean => f.chain === face)
          ?.cycles.find((c: { kind: string }): boolean => c.kind === kind)
          ?.points ?? []
      );
    }
    const startA: number[] = cycle("band.a", "start");
    const startB: number[] = cycle("band.b", "start");
    for (let k: number = m + 1; k < n; ++k)
      assert.deepEqual(startA[k], startB[3 * m - k], `shared id ${k}`);
    for (const id of ["a", "b"]) {
      const bandEnd: number[] = cycle(`band.${id}`, "end");
      const ids: Set<number> = new Set(bandEnd);
      const child = real.body.faces.find((face) => face.chain === `leg.${id}`);
      assert.ok(ids.size === n &&
          child?.cycles.some(
            (rail) =>
              rail.points.length === n && rail.points.every((id) => ids.has(id)),
          ) === true, `the child rail and band end publish the same physical ids for ${id}`);
    }
  });

  /**
   * `AutoMovieEngineConstructionSplitSeam.create` builds a curved seam on a
   * realized host that leaves both forks along the host's own surface.
   *
   * Fixture: `ConstructionSplitSeam` (host end circle R = 25 sqrt(1 - (30 /
   * 80)^2) mm at z = -30 split along [0, pi], forks A = (R, 0, -30) and B = (-R,
   * 0, -30), seam plane y = 0, legs at y = +-0.0105 with rails 0.03 m, profile
   * knots [0.008, 0.005], [0.0232, 0.006], [0.0383, 0.005] m, corner pi / 8, 32
   * columns, 4 rows).
   *
   * Scenarios:
   *
   * 1. The seam's ends are A and B within 1e-9 mm; its tangent at A is the host's
   *    station direction out of the end read on the host's realized surface (in y
   *    = 0, within 0.05 of the closed form (r'(s), 0, -1) with r'(0.03) = -0.025
   *    (0.03 / 0.08^2) / sqrt(1 - (0.03 / 0.08)^2)), and at B the reverse of the
   *    host's, within 1e-9.
   * 2. It passes through every knot (nearest of 401 shares refined by 60
   *    golden-section steps, within 1e-6 mm), and every point lies in y = 0
   *    within 1e-9 mm.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names endpoint positions and tangents, authored knot reach and the common seam plane.
   * @evidence contracts/development/testing.md#behavioral-verification Creates the actual seam from a realized host and samples positions, endpoint directions and nearest profile knots.
   * @evidence contracts/development/testing.md#independent-expectations The known ring gives A and B. Differentiating its radius law gives the outward station direction. The listed knots and y = 0 constrain the entire seam.
   */
  test("`AutoMovieEngineConstructionSplitSeam.create` builds a curved seam on a realized host that leaves both forks along the host's own surface", (): void => {
    const real: IAutoMovieConstructionRealization.IRealization = S.realize(
      S.split(S.profile()),
    );
    const trunk: IAutoMovieSolidSurface = ConstructionRead.surface(real, "trunk");
    const made: ReturnType<typeof AutoMovieEngineConstructionSplitSeam.create> =
      AutoMovieEngineConstructionSplitSeam.create({
        host: trunk,
        station: 30,
        into: 1,
        seam: { startPhaseRad: 0, endPhaseRad: Math.PI },
        normal: [0, 0, -1],
        knots: S.KNOTS.map(({ alongM, depthM }) => ({
          alongMm: alongM * 1000,
          depthMm: depthM * 1000,
        })),
      });
    if (!made.success) throw new Error(`seam refused: ${readGeometryFailureReason(made)}`);
    const seam: IAutoMovieConstructionSplitSeam.ISeam = made.value;
    const A: S.V3 = [S.R, 0, -30];
    const B: S.V3 = [-S.R, 0, -30];
    assert.ok(S.len(S.sub(seam.at(0).point, A)) <= 1e-9, "end A");
    assert.ok(S.len(S.sub(seam.at(1).point, B)) <= 1e-9, "end B");
    const outA: S.V3 = S.unit(requireGeometryValue(trunk.jet(30, 0)).u);
    const outB: S.V3 = S.unit(requireGeometryValue(trunk.jet(30, Math.PI)).u);
    assert.ok(Math.abs(outA[1]) <= 1e-12 && Math.abs(outB[1]) <= 1e-12, "symmetric fork directions");
    assert.ok(S.off(outA, [S.SLOPE, 0, -1]) < 0.05, "fork direction near the closed form");
    assert.ok(S.off(seam.at(0).tangent, outA) <= 1e-9, "tangent at A");
    assert.ok(S.off(seam.at(1).tangent, S.scaled(outB, -1)) <= 1e-9, "tangent at B");
    const samples: S.V3[] = Array.from(
      { length: 401 },
      (_: unknown, i: number): S.V3 => seam.at(i / 400).point,
    );
    assert.ok(samples.every((p: S.V3): boolean => Math.abs(p[1]) <= 1e-9), "seam stays in its plane");
    for (const { alongM: along, depthM: depth } of S.KNOTS) {
      const knot: S.V3 = [S.R - along * 1000, 0, -30 - depth * 1000];
      function distance(t: number): number {
        return S.len(S.sub(seam.at(t).point, knot));
      }
      let best: number = 0;
      samples.forEach((p: S.V3, i: number): void => {
        if (S.len(S.sub(p, knot)) < S.len(S.sub(samples[best]!, knot))) best = i;
      });
      let lo: number = Math.max(0, (best - 1) / 400);
      let hi: number = Math.min(1, (best + 1) / 400);
      const g: number = (Math.sqrt(5) - 1) / 2;
      for (let i: number = 0; i < 60; ++i) {
        const x1: number = hi - g * (hi - lo);
        const x2: number = lo + g * (hi - lo);
        if (distance(x1) < distance(x2)) hi = x2;
        else lo = x1;
      }
      assert.ok(distance((lo + hi) / 2) <= 1e-6, `knot (${along}, ${depth})`);
    }
  });

  /**
   * Where a curved seam leaves a fork, each band meets the host G1; the straight
   * chord leaves a crease.
   *
   * Fixture: `ConstructionSplitSeam` (host end circle R = 25 sqrt(1 - (30 /
   * 80)^2) mm at z = -30 split along [0, pi], forks A = (R, 0, -30) and B = (-R,
   * 0, -30), seam plane y = 0, legs at y = +-0.0105 with rails 0.03 m, profile
   * knots [0.008, 0.005], [0.0232, 0.006], [0.0383, 0.005] m, corner pi / 8, 32
   * columns, 4 rows).
   *
   * Scenarios:
   *
   * 1. Band a's cross direction at the fork columns 0 and 16 is the inward diagonal
   *    (d + y_a) / sqrt 2, with d the host's realized station direction out of
   *    the end and y_a = (0, 1, 0) the ruling toward band a's arc, within 1e-9;
   *    and the band's normal agrees with the host's within 1 degree (the strip is
   *    refined so each one-sided chord deviates from its side's tangent by at
   *    most half a degree).
   * 2. Without a profile (the straight chord) the same reading at column 0 exceeds
   *    20 degrees.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the diagonal fork departure, G1 agreement and the straight-chord crease control.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes curved and straight seams, measuring the band's cross direction and normals on the same host fork.
   * @evidence contracts/development/testing.md#independent-expectations The normalized sum of the host's outward station direction and band ruling fixes the diagonal. G1 requires matching surface normals within the independently stated angular sampling bound.
   */
  test("where a curved seam leaves a fork, each band meets the host G1", (): void => {
    const m: number = S.COLUMNS / 2;
    const real: IAutoMovieConstructionRealization.IRealization = S.realize(
      S.split(S.profile()),
    );
    const trunk: IAutoMovieSolidSurface = ConstructionRead.surface(real, "trunk");
    const band: IAutoMovieSolidSurface = ConstructionRead.surface(real, "band.a");
    const corners: [number, number][] = [
      [0, 0],
      [m, Math.PI],
    ];
    for (const [k, phi] of corners) {
      const diagonal: S.V3 = S.unit(requireGeometryValue(trunk.jet(30, phi)).u);
      diagonal[1] += 1;
      assert.ok(S.off(requireGeometryValue(band.jet(0, S.clock(k))).u, diagonal) <= 1e-9, `column ${k} diagonal`);
      assert.ok(S.fork(real, "band.a", k, phi) < 1, `column ${k} normals`);
    }
    const straight: IAutoMovieConstructionRealization.IRealization = S.realize(
      S.split(undefined),
    );
    assert.ok(S.fork(straight, "band.a", 0, 0) > 20, "straight chord crease");
  });

  /**
   * A curved-seam split refuses a profile it cannot realize.
   *
   * Fixture: `ConstructionSplitSeam` (host end circle R = 25 sqrt(1 - (30 /
   * 80)^2) mm at z = -30 split along [0, pi], forks A = (R, 0, -30) and B = (-R,
   * 0, -30), seam plane y = 0, legs at y = +-0.0105 with rails 0.03 m, profile
   * knots [0.008, 0.005], [0.0232, 0.006], [0.0383, 0.005] m, corner pi / 8, 32
   * columns, 4 rows).
   *
   * Scenarios:
   *
   * 1. A corner of pi / 2 is refused by admission naming "corner".
   * 2. Two knots at the same place are refused by admission naming "knot".
   * 3. A last knot at 0.05 m, beyond the 0.0463 m chord, leaves one diagnostic on
   *    the split naming the seam and no band.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names invalid corner, duplicate knot and local rejection of an out-of-span profile.
   * @evidence contracts/development/testing.md#behavioral-verification Runs each malformed profile separately, observing admission exceptions or the retained realization diagnostic and band population.
   * @evidence contracts/development/testing.md#independent-expectations The corner must stay below its upper angle. Coincident knots violate strict order. A 50 mm last knot cannot fit inside the authored 46.3 mm chord.
   */
  test("a curved-seam split refuses a profile it cannot realize", (): void => {
    const bad: [IAutoMovieConstructionSplit.IProfile, string][] = [
      [{ knots: S.KNOTS, corner: Math.PI / 2 }, "corner"],
      [
        {
          knots: [
            { alongM: 0.01, depthM: 0.005 },
            { alongM: 0.01, depthM: 0.005 },
          ],
          corner: S.CORNER,
        },
        "knot",
      ],
    ];
    for (const [profile, word] of bad) {
      let message: string = "admitted";
      try {
        S.realize(S.split(profile));
      } catch (error: unknown) {
        message = error instanceof Error ? error.message : "refused";
      }
      assert.ok(message.includes(word), `a bad ${word}`);
    }
    const beyond: IAutoMovieConstructionRealization.IRealization = S.realize(
      S.split({ knots: [{ alongM: 0.05, depthM: 0.005 }], corner: S.CORNER }),
    );
    const kept: string = beyond.body.faces
      .map((f: { chain: string }): string => f.chain)
      .join(",");
    assert.ok(beyond.diagnostics.some(
        (d: { node: string; detail: string }): boolean =>
          d.node === "split.legs" && d.detail.includes("seam"),
      ), "a knot beyond the chord");
    assert.ok(!kept.includes("band"), "no band");
  });

  /**
   * A seam that runs out along the host before it turns across the end realizes
   * when its children are matched by length.
   *
   * Fixture: `ConstructionSplitSeam` (host end circle R = 25 sqrt(1 - (30 /
   * 80)^2) mm at z = -30 split along [0, pi], forks A = (R, 0, -30) and B = (-R,
   * 0, -30), seam plane y = 0, legs at y = +-0.0105 with rails 0.03 m, profile
   * knots [0.008, 0.005], [0.0232, 0.006], [0.0383, 0.005] m, corner pi / 8, 32
   * columns, 4 rows).
   *
   * Knots here: [0, 0.004], [0.006, 0.007], then the fixture's last two; the
   * first knot stands straight out of fork A, which the chord's parameter could
   * not hold.
   *
   * Scenarios:
   *
   * 1. Matched to its children by length (the loop that runs out is not star-shaped
   *    about a rail's centroid) it realizes with no diagnostic and both bands.
   * 2. The seam passes within 0.01 mm of (R, 0, -34) mm on 4001 shares (their
   *    spacing is 0.015 mm), and over its first 3 mm of length runs less than 1
   *    mm along the chord while it stands more than 2.5 mm out.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names length-based correspondence, the non-star-shaped start and measured runout.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes the length-matched fixture and samples the seam densely around the authored out-of-fork knot.
   * @evidence contracts/development/testing.md#independent-expectations The first knot is 4 mm along the host from A and zero along the chord. The initial path therefore advances outward much more than it advances across the chord.
   */
  test("a seam that runs out along the host before it turns across the end realizes when its children are matched by length", (): void => {
    const knots: IAutoMovieConstructionSplit.IProfileKnot[] = [
      { alongM: 0, depthM: 0.004 },
      { alongM: 0.006, depthM: 0.007 },
      S.KNOTS[1]!,
      S.KNOTS[2]!,
    ];
    const out: IAutoMovieConstructionRealization.IRealization = S.realize(
      S.split({ knots, corner: S.CORNER }, true),
    );
    assert.equal(out.diagnostics.length, 0, "diagnostics");
    assert.equal(out.body.faces.filter((f: { chain: string }): boolean =>
        f.chain.startsWith("band."),
      ).length, 2, "bands");
    const made: ReturnType<typeof AutoMovieEngineConstructionSplitSeam.create> =
      AutoMovieEngineConstructionSplitSeam.create({
        host: ConstructionRead.surface(out, "trunk"),
        station: 30,
        into: 1,
        seam: { startPhaseRad: 0, endPhaseRad: Math.PI },
        normal: [0, 0, -1],
        knots: knots.map(
          ({
            alongM,
            depthM,
          }): IAutoMovieConstructionSplitSeam.IProfileKnotMm => ({
            alongMm: alongM * 1000,
            depthMm: depthM * 1000,
          }),
        ),
      });
    if (!made.success) throw new Error(`run-out seam refused: ${readGeometryFailureReason(made)}`);
    const ran: IAutoMovieConstructionSplitSeam.ISeam = made.value;
    let nearest: number = Infinity;
    for (let i: number = 0; i <= 4000; ++i)
      nearest = Math.min(
        nearest,
        S.len(S.sub(ran.at(i / 4000).point, [S.R, 0, -34])),
      );
    const early: readonly number[] = ran.at(3 / ran.length).point;
    assert.ok(nearest <= 0.01, "passes the first knot");
    assert.ok(S.R - early[0]! < 1, "runs out along the host");
    assert.ok(-(early[2]! + 30) > 2.5, "stands out");
  });

  /**
   * The curved-seam split's skin is watertight.
   *
   * Fixture: `ConstructionSplitSeam` with its profile, realized with its skin at
   * chord 1e-4 m.
   *
   * Scenarios:
   *
   * 1. Every edge of the skin is used by exactly two triangles except the edges on
   *    the free ends (z = 0.06 and z = -0.11 m), and none by more.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the closed curved-seam interior and two specified free-end planes.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes the profiled split at the stated chord and counts incidences on its emitted triangle edges.
   * @evidence contracts/development/testing.md#independent-expectations Each interior edge of the watertight surface must have exactly two uses. The specified free-end planes explain the permitted boundary edges.
   */
  test("the curved-seam split's skin is watertight", (): void => {
    const real = S.realize(S.split(S.profile()), true);
    assert.equal(real.diagnostics.length, 0, "diagnostics");
    const uses: Map<string, number> = new Map();
    const ix: number[] = real.mesh.indices;
    for (let t: number = 0; t + 2 < ix.length; t += 3)
      for (let e: number = 0; e < 3; ++e) {
        const a: number = ix[t + e]!;
        const b: number = ix[t + ((e + 1) % 3)]!;
        const key: string = a < b ? `${a},${b}` : `${b},${a}`;
        uses.set(key, (uses.get(key) ?? 0) + 1);
      }
    function free(v: number): boolean {
      return [0.06, -0.11].some(
        (z: number): boolean =>
          Math.abs(real.mesh.positions[3 * v + 2]! - z) < 1e-7,
      );
    }
    let open: number = 0;
    let over: number = 0;
    for (const [key, count] of uses) {
      if (count > 2) ++over;
      if (
        count === 1 &&
        !key.split(",").every((v: string): boolean => free(Number(v)))
      )
        ++open;
    }
    assert.equal(open, 0, "open edges");
    assert.equal(over, 0, "over-used edges");
  });
});

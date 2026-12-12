import { readGeometryRefusal } from "../internal/test/engine/geometry/readGeometryRefusal";
import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { requireGeometryValue } from "../internal/test/engine/geometry/requireGeometryValue";
import { describe, test } from "vitest";
import type {
  IAutoMovieResult,
  AutoMovieVector3Tuple,
  IAutoMovieConstructionFill,
  IAutoMovieConstructionKnot,
  IAutoMovieConstructionNode,
  IAutoMovieConstructionOutline,
  IAutoMovieConstructionRealization,
  IAutoMovieConstructionSplit,
  IAutoMovieConstructionView,
  IAutoMovieLoftChain,
  IAutoMovieLoftRelief,
  IAutoMovieSolidIntersection,
  IAutoMovieSolidJoin,
  IAutoMovieSolidSurface,
  IAutoMovieVector3,
  IAutoMovieViewPart,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import {
  AutoMovieEngineConstruction,
  AutoMovieEngineConstructionAdmission,
  AutoMovieEngineConstructionSeeds,
  AutoMovieEngineConstructionWidths,
  AutoMovieEngineLoftPoint,
  AutoMovieEngineSolidVector as Vector,
  AutoMovieEngineText,
  AutoMovieEngineViewAxis,
  AutoMovieEngineViewLoft,
  AutoMovieEngineViewSection,
} from "../index";
import {
  ConstructionChecks,
} from "../internal/test/engine/construction/ConstructionChecks";
import {
  ConstructionRead,
} from "../internal/test/engine/construction/ConstructionRead";
import {
  ConstructionShapes,
} from "../internal/test/engine/construction/ConstructionShapes";
import {
  ConstructionSplitCompose as C,
} from "../internal/test/engine/construction/ConstructionSplitCompose";
import {
  ConstructionSplitFan as F,
} from "../internal/test/engine/construction/ConstructionSplitFan";

type V3 = [number, number, number];

type P2 = [number, number];

function normalCurvature(
  j: IAutoMovieSolidSurface.IJet,
  normal: AutoMovieVector3Tuple,
  direction: AutoMovieVector3Tuple,
): number {
  const mixed: number = Vector.dot(j.u, j.v);
  const [a, b] = Vector.solve2(
    Vector.dot(j.u, j.u),
    mixed,
    mixed,
    Vector.dot(j.v, j.v),
    [Vector.dot(j.u, direction), Vector.dot(j.v, direction)],
  )!;
  return Vector.dot(
    normal,
    Vector.combine([
      [a * a, j.uu],
      [2 * a * b, j.uv],
      [b * b, j.vv],
    ]),
  );
}

describe("AutoMovieEngineConstruction.realize", (): void => {
  /**
   * A `continue` node realizes its part's end on its host's end: the two faces
   * share one ring, and the skin runs across it with equal value, slope and
   * curvature (C2).
   *
   * Construction: a trunk cylinder of radius 0.02 m and length 0.1 m running down
   * from z = 0, continued at its top by a neck cylinder of radius 0.015 m and
   * length 0.06 m that starts at z = -0.1 m.
   *
   * Scenarios:
   *
   * 1. Realized at chord 1e-4, the construction records no diagnostic, and at 64
   *    phases the neck's first section equals the trunk's last (station 100 mm)
   *    in value, station slope and station curvature, each within 1e-9 of the
   *    trunk's size.
   * 2. The same comparison against the trunk's middle (station 50 mm) does find a
   *    difference, so the equality above is not vacuous.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names continuation at the host end, equality through the second station derivative and an interior-ring control.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes the trunk and continuation, then compares their returned radius, slope and curvature at 64 phases on the joined ends.
   * @evidence contracts/development/testing.md#independent-expectations C2 continuation requires equal value, first and second station derivatives at the same ring. Reading the host's middle supplies a separate geometric section that must differ.
   */
  test("a `continue` node realizes its part's end on its host's end", (): void => {
    const host: IAutoMovieConstructionNode = ConstructionShapes.cylinder(
      "trunk",
      ConstructionShapes.DOWN,
      0.02,
      0.1,
    );
    const part: IAutoMovieConstructionNode = ConstructionShapes.cylinder(
      "neck",
      { ...ConstructionShapes.DOWN, origin: { x: 0, y: 0, z: -0.1 } },
      0.015,
      0.06,
    );
    const tree: IAutoMovieConstructionNode = {
      type: "continue",
      name: "join.neck",
      host,
      hostFace: "trunk",
      hostEnd: "top",
      part,
      partFace: "neck",
      partEnd: "bottom",
    };
    const real: IAutoMovieConstructionRealization.IRealization =
      AutoMovieEngineConstruction.realize(
        { name: "made", root: tree },
        { chord: 1e-4 },
      );
    assert.equal(real.diagnostics.length, 0, "diagnostics");
    const trunk: IAutoMovieSolidSurface = ConstructionRead.surface(real, "trunk");
    const neck: IAutoMovieSolidSurface = ConstructionRead.surface(real, "neck");
    assert.deepEqual(ConstructionChecks.shared(trunk, 100, neck, 0, 1, 64, 1e-9 * 20), [], "shared end");
    assert.ok(ConstructionChecks.shared(trunk, 50, neck, 0, 1, 64, 1e-9 * 20).length !==
        0, "middle differs");
  });

  /**
   * A construction's fills fair the drawn skin about their datum points.
   *
   * Construction: the merged assembly (left grouping) at chord 1e-4; the datum is
   * one of its own skin vertices (the middle one); fill radius 5 mm.
   *
   * Scenarios:
   *
   * 1. A fill at that skin vertex records no diagnostic, keeps every index, moves at
   *    least one vertex, and moves only vertices within three radii of the
   *    point.
   * 2. A fill whose point stands 0.1 m off the skin records exactly one diagnostic
   *    of contract `fill` and leaves the skin as the plain assembly's.
   * 3. A realized face address fairs the same disc as its world point.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes the in-memory assembly, radius and three fill decisions.
   * @evidence contracts/development/testing.md#behavioral-verification Runs the public construction realizer with world and face-addressed fills.
   * @evidence contracts/development/testing.md#independent-expectations The mesh indices must be preserved, an off-skin datum must leave all positions fixed, and two descriptions of one physical datum must produce identical positions.
   */
  test("a construction's fills fair the drawn skin about their datum points", (): void => {
    function realize(
      fills: IAutoMovieConstructionFill[],
    ): IAutoMovieConstructionRealization.IRealization {
      return AutoMovieEngineConstruction.realize(
        {
          name: "made.fill",
          root: ConstructionShapes.assembly(1, "left"),
          fills,
        },
        { chord: 1e-4 },
      );
    }
    const plain: IAutoMovieConstructionRealization.IRealization = realize([]);
    const p: number[] = plain.mesh.positions;
    const v: number = Math.floor(p.length / 6);
    const point: [number, number, number] = [
      p[3 * v]!,
      p[3 * v + 1]!,
      p[3 * v + 2]!,
    ];
    const radius: number = 0.005;

    const filled: IAutoMovieConstructionRealization.IRealization = realize([
      { point, radius },
    ]);
    assert.equal(filled.diagnostics.length, 0, "on-skin diagnostics");
    assert.deepEqual(filled.mesh.indices, plain.mesh.indices, "indices");
    let moved: number = 0;
    for (let k: number = 0; 3 * k < p.length; k++) {
      const d: number = Math.hypot(
        filled.mesh.positions[3 * k]! - p[3 * k]!,
        filled.mesh.positions[3 * k + 1]! - p[3 * k + 1]!,
        filled.mesh.positions[3 * k + 2]! - p[3 * k + 2]!,
      );
      if (!(d > 0)) continue;
      ++moved;
      const far: number = Math.hypot(
        p[3 * k]! - point[0],
        p[3 * k + 1]! - point[1],
        p[3 * k + 2]! - point[2],
      );
      assert.ok(far <= 3 * radius, `vertex ${k} within three radii`);
    }
    assert.ok(moved > 0, "some vertex moved");

    const off: IAutoMovieConstructionRealization.IRealization = realize([
      { point: [point[0] + 0.1, point[1], point[2]], radius },
    ]);
    assert.equal(off.diagnostics.length, 1, "off-skin diagnostics");
    assert.equal(off.diagnostics[0]?.contract, "fill", "off-skin contract");
    assert.deepEqual(off.mesh.positions, p, "skin unchanged");

    const surface = plain.surfaces.find(
      (face) => face.domain !== undefined && face.period !== undefined,
    )!;
    const [start, end] = surface.domain!;
    const stationShare: number = 0.5;
    const phase: number = 0.4;
    const [x, y, z] = requireGeometryValue(surface.jet(start + stationShare * (end - start), phase)).p;
    const fromPoint = realize([
      { point: [x / 1000, y / 1000, z / 1000], radius },
    ]);
    const fromFace = realize([
      { anchor: { face: surface.name, stationShare, phase }, radius },
    ]);
    assert.equal(fromFace.diagnostics.length, 0, "face anchor admitted");
    assert.deepEqual(fromFace.mesh.positions, fromPoint.mesh.positions, "same faired positions");
  });

  /**
   * A merge join traced by the curve's own arclength puts its traced points on
   * both surfaces at uniform arclength, with its rails standing at their chords.
   *
   * Construction: a post of radius 0.015 m merged square onto a beam of radius
   * 0.03 m under the arc parameter, rail width 6 mm, chord 1e-4.
   *
   * Scenarios:
   *
   * 1. The realization records no diagnostic and has the join `blend.post`.
   * 2. Every traced point lies on both cylinders within the realized sections'
   *    spline bound; the same points read on a beam 1 mm wider do not.
   * 3. Consecutive traced points stand at equal chords round the loop, each within 1
   *    percent of their mean.
   * 4. Both rails stand 6 mm from the curve (within 1e-6 of the beam's radius).
   * 5. A point seed is a tagged success in millimetres and equal search shares are a
   *    tagged premise failure, both before any surface is evaluated.
   * 6. Chord and station widths are tagged successes in millimetres, and a host
   *    station width is the first refused premise.
   * 7. A declared contact port preserves this admitted merge exactly.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes the cylinder geometry, chords and optional contact-port path.
   * @evidence contracts/development/testing.md#behavioral-verification Exercises the public realization of the same analytic construction with and without contact-port clearance.
   * @evidence contracts/development/testing.md#independent-expectations The radii, prescribed chords and unchanged mesh distinguish a merge from a replacement of an already admitted joint.
   */
  test("a merge join traced by the curve's own arclength puts its traced points on both surfaces at uniform arclength, with its rails standing at their chords", (): void => {
    const unused: IAutoMovieSolidSurface = {
      name: "unread",
      orientation: 1,
      jet(): never {
        throw new Error(
          "seed premise must be resolved before evaluating geometry",
        );
      },
    };
    assert.deepEqual(AutoMovieEngineConstructionSeeds.create(
        {
          type: "point",
          partFace: "post",
          hostFace: "beam",
          part: { station: 0.125, phase: 0.5 },
          host: { station: 0.25, phase: 1.5 },
        },
        unused,
        [],
        unused,
        3,
        1,
      ), { success: true, value: { phi: 0.5, s: 125, y: 250, theta: 1.5, face: 3 } }, "point seed is a tagged value with stations converted to millimetres");
    assert.deepEqual(readGeometryRefusal(AutoMovieEngineConstructionSeeds.create(
        {
          type: "search",
          partFace: "post",
          hostFace: "beam",
          phase: 0,
          from: 0.2,
          to: 0.2,
        },
        unused,
        [],
        unused,
        3,
        1,
      )), "search shares 0.2 and 0.2 must lie in [0, 1] and differ", "invalid search shares are a tagged premise failure");
    const widths: IAutoMovieResult<IAutoMovieSolidJoin.IInput["width"], IAutoMovieGeometryError, null> =
      AutoMovieEngineConstructionWidths.create(
        { type: "chord", value: 0.006 },
        { type: "chord", value: 0.008 },
        false,
        null,
      );
    assert.ok(widths.success &&
        typeof widths.value.part === "object" &&
        widths.value.part.type === "sampled" &&
        widths.value.part.width(0) === 6 &&
        widths.value.host(0) === 8, "successful sampled widths retain their values in millimetres");
    const station: IAutoMovieResult<IAutoMovieSolidJoin.IInput["width"], IAutoMovieGeometryError, null> =
      AutoMovieEngineConstructionWidths.create(
        { type: "station", value: 0.125 },
        { type: "chord", value: 0.008 },
        true,
        null,
      );
    assert.ok(station.success &&
        typeof station.value.part === "object" &&
        station.value.part.type === "station" &&
        station.value.part.station === 125 &&
        station.value.host(0) === 8, "a phase-parameter width retains the tagged station in millimetres");
    assert.deepEqual(readGeometryRefusal(AutoMovieEngineConstructionWidths.create(
        { type: "station", value: 0.1 },
        { type: "station", value: 0.2 },
        false,
        null,
      )), "a station width is the part's only, never the host's", "a refused host station remains the first width premise");

    const R: number = 0.03;
    const r: number = 0.015;
    const w: number = 0.006;
    const host: IAutoMovieConstructionNode = ConstructionShapes.cylinder(
      "beam",
      {
        origin: { x: -0.1, y: 0, z: 0 },
        u: { x: 0, y: 0, z: 1 },
        v: { x: 0, y: 1, z: 0 },
      },
      R,
      0.2,
    );
    const part: IAutoMovieConstructionNode = ConstructionShapes.cylinder(
      "post",
      {
        origin: { x: 0, y: 0, z: 0 },
        u: { x: 0, y: 1, z: 0 },
        v: { x: 1, y: 0, z: 0 },
      },
      r,
      0.08,
    );
    const tree: IAutoMovieConstructionNode = ConstructionShapes.join(
      "merge",
      "blend.post",
      host,
      part,
      {
        partFace: "post",
        hostFace: "beam",
        part: { station: R + 0.001, phase: Math.PI / 2 },
        host: { station: 0.1 + r, phase: 0.01 },
      },
      { part: { type: "chord", value: w }, host: { type: "chord", value: w } },
      { type: "arc" },
    );
    const real: IAutoMovieConstructionRealization.IRealization =
      AutoMovieEngineConstruction.realize(
        { name: "made", root: tree },
        { chord: 1e-4 },
      );
    assert.equal(real.diagnostics.length, 0, "diagnostics");
    if (tree.type !== "join") throw new Error("Expected the fixture's merge");
    const contactPort: IAutoMovieConstructionRealization.IRealization =
      AutoMovieEngineConstruction.realize(
        { name: "made", root: { ...tree, contactPort: 0.004 } },
        { chord: 1e-4 },
      );
    assert.deepEqual(contactPort.diagnostics, [], "contact port diagnostics");
    assert.equal(contactPort.joins.length, 1, "admitted merge retained");
    assert.deepEqual(contactPort.mesh.indices, real.mesh.indices, "same index");
    assert.deepEqual(contactPort.mesh.positions, real.mesh.positions, "same positions");
    const joined: IAutoMovieConstructionRealization.IJoin | undefined =
      real.joins.find(
        (j: IAutoMovieConstructionRealization.IJoin): boolean =>
          j.name === "blend.post",
      );
    if (joined === undefined)
      throw new Error("the realization has no join blend.post");

    const points: [number, number, number][] = joined.join.curve.points.map(
      (q: IAutoMovieSolidIntersection.IPoint): [number, number, number] => [
        q.point[0] / 1000,
        q.point[1] / 1000,
        q.point[2] / 1000,
      ],
    );
    const bound: number = ConstructionChecks.polarSpline(R, R, 16);
    function onPost(p: [number, number, number]): number {
      return Math.hypot(p[0], p[1]) - r;
    }
    const onBeam =
      (wider: number) =>
      (p: [number, number, number]): number =>
        Math.hypot(p[1], p[2]) - (R + wider);
    assert.deepEqual(ConstructionChecks.onBoth(points, onPost, onBeam(0), bound), [], "on both");
    assert.ok(ConstructionChecks.onBoth(points, onPost, onBeam(0.001), bound).length !==
        0, "wider beam is missed");

    const chords: number[] = points.map(
      (p: [number, number, number], k: number): number => {
        const q: [number, number, number] = points[(k + 1) % points.length]!;
        return Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
      },
    );
    const mean: number =
      chords.reduce((a: number, b: number): number => a + b, 0) / chords.length;
    chords.forEach((c: number, k: number): void => {
      assert.ok(Math.abs(c - mean) <= 0.01 * mean, `chord ${k}`);
    });
    assert.deepEqual(ConstructionChecks.chords(
        joined.join,
        (): number => 1000 * w,
        (): number => 1000 * w,
        1e-6 * R,
      ), [], "rail chords");
  });

  /**
   * A clamped join shrinks its chords where they do not fit and keeps them
   * elsewhere, as a bevel's clamped overlap does.
   *
   * Fixture: a post of radius r = 15 mm stands square on a beam of radius R = 15.5
   * mm. Unrolled, the crossing on the post is `h(s) = sqrt(R^2 - r^2 sin^2(s /
   * r))`, whose valley has the radius of curvature `h0 = sqrt(R^2 - r^2)`, 3.9 mm.
   * A rail square to the curve on the valley's inner side folds past that distance,
   * so a 6 mm chord does not fit there and fits on the crests.
   *
   * Scenarios:
   *
   * 1. Without the clamp the join is refused.
   * 2. With it the join stands, its chords in the two valleys under `h0` and on the
   *    two crests 6 mm, and nowhere over.
   * 3. Neighbouring chords differ by a sixth of the largest at most, so the width
   *    runs down smoothly.
   * 4. A 1 mm chord, which fits everywhere, is the same with and without the clamp.
   *
   * @evidence contracts/development/common.md#meaningful-documentation States the unrolled curve, its radius and each expected chord.
   * @evidence contracts/development/testing.md#behavioral-verification Reads the realized rails' distances from the curve.
   * @evidence contracts/development/testing.md#independent-expectations The valley's radius of curvature follows from the two radii alone.
   * @evidence contracts/development/testing.md#distinguishing-cases The unclamped join, the crests and a fitting chord separate a local shrink from none and from a whole one.
   */
  test("a clamped join shrinks its chords where they do not fit and keeps them elsewhere, as a bevel's clamped overlap does", (): void => {
    const R: number = 0.0155;
    const r: number = 0.015;
    const h0: number = 1000 * Math.sqrt(R * R - r * r);
    function realize(
      width: number,
      clamp: boolean,
    ): IAutoMovieConstructionRealization.IRealization {
      const host: IAutoMovieConstructionNode = ConstructionShapes.cylinder(
        "beam",
        {
          origin: { x: -0.1, y: 0, z: 0 },
          u: { x: 0, y: 0, z: 1 },
          v: { x: 0, y: 1, z: 0 },
        },
        R,
        0.2,
      );
      const part: IAutoMovieConstructionNode = ConstructionShapes.cylinder(
        "post",
        {
          origin: { x: 0, y: 0, z: 0 },
          u: { x: 0, y: 1, z: 0 },
          v: { x: 1, y: 0, z: 0 },
        },
        r,
        0.08,
      );
      const node: IAutoMovieConstructionNode = ConstructionShapes.join(
        "merge",
        "blend.post",
        host,
        part,
        {
          partFace: "post",
          hostFace: "beam",
          part: { station: R + 0.0001, phase: Math.PI / 2 },
          host: { station: 0.1 + r, phase: 0.01 },
        },
        {
          part: { type: "chord", value: width },
          host: { type: "chord", value: 0.001 },
        },
        { type: "arc" },
      );
      return AutoMovieEngineConstruction.realize(
        {
          name: "made",
          root: {
            ...node,
            ...(clamp ? { clamp: true } : {}),
          } as IAutoMovieConstructionNode,
        },
        { chord: 1e-4 },
      );
    }
    function chords(
      real: IAutoMovieConstructionRealization.IRealization,
    ): { point: readonly number[]; chord: number }[] {
      const join = real.joins[0]?.join;
      if (join === undefined)
        throw new Error(real.diagnostics[0]?.detail ?? "no join");
      return join.curve.points.map((p: IAutoMovieSolidIntersection.IPoint) => {
        const rail = requireGeometryValue(join.rail(p.t));
        assert.ok(rail !== null);
        return {
          point: p.point,
          chord: Math.hypot(
            ...rail.partPoint.map(
              (x: number, k: number): number => x - p.point[k]!,
            ),
          ),
        };
      });
    }
    assert.ok(realize(0.006, false).diagnostics.length !== 0, "refused unclamped");
    const made: IAutoMovieConstructionRealization.IRealization = realize(
      0.006,
      true,
    );
    assert.deepEqual(made.diagnostics.map((d) => d.detail), [], "diagnostics");
    const read = chords(made);
    for (const { point, chord } of read) {
      assert.ok(chord < 6 + 1e-3, "never wider");

      // The beam runs along x, so the crossing is lowest on the post's +-y sides and highest on its +-x sides.
      const [c, s]: [number, number] = [
        Math.abs(point[0]! / (1000 * r)),
        Math.abs(point[1]! / (1000 * r)),
      ];
      if (s > 0.9999) assert.ok(chord < h0, `valley ${chord}`);
      if (c > 0.95) assert.ok(chord > 6 - 1e-2, `crest ${chord}`);
    }
    read.forEach(({ chord }, k: number): void =>
      assert.ok(Math.abs(chord - read[(k + 1) % read.length]!.chord) <= 1, "smooth"),
    );
    const [free, held] = [realize(0.001, false), realize(0.001, true)];
    assert.equal(free.diagnostics.length, 0, "fitting unclamped");
    assert.ok(chords(held).every(
        ({ chord }, k: number): boolean =>
          Math.abs(chord - chords(free)[k]!.chord) < 1e-9,
      ), "a fitting chord stays");
  });

  /**
   * A diff join realizes the part cut from the host: the seam lies on both
   * spheres, and no vertex of the host's surface is left inside the cutter.
   *
   * Construction: a sphere of radius 0.015 m centred on the equator of a sphere
   * of radius 0.04 m at distance 0.04 m, cut from it under the angle parameter
   * about the host's outward normal; with R = 0.04, r = 0.015 and d = 0.04, the
   * seam is the circle in the plane x = (R^2 - r^2 + d^2) / 2d.
   *
   * Scenarios:
   *
   * 1. No diagnostic is recorded, and every traced seam point lies on both spheres
   *    within the larger of the two realized spheres' own approximation bounds
   *    (pole spline over the stations plus section spline over 16 points).
   * 2. Every skin vertex the host owns stands outside the cutter within that bound.
   * 3. With one host vertex moved to the cutter's centre the same check reports a
   *    vertex inside, so it is not vacuous.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the difference seam, host-vertex exclusion and a deliberate surface corruption control.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes a spherical subtractive join, observes seam and surviving host positions, then puts one measured host vertex at the cutter centre to exercise the checker.
   * @evidence contracts/development/testing.md#independent-expectations Subtracting the two sphere equations gives their common plane. Surviving host vertices must lie at least one cutter radius from its centre within the spline bound.
   */
  test("a diff join realizes the part cut from the host", (): void => {
    type V3 = [number, number, number];
    const R: number = 0.04;
    const r: number = 0.015;
    const d: number = 0.04;
    const plane: number = (R * R - r * r + d * d) / (2 * d);
    const ring: number = Math.sqrt(R * R - plane * plane);
    const ball: IAutoMovieConstructionView = ConstructionShapes.ellipsoid(
      "ball",
      ConstructionShapes.DOWN,
      R,
      R,
      R,
    );
    const cutter: IAutoMovieConstructionView = ConstructionShapes.ellipsoid(
      "dimple",
      {
        origin: { x: d, y: 0, z: 0 },
        u: { x: 1, y: 0, z: 0 },
        v: { x: 0, y: 1, z: 0 },
      },
      r,
      r,
      r,
    );
    const tree: IAutoMovieConstructionNode = ConstructionShapes.join(
      "diff",
      "dimple.cut",
      ball,
      cutter,
      {
        partFace: "dimple",
        hostFace: "ball",
        part: { station: -ring + 0.0005, phase: Math.PI },
        host: { station: -ring + 0.0005, phase: 0.01 },
      },
      {
        part: { type: "chord", value: 0.002 },
        host: { type: "chord", value: 0.002 },
      },
      {
        type: "angle",
        centre: { x: plane, y: 0, z: 0 },
        normal: { x: 1, y: 0, z: 0 },
        reference: { x: 0, y: 0, z: 1 },
      },
    );
    const real: IAutoMovieConstructionRealization.IRealization =
      AutoMovieEngineConstruction.realize(
        { name: "made", root: tree },
        { chord: 1e-4 },
      );
    assert.equal(real.diagnostics.length, 0, "diagnostics");
    const joined: IAutoMovieConstructionRealization.IJoin | undefined =
      real.joins.find(
        (j: IAutoMovieConstructionRealization.IJoin): boolean =>
          j.blend.chain.name === "dimple.cut",
      );
    if (joined === undefined)
      throw new Error("the realization has no join dimple.cut");
    const centre: IAutoMovieVector3 = { x: d, y: 0, z: 0 };
    const points: V3[] = joined.join.curve.points.map(
      (q: IAutoMovieSolidIntersection.IPoint): V3 => [
        q.point[0] / 1000,
        q.point[1] / 1000,
        q.point[2] / 1000,
      ],
    );
    function shape(view: IAutoMovieConstructionView, radius: number): number {
      return (
        ConstructionChecks.poleSpline(radius, radius, view.stations) +
        ConstructionChecks.polarSpline(radius, radius, view.order)
      );
    }
    const bound: number = Math.max(shape(ball, R), shape(cutter, r));
    assert.deepEqual(ConstructionChecks.onBoth(
        points,
        (p: V3): number => Math.hypot(...p) - R,
        (p: V3): number => Math.hypot(p[0] - d, p[1], p[2]) - r,
        bound,
      ), [], "seam on both");
    assert.deepEqual(ConstructionChecks.outside(real.mesh, new Set(["ball"]), centre, r, bound), [], "outside the cutter");

    const host: number = real.mesh.owners.indexOf("ball");
    const count: number = real.mesh.positions.length / 3;
    let v: number = -1;
    for (let i: number = 0; i < count && v < 0; i++)
      if (real.mesh.coordinates[3 * i] === host) v = i;
    assert.ok(v >= 0, "a host vertex exists");
    const moved: number[] = [...real.mesh.positions];
    moved[3 * v] = d;
    moved[3 * v + 1] = 0;
    moved[3 * v + 2] = 0;
    assert.ok(ConstructionChecks.outside(
        { ...real.mesh, positions: moved },
        new Set(["ball"]),
        centre,
        r,
        1e-9 * R,
      ).length !== 0, "vertex at the cutter centre");
  });

  /**
   * A merge join realizes the union of two parts: its seam lies on both surfaces,
   * its rails stand at their declared chords, and its blend meets each surface G1
   * and G2 at its rail.
   *
   * Construction: a post (radius 0.015 m, along +z) merged onto a beam (radius
   * 0.03 m, along +x), chords 0.006 m on each, chord tolerance 1e-4.
   *
   * Scenarios:
   *
   * 1. No diagnostic is recorded; every traced seam point lies on both cylinders
   *    (the Steinmetz curve) within the periodic cubic section spline's bound at
   *    16 points per section; the rails stand 0.006 m from the seam (within 1e-6
   *    of the beam radius); rails read against 0.007 m chords, and the seam
   *    against a beam 1 mm wider, fail.
   * 2. At every blend column the blend's normal matches each surface's at its rail
   *    and its normal curvature across the rail matches too, within the join's
   *    documented departure (spacing / r)^2 / 8; with the two surfaces swapped it
   *    does not.
   * 3. A historical serialized point seed with tuple chart points realizes the same
   *    seam as the named point seed.
   * 4. The same merge seeded by a search along the post's station line at phase pi /
   *    2 traces the same seam on both cylinders.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Identifies the seam, rail lengths, G1 and G2 tests, wrong-reference controls and alternative seeds.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes a merge through named, serialized and searched seeds and reads its returned seam, rail points, blend normals and cross-rail curvature.
   * @evidence contracts/development/testing.md#independent-expectations The independent cylinder equations and authored 6 mm offsets constrain seam and rails. At each rail the receiving cylinder determines its normal and normal curvature.
   */
  test("a merge join realizes the union of two parts", (): void => {
    type V3 = [number, number, number];
    const R: number = 0.03;
    const r: number = 0.015;
    const w: number = 0.006;
    const host: IAutoMovieConstructionNode = ConstructionShapes.cylinder(
      "beam",
      {
        origin: { x: -0.1, y: 0, z: 0 },
        u: { x: 0, y: 0, z: 1 },
        v: { x: 0, y: 1, z: 0 },
      },
      R,
      0.2,
    );
    const part: IAutoMovieConstructionNode = ConstructionShapes.cylinder(
      "post",
      {
        origin: { x: 0, y: 0, z: 0 },
        u: { x: 0, y: 1, z: 0 },
        v: { x: 1, y: 0, z: 0 },
      },
      r,
      0.08,
    );
    function onPost(p: V3): number {
      return Math.hypot(p[0], p[1]) - r;
    }
    const onBeam =
      (wider: number) =>
      (p: V3): number =>
        Math.hypot(p[1], p[2]) - (R + wider);
    function seam(j: IAutoMovieConstructionRealization.IJoin): V3[] {
      return j.join.curve.points.map(
        (q: IAutoMovieSolidIntersection.IPoint): V3 => [
          q.point[0] / 1000,
          q.point[1] / 1000,
          q.point[2] / 1000,
        ],
      );
    }

    const tree: IAutoMovieConstructionNode = ConstructionShapes.join(
      "merge",
      "blend.post",
      host,
      part,
      {
        partFace: "post",
        hostFace: "beam",
        part: { station: R + 0.001, phase: Math.PI / 2 },
        host: { station: 0.1 + r, phase: 0.01 },
      },
      { part: { type: "chord", value: w }, host: { type: "chord", value: w } },
    );
    const real: IAutoMovieConstructionRealization.IRealization =
      AutoMovieEngineConstruction.realize(
        { name: "made", root: tree },
        { chord: 1e-4 },
      );
    assert.equal(real.diagnostics.length, 0, "diagnostics");
    const joined: IAutoMovieConstructionRealization.IJoin = ConstructionRead.join(
      real,
      "blend.post",
    );
    const seamBound: number = ConstructionChecks.sectionSpline(R, 16);
    const legacySeed: unknown = JSON.parse(
      JSON.stringify({
        type: "point",
        partFace: "post",
        hostFace: "beam",
        part: [R + 0.001, Math.PI / 2],
        host: [0.1 + r, 0.01],
      }),
    );
    const legacy: IAutoMovieConstructionRealization.IRealization =
      AutoMovieEngineConstruction.realize(
        {
          name: "made",
          root: {
            ...tree,
            seed: legacySeed,
          } as unknown as IAutoMovieConstructionNode,
        },
        { chord: 1e-4 },
      );
    assert.equal(legacy.diagnostics.length, 0, "serialized tuple seed diagnostics");
    const legacySeam: V3[] = seam(ConstructionRead.join(legacy, "blend.post"));
    const namedSeam: V3[] = seam(joined);
    assert.ok(legacySeam.length === namedSeam.length &&
        legacySeam.every((point: V3, i: number): boolean =>
          point.every((coordinate: number, k: number): boolean =>
            nclose(coordinate, namedSeam[i]![k]!, 1e-12),
          ),
        ), "serialized tuple seed seam");
    assert.deepEqual(ConstructionChecks.onBoth(seam(joined), onPost, onBeam(0), seamBound), [], "on both");
    assert.deepEqual(ConstructionChecks.chords(
        joined.join,
        (): number => 1000 * w,
        (): number => 1000 * w,
        1e-6 * R,
      ), [], "chords");
    assert.ok(ConstructionChecks.chords(
        joined.join,
        (): number => 1000 * (w + 0.001),
        (): number => 1000 * (w + 0.001),
        1e-6 * R,
      ).length !== 0, "wrong chords");
    assert.ok(ConstructionChecks.onBoth(seam(joined), onPost, onBeam(0.001), 1e-9 * R)
        .length !== 0, "wider beam");

    const spacing: number = (2 * Math.PI * (r + w)) / 48;
    const plane: number = (spacing / r) ** 2 / 8;
    const blend: IAutoMovieSolidSurface = ConstructionRead.surface(
      real,
      "blend.post",
    );
    const beam: IAutoMovieSolidSurface = ConstructionRead.surface(real, "beam");
    const post: IAutoMovieSolidSurface = ConstructionRead.surface(real, "post");
    assert.deepEqual(ConstructionChecks.rails(
        joined.blend,
        blend,
        beam,
        post,
        plane,
        plane / (1000 * r),
      ), [], "G1 and G2");
    assert.ok(ConstructionChecks.rails(
        joined.blend,
        blend,
        post,
        beam,
        plane,
        plane / (1000 * r),
      ).length !== 0, "swapped surfaces");

    if (tree.type !== "join") throw new Error("the fixture node is a join");
    const found: IAutoMovieConstructionRealization.IRealization =
      AutoMovieEngineConstruction.realize(
        {
          name: "made",
          root: {
            ...tree,
            seed: {
              type: "search",
              partFace: "post",
              hostFace: "beam",
              phase: Math.PI / 2,
              from: 0,
              to: 1,
            },
          },
        },
        { chord: 1e-4 },
      );
    assert.equal(found.diagnostics.length, 0, "search diagnostics");
    assert.deepEqual(ConstructionChecks.onBoth(
        seam(ConstructionRead.join(found, "blend.post")),
        onPost,
        onBeam(0),
        seamBound,
      ), [], "search seam");
  });

  /**
   * A part merged onto a cut's wall keeps its side in the cavity: outside the
   * body there is the cutter's own inside.
   *
   * Construction: a sphere of radius 0.015 m is cut from one of radius 0.04 m on
   * its equator, and a pellet of radius 0.008 m standing half in the cavity's
   * floor is merged onto the cutter's face along the circle where the two small
   * spheres meet.
   *
   * Scenarios:
   *
   * 1. No diagnostic is recorded.
   * 2. Every vertex the pellet owns stands in the cavity, inside the cutter's
   *    sphere, and its front pole is among them.
   * 3. Every vertex the cutter's face owns stands outside the pellet.
   */
  test("a part merged onto a cut's wall keeps its side in the cavity", (): void => {
    const cavity: { x: number; r: number } = { x: 0.04, r: 0.015 };
    const pellet: { x: number; r: number } = { x: 0.022, r: 0.008 };
    const distance: number = cavity.x - pellet.x;
    const along: number =
      (pellet.r ** 2 - cavity.r ** 2 + distance ** 2) / (2 * distance);
    const ring: number = Math.sqrt(pellet.r ** 2 - along ** 2);
    const ball: IAutoMovieConstructionNode = ConstructionShapes.ellipsoid(
      "ball",
      ConstructionShapes.DOWN,
      0.04,
      0.04,
      0.04,
    );
    const plane: number =
      (0.04 ** 2 - cavity.r ** 2 + cavity.x ** 2) / (2 * cavity.x);
    const mouth: number = Math.sqrt(0.04 ** 2 - plane ** 2);
    const cut: IAutoMovieConstructionNode = ConstructionShapes.join(
      "diff",
      "cavity.cut",
      ball,
      ConstructionShapes.ellipsoid(
        "cavity",
        {
          origin: { x: cavity.x, y: 0, z: 0 },
          u: { x: 1, y: 0, z: 0 },
          v: { x: 0, y: 1, z: 0 },
        },
        cavity.r,
        cavity.r,
        cavity.r,
      ),
      {
        partFace: "cavity",
        hostFace: "ball",
        part: { station: -mouth + 0.0005, phase: Math.PI },
        host: { station: -mouth + 0.0005, phase: 0.01 },
      },
      {
        part: { type: "chord", value: 0.001 },
        host: { type: "chord", value: 0.001 },
      },
      {
        type: "angle",
        centre: { x: plane, y: 0, z: 0 },
        normal: { x: 1, y: 0, z: 0 },
        reference: { x: 0, y: 0, z: 1 },
      },
    );
    const tree: IAutoMovieConstructionNode = ConstructionShapes.join(
      "merge",
      "pellet.merge",
      cut,
      ConstructionShapes.ellipsoid(
        "pellet",
        {
          origin: { x: pellet.x, y: 0, z: 0 },
          u: { x: 0, y: 1, z: 0 },
          v: { x: 0, y: 0, z: 1 },
        },
        pellet.r,
        pellet.r,
        pellet.r,
      ),
      {
        partFace: "pellet",
        hostFace: "cavity",
        part: { station: along, phase: 0 },
        host: { station: 0, phase: Math.atan2(ring, pellet.x + along - cavity.x) },
      },
      {
        part: { type: "chord", value: 0.0005 },
        host: { type: "chord", value: 0.0005 },
      },
      { type: "phase" },
    );
    const real: IAutoMovieConstructionRealization.IRealization =
      AutoMovieEngineConstruction.realize(
        { name: "made", root: tree },
        { chord: 1e-4 },
      );
    assert.deepEqual(real.diagnostics, [], "diagnostics");

    const owned = (name: string): [number, number, number][] => {
      const owner: number = real.mesh.owners.indexOf(name);
      return Array.from(
        { length: real.mesh.positions.length / 3 },
        (_: unknown, v: number): number => v,
      )
        .filter((v: number): boolean => real.mesh.coordinates[3 * v] === owner)
        .map((v: number): [number, number, number] => [
          real.mesh.positions[3 * v]!,
          real.mesh.positions[3 * v + 1]!,
          real.mesh.positions[3 * v + 2]!,
        ]);
    };
    const past = (
      [x, y, z]: [number, number, number],
      sphere: { x: number; r: number },
    ): number => Math.hypot(x - sphere.x, y, z) - sphere.r;
    const kept: [number, number, number][] = owned("pellet");
    assert.ok(kept.length > 0 &&
        kept.every(
          (p: [number, number, number]): boolean => past(p, cavity) < 1e-4,
        ), "the pellet stands in the cavity");
    assert.ok(Math.max(...kept.map((p: [number, number, number]): number => p[0])) >
        pellet.x + 0.99 * pellet.r, "its front pole is kept");
    assert.ok(owned("cavity").every(
        (p: [number, number, number]): boolean => past(p, pellet) > -1e-4,
      ), "the wall stands clear of the pellet");
  });

  /**
   * A construction nested to depth three realizes the same solid however its
   * joins are grouped: a beam, a post, a finger and a nail merged one onto the
   * next from the root or from the tip.
   *
   * Scenarios:
   *
   * 1. `merge(merge(merge(beam, post), finger), nail)` and `merge(beam, merge(post,
   *    merge(finger, nail)))` record no diagnostic, and every skin vertex of
   *    each, located by its owner coordinates on the other's surface of the same
   *    name, lands on its own position within 3e-11 (1e-9 of the beam's radius).
   * 2. The right-grouped assembly at 1.001 times the size does not read as the
   *    left-grouped one, so the agreement above is not vacuous.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names equivalent merge trees, bidirectional surface agreement and the scaled negative control.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes left- and right-grouped assemblies and evaluates each side's owned vertices on the corresponding surface of the other.
   * @evidence contracts/development/testing.md#independent-expectations The two join trees describe the same beam, post, finger and nail at the same scale. Every sampled point must agree in the owner's chart. Scaling one tree by 1.001 breaks that correspondence.
   */
  test("a construction nested to depth three realizes the same solid however its joins are grouped", (): void => {
    function realize(
      k: number,
      nested: "left" | "right",
    ): IAutoMovieConstructionRealization.IRealization {
      return AutoMovieEngineConstruction.realize(
        { name: `made.${nested}`, root: ConstructionShapes.assembly(k, nested) },
        { chord: 1e-4 * k },
      );
    }
    const left: IAutoMovieConstructionRealization.IRealization = realize(
      1,
      "left",
    );
    const right: IAutoMovieConstructionRealization.IRealization = realize(
      1,
      "right",
    );
    assert.equal(left.diagnostics.length, 0, "left diagnostics");
    assert.equal(right.diagnostics.length, 0, "right diagnostics");
    const tol: number = 1e-9 * 0.03;
    assert.deepEqual(ConstructionChecks.same(
        left.mesh,
        ConstructionRead.surfaces(right),
        tol,
        1e-3,
      ).slice(0, 10), [], "left on right");
    assert.deepEqual(ConstructionChecks.same(
        right.mesh,
        ConstructionRead.surfaces(left),
        tol,
        1e-3,
      ).slice(0, 10), [], "right on left");
    assert.ok(ConstructionChecks.same(
        realize(1.001, "right").mesh,
        ConstructionRead.surfaces(left),
        tol,
        1e-3,
      ).length !== 0, "larger differs");
  });

  /**
   * A join that breaks a premise leaves its part's whole subtree out and its host
   * exactly as the host realizes alone (`IAutoMovieConstructionDiagnostic`): the
   * same chains and skin, bit for bit, with only the join's diagnostic added.
   *
   * Fixture: a beam (radius 0.03 m, length 0.2 m along +z from x = -0.1) and a
   * post (radius 0.015 m, length 0.08 m along +y from y = y0) merged by point
   * seeds as `blend.post`.
   *
   * Scenarios:
   *
   * 1. The post at y0 = 0.2 meets nothing: a diagnostic on `blend.post`, no join,
   *    the beam's chain alone, and skin owners, positions and indices identical
   *    to the beam's realized alone.
   * 2. The post at y0 = 0 meets the beam and its skin's indices differ.
   *
   * @evidence contracts/development/common.md#meaningful-documentation States the rejected join's diagnostic, host preservation, subtree omission and successful-join contrast.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes the beam alone and with separated or intersecting posts, then compares diagnostic IDs, chains, positions, owners and indices.
   * @evidence contracts/development/testing.md#independent-expectations The offset post is disjoint from the beam, so its failed join adds only a diagnostic. An intersecting post changes the host's skin topology.
   */
  test("a join that breaks a premise leaves its part's whole subtree out and its host exactly as the host realizes alone (`IAutoMovieConstructionDiagnostic`)", (): void => {
    function beam(): IAutoMovieConstructionView {
      return ConstructionShapes.cylinder(
        "beam",
        {
          origin: { x: -0.1, y: 0, z: 0 },
          u: { x: 0, y: 0, z: 1 },
          v: { x: 0, y: 1, z: 0 },
        },
        0.03,
        0.2,
      );
    }
    function join(y: number): IAutoMovieConstructionNode {
      return ConstructionShapes.join(
        "merge",
        "blend.post",
        beam(),
        ConstructionShapes.cylinder(
          "post",
          {
            origin: { x: 0, y, z: 0 },
            u: { x: 0, y: 1, z: 0 },
            v: { x: 1, y: 0, z: 0 },
          },
          0.015,
          0.08,
        ),
        {
          partFace: "post",
          hostFace: "beam",
          part: { station: 0.031, phase: Math.PI / 2 },
          host: { station: 0.115, phase: 0.01 },
        },
        {
          part: { type: "chord", value: 0.005 },
          host: { type: "chord", value: 0.005 },
        },
      );
    }
    function realize(
      root: IAutoMovieConstructionNode,
    ): IAutoMovieConstructionRealization.IRealization {
      return AutoMovieEngineConstruction.realize(
        { name: "made", root },
        { chord: 1e-4 },
      );
    }
    const alone: IAutoMovieConstructionRealization.IRealization = realize(beam());

    // 1.
    const broken: IAutoMovieConstructionRealization.IRealization = realize(
      join(0.2),
    );
    assert.ok(broken.diagnostics.some(
        (d: { node: string }): boolean => d.node === "blend.post",
      ), "diagnostic on the join");
    assert.equal(broken.joins.length, 0, "no join");
    assert.deepEqual(broken.chains.map((c: { name: string }): string => c.name), ["beam"], "beam chain alone");
    assert.deepEqual(broken.mesh.owners, alone.mesh.owners, "owners");
    assert.deepEqual(ConstructionChecks.identical(broken.mesh.positions, alone.mesh.positions), [], "positions");
    assert.deepEqual(ConstructionChecks.identical(broken.mesh.indices, alone.mesh.indices), [], "indices");

    // 2.
    assert.ok(ConstructionChecks.identical(
        realize(join(0)).mesh.indices,
        alone.mesh.indices,
      ).length !== 0, "the met post changes the skin");
  });

  /**
   * A `split` node realizes one open end of its host as two children's loops
   * along a shared seam chord, each spanned to its child's rail by a band that
   * copies both sides' 2-jets, the whole skin watertight.
   *
   * Fixture (metres, the `DOWN` frame: chart u = +x, v = +y, stations advancing
   * along -z): the host `trunk` is the body of revolution whose radius is 0.025
   * times sqrt(1 - (s / 0.08)^2) over the stations [-0.06, 0.03], open at both
   * ends; its top end (station 0.03, z = -0.03) is split along the seam [0, pi],
   * the chord on y = 0. The children `leg.a` and `leg.b` hang from z = -0.03 with
   * axes at y = 0.0105 and y = -0.0105, radius 0.008 + 0.002 (2 s / 0.08 - 1)^2
   * over [0, 0.08]; each rail is 0.03 m into its child. Columns 32, rows 4.
   *
   * Scenarios:
   *
   * 1. No diagnostic; the body's faces are exactly the host, both children and both
   *    bands (five).
   * 2. Host arc (columns 0 to 16 of each band): the band's station-0 point is the
   *    host's knot circle at the column's host phase, (R cos phi, R sin phi, -30)
   *    mm with R = 25 sqrt(1 - (30 / 80)^2), within 1e-6 mm, and its cross
   *    direction and curvature equal the host's within 1e-9.
   * 3. Chord (columns 17 to 31): the station-0 point is on the straight chord
   *    between the arc's end points at the column's share, within 1e-6 mm; the
   *    station derivative points (0, 1, 0) for band a (arc on y > 0) and (0, -1,
   *    0) for band b, and the second derivative vanishes.
   * 4. Child rail (station L, every column): the band's point lies on the child's
   *    knot circle at 30 mm (z = -60 mm, radius 8.125 mm about its axis) within
   *    1e-6 mm, with the child's cross direction and curvature within 1e-9.
   * 5. Shared boundary identity: the chord's inner points are the same ids in both
   *    bands' start cycles (a's column k is b's 48 - k), each arc's end corner is
   *    the other band's start corner, the host's end cycle holds exactly both
   *    arcs' points, and each child's rail cycle exactly its band's end-cycle
   *    points.
   * 6. The skin is watertight: every edge in exactly two triangles except those on
   *    the free ends (z = 0.06 and z = -0.11 m), and none in more.
   * 7. A crease window [pi/4, pi/2] with transition pi/8 on band a: the band arrives
   *    along its column chord at column 6 (more than 0.01 rad from the child's
   *    direction) and with the child's own 2-jet at columns 0, 1 and 11 to 16.
   * 8. Refusals: a seam [pi, 0] is refused naming the seam; a rail of 0.5 m outside
   *    the child leaves one diagnostic on the split and only the host with no
   *    cycle; a child whose rail ring's centroid lies outside its loop (both on y
   *    = +0.0105) is refused with the loop's turn.
   * 9. Reading the arc against the host's station 0 instead does not agree, so the
   *    check of scenario 2 is not vacuous.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes split-loop geometry, station jets, aliased seam identities, free-end topology and refusals.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes the host and two children, samples band ends and seam rulings, and checks the actual cycles, edge incidence and three rejected input classes.
   * @evidence contracts/development/testing.md#independent-expectations The host and child radius laws determine their rails at 30 mm. The chord is linear with zero second derivative. Shared chord corners coincide by identity and a closed interior edge has two incident triangles.
   */
  test("a `split` node realizes one open end of its host as two children's loops along a shared seam chord, each spanned to its child's rail by a band that copies both sides' 2-jets, the whole skin watertight", (): void => {
    type V3 = [number, number, number];
    const turn: number = 2 * Math.PI;
    const n: number = 32;
    const m: number = n / 2;
    function clock(k: number): number {
      return (turn * k) / n;
    }
    const R: number = 25 * Math.sqrt(1 - (30 / 80) ** 2);

    const host: IAutoMovieConstructionNode = ConstructionShapes.part(
      "trunk",
      ConstructionShapes.DOWN,
      ConstructionShapes.uniform(-0.06, 0.03, 13),
      (s: number): [number, number, number, number] => {
        const r: number = 0.025 * Math.sqrt(1 - (s / 0.08) ** 2);
        return [r, r, r, r];
      },
      "open",
    );
    function leg(name: string, y: number): IAutoMovieConstructionNode {
      return ConstructionShapes.part(
        name,
        { ...ConstructionShapes.DOWN, origin: { x: 0, y, z: -0.03 } },
        ConstructionShapes.uniform(0, 0.08, 9),
        (s: number): [number, number, number, number] => {
          const r: number = 0.008 + 0.002 * (2 * (s / 0.08) - 1) ** 2;
          return [r, r, r, r];
        },
        "open",
      );
    }
    interface IOptions {
      seam?: IAutoMovieConstructionSplit.ISeamPhases;
      rail?: number;
      yb?: number;
      crease?: IAutoMovieConstructionSplit.ICrease;
    }
    function split(options: IOptions): IAutoMovieConstructionSplit {
      return {
        type: "split",
        name: "split.legs",
        host,
        hostFace: "trunk",
        hostEnd: "top",
        seam: options.seam ?? { startPhaseRad: 0, endPhaseRad: Math.PI },
        count: n,
        rows: 4,
        children: [
          {
            band: "band.a",
            part: leg("leg.a", 0.0105),
            partFace: "leg.a",
            partEnd: "bottom",
            rail: options.rail ?? 0.03,
            ...(options.crease === undefined ? {} : { crease: options.crease }),
          },
          {
            band: "band.b",
            part: leg("leg.b", options.yb ?? -0.0105),
            partFace: "leg.b",
            partEnd: "bottom",
            rail: options.rail ?? 0.03,
          },
        ],
      };
    }
    function realize(
      root: IAutoMovieConstructionNode,
    ): IAutoMovieConstructionRealization.IRealization {
      return AutoMovieEngineConstruction.realize(
        { name: "made", root },
        { chord: 1e-4 },
      );
    }
    function sub(a: readonly number[], b: readonly number[]): V3 {
      return [a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!];
    }
    function len(a: readonly number[]): number {
      return Math.hypot(a[0]!, a[1]!, a[2]!);
    }
    function scaled(a: readonly number[], k: number): V3 {
      return [a[0]! * k, a[1]! * k, a[2]! * k];
    }
    function angle(a: readonly number[], b: readonly number[]): number {
      return len(sub(scaled(a, 1 / len(a)), scaled(b, 1 / len(b))));
    }
    function bend(j: IAutoMovieSolidSurface.IJet): V3 {
      return scaled(j.uu, 1 / (len(j.u) * len(j.u)));
    }

    // 1.
    const real: IAutoMovieConstructionRealization.IRealization = realize(
      split({}),
    );
    assert.equal(real.diagnostics.length, 0, "diagnostics");
    const names: string = real.body.faces
      .map((f: { chain: string }): string => f.chain)
      .sort((x: string, y: string): number => (x < y ? -1 : x > y ? 1 : 0))
      .join(",");
    assert.equal(names, "band.a,band.b,leg.a,leg.b,trunk", "faces");

    // 2.
    const trunk: IAutoMovieSolidSurface = ConstructionRead.surface(real, "trunk");
    const bands: [string, number][] = [
      ["band.a", 0],
      ["band.b", Math.PI],
    ];
    function arcGaps(station: number): number {
      let worst: number = 0;
      for (const [name, alpha] of bands) {
        const band: IAutoMovieSolidSurface = ConstructionRead.surface(real, name);
        for (let k: number = 0; k <= m; ++k) {
          const phi: number = alpha + (Math.PI * k) / m;
          const b: IAutoMovieSolidSurface.IJet = requireGeometryValue(band.jet(0, clock(k)));
          const h: IAutoMovieSolidSurface.IJet = requireGeometryValue(trunk.jet(station, phi));
          worst = Math.max(
            worst,
            len(sub(b.p, [R * Math.cos(phi), R * Math.sin(phi), -station])),
            angle(b.u, h.u) * 1e6,
            len(sub(bend(b), bend(h))) * 1e6,
          );
        }
      }
      return worst;
    }
    assert.ok(arcGaps(30) <= 1e-6, "arc");

    // 3.
    const chords: [string, number][] = [
      ["band.a", -R],
      ["band.b", R],
    ];
    for (const [name, x0] of chords) {
      const band: IAutoMovieSolidSurface = ConstructionRead.surface(real, name);
      for (let k: number = m + 1; k < n; ++k) {
        const t: number = (k - m) / m;
        const b: IAutoMovieSolidSurface.IJet = requireGeometryValue(band.jet(0, clock(k)));
        assert.ok(len(sub(b.p, [x0 - 2 * x0 * t, 0, -30])) <= 1e-6, `${name} chord ${k}`);
        const side: V3 = name === "band.a" ? [0, 1, 0] : [0, -1, 0];
        assert.ok(angle(b.u, side) <= 1e-9, `${name} ruling ${k}`);
        assert.ok(len(b.uu) <= 1e-9, `${name} second ${k}`);
      }
    }

    // 4.
    function rail(
      r: IAutoMovieConstructionRealization.IRealization,
      name: string,
      child: string,
      y: number,
      k: number,
    ) {
      const band: IAutoMovieSolidSurface = ConstructionRead.surface(r, name);
      const L: number = r.chains.find(
        (c: { name: string }): boolean => c.name === name,
      )!.layers[1]!.y;
      const b: IAutoMovieSolidSurface.IJet = requireGeometryValue(band.jet(L, clock(k)));
      const radial: number = Math.hypot(b.p[0], b.p[1] - y);
      const c: IAutoMovieSolidSurface.IJet = requireGeometryValue(ConstructionRead.surface(
        r,
        child,
      ).jet(30, Math.atan2(b.p[1] - y, b.p[0])));
      return {
        gap: Math.max(
          Math.abs(radial - 8.125),
          Math.abs(b.p[2] + 60),
          len(sub(b.p, c.p)),
        ),
        turn: angle(b.u, c.u),
        bend: len(sub(bend(b), bend(c))),
        chord: angle(b.u, sub(b.p, requireGeometryValue(band.jet(0, clock(k))).p)),
      };
    }
    const children: [string, string, number][] = [
      ["band.a", "leg.a", 0.0105 * 1000],
      ["band.b", "leg.b", -0.0105 * 1000],
    ];
    for (const [name, child, y] of children)
      for (let k: number = 0; k < n; ++k) {
        const at = rail(real, name, child, y, k);
        assert.ok(at.gap <= 1e-6, `${name} rail ${k} gap`);
        assert.ok(at.turn <= 1e-9 && at.bend <= 1e-9, `${name} rail ${k} jet`);
      }

    // 5.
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
      assert.deepEqual(startA[k], startB[3 * m - k], `shared chord ${k}`);
    assert.deepEqual(startA[m], startB[0], "corner a");
    assert.deepEqual(startB[m], startA[0], "corner b");
    function sorted(a: number[]): number[] {
      return [...a].sort((x: number, z: number): number => x - z);
    }
    assert.deepEqual(sorted(cycle("trunk", "end")), sorted([...startA.slice(0, m), ...startB.slice(0, m)]), "host end");
    assert.deepEqual(sorted(cycle("leg.a", "start")), sorted(cycle("band.a", "end")), "leg a rail");
    assert.deepEqual(sorted(cycle("leg.b", "start")), sorted(cycle("band.b", "end")), "leg b rail");

    // 6.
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

    // 7.
    const creased: IAutoMovieConstructionRealization.IRealization = realize(
      split({
        crease: { start: Math.PI / 4, end: Math.PI / 2, transition: Math.PI / 8 },
      }),
    );
    assert.equal(creased.diagnostics.length, 0, "crease diagnostics");
    const inside = rail(creased, "band.a", "leg.a", 10.5, 6);
    assert.ok(inside.chord <= 1e-9, "crease arrives along the chord");
    assert.ok(inside.turn > 0.01, "crease leaves the child");
    const outsideColumns: number[] = [0, 1, 11, 12, 13, 14, 15, 16];
    for (const k of outsideColumns) {
      const outside = rail(creased, "band.a", "leg.a", 10.5, k);
      assert.ok(outside.turn <= 1e-9 && outside.bend <= 1e-9, `crease outside ${k}`);
    }

    // 8.
    let reversed: string = "admitted";
    try {
      realize(split({ seam: { startPhaseRad: Math.PI, endPhaseRad: 0 } }));
    } catch (error: unknown) {
      reversed = error instanceof Error ? error.message : "refused";
    }
    assert.ok(reversed.includes("seam"), "seam [pi, 0]");
    const deep: IAutoMovieConstructionRealization.IRealization = realize(
      split({ rail: 0.5 }),
    );
    assert.ok(deep.diagnostics.some(
        (d: { node: string }): boolean => d.node === "split.legs",
      ), "deep diagnostic");
    assert.equal(deep.body.faces.map((f: { chain: string }): string => f.chain).join(","), "trunk", "deep faces");
    assert.equal(deep.body.faces[0]!.cycles.length, 0, "deep host cycles");
    const astray: IAutoMovieConstructionRealization.IRealization = realize(
      split({ yb: 0.0105 }),
    );
    assert.ok(astray.diagnostics.some(
        (d: { node: string; detail: string }): boolean =>
          d.node === "split.legs" &&
          d.detail.includes("round the child's rail centroid"),
      ), "astray");

    // 9.
    assert.ok(arcGaps(0) > 1e-6, "arc at the wrong station");
  });

  /**
   * A part whose fullness is its top view (`IAutoMovieConstructionTop`) draws
   * each quarter at that view's shoulder: every layer publishes it, and the
   * ellipse's shoulder sqrt 2 - 1 draws the box's ellipse (Liming's conic), a
   * circle for a square box.
   *
   * Fixture: a cylinder of radius 0.02 m and length 0.1 m whose four top
   * shoulders are constant outlines, realized without its skin. Bound: the
   * periodic cubic section's error (`ConstructionChecks.polarSpline`) plus 1e-9
   * of the length.
   *
   * Scenarios:
   *
   * 1. At shoulder sqrt 2 - 1: no diagnostic, every layer's four shoulders equal it
   *    within 1e-12, and the surface at every station and 64 phases stands the
   *    radius from the axis within the bound.
   * 2. At shoulder 0.6 some point departs from the circle past the bound.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names layer shoulders, the circular radius check and a noncircular positive shoulder control.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes the same view tube at the ellipse shoulder and at 0.6, then reads each layer and sampled surface radius.
   * @evidence contracts/development/testing.md#independent-expectations Liming's conic for a square box with shoulder √2−1 is a circle of the box radius. The independent periodic spline limit bounds the read error.
   */
  test("a part whose fullness is its top view (`IAutoMovieConstructionTop`) draws each quarter at that view's shoulder", (): void => {
    const r: number = 0.02;
    function realize(shoulder: number): {
      real: IAutoMovieConstructionRealization.IWithoutSkin;
      tube: IAutoMovieConstructionView;
      worst: number;
    } {
      const tube: IAutoMovieConstructionView = ConstructionShapes.cylinder(
        "tube",
        ConstructionShapes.DOWN,
        r,
        0.1,
      );
      function flat(): IAutoMovieConstructionOutline {
        return {
          knots: [0, 0.1].map(
            (station: number, i: number): IAutoMovieConstructionKnot => ({
              site: `top ${i}`,
              station,
              value: shoulder,
            }),
          ),
        };
      }
      tube.fullness = {
        type: "top",
        shoulders: [flat(), flat(), flat(), flat()],
      };
      const real: IAutoMovieConstructionRealization.IWithoutSkin =
        AutoMovieEngineConstruction.realize(
          { name: "made", root: tube },
          { chord: 1e-4, skin: false },
        );
      const surface: IAutoMovieSolidSurface = ConstructionRead.metres(
        ConstructionRead.surface(real, "tube"),
      );
      let worst: number = 0;
      for (const s of tube.stations)
        for (let k: number = 0; k < 64; k++) {
          const p: readonly number[] = requireGeometryValue(surface.jet(s, (2 * Math.PI * k) / 64)).p;
          worst = Math.max(worst, Math.abs(Math.hypot(p[0]!, p[1]!) - r));
        }
      return { real, tube, worst };
    }

    // 1.
    const ellipse = realize(ConstructionShapes.ELLIPSE);
    const bound: number =
      ConstructionChecks.polarSpline(r, r, ellipse.tube.order) + 1e-9 * 0.1;
    assert.deepEqual(ellipse.real.diagnostics, [], "diagnostics");
    const chain: IAutoMovieLoftChain | undefined = ellipse.real.chains.find(
      (c: IAutoMovieLoftChain): boolean => c.name === "tube",
    );
    if (chain === undefined) throw new Error("no tube chain");
    for (const layer of chain.layers)
      assert.ok(layer.view !== undefined &&
          layer.view.shoulders.every(
            (q: number): boolean =>
              Math.abs(q - ConstructionShapes.ELLIPSE) <= 1e-12,
          ), `layer ${layer.y} shoulders`);
    assert.ok(ellipse.worst <= bound, `circle within ${bound}: ${ellipse.worst}`);

    // 2.
    assert.ok(realize(0.6).worst > bound, "0.6 leaves the circle");
  });

  /**
   * A trim realizes its opening as a loop in its face's chart whose knots are its
   * landmarks' feet.
   *
   * Fixture: a cylinder of radius 0.02 m (stations along -z) and eight landmarks
   * round station 0.05 m, phase 0, at the section's knot phases 0 and plus or
   * minus one knot step, lifted 0.5 mm along the radius. A foot is then straight
   * under its landmark, r (cos phi, sin phi) at its own height: at a knot phase
   * the periodic cubic section meets the circle and its normal is the radius, so
   * this closed form is exact. Limit: twice the feet's solve tolerance, the chord
   * over 1000 (1e-7 m at the 1e-4 m chord), in millimetres.
   *
   * Scenarios:
   *
   * 1. No diagnostic; the loop at each knot evaluates on the cylinder to the
   *    landmark's foot within the limit.
   * 2. The feet shifted 1 mm along the cylinder miss the loop.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names trim-loop landmarks, their radial feet and the shifted negative control.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes a cylinder trim and evaluates the returned chart loop's knots on the surface against the independently constructed landmark feet.
   * @evidence contracts/development/testing.md#independent-expectations At the chosen knot phases the circular spline lies on its source circle and has a radial normal. The foot is radius times the phase unit vector at the landmark's own station.
   */
  test("a trim realizes its opening as a loop in its face's chart whose knots are its landmarks' feet", (): void => {
    const r: number = 0.02;
    const tube: IAutoMovieConstructionView = ConstructionShapes.cylinder(
      "tube",
      ConstructionShapes.DOWN,
      r,
      0.1,
    );
    const angles: number[] = Array.from(
      { length: 8 },
      (_: unknown, m: number): number => (2 * Math.PI * m) / 8,
    );
    const steps: number[] = [1, 1, 0, -1, -1, -1, 0, 1];
    function at(m: number): [number, number] {
      return [
        0.05 + 0.01 * Math.sin(angles[m]!),
        (steps[m]! * 2 * Math.PI) / tube.order,
      ];
    }
    const landmarks: IAutoMovieVector3[] = angles.map(
      (_: number, m: number): IAutoMovieVector3 => {
        const [s, phi]: [number, number] = at(m);
        return {
          x: (r + 0.0005) * Math.cos(phi),
          y: (r + 0.0005) * Math.sin(phi),
          z: -s,
        };
      },
    );
    const real: IAutoMovieConstructionRealization.IWithoutSkin =
      AutoMovieEngineConstruction.realize(
        {
          name: "made",
          root: {
            type: "trim",
            name: "slot",
            host: tube,
            face: "tube",
            landmarks,
            guesses: angles.map((_: number, m: number) => ({
              station: at(m)[0] + 0.001,
              phase: at(m)[1] + 0.01,
            })),
          },
        },
        { chord: 1e-4, skin: false },
      );
    const foot =
      (shift: number) =>
      (m: number): V3 => {
        const [s, phi]: [number, number] = at(m);
        return [
          1000 * r * Math.cos(phi),
          1000 * r * Math.sin(phi),
          1000 * (-s - shift),
        ];
      };
    const limit: number = 2 * 1000 * (1e-4 / 1000);
    function feet(shift: number): string[] {
      return ConstructionChecks.feet(
        ConstructionRead.trim(real, "tube"),
        ConstructionRead.surface(real, "tube"),
        foot(shift),
        limit,
      );
    }

    // 1.
    assert.deepEqual(real.diagnostics, [], "diagnostics");
    assert.deepEqual(feet(0), [], "feet");

    // 2.
    assert.ok(feet(0.001).length !== 0, "shifted feet miss");
  });

  /**
   * A view part whose fullness is its tape girth (`IAutoMovieConstructionGirth`)
   * realizes sections whose taut tape is that girth; one girth gives one
   * shoulder, so the inscribed ellipse's perimeter gives the ellipse.
   *
   * Fixture: a straight part of half axes a = 0.03 and b = 0.02 m over five
   * stations, its girth the ellipse's AGM perimeter, realized without its skin.
   * The taut tape is the perimeter of the convex hull (Andrew's monotone chain)
   * of the section at 1024 phases, which under-reads by under 4e-6 of it; the
   * periodic cubic section errs by at most `ConstructionChecks.polarSpline`, the
   * bound, so the tape tolerance is 2 pi bound + 4e-6 perimeter.
   *
   * Scenarios:
   *
   * 1. No diagnostic; at every station the tape is the girth within its tolerance,
   *    and the section at 64 phases stands on the ellipse within the bound.
   * 2. The tape read against a girth three tolerances larger misses it.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the authored tape length, elliptical station checks, independent sampling error and an oversized comparison.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes the tape-driven part and measures its sections with a separately sampled convex perimeter and ellipse check.
   * @evidence contracts/development/testing.md#independent-expectations The AGM ellipse perimeter fixes the required tape. Convex hull chord sampling and the periodic section error give the stated tolerance. A length three tolerances larger cannot agree.
   */
  test("a view part whose fullness is its tape girth (`IAutoMovieConstructionGirth`) realizes sections whose taut tape is that girth", (): void => {
    const [a, b]: [number, number] = [0.03, 0.02];
    const frame: ConstructionShapes.IFrame = ConstructionShapes.DOWN;
    const base: IAutoMovieConstructionView = ConstructionShapes.part(
      "band",
      frame,
      ConstructionShapes.uniform(0, 0.08, 5),
      (): [number, number, number, number] => [a, b, a, b],
      "open",
    );
    const perimeter: number = ConstructionShapes.oraclePerimeter(a, b);
    const part: IAutoMovieConstructionView = {
      ...base,
      fullness: {
        type: "girth",
        girth: {
          knots: base.stations.map(
            (station: number, i: number): IAutoMovieConstructionKnot => ({
              site: `girth ${i}`,
              station,
              value: perimeter,
            }),
          ),
        },
        departures: null,
      },
    };
    const real: IAutoMovieConstructionRealization.IWithoutSkin =
      AutoMovieEngineConstruction.realize(
        { name: "made", root: part },
        { chord: 1e-4, skin: false },
      );
    const surface: IAutoMovieSolidSurface = ConstructionRead.metres(
      ConstructionRead.surface(real, "band"),
    );
    const bound: number = ConstructionChecks.polarSpline(a, b, part.order);
    const tolerance: number = 2 * Math.PI * bound + 4e-6 * perimeter;
    function ring(s: number, n: number): P2[] {
      return Array.from({ length: n }, (_: unknown, k: number): P2 =>
        ConstructionChecks.chart(
          frame,
          s,
          requireGeometryValue(surface.jet(s, (2 * Math.PI * k) / n)).p,
        ),
      );
    }
    function hull(points: P2[]): number {
      const sorted: P2[] = [...points].sort(
        (u: P2, v: P2): number => u[0] - v[0] || u[1] - v[1],
      );
      function turn(o: P2, p: P2, q: P2): number {
        return (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
      }
      function chain(list: P2[]): P2[] {
        const out: P2[] = [];
        for (const q of list) {
          while (out.length >= 2 && turn(out.at(-2)!, out.at(-1)!, q) <= 0)
            out.pop();
          out.push(q);
        }
        return out.slice(0, -1);
      }
      const loop: P2[] = [...chain(sorted), ...chain([...sorted].reverse())];
      return loop.reduce(
        (sum: number, p: P2, i: number): number =>
          sum +
          Math.hypot(
            loop[(i + 1) % loop.length]![0] - p[0],
            loop[(i + 1) % loop.length]![1] - p[1],
          ),
        0,
      );
    }

    // 1.
    assert.deepEqual(real.diagnostics, [], "diagnostics");
    for (const s of part.stations) {
      assert.ok(Math.abs(hull(ring(s, 1024)) - perimeter) <= tolerance, `station ${s} tape`);
      assert.ok(ring(s, 64).every(
          ([x, z]: P2): boolean =>
            Math.abs(Math.sqrt((x / a) ** 2 + (z / b) ** 2) - 1) * b <= bound,
        ), `station ${s} ellipse`);
    }

    // 2.
    assert.ok(Math.abs(
        hull(ring(part.stations[2]!, 1024)) - (perimeter + 3 * tolerance),
      ) > tolerance, "a larger girth misses");
  });

  /**
   * A view part's declared ring phases (`IAutoMovieViewPart.phases`) are the
   * realized face's grid columns; a list that does not increase, or whose length
   * is not `samples`, is refused by the loft.
   *
   * Fixture: a tube of radius 20 mm along a horizontal path from station 0 to
   * 100, 16 phases round it, realized as a source leaf with its skin at a 1e-3
   * chord.
   *
   * Scenarios:
   *
   * 1. Declared none: the skin's vertex phases are the 16 phases 2 pi k / 16.
   * 2. Declared 16 phases clustered about 0 (ten within 0.6 rad of it): the vertex
   *    phases are exactly those, which differ from the uniform ones at 14 of 16.
   * 3. The clustered list reversed, and one short: a diagnostic naming the "ring
   *    phases".
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names default phase columns, explicit clustered columns and refused reversed or short lists.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes a swept tube with absent, clustered and malformed phase sequences, then reads skin vertex phases or diagnostics.
   * @evidence contracts/development/testing.md#independent-expectations The undeclared phases are 2πk/16. Authored columns are the listed distinct increasing phases themselves. Reversal and missing entries violate order or count.
   */
  test("a view part's declared ring phases (`IAutoMovieViewPart.phases`) are the realized face's grid columns", (): void => {
    function outline(sign: number): IAutoMovieViewPart.IOutline {
      return {
        knots: [
          { site: "bottom", station: 0, value: 20 * sign },
          { site: "top", station: 100, value: 20 * sign },
        ],
      };
    }
    function realize(
      name: string,
      phases: number[] | undefined,
    ): IAutoMovieConstructionRealization.IRealization {
      const part: IAutoMovieViewPart = {
        name: "phase-tube-" + name,
        axis: AutoMovieEngineViewAxis.horizontal(),
        stations: [0, 25, 50, 75, 100],
        front: { positive: outline(1), negative: outline(-1) },
        side: { positive: outline(1), negative: outline(-1) },
        fullness: {
          kind: "shoulder",
          shoulder: {
            knots: [
              {
                site: "bottom",
                station: 0,
                value: AutoMovieEngineViewSection.ELLIPSE,
              },
              {
                site: "top",
                station: 100,
                value: AutoMovieEngineViewSection.ELLIPSE,
              },
            ],
          },
        },
        order: 16,
        samples: 16,
        ...(phases === undefined ? {} : { phases }),
      };
      return AutoMovieEngineConstruction.realize(
        {
          name: "phase-tree",
          root: { type: "source", name: part.name, source: part.name },
        },
        { chord: 1e-3, sources: new Map([[part.name, part]]) },
      );
    }
    function turn(phi: number): string {
      return (((phi % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)).toFixed(9);
    }
    function columns(
      label: string,
      phases: number[] | undefined,
      expected: number[],
    ): void {
      const real: IAutoMovieConstructionRealization.IRealization = realize(
        label,
        phases,
      );
      assert.deepEqual(real.diagnostics, [], `${label} diagnostics`);
      assert.equal(real.mesh.owners.length, 1, `${label} one face`);
      const seen: Set<string> = new Set();
      for (let v: number = 2; v < real.mesh.coordinates.length; v += 3)
        seen.add(turn(real.mesh.coordinates[v]!));
      assert.deepEqual([...seen].sort(AutoMovieEngineText.compareCodeUnits), [...new Set(expected.map(turn))].sort(
          AutoMovieEngineText.compareCodeUnits,
        ), `${label} phases`);
    }
    const clustered: number[] = [
      ...Array.from({ length: 6 }, (_: unknown, k: number): number => 0.1 * k),
      ...Array.from(
        { length: 6 },
        (_: unknown, k: number): number =>
          0.6 + ((2 * Math.PI - 1.2) * (k + 0.5)) / 6,
      ),
      ...Array.from(
        { length: 4 },
        (_: unknown, k: number): number => 2 * Math.PI - 0.4 + 0.1 * k,
      ),
    ];

    // 1.
    columns(
      "uniform",
      undefined,
      Array.from(
        { length: 16 },
        (_: unknown, k: number): number => (2 * Math.PI * k) / 16,
      ),
    );

    // 2.
    columns("clustered", clustered, clustered);

    // 3.
    for (const [label, phases] of [
      ["decreasing", [...clustered].reverse()],
      ["short", clustered.slice(1)],
    ] satisfies [string, number[]][])
      assert.ok(realize(label, phases).diagnostics.some(
          (d: { detail: string }): boolean => d.detail.includes("ring phases"),
        ), `${label} refused`);
  });

  /**
   * A view part closed at both ends realizes a closed G2 dome at each pole.
   *
   * Fixture: an ellipsoid of half axes a = 0.03, b = 0.02 and c = 0.05 m from 17
   * stations. Bound: the outline's natural cubic spline in the pole parameter
   * sigma = acos(-s / c), where the outline is a sin(sigma) with exact natural
   * ends (`ConstructionChecks.poleSpline`), plus the periodic cubic section's
   * error (`polarSpline`), plus 1e-9 of c.
   *
   * Scenarios:
   *
   * 1. No diagnostic; every skin vertex stands from the closed-form ellipsoid x^2 /
   *    a^2 + y^2 / b^2 + s^2 / c^2 = 1 within the bound, and every directed edge
   *    of the skin has its reverse.
   * 2. The vertices pushed 1 mm outward read past the bound, and the skin with one
   *    triangle dropped has an open edge.
   *
   * @evidence contracts/development/common.md#meaningful-documentation States the ellipsoid sampling, closed directed edges and the displaced-vertex and dropped-face controls.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes a polar view part and checks populated skin positions against the ellipsoid and paired directed edges around its closed surface.
   * @evidence contracts/development/testing.md#independent-expectations The ellipsoid's implicit equation and independently bounded pole and periodic spline errors constrain positions. Every directed edge of a closed surface must have its reverse.
   */
  test("a view part closed at both ends realizes a closed G2 dome at each pole", (): void => {
    const frame: ConstructionShapes.IFrame = ConstructionShapes.DOWN;
    const [a, b, c]: [number, number, number] = [0.03, 0.02, 0.05];
    const egg: IAutoMovieConstructionView = ConstructionShapes.ellipsoid(
      "egg",
      frame,
      a,
      b,
      c,
    );
    const real: IAutoMovieConstructionRealization.IRealization =
      AutoMovieEngineConstruction.realize(
        { name: "made", root: egg },
        { chord: 1e-4 },
      );
    const positions: readonly number[] = real.mesh.positions;
    const points: V3[] = Array.from(
      { length: positions.length / 3 },
      (_: unknown, v: number): V3 => [
        positions[3 * v]!,
        positions[3 * v + 1]!,
        positions[3 * v + 2]!,
      ],
    );
    const bound: number =
      ConstructionChecks.poleSpline(Math.max(a, b), c, egg.stations) +
      ConstructionChecks.polarSpline(a, b, egg.order) +
      1e-9 * c;
    // Directed edges of a triangle list without their reverse.
    function open(indices: readonly number[]): number {
      const edges: Set<string> = new Set();
      for (let t: number = 0; t + 2 < indices.length; t += 3)
        for (let k: number = 0; k < 3; k++)
          edges.add(`${indices[t + k]},${indices[t + ((k + 1) % 3)]}`);
      return [...edges].filter((e: string): boolean => {
        const [p, q]: string[] = e.split(",");
        return !edges.has(`${q},${p}`);
      }).length;
    }

    // 1.
    assert.deepEqual(real.diagnostics, [], "diagnostics");
    const off: number = ConstructionChecks.ellipsoid(points, frame, a, b, c);
    assert.ok(off <= bound, `on the ellipsoid: ${off} <= ${bound}`);
    assert.equal(open(real.mesh.indices), 0, "closed skin");

    // 2.
    const pushed: V3[] = points.map((p: V3): V3 => {
      const l: number = Math.hypot(...p);
      return l > 0
        ? [p[0] * (1 + 0.001 / l), p[1] * (1 + 0.001 / l), p[2] * (1 + 0.001 / l)]
        : p;
    });
    assert.ok(ConstructionChecks.ellipsoid(pushed, frame, a, b, c) > bound, "pushed vertices leave the bound");
    assert.ok(open(real.mesh.indices.slice(3)) !== 0, "a dropped triangle opens the skin");
  });

  /**
   * A view part's reliefs reach the face a construction tree realizes from it as
   * a source leaf: the realized chain is the view loft's chain with the part's
   * reliefs composed onto it (`{ ...loft.chain, reliefs }`).
   *
   * Fixture: a tube of radius 20 mm along a horizontal path from station 0 to
   * 100 with one relief, a 7 by 7 height net over stations 30..70 and phases
   * -0.6..0.6 whose centre control rises 5 mm along +X.
   *
   * Scenarios:
   *
   * 1. The relief lifts the window centre (50, 0) more than 1 mm off the bare tube,
   *    so a dropped relief reads as another surface.
   * 2. No diagnostic; at stations 10, 35, 50, 65 and 90 and phases -0.5, 0, 0.3, 2
   *    and 4, inside and outside the window, the realized point equals the
   *    composed chain's within 1e-9 mm.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the declared relief window, lifted centre, outside-window samples and source leaf comparison.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes the view leaf and samples its positions against an independently assembled loft chain with the same authored relief.
   * @evidence contracts/development/testing.md#independent-expectations The composed chain is an explicit routing benchmark. Its centre rises more than 1 mm relative to the bare chain, so silently dropping the relief fails the comparison.
   */
  test("a view part's reliefs reach the face a construction tree realizes from it as a source leaf", (): void => {
    const relief: IAutoMovieLoftRelief = {
      name: "made-relief",
      stations: { start: 30, end: 70 },
      phases: { start: -0.6, end: 0.6 },
      axis: [1, 0, 0],
      rows: 7,
      columns: 7,
      heights: Array.from({ length: 49 }, (_: unknown, k: number): number =>
        k === 24 ? 5 : 0,
      ),
    };
    function outline(sign: number): IAutoMovieViewPart.IOutline {
      return {
        knots: [
          { site: "bottom", station: 0, value: 20 * sign },
          { site: "top", station: 100, value: 20 * sign },
        ],
      };
    }
    const tube: IAutoMovieViewPart = {
      name: "relief-tube",
      axis: AutoMovieEngineViewAxis.horizontal(),
      stations: [0, 25, 50, 75, 100],
      front: { positive: outline(1), negative: outline(-1) },
      side: { positive: outline(1), negative: outline(-1) },
      fullness: {
        kind: "shoulder",
        shoulder: {
          knots: [
            {
              site: "bottom",
              station: 0,
              value: AutoMovieEngineViewSection.ELLIPSE,
            },
            {
              site: "top",
              station: 100,
              value: AutoMovieEngineViewSection.ELLIPSE,
            },
          ],
        },
      },
      order: 16,
      samples: 16,
    };
    function distance(a: readonly number[], b: readonly number[]): number {
      return Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);
    }
    const bare: IAutoMovieLoftChain | null =
      AutoMovieEngineViewLoft.create(tube).chain;
    if (bare === null) throw new Error("the made tube did not loft");
    const composed: IAutoMovieLoftChain = { ...bare, reliefs: [relief] };

    // 1.
    assert.ok(distance(
        requireGeometryValue(AutoMovieEngineLoftPoint.point(composed, 50, 0)),
        requireGeometryValue(AutoMovieEngineLoftPoint.point(bare, 50, 0)),
      ) > 1, "the relief lifts the centre");

    // 2.
    const part: IAutoMovieViewPart = { ...tube, reliefs: [relief] };
    const realized: IAutoMovieConstructionRealization.IWithoutSkin =
      AutoMovieEngineConstruction.realize(
        {
          name: "relief-tree",
          root: { type: "source", name: part.name, source: part.name },
        },
        { chord: 1e-4, skin: false, sources: new Map([[part.name, part]]) },
      );
    assert.deepEqual(realized.diagnostics, [], "diagnostics");
    const chain: IAutoMovieLoftChain | undefined = realized.chains.find(
      (c: IAutoMovieLoftChain): boolean => c.name === part.name,
    );
    if (chain === undefined) throw new Error("no face for the part");
    for (const s of [10, 35, 50, 65, 90])
      for (const phi of [-0.5, 0, 0.3, 2, 4])
        assert.ok(distance(
            requireGeometryValue(AutoMovieEngineLoftPoint.point(chain, s, phi)),
            requireGeometryValue(AutoMovieEngineLoftPoint.point(composed, s, phi)),
          ) <= 1e-9, `station ${s} phase ${phi}`);
  });

  /**
   * A view part's section touches its outline box at every knot station on the
   * four guides (polar angles 0, pi / 2, pi and 3 pi / 2) with zero angular
   * slope. Each guide is a knot of the section's B-spline, so the touch is exact
   * to rounding: 1e-9 of the part's size.
   *
   * Fixtures: a cylinder of radius 0.02 and length 0.1, half extents constant,
   * and an ellipsoid of half axes a = 0.03, b = 0.02 and c = 0.05, half extents a
   * q and b q with q = sqrt(1 - s^2 / c^2), in metres times k = 1 and 1000,
   * realized without their skins.
   *
   * Scenarios:
   *
   * 1. No diagnostic, and every knot station's guide points stand on the box sides
   *    square to their guides (`ConstructionChecks.touch`), at both sizes.
   * 2. The ellipsoid's surface read 20 degrees round its axis misses its box.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes knot-guide contact for cylinder and ellipsoid at two scales, and the rotated negative control.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes both view outlines and checks point positions and angular slopes at the four guides of every knot station.
   * @evidence contracts/development/testing.md#independent-expectations The closed shapes supply the expected half extents. At the axial spline knots the surface touches the corresponding side with zero angular slope. A 20-degree turn misaligns the ellipsoid.
   */
  test("a view part's section touches its outline box at every knot station on the four guides (polar angles 0, pi / 2, pi and 3 pi / 2) with zero angular slope", (): void => {
    const frame: ConstructionShapes.IFrame = ConstructionShapes.DOWN;
    for (const k of [1, 1000]) {
      const parts: [
        IAutoMovieConstructionView,
        (s: number) => [number, number, number, number],
      ][] = [
        [
          ConstructionShapes.cylinder("tube", frame, 0.02 * k, 0.1 * k),
          (): [number, number, number, number] => [
            0.02 * k,
            0.02 * k,
            0.02 * k,
            0.02 * k,
          ],
        ],
        [
          ConstructionShapes.ellipsoid(
            "egg",
            frame,
            0.03 * k,
            0.02 * k,
            0.05 * k,
          ),
          (s: number): [number, number, number, number] => {
            const q: number = Math.sqrt(Math.max(0, 1 - (s / (0.05 * k)) ** 2));
            return [0.03 * k * q, 0.02 * k * q, 0.03 * k * q, 0.02 * k * q];
          },
        ],
      ];
      for (const [part, half] of parts) {
        const label: string = `${part.name} at ${k}`;
        const real: IAutoMovieConstructionRealization.IWithoutSkin =
          AutoMovieEngineConstruction.realize(
            { name: "made", root: part },
            { chord: 1e-4 * k, skin: false },
          );
        assert.deepEqual(real.diagnostics, [], `${label} diagnostics`);
        const surface: IAutoMovieSolidSurface = ConstructionRead.metres(
          ConstructionRead.surface(real, part.name),
        );
        function touch(s: IAutoMovieSolidSurface): string[] {
          return ConstructionChecks.touch(
            s,
            frame,
            part.stations,
            half,
            1e-9 * 0.05 * k,
          );
        }

        // 1.
        assert.deepEqual(touch(surface), [], `${label} touch`);

        // 2.
        if (part.name === "egg")
          assert.ok(touch({
              ...surface,
              jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> =>
                surface.jet(u, v + (20 * Math.PI) / 180),
            }).length !== 0, `${label} turned misses`);
      }
    }
  });
});

describe("AutoMovieEngineConstruction.split", (): void => {
  /**
   * A fan split's curved seam follows its heading, and correspondence by length
   * starts where the loop and the rail stand closest.
   *
   * Fixture: `ConstructionSplitFan` (a host circle of radius R = 25 sqrt(1 - (30
   * / 80)^2) mm at z = -30, seam 0 the chord x = +8 mm, seam 1 the chord x = -8
   * mm enclosing it, three fingers of radius 7 mm, 32 columns, 4 rows).
   *
   * Scenarios:
   *
   * 1. Every child matched by arclength share realizes with no diagnostic.
   * 2. Seam 0 curved with one knot 4 mm deep at its middle and the heading (0.6, 0,
   *    -0.8) stands in the plane through its chord that holds the heading (normal
   *    (-0.8, 0, -0.6)), its points within 1e-6 mm of it, and leaves the plane x
   *    = 8 mm that the end normal alone would give by more than 1 mm.
   * 3. With child `f.0` hung 4 mm aside (y = 0.004), its band's loop and rail
   *    points, each about its own centroid and read in the rail's plane, turn by
   *    less than 3 degrees on average.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names arclength correspondence, the headed seam plane and the displaced child turning check.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes the fan with headed and displaced configurations, then measures seam positions and the loop-to-rail turn.
   * @evidence contracts/development/testing.md#independent-expectations The prescribed heading and chord determine normal (−0.8,0,−0.6). Points leave the simpler x = 8 plane, and the selected closest arclength match limits average twist.
   */
  test("a fan split's curved seam follows its heading, and correspondence by length starts where the loop and the rail stand closest", (): void => {
    const n: number = F.COLUMNS;
    const lengthwise = F.realize(
      F.split({ outer: F.OUTER, children: F.three("length") }),
    );
    assert.equal(lengthwise.diagnostics.length, 0, "length correspondence diagnostics");

    const headed = F.realize(
      F.split({
        outer: F.OUTER,
        children: F.three("length"),
        profile: F.headed(),
      }),
    );
    assert.equal(headed.diagnostics.length, 0, "heading diagnostics");
    const band: IAutoMovieSolidSurface = ConstructionRead.surface(
      headed,
      "band.f.0",
    );
    let off: number = 0;
    let lean: number = 0;
    for (let k: number = (3 * n) / 4 + 1; k < n; ++k) {
      const p: readonly number[] = requireGeometryValue(band.jet(0, (F.TURN * k) / n)).p;
      off = Math.max(off, Math.abs(-0.8 * (p[0]! - 8) - 0.6 * (p[2]! + 30)));
      lean = Math.max(lean, p[0]! - 8);
    }
    assert.ok(off <= 1e-6, "seam stands in its plane");
    assert.ok(lean > 1, "seam leaves the chord's plane");

    const aside = F.realize(
      F.split({
        outer: F.OUTER,
        children: [
          {
            ...F.child("f.0", 0.0165),
            part: ConstructionShapes.part(
              "f.0",
              {
                ...ConstructionShapes.DOWN,
                origin: { x: 0.0165, y: 0.004, z: -0.03 },
              },
              ConstructionShapes.uniform(0, 0.06, 7),
              (): [number, number, number, number] => [
                0.007, 0.007, 0.007, 0.007,
              ],
              "open",
            ),
            correspondence: "length",
          },
          F.child("f.1", 0),
          F.child("f.2", -0.0165),
        ],
      }),
    );
    assert.equal(aside.diagnostics.length, 0, "aside diagnostics");
    const moved: IAutoMovieSolidSurface = ConstructionRead.surface(
      aside,
      "band.f.0",
    );
    const length: number = moved.domain![1];
    const loop: number[][] = Array.from(
      { length: n },
      (_: unknown, k: number): number[] => [...requireGeometryValue(moved.jet(0, (F.TURN * k) / n)).p],
    );
    const rail: number[][] = Array.from(
      { length: n },
      (_: unknown, k: number): number[] => [
        ...requireGeometryValue(moved.jet(length, (F.TURN * k) / n)).p,
      ],
    );
    function centre(q: number[][]): number[] {
      return [0, 1, 2].map(
        (a: number): number =>
          q.reduce((s: number, p: number[]): number => s + p[a]!, 0) / q.length,
      );
    }
    const cl: number[] = centre(loop);
    const cr: number[] = centre(rail);
    let sum: number = 0;
    for (let k: number = 0; k < n; ++k) {
      const ux: number = loop[k]![0]! - cl[0]!;
      const uy: number = loop[k]![1]! - cl[1]!;
      const vx: number = rail[k]![0]! - cr[0]!;
      const vy: number = rail[k]![1]! - cr[1]!;
      sum += (Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy) * 180) / Math.PI;
    }
    assert.ok(Math.abs(sum / n) < 3, "average turn under 3 degrees");
  });

  /**
   * A split with further seams (`outer`) realizes one open end of its host as
   * three children's loops side by side, each spanned to its child's rail by a
   * band, every seam shared by the two bands beside it.
   *
   * Fixture: `ConstructionSplitFan` (a host circle of radius R = 25 sqrt(1 - (30
   * / 80)^2) mm at z = -30, seam 0 the chord x = +8 mm, seam 1 the chord x = -8
   * mm enclosing it, three fingers of radius 7 mm, 32 columns, 4 rows).
   *
   * Scenarios:
   *
   * 1. No diagnostic; the body's faces are exactly the host, the three children and
   *    the three bands.
   * 2. Every band's station-0 point lies on the host's end circle (|z + 30| and the
   *    radius R within 1e-6 mm) or on a seam chord (x = +8 or x = -8 mm); the
   *    middle band has points on both chords and on both arcs, y > 0 and y < 0.
   * 3. On a seam's inner columns the two bands beside it leave the shared point
   *    along opposite directions square to the chord in the end plane, (+1, 0, 0)
   *    for the band on the side x grows and (-1, 0, 0) for the other, within
   *    1e-9.
   * 4. Without its further seam the same tree has two bands, not three.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names host arcs, the two shared chords, their oriented departures and the two-band control.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes both seam populations and classifies each emitted band origin or derivative relative to the host chart.
   * @evidence contracts/development/testing.md#independent-expectations The known end circle and fixed x = ±8 chords define every start point. The neighbouring bands depart on opposite x directions. A single seam partitions two loops.
   */
  test("a split with further seams (`outer`) realizes one open end of its host as three children's loops side by side, each spanned to its child's rail by a band, every seam shared by the two bands beside it", (): void => {
    const n: number = F.COLUMNS;
    const real: IAutoMovieConstructionRealization.IRealization = F.realize(
      F.split({ outer: F.OUTER }),
    );
    assert.equal(real.diagnostics.length, 0, "diagnostics");
    const names: string = real.body.faces
      .map((f: { chain: string }): string => f.chain)
      .sort((x: string, y: string): number => (x < y ? -1 : x > y ? 1 : 0))
      .join(",");
    assert.equal(names, "band.f.0,band.f.1,band.f.2,f.0,f.1,f.2,trunk", "faces");

    for (const name of ["band.f.0", "band.f.1", "band.f.2"]) {
      const band: IAutoMovieSolidSurface = ConstructionRead.surface(real, name);
      const sides: Set<string> = new Set();
      for (let k: number = 0; k < n; ++k) {
        const j: IAutoMovieSolidSurface.IJet = requireGeometryValue(band.jet(0, (F.TURN * k) / n));
        const x: number = j.p[0]!;
        const y: number = j.p[1]!;
        const z: number = j.p[2]!;
        const onCircle: boolean =
          Math.abs(Math.hypot(x, y) - F.R) <= 1e-6 && Math.abs(z + 30) <= 1e-6;
        const onChord: number =
          Math.abs(x - 8) <= 1e-6 ? 1 : Math.abs(x + 8) <= 1e-6 ? -1 : 0;
        assert.ok(onCircle || onChord !== 0, `${name} column ${k} on the ring or a seam`);
        if (onCircle) sides.add(y > 1e-6 ? "arc+" : y < -1e-6 ? "arc-" : "arc0");
        if (onChord !== 0 && !onCircle) {
          sides.add("seam" + onChord);
          const length: number = Math.hypot(j.u[0]!, j.u[1]!, j.u[2]!);
          const own: number =
            name === "band.f.0" ? 1 : name === "band.f.2" ? -1 : -onChord;
          const off: number = Math.hypot(
            j.u[0]! / length - own,
            j.u[1]! / length,
            j.u[2]! / length,
          );
          assert.ok(off <= 1e-9, `${name} column ${k} ruling`);
        }
      }
      if (name === "band.f.1")
        for (const s of ["arc+", "arc-", "seam1", "seam-1"])
          assert.ok(sides.has(s), `middle band holds ${s}`);
    }

    const red: IAutoMovieConstructionRealization.IRealization = F.realize(
      F.split({ children: [F.child("f.0", 0.0165), F.child("f.2", -0.0165)] }),
    );
    assert.equal(red.body.faces.filter((f: { chain: string }): boolean =>
        f.chain.startsWith("band."),
      ).length, 2, "two bands without the further seam");
  });

  /**
   * A profile's `reach` shortens the ribbons at each fork and so the folds the
   * curved seam makes.
   *
   * Fixture: `ConstructionSplitFan` (a host circle of radius R = 25 sqrt(1 - (30
   * / 80)^2) mm at z = -30, seam 0 the chord x = +8 mm, seam 1 the chord x = -8
   * mm enclosing it, three fingers of radius 7 mm, 32 columns, 4 rows).
   *
   * Scenarios:
   *
   * 1. The headed tree of the heading test on 96 columns, read every 1/384 turn and
   *    1/40 of each band's span where a normal flips from its neighbour's, has
   *    folds at the whole ribbon length; with the ribbons kept at a quarter at
   *    each fork there are fewer than a quarter as many.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the common sampling population and reduction in normal flips at shortened forks.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes the same headed fan at full and quarter reach and samples neighbouring surface normals on a fixed dense grid.
   * @evidence contracts/development/testing.md#independent-expectations Keeping the angular and station sampling unchanged isolates the reach change. The quarter-of-baseline threshold distinguishes actual fold relief from an unchanged surface.
   */
  test("a profile's `reach` shortens the ribbons at each fork and so the folds the curved seam makes", (): void => {
    function folds(r: IAutoMovieConstructionRealization.IRealization): number {
      let count: number = 0;
      function normal(s: IAutoMovieSolidSurface, w: number, c: number): number[] {
        const j: IAutoMovieSolidSurface.IJet = requireGeometryValue(s.jet(w, c));
        return [
          j.u[1]! * j.v[2]! - j.u[2]! * j.v[1]!,
          j.u[2]! * j.v[0]! - j.u[0]! * j.v[2]!,
          j.u[0]! * j.v[1]! - j.u[1]! * j.v[0]!,
        ];
      }
      function dot(a: number[], b: number[]): number {
        return a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
      }
      for (const name of ["band.f.0", "band.f.1", "band.f.2"]) {
        const s: IAutoMovieSolidSurface = ConstructionRead.surface(r, name);
        const L: number = s.domain![1];
        for (let k: number = 0; k < 384; ++k) {
          const c: number = (F.TURN * k) / 384;
          let before: number[] = normal(s, 0.001 * L, c);
          for (let i: number = 0; i < 40; ++i) {
            const here: number[] = normal(s, (L * (i + 0.5)) / 40, c);
            if (
              dot(here, before) < 0 ||
              dot(here, normal(s, (L * (i + 0.5)) / 40, c + F.TURN / 1536)) < 0
            ) {
              ++count;
              break;
            }
            before = here;
          }
        }
      }
      return count;
    }
    const whole = F.realize(
      F.split({
        outer: F.OUTER,
        children: F.three("length"),
        count: 96,
        profile: F.headed(),
      }),
    );
    const reached = F.realize(
      F.split({
        outer: F.OUTER,
        children: F.three("length"),
        count: 96,
        profile: F.headed(0.25),
      }),
    );
    assert.equal(reached.diagnostics.length, 0, "reach diagnostics");
    const folded: number = folds(whole);
    const kept: number = folds(reached);
    assert.ok(folded > 0, "folds at the whole length");
    assert.ok(kept * 4 < folded, "fewer folds at a quarter");
  });

  /**
   * A split with further seams refuses what it cannot realize at admission.
   *
   * Fixture: `ConstructionSplitFan` (a host circle of radius R = 25 sqrt(1 - (30
   * / 80)^2) mm at z = -30, seam 0 the chord x = +8 mm, seam 1 the chord x = -8
   * mm enclosing it, three fingers of radius 7 mm, 32 columns, 4 rows).
   *
   * Scenarios:
   *
   * 1. An outer seam that does not enclose seam 0 (phases [-t / 2, pi - t]).
   * 2. A split with two children for two seams.
   * 3. A profile reach of 0.
   *
   */
  test("a split with further seams refuses what it cannot realize at admission", (): void => {
    function refused(root: IAutoMovieConstructionSplit, reason: RegExp): void {
      const admitted = AutoMovieEngineConstructionAdmission.admit(root);
      assert.ok(!admitted.success);
      assert.equal(admitted.value, null);
      assert.match(admitted.errors[0]?.reason ?? "", reason);
    }
    const t: number = F.T;
    refused(
      F.split({
        outer: [{ seam: { startPhaseRad: -t / 2, endPhaseRad: Math.PI - t } }],
      }),
      /outer seam.*does not enclose/,
    );
    refused(
      F.split({
        outer: F.OUTER,
        children: [F.child("f.0", 0.0165), F.child("f.2", -0.0165)],
      }),
      /2 children for 2 seams/,
    );
    refused(
      F.split({
        outer: F.OUTER,
        profile: {
          knots: [{ alongM: F.HALF / 1000, depthM: 0.004 }],
          corner: 0.3,
          reach: 0,
        },
      }),
      /profile reach 0 is not in/,
    );
  });

  /**
   * The fan split's skin is watertight, and its rows are as fine as its columns
   * at the loop.
   *
   * Fixture: `ConstructionSplitFan`, three children, realized with its skin at
   * chord 1e-4 m.
   *
   * Scenarios:
   *
   * 1. Every edge of the skin is used by exactly two triangles except the edges on
   *    the four free ends (z = 0.06 and z = -0.09 m), and none by more.
   * 2. Every band's mesh has a row of its own vertices no farther from its loop,
   *    along its station, than the loop's columns stand apart on average, and
   *    short of a quarter of its span.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names free ends, mesh edge incidence and required row spacing near each band loop.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes a meshed three-child fan, counts edge use and measures the actual bands' closest rows.
   * @evidence contracts/development/testing.md#independent-expectations Only the four named open ends can have unmatched edges. Average adjacent loop spacing and a quarter of its span set independent upper bounds on the first row.
   */
  test("the fan split's skin is watertight, and its rows are as fine as its columns at the loop", (): void => {
    const n: number = F.COLUMNS;
    const real = F.realize(F.split({ outer: F.OUTER }), true);
    assert.equal(real.diagnostics.length, 0, "diagnostics");
    const uses: Map<string, number> = new Map();
    const ix: number[] = real.mesh.indices;
    for (let i: number = 0; i + 2 < ix.length; i += 3)
      for (let e: number = 0; e < 3; ++e) {
        const a: number = ix[i + e]!;
        const b: number = ix[i + ((e + 1) % 3)]!;
        const key: string = a < b ? `${a},${b}` : `${b},${a}`;
        uses.set(key, (uses.get(key) ?? 0) + 1);
      }
    function free(v: number): boolean {
      return [0.06, -0.09].some(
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

    for (const name of ["band.f.0", "band.f.1", "band.f.2"]) {
      const band = ConstructionRead.surface(real, name);
      const owner: number = real.mesh.owners.indexOf(name);
      let perimeter: number = 0;
      for (let k: number = 0; k < n; ++k) {
        const p = requireGeometryValue(band.jet(0, (F.TURN * k) / n)).p;
        const q = requireGeometryValue(band.jet(0, (F.TURN * (k + 1)) / n)).p;
        perimeter += Math.hypot(q[0]! - p[0]!, q[1]! - p[1]!, q[2]! - p[2]!);
      }
      const rows: number[] = [];
      for (let v: number = 0; 3 * v < real.mesh.coordinates.length; ++v)
        if (
          real.mesh.coordinates[3 * v] === owner &&
          real.mesh.coordinates[3 * v + 1]! > 1e-9
        )
          rows.push(real.mesh.coordinates[3 * v + 1]!);
      const first: number = Math.min(...rows);
      assert.ok(first <= (1 + 1e-9) * (perimeter / n), `${name} first row near the loop`);
      assert.ok(first < band.domain![1] / 4, `${name} first row within a quarter span`);
    }
  });

  /**
   * A profile's `square` makes the outer bands leave the host's ring square to
   * it.
   *
   * Fixture: `ConstructionSplitFan` (a host circle of radius R = 25 sqrt(1 - (30
   * / 80)^2) mm at z = -30, seam 0 the chord x = +8 mm, seam 1 the chord x = -8
   * mm enclosing it, three fingers of radius 7 mm, 32 columns, 4 rows).
   *
   * Host here: an elliptic section of half extents r and 0.6 r shrinking along
   * its path, whose station lines lean along its ring.
   *
   * Scenarios:
   *
   * 1. Without `square`, the outer bands' arc columns 3 to 21 (at least 0.59 rad of
   *    clock from either fork, outside the corner turn's 0.3) leave the loop
   *    leaning along it: the cosine of a column's start direction with the host
   *    ring's tangent exceeds 0.02 somewhere (0.046).
   * 2. With `square`, every such column leaves square to the ring (cosine at most
   *    1e-6).
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the shrinking ellipse, protected arc range and leaning versus orthogonal departure.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes both square settings and computes dot products between band start direction and host ring tangent on the same arc columns.
   * @evidence contracts/development/testing.md#independent-expectations An orthogonal departure has zero tangent projection outside the corner turn. The leaning baseline supplies a nonzero measured control.
   */
  test("a profile's `square` makes the outer bands leave the host's ring square to it", (): void => {
    const n: number = F.COLUMNS;
    const t: number = F.T;
    const oval: IAutoMovieConstructionNode = ConstructionShapes.part(
      "trunk",
      ConstructionShapes.DOWN,
      ConstructionShapes.uniform(-0.06, 0.03, 13),
      (s: number): [number, number, number, number] => {
        const r: number = 0.025 * Math.sqrt(1 - (s / 0.08) ** 2);
        return [r, 0.6 * r, r, 0.6 * r];
      },
      "open",
    );
    function lean(square: boolean): number {
      const made: IAutoMovieConstructionRealization.IRealization = F.realize(
        F.split({
          outer: F.OUTER,
          host: oval,
          profile: {
            knots: [{ alongM: 0.002, depthM: 0.002 }],
            corner: 0.3,
            ...(square ? { square } : {}),
          },
        }),
      );
      assert.equal(made.diagnostics.length, 0, `diagnostics ${square}`);
      let most: number = 0;
      const trunk: IAutoMovieSolidSurface = ConstructionRead.surface(
        made,
        "trunk",
      );
      const arcs: [string, number][] = [
        ["band.f.0", -t],
        ["band.f.2", Math.PI - t],
      ];
      for (const [name, from] of arcs) {
        const band: IAutoMovieSolidSurface = ConstructionRead.surface(made, name);
        for (let k: number = 3; k <= 21; ++k) {
          const u: readonly number[] = requireGeometryValue(band.jet(0, (F.TURN * k) / n)).u;
          const v: readonly number[] = requireGeometryValue(trunk.jet(30, from + (2 * t * k) / 24)).v;
          const cosine: number =
            (u[0]! * v[0]! + u[1]! * v[1]! + u[2]! * v[2]!) /
            (Math.hypot(u[0]!, u[1]!, u[2]!) * Math.hypot(v[0]!, v[1]!, v[2]!));
          most = Math.max(most, Math.abs(cosine));
        }
      }
      return most;
    }
    assert.ok(lean(false) > 0.02, "leans without square");
    assert.ok(lean(true) <= 1e-6, "square with square");
  });

  /**
   * A top-end arch leaves both forks on the straight cut's ends and rises into
   * the host between them. The band uses the actual curved boundary, with a
   * continuous tangent plane through the interior of each outgoing fork line.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the top-end station direction and both fork invariants.
   * @evidence contracts/development/testing.md#behavioral-verification Exercises the split realization and reads its actual band between emitted columns.
   * @evidence contracts/development/testing.md#independent-expectations The fixture's host stations increase down the world z axis. Removing 2 mm along that axis moves the arc up by 2 mm at its centre and by 0 mm at either fork.
   * @evidence contracts/development/testing.md#distinguishing-cases Compares a cut arch with the existing open station ring at both forks and the outer arc midpoint.
   * @evidence contracts/development/testing.md#execution-ownership Uses the local analytic fixture without tessellating or reading assets.
   */
  test("a top-end arch leaves both forks on the straight cut's ends and rises into the host between them", (): void => {
    const start = -Math.PI / 2;
    const plain = {
      ...C.split({ lean: 0, compose: null, host: C.roomy(), two: true }),
      seam: { startPhaseRad: start, endPhaseRad: Math.PI / 2 },
    };
    const flat = C.realize(plain);
    const arched = C.realize({
      ...plain,
      hostCut: { originPhase: start, riseMetres: 0.002 },
    });
    assert.deepEqual(flat.diagnostics, [], "flat diagnostics");
    assert.deepEqual(arched.diagnostics, [], "arch diagnostics");
    const before = flat.surfaces.find(({ name }) => name === "band.f.0")!;
    const after = arched.surfaces.find(({ name }) => name === "band.f.0")!;
    for (const phase of [0, Math.PI]) {
      const stock = requireGeometryValue(before.jet(0, phase)).p;
      const lifted = requireGeometryValue(after.jet(0, phase)).p;
      assert.ok(Math.hypot(...stock.map((value, k) => value - lifted[k]!)) < 1e-8, "held fork");
    }
    for (const phase of [Math.PI / 5, Math.PI / 2]) {
      const rise = requireGeometryValue(after.jet(0, phase)).p[2] - requireGeometryValue(before.jet(0, phase)).p[2];
      assert.ok(Math.abs(rise - 2 * Math.sin(phase) ** 4) < 1e-8, "actual host arch rise");
    }
    const chain = arched.chains.find(({ name }) => name === "band.f.0")!;
    const span = chain.layers.at(-1)!.y;
    const published = requireGeometryValue(AutoMovieEngineLoftPoint.point(chain, span / 2, Math.PI / 91));
    const carried = requireGeometryValue(after.jet(span / 2, Math.PI / 91)).p;
    assert.ok(
      Math.hypot(...published.map((value, k) => value - carried[k]!)) < 1e-9,
      "published chain reads the carried surface between columns",
    );
    for (const phase of [0, Math.PI]) {
      const normal = (clock: number) => {
        const jet = requireGeometryValue(after.jet(span / 2, clock));
        return Vector.unit(Vector.cross(jet.u, jet.v))!;
      };
      assert.ok(Vector.norm(Vector.sub(normal(phase - 1e-8), normal(phase + 1e-8))) <
          1e-5, "same tangent plane on either side of the interior fork line");
    }
  });

  /**
   * A profiled split with an arched host continues the host's normal curvature at
   * both forks and gives the two median bands one local shape. Its arc reads the
   * host curvature in the turned ribbon direction.
   */
  test("a profiled split with an arched host continues the host's normal curvature at both forks and gives the two median bands one local shape", (): void => {
    const start = -Math.PI / 2;
    const real = C.realize({
      ...C.split({
        lean: 0,
        compose: null,
        host: C.roomy(),
        two: true,
        profile: {
          knots: [
            { alongM: 0.008, depthM: 0.0018 },
            { alongM: 0.016, depthM: 0.002 },
          ],
          corner: 0.6,
        },
      }),
      count: 32,
      seam: { startPhaseRad: start, endPhaseRad: Math.PI / 2 },
      hostCut: { originPhase: start, riseMetres: 0.002 },
    });
    assert.deepEqual(real.diagnostics, [], "profiled arch diagnostics");
    const trunk = real.surfaces.find(({ name }) => name === "trunk")!;
    const a = real.surfaces.find(({ name }) => name === "band.f.0")!;
    const b = real.surfaces.find(({ name }) => name === "band.f.2")!;
    const step = 1e-5;
    for (const [clock, otherClock, phase] of [
      [2 * Math.PI - step, Math.PI + step, start],
      [Math.PI + step, 2 * Math.PI - step, Math.PI / 2],
    ] as const) {
      const first = requireGeometryValue(a.jet(0, clock));
      const second = requireGeometryValue(b.jet(0, otherClock));
      const host = requireGeometryValue(trunk.jet(30, phase));
      const hostNormal = Vector.unit(Vector.cross(host.u, host.v))!;
      const tangent = Vector.unit(first.v)!;
      const across = Vector.cross(hostNormal, tangent);
      assert.ok(Vector.norm(
          Vector.cross(
            Vector.unit(Vector.cross(first.u, first.v))!,
            Vector.unit(Vector.cross(second.u, second.v))!,
          ),
        ) < 1e-5, "two bands read the same unit tangent plane on the median seam");
      for (const direction of [tangent, across]) {
        const expected = normalCurvature(host, hostNormal, direction);
        assert.ok(Math.abs(normalCurvature(first, hostNormal, direction) - expected) <
            1e-4 &&
            Math.abs(normalCurvature(second, hostNormal, direction) - expected) <
              1e-4, "both bands tend to the host's normal curvature at the fork");
      }
    }
    for (const clock of [0.23, 0.34, Math.PI - 0.34, Math.PI - 0.23]) {
      const host = requireGeometryValue(trunk.jet(30 - 2 * Math.sin(clock) ** 4, start + clock));
      const band = requireGeometryValue(a.jet(0, clock));
      const normal = Vector.unit(Vector.cross(host.u, host.v))!;
      const across = Vector.unit(band.u)!;
      assert.ok(Math.abs(
          normalCurvature(band, normal, across) -
            normalCurvature(host, normal, across),
        ) < 1e-3, "the turned ribbon keeps its host's normal curvature along the arc");
    }
  });
});

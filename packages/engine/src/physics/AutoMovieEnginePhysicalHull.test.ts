import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMoviePhysicalHullFaces,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalShapeBounds,
  IAutoMoviePhysicalShapeHull,
  IAutoMoviePhysicalShapeNearest,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEnginePhysicalHull,
  AutoMovieEnginePhysicalHullFaces,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "../index";
import { PhysicalTolerance } from "../internal/test/engine/PhysicalTolerance";

/**
 * How far a native shape-pair distance may stand from its closed form, metres:
 * the native query's own convergence, which stops at about 1e-7 of a unit.
 */
const NATIVE_DISTANCE: number = 1e-7;

describe("AutoMovieEnginePhysicalHull.createShapeFactory", (): void => {
  /**
   * A convex hull shape is read like the other shape kinds: its faces, mass,
   * nearest point, bounds, span, erosion and distance to another shape agree with
   * closed forms.
   *
   * Scenarios:
   *
   * 1. A box's eight corners with one point on a face and one point inside give six
   *    faces and eight vertices, the inside point reported buried by its depth of
   *    0.1 m, the centre at the origin, the corner radius and the 0.1 m inscribed
   *    depth.
   * 2. The same box moved to (1, 2, 3) has volume 0.08 m3, its centroid there and
   *    the principal moments per unit mass of a 1 x 0.4 x 0.2 m cuboid about the
   *    box's own axes; the unit tetrahedron has volume 1/6 and centroid (1/4,
   *    1/4, 1/4).
   * 3. A point 0.3 m off a face, a point 0.07 m inside and a point off a corner read
   *    the hand distance, surface point and normal, with the hull turned a
   *    quarter turn by its pose. Three segments verify exterior, touching and
   *    interior distances under two composed turns for both a hull and a box.
   * 4. The hull's world bounds equal the box's, and the span of each kind along an
   *    axis and a diagonal is the hand value.
   * 5. Eroding the box by 0.05 m leaves the box 0.05 m smaller on every side;
   *    eroding it by its whole inscribed depth is refused.
   * 6. Shape pairs read their hand distance in either order: two spheres, two
   *    overlapping capsules, two cubes face to face, and two cubes turned so that
   *    a pair of skew edges are their nearest features, as boxes and as hulls.
   * 7. A prepared pair retains its original hull after the points are replaced.
   *    Preparing the narrower hull gives the new gap.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes hull construction, mass, signed reads, world bounds, directional span, erosion and pair distance for closed solids.
   * @evidence contracts/development/testing.md#behavioral-verification Prepares readers for cuboid and tetrahedron hulls. Reads placed segments against the cuboid as a hull and a box. Replaces the raw hull points between pair preparations.
   * @evidence contracts/development/testing.md#independent-expectations Dimensions fix the cuboid volume at 0.08 m³, the tetrahedron volume at 1/6, and the cuboid inradius at 0.1 m. Hand distances cover faces, corners and skew edges.
   */
  test("a convex hull shape is read like the other shape kinds", (): void => {
    const still: IAutoMovieRigidTransform = {
      position: { x: 0, y: 0, z: 0 },
      rotation: AutoMovieEngineQuaternion.identity(),
    };
    const half: IAutoMovieVector3 = { x: 0.5, y: 0.2, z: 0.1 };
    function corners(h: IAutoMovieVector3): IAutoMovieVector3[] {
      return [-1, 1].flatMap((x: number): IAutoMovieVector3[] =>
        [-1, 1].flatMap((y: number): IAutoMovieVector3[] =>
          [-1, 1].map(
            (z: number): IAutoMovieVector3 => ({
              x: h.x * x,
              y: h.y * y,
              z: h.z * z,
            }),
          ),
        ),
      );
    }
    function close(
      a: IAutoMovieVector3,
      b: IAutoMovieVector3,
      e: number = PhysicalTolerance.ACCUMULATED,
    ): boolean {
      return (
        AutoMovieEngineVector3.length(AutoMovieEngineVector3.subtract(a, b)) <= e
      );
    }
    const vertices: IAutoMovieVector3[] = corners(half);
    function hullOf(
      points: IAutoMovieVector3[],
      transform: IAutoMovieRigidTransform = still,
    ): IAutoMoviePhysicalShape {
      return {
        id: "hull",
        material: "solid",
        transform,
        kind: "hull",
        points,
      };
    }
    function boxOf(
      h: IAutoMovieVector3,
      transform: IAutoMovieRigidTransform = still,
    ): IAutoMoviePhysicalShape {
      return {
        id: "box",
        material: "solid",
        transform,
        kind: "box",
        halfExtents: h,
      };
    }

    // 1. Faces, vertices and the buried point.
    const faces: IAutoMoviePhysicalHullFaces.IHull =
      AutoMovieEnginePhysicalHullFaces.build([
        ...vertices,
        { x: 0.5, y: 0, z: 0 },
        { x: 0.1, y: 0, z: 0 },
      ]);
    assert.ok(faces.faces.length === 6 &&
        faces.vertices.length === 8 &&
        faces.faces.every(
          (face: IAutoMoviePhysicalHullFaces.IFace): boolean =>
            face.loop.length === 4,
        ) &&
        Math.abs(faces.buried - 0.1) < PhysicalTolerance.ROUNDING &&
        close(faces.centre, { x: 0, y: 0, z: 0 }, PhysicalTolerance.ROUNDING) &&
        Math.abs(faces.radius - Math.sqrt(0.3)) < PhysicalTolerance.ROUNDING &&
        Math.abs(faces.depth - 0.1) < PhysicalTolerance.ROUNDING &&
        AutoMovieEnginePhysicalHullFaces.build(vertices).buried <=
          faces.tolerance, "box hull faces");

    // A factory hull shares the group's rotation and reads its scalar distance.
    const factory: ReturnType<
      typeof AutoMovieEnginePhysicalHull.createShapeFactory
    > = AutoMovieEnginePhysicalHull.createShapeFactory();
    const native: IAutoMoviePhysicalShape = factory.shape(
      "native",
      "solid",
      factory.offset(
        () => still.position,
        () => still.position,
      ),
      vertices,
    );
    const scalar: AutoMovieEnginePhysics.SegmentDistance =
      AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(native)(still);
    const inward: IAutoMovieVector3 = { x: 0, y: 0, z: 0.07 };
    assert.equal(native.transform.rotation, factory.rotation);
    assert(Math.abs(scalar(inward, inward) + 0.03) < PhysicalTolerance.ROUNDING);
    // 2. Mass properties.
    const moved: IAutoMovieVector3[] = vertices.map(
      (p: IAutoMovieVector3): IAutoMovieVector3 =>
        AutoMovieEngineVector3.add(p, { x: 1, y: 2, z: 3 }),
    );
    const mass: ReturnType<typeof AutoMovieEnginePhysics.hullMass> =
      AutoMovieEnginePhysics.hullMass(moved);
    const axes: IAutoMovieVector3[] = [
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 1, z: 0 },
      { x: 0, y: 0, z: 1 },
    ];
    assert.ok(Math.abs(mass.volume - 0.08) < PhysicalTolerance.ROUNDING &&
        close(
          mass.centerOfMass,
          { x: 1, y: 2, z: 3 },
          PhysicalTolerance.ROUNDING,
        ) &&
        Math.abs(mass.inertia.x - (0.16 + 0.04) / 12) <
          PhysicalTolerance.ROUNDING &&
        Math.abs(mass.inertia.y - (1 + 0.04) / 12) < PhysicalTolerance.ROUNDING &&
        Math.abs(mass.inertia.z - (1 + 0.16) / 12) < PhysicalTolerance.ROUNDING &&
        axes.every(
          (axis: IAutoMovieVector3): boolean =>
            Math.abs(
              Math.abs(
                AutoMovieEngineVector3.dot(
                  AutoMovieEngineQuaternion.rotateVector(
                    mass.inertiaRotation,
                    axis,
                  ),
                  axis,
                ),
              ) - 1,
            ) < PhysicalTolerance.ACCUMULATED,
        ), "cuboid mass properties");
    const tetrahedron: ReturnType<typeof AutoMovieEnginePhysics.hullMass> =
      AutoMovieEnginePhysics.hullMass([{ x: 0, y: 0, z: 0 }, ...axes]);
    assert.ok(Math.abs(tetrahedron.volume - 1 / 6) < PhysicalTolerance.ROUNDING &&
        close(
          tetrahedron.centerOfMass,
          { x: 0.25, y: 0.25, z: 0.25 },
          PhysicalTolerance.ROUNDING,
        ), "tetrahedron volume and centroid");

    // 3. Nearest point, normal and distance. A quarter turn about Y carries the
    // hull's local X to world -Z and its local Z to world +X.
    const aboutY = AutoMovieEngineQuaternion.prepareAxisAngle(axes[1]!);
    const aboutZ = AutoMovieEngineQuaternion.prepareAxisAngle(axes[2]!);
    const quarterY: IAutoMovieRigidTransform["rotation"] = aboutY(90);
    const quarter: IAutoMovieRigidTransform = {
      position: { x: 0, y: 0, z: 3 },
      rotation: quarterY,
    };
    const hull: IAutoMoviePhysicalShape = hullOf(vertices);
    const nearest: ReturnType<
      typeof AutoMovieEnginePhysics.preparePhysicalShapeNearest
    > = AutoMovieEnginePhysics.preparePhysicalShapeNearest(hull);
    function point(
      pose: IAutoMovieRigidTransform,
      p: IAutoMovieVector3,
    ): IAutoMoviePhysicalShapeNearest.IResult {
      return nearest(pose, p, p);
    }
    const off: IAutoMoviePhysicalShapeNearest.IResult = point(quarter, {
      x: 0,
      y: 0,
      z: 3.8,
    });
    const within: IAutoMoviePhysicalShapeNearest.IResult = point(quarter, {
      x: 0.03,
      y: 0,
      z: 3.3,
    });
    const corner: IAutoMoviePhysicalShapeNearest.IResult = point(still, {
      x: 0.8,
      y: 0.6,
      z: 0.4,
    });
    assert.ok(Math.abs(off.distance - 0.3) < PhysicalTolerance.ACCUMULATED &&
        close(off.point, { x: 0, y: 0, z: 3.5 }) &&
        close(off.normal, { x: 0, y: 0, z: 1 }) &&
        Math.abs(within.distance + 0.07) < PhysicalTolerance.ACCUMULATED &&
        close(within.point, { x: 0.1, y: 0, z: 3.3 }) &&
        close(within.normal, { x: 1, y: 0, z: 0 }) &&
        Math.abs(corner.distance - Math.sqrt(0.34)) <
          PhysicalTolerance.ACCUMULATED &&
        close(corner.point, half) &&
        close(
          corner.normal,
          AutoMovieEngineVector3.scale(
            { x: 0.3, y: 0.4, z: 0.3 },
            1 / Math.sqrt(0.34),
          ),
        ), "hull nearest readings");
    const pose: IAutoMovieRigidTransform = {
      position: { x: 1, y: 2, z: 3 },
      rotation: quarterY,
    };
    const transform: IAutoMovieRigidTransform = {
      position: { x: 0.1, y: -0.2, z: 0.3 },
      rotation: aboutZ(90),
    };
    const turnedHull: IAutoMoviePhysicalShape = hullOf(vertices, transform);
    const turnedBox: IAutoMoviePhysicalShape = boxOf(half, transform);
    const hullDistance: AutoMovieEnginePhysics.SegmentDistance =
      AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(turnedHull)(
        pose,
      );
    const boxDistance: AutoMovieEnginePhysics.SegmentDistance =
      AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(turnedBox)(pose);
    // The composed centre is (1.3, 1.8, 2.9), with world X half extent 0.1.
    function faceParallel(x: number, expected: number): boolean {
      const a: IAutoMovieVector3 = { x, y: 1.5, z: 2.9 };
      const b: IAutoMovieVector3 = { x, y: 2.1, z: 2.9 };
      return (
        Math.abs(hullDistance(a, b) - expected) < NATIVE_DISTANCE &&
        Math.abs(boxDistance(a, b) - expected) < NATIVE_DISTANCE
      );
    }
    assert.ok(faceParallel(1.6, 0.2) && faceParallel(1.4, 0) && faceParallel(1.35, -0.05), "signed segment distances under the composed frame");

    // 4. Bounds and spans.
    const hullBounds: IAutoMoviePhysicalShapeBounds.IResult =
      AutoMovieEnginePhysics.preparePhysicalShapeBounds(turnedHull)(pose);
    const boxBounds: IAutoMoviePhysicalShapeBounds.IResult =
      AutoMovieEnginePhysics.preparePhysicalShapeBounds(turnedBox)(pose);
    const diagonal: IAutoMovieVector3 = {
      x: Math.SQRT1_2,
      y: Math.SQRT1_2,
      z: 0,
    };
    function spans(
      read: ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeSpan>,
      axis: IAutoMovieVector3,
      low: number,
      high: number,
    ): boolean {
      const [lo, hi]: readonly [number, number] = read(still, axis);
      return (
        Math.abs(lo - low) < PhysicalTolerance.ROUNDING &&
        Math.abs(hi - high) < PhysicalTolerance.ROUNDING
      );
    }
    const hullSpan: ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeSpan> =
      AutoMovieEnginePhysics.preparePhysicalShapeSpan(hull);
    const boxSpan: typeof hullSpan =
      AutoMovieEnginePhysics.preparePhysicalShapeSpan(boxOf(half));
    const rod: IAutoMoviePhysicalShape = {
      id: "capsule",
      material: "solid",
      transform: still,
      kind: "capsule",
      radius: 0.1,
      halfLength: 0.3,
    };
    const rodSpan: typeof hullSpan =
      AutoMovieEnginePhysics.preparePhysicalShapeSpan(rod);
    const sphereSpan: typeof hullSpan = AutoMovieEnginePhysics.preparePhysicalShapeSpan(
      {
        id: "sphere",
        material: "solid",
        transform: {
          position: { x: 2, y: 0, z: 0 },
          rotation: still.rotation,
        },
        kind: "sphere",
        radius: 0.2,
      },
    );
    const along: number = 0.7 * Math.SQRT1_2;
    assert.ok(close(hullBounds.min, boxBounds.min, PhysicalTolerance.ROUNDING) &&
        close(hullBounds.max, boxBounds.max, PhysicalTolerance.ROUNDING) &&
        spans(hullSpan, axes[0]!, -0.5, 0.5) &&
        spans(hullSpan, diagonal, -along, along) &&
        spans(boxSpan, diagonal, -along, along) &&
        spans(rodSpan, axes[1]!, -0.4, 0.4) &&
        spans(rodSpan, axes[0]!, -0.1, 0.1) &&
        spans(sphereSpan, axes[0]!, 1.8, 2.2), "bounds and spans");

    // 5. Erosion.
    const erode: (depth: number) => IAutoMovieVector3[] =
      AutoMovieEnginePhysics.preparePhysicalHullErode(vertices);
    const eroded: IAutoMovieVector3[] = erode(0.05);
    const erodedBounds: IAutoMoviePhysicalShapeBounds.IResult =
      AutoMovieEnginePhysics.preparePhysicalShapeBounds(hullOf(eroded))(still);
    assert.ok(AutoMovieEnginePhysicalHullFaces.build(eroded).vertices.length === 8 &&
        close(
          erodedBounds.max,
          { x: 0.45, y: 0.15, z: 0.05 },
          PhysicalTolerance.ROUNDING,
        ) &&
        close(
          erodedBounds.min,
          { x: -0.45, y: -0.15, z: -0.05 },
          PhysicalTolerance.ROUNDING,
        ), "eroded box");
    assert.throws((): IAutoMovieVector3[] => erode(0.1), /volume/i);

    // 6. Shape pairs.
    function at(
      x: number,
      rotation: IAutoMovieRigidTransform["rotation"] = still.rotation,
    ): IAutoMovieRigidTransform {
      return {
        position: { x, y: 0, z: 0 },
        rotation,
      };
    }
    const cube: IAutoMovieVector3 = { x: 0.5, y: 0.5, z: 0.5 };
    function preparePair(
      a: IAutoMoviePhysicalShape,
      b: IAutoMoviePhysicalShape,
    ): (
      poseA: IAutoMovieRigidTransform,
      poseB: IAutoMovieRigidTransform,
      expected: number,
    ) => boolean {
      const forward: ReturnType<
        typeof AutoMovieEnginePhysics.preparePhysicalShapePairDistance
      > = AutoMovieEnginePhysics.preparePhysicalShapePairDistance(a, b);
      const reverse: typeof forward =
        AutoMovieEnginePhysics.preparePhysicalShapePairDistance(b, a);
      return (poseA, poseB, expected): boolean =>
        Math.abs(forward(poseA, poseB) - expected) < NATIVE_DISTANCE &&
        Math.abs(reverse(poseB, poseA) - expected) < NATIVE_DISTANCE;
    }
    function ball(radius: number): IAutoMoviePhysicalShape {
      return {
        id: "sphere",
        material: "solid",
        transform: still,
        kind: "sphere",
        radius,
      };
    }
    const box: IAutoMoviePhysicalShape = boxOf(cube);
    const cubeHull: IAutoMoviePhysicalShape = hullOf(corners(cube));
    const balls = preparePair(ball(0.2), ball(0.3));
    const rods = preparePair(rod, rod);
    const boxes = preparePair(box, box);
    const mixed = preparePair(cubeHull, box);
    const hulls = preparePair(cubeHull, cubeHull);
    // Cube A turned 45 degrees about Y shows the edge along Y at x = 0.5 sqrt 2;
    // cube B at x = 3 turned 45 degrees about Z shows the edge along Z at
    // x = 3 - 0.5 sqrt 2. The two edges are skew and nearest at their middles.
    const skew: number = 3 - Math.SQRT2;
    const turnedY: IAutoMovieRigidTransform = at(0, aboutY(45));
    const turnedZ: IAutoMovieRigidTransform = at(3, aboutZ(45));
    const apart: IAutoMovieRigidTransform = at(2);
    assert.ok(balls(still, at(1), 0.5) &&
        rods(still, at(0.15), -0.05) &&
        boxes(still, apart, 1) &&
        mixed(still, apart, 1) &&
        boxes(turnedY, turnedZ, skew) &&
        mixed(turnedY, turnedZ, skew) &&
        hulls(turnedY, turnedZ, skew), "shape pair distances");

    const raw: IAutoMoviePhysicalShapeHull = {
      id: "raw cube",
      kind: "hull",
      material: "solid",
      transform: still,
      points: corners(cube),
    };
    const original: ReturnType<
      typeof AutoMovieEnginePhysics.preparePhysicalShapePairDistance
    > = AutoMovieEnginePhysics.preparePhysicalShapePairDistance(raw, box);
    raw.points = corners({ ...cube, x: 0.25 });
    const narrower: typeof original =
      AutoMovieEnginePhysics.preparePhysicalShapePairDistance(raw, box);
    assert.ok(Math.abs(original(still, apart) - 1) < NATIVE_DISTANCE &&
        Math.abs(narrower(still, apart) - 1.25) < NATIVE_DISTANCE &&
        raw.hull === undefined, "pair preparation retains the hull geometry");
  });
});

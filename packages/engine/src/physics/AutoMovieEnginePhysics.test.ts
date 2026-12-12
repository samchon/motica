import { requirePhysicalSimulationFixture } from "../internal/test/engine/requirePhysicalSimulationFixture";
import { requirePhysicalPlaybackFixture } from "../internal/test/engine/requirePhysicalPlaybackFixture";
import { nclose, throwsError, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, it, test } from "vitest";
import type {
  IAutoMovieBone,
  IAutoMovieFootfallPattern,
  IAutoMovieImpactBodyState,
  IAutoMovieLinearizePhysicalTargetRows,
  IAutoMovieModel,
  IAutoMoviePhysicalContactBinding as Binding,
  IAutoMoviePhysicalContactSupportRows,
  IAutoMoviePhysicalFrame,
  IAutoMoviePhysicalHullFaces,
  IAutoMoviePhysicalJoint,
  IAutoMoviePhysicalJointAxis,
  IAutoMoviePhysicalJointMotorCommand,
  IAutoMoviePhysicalPlayback,
  IAutoMoviePhysicalPlaybackError,
  IAutoMoviePhysicalPointBound as Bound,
  IAutoMoviePhysicalProfile,
  IAutoMoviePhysicalProfile as P,
  IAutoMoviePhysicalRecoveryState,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalShapeBox,
  IAutoMoviePhysicalShapeCapsule,
  IAutoMoviePhysicalShapeHull,
  IAutoMoviePhysicalShapeNearest,
  IAutoMoviePhysicalShapePairContact,
  IAutoMoviePhysicalShapeSphere,
  IAutoMoviePhysicalSimulation,
  IAutoMoviePhysicalSimulationInput,
  IAutoMoviePhysicsCache,
  IAutoMoviePreparePhysicalGeometry,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieSamplePhysicalRecoveryGoal,
  IAutoMovieSkeleton,
  IAutoMovieSolvePhysicalArticulationTargets,
  IAutoMovieTransform,
  IAutoMovieVector3,
  IAutoMovieVector3 as V,
} from "@automovie/interface";

import {
  AutoMovieEnginePhysicalBalance,
  AutoMovieEnginePhysicalFloorChainTarget,
  AutoMovieEnginePhysicalGeometry,
  AutoMovieEnginePhysicalGeometry as Geometry,
  AutoMovieEnginePhysicalHull,
  AutoMovieEnginePhysicalHullFaces,
  AutoMovieEnginePhysicalPlayback as Playback,
  AutoMovieEnginePhysicalSimulation,
  AutoMovieEnginePhysicalSimulation as Simulation,
  AutoMovieEnginePhysics,
  AutoMovieEnginePhysics as Physics,
  AutoMovieEnginePhysicsCache as Cache,
  type AutoMovieEnginePhysicsGjkTypes as Gjk,
  AutoMovieEngineQuaternion,
  AutoMovieEngineValidation,
  AutoMovieEngineVector3,
  AutoMovieEngineXpbdBody,
  AutoMovieEngineXpbdCollider,
  AutoMovieEngineXpbdWorld,
} from "../index";
import { createSkeleton } from "../internal/test/archetypes/createSkeleton";
import { makeProp } from "../internal/test/engine/makeProp";
import { PhysicalFixtures } from "../internal/test/engine/PhysicalFixtures";
import {
  PhysicalModelFixtures,
  PhysicalModelFixtures as Fixtures,
} from "../internal/test/engine/PhysicalModelFixtures";
import {
  PhysicalPointFixtures,
} from "../internal/test/engine/PhysicalPointFixtures";
import {
  PhysicalSupportFixtures,
} from "../internal/test/engine/PhysicalSupportFixtures";
import { PhysicalTolerance } from "../internal/test/engine/PhysicalTolerance";
import { primitivePart } from "../internal/test/engine/primitivePart";
import {
  capsuleBoxSeparation,
} from "../internal/test/engine/capsuleBoxSeparation";

const IDENTITY: IAutoMovieRigidTransform = pose(point());
const H = Math.SQRT1_2;
const TURN_Y: IAutoMovieQuaternion = { x: 0, y: H, z: 0, w: H };
const TURN_Z: IAutoMovieQuaternion = { x: 0, y: 0, z: H, w: H };

describe("prepareFiniteFaceDistance", () => {
  it("measures perpendicular, edge, and corner distances", () => {
    const distance = Physics.prepareFiniteFaceDistance(4, 5);
    assert.equal(distance(point(3, 0, 2)), 0);
    assert.equal(distance(point(0, -2)), 2);
    assert.equal(distance(point(5)), 1);
    assert.equal(distance(point(5, 2, 7)), 3);
  });

  it("retains the distance to a sub-picometre corner", () => {
    const u = 1e-13;
    close(Physics.prepareFiniteFaceDistance(u, u)(point(2 * u, -2 * u, 3 * u)), 3 * u, 1e-27);
  });
});

describe("preparePhysicalShapePairDistance", () => {
  it("keeps a single signed distance through capsule and box contact in either order", () => {
    const capsuleShape = capsule(0.25, 0.5);
    const boxShape = box(point(1, 1, 1), pose(point(0.125)));
    const read = Physics.preparePhysicalShapePairDistance(capsuleShape, boxShape);
    const reverse = Physics.preparePhysicalShapePairDistance(boxShape, capsuleShape);
    const parent: IAutoMovieRigidTransform = {
      position: point(3, 4, 5),
      rotation: { x: 0, y: 0, z: 1, w: 0 },
    };
    const placed = ({ x, y, z }: IAutoMovieVector3): IAutoMovieRigidTransform => ({
      ...parent,
      position: point(3 - x, 4 - y, 5 + z),
    });
    for (const [position, distance] of [
      [point(1.5), 0.125],
      [point(1.375), 0],
      [point(1.25), -0.125],
      [point(1.3125, 0, 1.25), 0.0625],
      [point(1.25, 1.75, 1.25), 0.125],
    ] as const) {
      close(read(placed(position), parent), distance);
      close(reverse(parent, placed(position)), distance);
    }
    const collapsed = Physics.preparePhysicalShapePairDistance(
      { ...capsuleShape, halfLength: 0 },
      boxShape,
    );
    assert.equal(collapsed(placed(point(1.375)), parent), 0);
    const crossing = Physics.preparePhysicalShapePairDistance(
      { ...capsuleShape, halfLength: 1.5 },
      boxShape,
    );
    close(crossing(placed(point(0.625)), parent), -0.75);
  });

  it("reduces an existing minimum through touch and into penetration", () => {
    const shape = sphere(1);
    const readBox = Physics.preparePhysicalShapePairDistance(shape, box(point(1, 1, 1)));
    const readSphere = Physics.preparePhysicalShapePairDistance(shape, shape);
    assert.equal(readBox(IDENTITY, pose(point(4)), 0.5), 0.5);
    assert.equal(readBox(IDENTITY, pose(point(2)), 0.5), 0);
    assert.equal(readSphere(IDENTITY, pose(point(1.75)), 0), -0.25);
    assert.equal(readBox(IDENTITY, pose(point(0.75)), -0.25), -1.25);
    assert.equal(readSphere(IDENTITY, pose(point(1.75)), -1.25), -1.25);
  });

  it("retains pair clearance where squaring would overflow or underflow", () => {
    const wide = Physics.preparePhysicalShapePairDistance(sphere(1), sphere(1));
    close(wide(IDENTITY, pose(point(1e200))), 1e200, 1e185);
    const tiny = 1e-200;
    let widthReads = 0;
    const thin = box({ get x() { ++widthReads; return tiny; }, y: tiny, z: tiny });
    const narrow = Physics.preparePhysicalShapePairDistance(thin, sphere(tiny));
    assert.ok(widthReads <= 9);
    close(narrow(IDENTITY, pose(point(3 * tiny))), tiny, 1e-203);
  });
});

describe("preparePhysicalShapeSegmentDistance", () => {
  it("binds the capsule axis before later changes to its parent pose", () => {
    const parent = pose(point(0, 2));
    const shape = capsule(0.25, 1, pose(point(0, 0.5)));
    const distance = Physics.preparePhysicalShapeSegmentDistance(shape)(parent);
    parent.position.y = 20;
    const above = point(0, 4);
    const beside = point(1, 2.5);
    const centre = point(0, 2.5);
    assert.equal(distance(above, above), 0.25);
    assert.equal(distance(beside, beside, [0.125, 0.125]), 0.625);
    assert.equal(distance(centre, centre), -0.25);
    assert.equal(distance(above, above), 0.25);
  });

  it("admits raw vertices once and reuses them across placements", () => {
    const shape = hull(point(0.5, 0.5, 0.5));
    let reads = 0;
    const place = Physics.preparePhysicalShapeSegmentDistance({
      ...shape,
      get points() {
        ++reads;
        return shape.points;
      },
    });
    assert.equal(reads, 1);
    const here = place(IDENTITY);
    const raised = place(pose(point(0, 0.125)));
    const a = point(-0.25, 0.75);
    const b = point(0.25, 0.75);
    assert.equal(here(a, b, [0, 0.125]), 0.125);
    assert.equal(here(b, a), 0.25);
    assert.equal(here(point(), point()), -0.5);
    assert.equal(raised(a, b), 0.125);
    assert.equal(reads, 1);
  });

  it("reads the packed-plane field once before reversed hull crossings", () => {
    const shape = hull(point(0.5, 0.5, 0.5));
    let reads = 0;
    const place = Physics.preparePhysicalShapeSegmentDistance({
      ...shape,
      hull: {
        ...AutoMovieEnginePhysicalHullFaces.build(shape.points),
        get flat() {
          ++reads;
          return undefined;
        },
      },
    });
    assert.equal(reads, 1);
    const distance = place(IDENTITY);
    const left = point(-0.75);
    const right = point(0.75);
    assert.equal(distance(left, right), -0.5);
    assert.equal(distance(right, left), -0.5);
    assert.equal(reads, 1);
  });
});

describe("preparePhysicalShapeNormal", () => {
  it("returns radial normals at a translated sphere and at capsule sides and caps", () => {
    const parent = { position: point(1, 2, 3), rotation: TURN_Y };
    const radial = Physics.preparePhysicalShapeNormal(sphere(0.1))(parent);
    vector(radial(point(1.06, 1.92, 3), point(0, 1)), point(0.6, -0.8));
    const prepare = Physics.preparePhysicalShapeNormal(capsule(0.05, 0.2));
    vector(prepare(parent)(point(1, 2.1, 2.95), point(0, 1)), point(0, 0, -1));
    vector(prepare(IDENTITY)(point(0.03, 0.24), point(0, 1)), point(0.6, 0.8));
  });

  it("blends box normals smoothly across an edge and returns the hull face normal", () => {
    const half = point(0.1, 0.1, 0.1);
    const up = point(0, 1);
    const readBox = Physics.preparePhysicalShapeNormal(box(half))(IDENTITY);
    const readHull = Physics.preparePhysicalShapeNormal(hull(half))(IDENTITY);
    vector(readBox(point(0.1, 0.02, -0.03), up), point(1), 1e-6);
    vector(readHull(point(0.1, 0.02, -0.03), up), point(1), 1e-6);
    const edge = readBox(point(0.1, 0, 0.1), up);
    vector(edge, point(Math.SQRT1_2, 0, Math.SQRT1_2));
    for (const side of [point(0.1, 0, 0.099), point(0.099, 0, 0.1)]) {
      const adjacent = readBox(side, up);
      assert.ok(
        adjacent.x * edge.x + adjacent.z * edge.z >= Math.cos(Math.PI / 18),
      );
    }
  });
});

describe("preparePhysicalShapeFaceContact", () => {
  const prepared = Physics.preparePhysicalShapeFaceContact(IDENTITY, [
    point(-1, 0, -1), point(1, 0, -1), point(1, 0, 1), point(-1, 0, 1),
  ]);
  assert.ok(prepared.success);
  const face = prepared.value;

  it("keeps the geometry finding when the face has fewer than three points", () => {
    const outcome = Physics.preparePhysicalShapeFaceContact(IDENTITY, [point(0), point(1)]);
    assert.ok(!outcome.success);
    assert.equal(outcome.value, null);
    assert.equal(outcome.errors[0]?.domain, "geometry");
  });

  it("merges but does not overmerge witnesses at the rounding threshold", () => {
    const half = 32 * Number.EPSILON;
    for (const [width, points] of [[half, 2], [half * (1 + Number.EPSILON), 4]] as const) {
      const result = face(box(point(width, 0.125, 0.25)))(pose(point(0, 0.25)));
      assert.ok(result);
      assert.equal(result.clearance, 0.125);
      assert.equal(result.patch?.length, points);
      close(result.point.x, 0);
      close(result.point.z, 0);
    }
  });

  it("returns no witness beyond the bounded face", () => {
    const read = face(box(point(0.25, 0.125, 0.25)));
    assert.equal(read(pose(point(2, 0.25))), undefined);
  });
});

describe("preparePhysicalShapeGjkPair", () => {
  it("gives exact signed bounds for separated, touching, and overlapping spheres", () => {
    const a = sphere(0.25);
    const b = sphere(0.5);
    const read = Physics.preparePhysicalShapeGjkPair(a, b);
    const placedA = Physics.preparePhysicalShapeGjkSolid(a)(IDENTITY);
    const placedB = Physics.preparePhysicalShapeGjkSolid(b);
    const live = Physics.preparePhysicalShapeGjk();
    for (const [y, bound] of [[-2, 1.25], [-0.75, 0], [-0.5, -0.25], [0, -0.75]] as const) {
      const parent = pose(point(0, y));
      for (const measured of [read(IDENTITY, parent, point(0, 1)), live(placedA, placedB(parent))]) {
        assert.equal(measured.lower, bound);
        assert.equal(measured.upper, bound);
        assert.equal(measured.axis !== undefined, bound > 0);
      }
    }
    const floor = Physics.preparePhysicalShapeGjkPair(a, b, -0.25);
    assert.equal(floor(IDENTITY, pose(point(0, -0.5))).lower, -0.25);
  });

  it("keeps tiny singleton and degenerate simplex gaps", () => {
    const gap = 2 ** -44;
    const near = pose(point(gap));
    const same = sphere(0.25);
    const overlapping = Physics.preparePhysicalShapeGjkPair(same, same)(IDENTITY, near);
    assert.equal(overlapping.upper, gap - 0.5);
    assert.equal(overlapping.axis, undefined);
    const tiny = sphere(2 ** -46);
    const readTiny = Physics.preparePhysicalShapeGjkPair(tiny, tiny, 2 ** -45);
    for (const scale of [Number.MIN_VALUE, Number.MAX_VALUE]) {
      const clear = readTiny(IDENTITY, near, point(-scale));
      assert.equal(clear.lower, 2 ** -45);
      assert.equal(clear.upper, 2 ** -45);
      assert.ok(clear.axis && clear.axis.x < 0);
    }
    const panel: IAutoMoviePhysicalShapeHull = {
      ...hull(point(0.5, 0.5, 0.5)),
      points: [point(0, -0.5, -0.5), point(0, -0.5, 0.5), point(0, 0.5, -0.5), point(0, 0.5, 0.5)],
    };
    const thin = Physics.preparePhysicalShapeGjkPair(panel, panel)(IDENTITY, near);
    assert.ok(thin.lower <= gap && thin.upper >= gap);
    close(thin.upper, gap, 1e-25);
  });

  it("distinguishes an unresolved box overlap from proven face touch", () => {
    const cube = box(point(0.5, 0.5, 0.5));
    const interior = Physics.preparePhysicalShapeGjkPair(cube, cube)(IDENTITY, IDENTITY);
    assert.equal(interior.lower, -Infinity);
    close(interior.upper, 0, 0);
    assert.equal(interior.axis, undefined);
    const touching = Physics.preparePhysicalShapeGjkPair(cube, cube, 0);
    const result = touching(IDENTITY, pose(point(1)), point(-1));
    close(result.lower, 0, 0);
    close(result.upper, 0, 0);
    assert.equal(result.axis, undefined);
  });

  it("captures local offsets before large common translations", () => {
    const a = sphere(0.25);
    const b = sphere(0.5, pose(point(2)));
    const fixed = Physics.preparePhysicalShapeGjkPair(a, b);
    b.transform.position.x = 4;
    const far = pose(point(2 ** 54));
    const translated = fixed(far, far);
    assert.equal(translated.lower, 1.25);
    assert.equal(translated.upper, 1.25);
    const component = Math.SQRT1_2 * (1 + 2 ** -23);
    const turned = { ...far, rotation: { x: 0, y: 0, z: component, w: component } };
    const rotated = fixed(turned, turned);
    assert.ok(rotated.lower <= 1.25 && rotated.upper >= 1.25);
    close(rotated.lower, 1.25);
    close(rotated.upper, 1.25);

    const live = Physics.preparePhysicalShapeGjk();
    const rounded = live(
      { points: [far.position], radius: 0.25 },
      { points: [far.position], radius: 0.5 },
    );
    assert.equal(rounded.lower, -0.75);
    assert.equal(rounded.upper, -0.75);
  });

  it("reports unresolved bounds for invalid solids and frames", () => {
    const valid: Gjk.ISolid = { points: [point()], radius: 0 };
    const live = Physics.preparePhysicalShapeGjk();
    const read = Physics.preparePhysicalShapeGjkPair(sphere(0.25), sphere(0.5));
    for (const result of [
      live({ ...valid, points: [] }, valid),
      live({ ...valid, radius: -1 }, valid),
      read({ ...IDENTITY, rotation: { x: 0, y: 0, z: 0, w: 0 } }, IDENTITY),
    ]) {
      assert.equal(result.lower, -Infinity);
      assert.equal(result.upper, Infinity);
      assert.equal(result.axis, undefined);
    }
  });

  it("certifies early from the warm support plane and its feasible vertex", () => {
    const cube = box(point(0.5, 0.5, 0.5));
    const b = pose(point(2));
    const seed = point(-1, -0.25);
    const read = Physics.preparePhysicalShapeGjkPair(cube, cube, 0.5);
    const tilted = read(IDENTITY, b, seed);
    const projected = 0.75 / Math.sqrt(17 / 16);
    close(tilted.lower, projected, 1e-14);
    close(tilted.upper, Math.SQRT2, 1e-14);
    assert.ok(tilted.lower <= projected && tilted.upper >= Math.SQRT2);
    assert.ok(tilted.axis);
    vector(tilted.axis, seed);
    assert.notEqual(tilted.axis, seed);

    const exact = Physics.preparePhysicalShapeGjkPair(cube, cube, 1);
    const first = exact(IDENTITY, b, point(-1));
    const again = exact(IDENTITY, b, first.axis);
    assert.equal(first.lower, 1);
    assert.equal(first.upper, 1);
    assert.equal(again.lower, 1);
    assert.equal(again.upper, 1);
    assert.ok(first.axis && again.axis);
    assert.notEqual(first.axis, again.axis);
    const reversed = exact(b, IDENTITY, point(1));
    assert.ok(reversed.axis);
    vector(reversed.axis, point(1));
  });

  it("uses an upper witness to disprove a floor while preserving the lower plane", () => {
    const cube = box(point(0.5, 0.5, 0.5));
    const read = Physics.preparePhysicalShapeGjkPair(cube, cube, 17 / 16);
    const result = read(IDENTITY, pose(point(2, 0.25, 0.5)), point(-1));
    const upper = Math.sqrt(33 / 32);
    assert.equal(result.lower, 1);
    close(result.upper, upper, 1e-14);
    assert.ok(result.upper >= upper && result.upper < 17 / 16);
    assert.ok(result.axis);
    vector(result.axis, point(-1));
  });

  it("keeps correct bounds after invalid, reversed, and carried seeds", () => {
    const cube = box(point(0.5, 0.5, 0.5));
    const read = Physics.preparePhysicalShapeGjkPair(cube, cube);
    for (const seed of [point(), point(Infinity), point(1)]) {
      const result = read(IDENTITY, pose(point(2)), seed);
      close(result.lower, 1);
      close(result.upper, 1);
    }
    const first = read(IDENTITY, pose(point(2)));
    const carried = read(IDENTITY, pose(point(2.125, -0.125, 0.25)), first.axis);
    assert.ok(carried.axis);
    close(carried.lower, 1.125, 1e-9);
    close(carried.upper, 1.125, 1e-9);
    assert.ok(carried.lower <= 1.125 && carried.upper >= 1.125);
  });
});

describe("preparePhysicalShapeGjkSolid", () => {
  it("places box and hull corners through both authored rotations", () => {
    const local = { position: point(1), rotation: TURN_Z };
    const parent = { position: point(3, 4, 5), rotation: TURN_Y };
    const half = point(0.5, 0.25, 0.2);
    const expected = corners(half).map(({ x, y, z }) => point(3 + z, 4 + x, 4 + y));
    for (const shape of [box(half, local), hull(half, local)]) {
      const solid = Physics.preparePhysicalShapeGjkSolid(shape)(parent);
      assert.equal(solid.radius, 0);
      assert.equal(solid.points.length, 8);
      expected.forEach((vertex, index) => vector(solid.points[index]!, vertex));
    }
  });

  it("places a sphere centre while retaining its radius", () => {
    const placed = Physics.preparePhysicalShapeGjkSolid(sphere(0.25, pose(point(0.125))));
    const result = placed({ position: point(3, 4, 5), rotation: TURN_Z });
    vector(result.points[0]!, point(3, 4.125, 5));
    assert.equal(result.points.length, 1);
    assert.equal(result.radius, 0.25);
  });
});

describe("physicalShapeGjkWitness", () => {

  it("returns a point on the second box's near face after rotation", () => {
    const support = Physics.preparePhysicalShapeGjkSupport(box(point(0.5, 0.5, 0.5)));
    const a = support({ ...IDENTITY, rotation: TURN_Z });
    const b = support({ position: point(0, 3), rotation: TURN_Z });
    const result = Physics.physicalShapeGjkWitness(a, b, 1e-9);
    close(result.distance, 2, 1e-9);
    close(result.point.y, 2.5, 1e-9);
    assert.ok(
      Math.abs(result.point.x) <= 0.5 + 1e-9 && Math.abs(result.point.z) <= 0.5 + 1e-9,
    );
    assert.deepEqual(Physics.physicalShapeGjkWitness(a, b, 1e-9), result);
  });

  it("copies borrowed support points across reentrant reads and argument order", () => {
    const a = Physics.preparePhysicalShapeGjkSupport(sphere(0.25))(IDENTITY);
    const b = Physics.preparePhysicalShapeGjkSupport(sphere(0.5))(pose(point(0, -2)));
    const reverse = Physics.physicalShapeGjkWitness(b, a, 1e-9);
    close(reverse.distance, 1.25, 1e-9);
    vector(reverse.point, point(0, -0.25), 1e-9);

    const shared = point();
    const forward = Physics.physicalShapeGjkWitness(
      (axis) => {
        Physics.physicalShapeGjkWitness(b, a, 1e-9);
        return Object.assign(shared, a(axis));
      },
      (axis) => Object.assign(shared, b(axis)),
      1e-9,
    );
    close(forward.distance, 1.25, 1e-9);
    vector(forward.point, point(0, -1.5), 1e-9);
  });
});

function point(x = 0, y = 0, z = 0): IAutoMovieVector3 {
  return { x, y, z };
}

function pose(position: IAutoMovieVector3): IAutoMovieRigidTransform {
  return { position, rotation: { x: 0, y: 0, z: 0, w: 1 } };
}

function sphere(radius: number, transform = IDENTITY): IAutoMoviePhysicalShapeSphere {
  return { kind: "sphere", id: "sphere", material: "solid", radius, transform };
}

function box(halfExtents: IAutoMovieVector3, transform = IDENTITY): IAutoMoviePhysicalShapeBox {
  return { kind: "box", id: "box", material: "solid", halfExtents, transform };
}

function capsule(
  radius: number,
  halfLength: number,
  transform = IDENTITY,
): IAutoMoviePhysicalShapeCapsule {
  return { kind: "capsule", id: "capsule", material: "solid", radius, halfLength, transform };
}

function hull(halfExtents: IAutoMovieVector3, transform = IDENTITY): IAutoMoviePhysicalShapeHull {
  return { kind: "hull", id: "hull", material: "solid", points: corners(halfExtents), transform };
}

function corners(half: IAutoMovieVector3): IAutoMovieVector3[] {
  const output: IAutoMovieVector3[] = [];
  for (const x of [-half.x, half.x])
    for (const y of [-half.y, half.y])
      for (const z of [-half.z, half.z]) output.push(point(x, y, z));
  return output;
}

function close(actual: number, expected: number, tolerance = 1e-12): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `expected ${expected} ± ${tolerance}, received ${actual}`,
  );
}

function vector(actual: IAutoMovieVector3, expected: IAutoMovieVector3, tolerance = 1e-12): void {
  close(actual.x, expected.x, tolerance);
  close(actual.y, expected.y, tolerance);
  close(actual.z, expected.z, tolerance);
}

/** Rounding of a clamped angle, degrees. */
const ROUNDING: number = 1e-9;

/** The identity rest transform. */
const REST: IAutoMovieTransform = {
  translation: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: { x: 1, y: 1, z: 1 },
};

/** A bone at rest under a parent, with its own range or the humanoid one. */
function bone(
  name: IAutoMovieBone["bone"],
  parent: IAutoMovieBone["parent"],
  constraint: IAutoMovieBone["constraint"] = null,
): IAutoMovieBone {
  return { bone: name, parent, rest: REST, constraint };
}

/** Whether an angle is a number within rounding of another. */
function near(angle: number | null | undefined, expected: number): boolean {
  return (
    angle !== null &&
    angle !== undefined &&
    Math.abs(angle - expected) <= ROUNDING
  );
}

/**
 * How far a gravity torque may stand from its closed form, N m: the solver's
 * micrometre convergence on a lever of order 10 N m per metre.
 */
const TORQUE: number = 1e-5;

/**
 * Check positive solid integration against independently known cuboid mass
 * properties.
 */
function mass(
  points: readonly IAutoMovieVector3[],
  volume: number,
  centre: IAutoMovieVector3,
  inertia: IAutoMovieVector3,
): void {
  const actual: ReturnType<typeof AutoMovieEnginePhysics.hullMass> =
    AutoMovieEnginePhysics.hullMass(points);
  assert.ok(
    actual.volume > 0 &&
      nclose(actual.volume, volume, PhysicalTolerance.ROUNDING) &&
      vclose(actual.centerOfMass, centre, PhysicalTolerance.ROUNDING) &&
      vclose(actual.inertia, inertia, PhysicalTolerance.ROUNDING),
    "reflected geometry retains its actual analytic mass properties",
  );
}

/**
 * How far a segment's nearest point may lie from its brute-force one, metres:
 * the segment search's own stopping tolerance.
 */
const SEGMENT_END: number = 1e-8;

/**
 * How far a joint's effective inertia may stand from its closed form, kg m^2:
 * the native solver reads it in single precision, about 1e-7 of a unit.
 */
const INERTIA: number = 1e-7;

/**
 * How far a sampled rate may stand from its centred difference, relative: the
 * difference's own second-order error over its step, with a microsecond read at
 * either end, both under 1e-4.
 */
const DIFFERENCE: number = 1e-4;

/** Twelve fixed steps. */
const DURATION: number = 0.1;

/**
 * Check the world's pair filter against explicit scope on real colliders, in
 * both argument orders. A collider the binding never created carries no
 * policy.
 */
function verifyHookScope(
  admitted: IAutoMoviePhysicalSimulationInput.IInput,
): void {
  const input: IAutoMoviePhysicalSimulationInput.IInput =
    structuredClone(admitted);
  const original: IAutoMoviePhysicalSimulationInput.IBody = input.bodies[0]!;
  const root: IAutoMoviePhysicalSegment = original.profile.segments[0]!;
  const baseShape: IAutoMoviePhysicalSegment["shapes"][number] =
    root.shapes[0]!;
  root.shapes.push({ ...structuredClone(baseShape), id: "second-root-shape" });
  const other: IAutoMoviePhysicalSimulationInput.IBody =
    structuredClone(original);
  other.id = "other";
  other.profile.collisionExclusions = [];
  input.bodies.push(other);

  const world: AutoMovieEngineXpbdWorld = new AutoMovieEngineXpbdWorld(
    input.gravity,
  );
  const bound: ReturnType<typeof Simulation.bindWorld> = Simulation.bindWorld(
    world,
    input,
    false,
  );
  const filter: AutoMovieEngineXpbdWorld.Filter =
    AutoMovieEnginePhysics.preparePhysicalContactHooks(input, bound);
  const first: AutoMovieEngineXpbdCollider = collider(
    "rig",
    "root",
    baseShape.id,
  );
  const missing: AutoMovieEngineXpbdCollider = new AutoMovieEngineXpbdCollider(
    Number.POSITIVE_INFINITY,
    first.body,
    baseShape,
    0,
    0,
    false,
  );
  const pairs: readonly IPairCase[] = [
    {
      label: "same segment, different shapes",
      a: first,
      b: collider("rig", "root", "second-root-shape"),
      veto: true,
    },
    {
      label: "direct joint neighbours",
      a: first,
      b: collider("rig", "carrier"),
      veto: true,
    },
    {
      label: "declared overlap",
      a: first,
      b: collider("rig", "tip"),
      veto: true,
    },
    {
      label: "undeclared self contact",
      a: collider("other", "root"),
      b: collider("other", "tip"),
      veto: false,
    },
    {
      label: "same segment name across bodies",
      a: first,
      b: collider("other", "root"),
      veto: false,
    },
    {
      label: "excluded names across bodies",
      a: first,
      b: collider("other", "tip"),
      veto: false,
    },
    {
      label: "floor collider",
      a: first,
      b: collider("floor", "floor"),
      veto: false,
    },
    { label: "unregistered collider", a: first, b: missing, veto: false },
  ];
  for (const { label, a, b, veto } of pairs)
    assert.deepEqual([filter(a, b), filter(b, a)], [!veto, !veto], label);

  const otherRoot: number = collider("other", "root").handle;
  const otherTip: number = collider("other", "tip").handle;
  assert.equal(
    AutoMovieEnginePhysics.prepareIsPhysicalPairExcluded(input, bound)(
      otherRoot,
      otherTip,
    ),
    false,
    "the live public lookup keeps undeclared self contact",
  );
  other.profile.collisionExclusions.push({
    a: "tip",
    b: "root",
    reason: "Explicit mutable caller declaration.",
  });
  assert.equal(
    AutoMovieEnginePhysics.prepareIsPhysicalPairExcluded(input, bound)(
      otherRoot,
      otherTip,
    ),
    true,
    "the live public lookup observes mutable caller data",
  );

  /** The world's collider for this known shape in the temporary binding. */
  function collider(
    id: string,
    bone: string,
    shape?: string,
  ): AutoMovieEngineXpbdCollider {
    for (const candidate of world.colliders) {
      const side = bound.colliders[candidate.handle];
      if (
        side?.body === id &&
        side.bone === bone &&
        (shape === undefined || side.shape === shape)
      )
        return candidate;
    }
    throw new Error(`Missing test collider ${id}/${bone}/${shape ?? ""}`);
  }
}

/** One filter case: two colliders and whether the filter must veto them. */
interface IPairCase {
  /** What the pair is. */
  label: string;

  /** The first collider. */
  a: AutoMovieEngineXpbdCollider;

  /** The second collider. */
  b: AutoMovieEngineXpbdCollider;

  /** Whether the pair must never touch. */
  veto: boolean;
}

describe("AutoMovieEnginePhysics.prepareAccumulatePhysicalMotorTorques", (): void => {
  /**
   * A contact point only has Jacobian columns on its actual carrier's ancestor
   * path.
   *
   * Scenarios:
   *
   * 1. A point on the first of two hinges is invariant under the distal hinge.
   * 2. A distal point has both independently derived lever arms, with either
   *    virtual-work direction.
   * 3. A translated, rotated world and an independent 90-degree joint frame preserve
   *    the analytic local moments.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Identifies a contact Jacobian's carrier ancestry, including rotated parent frames and the virtual-work sign on either link.
   * @evidence contracts/development/testing.md#behavioral-verification Accumulates motor torques for points carried by each hinge of a typed two-joint assembly with transformed world and joint frames.
   * @evidence contracts/development/testing.md#independent-expectations Analytic lever arms give zero on the distal joint for a proximal point and both columns for a distal point under either virtual-work direction.
   */
  test("a contact point only has Jacobian columns on its actual carrier's ancestor path", (): void => {
    const identity: IAutoMovieRigidTransform["rotation"] = {
      x: 0,
      y: 0,
      z: 0,
      w: 1,
    };
    const zero: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const diagonal: number = Math.sqrt(1 / 3);
    const rotatedWorld = AutoMovieEngineQuaternion.prepareAxisAngle({
      x: diagonal,
      y: diagonal,
      z: diagonal,
    })(40);
    const rotatedFrame = AutoMovieEngineQuaternion.prepareAxisAngle({
      x: 1,
      y: 0,
      z: 0,
    })(90);
    const chain: readonly string[] = ["carrier", "source"];
    for (const transformed of [false, true]) {
      const profile: IAutoMoviePhysicalProfile = PhysicalPointFixtures.profile();
      const [proximal, distal] = profile.joints;
      distal!.axes = [
        {
          ...proximal!.axes[0]!,
          channel: "source.turn",
          minimum: -Math.PI / 2,
        },
      ];
      const rotation = transformed ? rotatedWorld : identity;
      const translation: IAutoMovieVector3 = transformed
        ? { x: 2, y: -3, z: 1 }
        : zero;
      const axis = transformed ? "y" : "z";
      const frame = transformed ? rotatedFrame : identity;
      for (const joint of [proximal!, distal!]) {
        joint.parentFrame.rotation = frame;
        joint.childFrame.rotation = frame;
        joint.axes[0]!.axis = axis;
      }

      const world = new AutoMovieEngineXpbdWorld(zero);
      const segments: AutoMovieEngineXpbdBody[] = profile.segments.map(
        (segment: IAutoMoviePhysicalSegment): AutoMovieEngineXpbdBody => {
          const body = world.createBody(true, {
            position: AutoMovieEngineVector3.add(
              translation,
              AutoMovieEngineQuaternion.rotateVector(
                rotation,
                segment.neutral.position,
              ),
            ),
            rotation,
          });
          body.setMass(
            segment.mass,
            segment.centerOfMass,
            segment.inertia,
            segment.inertiaRotation,
          );
          return body;
        },
      );
      const force = AutoMovieEngineQuaternion.rotateVector(rotation, {
        x: 0,
        y: 1,
        z: 0,
      });
      for (const carrier of chain) {
        const onProximal = carrier === "carrier";
        const accumulate =
          AutoMovieEnginePhysics.prepareAccumulatePhysicalMotorTorques({
            profile,
            chain,
            carrier,
          });
        const lever: number = onProximal ? 0.5 : 1.5;
        const point = AutoMovieEngineVector3.add(
          translation,
          AutoMovieEngineQuaternion.rotateVector(rotation, {
            x: lever,
            y: 1,
            z: 0,
          }),
        );
        const torques: (IAutoMovieVector3 | undefined)[] = [];
        for (const reverse of [false, true]) {
          const sign: number = reverse ? -1 : 1;
          // The prepared result follows the profile's joint order.
          const [proximalTorque, distalTorque] = accumulate({
            segments,
            point,
            force,
            torque: zero,
            reverse,
            torques,
          });
          assert.ok(
            vclose(proximalTorque!, { ...zero, [axis]: sign * lever }),
            "actual transformed carrier lever and parent joint frame",
          );
          if (onProximal) assert.equal(distalTorque, undefined);
          else
            assert.ok(
              vclose(distalTorque!, { ...zero, [axis]: sign * 0.5 }),
              "distal carrier retains both true columns",
            );
          assert.equal(torques.length, 0);
        }
      }
    }
  });
});

describe("AutoMovieEnginePhysics.derivePhysicalActuators", (): void => {
  /**
   * Joint gains include an attached payload through a tiny intermediate carrier.
   *
   * Scenarios:
   *
   * 1. Analytic z inertia is sum(Icom + m r²) about the actual hinge.
   * 2. Torque budget includes the downstream payload's mass.
   * 3. Active axial gains retain the transverse load bound for later bent poses.
   * 4. Passive damping is independent from active tracking gains.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Identifies how downstream attached mass and inertia influence a joint's torque budget and gain axes.
   * @evidence contracts/development/testing.md#behavioral-verification Derives actuators from a short carrier and its payload, checking active and passive outputs at the owning solver entry.
   * @evidence contracts/development/testing.md#independent-expectations The downstream sum uses Icom + mr² about the hinge. Independently declared mass and passive friction determine torque scale and damping, while an axial gain retains the transverse bound.
   */
  test("joint gains include an attached payload through a tiny intermediate carrier", (): void => {
    const profile: P = PhysicalFixtures.sphere();
    const carrier: IAutoMoviePhysicalSegment = structuredClone(
      profile.segments[0]!,
    );
    carrier.bone = "carrier";
    carrier.neutral.position = { x: 0, y: 0, z: 0 };
    carrier.mass = 0.01;
    carrier.centerOfMass = { x: 0, y: 0, z: 0 };
    carrier.inertia = { x: 0.001, y: 0.001, z: 0.001 };
    const payload: IAutoMoviePhysicalSegment = structuredClone(carrier);
    payload.bone = "payload";
    payload.mass = 2;
    payload.neutral.position = { x: 1, y: 0, z: 0 };
    payload.inertia = { x: 0.2, y: 0.2, z: 0.2 };
    const identity: IAutoMovieRigidTransform = {
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    };
    const hinge: IAutoMoviePhysicalJoint = {
      id: "hinge",
      parent: "root",
      child: "carrier",
      parentFrame: identity,
      childFrame: identity,
      axes: (["x", "z"] as const).map(
        (axis: "x" | "z"): IAutoMoviePhysicalJointAxis => ({
          axis,
          minimum: -1,
          maximum: 1,
          stiffness: 0,
          damping: 0,
          maximumTorque: 1,
          channel: axis,
        }),
      ),
    };
    const fixed: IAutoMoviePhysicalJoint = {
      id: "attachment",
      parent: "carrier",
      child: "payload",
      parentFrame: identity,
      childFrame: identity,
      axes: [],
    };
    const joints: IAutoMoviePhysicalJoint[] = AutoMovieEnginePhysics.derivePhysicalActuators(
      [...profile.segments, carrier, payload],
      [hinge, fixed],
      { frequency: 10, dampingRatio: 1, torquePerKg: 3, passiveRate: 5 },
    );
    assert.ok(
      Math.abs(joints[0]!.axes[1]!.stiffness - 220.1) <
        PhysicalTolerance.ACCUMULATED,
      "downstream transverse inertia",
    );
    assert.ok(
      Math.abs(joints[0]!.axes[0]!.stiffness - 220.1) <
        PhysicalTolerance.ACCUMULATED,
      "active axial gain retains the transverse load bound",
    );
    assert.ok(
      Math.abs(joints[0]!.axes[1]!.maximumTorque - 6.03) <
        PhysicalTolerance.ACCUMULATED,
      "downstream torque mass",
    );
    assert.ok(
      Math.abs(joints[0]!.axes[1]!.passiveDamping! - 11.005) <
        PhysicalTolerance.ACCUMULATED,
      "declared passive friction",
    );
  });
});

describe("AutoMovieEnginePhysics.derivePhysicalProfile", (): void => {
  /**
   * Primitive model provider and override consistency.
   *
   * Scenarios:
   *
   * 1. The actual catalogue stickman's mass centre includes every neutral bone
   *    placement.
   * 2. Explicit segment replacement changes total mass by its declared difference.
   * 3. A four-support primitive assembly has analytic total mass and neutral centre.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Documents profile mass and neutral center from primitives and joint placement, plus explicit mass replacement.
   * @evidence contracts/development/testing.md#behavioral-verification Derives a profile for the catalog stickman, overrides a complete segment and uses a four-support assembly with rotated and unbound parts.
   * @evidence contracts/development/testing.md#independent-expectations The fixture sums primitive masses and applies neutral transforms independently. Replacing a segment changes total mass by the declared difference.
   */
  test("primitive model provider and override consistency", (): void => {
    const { model, profile }: ReturnType<typeof Fixtures.stickman> =
      Fixtures.stickman();
    assert.ok(
      vclose(
        profile.centerOfMass,
        AutoMovieEnginePhysics.deriveCenterOfMass(model)!,
        PhysicalTolerance.ACCUMULATED,
      ) && profile.joints.length === model.skeleton!.bones.length - 1,
      "existing model and physical profile share neutral centre",
    );
    const replacement: IAutoMoviePhysicalSegment = structuredClone(
      profile.segments[0]!,
    );
    replacement.mass += 1;
    const overridden: P = AutoMovieEnginePhysics.derivePhysicalProfile(model, {
      density: 1000,
      densities: {},
      material: "solid",
      materials: profile.materials,
      joints: profile.joints,
      overrides: { [replacement.bone]: replacement },
      provenance: "One explicit mass replacement over the same primitive model.",
    });
    assert.ok(
      Math.abs(overridden.mass - profile.mass - 1) <
        PhysicalTolerance.ACCUMULATED &&
        overridden.segments[0]!.mass === replacement.mass,
      "whole-segment override replaces derived mass",
    );
    // The fixture's legs bend their knees by pi / 4, each 0.45 m link leaning
    // pi / 8, so the body and hips stand d = 0.9 (1 - cos(pi / 8)) lower: the
    // 4 kg body at 1.05 - d, each leg's 0.4 kg thigh at 0.775 - 0.75 d, 0.4 kg
    // shank at 0.325 - d / 4 and 0.2 kg foot at 0.05 put the 8 kg centre at
    // (6 - 5.6 d) / 8 = 0.75 - 0.7 d, on the symmetric plan's axis.
    const four: P = Fixtures.quadrupod();
    const d: number = 0.9 * (1 - Math.cos(Math.PI / 8));
    assert.ok(
      AutoMovieEnginePhysics.validatePhysicalProfile(four).length === 0 &&
        Math.abs(four.mass - 8) < PhysicalTolerance.ROUNDING &&
        vclose(
          four.centerOfMass,
          { x: 0, y: 0.75 - 0.7 * d, z: 0 },
          PhysicalTolerance.ROUNDING,
        ),
      "independent primitive assembly totals",
    );
    const analytic: IAutoMovieModel = makeProp([
      primitivePart("base", { type: "box", width: 1, height: 1, depth: 1 }),
      primitivePart("tip", { type: "box", width: 1, height: 1, depth: 1 }),
      primitivePart(
        "unbound",
        { type: "box", width: 1, height: 1, depth: 1 },
        {
          translation: { x: 4, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
          scale: { x: 1, y: 1, z: 1 },
        },
      ),
    ]);
    analytic.parts[0]!.attachedBone = "hips";
    analytic.parts[1]!.attachedBone = "spine";
    analytic.skeleton = {
      id: "analytic",
      bones: [
        {
          bone: "hips",
          parent: null,
          rest: {
            translation: { x: 0, y: 1, z: 0 },
            rotation: { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 },
            scale: { x: 1, y: 1, z: 1 },
          },
          constraint: null,
        },
        {
          bone: "spine",
          parent: "hips",
          rest: {
            translation: { x: 2, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
            scale: { x: 1, y: 1, z: 1 },
          },
          constraint: null,
        },
      ],
    };
    const derived: P = AutoMovieEnginePhysics.derivePhysicalProfile(analytic, {
      density: 1,
      densities: {},
      material: "solid",
      materials: profile.materials,
      actuator: { frequency: 20, dampingRatio: 1, torquePerKg: 50 },
      provenance:
        "Three equal unit cubes at model (0,1,0), (0,3,0), and (4,0,0).",
    });
    const expected: { x: number; y: number; z: number } = {
      x: 4 / 3,
      y: 4 / 3,
      z: 0,
    };
    assert.ok(
      vclose(derived.centerOfMass, expected, PhysicalTolerance.ROUNDING) &&
        vclose(
          AutoMovieEnginePhysics.deriveCenterOfMass(analytic)!,
          expected,
          PhysicalTolerance.ROUNDING,
        ),
      "independent rotated bone and unbound-part centre",
    );
  });
});

describe("AutoMovieEnginePhysics.prepareImpactRecoil", (): void => {
  /**
   * `impactRecoil` spreads a push down a bone chain, attenuated by `falloff` per
   * link, each joint yielding only within its range of motion; an axis the push
   * leaves untouched stays at rest (`null`), even where the range excludes 0, and
   * every result passes the ordinary pose validator.
   *
   * Scenarios:
   *
   * 1. A flexion push of 10 down `spine` and `chest`: falloff 0 moves only the
   *    spine, falloff 1 both; a falloff of Infinity, -0.1 or 1.1 is refused.
   * 2. Over a spine ranged flexion -30 to 40 and abduction ±15, a push of (200, 100,
   *    10) clamps the spine to (40, 15, 10) and the humanoid chest to its own 40
   *    and 25; a push of -200 clamps to -30; a bone the skeleton lacks is
   *    unclamped.
   * 3. A humanoid elbow's immobile abduction is forced to 0, and a hip's (120, 45)
   *    is pulled inside its swing cone.
   * 4. Over an elbow ranged flexion 10 to 145 and abduction 5 to 30 with no twist, a
   *    twist push leaves flexion and abduction at rest and forces the twist to 0;
   *    an explicit zero push rests too; (200, 1) clamps to (145, 5); a falloff of
   *    0 leaves the next link at rest, not at its minimum.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Explains chain falloff and joint range clipping, including authored rest on inactive axes and validation of the resulting pose.
   * @evidence contracts/development/testing.md#behavioral-verification Applies direct recoil pushes to small spine and elbow chains and to humanoid elbow and hip ranges, then validates their output poses.
   * @evidence contracts/development/testing.md#independent-expectations Authored bounds give the spine (40, 15, 10), the negative flexion limit -30, and an elbow pushed on two axes (145, 5). Falloff 0, falloff 1 and invalid values separate propagation decisions.
   */
  test("`impactRecoil` spreads a push down a bone chain, attenuated by `falloff` per link, each joint yielding only within its range of motion", (): void => {
    // 1. The falloff.
    const chain: IAutoMovieSkeleton = {
      id: "falloff-rig",
      bones: [bone("spine", null), bone("chest", "spine")],
    };
    const stopped = AutoMovieEnginePhysics.prepareImpactRecoil(
      ["spine", "chest"],
      chain,
      0,
    )({ flexion: 10 });
    const kept = AutoMovieEnginePhysics.prepareImpactRecoil(
      ["spine", "chest"],
      chain,
      1,
    )({ flexion: 10 });
    assert.deepEqual(
      [
        stopped.joints[0]!.flexion,
        stopped.joints[1]!.flexion,
        kept.joints[0]!.flexion,
        kept.joints[1]!.flexion,
      ],
      [10, null, 10, 10],
      "the falloff",
    );
    for (const falloff of [Infinity, -0.1, 1.1])
      assert.ok(
        throwsError(() =>
          AutoMovieEnginePhysics.prepareImpactRecoil(
            ["spine", "chest"],
            chain,
            falloff,
          )({ flexion: 10 }),
        ),
        `falloff ${falloff}`,
      );

    // 2. Clamped to the range.
    const ranged: IAutoMovieSkeleton = {
      id: "recoil-rig",
      bones: [
        bone("spine", null, {
          flexion: { min: -30, max: 40 },
          abduction: { min: -15, max: 15 },
          twist: { min: -20, max: 20 },
        }),
        bone("chest", "spine"),
      ],
    };
    const pose = AutoMovieEnginePhysics.prepareImpactRecoil(
      ["spine", "chest"],
      ranged,
      0.6,
    )({ flexion: 200, abduction: 100, twist: 10 });
    const [spine, chest] = pose.joints;
    assert.ok(
      near(spine!.flexion, 40) &&
        near(spine!.abduction, 15) &&
        near(spine!.twist, 10) &&
        near(chest!.flexion, 40) &&
        near(chest!.abduction, 25) &&
        near(
          AutoMovieEnginePhysics.prepareImpactRecoil(
            ["spine"],
            ranged,
            1,
          )({ flexion: -200 }).joints[0]!.flexion,
          -30,
        ) &&
        near(
          AutoMovieEnginePhysics.prepareImpactRecoil(
            ["leftHand"],
            ranged,
            0.6,
          )({ abduction: 15 }).joints[0]!.abduction,
          15,
        ),
      "clamped to the range",
    );
    assert.deepEqual(
      AutoMovieEngineValidation.validatePoseResult(pose, ranged),
      {
        success: true,
        value: null,
      },
      "valid",
    );

    // 3. The humanoid elbow and hip.
    const elbowRig: IAutoMovieSkeleton = {
      id: "elbow-rig",
      bones: [bone("leftLowerArm", null)],
    };
    const elbow = AutoMovieEnginePhysics.prepareImpactRecoil(
      ["leftLowerArm"],
      elbowRig,
      1,
    )({ abduction: 8 });
    const hipRig: IAutoMovieSkeleton = {
      id: "hip-rig",
      bones: [bone("leftUpperLeg", null)],
    };
    const hip = AutoMovieEnginePhysics.prepareImpactRecoil(
      ["leftUpperLeg"],
      hipRig,
      1,
    )({ flexion: 120, abduction: 45 });
    assert.ok(
      near(elbow.joints[0]!.abduction, 0) &&
        hip.joints[0]!.flexion! < 120 &&
        hip.joints[0]!.abduction! < 45,
      "the elbow and the hip",
    );
    assert.deepEqual(
      [
        AutoMovieEngineValidation.validatePoseResult(elbow, elbowRig),
        AutoMovieEngineValidation.validatePoseResult(hip, hipRig),
      ],
      [{ success: true, value: null }, { success: true, value: null }],
      "both valid",
    );

    // 4. Axes at rest.
    const stiff: IAutoMovieSkeleton = {
      id: "stiff-rig",
      bones: [
        bone("leftLowerArm", null, {
          flexion: { min: 10, max: 145 },
          abduction: { min: 5, max: 30 },
          twist: null,
        }),
        bone("leftHand", "leftLowerArm", {
          flexion: { min: 10, max: 90 },
          abduction: null,
          twist: null,
        }),
      ],
    };
    const twisted = AutoMovieEnginePhysics.prepareImpactRecoil(
      ["leftLowerArm"],
      stiff,
      1,
    )({ twist: 8 });
    const zero = AutoMovieEnginePhysics.prepareImpactRecoil(
      ["leftLowerArm"],
      stiff,
      1,
    )({ flexion: 0 });
    const pushed = AutoMovieEnginePhysics.prepareImpactRecoil(
      ["leftLowerArm"],
      stiff,
      1,
    )({ flexion: 200, abduction: 1 });
    const downstream = AutoMovieEnginePhysics.prepareImpactRecoil(
      ["leftLowerArm", "leftHand"],
      stiff,
      0,
    )({ flexion: 50 });
    assert.deepEqual(
      [
        twisted.joints[0]!.flexion,
        twisted.joints[0]!.abduction,
        zero.joints[0]!.flexion,
        downstream.joints[1]!.flexion,
      ],
      [null, null, null, null],
      "at rest",
    );
    assert.ok(
      near(twisted.joints[0]!.twist, 0) &&
        near(pushed.joints[0]!.flexion, 145) &&
        near(pushed.joints[0]!.abduction, 5) &&
        near(downstream.joints[0]!.flexion, 50),
      "the pushed axes",
    );
    assert.deepEqual(
      [twisted, zero, pushed, downstream].map((p) =>
        AutoMovieEngineValidation.validatePoseResult(p, stiff),
      ),
      [
        { success: true, value: null },
        { success: true, value: null },
        { success: true, value: null },
        { success: true, value: null },
      ],
      "all valid",
    );
  });
});

describe("AutoMovieEnginePhysics.prepareMeasurePhysicalJointLimits", (): void => {
  /**
   * Native-coordinate target admission and geometry-derived support height.
   *
   * Scenarios:
   *
   * 1. Combined rotations and separated authored anchors become an admitted tree.
   * 2. Multi-axis endpoint fitting preserves every free and locked coordinate.
   * 3. Two independent sole patches pitched up and four pitched down land at their
   *    actual box surfaces.
   * 4. An unreachable endpoint retains a large residual and the root-drop budget.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes coordinated native fitting of joint limits, separated anchors and sole height, including observable infeasibility.
   * @evidence contracts/development/testing.md#behavioral-verification Fits articulated trees and pitched sole patches under multiple constraints and checks actual floor contacts and the unreachable case.
   * @evidence contracts/development/testing.md#independent-expectations Fixed pitch, box surfaces and locked axes provide independent expectations. The unreachable endpoint retains a large residual while staying inside the root-drop budget.
   */
  test("native-coordinate target admission and geometry-derived support height", (): void => {
    const profile: P = PhysicalModelFixtures.quadrupod();
    const authored: Record<string, IAutoMovieRigidTransform> = Object.fromEntries(
      profile.segments.map(
        (
          segment: IAutoMoviePhysicalSegment,
        ): [string, IAutoMovieRigidTransform] => [
          segment.bone,
          structuredClone(segment.neutral),
        ],
      ),
    );
    authored["upper-0"]!.rotation = AutoMovieEngineQuaternion.multiply(
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(80),
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(60),
    );
    authored["upper-0"]!.position.x += 0.1;
    const before: string = JSON.stringify(authored);
    const project =
      AutoMovieEnginePhysicalSimulation.prepareProjectTargets(profile);
    const projection = requirePhysicalSimulationFixture(project(authored));
    assert.ok(
      projection.maximumTranslation > 0.05 && projection.maximumRotation > 0.01,
      "physical approximation remains observable",
    );
    inspect(projection.targets);
    const fit = AutoMovieEnginePhysics.prepareSolvePhysicalChainTarget({
      profile,
      chain: ["upper-0", "lower-0", "support-0"],
      iterations: 48,
      tolerance: 0.0001,
    })({ targets: projection.targets, goal: { x: 0.45, y: 0.08, z: 0.4 } });
    inspect(fit.targets);
    assert.deepEqual(
      JSON.stringify(authored),
      before,
      "borrowed authored placements unchanged",
    );

    // Each count lands from one pitch sign; the planner treats limbs alike, so
    // the remaining count and pitch pairs repeat the same decisions.
    for (const { count, pitch } of [
      { count: 2, pitch: 35 },
      { count: 4, pitch: -25 },
    ]) {
      const initial: Record<string, IAutoMovieRigidTransform> =
        Object.fromEntries(
          profile.segments.map(
            (
              segment: IAutoMoviePhysicalSegment,
            ): [string, IAutoMovieRigidTransform] => [
              segment.bone,
              {
                position: {
                  ...segment.neutral.position,
                  y: segment.neutral.position.y + 0.08,
                },
                rotation: segment.bone.startsWith("support-")
                  ? AutoMovieEngineQuaternion.prepareAxisAngle({
                      x: 0,
                      y: 0,
                      z: 1,
                    })(pitch)
                  : { ...segment.neutral.rotation },
              },
            ],
          ),
        );
      const targets: Record<string, IAutoMovieRigidTransform> =
        requirePhysicalSimulationFixture(project(initial)).targets;
      const pattern: IAutoMovieFootfallPattern = {
        id: "independent-box-patches",
        minimumSupports: 1,
        limbs: Array.from(
          { length: count },
          (
            _: unknown,
            index: number,
          ): IAutoMovieFootfallPattern["limbs"][number] => ({
            bone: `support-${index}`,
            chain: [`upper-${index}`, `lower-${index}`, `support-${index}`],
            contacts: [`support-${index}`],
            phase: index / count,
            duty: 0.5,
            offset: { forward: 0, left: 0 },
            stride: [{ speed: 0, length: 0.5 }],
          }),
        ),
      };
      for (const limb of pattern.limbs) {
        const shape: IAutoMoviePhysicalShape = profile.segments.find(
          (segment: IAutoMoviePhysicalSegment): boolean =>
            segment.bone === limb.bone,
        )!.shapes[0]!;
        if (shape.kind !== "box")
          throw new Error("Expected independent primitive box");
        limb.floorPoints = [-1, 1].flatMap(
          (x: number): NonNullable<typeof limb.floorPoints> =>
            [-1, 1].map(
              (z: number): NonNullable<typeof limb.floorPoints>[number] => ({
                bone: limb.bone,
                localPoint: {
                  x: x * shape.halfExtents.x,
                  y: -shape.halfExtents.y,
                  z: z * shape.halfExtents.z,
                },
              }),
            ),
        );
      }
      const goals: Record<string, IAutoMovieVector3> = Object.fromEntries(
        pattern.limbs.map(
          (
            limb: IAutoMovieFootfallPattern["limbs"][number],
          ): [string, IAutoMovieVector3] => [
            limb.bone,
            {
              ...targets[limb.bone]!.position,
              x: targets[limb.bone]!.position.x + 0.06,
            },
          ],
        ),
      );
      const result = requirePhysicalSimulationFixture(
        AutoMovieEnginePhysics.preparePlanPhysicalFloorSupportTargets({
          profile,
          pattern,
          floor: 0,
          maximumRootDrop: 0.2,
          passes: 12,
          iterations: 48,
          tolerance: 0.0001,
        })({
          targets,
          goals,
          planted: pattern.limbs.map(
            (limb: IAutoMovieFootfallPattern["limbs"][number]): string =>
              limb.bone,
          ),
        }));
      inspect(result.targets);
      for (const limb of pattern.limbs) {
        const segment: IAutoMoviePhysicalSegment = profile.segments.find(
          (candidate: IAutoMoviePhysicalSegment): boolean =>
            candidate.bone === limb.bone,
        )!;
        const minimum: number = Math.min(
          ...segment.shapes.map(
            (shape: IAutoMoviePhysicalShape): number =>
              AutoMovieEnginePhysics.preparePhysicalShapeBounds(shape)(
                result.targets[limb.bone]!,
              ).min.y,
          ),
        );
        assert.ok(
          Math.abs(minimum) < 0.002 &&
            Math.abs(
              result.targets[limb.bone]!.position.x - goals[limb.bone]!.x,
            ) < 0.002,
          `${count} supports at ${pitch} degrees: floor and horizontal goal ${limb.bone}`,
        );
        for (const witness of limb.floorPoints!) {
          const surface: IAutoMovieVector3 = AutoMovieEngineVector3.add(
            result.targets[limb.bone]!.position,
            AutoMovieEngineQuaternion.rotateVector(
              result.targets[limb.bone]!.rotation,
              witness.localPoint,
            ),
          );
          assert.ok(
            Math.abs(surface.y) < 0.002,
            "the complete planted face reaches its plane",
          );
        }
      }
      // Unreachable and free endpoints are count-independent; read them once.
      if (count !== 4) continue;
      const unreachable = requirePhysicalSimulationFixture(
        AutoMovieEnginePhysics.preparePlanPhysicalFloorSupportTargets({
          profile,
          pattern,
          floor: 0,
          maximumRootDrop: 0.05,
          passes: 2,
          iterations: 12,
          tolerance: 0.0001,
        })({
          targets,
          goals: { ...goals, "support-0": { x: 100, y: 0.05, z: 0 } },
          planted: ["support-0"],
        }));
      assert.ok(
        unreachable.residuals["support-0"]! > 90 && unreachable.rootDrop <= 0.05,
        "unreachable intent stays explicit",
      );
      const free = requirePhysicalSimulationFixture(AutoMovieEnginePhysicalFloorChainTarget.prepareSolve({
        profile,
        chain: pattern.limbs[0]!.chain,
        contacts: ["support-0"],
        iterations: 48,
        tolerance: 0.0001,
      })({
        targets,
        goal: { x: 0.4, y: 0.2, z: 0.3 },
        endpointHeight: 0.2,
        floor: 0,
      }));
      inspect(free.targets);
      assert.ok(
        free.residual < 0.002,
        "free endpoint height and physical floor are jointly fitted",
      );
    }

    /**
     * Independently measure all anchors and native coordinates after each
     * operation.
     */
    function inspect(targets: Record<string, IAutoMovieRigidTransform>): void {
      const failures: string[] = [];
      for (const joint of profile.joints) {
        const parent: IAutoMovieRigidTransform = targets[joint.parent]!;
        const child: IAutoMovieRigidTransform = targets[joint.child]!;
        const a: IAutoMovieVector3 = AutoMovieEngineVector3.add(
          parent.position,
          AutoMovieEngineQuaternion.rotateVector(
            parent.rotation,
            joint.parentFrame.position,
          ),
        );
        const b: IAutoMovieVector3 = AutoMovieEngineVector3.add(
          child.position,
          AutoMovieEngineQuaternion.rotateVector(
            child.rotation,
            joint.childFrame.position,
          ),
        );
        if (
          AutoMovieEngineVector3.length(AutoMovieEngineVector3.subtract(a, b)) > PhysicalTolerance.ACCUMULATED
        )
          failures.push(`${joint.id}: anchor`);
        if (
          AutoMovieEnginePhysics.prepareMeasurePhysicalJointLimits(joint)(
            parent,
            child,
          ).some(
            (coordinate): boolean =>
              coordinate.violation > PhysicalTolerance.ACCUMULATED,
          )
        )
          failures.push(`${joint.id}: angular coordinates`);
      }
      assert.deepEqual(failures, [], "admitted full tree");
    }
  });
});

describe("AutoMovieEnginePhysics.preparePlanPhysicalContactTargets", (): void => {
  test("an invalid linearization preserves the last measured articulated pose", () => {
    const profile = PhysicalPointFixtures.profile();
    const targets: Record<string, IAutoMovieRigidTransform> = Object.create(null);
    for (const segment of profile.segments)
      targets[segment.bone] = structuredClone(segment.neutral);
    const solve = AutoMovieEnginePhysics.prepareSolvePhysicalArticulationTargets({
      profile, bones: ["carrier"],
    });
    let measured: Readonly<Record<string, IAutoMovieRigidTransform>> | undefined;
    const result = solve({
      targets, iterations: 24, tolerance: 0.001,
      measure: (poses) => {
        measured = poses;
        return [0.5];
      },
      linearize: () => () => [0.5, 0.25],
    });
    assert(!result.success);
    assert(result.value !== null);
    assert.equal(result.value.residual, 0.5);
    assert.equal(result.value.targets, measured);
    assert.equal(result.errors[0]!.path, "$input.linearize");
    assert.equal(result.errors[0]!.value, 2);
  });

  /**
   * Explicit relationship budgets bound the actual simultaneous geometry
   * consumer.
   *
   * Scenarios:
   *
   * 1. The default 16 cap refuses 17 relationships; an explicit 17 cap admits them
   *    through the shared fitter and a real actuated one-joint branch.
   * 2. Zero and over 256 declarations refuse; 256 relationships admit and 257
   *    refuse.
   * 3. Independently counted floor/self/contact rows admit 1024 and refuse 1025
   *    before native allocation.
   * 4. A 65-leaf analytic star admits 64 active coordinates, refuses 65 and ignores
   *    a zero-weight collider relationship.
   * 5. One point bound on the remaining leaf combines with 64 collider chains to
   *    exceed the same coordinate budget; removing it restores admission.
   * 6. Twenty-four independent joints declare 72 axes but admit 48 or 64 active
   *    coordinates; 65 active coordinates refuse while 25 floor and 276 self-pair
   *    rows stay below their separate budget.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Identifies the independently enforced relationship, geometry row and active-coordinate budgets including motion on sparse axes.
   * @evidence contracts/development/testing.md#behavioral-verification Submits typed relationships to the real fitter with default and explicit caps, exercises the geometry row boundary and adds point bounds to 64 active collider chains.
   * @evidence contracts/development/testing.md#independent-expectations Counted fixtures distinguish 16/17 relationships, 256/257 absolute cap, 1024/1025 rows and 64/65 active coordinates. An inactive relationship consumes no coordinate.
   */
  test("explicit relationship budgets bound the actual simultaneous geometry consumer", async (): Promise<void> => {
    const profile: P = PhysicalModelFixtures.quadrupod();
    const receiver: P = PhysicalFixtures.sphere();
    const geometry: IAutoMoviePreparePhysicalGeometry.IQueries =
      await Geometry.prepare();
    /**
     * Independent separation rows exercise the real variable-row consumer without
     * introducing a body-name rule.
     */
    function bindings(
      count: number,
      kind: Binding["kind"] = "separate",
      own: P = profile,
    ): Binding[] {
      return Array.from(
        { length: count },
        (_: unknown, index: number): Binding => ({
          id: `relationship-${index}`,
          kind,
          chain: ["upper-0"],
          source: {
            bone: "upper-0",
            shape: own.segments.find(
              (segment: IAutoMoviePhysicalSegment): boolean =>
                segment.bone === "upper-0",
            )!.shapes[0]!.id,
          },
          target: { body: "receiver", bone: "root", shape: "surface" },
          weight: 1,
          compression: 0,
          iterations: 1,
          tolerance: 0.0001,
        }),
      );
    }
    const input: IAutoMoviePhysicalSimulationInput.IInput =
      PhysicalFixtures.input(
        [
          PhysicalFixtures.body("assembly", profile, 1 / 120),
          PhysicalFixtures.body("receiver", receiver, 1 / 120),
        ],
        1 / 120,
      );
    const source: IAutoMoviePhysicalSimulationInput.IBody = input.bodies[0]!;
    source.targets[0]!.bindings = bindings(17);
    const insufficient = Simulation.identity(input);
    assert(!insufficient.success);
    assert.equal(insufficient.errors[0]!.kind, "budget");
    assert.equal(insufficient.errors[0]!.value, 17);
    source.maximumBindings = 17;
    assert(Simulation.identity(input).success);
    const fitted = requirePhysicalSimulationFixture(AutoMovieEnginePhysics.preparePlanPhysicalContactTargets({
      body: source.id,
      profiles: { assembly: profile, receiver },
      geometry,
      floor: -10,
    })({
      targets: source.targets[0]!.segments,
      actual: {
        assembly: source.targets[0]!.segments,
        receiver: input.bodies[1]!.targets[0]!.segments,
      },
      bindings: source.targets[0]!.bindings,
    }));
    assert.equal(Object.keys(fitted.residuals).length, 17);
    assert.ok(
      Object.values(fitted.residuals).every(
        (value: number): boolean => value === 0,
      ),
    );
    for (const invalid of [0, 257]) {
      source.maximumBindings = invalid;
      const report = Simulation.identity(input);
      assert(!report.success);
      assert.equal(report.errors[0]!.kind, "budget");
      assert.equal(report.errors[0]!.value, invalid);
    }
    source.maximumBindings = 256;
    source.targets[0]!.bindings = bindings(256);
    assert(Simulation.identity(input).success);
    source.targets[0]!.bindings = bindings(257);
    const tooMany = Simulation.identity(input);
    assert(!tooMany.success);
    assert.equal(tooMany.errors[0]!.kind, "budget");
    assert.equal(tooMany.errors[0]!.value, 257);
    const compound: P = structuredClone(profile);
    for (const segment of compound.segments)
      segment.shapes = Array.from(
        { length: 3 },
        (_: unknown, index: number): IAutoMoviePhysicalShape => ({
          ...structuredClone(segment.shapes[0]!),
          id: `${segment.shapes[0]!.id}-${index}`,
        }),
      );
    const bounded: IAutoMoviePhysicalSimulationInput.IInput =
      PhysicalFixtures.input(
        [
          PhysicalFixtures.body("assembly", compound, 1 / 120),
          PhysicalFixtures.body("receiver", receiver, 1 / 120),
        ],
        1 / 120,
      );
    const body: IAutoMoviePhysicalSimulationInput.IBody = bounded.bodies[0]!;
    body.selfAvoidance = { iterations: 1, tolerance: 0.0001 };
    body.maximumBindings = 256;
    // 39 floor rows + 594 enabled shape-pair rows + 130*3 contact rows + one separation =1024.
    body.targets[0]!.bindings = [
      ...bindings(130, "contact", compound),
      { ...bindings(1, "separate", compound)[0]!, id: "last-separation" },
    ];
    assert(Simulation.identity(bounded).success);
    body.targets[0]!.bindings.push({
      ...bindings(1, "separate", compound)[0]!,
      id: "over-residual-budget",
    });
    const rowBudget = Simulation.identity(bounded);
    assert(!rowBudget.success);
    assert.equal(rowBudget.errors[0]!.kind, "budget");
    assert.match(rowBudget.errors[0]!.expected, /residual rows/);
    const root: IAutoMoviePhysicalSegment = structuredClone(
      PhysicalFixtures.sphere(0.01).segments[0]!,
    );
    const leaves: IAutoMoviePhysicalSegment[] = Array.from(
      { length: 65 },
      (_: unknown, index: number): IAutoMoviePhysicalSegment => {
        const segment: IAutoMoviePhysicalSegment = structuredClone(root);
        segment.bone = `leaf-${index}`;
        const angle: number = (2 * Math.PI * index) / 65;
        segment.neutral.position = {
          x: 2 * Math.cos(angle),
          y: 1,
          z: 2 * Math.sin(angle),
        };
        return segment;
      },
    );
    const star: P = {
      id: "one-axis-star",
      mass: 66,
      centerOfMass: {
        x:
          leaves.reduce(
            (sum: number, segment: IAutoMoviePhysicalSegment): number =>
              sum + segment.neutral.position.x,
            0,
          ) / 66,
        y: 1,
        z:
          leaves.reduce(
            (sum: number, segment: IAutoMoviePhysicalSegment): number =>
              sum + segment.neutral.position.z,
            0,
          ) / 66,
      },
      provenance:
        "One root and 65 disjoint unit-mass spheres on independent one-axis joints; coordinate admission fixture",
      materials: structuredClone(receiver.materials),
      segments: [root, ...leaves],
      joints: leaves.map(
        (segment: IAutoMoviePhysicalSegment): IAutoMoviePhysicalJoint => ({
          id: segment.bone,
          parent: root.bone,
          child: segment.bone,
          parentFrame: {
            position: {
              x: segment.neutral.position.x,
              y: 0,
              z: segment.neutral.position.z,
            },
            rotation: root.neutral.rotation,
          },
          childFrame: {
            position: { x: 0, y: 0, z: 0 },
            rotation: root.neutral.rotation,
          },
          axes: [
            {
              axis: "x",
              minimum: -1,
              maximum: 1,
              stiffness: 1,
              damping: 0.1,
              maximumTorque: 1,
              channel: `${segment.bone}.hinge`,
            },
          ],
        }),
      ),
    };
    const coordinates: IAutoMoviePhysicalSimulationInput.IInput =
      PhysicalFixtures.input(
        [
          PhysicalFixtures.body("star", star, 1 / 120),
          PhysicalFixtures.body("receiver", receiver, 1 / 120),
        ],
        1 / 120,
      );
    const selected: IAutoMoviePhysicalSimulationInput.IBody =
      coordinates.bodies[0]!;
    selected.maximumBindings = 65;
    const independent: Binding[] = leaves.map(
      (segment: IAutoMoviePhysicalSegment, index: number): Binding => ({
        id: `independent-${index}`,
        kind: "separate",
        chain: [segment.bone],
        source: { bone: segment.bone, shape: segment.shapes[0]!.id },
        target: { body: "receiver", bone: "root", shape: "surface" },
        weight: 1,
        compression: 0,
        iterations: 1,
        tolerance: 0.0001,
      }),
    );
    selected.targets[0]!.bindings = independent.slice(0, 64);
    assert(Simulation.identity(coordinates).success);
    selected.targets[0]!.bindings = independent;
    const movementBudget = Simulation.identity(coordinates);
    assert(!movementBudget.success);
    assert.equal(movementBudget.errors[0]!.kind, "budget");
    assert.match(movementBudget.errors[0]!.expected, /free coordinates/);
    selected.targets[0]!.bindings[64]!.weight = 0;
    assert(Simulation.identity(coordinates).success);
    selected.maximumBindings = 256;
    selected.targets[0]!.bindings = independent.slice(0, 64);
    assert(Simulation.identity(coordinates).success);
    selected.targets[0]!.pointBounds = [
      {
        id: "independent-point-65",
        chain: [leaves[64]!.bone],
        source: { bone: leaves[64]!.bone, localPoint: { x: 0, y: 0.01, z: 0 } },
        reference: {
          body: "receiver",
          bone: "root",
          localPoint: { x: 0, y: 0, z: 0 },
        },
        axis: { x: 0, y: 0, z: 1 },
        minimum: 0,
        iterations: 1,
        tolerance: 0.0001,
      },
    ];
    const pointBudget = Simulation.identity(coordinates);
    assert(!pointBudget.success);
    assert.equal(pointBudget.errors[0]!.kind, "budget");
    assert.match(pointBudget.errors[0]!.expected, /free coordinates/);
    selected.targets[0]!.pointBounds = [];
    assert(Simulation.identity(coordinates).success);
    for (const active of [48, 64, 65]) {
      const branches: IAutoMoviePhysicalSegment[] = structuredClone(
        leaves.slice(0, 24),
      );
      const compact: P = {
        ...structuredClone(star),
        id: `locked-axis-star-${active}`,
        provenance:
          "One root and 24 disjoint unit-mass spheres, with 72 declared joint axes and an independently selected active-coordinate population",
        mass: 25,
        centerOfMass: {
          x:
            branches.reduce(
              (sum: number, segment: IAutoMoviePhysicalSegment): number =>
                sum + segment.neutral.position.x,
              0,
            ) / 25,
          y: 1,
          z:
            branches.reduce(
              (sum: number, segment: IAutoMoviePhysicalSegment): number =>
                sum + segment.neutral.position.z,
              0,
            ) / 25,
        },
        segments: [structuredClone(root), ...branches],
        joints: star.joints.slice(0, 24).map(
          (
            joint: IAutoMoviePhysicalJoint,
            index: number,
          ): IAutoMoviePhysicalJoint => ({
            ...structuredClone(joint),
            axes: (["x", "y", "z"] as const).map(
              (
                axis: IAutoMoviePhysicalJointAxis["axis"],
                coordinate: number,
              ): IAutoMoviePhysicalJointAxis => ({
                ...joint.axes[0]!,
                axis,
                minimum: index * 3 + coordinate < active ? -1 : 0,
                maximum: index * 3 + coordinate < active ? 1 : 0,
                channel: `${joint.id}.${axis}`,
              }),
            ),
          }),
        ),
      };
      const admitted: IAutoMoviePhysicalSimulationInput.IInput =
        PhysicalFixtures.input(
          [PhysicalFixtures.body("locked-star", compact, 1 / 120)],
          1 / 120,
        );
      admitted.bodies[0]!.selfAvoidance = { iterations: 1, tolerance: 0.0001 };

      // Adjacent root/leaf pairs are excluded: 25 floor rows + 24*23/2 self rows = 301.
      const result = Simulation.identity(admitted);
      if (active <= 64) assert(result.success);
      else {
        assert(!result.success);
        assert.equal(result.errors[0]!.kind, "budget");
      }
    }
  });
});

describe("AutoMovieEnginePhysics.preparePhysicalContactSupportGoals", (): void => {
  /**
   * Native coupled fitting retains original support intent and the correct
   * optional plane authority.
   *
   * Scenarios:
   *
   * 1. Stationary primitive patches carry their declared geometry and original
   *    endpoint XYZ, including accepted recovery offsets.
   * 2. Reserved, moving and stationary elevated endpoints keep their path without
   *    claiming planted contact.
   * 3. Independent policies on the same bone retain different local endpoints; no
   *    fitted output is rebound as a goal.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Identifies when a stationary support declares a plane, how original local endpoints are retained, and how recovery translation adjusts them.
   * @evidence contracts/development/testing.md#behavioral-verification Builds goals for planted, reserved, moving and elevated endpoints and fits distinct policies on one bone.
   * @evidence contracts/development/testing.md#independent-expectations Authored endpoint and accepted translation determine the final goal independently of the fitted pose. The unplanted cases retain their path without gaining a plane.
   */
  test("native coupled fitting retains original support intent and the correct optional plane authority", (): void => {
    const profile: IAutoMoviePhysicalProfile = PhysicalModelFixtures.quadrupod();
    const rate: number = 120;
    const time: number = 1 / rate;
    const floor: number = 0;
    const tolerance: number = 0.0001;
    const body: IAutoMoviePhysicalSimulationInput.IBody =
      PhysicalSupportFixtures.body(profile, time);
    const pattern: NonNullable<
      IAutoMoviePhysicalSimulationInput.IBody["balance"]
    >["pattern"] = body.balance!.pattern;
    const limb: (typeof pattern.limbs)[number] = pattern.limbs[0]!;
    const state: IAutoMoviePhysicalRecoveryState = {
      last: "supported",
      steps: [],
      offsets: { [limb.bone]: { x: 0.02, y: 0, z: 0 } },
    };
    const target: IAutoMoviePhysicalSimulationInput.ITarget = body.targets[1]!;
    const original: string = JSON.stringify({ body, state });
    const goalsOf = AutoMovieEnginePhysics.preparePhysicalContactSupportGoals(
      body,
      floor,
      tolerance,
      rate,
    );
    const initial = goalsOf(target, time, 1, state);
    const atLimb = (goal: (typeof initial)[number]): boolean =>
      goal.bone === limb.bone;
    const selected = initial.find(atLimb)!;
    // The quadrupod's planted endpoint is the authored bone origin.
    const point: IAutoMovieVector3 = target.segments[limb.bone]!.position;
    const planted: IAutoMovieVector3 = { ...point, x: point.x + 0.02 };
    assert.ok(
      vclose(selected.point, planted) &&
        selected.patch !== undefined &&
        selected.patch.contacts.includes(limb.bone),
      "original endpoint plus accepted translation survives coupled fitting",
    );
    assert.equal(JSON.stringify({ body, state }), original);

    target.unavailableSupports = [limb.bone];
    const reserved = goalsOf(target, time, 1, state).find(atLimb)!;
    assert.equal(reserved.patch, undefined);
    assert.ok(vclose(reserved.point, planted), "reserved endpoint retains XYZ");

    target.unavailableSupports = [];
    const previous = body.targets[0]!.segments[limb.bone]!;
    const current = target.segments[limb.bone]!;
    const elevated: IAutoMovieVector3 = { ...planted, y: planted.y + 0.1 };
    previous.position.y += 0.1;
    const moving = goalsOf(target, time, 1, state).find(atLimb)!;
    assert.equal(moving.patch, undefined);
    assert.ok(
      vclose(moving.point, planted),
      "moving endpoint arriving at the plane retains XYZ",
    );
    current.position.y += 0.1;
    const stationary = goalsOf(target, time, 1, state).find(atLimb)!;
    assert.equal(stationary.patch, undefined);
    assert.ok(
      vclose(stationary.point, elevated),
      "stationary elevated endpoint retains XYZ",
    );
    assert.ok(vclose(selected.point, planted), "earlier goal retains XYZ");
    previous.position.y -= 0.1;
    current.position.y -= 0.1;

    const tracked: IAutoMoviePhysicalSimulationInput.IBody = {
      ...body,
      supportTracking: {
        pattern: {
          ...pattern,
          limbs: [{ ...limb, localPoint: { x: 0.005, y: 0, z: 0 } }],
        },
        stiffness: 1,
        damping: 1,
        maximumForce: 1,
      },
    };
    target.supportStrength = { [limb.bone]: 1 };
    const trackedGoalsOf =
      AutoMovieEnginePhysics.preparePhysicalContactSupportGoals(
        tracked,
        floor,
        tolerance,
        rate,
      );
    const independent = trackedGoalsOf(target, time, 1, state).filter(atLimb);
    assert.ok(
      independent.length === 2 &&
        vclose(independent[0]!.point, planted) &&
        vclose(independent[1]!.point, {
          ...planted,
          x: planted.x + 0.005,
        }),
      "independent local endpoint policies are not conflated",
    );
  });
});

describe("AutoMovieEnginePhysics.preparePhysicalContactSupportRows", (): void => {
  /**
   * A real spherical patch preserves the original XYZ endpoint and its actual
   * plane witnesses.
   *
   * Scenarios:
   *
   * 1. A touching primitive has zero endpoint and plane errors; lowering it retains
   *    the original unmet XYZ goal alongside witness and complete-patch
   *    penetration rows.
   * 2. Raising the patch keeps its planted witness equality even when nonpenetration
   *    is satisfied, while a patch without witnesses retains its complete-surface
   *    plane equality.
   * 3. Invalid endpoint or patch declarations refuse without mutating the borrowed
   *    profile, goals or poses.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Explains separate XYZ, witness and whole-patch plane residuals, including nonpenetrating but unplanted geometry and invalid declarations.
   * @evidence contracts/development/testing.md#behavioral-verification Builds rows for touching, lowered and raised spherical patches with and without witnesses, then tries malformed endpoint and patch inputs.
   * @evidence contracts/development/testing.md#independent-expectations Original geometry gives zero at contact and a decimetre mismatch when lowered. A raised patch still owes the planted equality, and witness-free contact retains a surface equality.
   */
  test("a real spherical patch preserves the original XYZ endpoint and its actual plane witnesses", async (): Promise<void> => {
    const profile: IAutoMoviePhysicalProfile = PhysicalFixtures.sphere(0.1);
    const geometry: IAutoMoviePreparePhysicalGeometry.IQueries =
      await AutoMovieEnginePhysicalGeometry.prepare();
    const targets: Record<string, IAutoMovieRigidTransform> = {
      root: structuredClone(profile.segments[0]!.neutral),
    };
    const support: IAutoMoviePhysicalContactSupportRows.ISupport = {
      bone: "root",
      localPoint: { x: 0, y: -0.1, z: 0 },
      point: { x: 0, y: 0.9, z: 0 },
      patch: {
        contacts: ["root"],
        floorPoints: [{ bone: "root", localPoint: { x: 0, y: -0.1, z: 0 } }],
        floor: 0.9,
      },
    };
    const before: string = JSON.stringify({ profile, support, targets });
    const rowsOf = AutoMovieEnginePhysics.preparePhysicalContactSupportRows({
      profile,
      body: "primitive",
      geometry,
      floor: -10,
    });
    const measure = rowsOf([support])[1]!.measure;
    const initial: number[] = measure(targets);
    assert.ok(
      initial.length === 5 &&
        initial.every((value: number): boolean => nclose(value, 0, 0)),
      "touching endpoint and explicit patch have zero residuals",
    );
    const lowered: Record<string, IAutoMovieRigidTransform> =
      structuredClone(targets);
    lowered.root!.position.y -= 0.1;
    const measured: number[] = measure(lowered);
    assert.equal(
      measured.length,
      5,
      "XYZ plus the actual witness and complete-patch lower bound",
    );
    for (const index of [1, 3, 4])
      assert.ok(
        nclose(measured[index]!, -0.1, PhysicalTolerance.ROUNDING),
        "original endpoint and each plane row retain the missing decimetre " +
          index,
      );
    const raised: Record<string, IAutoMovieRigidTransform> =
      structuredClone(targets);
    raised.root!.position.y += 0.1;
    const floating: number[] = measure(raised);
    assert.ok(
      nclose(floating[1]!, 0.1, PhysicalTolerance.ROUNDING) &&
        nclose(floating[3]!, 0.1, PhysicalTolerance.ROUNDING),
      "floating original endpoint and planted witness retain their errors",
    );
    assert.ok(
      nclose(floating[4]!, 0, 0),
      "nonpenetration cannot substitute for the planted witness equality",
    );
    const complete: IAutoMoviePhysicalContactSupportRows.ISupport = {
      ...support,
      patch: { contacts: ["root"], floor: 0.9 },
    };
    const withoutWitness: number[] = rowsOf([complete])[1]!.measure(raised);
    assert.equal(withoutWitness.length, 4);
    assert.ok(
      nclose(withoutWitness[3]!, 0.1, PhysicalTolerance.ROUNDING),
      "a witness-free patch retains complete-surface plane equality",
    );
    assert.equal(JSON.stringify({ profile, support, targets }), before);
    for (const invalid of [
      { ...support, bone: "missing" },
      { ...support, patch: { contacts: ["missing"], floor: 0.9 } },
      {
        ...support,
        patch: {
          contacts: ["root"],
          floorPoints: [{ bone: "missing", localPoint: { x: 0, y: 0, z: 0 } }],
          floor: 0.9,
        },
      },
    ]) {
      const borrowed: string = JSON.stringify({ profile, invalid, targets });
      assert.throws(
        (): IAutoMovieLinearizePhysicalTargetRows.IRows[] => rowsOf([invalid]),
        /support patch/,
      );
      assert.equal(JSON.stringify({ profile, invalid, targets }), borrowed);
    }
  });
});

describe("AutoMovieEnginePhysics.preparePhysicalGravityTorques", (): void => {
  /**
   * Actual posed subtree mass supplies gravitational feed-forward in the motor's
   * frame.
   *
   * Scenarios:
   *
   * 1. A one-kilogram link COM at half a metre plus a two-kilogram payload at one
   *    metre require 24.525 Nm.
   * 2. A 90 degree frame rotation maps that moment onto the declared local z axis.
   * 3. The fixed distal attachment contributes to its ancestor without a separate
   *    actuator.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Documents posed subtree gravity in the motor frame, including force application and load from a fixed distal carrier.
   * @evidence contracts/development/testing.md#behavioral-verification Computes feed-forward for a link with payload in a rotated joint frame and reads both local torque and root counter-moment.
   * @evidence contracts/development/testing.md#independent-expectations The 1 kg at 0.5 m and 2 kg at 1 m give 24.525 N·m. The 90-degree frame maps that moment to the declared motor axis.
   */
  test("actual posed subtree mass supplies gravitational feed-forward in the motor's frame", async (): Promise<void> => {
    const profile: P = PhysicalFixtures.sphere();
    const root: IAutoMoviePhysicalSegment = profile.segments[0]!;
    root.neutral.position = { x: 0, y: 0, z: 0 };
    const link: IAutoMoviePhysicalSegment = structuredClone(root);
    link.bone = "link";
    link.neutral.rotation = { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 };
    link.centerOfMass = { x: 0.5, y: 0, z: 0 };
    const payload: IAutoMoviePhysicalSegment = structuredClone(root);
    payload.bone = "payload";
    payload.mass = 2;
    payload.neutral.position.z = -1;
    profile.segments.push(link, payload);
    profile.mass = 4;
    profile.centerOfMass = { x: 0, y: 0, z: -0.625 };
    const identity: IAutoMovieRigidTransform = {
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    };
    const hinge: IAutoMoviePhysicalJoint = {
      id: "hinge",
      parent: "root",
      child: "link",
      parentFrame: { ...identity, rotation: link.neutral.rotation },
      childFrame: identity,
      axes: [],
    };
    const attachment: IAutoMoviePhysicalJoint = {
      id: "attachment",
      parent: "link",
      child: "payload",
      parentFrame: {
        position: { x: 1, y: 0, z: 0 },
        rotation: { x: 0, y: -Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
      },
      childFrame: identity,
      axes: [],
    };
    profile.joints = [hinge, attachment];
    const world: AutoMovieEngineXpbdWorld = new AutoMovieEngineXpbdWorld({
      x: 0,
      y: 0,
      z: 0,
    });
    const segments = profile.segments.map((segment) => {
      const body = world.createBody(true, segment.neutral);
      body.setMass(
        segment.mass,
        segment.centerOfMass,
        segment.inertia,
        segment.inertiaRotation,
      );
      return body;
    });
    const torques = AutoMovieEnginePhysics.preparePhysicalGravityTorques(
      profile,
      [1, 0],
      [
        { parent: 0, child: 1 },
        { parent: 1, child: 2 },
      ],
      { x: 0, y: -9.81, z: 0 },
    )(segments);
    const actual = torques.joints[0]!;
    assert.ok(
      Math.abs(actual.z - 24.525) < TORQUE &&
        Math.hypot(actual.x, actual.y) < TORQUE,
      "rotated downstream mass moment",
    );
    assert.ok(
      Math.abs(torques.root.x - 24.525) < TORQUE &&
        Math.hypot(torques.root.y, torques.root.z) < TORQUE,
      "root counter-moment uses its actual force application point",
    );
    const distal = torques.joints[1]!;
    assert.ok(
      Math.hypot(distal.x, distal.y, distal.z) < PhysicalTolerance.CONVERGED,
      "payload lies at its own attachment pivot",
    );
  });
});

describe("AutoMovieEnginePhysics.hullMass", (): void => {
  /**
   * Producer-owned hull reflection preserves actual support geometry and winding
   * while fresh output edited before first use receives ordinary admission.
   *
   * Scenarios:
   *
   * 1. An asymmetric2x3x4 cuboid with one coplanar face point and one interior point
   *    reflects from X=[1,3] to[-3,-1]. Its six outward planes, eight corners,
   *    centroid(-2,0.5,4), positive volume24 and unit-mass moments (13,20,25)/12
   *    follow closed forms.
   * 2. Every outward loop supports all input points and has positive winding.
   *    Repeated reflection owns fresh arrays/vectors and leaves the source
   *    unchanged; no hull result supplies expected reflected coordinates.
   * 3. Doubling reflected X coordinates before the first hull read creates a
   *    genuine4x3x4 cuboid with volume48 and centroid(-4,0.5,4). A provenance
   *    shortcut must decline this changed geometry rather than reuse old planes.
   * 4. A flat rectangle stays volumeless after reflection and mass admission still
   *    refuses instead of manufacturing a closed solid.
   * 5. Mutating a source vertex after reflection but before the first hull read
   *    cannot move the already returned independent reflected geometry.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Explains reflected hull winding, source and output ownership, and admission after either side changes.
   * @evidence contracts/development/testing.md#behavioral-verification Builds exact reflected cuboids, edits an unread result and an independent source, and attempts mass admission on a reflected flat rectangle.
   * @evidence contracts/development/testing.md#independent-expectations Independent planes and the 2 × 3 × 4 dimensions give volume 24 and moments (13, 20, 25)/12. Doubling the reflected x extent gives volume 48 and centroid x = -4.
   */
  test("producer-owned hull reflection preserves actual support geometry and winding while fresh output edited before first use receives ordinary admission", (): void => {
    const source: IAutoMovieVector3[] = [];
    for (const x of [1, 3])
      for (const y of [-1, 2]) for (const z of [2, 6]) source.push({ x, y, z });
    source.push({ x: 1, y: 0.5, z: 4 }, { x: 2, y: 0.5, z: 4 });
    const original: IAutoMovieVector3[] = source.map(
      (point: IAutoMovieVector3): IAutoMovieVector3 => ({ ...point }),
    );
    const reflected: IAutoMovieVector3[] = AutoMovieEnginePhysicalHullFaces.mirrorX(source);
    const another: IAutoMovieVector3[] = AutoMovieEnginePhysicalHullFaces.mirrorX(source);
    assert.ok(
      reflected !== source &&
        reflected !== another &&
        reflected.length === source.length &&
        reflected.every(
          (point: IAutoMovieVector3, i: number): boolean =>
            point !== source[i] &&
            point !== another[i] &&
            vclose(
              point,
              { x: -original[i]!.x, y: original[i]!.y, z: original[i]!.z },
              0,
            ) &&
            vclose(source[i]!, original[i]!, 0),
        ),
      "reflection owns fresh coordinates while preserving source geometry",
    );
    const hull: IAutoMoviePhysicalHullFaces.IHull = AutoMovieEnginePhysicalHullFaces.build(reflected);
    assert.ok(
      hull.faces.length === 6 &&
        hull.vertices.length === 8 &&
        vclose(
          hull.centre,
          { x: -2, y: 0.5, z: 4 },
          PhysicalTolerance.ROUNDING,
        ) &&
        nclose(hull.radius, Math.sqrt(7.25), PhysicalTolerance.ROUNDING) &&
        nclose(hull.depth, 1, PhysicalTolerance.ROUNDING) &&
        nclose(hull.buried, 1, PhysicalTolerance.ROUNDING),
      "reflected cuboid has its analytic topology and radii",
    );
    const expected: readonly (readonly [IAutoMovieVector3, number])[] = [
      [{ x: 1, y: 0, z: 0 }, -1],
      [{ x: -1, y: 0, z: 0 }, 3],
      [{ x: 0, y: 1, z: 0 }, 2],
      [{ x: 0, y: -1, z: 0 }, 1],
      [{ x: 0, y: 0, z: 1 }, 6],
      [{ x: 0, y: 0, z: -1 }, -2],
    ];
    for (const [normal, distance] of expected)
      assert.ok(
        hull.faces.filter(
          (face: IAutoMoviePhysicalHullFaces.IFace): boolean =>
            vclose(face.normal, normal, PhysicalTolerance.ROUNDING) &&
            nclose(face.offset, distance, PhysicalTolerance.ROUNDING),
        ).length === 1,
        "each independently stated outward support plane exists exactly once",
      );
    for (const face of hull.faces) {
      const a: IAutoMovieVector3 = face.loop[0]!;
      const b: IAutoMovieVector3 = face.loop[1]!;
      const c: IAutoMovieVector3 = face.loop[2]!;
      const ab: IAutoMovieVector3 = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
      const bc: IAutoMovieVector3 = { x: c.x - b.x, y: c.y - b.y, z: c.z - b.z };
      const orientation: number =
        (ab.y * bc.z - ab.z * bc.y) * face.normal.x +
        (ab.z * bc.x - ab.x * bc.z) * face.normal.y +
        (ab.x * bc.y - ab.y * bc.x) * face.normal.z;
      assert.ok(
        face.loop.length === 4 &&
          orientation > 0 &&
          face.loop.every((point: IAutoMovieVector3): boolean =>
            reflected.includes(point),
          ) &&
          reflected.every(
            (point: IAutoMovieVector3): boolean =>
              face.normal.x * point.x +
                face.normal.y * point.y +
                face.normal.z * point.z <=
              face.offset + PhysicalTolerance.ROUNDING,
          ),
        "actual reflected loops retain outward winding and full support",
      );
    }
    mass(
      reflected,
      24,
      { x: -2, y: 0.5, z: 4 },
      { x: 13 / 12, y: 20 / 12, z: 25 / 12 },
    );

    for (const point of another) point.x *= 2;
    const edited: IAutoMoviePhysicalHullFaces.IHull = AutoMovieEnginePhysicalHullFaces.build(another);
    assert.ok(
      edited.faces.length === 6 &&
        edited.vertices.length === 8 &&
        vclose(
          edited.centre,
          { x: -4, y: 0.5, z: 4 },
          PhysicalTolerance.ROUNDING,
        ) &&
        nclose(edited.depth, 1.5, PhysicalTolerance.ROUNDING),
      "changed issued coordinates receive their actual new hull",
    );
    mass(
      another,
      48,
      { x: -4, y: 0.5, z: 4 },
      { x: 25 / 12, y: 25 / 12, z: 32 / 12 },
    );
    const restored: IAutoMovieVector3[] = AutoMovieEnginePhysicalHullFaces.mirrorX(source);
    mass(
      restored,
      24,
      { x: -2, y: 0.5, z: 4 },
      { x: 13 / 12, y: 20 / 12, z: 25 / 12 },
    );
    assert.ok(
      source.every((point: IAutoMovieVector3, i: number): boolean =>
        vclose(point, original[i]!, 0),
      ),
      "edited reflected output never changes the source's next reflection",
    );
    const changedSource: IAutoMovieVector3[] = original.map(
      (point: IAutoMovieVector3): IAutoMovieVector3 => ({ ...point }),
    );
    const independent: IAutoMovieVector3[] = AutoMovieEnginePhysicalHullFaces.mirrorX(changedSource);
    changedSource[0]!.x = -100;
    assert.ok(
      independent.every((point: IAutoMovieVector3, i: number): boolean =>
        vclose(
          point,
          { x: -original[i]!.x, y: original[i]!.y, z: original[i]!.z },
          0,
        ),
      ),
      "source changes cannot move an already returned unread reflection",
    );
    mass(
      independent,
      24,
      { x: -2, y: 0.5, z: 4 },
      { x: 13 / 12, y: 20 / 12, z: 25 / 12 },
    );
    const flat: IAutoMovieVector3[] = AutoMovieEnginePhysicalHullFaces.mirrorX([
      { x: 1, y: -1, z: 0 },
      { x: 3, y: -1, z: 0 },
      { x: 3, y: 2, z: 0 },
      { x: 1, y: 2, z: 0 },
      { x: 2, y: 0.5, z: 0 },
    ]);
    assert.deepEqual(
      AutoMovieEnginePhysicalHullFaces.build(flat).faces,
      [],
      "reflected flat points gain no fictitious face",
    );
    assert.ok(
      throwsError(
        (): ReturnType<typeof AutoMovieEnginePhysics.hullMass> =>
          AutoMovieEnginePhysics.hullMass(flat),
        "volume",
      ),
      "reflected flat points keep the original mass refusal",
    );
  });
});

describe("AutoMovieEnginePhysics.preparePhysicalShapeNearest", (): void => {
  /**
   * A point's and a segment's readings against a convex hull are exact: a point's
   * is its signed distance, and a segment's the least of its points' readings,
   * apart, crossing, inside and on the surface.
   *
   * Scenarios:
   *
   * 1. Against a 1 x 0.4 x 0.2 m box hull, a segment 0.3 m off a face and parallel
   *    to it reads 0.3 m, a segment through the centre along the long axis reads
   *    -0.1 m at a point within 0.4 m of the centre, and a segment skew to an
   *    edge reads the 0.5 m to that edge with its normal.
   * 2. Over 60 seeded hulls of 4 to 30 points and 8000 segments drawn apart,
   *    through, inside, from a face point and along a face, the distance matches
   *    a 44-step golden-section search of brute-force point readings with both
   *    ends within 1e-8 m and never exceeds it by more than 1e-12 m, and the
   *    point reading at the returned segment point equals the distance within
   *    1e-12 m; each segment end reads its brute-force signed distance within
   *    1e-12 m, at a surface point that far from it. The point-set entry and the
   *    prepared shape agree at the first segment's endpoints on each hull.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Distinguishes a point's signed distance from the least signed distance along a segment, including surface and interior readings.
   * @evidence contracts/development/testing.md#behavioral-verification Reads points and segments over a known box hull and deterministic seeded hulls, then compares against a separately implemented face and edge search.
   * @evidence contracts/development/testing.md#independent-expectations The box distances are 0.3 m, -0.1 m and 0.5 m. A brute-force point oracle with two endpoints and a 44-step golden-section search bounds the seeded segment comparison.
   */
  test("a point's and a segment's readings against a convex hull are exact", (): void => {
    const still: IAutoMovieRigidTransform = {
      position: { x: 0, y: 0, z: 0 },
      rotation: AutoMovieEngineQuaternion.identity(),
    };
    function hullOf(points: IAutoMovieVector3[]): IAutoMoviePhysicalShapeHull {
      return {
        id: "hull",
        material: "solid",
        transform: still,
        kind: "hull",
        points,
      };
    }
    // 1. Hand cases on a box hull.
    const half: IAutoMovieVector3 = { x: 0.5, y: 0.2, z: 0.1 };
    const box: IAutoMoviePhysicalShape = hullOf(
      [-1, 1].flatMap((x: number): IAutoMovieVector3[] =>
        [-1, 1].flatMap((y: number): IAutoMovieVector3[] =>
          [-1, 1].map(
            (z: number): IAutoMovieVector3 => ({
              x: half.x * x,
              y: half.y * y,
              z: half.z * z,
            }),
          ),
        ),
      ),
    );
    const readBox = AutoMovieEnginePhysics.preparePhysicalShapeNearest(box);
    const parallel: IAutoMoviePhysicalShapeNearest.IResult = readBox(
      still,
      { x: -1, y: 0.5, z: 0 },
      { x: 1, y: 0.5, z: 0 },
    );
    const through: IAutoMoviePhysicalShapeNearest.IResult = readBox(
      still,
      { x: -1, y: 0, z: 0 },
      { x: 1, y: 0, z: 0 },
    );
    const skew: IAutoMoviePhysicalShapeNearest.IResult = readBox(
      still,
      { x: 0.8, y: 0.6, z: -1 },
      { x: 0.8, y: 0.6, z: 1 },
    );
    assert.ok(
      Math.abs(parallel.distance - 0.3) < PhysicalTolerance.ROUNDING &&
        Math.abs(through.distance + 0.1) < PhysicalTolerance.ROUNDING &&
        Math.abs(through.at.x) <= 0.4 + PhysicalTolerance.ROUNDING &&
        Math.abs(skew.distance - 0.5) < PhysicalTolerance.ROUNDING &&
        Math.abs(skew.at.z) < PhysicalTolerance.ACCUMULATED &&
        AutoMovieEngineVector3.length(
          AutoMovieEngineVector3.subtract(skew.normal, { x: 0.6, y: 0.8, z: 0 }),
        ) < PhysicalTolerance.ACCUMULATED,
      "box hull segments",
    );

    // 2. Seeded hulls and segments against the golden-section reading.
    let seed: number = 20261115;
    function random(): number {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    }
    function scatter(scale: number): IAutoMovieVector3 {
      return {
        x: scale * (random() - 0.5),
        y: scale * (random() - 0.5),
        z: scale * (random() - 0.5),
      };
    }
    // The independent oracle keeps each polygon's directed edges for all its
    // point reads. Only the plane distances and edge projections vary by query.
    function prepareBrute(
      hull: IAutoMoviePhysicalHullFaces.IHull,
    ): (p: IAutoMovieVector3) => number {
      const polygons = hull.faces.map((face) =>
        face.loop.map((from, i) => {
          const direction: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
            face.loop[(i + 1) % face.loop.length]!,
            from,
          );
          return {
            from,
            direction,
            squaredLength: AutoMovieEngineVector3.dot(direction, direction),
          };
        }),
      );
      const planes: number[] = new Array(hull.faces.length);
      return (p: IAutoMovieVector3): number => {
        let depth: number = -Infinity;
        for (let f: number = 0; f < hull.faces.length; ++f) {
          const face: IAutoMoviePhysicalHullFaces.IFace = hull.faces[f]!;
          const plane: number =
            AutoMovieEngineVector3.dot(face.normal, p) - face.offset;
          planes[f] = plane;
          depth = Math.max(depth, plane);
        }
        if (depth <= 0) return depth;
        let least: number = Infinity;
        for (let f: number = 0; f < hull.faces.length; ++f) {
          const face: IAutoMoviePhysicalHullFaces.IFace = hull.faces[f]!;
          const q: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
            p,
            AutoMovieEngineVector3.scale(face.normal, planes[f]!),
          );
          const edges = polygons[f]!;
          const within: boolean = edges.every(
            ({ from, direction }): boolean =>
              AutoMovieEngineVector3.dot(
                face.normal,
                AutoMovieEngineVector3.cross(
                  direction,
                  AutoMovieEngineVector3.subtract(q, from),
                ),
              ) >= 0,
          );
          if (within) least = Math.min(least, Math.abs(planes[f]!));
          else
            for (const { from, direction, squaredLength } of edges) {
              const t: number = Math.min(
                1,
                Math.max(
                  0,
                  AutoMovieEngineVector3.dot(
                    AutoMovieEngineVector3.subtract(p, from),
                    direction,
                  ) / squaredLength,
                ),
              );
              least = Math.min(
                least,
                AutoMovieEngineVector3.length(
                  AutoMovieEngineVector3.subtract(
                    p,
                    AutoMovieEngineVector3.add(
                      from,
                      AutoMovieEngineVector3.scale(direction, t),
                    ),
                  ),
                ),
              );
            }
        }
        return least;
      };
    }
    function searched(
      brute: (p: IAutoMovieVector3) => number,
      a: IAutoMovieVector3,
      b: IAutoMovieVector3,
    ): number {
      const along: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(b, a);
      function gap(t: number): number {
        return brute(
          AutoMovieEngineVector3.add(a, AutoMovieEngineVector3.scale(along, t)),
        );
      }
      const ratio: number = (Math.sqrt(5) - 1) / 2;
      let lo: number = 0;
      let hi: number = 1;
      let c: number = hi - ratio * (hi - lo);
      let d: number = lo + ratio * (hi - lo);
      let fc: number = gap(c);
      let fd: number = gap(d);
      for (let i: number = 0; i < 44; i++)
        if (fc <= fd) {
          hi = d;
          d = c;
          fd = fc;
          c = hi - ratio * (hi - lo);
          fc = gap(c);
        } else {
          lo = c;
          c = d;
          fc = fd;
          d = lo + ratio * (hi - lo);
          fd = gap(d);
        }
      return Math.min(gap(0), gap(1), fc, fd);
    }
    let apart: number = 0;
    let above: number = 0;
    let read: number = 0;
    let off: number = 0;
    let count: number = 0;
    for (let h: number = 0; h < 60; h++) {
      const scale: number = 0.05 + 0.5 * random();
      const points: IAutoMovieVector3[] = Array.from(
        { length: 4 + (h % 27) },
        (): IAutoMovieVector3 => scatter(scale),
      );
      const hull: IAutoMoviePhysicalHullFaces.IHull =
        AutoMovieEnginePhysicalHullFaces.build(points);
      if (!hull.faces.length) continue;
      const shape: IAutoMoviePhysicalShapeHull = { ...hullOf(points), hull };
      const readHull = AutoMovieEnginePhysics.preparePhysicalShapeNearest(shape);
      const readPointSet = AutoMovieEnginePhysicalHull.prepareNearest(points);
      const brute: (p: IAutoMovieVector3) => number = prepareBrute(hull);
      function inner(): IAutoMovieVector3 {
        const vertex: IAutoMovieVector3 =
          hull.vertices[Math.floor(random() * hull.vertices.length)]!;
        return AutoMovieEngineVector3.add(
          hull.centre,
          AutoMovieEngineVector3.scale(
            AutoMovieEngineVector3.subtract(vertex, hull.centre),
            random(),
          ),
        );
      }
      function onFace(
        face: IAutoMoviePhysicalHullFaces.IFace,
      ): IAutoMovieVector3 {
        const weights: number[] = face.loop.map((): number => random());
        const total: number = weights.reduce(
          (s: number, w: number): number => s + w,
          0,
        );
        return face.loop.reduce(
          (
            sum: IAutoMovieVector3,
            p: IAutoMovieVector3,
            i: number,
          ): IAutoMovieVector3 =>
            AutoMovieEngineVector3.add(
              sum,
              AutoMovieEngineVector3.scale(p, weights[i]! / total),
            ),
          { x: 0, y: 0, z: 0 },
        );
      }
      for (let k: number = 0; k < 134; k++) {
        const face: IAutoMoviePhysicalHullFaces.IFace =
          hull.faces[Math.floor(random() * hull.faces.length)]!;
        const kind: number = k % 5;
        const [a, b]: [IAutoMovieVector3, IAutoMovieVector3] =
          kind === 0
            ? [scatter(3 * scale), scatter(3 * scale)]
            : kind === 1
              ? [
                  inner(),
                  AutoMovieEngineVector3.add(hull.centre, scatter(4 * scale)),
                ]
              : kind === 2
                ? [inner(), inner()]
                : kind === 3
                  ? [onFace(face), scatter(3 * scale)]
                  : [onFace(face), onFace(face)];
        const reading: IAutoMoviePhysicalShapeNearest.IResult = readHull(
          still,
          a,
          b,
        );
        const reference: number = searched(brute, a, b);
        apart = Math.max(apart, Math.abs(reading.distance - reference));
        above = Math.max(above, reading.distance - reference);
        read = Math.max(
          read,
          Math.abs(
            readHull(still, reading.at, reading.at).distance - reading.distance,
          ),
        );
        for (const p of [a, b]) {
          const near: IAutoMoviePhysicalShapeNearest.IResult = readHull(
            still,
            p,
            p,
          );
          if (k === 0) {
            const pointSet: ReturnType<typeof readPointSet> = readPointSet(p);
            off = Math.max(
              off,
              Math.abs(near.distance - pointSet.distance),
              AutoMovieEngineVector3.distance(near.point, pointSet.point),
              AutoMovieEngineVector3.distance(near.normal, pointSet.normal),
            );
          }
          // The point is on the surface and as far from the query as read.
          const surface: number = Math.max(
            ...hull.faces.map(
              (face: IAutoMoviePhysicalHullFaces.IFace): number =>
                AutoMovieEngineVector3.dot(face.normal, near.point) - face.offset,
            ),
          );
          off = Math.max(
            off,
            Math.abs(near.distance - brute(p)),
            Math.abs(surface),
            Math.abs(
              AutoMovieEngineVector3.length(
                AutoMovieEngineVector3.subtract(p, near.point),
              ) - Math.abs(near.distance),
            ),
          );
        }
        count++;
      }
    }
    assert.ok(
      count >= 7900 &&
        apart <= SEGMENT_END &&
        above <= PhysicalTolerance.ROUNDING &&
        read <= PhysicalTolerance.ROUNDING,
      `hull segments match the search (${count} segments, apart ${apart}, above ${above}, read ${read})`,
    );
    assert.ok(
      off <= PhysicalTolerance.ROUNDING,
      `hull points match brute force (${off})`,
    );
  });
});

describe("AutoMovieEnginePhysics.preparePhysicalJointInertia", (): void => {
  /**
   * A ninety-degree frame exchanges two unequal world inertia axes. Two free
   * bodies have harmonic relative inertia, independently of segment labels. A
   * translating/rotating authored target supplies the same velocities at
   * intermediate samples; a wrapped quaternion takes the short physical arc.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Identifies both bodies' combined world-axis inertia and authored point and angular velocities from the same shortest interpolation.
   * @evidence contracts/development/testing.md#behavioral-verification Reads joint inertia after a 90-degree rotation and samples a translating and rotating target with a wrapped quaternion.
   * @evidence contracts/development/testing.md#independent-expectations Known axis moments exchange under the quarter turn and combine harmonically. Fixed endpoint displacement and the short physical turn determine velocities.
   */
  test("a ninety-degree frame exchanges two unequal world inertia axes", async (): Promise<void> => {
    const world: AutoMovieEngineXpbdWorld = new AutoMovieEngineXpbdWorld({
      x: 0,
      y: 0,
      z: 0,
    });
    const identity: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
    const child: AutoMovieEngineXpbdBody = world.createBody(true, {
      position: { x: 0, y: 0, z: 0 },
      rotation: identity,
    });
    child.setMass(1, { x: 0, y: 0, z: 0 }, { x: 2, y: 3, z: 4 }, identity);
    const parent: AutoMovieEngineXpbdBody = world.createBody(true, {
      position: { x: 0, y: 0, z: 0 },
      rotation: identity,
    });
    parent.setMass(1, { x: 0, y: 0, z: 0 }, { x: 1, y: 1, z: 1 }, identity);
    const inertia: ReturnType<
      ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalJointInertia>
    > = AutoMovieEnginePhysics.preparePhysicalJointInertia(
      child,
      parent,
    )({ x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 });
    assert.ok(
      Math.abs(inertia.x - 0.75) < INERTIA &&
        Math.abs(inertia.y - 2 / 3) < INERTIA &&
        Math.abs(inertia.z - 0.8) < INERTIA,
      "rotated world tensors combine both bodies harmonically",
    );
    const target: ReturnType<
      ReturnType<typeof AutoMovieEnginePhysicalSimulation.prepareTargetSampler>
    > = AutoMovieEnginePhysicalSimulation.prepareTargetSampler(
      { position: { x: 1, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
      {
        position: { x: 3, y: 0, z: 0 },
        rotation: { x: 0, y: -Math.sin(0.1), z: 0, w: -Math.cos(0.1) },
      },
      2,
    )(0.25);
    assert.ok(
      Math.abs(target.pose.position.x - 1.5) < PhysicalTolerance.ROUNDING &&
        target.velocity.x === 4 &&
        Math.abs(target.angularVelocity.y - 0.4) < PhysicalTolerance.ROUNDING,
      "authored point and angular velocities share the interpolant",
    );
  });
});

describe("AutoMovieEnginePhysics.prepareSamplePhysicalRecoverySupport", (): void => {
  /**
   * A Node-computed archive replays the same performance without stepping a
   * solver.
   *
   * Scenarios:
   *
   * 1. Every sampled and fractional seek equals the original cached state exactly.
   * 2. Contact measurements and normalized input identity survive the archive.
   * 3. Decoding owns its bytes, so a caller's later mutation cannot change playback.
   * 4. Stale identities, corruption, truncation and declared allocation overflows
   *    refuse.
   * 5. Recovery histories require chronological steps, landings and handoffs; early
   *    cancellation remains distinct from early claimed landing/failure.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Explains archived performance identity, causal contact and recovery history, owned bytes and refusal boundaries.
   * @evidence contracts/development/testing.md#behavioral-verification Encodes an actual simulation, seeks it at sampled and fractional times, mutates the input bytes, and submits bad identity, sizes and causal records.
   * @evidence contracts/development/testing.md#independent-expectations Live reads are the exact transport reference. The fixture's newest valid landing retains its endpoint offset, while stale, truncated, excessive and temporally invalid archives fail, each with the codec's own refusal type and message, so a crash cannot pass as a refusal.
   */
  test("a Node-computed archive replays the same performance without stepping a solver", async (): Promise<void> => {
    const input: IAutoMoviePhysicalSimulationInput.IInput =
      PhysicalFixtures.input(
        [PhysicalFixtures.body("ball", PhysicalFixtures.sphere(), 2)],
        2,
      );
    input.floor = 0;
    input.gravity.y = -9.81;
    const simulation: IAutoMoviePhysicalSimulation =
      requirePhysicalSimulationFixture(await Simulation.compute(input));
    const bytes: Uint8Array = requirePhysicalPlaybackFixture(
      await Playback.encode(simulation.cache, 1_000_000),
    );
    const budget: {
      maximumBytes: number;
      maximumFrames: number;
      maximumSegments: number;
    } = { maximumBytes: 1_000_000, maximumFrames: 241, maximumSegments: 1 };
    const playback: IAutoMoviePhysicalPlayback = requirePhysicalPlaybackFixture(
      await Playback.decode(
        bytes,
        requirePhysicalSimulationFixture(Simulation.identity(input)),
        budget,
      ),
    );
    for (const seconds of [1.72, 0, 2, 0.001, 1 / 120, 0.75])
      assert.deepEqual(
        JSON.stringify(playback.at(seconds)),
        JSON.stringify(simulation.cache.at(seconds)),
        `archive seek ${seconds}`,
      );
    assert.deepEqual(
      JSON.stringify(playback.contacts),
      JSON.stringify(simulation.cache.contacts),
      "causal contact history survives",
    );
    bytes[bytes.length - 33] = bytes[bytes.length - 33]! ^ 1;
    assert.deepEqual(
      JSON.stringify(playback.at(1.72)),
      JSON.stringify(simulation.cache.at(1.72)),
      "decoded bytes are independently owned",
    );
    const valid: Uint8Array = requirePhysicalPlaybackFixture(
      await Playback.encode(simulation.cache, 1_000_000),
    );
    type Attempt = Promise<IAutoMovieResult<unknown, IAutoMoviePhysicalPlaybackError, null>>;
    const cases: (() => Attempt)[] = [
      (): Attempt =>
        Playback.decode(valid, `sha256:${"0".repeat(64)}`, budget),
      (): Attempt =>
        Playback.decode(bytes, simulation.cache.identity, budget),
      (): Attempt =>
        Playback.decode(
          valid.subarray(0, valid.length - 1),
          simulation.cache.identity,
          budget,
        ),
      (): Attempt =>
        Playback.decode(valid, simulation.cache.identity, {
          ...budget,
          maximumBytes: valid.length - 1,
        }),
      (): Attempt =>
        Playback.decode(valid, simulation.cache.identity, {
          ...budget,
          maximumFrames: 240,
        }),
      (): Attempt => Playback.encode(simulation.cache, valid.length - 1),
    ];
    async function refusal(attempt: () => Attempt): Promise<string> {
      const result: Awaited<Attempt> = await attempt();
      assert.equal(result.success, false);
      assert.equal(result.value, null);
      assert.equal(result.errors.length, 1);
      const error: IAutoMoviePhysicalPlaybackError = result.errors[0]!;
      assert.equal(error.domain, "physical-playback");
      assert.equal(error.severity, "error");
      assert.notEqual(error.path, "");
      return `${error.kind}: ${error.reason}`;
    }
    const refusals: string[] = [];
    for (const attempt of cases) refusals.push(await refusal(attempt));
    // A valid SHA trailer proves byte integrity, not metadata semantics. These
    // producer fixtures deliberately retain the expected input identity while
    // supplying causal rows that would crash or mislead the real overlay.
    const mutations: ((cache: IAutoMoviePhysicsCache) => void)[] = [
      (cache: IAutoMoviePhysicsCache): void => {
        cache.contacts[0]!.samples![0]!.appliedImpulse = { a: -1, b: 0 };
      },

      (cache: IAutoMoviePhysicsCache): void => {
        cache.contacts[0]!.normal = { x: 0, y: 0, z: 0 };
      },
      (cache: IAutoMoviePhysicsCache): void => {
        cache.contacts[0]!.end = 3;
      },
      (cache: IAutoMoviePhysicsCache): void => {
        cache.contacts[0]!.a.bone = "absent-owner";
      },
      (cache: IAutoMoviePhysicsCache): void => {
        cache.contacts[0]!.impulse = -1;
      },
      (cache: IAutoMoviePhysicsCache): void => {
        const sample = cache.contacts[0]!.samples![0]!;
        sample.end = sample.start;
      },
      (cache: IAutoMoviePhysicsCache): void => {
        cache.contacts[0]!.source = "geometric";
        cache.contacts[0]!.impulse = null;
      },
      (cache: IAutoMoviePhysicsCache): void => {
        cache.contacts.push(structuredClone(cache.contacts[0]!));
      },
      (cache: IAutoMoviePhysicsCache): void => {
        cache.recovery.ball = {
          last: "supported",
          steps: [],
          offsets: { absent: { x: 0, y: 0, z: 0 } },
        };
      },
    ];
    // This independent DTO tests codec semantics, not a claim that the falling
    // ball performed these recovery motions. Its values deliberately separate
    // the latest root offset from the latest endpoint offset.
    const recovery: IAutoMoviePhysicsCache["recovery"][string] = {
      last: "supported",
      offsets: {},
      rootOffset: { x: 0.2, y: 0, z: 0 },
      steps: [0.2, 0.6].map(
        (
          start: number,
        ): IAutoMoviePhysicsCache["recovery"][string]["steps"][number] => ({
          bone: "root",
          kind: "swing",
          start,
          end: start + 0.1,
          from: { point: [0, 0], yaw: 0, pitch: 0, clearance: 0 },
          to: { point: [0.1, 0], yaw: 0, pitch: 0, clearance: 0 },
          resolved: { time: start + 0.11, status: "landed" },
        }),
      ),
      landings: [0.31, 0.71].map(
        (
          seconds: number,
          index: number,
        ): NonNullable<
          IAutoMoviePhysicsCache["recovery"][string]["landings"]
        >[number] => ({
          bone: "root",
          time: seconds,
          position: { x: 0.1, y: 0, z: 0 },
          offset: { x: index === 0 ? 0.1 : 0.3, y: 0, z: 0 },
          rootOffset: { x: index === 0 ? 0.1 : 0.2, y: 0, z: 0 },
        }),
      ),
      handoffs: [
        { bone: "root", time: 0.4 },
        { bone: "root", time: 0.9 },
      ],
    };
    /**
     * Own only codec metadata; the existing numeric frame stream is borrowed
     * unchanged.
     */
    function copy(): IAutoMoviePhysicsCache {
      const cache: IAutoMoviePhysicsCache = new Cache(
        simulation.cache.identity,
        120,
        2,
      );
      cache.frames.push(...simulation.cache.frames);
      cache.contacts.push(...structuredClone(simulation.cache.contacts));
      cache.ownership.push(...structuredClone(simulation.cache.ownership));
      cache.supportWrenches.push(
        ...structuredClone(simulation.cache.supportWrenches),
      );
      cache.recovery.ball = structuredClone(recovery);
      return cache;
    }
    const ordered: IAutoMoviePhysicalPlayback = requirePhysicalPlaybackFixture(
      await Playback.decode(
        requirePhysicalPlaybackFixture(await Playback.encode(copy(), 1_000_000)),
        simulation.cache.identity,
        budget,
      ),
    );
    assert.ok(
      nclose(
        AutoMovieEnginePhysics.prepareSamplePhysicalRecoverySupport("root")(
          ordered.recovery.ball,
          0.8,
        ).offset.x,
        0.3,
        1e-12,
      ),
      "latest admitted landing retains its independent endpoint offset",
    );
    const cancelled: IAutoMoviePhysicsCache = copy();
    cancelled.recovery.ball!.steps[0]!.resolved = {
      time: 0.25,
      status: "cancelled",
    };
    cancelled.recovery.ball!.landings!.shift();
    cancelled.recovery.ball!.handoffs!.shift();
    requirePhysicalPlaybackFixture(
      await Playback.decode(
        requirePhysicalPlaybackFixture(await Playback.encode(cancelled, 1_000_000)),
        simulation.cache.identity,
        budget,
      ),
    );
    for (const kind of [
      "steps",
      "landings",
      "handoffs",
      "early-landing",
      "early-failure",
    ] as const) {
      const cache: IAutoMoviePhysicsCache = copy();
      if (kind === "steps") cache.recovery.ball!.steps.reverse();
      else if (kind === "landings") cache.recovery.ball!.landings!.reverse();
      else if (kind === "handoffs") cache.recovery.ball!.handoffs!.reverse();
      else
        cache.recovery.ball!.steps[0]!.resolved = {
          time: 0.25,
          status: kind === "early-landing" ? "landed" : "failed",
        };
      refusals.push(
        await refusal(
          async (): Attempt =>
            Playback.decode(
              requirePhysicalPlaybackFixture(await Playback.encode(cache, 1_000_000)),
              simulation.cache.identity,
              budget,
            ),
        ),
      );
    }
    for (const mutate of mutations) {
      const malformed: IAutoMoviePhysicsCache = new Cache(
        simulation.cache.identity,
        120,
        2,
      );
      malformed.frames.push(...simulation.cache.frames);
      malformed.contacts.push(...structuredClone(simulation.cache.contacts));
      malformed.ownership.push(...structuredClone(simulation.cache.ownership));
      malformed.supportWrenches.push(
        ...structuredClone(simulation.cache.supportWrenches),
      );
      mutate(malformed);
      const encoded: Uint8Array = requirePhysicalPlaybackFixture(
        await Playback.encode(malformed, 1_000_000),
      );
      refusals.push(
        await refusal(
          (): Attempt =>
            Playback.decode(encoded, simulation.cache.identity, budget),
        ),
      );
    }
    assert.deepEqual(
      refusals,
      [
        // Stale identity, flipped byte, truncation, byte and frame budgets, export budget.
        "identity: Incompatible or malformed physical playback metadata",
        "integrity: Damaged physical playback archive",
        "integrity: Damaged physical playback archive",
        "budget: Invalid physical playback archive or allocation budget",
        "budget: Incompatible or malformed physical playback metadata",
        "budget: Physical playback export byte budget exceeded",
        // Reversed steps, landings and handoffs; early landing and failure.
        "metadata: Nonchronological physical playback recovery steps",
        "metadata: Malformed physical playback measured landing",
        "metadata: Nonchronological physical playback recovery handoffs",
        "metadata: Malformed physical playback recovery resolution",
        "metadata: Malformed physical playback recovery resolution",
        // Integrity-valid malformed metadata, in the mutations' order.
        "metadata: Malformed physical playback contact sample",
        "metadata: Malformed physical playback contact episode",
        "metadata: Malformed physical playback contact episode",
        "metadata: Malformed physical playback contact episode",
        "metadata: Malformed physical playback contact episode",
        "metadata: Malformed physical playback contact sample",
        "metadata: Geometric contact cannot assert solved samples",
        "metadata: Malformed physical playback contact episode",
        "metadata: Malformed physical playback recovery state",
      ],
      "each malformed archive is refused by its own archive check",
    );
  });
});

describe("AutoMovieEnginePhysics.prepareSamplePhysicalRecoveryGoal", (): void => {
  /**
   * The recovery swing's path supplies the acceleration its tracking feeds
   * forward (Khadiv et al. 2017, Section III-C), consistent with its own
   * velocity, and a minimum-jerk transfer peaks at 10 sqrt(3) / 3 d / T^2 (Flash
   * and Hogan 1985):
   *
   * 1. At several clocks inside the swing the acceleration matches the central
   *    difference of the sampled velocity, horizontally and vertically.
   * 2. The horizontal acceleration's peak, at progress 1/2 - sqrt(3)/6, is
   *    `AutoMovieEnginePhysicalBalance.MINIMUM_JERK` d / T^2.
   * 3. The clearance h 16 (p (1 - p))^2 starts and ends at rest, decelerates at -16
   *    h / T^2 at mid-swing, and its acceleration peaks at
   *    `AutoMovieEnginePhysicalBalance.CLEARANCE` h / T^2 at lift-off.
   * 4. Before and after the swing the acceleration is zero.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Identifies swing-path acceleration, its relation to sampled velocity and the zero acceleration outside the span.
   * @evidence contracts/development/testing.md#behavioral-verification Samples horizontal and vertical feed-forward at interior phases, lift-off, midpoint and before and after the swing.
   * @evidence contracts/development/testing.md#independent-expectations Central velocity differences check both axes. Minimum jerk peaks at 10√3 d/(3T²), and the clearance quartic gives midpoint acceleration −16h/T².
   */
  test("the recovery swing's path supplies the acceleration its tracking feeds forward (Khadiv et al", (): void => {
    const failures: string[] = [];
    const T: number = 0.3;
    const [dx, dz] = [0.3, 0.1];
    function sample(
      seconds: number,
    ): IAutoMovieSamplePhysicalRecoveryGoal.IResult {
      return AutoMovieEnginePhysics.prepareSamplePhysicalRecoveryGoal({
        swing: {
          bone: "foot",
          kind: "swing",
          start: 0,
          end: T,
          from: { point: [0, 0], yaw: 0, pitch: 0, clearance: 0 },
          to: { point: [dx, dz], yaw: 0, pitch: 0, clearance: 0 },
        },
        height: 0.05,
      })({
        point: { x: 0, y: 0, z: 0 },
        velocity: { x: 0, y: 0, z: 0 },
        time: seconds,
      });
    }
    const h: number = 1e-6;
    for (const progress of [0.15, 0.4, 0.5, 0.7, 0.9]) {
      const t: number = progress * T;
      const a = sample(t).acceleration;
      const before = sample(t - h).velocity;
      const after = sample(t + h).velocity;
      for (const axis of ["x", "y", "z"] as const) {
        const expected: number = (after[axis] - before[axis]) / (2 * h);
        if (
          !(
            Math.abs(a[axis] - expected) <=
            DIFFERENCE * Math.max(1, Math.abs(expected))
          )
        )
          failures.push(
            `progress ${progress} ${axis}: ${a[axis]} against ${expected}`,
          );
      }
    }
    const peak: number = (0.5 - Math.sqrt(3) / 6) * T;
    const expected: number =
      (AutoMovieEnginePhysicalBalance.MINIMUM_JERK * Math.hypot(dx, dz)) /
      (T * T);
    const a = sample(peak).acceleration;
    const actual: number = Math.hypot(a.x, a.z);
    if (
      !(Math.abs(actual - expected) <= PhysicalTolerance.ACCUMULATED * expected)
    )
      failures.push(`peak ${actual} against ${expected}`);
    // The clearance leaves and meets the floor at rest, and its acceleration
    // peaks at lift-off and touchdown.
    for (const seconds of [1e-6, T - 1e-6]) {
      const vy: number = sample(seconds).velocity.y;
      if (!(Math.abs(vy) < DIFFERENCE))
        failures.push(`vertical speed ${vy} at ${seconds}, not at rest`);
    }
    const middle: number = sample(T / 2).acceleration.y;
    if (
      !(Math.abs(middle + (16 * 0.05) / (T * T)) < PhysicalTolerance.ACCUMULATED)
    )
      failures.push(`mid-swing vertical acceleration ${middle}, not -16 h / T^2`);
    const start: number = sample(1e-9).acceleration.y;
    const peakUp: number =
      (AutoMovieEnginePhysicalBalance.CLEARANCE * 0.05) / (T * T);
    if (!(Math.abs(start - peakUp) <= PhysicalTolerance.CONVERGED * peakUp))
      failures.push(
        `lift-off vertical acceleration ${start}, not CLEARANCE h / T^2`,
      );
    for (const seconds of [-0.1, T + 0.1]) {
      const outside = sample(seconds).acceleration;
      if (outside.x !== 0 || outside.y !== 0 || outside.z !== 0)
        failures.push(
          `acceleration ${JSON.stringify(outside)} outside the swing at ${seconds}`,
        );
    }
    assert.deepEqual(failures, [], "recovery swing feed-forward");
  });
});

describe("AutoMovieEnginePhysics.suggestCollisionResponse", (): void => {
  /**
   * `suggestCollisionResponse` composes the resolved impact, the recoil push its
   * impulse maps to, and, when a struck chain is given, the bounded flinch.
   *
   * Bodies: two 2 kg bodies, A at rest and B closing at -1 m/s along the normal
   * (1, 0, 0), restitution 0, hardness 0.5; gain 10 degrees per impulse.
   *
   * Scenarios:
   *
   * 1. The normal impulse is (1, 0, 0), since jn = closing / (1/2 + 1/2) = 1, and
   *    the closing speed is 1.
   * 2. The push flexion is |impulse| x gain = 10.
   * 3. With the chain `head`, the flinch deflects `head` by 10 degrees.
   * 4. Without a chain the recoil is null.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Defines collision response composition through normal impulse, converted recoil and optional bounded bone flinch.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the response on two equal bodies with and without a struck head chain under the same material and gain.
   * @evidence contracts/development/testing.md#independent-expectations Closing speed 1 divided by combined inverse mass 1 gives impulse (1, 0, 0). Gain 10 gives a 10-degree push and head flinch, and no chain yields null recoil.
   */
  test("`suggestCollisionResponse` composes the resolved impact, the recoil push its impulse maps to, and, when a struck chain is given, the bounded flinch", (): void => {
    function bodyAt(mass: number, vx: number): IAutoMovieImpactBodyState {
      return {
        mass,
        velocity: { x: vx, y: 0, z: 0 },
        restitution: 0,
        hardness: 0.5,
        penetrability: 0,
      };
    }
    const withChain = AutoMovieEnginePhysics.suggestCollisionResponse({
      a: bodyAt(2, 0),
      b: bodyAt(2, -1),
      normal: { x: 1, y: 0, z: 0 },
      gainDegPerImpulse: 10,
      chain: ["head"],
      skeleton: createSkeleton(),
    });
    assert.deepEqual(
      withChain.impact.impulse,
      {
        x: 1,
        y: 0,
        z: 0,
      },
      "impulse",
    );
    assert.equal(withChain.impact.speed, 1, "speed");
    assert.equal(withChain.push.flexion, 10, "push");
    assert.equal(withChain.recoil?.joints[0]?.bone, "head", "flinch bone");
    assert.equal(withChain.recoil?.joints[0]?.flexion, 10, "flinch angle");
    const noChain = AutoMovieEnginePhysics.suggestCollisionResponse({
      a: bodyAt(2, 0),
      b: bodyAt(2, -1),
      normal: { x: 1, y: 0, z: 0 },
      gainDegPerImpulse: 10,
    });
    assert.equal(noChain.recoil, null, "no chain");
  });
});

describe("AutoMovieEnginePhysics.preparePhysicalContactHooks", (): void => {
  /**
   * Declared overlapping pivot neighbours exert no spurious self-contact impulse.
   *
   * Scenarios:
   *
   * 1. Two nonadjacent overlapping spheres on free hinges remain at zero-load rest
   *    when excluded.
   * 2. Removing only that exclusion produces an actual contact-driven displacement.
   * 3. A late external impulse resumes with the same exclusion and bit-identical
   *    frames.
   * 4. Real colliders exercise both argument orders of the world's pair filter,
   *    which serves contact response and sensor overlaps alike, and the public
   *    lookup reads a later mutable declaration.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Documents exclusion of declared overlapping neighbors across response, sensor queries and checkpoint replay.
   * @evidence contracts/development/testing.md#behavioral-verification Steps equal overlapping spheres with and without exclusion, compares an impulse resume to continuous frames, and probes both collider orders and mutable declarations.
   * @evidence contracts/development/testing.md#independent-expectations An excluded unloaded fixture stays at rest, an admitted overlap supplies physical displacement, and resumed motion matches continuous frames bit for bit.
   */
  test("declared overlapping pivot neighbours exert no spurious self-contact impulse", async (): Promise<void> => {
    const profile: P = PhysicalFixtures.sphere();
    const root: IAutoMoviePhysicalSegment = profile.segments[0]!;
    const carrier: IAutoMoviePhysicalSegment = structuredClone(root);
    carrier.bone = "carrier";
    carrier.neutral.position = { x: 0, y: 1.2, z: 0 };
    const tip: IAutoMoviePhysicalSegment = structuredClone(root);
    tip.bone = "tip";
    tip.neutral.position = { x: 0.05, y: 1.05, z: 0 };
    profile.segments.push(carrier, tip);
    profile.mass = 3;
    profile.centerOfMass = { x: 0.05 / 3, y: 3.25 / 3, z: 0 };
    profile.joints = [carrier, tip].map(
      (
        segment: IAutoMoviePhysicalSegment,
        index: number,
      ): IAutoMoviePhysicalJoint => {
        const parent: IAutoMoviePhysicalSegment = index === 0 ? root : carrier;
        return {
          id: segment.bone,
          parent: parent.bone,
          child: segment.bone,
          parentFrame: {
            position: AutoMovieEngineVector3.subtract(
              segment.neutral.position,
              parent.neutral.position,
            ),
            rotation: { x: 0, y: 0, z: 0, w: 1 },
          },
          childFrame: {
            position: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
          },
          axes: [
            {
              axis: "z",
              minimum: -Math.PI,
              maximum: Math.PI,
              stiffness: 0,
              damping: 0,
              maximumTorque: 1,
              channel: "hinge",
            },
          ],
        };
      },
    );
    profile.collisionExclusions = [
      {
        a: "root",
        b: "tip",
        reason: "Fixture's intentionally overlapping pivot solids.",
      },
    ];
    // Twelve steps: an admitted overlap separates within a few steps, and a
    // checkpoint every four steps gives the late impulse a restored world.
    const input: IAutoMoviePhysicalSimulationInput.IInput =
      PhysicalFixtures.input(
        [PhysicalFixtures.body("rig", profile, DURATION)],
        DURATION,
      );
    input.checkpointEvery = 4;
    const excluded: IAutoMoviePhysicalSimulation =
      requirePhysicalSimulationFixture(await Simulation.compute(input));
    verifyHookScope(excluded.input);
    const includedInput: IAutoMoviePhysicalSimulationInput.IInput =
      structuredClone(input);
    includedInput.bodies[0]!.profile.collisionExclusions = [];
    const included: IAutoMoviePhysicalSimulation =
      requirePhysicalSimulationFixture(await Simulation.compute(includedInput));
    function drift(run: IAutoMoviePhysicalSimulation): number {
      return AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(
          run.cache.at(DURATION).bodies.rig!.tip!.position,
          tip.neutral.position,
        ),
      );
    }
    assert.ok(
      drift(excluded) < 0.0001,
      "excluded overlaps preserve zero-load rest",
    );
    assert.ok(
      drift(included) > 0.005,
      "admitted overlap delivers a physical displacement",
    );
    const edited: IAutoMoviePhysicalSimulationInput.IInput =
      structuredClone(input);
    edited.impulses.push({
      step: 9,
      body: "rig",
      bone: "tip",
      point: tip.neutral.position,
      impulse: { x: 0.1, y: 0, z: 0 },
    });
    const resumed: IAutoMoviePhysicalSimulation = requirePhysicalSimulationFixture(await Simulation.compute(
      edited,
      excluded,
    ));
    const fresh: IAutoMoviePhysicalSimulation = requirePhysicalSimulationFixture(await Simulation.compute(edited));
    const firstDifference: number = resumed.cache.frames.findIndex(
      (frame: IAutoMoviePhysicalFrame, index: number): boolean =>
        JSON.stringify(frame) !== JSON.stringify(fresh.cache.frames[index]),
    );
    assert.ok(
      firstDifference === -1,
      `restored exclusions preserve exact dynamics; first divergent frame ${firstDifference}`,
    );
  });
});

describe("AutoMovieEnginePhysics.distributePhysicalSupportWrench", (): void => {
  /**
   * Actual-point support allocation retains force/moment feasibility and reports
   * impossible demand.
   *
   * Scenarios:
   *
   * 1. Two finite patches and four point supports carry a neutral load with feasible
   *    per-support CoP.
   * 2. Horizontal force and yaw demand are realized together, within unilateral
   *    Coulomb friction.
   * 3. Diagonal demand cannot exploit the corners of a circumscribed friction box.
   * 4. Pulling, point-contact yaw and unsupported flight retain explicit wrench
   *    residuals.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Defines actual-point allocation with feasible pressure, friction and yaw, plus residual for unsupported force.
   * @evidence contracts/development/testing.md#behavioral-verification Allocates weight on finite patches and point supports, adds horizontal and torsional demand, and exercises diagonal, downward and flight cases.
   * @evidence contracts/development/testing.md#independent-expectations Nonnegative normal forces and the circular Coulomb cone constrain achievable force. Coplanar moments balance full weight, and a single point or airborne body lacks the relevant support authority.
   */
  test("distributes a demanded wrench over supports within friction", (): void => {
    const origin: V = { x: 0, y: 1, z: 0 };
    const two: Parameters<typeof AutoMovieEnginePhysics.distributePhysicalSupportWrench>[0]["points"] = [-1, 1].flatMap(
      (side: number): Parameters<typeof AutoMovieEnginePhysics.distributePhysicalSupportWrench>[0]["points"][number][] =>
        [-1, 1].flatMap(
          (x: number): Parameters<typeof AutoMovieEnginePhysics.distributePhysicalSupportWrench>[0]["points"][number][] =>
            [-1, 1].map(
              (
                z: number,
              ): Parameters<typeof AutoMovieEnginePhysics.distributePhysicalSupportWrench>[0]["points"][number] => ({
                bone: `patch-${side}`,
                point: { x: x * 0.1, y: 0, z: side * 0.2 + z * 0.05 },
                friction: 0.6,
              }),
            ),
        ),
    );
    const four: Parameters<typeof AutoMovieEnginePhysics.distributePhysicalSupportWrench>[0]["points"] = [-1, 1].flatMap(
      (x: number): Parameters<typeof AutoMovieEnginePhysics.distributePhysicalSupportWrench>[0]["points"][number][] =>
        [-1, 1].map(
          (z: number): Parameters<typeof AutoMovieEnginePhysics.distributePhysicalSupportWrench>[0]["points"][number] => ({
            bone: `point-${x}-${z}`,
            point: { x: x * 0.3, y: 0, z: z * 0.2 },
            friction: 0.6,
          }),
        ),
    );
    for (const [name, points] of [
      ["two patches", two],
      ["four points", four],
    ] as const) {
      const result: ReturnType<typeof AutoMovieEnginePhysics.distributePhysicalSupportWrench> = AutoMovieEnginePhysics.distributePhysicalSupportWrench(
        {
          origin,
          points,
          force: { x: 0, y: 100, z: 0 },
          torque: { x: 0, y: 0, z: 0 },
          maximumForce: 200,
        },
      );
      feasible(result);
      assert.ok(
        AutoMovieEngineVector3.length(result.residual.force) < 0.001 &&
          AutoMovieEngineVector3.length(result.residual.torque) < 0.001,
        `${name}: full weight and zero moment`,
      );
      for (const bone of new Set(
        points.map((point: (typeof points)[number]): string => point.bone),
      )) {
        const own: typeof result.forces = result.forces.filter(
          (point: (typeof result.forces)[number]): boolean => point.bone === bone,
        );
        const normal: number = own.reduce(
          (sum: number, point: (typeof own)[number]): number =>
            sum + point.force.y,
          0,
        );
        const cop: V = AutoMovieEngineVector3.scale(
          own.reduce(
            (sum: V, point: (typeof own)[number]): V =>
              AutoMovieEngineVector3.add(
                sum,
                AutoMovieEngineVector3.scale(point.point, point.force.y),
              ),
            { x: 0, y: 0, z: 0 },
          ),
          1 / normal,
        );
        const patch: typeof points = points.filter(
          (point: (typeof points)[number]): boolean => point.bone === bone,
        );
        assert.ok(
          normal > 0 &&
            cop.x >=
              Math.min(
                ...patch.map(
                  (point: (typeof patch)[number]): number => point.point.x,
                ),
              ) -
                PhysicalTolerance.ACCUMULATED &&
            cop.x <=
              Math.max(
                ...patch.map(
                  (point: (typeof patch)[number]): number => point.point.x,
                ),
              ) +
                PhysicalTolerance.ACCUMULATED &&
            cop.z >=
              Math.min(
                ...patch.map(
                  (point: (typeof patch)[number]): number => point.point.z,
                ),
              ) -
                PhysicalTolerance.ACCUMULATED &&
            cop.z <=
              Math.max(
                ...patch.map(
                  (point: (typeof patch)[number]): number => point.point.z,
                ),
              ) +
                PhysicalTolerance.ACCUMULATED,
          `${name}: ${bone} CoP stays on its own patch`,
        );
      }
    }
    const moving: ReturnType<typeof AutoMovieEnginePhysics.distributePhysicalSupportWrench> = AutoMovieEnginePhysics.distributePhysicalSupportWrench(
      {
        origin,
        points: four,
        force: { x: 5, y: 100, z: 4 },
        torque: { x: 0, y: 2, z: 0 },
        maximumForce: 200,
      },
    );
    feasible(moving);
    assert.ok(
      AutoMovieEngineVector3.length(moving.residual.force) < 0.001 &&
        AutoMovieEngineVector3.length(moving.residual.torque) < 0.001,
      "translation and yaw share feasible actual contact forces",
    );
    const single: Parameters<typeof AutoMovieEnginePhysics.distributePhysicalSupportWrench>[0]["points"] = [
      { bone: "point", point: { x: 0, y: 0, z: 0 }, friction: 0.5 },
    ];
    const diagonal: ReturnType<typeof AutoMovieEnginePhysics.distributePhysicalSupportWrench> = AutoMovieEnginePhysics.distributePhysicalSupportWrench(
      {
        origin: { x: 0, y: 0, z: 0 },
        points: single,
        force: { x: 100, y: 100, z: 100 },
        torque: { x: 0, y: 0, z: 0 },
        maximumForce: 200,
      },
    );
    feasible(diagonal);
    assert.ok(
      AutoMovieEngineVector3.length(diagonal.residual.force) > 50,
      "infeasible diagonal force remains visible",
    );
    const pull: ReturnType<typeof AutoMovieEnginePhysics.distributePhysicalSupportWrench> = AutoMovieEnginePhysics.distributePhysicalSupportWrench(
      {
        origin,
        points: single,
        force: { x: 0, y: -10, z: 0 },
        torque: { x: 0, y: 0, z: 0 },
        maximumForce: 200,
      },
    );
    feasible(pull);
    assert.ok(
      0.001 > pull.force.y && -9.999 > pull.residual.force.y,
      "floor cannot pull the body down",
    );
    const yaw: ReturnType<typeof AutoMovieEnginePhysics.distributePhysicalSupportWrench> = AutoMovieEnginePhysics.distributePhysicalSupportWrench(
      {
        origin,
        points: single,
        force: { x: 0, y: 10, z: 0 },
        torque: { x: 0, y: 5, z: 0 },
        maximumForce: 200,
      },
    );
    assert.ok(
      Math.abs(yaw.torque.y) < PhysicalTolerance.ROUNDING &&
        yaw.residual.torque.y === 5,
      "one point cannot supply yaw torque",
    );
    const flight: ReturnType<typeof AutoMovieEnginePhysics.distributePhysicalSupportWrench> = AutoMovieEnginePhysics.distributePhysicalSupportWrench(
      {
        origin,
        points: [],
        force: { x: 0, y: 100, z: 0 },
        torque: { x: 1, y: 2, z: 3 },
        maximumForce: 200,
      },
    );
    assert.ok(
      flight.forces.length === 0 &&
        flight.force.y === 0 &&
        flight.residual.force.y === 100 &&
        flight.residual.torque.z === 3,
      "flight invents no support force",
    );

    /**
     * Independently measure each returned contact, rather than trust an
     * optimization status.
     */
    function feasible(result: ReturnType<typeof AutoMovieEnginePhysics.distributePhysicalSupportWrench>): void {
      for (const point of result.forces)
        assert.ok(
          point.force.y >= 0 &&
            Math.hypot(point.force.x, point.force.z) <=
              point.friction * point.force.y + PhysicalTolerance.ACCUMULATED,
          "unilateral circular Coulomb cone",
        );
    }
  });
});

describe("AutoMovieEnginePhysics.prepareSolvePhysicalArticulationTargets rows", (): void => {
  /** The fit's residual tolerance, metres, and the residual it is held to. */
  const SOLVE: number = 1e-8;

  /**
   * How far the fitted turn may miss its closed form, radians: the residual on a
   * unit link moves the turn by at most the residual, here ten times over.
   */
  const TURN: number = 10 * SOLVE;


  /** Borrowed candidate placements for direct primitive arithmetic. */
  type Poses = Readonly<Record<string, IAutoMovieRigidTransform>>;

  /**
   * Dirty articulation preserves published candidates and the dependencies of
   * every residual.
   *
   * Scenarios:
   *
   * 1. Native-coordinate updates achieve an independently predicted angle without
   *    mutating caller or prior candidate poses, and preserve every joint
   *    anchor.
   * 2. A common rotation preserves self distance while changing world-axis and
   *    fixed-world-start rows; omitted, partial and unrelated movement
   *    declarations retain their actual semantics.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Explains preserved published candidates, fixed anchors and which residuals depend on shared, partial or omitted native motion.
   * @evidence contracts/development/testing.md#behavioral-verification Fits an articulated unit link while capturing trial poses, and probes distance, world-axis and fixed-origin rows after common and partial movement.
   * @evidence contracts/development/testing.md#independent-expectations The unit link needs a 30-degree turn to reach the endpoint. A common rigid turn preserves its self distance but may change world-dependent residuals.
   */
  test("linearizes target rows in native coordinates", (): void => {
    const profile: P = PhysicalPointFixtures.profile();
    const targets: Record<string, IAutoMovieRigidTransform> = Object.fromEntries(
      profile.segments.map(
        (
          segment: IAutoMoviePhysicalSegment,
        ): [string, IAutoMovieRigidTransform] => [
          segment.bone,
          structuredClone(segment.neutral),
        ],
      ),
    );
    const original: string = JSON.stringify(targets);
    const published: { poses: Poses; before: string }[] = [];
    const result = requirePhysicalSimulationFixture(AutoMovieEnginePhysics.prepareSolvePhysicalArticulationTargets(
      {
        profile,
        bones: ["carrier"],
      },
    )({
      targets,
      iterations: 24,
      tolerance: SOLVE,
      measure: (poses: Poses): number[] => {
        published.push({ poses, before: JSON.stringify(poses) });
        return [poses.source!.position.y - 1.5];
      },
    }));
    assert.ok(
      nclose(result.residual, 0, SOLVE),
      "endpoint reaches its original goal",
    );
    assert.ok(
      nclose(
        Math.atan2(
          result.targets.source!.position.y - 1,
          result.targets.source!.position.x,
        ),
        Math.PI / 6,
        TURN,
      ),
      "independent unit link requires exactly a thirty-degree turn",
    );
    assert.equal(JSON.stringify(targets), original);
    for (const observation of published)
      assert.equal(
        JSON.stringify(observation.poses),
        observation.before,
        "later probes and rejected backtracks cannot mutate earlier published poses",
      );
    for (const joint of profile.joints) {
      const first: IAutoMovieRigidTransform["position"] =
        AutoMovieEngineVector3.add(
          result.targets[joint.parent]!.position,
          AutoMovieEngineQuaternion.rotateVector(
            result.targets[joint.parent]!.rotation,
            joint.parentFrame.position,
          ),
        );
      const second: IAutoMovieRigidTransform["position"] =
        AutoMovieEngineVector3.add(
          result.targets[joint.child]!.position,
          AutoMovieEngineQuaternion.rotateVector(
            result.targets[joint.child]!.rotation,
            joint.childFrame.position,
          ),
        );
      assert.ok(
        nclose(
          AutoMovieEngineVector3.length(
            AutoMovieEngineVector3.subtract(first, second),
          ),
          0,
          PhysicalTolerance.ROUNDING,
        ),
        "fixed joint anchor " + joint.id,
      );
    }

    const accepted: Record<string, IAutoMovieRigidTransform> = {
      a: targets.source!,
      b: targets.reference!,
    };
    const angle: IAutoMovieRigidTransform["rotation"] =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(90);
    const probe: Record<string, IAutoMovieRigidTransform> = Object.fromEntries(
      Object.entries(accepted).map(
        ([bone, pose]: [string, IAutoMovieRigidTransform]): [
          string,
          IAutoMovieRigidTransform,
        ] => [
          bone,
          {
            position: AutoMovieEngineQuaternion.rotateVector(
              angle,
              pose.position,
            ),
            rotation: AutoMovieEngineQuaternion.multiply(angle, pose.rotation),
          },
        ],
      ),
    );
    const start: IAutoMovieRigidTransform["position"] = {
      ...accepted.a!.position,
    };
    function distance(poses: Poses): number[] {
      return [
        AutoMovieEngineVector3.length(
          AutoMovieEngineVector3.subtract(poses.a!.position, poses.b!.position),
        ),
      ];
    }
    function world(poses: Poses): number[] {
      return [poses.a!.position.y - poses.b!.position.y];
    }
    function weighted(poses: Poses): number[] {
      return [poses.a!.position.x - (start.x + poses.b!.position.x) / 2];
    }
    const rows: IAutoMovieLinearizePhysicalTargetRows.IRows[] = [
      distance,
      world,
      weighted,
    ].map(
      (
        measure: (poses: Poses) => number[],
        index: number,
      ): IAutoMovieLinearizePhysicalTargetRows.IRows => ({
        bones: ["a", "b"],
        rigidInvariant: index === 0,
        measure,
        linearize: (): typeof measure => measure,
      }),
    );
    const model =
      AutoMovieEnginePhysics.prepareLinearizePhysicalTargetRows(rows)(accepted);
    compare(
      "common rigid motion only freezes intrinsic distance",
      model(probe, ["a", "b"]),
      [distance(accepted)[0], world(probe)[0], weighted(probe)[0]],
    );
    compare(
      "unrelated movement keeps all baseline rows",
      model(probe, ["unrelated"]),
      [distance(accepted)[0], world(accepted)[0], weighted(accepted)[0]],
    );
    compare("omission evaluates the complete actual probe", model(probe), [
      distance(probe)[0],
      world(probe)[0],
      weighted(probe)[0],
    ]);
    const partial: Poses = { ...accepted, a: probe.a! };
    compare(
      "a single moved endpoint updates the relative rows",
      model(partial, ["a"]),
      [distance(partial)[0], world(partial)[0], weighted(partial)[0]],
    );

    /** Each scalar row retains its independently evaluated world meaning. */
    function compare(
      label: string,
      actual: readonly number[],
      expected: readonly (number | undefined)[],
    ): void {
      assert.ok(
        actual.length === expected.length &&
          actual.every((value: number, index: number): boolean =>
            nclose(value, expected[index]!, PhysicalTolerance.ROUNDING),
          ),
        label,
      );
    }
  });
});

describe("AutoMovieEnginePhysics joint motor command", (): void => {
  /** Native substep of a 120 Hz world with eight substeps, seconds. */
  const DT: number = 1 / 960;


  /** One axis of a motor command. */
  function axis(
    command: IAutoMoviePhysicalJointMotorCommand.IOutput,
    name: "x" | "y" | "z",
  ): IAutoMoviePhysicalJointMotorCommand.IAxis {
    return command.axes.find(
      (candidate: IAutoMoviePhysicalJointMotorCommand.IAxis): boolean =>
        candidate.axis === name,
    )!;
  }

  /**
   * A three-axis joint with a +-0.6 rad twist about z and the given passive
   * damping.
   */
  function hinge(passiveDamping?: number): IAutoMoviePhysicalJoint {
    const identity: IAutoMovieRigidTransform = {
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    };
    return {
      id: "hinge",
      parent: "root",
      child: "link",
      parentFrame: identity,
      childFrame: identity,
      axes: (["x", "y", "z"] as const).map(
        (name: "x" | "y" | "z"): IAutoMoviePhysicalJointAxis => ({
          axis: name,
          minimum: name === "z" ? -0.6 : -1.2,
          maximum: name === "z" ? 0.6 : 1.2,
          stiffness: 20,
          damping: 1,
          maximumTorque: 3,
          channel: `hinge.${name}`,
          ...(passiveDamping === undefined ? {} : { passiveDamping }),
        }),
      ),
    };
  }

  /**
   * Joint motors command backward-Euler PD on the geodesic error, bounded by the
   * declared torque and twist limits.
   *
   * Scenarios:
   *
   * 1. A single-axis error yields the implicit PD speed (k e) / (c + k dt) with the
   *    declared cap.
   * 2. A rotation past half a turn is driven the short way.
   * 3. A compound rotation reads the geodesic rotation vector, not per-axis 2
   *    asin(q_i).
   * 4. Zero strength commands no active speed; passive damping alone keeps the cap,
   *    nothing keeps none.
   * 5. Feed-forward torque adds f / d and a target speed adds its own value; a
   *    demand above the cap (6 N m against 3) forecasts saturation, an actual
   *    speed at the commanded one does not.
   * 6. A joint at its twist limit is not driven further out.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Defines the implicit PD command and torque and twist bounds, including passive effort, target velocity and feed-forward.
   * @evidence contracts/development/testing.md#behavioral-verification Commands direct motor state for a single axis, a compound and wrapped rotation, zero strength, a torque cap and an occupied limit.
   * @evidence contracts/development/testing.md#independent-expectations Implicit speed is ke/(c + kdt). A 6 N·m demand exceeds the stated 3 N·m cap, and the geodesic rotation vector determines the compound error.
   */
  test("commands an implicit PD speed along the geodesic error", (): void => {
    const joint: IAutoMoviePhysicalJoint = hinge();
    const identity: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
    const zero: { x: number; y: number; z: number } = { x: 0, y: 0, z: 0 };
    const command = AutoMovieEnginePhysics.preparePhysicalJointMotorCommand({
      joint,
      timestep: DT,
    });
    const base: Parameters<typeof command>[0] = {
      current: identity,
      target: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(
        0.3 * (180 / Math.PI),
      ),
      velocity: zero,
      targetVelocity: zero,
      strength: 1,
    };
    const k: number = 20;
    const d: number = 1 + k * DT;
    const plain: IAutoMoviePhysicalJointMotorCommand.IOutput = command(base);
    assert.ok(
      nclose(axis(plain, "z").speed, (k * 0.3) / d, PhysicalTolerance.ROUNDING) &&
        nclose(axis(plain, "z").damping, d, PhysicalTolerance.ROUNDING) &&
        axis(plain, "z").maximumTorque === 3 &&
        nclose(plain.error, 0.3, PhysicalTolerance.ROUNDING) &&
        nclose(axis(plain, "x").speed, 0, PhysicalTolerance.ROUNDING),
      "implicit PD speed and declared cap",
    );

    // 350 degrees about z is -10 degrees on the short arc.
    const around: IAutoMoviePhysicalJointMotorCommand.IOutput = command({
      ...base,
      target: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(
        350,
      ),
    });
    assert.ok(
      nclose(around.error, (10 * Math.PI) / 180, PhysicalTolerance.ROUNDING) &&
        axis(around, "z").speed < 0,
      "short-arc error",
    );

    // A compound rotation of 0.4 rad about (1, 1, 0) / sqrt 2.
    const compound: IAutoMoviePhysicalJointMotorCommand.IOutput = command({
      ...base,
      target: AutoMovieEngineQuaternion.prepareAxisAngle({
        x: Math.SQRT1_2,
        y: Math.SQRT1_2,
        z: 0,
      })(0.4 * (180 / Math.PI)),
    });
    const component: number = 0.4 * Math.SQRT1_2;
    assert.ok(
      nclose(
        axis(compound, "x").speed,
        (k * component) / d,
        PhysicalTolerance.ROUNDING,
      ) &&
        nclose(
          axis(compound, "y").speed,
          (k * component) / d,
          PhysicalTolerance.ROUNDING,
        ) &&
        !nclose(
          axis(compound, "x").speed,
          (k * 2 * Math.asin(Math.sin(0.2) * Math.SQRT1_2)) / d,
          PhysicalTolerance.CONVERGED,
        ),
      "geodesic compound error",
    );

    // Withdrawn strength keeps only passive damping.
    const withdrawn: IAutoMoviePhysicalJointMotorCommand.IOutput = command({
      ...base,
      strength: 0,
    });
    const passive: IAutoMoviePhysicalJoint = hinge(0.5);
    const damped: IAutoMoviePhysicalJointMotorCommand.IOutput =
      AutoMovieEnginePhysics.preparePhysicalJointMotorCommand({
        joint: passive,
        timestep: DT,
      })({
        ...base,
        strength: 0,
      });
    assert.ok(
      axis(withdrawn, "z").speed === 0 &&
        axis(withdrawn, "z").maximumTorque === 0 &&
        axis(damped, "z").speed === 0 &&
        nclose(axis(damped, "z").damping, 0.5, PhysicalTolerance.ROUNDING) &&
        axis(damped, "z").maximumTorque === 3,
      "withdrawn and passive motors",
    );

    // Feed-forward, target speed and saturation forecasts.
    const fed: IAutoMoviePhysicalJointMotorCommand.IOutput = command({
      ...base,
      feedForward: { x: 0, y: 0, z: 2 },
      targetVelocity: { x: 0, y: 0, z: 1.5 },
      velocity: { x: 0, y: 0, z: -100 },
    });
    assert.ok(
      nclose(
        axis(fed, "z").speed,
        (k * 0.3 + d * 1.5 + 2) / d,
        PhysicalTolerance.ROUNDING,
      ) &&
        fed.saturated.includes("z") &&
        plain.saturated.includes("z") &&
        !command({
          ...base,
          velocity: { x: 0, y: 0, z: (k * 0.3) / d },
        }).saturated.includes("z"),
      "feed-forward and target speed",
    );

    // At the +0.6 rad twist limit, a target beyond it commands no outward speed.
    const limited: IAutoMoviePhysicalJointMotorCommand.IOutput = command({
      ...base,
      current: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(
        0.6 * (180 / Math.PI),
      ),
      target: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(
        0.9 * (180 / Math.PI),
      ),
    });
    assert.ok(
      axis(limited, "z").speed <= PhysicalTolerance.ACCUMULATED &&
        limited.error > 0.29,
      "limit-bounded speed",
    );
  });
});

describe("AutoMovieEnginePhysics point projection", (): void => {
  /**
   * How far a projected joint angle may stand from its closed form, radians: the
   * projection's micrometre residual on a lever of order 0.1 m.
   */
  const PROJECTED_ANGLE: number = 1e-5;

  /**
   * Directional reference support follows arbitrary collider offsets and
   * rotation.
   *
   * Scenarios:
   *
   * 1. Moved external spheres produce independently predicted asin solutions.
   * 2. Same-body support follows a rotating shared ancestor in the actual fitter.
   * 3. Capsule endpoints and eight rotated/offset box corners independently predict
   *    support in both directions, for candidate and external references.
   * 4. Numeric-looking string identities remain valid; a missing shape selector
   *    refuses without mutating borrowed input.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Explains directional support in arbitrary reference frames and admission of exact shape identities.
   * @evidence contracts/development/testing.md#behavioral-verification Fits projected support against displaced external spheres and a moving same-body ancestor, queries capsule and box support and tries an absent selector.
   * @evidence contracts/development/testing.md#independent-expectations Sine inversion gives the expected hinge angles. Capsule endpoints and eight transformed box corners independently give support extrema in each direction.
   */
  test("projects support points of moved shapes", async (): Promise<void> => {
    const profile: P = PhysicalPointFixtures.profile();
    const receiver: P = PhysicalFixtures.sphere(0.01);
    const poses: Record<string, IAutoMovieRigidTransform> = Object.fromEntries(
      profile.segments.map(
        (
          segment: IAutoMoviePhysicalSegment,
        ): [string, IAutoMovieRigidTransform] => [
          segment.bone,
          structuredClone(segment.neutral),
        ],
      ),
    );
    const geometry: IAutoMoviePreparePhysicalGeometry.IQueries =
      await Geometry.prepare();
    const base: Bound = {
      ...PhysicalPointFixtures.bound(),
      reference: { type: "shape", body: "123", bone: "root", shape: "surface" },
    };
    function fit(
      bound: Bound,
      height: number,
    ): ReturnType<
      ReturnType<typeof AutoMovieEnginePhysics.preparePlanPhysicalContactTargets>
    > {
      return AutoMovieEnginePhysics.preparePlanPhysicalContactTargets({
        body: "assembly",
        profiles: { assembly: profile, "123": receiver },
        geometry,
        floor: -10,
      })({
        targets: poses,
        actual: {
          assembly: poses,
          "123": {
            root: {
              position: { x: 0, y: height, z: 0 },
              rotation: AutoMovieEngineQuaternion.identity(),
            },
          },
        },
        bindings: [],
        pointBounds: [bound],
      });
    }
    // A translated sphere support is exactly height + radius along world Y.
    for (const height of [1.4, 1.6]) {
      const result = requirePhysicalSimulationFixture(fit(base, height));
      const actual: number = Math.atan2(
        result.targets.source!.position.y - 1,
        result.targets.source!.position.x,
      );
      assert.ok(
        Math.abs(actual - Math.asin(height + 0.01 - 1)) < PROJECTED_ANGLE,
      );
      assert.ok(result.residuals[base.id]! < PhysicalTolerance.CONVERGED);
    }
    const own: Bound = {
      ...base,
      reference: { body: "assembly", bone: "reference", shape: "surface" },
    };
    const same = requirePhysicalSimulationFixture(fit(own, 1));
    const angle: number = Math.atan2(
      same.targets.source!.position.y - 1,
      same.targets.source!.position.x,
    );
    assert.ok(
      Math.abs(angle - Math.PI / 4 - Math.asin(0.01 / Math.SQRT2)) <
        PROJECTED_ANGLE,
    );
    const axis: V = AutoMovieEngineVector3.normalize({ x: 1, y: 2, z: -1 });
    const pose: IAutoMovieRigidTransform = {
      position: { x: 0.4, y: 1.7, z: -0.2 },
      rotation: AutoMovieEngineQuaternion.multiply(
        AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(31),
        AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(67),
      ),
    };
    const shapes: IAutoMoviePhysicalShape[] = [
      {
        id: "surface",
        material: "solid",
        kind: "capsule",
        radius: 0.07,
        halfLength: 0.3,
        transform: {
          position: { x: 0.2, y: -0.1, z: 0.05 },
          rotation: AutoMovieEngineQuaternion.prepareAxisAngle({
            x: 0,
            y: 0,
            z: 1,
          })(23),
        },
      },
      {
        id: "surface",
        material: "solid",
        kind: "box",
        halfExtents: { x: 0.1, y: 0.3, z: 0.2 },
        transform: {
          position: { x: -0.2, y: 0.1, z: 0.05 },
          rotation: AutoMovieEngineQuaternion.prepareAxisAngle({
            x: 0,
            y: 1,
            z: 0,
          })(41),
        },
      },
    ];
    for (const shape of shapes)
      for (const sign of [-1, 1]) {
        receiver.segments[0]!.shapes = [shape];
        const direction: V = AutoMovieEngineVector3.scale(axis, sign);
        const bound: Bound = { ...base, axis: direction };
        const before: string = JSON.stringify({
          profile,
          receiver,
          poses,
          bound,
          pose,
        });
        const center: V = AutoMovieEngineVector3.add(
          pose.position,
          AutoMovieEngineQuaternion.rotateVector(
            pose.rotation,
            shape.transform.position,
          ),
        );
        const rotation: IAutoMovieRigidTransform["rotation"] =
          AutoMovieEngineQuaternion.multiply(
            pose.rotation,
            shape.transform.rotation,
          );
        const vertices: V[] =
          shape.kind === "capsule"
            ? [-1, 1].map((end: number): V =>
                AutoMovieEngineVector3.add(
                  center,
                  AutoMovieEngineQuaternion.rotateVector(rotation, {
                    x: 0,
                    y: end * shape.halfLength,
                    z: 0,
                  }),
                ),
              )
            : [-1, 1].flatMap((x: number): V[] =>
                [-1, 1].flatMap((y: number): V[] =>
                  [-1, 1].map((z: number): V =>
                    AutoMovieEngineVector3.add(
                      center,
                      AutoMovieEngineQuaternion.rotateVector(rotation, {
                        x: x * (shape.kind === "box" ? shape.halfExtents.x : 0),
                        y: y * (shape.kind === "box" ? shape.halfExtents.y : 0),
                        z: z * (shape.kind === "box" ? shape.halfExtents.z : 0),
                      }),
                    ),
                  ),
                ),
              );
        const support: number =
          Math.max(
            ...vertices.map((point: V): number =>
              AutoMovieEngineVector3.dot(point, direction),
            ),
          ) + (shape.kind === "capsule" ? shape.radius : 0);
        const expected: number =
          AutoMovieEngineVector3.dot(poses.source!.position, direction) - support;
        assert.ok(
          Math.abs(
            AutoMovieEnginePhysics.preparePhysicalPointProjection(
              "assembly",
              { assembly: profile, "123": receiver },
              bound,
            )({ "123": { root: pose } }, poses) - expected,
          ) < PhysicalTolerance.ROUNDING,
        );
        const candidateProfile: P = structuredClone(profile);
        candidateProfile.segments.find(
          (segment: IAutoMoviePhysicalSegment): boolean =>
            segment.bone === "reference",
        )!.shapes = [structuredClone(shape)];
        const candidate: Record<string, IAutoMovieRigidTransform> = {
          ...poses,
          reference: pose,
        };
        const ownBound: Bound = {
          ...bound,
          reference: { body: "assembly", bone: "reference", shape: "surface" },
        };
        assert.ok(
          Math.abs(
            AutoMovieEnginePhysics.preparePhysicalPointProjection(
              "assembly",
              { assembly: candidateProfile },
              ownBound,
            )({ assembly: poses }, candidate) - expected,
          ) < PhysicalTolerance.ROUNDING,
        );
        assert.equal(
          JSON.stringify({ profile, receiver, poses, bound, pose }),
          before,
        );
      }
    const local: Bound = {
      ...base,
      source: { bone: "source", localPoint: { x: 0, y: 0, z: 0 } },
      reference: {
        type: "local",
        body: "123",
        bone: "root",
        localPoint: { x: 0, y: 0.4, z: 0 },
      },
      axis: { x: 0, y: 1, z: 0 },
    };
    function measurement(bound: Bound): number {
      return AutoMovieEnginePhysics.preparePhysicalPointProjection(
        "assembly",
        { assembly: profile, "123": receiver },
        bound,
      )(
        {
          "123": {
            root: {
              position: { x: 0, y: 1.7, z: 0 },
              rotation: AutoMovieEngineQuaternion.identity(),
            },
          },
        },
        poses,
      );
    }
    assert.ok(
      nclose(measurement(local), poses.source!.position.y - 2.1, 1e-10),
      "a local pointer applies its offset in the reference's frame",
    );
    const invalid: Bound[] = [
      { ...base, reference: { body: "123", bone: "root", shape: "missing" } },
    ];
    for (const bound of invalid) {
      const refused = fit(bound, 1);
      assert(!refused.success);
      assert.equal(refused.errors[0]!.kind, "relationship");
      assert.equal(refused.errors[0]!.path, "$input.pointBounds[0]");
      assert.equal(refused.errors[0]!.value, bound);
    }
  });
});

describe("AutoMovieEnginePhysics.preparePlanPhysicalContactTargets self-avoidance", (): void => {
  /**
   * Profile-wide avoidance derives enabled pairs from geometry and the joint
   * tree.
   *
   * Scenarios:
   *
   * 1. A folded primitive branch penetrates its trunk without any named part
   *    catalogue.
   * 2. Coupled fitting reduces that penetration while retaining the actual root.
   * 3. Direct neighbours and explicitly excluded overlapping pivot regions stay
   *    excluded.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Explains profile-wide pair admission from geometry and joint adjacency, with fixed-root avoidance and explicit exclusions.
   * @evidence contracts/development/testing.md#behavioral-verification Creates a folded branch that intersects the trunk, fits it with root feedback, and inspects neighbors and a declared excluded pivot pair.
   * @evidence contracts/development/testing.md#independent-expectations Native distance establishes the penetration and the fitter must reduce it. The authored root, original attachment structure and explicit exclusion remain observable.
   */
  test("reduces a folded branch's self-penetration", async (): Promise<void> => {
    const profile: P = PhysicalModelFixtures.quadrupod();
    const geometry: IAutoMoviePreparePhysicalGeometry.IQueries = await Geometry.prepare();
    const neutral: Record<string, IAutoMovieRigidTransform> = Object.fromEntries(
      profile.segments.map(
        (
          segment: IAutoMoviePhysicalSegment,
        ): [string, IAutoMovieRigidTransform] => [
          segment.bone,
          structuredClone(segment.neutral),
        ],
      ),
    );
    const joint: IAutoMoviePhysicalJoint = profile.joints.find(
      (candidate: IAutoMoviePhysicalJoint): boolean =>
        candidate.child === "upper-0",
    )!;
    const targets = AutoMovieEnginePhysics.prepareSetPhysicalTargetJointRotation(
      joint,
      ["upper-0", "lower-0", "support-0"],
    )(
      neutral,
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(-85),
    );
    const fitted = requirePhysicalSimulationFixture(AutoMovieEnginePhysics.preparePlanPhysicalContactTargets({
      body: "mechanism",
      profiles: { mechanism: profile },
      selfAvoidance: { iterations: 24, tolerance: 0.0001 },
      geometry,
      floor: -10,
    })({ targets, actual: { mechanism: targets }, bindings: [] }));
    const before: number = penetration(targets);
    const after: number = penetration(fitted.targets);
    assert.ok(
      before > 0.02 && after < before / 2,
      "independent branch collision is present and reduced",
    );
    assert.deepEqual(
      fitted.targets.body,
      targets.body,
      "fitting retains actual root",
    );
    assert.ok(
      AutoMovieEnginePhysics.isPhysicalProfilePairExcluded(
        profile,
        "body",
        "upper-0",
      ),
      "joint neighbours excluded",
    );
    const excluded: P = {
      ...profile,
      collisionExclusions: [
        {
          a: "body",
          b: "lower-0",
          reason: "Explicitly overlapping test pivot region",
        },
      ],
    };
    assert.ok(
      AutoMovieEnginePhysics.isPhysicalProfilePairExcluded(
        excluded,
        "lower-0",
        "body",
      ),
      "provider pivot exclusion retained",
    );

    const shifted: Record<string, IAutoMovieRigidTransform> =
      structuredClone(targets);
    shifted.body!.position.x += 0.2;
    const connected = requirePhysicalSimulationFixture(AutoMovieEnginePhysics.preparePlanPhysicalContactTargets({
      body: "mechanism",
      profiles: { mechanism: profile },
      selfAvoidance: { iterations: 24, tolerance: 0.0001 },
      geometry,
      floor: -10,
    })({ targets: shifted, actual: { mechanism: targets }, bindings: [] }));
    for (const connection of profile.joints) {
      const parent: IAutoMovieRigidTransform =
        connected.targets[connection.parent]!;
      const child: IAutoMovieRigidTransform =
        connected.targets[connection.child]!;
      const first: IAutoMovieRigidTransform["position"] = AutoMovieEngineVector3.add(
        parent.position,
        AutoMovieEngineQuaternion.rotateVector(
          parent.rotation,
          connection.parentFrame.position,
        ),
      );
      const second: IAutoMovieRigidTransform["position"] = AutoMovieEngineVector3.add(
        child.position,
        AutoMovieEngineQuaternion.rotateVector(
          child.rotation,
          connection.childFrame.position,
        ),
      );
      assert.ok(
        AutoMovieEngineVector3.length(AutoMovieEngineVector3.subtract(first, second)) <
          PhysicalTolerance.ACCUMULATED,
        "root-only feedback cannot disconnect " + connection.id,
      );
    }

    /** Observe the worst actual enabled penetration through native geometry. */
    function penetration(
      poses: Record<string, IAutoMovieRigidTransform>,
    ): number {
      let result: number = 0;
      for (const [index, first] of profile.segments.entries())
        for (const second of profile.segments.slice(index + 1)) {
          if (AutoMovieEnginePhysics.isPhysicalProfilePairExcluded(profile, first.bone, second.bone))
            continue;
          for (const a of first.shapes)
            for (const b of second.shapes)
              result = Math.max(
                result,
                -(
                  geometry.contact(
                    {
                      body: "mechanism",
                      bone: first.bone,
                      shape: a,
                      pose: poses[first.bone]!,
                    },
                    {
                      body: "mechanism",
                      bone: second.bone,
                      shape: b,
                      pose: poses[second.bone]!,
                    },
                    0,
                  )?.separation ?? 0
                ),
              );
        }
      return result;
    }
  });
});

describe("AutoMovieEnginePhysics separation derivative", (): void => {
  /** The probe's step across a tangency, metres: a tenth of a millimetre. */
  const PROBE: number = 1e-4;

  /**
   * How far a native signed distance may stand from its closed form near a
   * tangency, metres: the native query's micrometre resolution.
   */
  const NATIVE: number = 1e-6;

  /**
   * How far the linear model may miss the native distance after a small rigid
   * motion, metres: its second-order remainder, the motion's square over the
   * shapes' radius of order 0.1 m, under 2e-5 for motions of about a millimetre.
   */
  const FIRST_ORDER: number = 2e-5;

  /**
   * Prepared self-separation rows follow local changes in signed distance.
   *
   * Scenarios:
   *
   * 1. For every sphere, capsule and box pair, a positive gap yields an inactive
   *    zero row even when probed into overlap.
   * 2. At exact native tangency the row is either inactive or matches the native
   *    first-order change. Within 1 mm of capsule-box tangency, the wire and
   *    contact distances agree with the exterior-axis oracle at 1e-9 m and 1e-6 m
   *    respectively. Overlaps deeper than 1e-6 m yield a contact receipt.
   * 3. In deep overlap, small rigid translations and rotations of either collider
   *    change the linear model as native signed distance changes.
   * 4. A slide that removes the overlap exposes the frozen witness as local only;
   *    re-linearizing at the new pose follows native distance.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes linearized separation at clear, tangent and deeply overlapping shape pairs and the local validity of frozen witnesses.
   * @evidence contracts/development/testing.md#behavioral-verification Probes sphere, capsule and box pairs under rigid translations and rotations, then relinearizes after a slide clears overlap.
   * @evidence contracts/development/testing.md#independent-expectations Clear pairs keep a zero row. An independent axis-to-box minimization less the radius resolves near tangency. Native distance gives the comparison for local derivatives.
   */
  test("linearizes shape separation like native signed distance", async (): Promise<void> => {
    const geometry: IAutoMoviePreparePhysicalGeometry.IQueries =
      await Geometry.prepare();
    const shapes: IAutoMoviePhysicalShape[] = [
      {
        id: "surface",
        material: "solid",
        kind: "sphere",
        radius: 0.1,
        transform: {
          position: { x: 0.01, y: 0, z: -0.02 },
          rotation: AutoMovieEngineQuaternion.identity(),
        },
      },
      {
        id: "surface",
        material: "solid",
        kind: "capsule",
        radius: 0.08,
        halfLength: 0.15,
        transform: {
          position: { x: 0, y: 0.02, z: 0 },
          rotation: AutoMovieEngineQuaternion.prepareAxisAngle({
            x: 0,
            y: 0,
            z: 1,
          })(30),
        },
      },
      {
        id: "surface",
        material: "solid",
        kind: "box",
        halfExtents: { x: 0.1, y: 0.12, z: 0.09 },
        transform: {
          position: { x: -0.02, y: 0, z: 0.01 },
          rotation: AutoMovieEngineQuaternion.prepareAxisAngle({
            x: 1,
            y: 0,
            z: 0,
          })(25),
        },
      },
    ];
    const approach: IAutoMovieVector3 = unit({ x: 1, y: 0.3, z: -0.2 });
    const first: IAutoMovieRigidTransform = {
      position: { x: 0, y: 1, z: 0 },
      rotation: AutoMovieEngineQuaternion.prepareAxisAngle(
        unit({ x: 1, y: 2, z: 3 }),
      )(23),
    };
    const secondRotation: IAutoMovieRigidTransform["rotation"] =
      AutoMovieEngineQuaternion.prepareAxisAngle(unit({ x: -2, y: 1, z: 1 }))(41);
    const probes: IAutoMovieRigidTransform[] = [
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 1, z: 0 },
      { x: 0, y: 0, z: 1 },
    ].flatMap((axis: IAutoMovieVector3): IAutoMovieRigidTransform[] => {
      const rotate = AutoMovieEngineQuaternion.prepareAxisAngle(axis);
      return [-1, 1].map(
        (sign): IAutoMovieRigidTransform => ({
          position: AutoMovieEngineVector3.scale(axis, sign * 0.001),
          rotation: rotate(sign * 0.05),
        }),
      );
    });
    const findings: string[] = [];
    for (const [index, a] of shapes.entries())
      for (const b of shapes.slice(index)) {
        const label: string = `${a.kind}-${b.kind}`;
        const firstCollider = { body: "a", bone: "root", shape: a };
        const secondCollider = { body: "b", bone: "root", shape: b };
        const linearize =
          AutoMovieEnginePhysics.prepareLinearizePhysicalSeparation(
            geometry,
            firstCollider,
            secondCollider,
          );
        const contact: (
          poseA: IAutoMovieRigidTransform,
          poseB: IAutoMovieRigidTransform,
        ) => IAutoMoviePhysicalShapePairContact =
          AutoMovieEnginePhysics.prepareShapePairContact(a, b);
        function place(distance: number): IAutoMovieRigidTransform {
        return {
          position: AutoMovieEngineVector3.add(
            first.position,
            AutoMovieEngineVector3.scale(approach, distance),
          ),
          rotation: secondRotation,
        };
      }
        function signed(
          poseA: IAutoMovieRigidTransform,
          poseB: IAutoMovieRigidTransform,
        ): number {
        return contact(poseA, poseB).distance;
      }
        let near: number = 0;
        let far: number = 1;
        for (let iteration: number = 0; iteration < 48; ++iteration) {
          const middle: number = (near + far) / 2;
          if (signed(first, place(middle)) < 0) near = middle;
          else far = middle;
        }
        const tangent: number = (near + far) / 2;
        if (a.kind === "capsule" && b.kind === "box") {
          const wire = AutoMovieEnginePhysics.preparePhysicalShapePairDistance(
            a,
            b,
          );
          const reverse = AutoMovieEnginePhysics.preparePhysicalShapePairDistance(
            b,
            a,
          );
          for (const step of [-10, -3, -1, 0, 1, 3, 10]) {
            const pose: IAutoMovieRigidTransform = place(tangent + step * PROBE);
            const expected: number = capsuleBoxSeparation(a, first, b, pose);
            const measured: number = signed(first, pose);
            const distance: number = wire(first, pose);
            const reversed: number = reverse(pose, first);
            const touching: boolean =
              geometry.contact(
                { ...firstCollider, pose: first },
                { ...secondCollider, pose },
                0,
              ) !== null;
            if (
              !(Math.abs(measured - expected) < NATIVE) ||
              !(Math.abs(distance - expected) <= PhysicalTolerance.ACCUMULATED) ||
              !(Math.abs(reversed - expected) <= PhysicalTolerance.ACCUMULATED) ||
              (expected < -NATIVE && !touching)
            )
              findings.push(
                `${label} ${step}e-4 native ${measured} wires ${distance}/${reversed} oracle ${expected} touching ${touching}`,
              );
          }
        }

        // 1. Separated colliders keep a zero row everywhere.
        const apart: IAutoMovieRigidTransform = place(tangent + 0.02);
        const inactive = linearize(first, apart);
        if (
          geometry.contact(
            { ...firstCollider, pose: first },
            { ...secondCollider, pose: apart },
            0,
          ) !== null ||
          inactive(first, apart) !== 0 ||
          inactive(first, place(tangent - 0.05)) !== 0
        )
          findings.push(`${label} positive gap is active`);

        // 2. Exact tangency is inactive or first-order exact.
        const touching: IAutoMovieRigidTransform = place(tangent);
        const separation: number = signed(first, touching);
        const boundary = linearize(first, touching);
        const pressed: IAutoMovieRigidTransform = place(tangent - 0.001);
        if (
          !(Math.abs(separation) < NATIVE) ||
          (separation >= 0
            ? boundary(first, pressed) !== 0
            : !(
                Math.abs(boundary(first, pressed) - signed(first, pressed)) <
                FIRST_ORDER
              ))
        )
          findings.push(
            `${label} tangency ${separation} model ${boundary(first, pressed)} native ${signed(first, pressed)}`,
          );

        // 3. Deep overlap follows native first-order change for each probe.
        const deep: IAutoMovieRigidTransform = place(tangent - 0.04);
        const depth: number = signed(first, deep);
        const model = linearize(first, deep);
        if (
          !(depth < -0.02) ||
          !(Math.abs(model(first, deep) - depth) < PhysicalTolerance.ROUNDING)
        )
          findings.push(`${label} current ${depth} ${model(first, deep)}`);
        for (const { position, rotation } of probes) {
          const moved: IAutoMovieRigidTransform = {
            position: AutoMovieEngineVector3.add(deep.position, position),
            rotation: deep.rotation,
          };
          const turnedA: IAutoMovieRigidTransform = turn(first, rotation);
          const turnedB: IAutoMovieRigidTransform = turn(deep, rotation);
          for (const { name, poseA, poseB } of [
            { name: "translate b", poseA: first, poseB: moved },
            { name: "rotate a", poseA: turnedA, poseB: deep },
            { name: "rotate b", poseA: first, poseB: turnedB },
          ]) {
            const error: number = Math.abs(
              model(poseA, poseB) - signed(poseA, poseB),
            );
            if (!(error < FIRST_ORDER))
              findings.push(
                `${label} ${name} ${JSON.stringify(position)}: ${error}`,
              );
          }
        }

        // 4. A frozen witness is local; refreshing follows the native measure.
        const normal: IAutoMovieVector3 = contact(first, deep).normal;
        const slid: IAutoMovieRigidTransform = {
          position: AutoMovieEngineVector3.add(
            deep.position,
            AutoMovieEngineVector3.scale(
              unit(AutoMovieEngineVector3.cross(normal, { x: 0, y: 1, z: 0 })),
              0.6,
            ),
          ),
          rotation: deep.rotation,
        };
        const refreshed = linearize(first, slid);
        if (
          !(signed(first, slid) > 0) ||
          !(model(first, slid) < -0.02) ||
          refreshed(first, slid) !== 0
        )
          findings.push(
            `${label} slide native ${signed(first, slid)} frozen ${model(first, slid)} refreshed ${refreshed(first, slid)}`,
          );
      }
    assert.deepEqual(
      findings,
      [],
      "every shape pair's separation row follows native signed distance",
    );

    /** Apply a probe rotation about the pose's origin. */
    function turn(
      pose: IAutoMovieRigidTransform,
      rotation: IAutoMovieRigidTransform["rotation"],
    ): IAutoMovieRigidTransform {
      return {
        position: pose.position,
        rotation: AutoMovieEngineQuaternion.normalize(
          AutoMovieEngineQuaternion.multiply(rotation, pose.rotation),
        ),
      };
    }

    /** Normalize a nonzero direction. */
    function unit(vector: IAutoMovieVector3): IAutoMovieVector3 {
      return AutoMovieEngineVector3.scale(
        vector,
        1 / AutoMovieEngineVector3.length(vector),
      );
    }
  });
});

describe("AutoMovieEnginePhysics.preparePlanPhysicalContactTargets", (): void => {
  /** How far an anchor, a range or an untouched bone may move, rounding. */
  const KEPT: number = 1e-9;

  /** Poses by bone. */
  type Poses = Record<string, IAutoMovieRigidTransform>;

  /**
   * `preparePlanPhysicalContactTargets`'s self-avoidance fit resolves a body's own
   * overlap through its free joint coordinates, holding the root, every anchor,
   * every joint range and the unrelated legs, and claims nothing it cannot
   * reach.
   *
   * Scenarios, the quadrupod's first leg folded -85 degrees about Z into the
   * third:
   *
   * 1. With the colliding branches recast as boxes, capsules or spheres, a native
   *    penetration over 2 cm is at least halved, the root, anchors, ranges and
   *    legs 1 and 3 kept.
   * 2. With the folded joint locked at its angle the free coordinates still halve
   *    the overlap, the lock kept.
   * 3. With every coordinate of legs 0 and 2 locked the targets and the penetration
   *    stay as they were.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes native self-contact fitting with fixed root, anchor and joint-lock constraints.
   * @evidence contracts/development/testing.md#behavioral-verification Folds one branch of a quadrupod into another, repeats with boxes, capsules and spheres, and progressively locks the relevant joints.
   * @evidence contracts/development/testing.md#independent-expectations Original native overlap exceeds 2 cm. Available coordinates must at least halve it; a fully locked pair keeps the original targets and penetration.
   */
  test("resolves a folded leg's own overlap through its free coordinates", async (): Promise<void> => {
    const geometry: IAutoMoviePreparePhysicalGeometry.IQueries =
      await Geometry.prepare();
    const foldRotation = AutoMovieEngineQuaternion.prepareAxisAngle({
      x: 0,
      y: 0,
      z: 1,
    })(-85);

    /** The fold: upper-0 and its descendants turn -85 degrees about Z. */
    function fold(model: P): Poses {
      const targets: Poses = Object.fromEntries(
        model.segments.map((segment) => [segment.bone, segment.neutral]),
      );
      return AutoMovieEnginePhysics.prepareSetPhysicalTargetJointRotation(
        model.joints.find((joint) => joint.child === "upper-0")!,
        ["upper-0", "lower-0", "support-0"],
      )(targets, foldRotation);
    }
    /** The self-avoidance fit with the root held at its actual pose. */
    function plan(model: P, targets: Poses): Poses {
      return requirePhysicalSimulationFixture(AutoMovieEnginePhysics.preparePlanPhysicalContactTargets({
        body: "mechanism",
        profiles: { mechanism: model },
        selfAvoidance: { iterations: 24, tolerance: 0.0001 },
        geometry,
        floor: -10,
      })({
        targets,
        actual: { mechanism: structuredClone(targets) },
        bindings: [],
      })).targets;
    }
    /** Every declared coordinate of the named joints locked at its angle. */
    function lock(model: P, targets: Poses, children: readonly string[]): P {
      return {
        ...model,
        joints: model.joints.map((joint: IAutoMoviePhysicalJoint) => {
          if (!children.includes(joint.child)) return joint;
          const measure =
            AutoMovieEnginePhysics.prepareMeasurePhysicalJointLimits(joint);
          const angles = measure(
            targets[joint.parent]!,
            targets[joint.child]!,
          );
          return {
            ...joint,
            axes: joint.axes.map((axis) => {
              const angle: number = angles.find(
                (e) => e.axis === axis.axis,
              )!.angle;
              return { ...axis, minimum: angle, maximum: angle };
            }),
          };
        }),
      };
    }
    /** The largest position or quaternion component change over shared bones. */
    function moved(from: Poses, to: Poses): number {
      let result: number = 0;
      for (const [bone, pose] of Object.entries(from)) {
        const next: IAutoMovieRigidTransform = to[bone]!;
        const sign: number =
          pose.rotation.x * next.rotation.x +
            pose.rotation.y * next.rotation.y +
            pose.rotation.z * next.rotation.z +
            pose.rotation.w * next.rotation.w <
          0
            ? -1
            : 1;
        result = Math.max(
          result,
          AutoMovieEngineVector3.distance(pose.position, next.position),
          ...(["x", "y", "z", "w"] as const).map((axis) =>
            Math.abs(pose.rotation[axis] - sign * next.rotation[axis]),
          ),
        );
      }
      return result;
    }
    /** The root, the anchors, the ranges and the untouched legs as declared. */
    function admitted(
      model: P,
      initial: Poses,
      poses: Poses,
      still: readonly string[],
    ): boolean {
      return (
        moved({ body: initial.body! }, { body: poses.body! }) <= KEPT &&
        model.joints.every((joint: IAutoMoviePhysicalJoint): boolean => {
          const parent = poses[joint.parent]!;
          const child = poses[joint.child]!;
          const gap: number = AutoMovieEngineVector3.distance(
            AutoMovieEngineVector3.add(
              parent.position,
              AutoMovieEngineQuaternion.rotateVector(
                parent.rotation,
                joint.parentFrame.position,
              ),
            ),
            AutoMovieEngineVector3.add(
              child.position,
              AutoMovieEngineQuaternion.rotateVector(
                child.rotation,
                joint.childFrame.position,
              ),
            ),
          );
          return (
            gap < KEPT &&
            AutoMovieEnginePhysics.prepareMeasurePhysicalJointLimits(joint)(
              parent,
              child,
            ).every((entry): boolean => entry.violation < KEPT)
          );
        }) &&
        still.every((leg: string): boolean =>
          ["upper", "lower", "support"].every(
            (part: string): boolean =>
              moved(
                { [`${part}-${leg}`]: initial[`${part}-${leg}`]! },
                { [`${part}-${leg}`]: poses[`${part}-${leg}`]! },
              ) <= KEPT,
          ),
        )
      );
    }
    /** The worst native penetration across the profile's enabled pairs. */
    function preparePenetration(model: P): (poses: Poses) => number {
      const candidates = model.segments.flatMap((segment, index) =>
        model.segments
          .slice(index + 1)
          .filter(
            (other) =>
              !AutoMovieEnginePhysics.isPhysicalProfilePairExcluded(
                model,
                segment.bone,
                other.bone,
              ),
          )
          .flatMap((other) =>
            segment.shapes.flatMap((a) =>
              other.shapes.map(
                (b) =>
                  [
                    { body: "mechanism", bone: segment.bone, shape: a },
                    { body: "mechanism", bone: other.bone, shape: b },
                  ] as const,
              ),
            ),
          ),
      );
      return (poses: Poses): number =>
        candidates.reduce(
          (maximum, [a, b]) =>
            Math.max(
              maximum,
              -(
                geometry.contact(
                  { ...a, pose: poses[a.bone]! },
                  { ...b, pose: poses[b.bone]! },
                  0,
                )?.separation ?? 0
              ),
            ),
          0,
        );
    }

    // 1. Recast branches.
    const recasts: [
      string,
      (shape: IAutoMoviePhysicalShape) => IAutoMoviePhysicalShape,
    ][] = [
      ["box", (shape) => shape],
      [
        "capsule",
        (shape) => ({
          id: shape.id,
          material: shape.material,
          transform: shape.transform,
          kind: "capsule",
          radius: 0.05,
          halfLength: 0.175,
        }),
      ],
      [
        "sphere",
        (shape) => ({
          id: shape.id,
          material: shape.material,
          transform: shape.transform,
          kind: "sphere",
          radius: 0.12,
        }),
      ],
    ];
    for (const [kind, recast] of recasts) {
      const original: P = PhysicalModelFixtures.quadrupod();
      const profile: P = {
        ...original,
        segments: original.segments.map(
          (segment: IAutoMoviePhysicalSegment): IAutoMoviePhysicalSegment =>
            segment.bone === "lower-0" || segment.bone === "upper-2"
              ? { ...segment, shapes: segment.shapes.map(recast) }
              : segment,
        ),
      };
      const folded: Poses = fold(profile);
      const penetration = preparePenetration(profile);
      const before: number = penetration(folded);
      const fitted: Poses = plan(profile, folded);
      assert.ok(
        before > 0.02 &&
          penetration(fitted) < before / 2 &&
          admitted(profile, folded, fitted, ["1", "3"]),
        `${kind} branches resolved`,
      );
    }

    // 2-3. Locks.
    const profile: P = PhysicalModelFixtures.quadrupod();
    const folded: Poses = fold(profile);
    const penetration = preparePenetration(profile);
    const before: number = penetration(folded);
    const partial: P = lock(profile, folded, ["upper-0"]);
    const steered: Poses = plan(partial, folded);
    assert.ok(
      penetration(steered) < before / 2 &&
        admitted(partial, folded, steered, ["1", "3"]),
      "around a locked joint",
    );
    const sealed: P = lock(
      profile,
      folded,
      ["0", "2"].flatMap((leg) =>
        ["upper", "lower", "support"].map((part) => `${part}-${leg}`),
      ),
    );
    const stuck: Poses = plan(sealed, folded);
    assert.ok(
      Math.abs(penetration(stuck) - before) < KEPT &&
        moved(folded, stuck) < KEPT,
      "an unreachable overlap is not claimed",
    );
  });
});

describe("AutoMovieEnginePhysics.preparePlanPhysicalRootSupportTargets", (): void => {
  /**
   * Actual-root feedback retains independently planted endpoints without moving
   * the root or solved bodies.
   *
   * Scenarios:
   *
   * 1. A displaced actual root stays fixed while every planted endpoint remains
   *    near its authored position and the borrowed targets stay intact.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes compensating actual root displacement while retaining planted world endpoints and borrowed goals.
   * @evidence contracts/development/testing.md#behavioral-verification Plans support on a typed quadrupod after shifting the actual root 0.03 m in x and reads each returned planted segment.
   * @evidence contracts/development/testing.md#independent-expectations The actual root position is the unmodified premise. Each planted segment must stay within 0.003 m of its original target and the source targets must remain identical.
   */
  test("keeps a displaced root while planted endpoints stay", (): void => {
    const profile: IAutoMoviePhysicalProfile = PhysicalModelFixtures.quadrupod();
    const body: ReturnType<typeof PhysicalSupportFixtures.body> =
      PhysicalSupportFixtures.body(profile, 0);
    body.supportTracking = {
      pattern: body.balance!.pattern,
      stiffness: 1000,
      damping: 100,
      maximumForce: 100,
      iterations: 48,
      tolerance: 0.0001,
    };
    const targets: Record<string, IAutoMovieRigidTransform> =
      body.targets[0]!.segments;
    const before: string = JSON.stringify(targets);
    const actual: IAutoMovieRigidTransform = structuredClone(targets.body!);
    actual.position.x += 0.03;
    const actualBefore: string = JSON.stringify(actual);
    const plan = AutoMovieEnginePhysics.preparePlanPhysicalRootSupportTargets(
      body,
      "body",
    );
    const planned: ReturnType<typeof plan> = plan({ targets }, actual);
    const findings: string[] = [];
    if (
      AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(planned.body!.position, actual.position),
      ) > PhysicalTolerance.ROUNDING
    )
      findings.push("feedback changed the actual-root premise");
    for (const limb of body.supportTracking.pattern.limbs) {
      const error: number = AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(
          planned[limb.bone]!.position,
          targets[limb.bone]!.position,
        ),
      );
      if (error > 0.003)
        findings.push(`${limb.bone}: root-error compensation ${error}`);
    }
    if (JSON.stringify(targets) !== before || JSON.stringify(actual) !== actualBefore)
      findings.push("authored inputs mutated");
    assert.deepEqual(
      findings,
      [],
      "root error does not become planted support drift",
    );
  });
});

describe("AutoMovieEnginePhysics.preparePlanPhysicalSupportTargets", (): void => {
  /** How far a support endpoint may miss its goal, metres: the solve's tolerance. */
  const ENDPOINT: number = 0.005;

  /** How far a joint's two anchors may part, metres: rounding. */
  const ANCHOR: number = 1e-10;

  /** The planner's lowest root drop, metres. */
  const MAXIMUM_DROP: number = 0.15;

  /** Each segment at its neutral pose. */
  function neutral(profile: IProfile): Record<string, IAutoMovieRigidTransform> {
    const out: Record<string, IAutoMovieRigidTransform> = {};
    for (const segment of profile.segments) out[segment.bone] = segment.neutral;
    return out;
  }

  /** The profile the planner reads. */
  type IProfile = IAutoMoviePhysicalProfile;

  /** Whether every joint's parent and child anchors coincide. */
  function articulated(
    profile: IProfile,
    targets: Record<string, IAutoMovieRigidTransform>,
  ): boolean {
    return profile.joints.every(
      (joint: IProfile["joints"][number]): boolean =>
        AutoMovieEngineVector3.distance(
          AutoMovieEnginePhysics.preparePhysicalSupportPoint(
            joint.parentFrame.position,
          )(targets[joint.parent]!),
          AutoMovieEnginePhysics.preparePhysicalSupportPoint(
            joint.childFrame.position,
          )(targets[joint.child]!),
        ) <= ANCHOR,
    );
  }

  /**
   * `planPhysicalSupportTargets` reaches each support's distal point to its goal
   * over its own chain, lowering the root only by what a straight leg still
   * lacks, keeps the other supports on theirs, and leaves every joint
   * articulated.
   *
   * Scenarios:
   *
   * 1. The stickman's left shin tip, the capsule's far end, moved 0.18 m forward:
   *    the root drops by more than 0 and less than 0.15 m, both shin tips end on
   *    their goals within 5 mm, and the joints stay articulated.
   * 2. The quadrupod's first support reached 0.2 or 0.45 m along +X: the root drops
   *    by `max(0, (hip - ankle) - sqrt(0.9^2 - reach^2))` from the fixture's own
   *    bent-knee anchors, none at 0.2 m and some at 0.45 m; every support ends on
   *    its goal and the joints stay articulated.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Defines distal endpoint fitting per support and root lowering only where remaining chain reach requires it.
   * @evidence contracts/development/testing.md#behavioral-verification Reaches a posed stickman shin and two quadrupod reaches with fixed other supports, then checks endpoint and articulated anchors.
   * @evidence contracts/development/testing.md#independent-expectations The quadrupod's 0.9 m reach gives a vertical allowance √(0.9² − reach²). The 0.2 m reach needs no drop while 0.45 m does.
   */
  test("moves supports to their targets through the body", (): void => {
    // 1. The stickman's shin tips.
    const stickman: IProfile = PhysicalModelFixtures.stickman().profile;
    const standing: Record<string, IAutoMovieRigidTransform> = neutral(stickman);
    function shin(side: "left" | "right"): IAutoMoviePhysicalSegment {
      return stickman.segments.find(
        (segment: IAutoMoviePhysicalSegment): boolean =>
          segment.bone === `${side}LowerLeg`,
      )!;
    }
    function tip(side: "left" | "right"): IAutoMovieVector3 {
      const shape = shin(side).shapes[0]!;
      const reach: number =
        shape.kind === "capsule" ? shape.halfLength + shape.radius : 0;
      return AutoMovieEngineVector3.add(
        shape.transform.position,
        AutoMovieEngineQuaternion.rotateVector(shape.transform.rotation, {
          x: 0,
          y: -reach,
          z: 0,
        }),
      );
    }
    const biped: IAutoMovieFootfallPattern = {
      id: "stickman-shin-tips",
      minimumSupports: 1,
      limbs: (["left", "right"] as const).map((side, index: number) => ({
        bone: shin(side).bone,
        localPoint: tip(side),
        chain: [`${side}UpperLeg`, shin(side).bone],
        phase: index / 2,
        duty: 0.6,
        offset: { forward: 0, left: shin(side).neutral.position.x },
        stride: [{ speed: 0, length: 0.4 }],
      })),
    };
    const moving = biped.limbs[0]!;
    const start: IAutoMovieVector3 =
      AutoMovieEnginePhysics.preparePhysicalSupportPoint(moving.localPoint!)(
        standing[moving.bone]!,
      );
    const goal: IAutoMovieVector3 = { ...start, z: start.z + 0.18 };
    const stepped = AutoMovieEnginePhysics.preparePlanPhysicalSupportTargets({
      profile: stickman,
      pattern: biped,
      iterations: 64,
      tolerance: 0.0001,
    })({
      targets: standing,
      goals: { [moving.bone]: goal },
      maximumRootDrop: MAXIMUM_DROP,
    });
    assert.ok(
      stepped.rootDrop > 0 &&
        stepped.rootDrop < MAXIMUM_DROP &&
        biped.limbs.every(
          (limb): boolean =>
            AutoMovieEngineVector3.distance(
              AutoMovieEnginePhysics.preparePhysicalSupportPoint(
                limb.localPoint!,
              )(stepped.targets[limb.bone]!),
              limb === moving
                ? goal
                : AutoMovieEnginePhysics.preparePhysicalSupportPoint(
                    limb.localPoint!,
                  )(standing[limb.bone]!),
            ) <= ENDPOINT,
        ) &&
        articulated(stickman, stepped.targets),
      "the stickman's shin tips",
    );

    // 2. The quadrupod's reach and root drop.
    const quadrupod: IProfile = PhysicalModelFixtures.quadrupod();
    const rest: Record<string, IAutoMovieRigidTransform> = neutral(quadrupod);
    const quadruped: IAutoMovieFootfallPattern = {
      id: "four-independent-chains",
      minimumSupports: 3,
      limbs: [0, 1, 2, 3].map((index: number) => ({
        bone: `support-${index}`,
        chain: [`upper-${index}`, `lower-${index}`, `support-${index}`],
        reach: {
          root: `upper-${index}`,
          middle: `lower-${index}`,
          tip: `support-${index}`,
        },
        phase: index / 4,
        duty: 0.75,
        offset: { forward: 0, left: 0 },
        stride: [{ speed: 0, length: 0.6 }],
      })),
    };
    function anchor(child: string): IAutoMovieVector3 {
      const joint = quadrupod.joints.find((j) => j.child === child)!;
      return AutoMovieEnginePhysics.preparePhysicalSupportPoint(
        joint.parentFrame.position,
      )(rest[joint.parent]!);
    }
    let reached: boolean = true;
    for (const reach of [0.2, 0.45]) {
      const target: IAutoMovieVector3 = {
        ...rest["support-0"]!.position,
        x: rest["support-0"]!.position.x + reach,
      };
      const planned = AutoMovieEnginePhysics.preparePlanPhysicalSupportTargets({
        profile: quadrupod,
        pattern: quadruped,
        iterations: 48,
        tolerance: 0.0001,
      })({
        targets: rest,
        goals: { "support-0": target },
        maximumRootDrop: MAXIMUM_DROP,
      });
      const drop: number = Math.max(
        0,
        anchor("upper-0").y -
          anchor("support-0").y -
          Math.sqrt(0.81 - reach ** 2),
      );
      reached &&=
        reach > 0.2 === drop > 0 &&
        Math.abs(planned.rootDrop - drop) <= ANCHOR &&
        quadruped.limbs.every(
          (limb): boolean =>
            AutoMovieEngineVector3.distance(
              planned.targets[limb.bone]!.position,
              limb.bone === "support-0" ? target : rest[limb.bone]!.position,
            ) <= ENDPOINT,
        ) &&
        articulated(quadrupod, planned.targets);
    }
    assert.ok(reached, "the quadrupod's reach");
  });
});

describe("AutoMovieEnginePhysics.prepareProjectPhysicalJointVelocity", (): void => {
  /**
   * How far a projected joint may stand past its maximum after one step, radians:
   * the step's 1e-5 s times rates of order a thousand radians a second in
   * rounding, under 1e-8.
   */
  const PROJECTED: number = 1e-8;

  /**
   * Motor intent respects the actual differential of compound twist limits.
   *
   * Scenarios:
   *
   * 1. A bend at a transverse limit rejects outward coupled velocity, including
   *    quaternion sign equivalence.
   * 2. An interior velocity remains unchanged, and a full-turn axis remains free.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Explains coupled boundary projection for compound twist and equivalent quaternion signs, while interior and full-turn axes remain free.
   * @evidence contracts/development/testing.md#behavioral-verification Projects an outward bend at a transverse limit and repeats with the quaternion negated, an interior fixture and a full-turn limit.
   * @evidence contracts/development/testing.md#independent-expectations The independently perturbed compound coordinate goes outward before projection. The projected derivative stays tangent and the unconstrained command stays equal.
   */
  test("rejects outward coupled velocity at a limit", (): void => {
    const axis: IAutoMoviePhysicalJointAxis = {
      axis: "y",
      minimum: -0.7,
      maximum: 0.7,
      stiffness: 10,
      damping: 1,
      maximumTorque: 10,
      channel: "transverse",
    };
    const raw: IAutoMovieQuaternion = {
      x: Math.tan(1.1),
      y: Math.tan(0.35),
      z: Math.tan(0.2),
      w: 1,
    };
    const norm: number = Math.hypot(raw.x, raw.y, raw.z, raw.w);
    const current: IAutoMovieQuaternion = {
      x: raw.x / norm,
      y: raw.y / norm,
      z: raw.z / norm,
      w: 1 / norm,
    };
    const requested: IAutoMovieVector3 = { x: 5, y: 0, z: 0 };
    const dt: number = 1e-5;
    const axes: IAutoMoviePhysicalJointAxis[] = [
      axis,
      ...(["x", "z"] as const).map(
        (coordinate: "x" | "z"): IAutoMoviePhysicalJointAxis => ({
          ...axis,
          axis: coordinate,
          minimum: -Math.PI,
          maximum: Math.PI,
        }),
      ),
    ];
    const project = AutoMovieEnginePhysics.prepareProjectPhysicalJointVelocity(
      axes,
      dt,
    );
    const projected: IAutoMovieVector3 = project(current, requested);
    const opposite: IAutoMovieVector3 = project(
      { x: -current.x, y: -current.y, z: -current.z, w: -current.w },
      requested,
    );
    function advance(velocity: IAutoMovieVector3): number {
      const speed: number = AutoMovieEngineVector3.length(velocity);
      const after: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
        AutoMovieEngineQuaternion.prepareAxisAngle(
          AutoMovieEngineVector3.scale(velocity, 1 / speed),
        )((speed * dt * 180) / Math.PI),
        current,
      );
      return 2 * Math.atan2(after.y, after.w);
    }
    assert.ok(
      advance(requested) > axis.maximum + PhysicalTolerance.CONVERGED,
      "plain bend velocity drives the transverse coordinate outside its bound",
    );
    assert.ok(
      advance(projected) <= axis.maximum + PROJECTED &&
        Math.abs(projected.x - requested.x) > 0.1,
      "projected intent is tangent to the compound boundary",
    );
    assert.ok(
      AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(projected, opposite),
      ) < PhysicalTolerance.ACCUMULATED,
      "quaternion sign cannot change the velocity policy",
    );
    const free: IAutoMovieVector3 =
      AutoMovieEnginePhysics.prepareProjectPhysicalJointVelocity(
        [{ ...axis, minimum: -Math.PI, maximum: Math.PI }],
        dt,
      )(AutoMovieEngineQuaternion.identity(), requested);
    const interior: IAutoMovieVector3 =
      AutoMovieEnginePhysics.prepareProjectPhysicalJointVelocity([axis], dt)(
        AutoMovieEngineQuaternion.identity(),
        requested,
      );
    assert.ok(
      AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(free, requested),
      ) < PhysicalTolerance.ACCUMULATED &&
        AutoMovieEngineVector3.length(
          AutoMovieEngineVector3.subtract(interior, requested),
        ) < PhysicalTolerance.ACCUMULATED,
      "interior and full-turn intent stay unchanged",
    );
  });
});

describe("AutoMovieEnginePhysics.prepareSolvePhysicalArticulationTargets", (): void => {
  /**
   * A small geometric lever must continue improving until residual tolerance,
   * independently of the size of one improvement.
   *
   * Scenarios:
   *
   * 1. A quarter-millimetre hinge endpoint reaches its admissible target within 0.1
   *    mm.
   * 2. The original goals, fixed pivot and locked rotation axes remain unchanged.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Explains convergence at a small physical scale and preservation of authored goals, fixed anchor and locked axes.
   * @evidence contracts/development/testing.md#behavioral-verification Fits a hinge with a quarter-millimetre endpoint and checks both the resulting residual and original goal data.
   * @evidence contracts/development/testing.md#independent-expectations The independently reachable target has a 0.1 mm tolerance. A solver stopping merely because each improvement is small leaves an observable residual above that threshold.
   */
  test("reaches an admissible hinge target and keeps its goals", (): void => {
    const sphere: P = PhysicalFixtures.sphere();
    const segment: IAutoMoviePhysicalSegment = sphere.segments[0]!;
    const profile: P = {
      id: "small-lever",
      mass: 2,
      centerOfMass: { x: 0, y: 1, z: 0 },
      provenance:
        "Two equal rigid bodies joined at their common origin; an observed local point is 0.25 mm from the hinge.",
      materials: sphere.materials,
      segments: [
        { ...structuredClone(segment), bone: "root" },
        { ...structuredClone(segment), bone: "child" },
      ],
      joints: [
        {
          id: "hinge",
          parent: "root",
          child: "child",
          parentFrame: {
            position: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
          },
          childFrame: {
            position: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
          },
          axes: [
            {
              axis: "z",
              channel: "hinge.angle",
              minimum: -Math.PI / 2,
              maximum: Math.PI / 2,
              stiffness: 1,
              damping: 1,
              maximumTorque: 1,
            },
          ],
        },
      ],
    };
    const solve = AutoMovieEnginePhysics.prepareSolvePhysicalArticulationTargets({
      profile,
      bones: ["child"],
    });
    const targets: Record<string, IAutoMovieRigidTransform> = Object.fromEntries(
      profile.segments.map(
        (item: IAutoMoviePhysicalSegment): [string, IAutoMovieRigidTransform] => [
          item.bone,
          structuredClone(item.neutral),
        ],
      ),
    );
    const initial: string = JSON.stringify(targets);
    const point: V = { x: 0.00025, y: 0, z: 0 };
    const supportPoint = AutoMovieEnginePhysics.preparePhysicalSupportPoint(
      point,
    );
    const goal: V = {
      x: point.x * Math.cos(0.8),
      y: 1 + point.x * Math.sin(0.8),
      z: 0,
    };
    const result: IAutoMovieSolvePhysicalArticulationTargets.IResult = requirePhysicalSimulationFixture(solve({
      targets,
      iterations: 64,
      tolerance: 0.0001,
      measure: (
        poses: Readonly<Record<string, IAutoMovieRigidTransform>>,
      ): number[] => {
        const difference: V = AutoMovieEngineVector3.subtract(
          supportPoint(poses.child!),
          goal,
        );
        return [difference.x, difference.y, difference.z];
      },
    }));
    assert.ok(
      AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(
          supportPoint(result.targets.child!),
          goal,
        ),
      ) <= 0.0001 && result.residual <= 0.0001,
      "actual residual reaches declared tolerance",
    );
    assert.deepEqual(
      JSON.stringify(targets),
      initial,
      "borrowed goals stay intact",
    );
    assert.ok(
      AutoMovieEngineVector3.length(
          AutoMovieEngineVector3.subtract(
            result.targets.root!.position,
            result.targets.child!.position,
          ),
        ) < PhysicalTolerance.ROUNDING &&
          Math.abs(result.targets.child!.rotation.x) < PhysicalTolerance.ROUNDING &&
          Math.abs(result.targets.child!.rotation.y) < PhysicalTolerance.ROUNDING,
      "fixed pivot and locked axes stay intact",
    );
  });
});

describe("AutoMovieEnginePhysics.prepareWarmPhysicalSupportTargets", (): void => {
  /**
   * The warm start's task tolerance, metres: a correction under a millimetre
   * returns to authored, and a kept endpoint stays within it.
   */
  const WARM: number = 1e-3;

  /**
   * How far a null-space zig-zag may move the endpoint, metres: it is fixed to
   * first order, and its second-order drift over the fixture's small turns stays
   * under a tenth of a millimetre.
   */
  const FIRST_ORDER: number = 1e-4;

  /**
   * A warm support seed keeps the previous fit's task-space choice while its
   * support-task null space returns to the authored posture.
   *
   * Scenarios:
   *
   * 1. Null-space carry: a bent-knee four-support leg whose previous fit hides an
   *    x-axis zig-zag that leaves the endpoint fixed to first order: the cross
   *    product of the endpoint's y and z rows over the hip, knee and ankle pivots
   *    read from the fixture's joint anchors, so the analytic null direction is
   *    independent of the solver, scaled to α at its largest. The seed returns to
   *    the authored coordinates. Red: a seed that transports the whole previous
   *    correction keeps an offset of order α.
   * 2. Task-space carry: a previous hip rotation that moves the endpoint keeps that
   *    endpoint within the fit's 1 mm tolerance, the budget the returned
   *    directions' linearized effects may spend, while the seed differs from the
   *    previous fit because the hip rotation's null component returns. Red:
   *    projecting the whole difference to authored moves the endpoint by about
   *    1.8 mm.
   * 3. Non-redundant carry: when only the hip's two coordinates are fitted, no null
   *    space exists and a task-moving previous hip rotation is retained exactly,
   *    preserving the chosen bend branch.
   * 4. Tolerance budget: a 0.5 mrad previous hip rotation moves the endpoint by
   *    about 0.48 mm, within the fit's 1 mm tolerance, so returning it is cheaper
   *    than the fit already accepts and the seed returns fully to authored. Red:
   *    a rank cutoff keeps it because its singular value is large.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Explains carrying earlier task-space correction while restoring authored motion in the null space and within the fit tolerance.
   * @evidence contracts/development/testing.md#behavioral-verification Builds warm seeds with a redundant leg's zig-zag, a mixed hip correction, a nonredundant fit and a sub-tolerance previous displacement.
   * @evidence contracts/development/testing.md#independent-expectations An independent cross product constructs the endpoint Jacobian's null direction. The 1 mm budget preserves significant task correction but lets a 0.48 mm displacement return to authored.
   */
  test("carries a previous fit into the next", (): void => {
    const profile: P = PhysicalModelFixtures.quadrupod();
    const body: IAutoMoviePhysicalSimulationInput.IBody =
      PhysicalSupportFixtures.body(profile, 1 / 120);
    const limb: IAutoMovieFootfallPattern["limbs"][number] =
      body.balance!.pattern.limbs.find(
        (candidate: IAutoMovieFootfallPattern["limbs"][number]): boolean =>
          candidate.bone === "support-0",
      )!;
    const pattern: IAutoMovieFootfallPattern = {
      ...body.balance!.pattern,
      limbs: [limb],
    };
    const joints: Map<string, IAutoMoviePhysicalJoint> = new Map(
      profile.joints.map(
        (joint: IAutoMoviePhysicalJoint): [string, IAutoMoviePhysicalJoint] => [
          joint.child,
          joint,
        ],
      ),
    );
    const descendants: Map<string, readonly string[]> = new Map(
      profile.segments.map(
        (segment: IAutoMoviePhysicalSegment): [string, string[]] => [
          segment.bone,
          subtree(segment.bone),
        ],
      ),
    );
    const authored: Record<string, IAutoMovieRigidTransform> = Object.fromEntries(
      profile.segments.map(
        (
          segment: IAutoMoviePhysicalSegment,
        ): [string, IAutoMovieRigidTransform] => [
          segment.bone,
          structuredClone(segment.neutral),
        ],
      ),
    );
    const chain: readonly string[] = ["upper-0", "lower-0", "support-0"];

    // 1. A pure first-order null-space zig-zag returns to the authored posture.
    // The x-axis rotations' endpoint rows from the fixture's own pivots: an
    // x-axis turn theta at pivot p moves the endpoint e by theta (0, -(e - p).z,
    // (e - p).y), so the null direction is the cross product of the y and z
    // rows over the three joints, scaled to alpha at its largest.
    const alpha: number = 0.005;
    const tip: IAutoMovieRigidTransform["position"] = endpoint(authored);
    const pivots: IAutoMovieRigidTransform["position"][] = chain.map((bone) => {
      const joint: IAutoMoviePhysicalJoint = joints.get(bone)!;
      const parent: IAutoMovieRigidTransform = authored[joint.parent]!;
      return AutoMovieEngineVector3.add(
        parent.position,
        AutoMovieEngineQuaternion.rotateVector(
          parent.rotation,
          joint.parentFrame.position,
        ),
      );
    });
    const rowY: number[] = pivots.map((p) => -(tip.z - p.z));
    const rowZ: number[] = pivots.map((p) => tip.y - p.y);
    const direction: number[] = [
      rowY[1]! * rowZ[2]! - rowY[2]! * rowZ[1]!,
      rowY[2]! * rowZ[0]! - rowY[0]! * rowZ[2]!,
      rowY[0]! * rowZ[1]! - rowY[1]! * rowZ[0]!,
    ];
    const largest: number = Math.max(...direction.map(Math.abs));
    const zigzag: Record<string, IAutoMovieRigidTransform> = pose(
      Object.fromEntries(
        chain.map((bone, i): [string, number] => [
          bone,
          (alpha * direction[i]!) / largest,
        ]),
      ),
    );
    const returned: Record<string, IAutoMovieRigidTransform> = warm(
      zigzag,
      chain,
    );
    assert.ok(
      vclose(endpoint(zigzag), endpoint(authored), FIRST_ORDER),
      "null-space zig-zag leaves the endpoint fixed to first order",
    );
    assert.ok(
      chain.every(
        (bone: string): boolean =>
          Math.abs(angle(returned, bone)) <= 0.02 * 2 * alpha,
      ),
      "null-space zig-zag returns to the authored coordinates",
    );

    // 2. A task-moving hip rotation keeps its endpoint while its null part returns.
    const beta: number = 0.002;
    const hip: Record<string, IAutoMovieRigidTransform> = pose({
      "upper-0": beta,
    });
    const kept: Record<string, IAutoMovieRigidTransform> = warm(hip, chain);
    assert.ok(
      !vclose(endpoint(hip), endpoint(authored), WARM),
      "the previous task-space endpoint is meaningfully away from authored",
    );
    // The returned directions' linearized effects stay within the fit's 1 mm
    // tolerance (`resolvePhysicalSupportRedundancy`), so the seed keeps the
    // endpoint within that budget and second order, short of the 1.8 mm a full
    // return of the hip would move it.
    assert.ok(
      Math.hypot(
          endpoint(kept).x - endpoint(hip).x,
          endpoint(kept).y - endpoint(hip).y,
          endpoint(kept).z - endpoint(hip).z,
        ) <=
          WARM + PhysicalTolerance.CONTACT_TIME,
      "task-space hip correction keeps its endpoint within the fit tolerance",
    );
    assert.ok(
      Math.abs(angle(kept, "lower-0")) > 0.1 * beta,
      "the hip correction's null component returns toward authored",
    );

    // 3. Without redundancy the previous coordinates stay exactly warm.
    const branch: Record<string, IAutoMovieRigidTransform> = warm(hip, [
      "upper-0",
    ]);
    assert.ok(
      Math.abs(angle(branch, "upper-0") - beta) <= PhysicalTolerance.ROUNDING &&
        Math.abs(angle(branch, "lower-0")) <= PhysicalTolerance.ROUNDING,
      "a non-redundant fit keeps its previous coordinates",
    );

    // 4. A previous correction cheaper than the fit tolerance returns fully.
    const small: Record<string, IAutoMovieRigidTransform> = warm(
      pose({ "upper-0": 0.0005 }),
      chain,
    );
    assert.ok(
      chain.every(
        (bone: string): boolean =>
          Math.abs(angle(small, bone)) <= PhysicalTolerance.ROUNDING,
      ),
      "a sub-tolerance task correction returns to authored",
    );

    /** World support endpoint of the tested limb. */
    function endpoint(
      poses: Readonly<Record<string, IAutoMovieRigidTransform>>,
    ): IAutoMovieRigidTransform["position"] {
      return AutoMovieEnginePhysics.preparePhysicalSupportPoint(limb.localPoint)(
        poses[limb.bone]!,
      );
    }

    /** Run the warm seed with identical current and preceding authored poses. */
    function warm(
      previous: Readonly<Record<string, IAutoMovieRigidTransform>>,
      selected: readonly string[],
    ): Record<string, IAutoMovieRigidTransform> {
      const ordered = profile.segments.flatMap(({ bone }) => {
        const joint = joints.get(bone);
        return joint ? [joint] : [];
      });
      return AutoMovieEnginePhysics.prepareWarmPhysicalSupportTargets({
        joints: ordered,
        descendants: ordered.map((joint) => descendants.get(joint.child)!),
        selected,
        pattern,
        planted: [],
        tolerance: WARM,
      })({ targets: authored, before: authored, previous });
    }

    /**
     * Authored neutral with the given x-axis twist coordinates, applied
     * parent-first.
     */
    function pose(
      angles: Readonly<Record<string, number>>,
    ): Record<string, IAutoMovieRigidTransform> {
      let result: Record<string, IAutoMovieRigidTransform> =
        structuredClone(authored);
      for (const bone of chain)
        if (angles[bone] !== undefined)
          result = AutoMovieEnginePhysics.prepareSetPhysicalTargetJointRotation(
            joints.get(bone)!,
            descendants.get(bone)!,
          )(
            result,
            AutoMovieEngineQuaternion.normalize({
              x: Math.tan(angles[bone]! / 2),
              y: 0,
              z: 0,
              w: 1,
            }),
          );
      return result;
    }

    /** Independent x-axis twist coordinate of one joint, read from world poses. */
    function angle(
      poses: Readonly<Record<string, IAutoMovieRigidTransform>>,
      bone: string,
    ): number {
      const joint: IAutoMoviePhysicalJoint = joints.get(bone)!;
      const relative: IAutoMovieRigidTransform["rotation"] = AutoMovieEngineQuaternion.multiply(
        AutoMovieEngineQuaternion.inverse(
          AutoMovieEngineQuaternion.multiply(
            poses[joint.parent]!.rotation,
            joint.parentFrame.rotation,
          ),
        ),
        AutoMovieEngineQuaternion.multiply(
          poses[bone]!.rotation,
          joint.childFrame.rotation,
        ),
      );
      return (
        2 * Math.atan2(relative.x * Math.sign(relative.w), Math.abs(relative.w))
      );
    }

    /** The bone and every descendant, parent first. */
    function subtree(bone: string): string[] {
      return [
        bone,
        ...profile.joints
          .filter(
            (joint: IAutoMoviePhysicalJoint): boolean => joint.parent === bone,
          )
          .flatMap((joint: IAutoMoviePhysicalJoint): string[] =>
            subtree(joint.child),
          ),
      ];
    }
  });
});

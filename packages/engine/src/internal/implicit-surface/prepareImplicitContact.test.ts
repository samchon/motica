import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieImplicitRegion,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
} from "@automovie/interface";

import { prepareMeshSelfContact } from "../mesh-crossing/prepareMeshSelfContact";
import { bakeImplicitInBetweens } from "./bakeImplicitInBetweens";
import { fitImplicitRegion } from "./fitImplicitRegion";
import { prepareImplicitContact } from "./prepareImplicitContact";

const RADIUS: number = 0.03;
const HALF: number = 0.1;
const RINGS: number = 41;
const AROUND: number = 32;
const CLEARANCE: number = 2.5e-4;

interface IProjected {
  vertices: Int32Array;
  shifts: Float64Array;
}

/** A capped tube along x through the origin: rings, then the two cap centres. */
function capsule(): { positions: number[]; normals: number[]; indices: number[] } {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (let i: number = 0; i < RINGS; ++i)
    for (let j: number = 0; j < AROUND; ++j) {
      const angle: number = (2 * Math.PI * j) / AROUND;
      positions.push(-HALF + (2 * HALF * i) / (RINGS - 1), RADIUS * Math.cos(angle), RADIUS * Math.sin(angle));
      normals.push(0, Math.cos(angle), Math.sin(angle));
    }
  const low: number = RINGS * AROUND;
  positions.push(-HALF, 0, 0, HALF, 0, 0);
  normals.push(-1, 0, 0, 1, 0, 0);
  for (let i: number = 0; i + 1 < RINGS; ++i)
    for (let j: number = 0; j < AROUND; ++j) {
      const a: number = i * AROUND + j;
      const b: number = i * AROUND + ((j + 1) % AROUND);
      indices.push(a, a + AROUND, b, b, a + AROUND, b + AROUND);
    }
  for (let j: number = 0; j < AROUND; ++j) {
    const next: number = (j + 1) % AROUND;
    indices.push(low, j, next);
    indices.push(low + 1, (RINGS - 1) * AROUND + next, (RINGS - 1) * AROUND + j);
  }
  return { positions, normals, indices };
}

function turn(axis: [number, number, number], angle: number): IAutoMovieQuaternion {
  const s: number = Math.sin(angle / 2);
  return { x: axis[0] * s, y: axis[1] * s, z: axis[2] * s, w: Math.cos(angle / 2) };
}

function bone(position: [number, number, number], rotation: IAutoMovieQuaternion): IAutoMovieResolvedBone {
  return {
    bone: "hips",
    localRotation: rotation,
    worldPosition: { x: position[0], y: position[1], z: position[2] },
    worldRotation: rotation,
  };
}

function rotate(q: IAutoMovieQuaternion, p: readonly number[]): [number, number, number] {
  const tx: number = 2 * (q.y * p[2]! - q.z * p[1]!);
  const ty: number = 2 * (q.z * p[0]! - q.x * p[2]!);
  const tz: number = 2 * (q.x * p[1]! - q.y * p[0]!);
  return [
    p[0]! + q.w * tx + (q.y * tz - q.z * ty),
    p[1]! + q.w * ty + (q.z * tx - q.x * tz),
    p[2]! + q.w * tz + (q.x * ty - q.y * tx),
  ];
}

/**
 * Two capsules along x, each carried rigidly by a bone at its centre: A at the
 * origin and B resting `lift` above it.
 */
function fixture(lift: number) {
  const shape = capsule();
  const count: number = shape.positions.length / 3;
  const restBones: IAutoMovieResolvedBone[] = [bone([0, 0, 0], turn([1, 0, 0], 0)), bone([0, 0, lift], turn([1, 0, 0], 0))];
  const restPositions: number[] = [];
  const restNormals: number[] = [];
  for (const carrier of restBones)
    for (let v: number = 0; v < count; ++v) {
      restPositions.push(
        shape.positions[3 * v]! + carrier.worldPosition.x,
        shape.positions[3 * v + 1]! + carrier.worldPosition.y,
        shape.positions[3 * v + 2]! + carrier.worldPosition.z,
      );
      restNormals.push(shape.normals[3 * v]!, shape.normals[3 * v + 1]!, shape.normals[3 * v + 2]!);
    }
  const vertexRegions: Int32Array = new Int32Array(2 * count).fill(1, count);
  const regions: IAutoMovieImplicitRegion[] = [0, 1].map((r: number): IAutoMovieImplicitRegion => {
    const centre: IAutoMovieResolvedBone["worldPosition"] = restBones[r]!.worldPosition;
    const field: IAutoMovieImplicitRegion | null = fitImplicitRegion(
      restPositions,
      restNormals,
      Array.from({ length: count }, (_, v: number): number => r * count + v),
      [centre.x - HALF, centre.y, centre.z, centre.x + HALF, centre.y, centre.z],
      [false, false],
      50,
    );
    assert.ok(field !== null);
    return field;
  });
  const half: number = shape.indices.length / 3;
  const measure = prepareMeshSelfContact({
    positions: restPositions,
    normals: null,
    uvs: null,
    indices: [...shape.indices, ...shape.indices.map((i: number): number => i + count)],
    skin: null,
  });
  return {
    restBones,
    restPositions,
    regions,
    vertexRegions,

    /** B lowered from its rest to `gap` above contact and turned about z. */
    pose(gap: number, angle: number): IAutoMovieResolvedBone[] {
      return [restBones[0]!, bone([0, 0, 2 * RADIUS + gap], turn([0, 0, 1], angle))];
    },

    /** Rigid skinning: each capsule follows its bone from rest. */
    skin(posed: readonly IAutoMovieResolvedBone[]): Float64Array {
      const out: Float64Array = new Float64Array(restPositions.length);
      for (let v: number = 0; v < 2 * count; ++v) {
        const r: number = vertexRegions[v]!;
        const rest: IAutoMovieResolvedBone = restBones[r]!;
        const moved: IAutoMovieResolvedBone = posed[r]!;
        const turned: number[] = rotate(moved.worldRotation, [
          restPositions[3 * v]! - rest.worldPosition.x,
          restPositions[3 * v + 1]! - rest.worldPosition.y,
          restPositions[3 * v + 2]! - rest.worldPosition.z,
        ]);
        out[3 * v] = turned[0]! + moved.worldPosition.x;
        out[3 * v + 1] = turned[1]! + moved.worldPosition.y;
        out[3 * v + 2] = turned[2]! + moved.worldPosition.z;
      }
      return out;
    },

    prepare(): (posed: readonly IAutoMovieResolvedBone[], positions: ArrayLike<number>) => IProjected {
      return prepareImplicitContact({
        regions,
        carriers: [0, 1],
        restBones,
        restPositions,
        vertexRegions,
        pairs: [[0, 1]],
        clearance: CLEARANCE,
      });
    },

    /** Crossing pairs with one triangle on each capsule. */
    crossings(positions: Float64Array): number {
      return measure(positions).crossings.filter((c): boolean => c.triangle < half !== c.other < half).length;
    },
  };
}

function apply(positions: Float64Array, projected: IProjected): Float64Array {
  const out: Float64Array = positions.slice();
  projected.vertices.forEach((v: number, at: number): void => {
    for (let k: number = 0; k < 3; ++k) out[3 * v + k] = out[3 * v + k]! + projected.shifts[3 * at + k]!;
  });
  return out;
}

function largest(projected: IProjected): number {
  let worst: number = 0;
  for (let at: number = 0; at < projected.vertices.length; ++at)
    worst = Math.max(worst, Math.hypot(projected.shifts[3 * at]!, projected.shifts[3 * at + 1]!, projected.shifts[3 * at + 2]!));
  return worst;
}

describe("prepareImplicitContact", () => {
  const apart = fixture(0.07);

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Turning the support box around its axis must not widen the implicit plate.
   * @evidence contracts/development/testing.md#behavioral-verification Bring a planar field on z = 0.5 m onto two points, rotate its support by 45 degrees and count reads of the first point's x coordinate.
   * @evidence contracts/development/testing.md#independent-expectations The points project to 85 and 113 mm on a local axis. Only the first lies within the 100 mm half-width. Projection needs one read. The plate has no skinned vertices to compare against a second set of bounds.
   */
  test("rejects the empty corners of a rotated support box", (): void => {
    const fixed: IAutoMovieResolvedBone = bone([0, 0, 0], turn([0, 0, 1], 0));
    const surface: IAutoMovieImplicitRegion = {
      centres: [0, 0, 0],
      alphas: [25],
      betas: [0, 0, 0],
      radius: 0.1,
      bounds: [-0.1, -0.1, -0.1, 0.1, 0.1, 0.1],
    };
    const plate: IAutoMovieImplicitRegion = {
      centres: [0, 0, 0.5],
      alphas: [0],
      betas: [0, 0, 1],
      radius: 0.1,
      bounds: [-0.1, -0.1, 0.4, 0.1, 0.1, 0.6],
    };
    const points: number[] = [0.06, -0.06, 0, 0.08, -0.08, 0];
    const project: ReturnType<typeof prepareImplicitContact> = prepareImplicitContact({
      regions: [surface, plate],
      carriers: [0, 1],
      restBones: [fixed, bone([0, 0, 0.5], fixed.worldRotation)],
      restPositions: points,
      vertexRegions: [0, 0],
      pairs: [[0, 1]],
      clearance: CLEARANCE,
    });
    const posed: IAutoMovieResolvedBone = bone([0, 0, 0], turn([0, 0, 1], Math.PI / 4));
    let reads: number = 0;
    const observed: ArrayLike<number> = {
      ...points,
      length: points.length,
      get 0(): number {
        ++reads;
        return points[0]!;
      },
    };
    assert.deepEqual([...project([fixed, posed], observed).vertices], [0]);
    // With no members on the plate, no interval test can use this point.
    assert.equal(reads, 1);
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation An active press must sample the prepared field rather than evaluate its basis at each Newton step.
   * @evidence contracts/development/testing.md#behavioral-verification Count reads of the fitted coefficients while bringing the capsules into contact after preparation.
   * @evidence contracts/development/testing.md#independent-expectations Vaillant et al. 2013 use a sampled 3D field. A moving vertex needs only that field after preparation.
   */
  test("resolves a press without reading radial basis weights at pose time", (): void => {
    let reads: number = 0;
    const project: ReturnType<typeof prepareImplicitContact> = prepareImplicitContact({
      regions: apart.regions.map((region: IAutoMovieImplicitRegion): IAutoMovieImplicitRegion => ({
        ...region,
        get alphas(): number[] {
          ++reads;
          return region.alphas;
        },
      })),
      carriers: [0, 1],
      restBones: apart.restBones,
      restPositions: apart.restPositions,
      vertexRegions: apart.vertexRegions,
      pairs: [[0, 1]],
      clearance: CLEARANCE,
    });
    const posed: IAutoMovieResolvedBone[] = apart.pose(-0.006, 0);
    reads = 0;
    const shifts: IProjected = project(posed, apart.skin(posed));
    assert.ok(shifts.vertices.length > 0);
    assert.equal(reads, 0);
  });

  test("leaves both capsules alone at rest and while they are apart", () => {
    const project = apart.prepare();
    assert.equal(project(apart.restBones, apart.restPositions).vertices.length, 0);
    const posed: IAutoMovieResolvedBone[] = apart.pose(0.005, 0);
    assert.equal(project(posed, apart.skin(posed)).vertices.length, 0);
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Skinning can move a surface across the bisector of two disjoint fields without reaching the other skin.
   * @evidence contracts/development/testing.md#behavioral-verification Move the lower tube seven millimetres toward the upper one without moving its carrier. Repeat after rotating the whole assembly by 45 degrees, where the world boxes overlap.
   * @evidence contracts/development/testing.md#independent-expectations The gap starts at ten millimetres. Three millimetres remain after skinning, well beyond the requested clearance. A rigid turn preserves that separation.
   */
  test("keeps a displaced vertex in the free gap between disjoint capsules", (): void => {
    const project: ReturnType<typeof prepareImplicitContact> = apart.prepare();
    for (const angle of [0, Math.PI / 4]) {
      const q: IAutoMovieQuaternion = turn([1, 0, 0], angle);
      const posed: IAutoMovieResolvedBone[] = [
        bone([0, 0, 0], q),
        bone(rotate(q, [0, 0, 0.07]), q),
      ];
      const positions: Float64Array = apart.skin(posed);
      const shift: number[] = rotate(q, [0, 0, 0.007]);
      for (let i: number = 0; i < positions.length / 2; ++i)
        positions[i] = positions[i]! + shift[i % 3]!;
      assert.equal(apart.crossings(positions), 0);
      assert.equal(project(posed, positions).vertices.length, 0);
    }
  });

  for (const [depth, angle] of [
    [0.006, 0],
    [0.012, 0.3],
  ] as const)
    test(`resolves a ${depth * 1000} mm press at ${angle} rad without a crossing`, () => {
      const posed: IAutoMovieResolvedBone[] = apart.pose(-depth, angle);
      const positions: Float64Array = apart.skin(posed);
      assert.ok(apart.crossings(positions) > 0, "the press must cross before projection");
      const projected: IProjected = apart.prepare()(posed, positions);
      assert.ok(projected.vertices.length > 0);
      assert.equal(apart.crossings(apply(positions, projected)), 0);
    });

  test("depends on the pose alone", () => {
    const target: IAutoMovieResolvedBone[] = apart.pose(-0.01, 0.2);
    const fresh: IProjected = apart.prepare()(target, apart.skin(target));
    const project = apart.prepare();
    for (const [gap, angle] of [
      [-0.004, -0.4],
      [-0.012, 0.5],
      [0.01, 0],
    ] as const) {
      const other: IAutoMovieResolvedBone[] = apart.pose(gap, angle);
      project(other, apart.skin(other));
    }
    const replayed: IProjected = project(target, apart.skin(target));
    assert.deepEqual([...replayed.vertices], [...fresh.vertices]);
    assert.deepEqual([...replayed.shifts], [...fresh.shifts]);
  });

  test("holds the rest of fields that overlap at rest and grows from it continuously", () => {
    // B rests 5 mm into A, as two regions' fields overlap around a joint.
    const joined = fixture(2 * RADIUS - 0.005);
    const project = joined.prepare();
    assert.equal(project(joined.restBones, joined.restPositions).vertices.length, 0);
    const posed: IAutoMovieResolvedBone[] = joined.pose(-0.0051, 0);
    assert.ok(largest(project(posed, joined.skin(posed))) < 1e-3);
  });

  test("bakes in-betweens that interpolation reproduces within a millimetre", () => {
    const project = apart.prepare();
    const sample = (angle: number): IProjected => {
      const posed: IAutoMovieResolvedBone[] = apart.pose(-0.012 * angle, 0);
      return project(posed, apart.skin(posed));
    };
    const kept = bakeImplicitInBetweens({ from: 0, to: 1, tolerance: 1e-3, limit: 64, sample });
    assert.ok(kept.length >= 2);
    for (let at: number = 0; at <= 40; ++at) {
      const angle: number = at / 40;
      const high: number = Math.max(1, kept.findIndex((s): boolean => s.angle >= angle));
      const left = kept[high - 1]!;
      const right = kept[high]!;
      const share: number = (angle - left.angle) / (right.angle - left.angle);
      const blended: Map<number, number[]> = new Map();
      for (const [source, weight] of [
        [left, 1 - share],
        [right, share],
        [sample(angle), -1],
      ] as const)
        source.vertices.forEach((v: number, i: number): void => {
          const entry: number[] = blended.get(v) ?? [0, 0, 0];
          for (let k: number = 0; k < 3; ++k) entry[k] = entry[k]! + weight * source.shifts[3 * i + k]!;
          blended.set(v, entry);
        });
      for (const [v, entry] of blended) {
        const miss: number = Math.hypot(entry[0]!, entry[1]!, entry[2]!);
        assert.ok(miss <= 1e-3, `vertex ${v} at ${angle}: ${miss}`);
      }
    }
  });

  test("refuses a pair of one region and a negative clearance", () => {
    const input = {
      regions: apart.regions,
      carriers: [0, 1],
      restBones: apart.restBones,
      restPositions: apart.restPositions,
      vertexRegions: apart.vertexRegions,
    };
    assert.throws(() => prepareImplicitContact({ ...input, pairs: [[1, 1]], clearance: CLEARANCE }), /two distinct regions/);
    assert.throws(() => prepareImplicitContact({ ...input, pairs: [[0, 1]], clearance: -1 }), /nonnegative clearance/);
  });
});

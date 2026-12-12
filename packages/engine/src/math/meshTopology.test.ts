import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineMath as MathEngine,
  AutoMovieEngineShapeValidation as Validate,
} from "../index";
import type {
  IAutoMovieMesh,
  IAutoMovieTetrahedralizedMesh,
  IAutoMovieVector3,
} from "@automovie/interface";


describe("physical vertex and edge identities", () => {
  test("keeps directed edges distinct across the safe numeric key boundary", () => {
    const limit = Math.floor(Math.sqrt(Number.MAX_SAFE_INTEGER));
    const numeric = MathEngine.createMeshEdgeKey(limit);
    assert.equal(numeric(limit - 2, limit - 1), (limit - 2) * limit + limit - 1);
    assert.equal(numeric(3, 2), 3 * limit + 2);
    assert.notEqual(numeric(3, 2), numeric(2, 3));
    assert.equal(MathEngine.createMeshEdgeKey(1)(0, 0), 0);
    const wide = limit + 1;
    const key = MathEngine.createMeshEdgeKey(wide);
    assert.equal(key(wide - 3, wide - 2), `${wide - 3}/${wide - 2}`);
    assert.notEqual(key(wide - 3, wide - 2), key(wide - 3, wide - 1));
    assert.notEqual(key(wide - 2, wide - 3), key(wide - 3, wide - 2));
    for (const count of [-1, Number.MAX_SAFE_INTEGER + 1])
      assert.throws(() => MathEngine.createMeshEdgeKey(count), /nonnegative safe vertex count/);
  });

  test("welds only same-cell vertices and retains exact identity beyond the grid", () => {
    const max = Number.MAX_VALUE;
    const result = MathEngine.weldMeshVertices([0, 0, 0, 1e-10, 0, 0, 1e-6, 0, 0]);
    assert.deepEqual(result.vertices, [0, 0, 1]);
    assert.equal(result.labels.length, 2);
    assert.deepEqual(MathEngine.weldMeshVertices([max, 0, 0, max, 0, 0, -max, 0, 0]).vertices, [0, 0, 1]);
    assert.throws(() => MathEngine.weldMeshVertices([0, 0, 0, 1]), /complete XYZ tuples/);
  });

  test("preserves authored source identities and resolves undeclared slots geometrically", () => {
    const positions = [0, 0, 0, -0, 0, 0, 0, 0, 0, 1, 0, 0];
    const legacy = physicalMesh(positions, [0, 1, 3]);
    assert.deepEqual(MathEngine.resolveMeshPhysicalVertices(legacy), {
      labels: ["0,0,0", "1000000000,0,0"], vertices: [0, 0, 0, 1],
    });
    const mesh = physicalMesh(positions, [0, 1, 3], [
      Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER, 7, 7,
    ]);
    mesh.physicalVertices!.sources[3]!.domain = "another-instance";
    const first = MathEngine.resolveMeshPhysicalVertices(mesh);
    assert.deepEqual(first.vertices, [0, 0, 1, 2]);
    first.vertices.fill(42);
    assert.deepEqual(MathEngine.resolveMeshPhysicalVertices(mesh).vertices, [0, 0, 1, 2]);
    mesh.physicalVertices!.vertices = [0, null, null, null];
    assert.deepEqual(MathEngine.resolveMeshPhysicalVertices(mesh).vertices, [0, 1, 1, 2]);
    const pairs = physicalMesh([0, 0, 0, 0, 0, 0], [], [23, 3]);
    pairs.physicalVertices!.sources[0]!.domain = "instance/1";
    pairs.physicalVertices!.sources[1]!.domain = "instance/12";
    assert.deepEqual(MathEngine.resolveMeshPhysicalVertices(pairs).vertices, [0, 1]);
  });

  test("reports invalid authored references both directly and at mesh validation", () => {
    const create = () => physicalMesh([0, 0, 0, 1, 0, 0, 0, 1, 0], [0, 1, 2], [0, 1, 2]);
    assert.deepEqual(Validate.validateMeshTopology({ mesh: create() }), { success: true, value: null });
    const mutate: ((mesh: IAutoMovieMesh) => void)[] = [
      (mesh) => { mesh.positions.pop(); },
      (mesh) => { mesh.physicalVertices!.vertices.pop(); },
      (mesh) => { mesh.physicalVertices!.sources[0]!.id = -1; },
      (mesh) => { mesh.physicalVertices!.sources[0]!.id = Number.MAX_SAFE_INTEGER + 1; },
      (mesh) => { mesh.physicalVertices!.vertices[0] = 3; },
      (mesh) => { mesh.physicalVertices!.vertices[1] = 0; },
    ];
    for (const apply of mutate) {
      const mesh = create();
      apply(mesh);
      assert.throws(() => MathEngine.resolveMeshPhysicalVertices(mesh), /physicalVertices/);
      const validation = Validate.validateMeshTopology({ mesh, path: "$model.mesh" });
      assert.ok(!validation.success);
      assert.ok(validation.errors.some(({ path }) => path === "$model.mesh.physicalVertices"));
    }

    const cell = physicalMesh([0, 0, 0, 0.49e-9, 0, 0], [], [0, 0]);
    assert.deepEqual(MathEngine.resolveMeshPhysicalVertices(cell).vertices, [0, 0]);
    cell.positions[3] = 0.51e-9;
    assert.throws(() => MathEngine.resolveMeshPhysicalVertices(cell), /physicalVertices/);
  });
});

describe("simplex geometry", () => {
  test("interpolates barycentric coordinates and refuses weights outside the simplex", () => {
    const triangle = [point(0, 0, 1), point(2, 0, 1), point(0, 2, 1)];
    const sample = MathEngine.interpolateTrianglePoint(triangle, [0.5, 0.25, 0.25]);
    near(sample.x, 0.5);
    near(sample.y, 0.5);
    near(sample.z, 1);
    for (const weights of [[0, 0, 0], [1, 1, 1], [-1, 1, 1]])
      assert.throws(() => MathEngine.interpolateTrianglePoint(triangle, weights), /seating/);
    const max = point(Number.MAX_VALUE, 0, 0);
    assert.equal(MathEngine.interpolateTrianglePoint([max, max, max], [1, 0, 0]).x, Number.MAX_VALUE);
  });

  test("tessellates a simplex and an interior split without changing occupied volume", () => {
    const corners = [point(0, 0, 0), point(1, 0, 0), point(0, 1, 0), point(0, 0, 1)];
    const one = MathEngine.tetrahedralizeDelaunay(corners);
    assert.deepEqual(one.tetrahedra.map((indices) => [...indices].sort((a, b) => a - b)), [[0, 1, 2, 3]]);
    assert.deepEqual(MathEngine.delaunayNeighbours(one, 4), [[1, 2, 3], [0, 2, 3], [0, 1, 3], [0, 1, 2]]);
    near(totalVolume(one), 1 / 6, 1e-9);
    const four = MathEngine.tetrahedralizeDelaunay([...corners, point(0.25, 0.25, 0.25)]);
    assert.equal(four.tetrahedra.length, 4);
    near(totalVolume(four), 1 / 6, 1e-9);
  });

  test("fills a cube consistently within its binary64 joggle bound", () => {
    const cube = [0, 1].flatMap((x) => [0, 1].flatMap((y) => [0, 1].map((z) => point(x, y, z))));
    const result = MathEngine.tetrahedralizeDelaunay(cube);
    const volumes = orientedVolumes(result);
    const sign = Math.sign(volumes[0]!);
    assert.notEqual(sign, 0);
    assert.ok(volumes.every((volume) => Math.sign(volume) === sign));
    near(totalVolume(result), 1, 1e-9);
    result.points.forEach((vertex, index) => {
      for (const axis of ["x", "y", "z"] as const)
        near(vertex[axis], cube[index]![axis], 30_000 * Number.EPSILON);
    });
  });
});

function physicalMesh(positions: number[], indices: number[], ids?: number[]): IAutoMovieMesh {
  return {
    positions, indices, normals: null, uvs: null, skin: null,
    ...(ids && {
      physicalVertices: {
        sources: ids.map((id) => ({ domain: "fixture", id })),
        vertices: ids.map((_, index) => index),
      },
    }),
  };
}

function point(x: number, y: number, z: number): IAutoMovieVector3 {
  return { x, y, z };
}

function orientedVolumes(result: IAutoMovieTetrahedralizedMesh): number[] {
  return result.tetrahedra.map(([a, b, c, d]) => {
    const origin = result.points[a]!;
    const [u, v, w] = [b, c, d].map((index) => {
      const vertex = result.points[index]!;
      return point(vertex.x - origin.x, vertex.y - origin.y, vertex.z - origin.z);
    });
    return (u!.x * (v!.y * w!.z - v!.z * w!.y) +
      u!.y * (v!.z * w!.x - v!.x * w!.z) +
      u!.z * (v!.x * w!.y - v!.y * w!.x)) / 6;
  });
}

function totalVolume(result: IAutoMovieTetrahedralizedMesh): number {
  return orientedVolumes(result).reduce((sum, volume) => sum + Math.abs(volume), 0);
}

function near(actual: number, expected: number, tolerance: number = 1e-12): void {
  assert.ok(Math.abs(actual - expected) <= tolerance, `Expected ${actual} within ${tolerance} of ${expected}.`);
}

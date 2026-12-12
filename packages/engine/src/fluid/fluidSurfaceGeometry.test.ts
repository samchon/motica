import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type { IAutoMovieFluidDomain, IAutoMovieVector3 } from "@automovie/interface";

import { fluidDomain } from "../internal/test/motions/fluidDomain";
import { AutoMovieEngineFluid } from "./AutoMovieEngineFluid";

/** A pool of half-metre cells at origin (2, 1, -3). */
function pool(columns: number, rows: number, bed: number[], depth: number[], solid?: boolean[]): IAutoMovieFluidDomain {
  return fluidDomain({
    id: "reflecting-pool",
    grid: { columns, rows, cellX: 0.5, cellZ: 0.5, origin: { x: 2, y: 1, z: -3 } },
    solver: { fixedStepDuration: 0.015625, gravity: 8, drag: 0, dryDepth: 0, referenceDepth: 1, maxSteps: 5_000 },
    bed,
    depth,
    solid: solid ?? new Array<boolean>(columns * rows).fill(false),
  });
}

/** The surface of a domain at an absolute step. */
function surfaceAt(domain: IAutoMovieFluidDomain, step: number) {
  return AutoMovieEngineFluid.fluidSurfaceGeometry({ domain, state: AutoMovieEngineFluid.simulateFluidDomain(domain, step) });
}

/** The xyz triple of a dense attribute at a vertex. */
function triple(values: readonly number[], vertex: number): IAutoMovieVector3 {
  return { x: values[vertex * 3]!, y: values[vertex * 3 + 1]!, z: values[vertex * 3 + 2]! };
}

describe("AutoMovieEngineFluid.fluidSurfaceGeometry", () => {
  it("restates a still flat pool's grid, depth, uvs and bounds", () => {
    const still = surfaceAt(pool(4, 4, new Array(16).fill(0), new Array(16).fill(0.5)), 0);
    const { positions, normals, uvs, indices } = still.mesh;
    assert.deepEqual(
      [positions.length, normals?.length, uvs?.length, still.flow.length, indices?.length],
      [75, 75, 50, 50, 6 * 4 * 4],
    );
    for (let vertex: number = 0; vertex < 25; ++vertex) {
      const row: number = Math.floor(vertex / 5);
      const column: number = vertex % 5;
      assert.ok(vclose(triple(positions, vertex), { x: 2 + column * 0.5, y: 1.5, z: -3 + row * 0.5 }, 1e-12));
      assert.ok(vclose(triple(normals!, vertex), { x: 0, y: 1, z: 0 }, 1e-12));
      assert.deepEqual([uvs![vertex * 2], uvs![vertex * 2 + 1]], [column / 4, row / 4]);
      assert.deepEqual([still.flow[vertex * 2], still.flow[vertex * 2 + 1]], [0, 0]);
    }
    assert.ok(still.bounds !== null);
    assert.ok(vclose(still.bounds.min, { x: 2, y: 1.5, z: -3 }, 1e-12));
    assert.ok(vclose(still.bounds.max, { x: 4, y: 1.5, z: -1 }, 1e-12));
    assert.deepEqual([still.step, still.domain], [0, "reflecting-pool"]);
  });

  it("carries the hand-computed normal of a surface rising 0.5 per metre along x", () => {
    const bed: number[] = Array.from({ length: 12 }, (_, k: number): number => (k % 4) * 0.25);
    const slope = surfaceAt(pool(4, 3, bed, new Array(12).fill(0.5)), 0);
    const expected: IAutoMovieVector3 = { x: -0.5 / Math.sqrt(1.25), y: 1 / Math.sqrt(1.25), z: 0 };
    for (const vertex of [7, 12]) assert.ok(vclose(triple(slope.mesh.normals!, vertex), expected, 1e-12));
  });

  it("omits a drained basin and draws an isolated wet cell", (): void => {
    const nothing = surfaceAt(pool(4, 4, new Array(16).fill(0), new Array(16).fill(0)), 0);
    assert.deepEqual([nothing.mesh.indices ?? [], nothing.bounds, nothing.mesh.positions.length], [[], null, 75]);
    const alone = surfaceAt(pool(1, 1, [0], [0.5]), 0);
    assert.deepEqual([alone.mesh.indices ?? [], alone.mesh.positions.length], [[0, 2, 1, 1, 2, 3], 12]);
    assert.ok(vclose(triple(alone.mesh.normals!, 0), { x: 0, y: 1, z: 0 }, 1e-12));
    assert.deepEqual(alone.mesh.uvs, [0, 0, 1, 0, 0, 1, 1, 1]);
  });

  it("omits the interior pier and covers each surrounding cell to its walls", (): void => {
    const solid: boolean[] = new Array<boolean>(16).fill(false);
    solid[5] = true;
    const depth: number[] = new Array<number>(16).fill(0.5);
    depth[5] = 0;
    const bed: number[] = new Array<number>(16).fill(0);
    bed[5] = 100;
    const around = surfaceAt(pool(4, 4, bed, depth, solid), 0);
    const indices: number[] = around.mesh.indices!;
    assert.equal(indices.length, 6 * 15);
    for (let triangle: number = 0; triangle < indices.length; triangle += 3) {
      const corners: IAutoMovieVector3[] = indices
        .slice(triangle, triangle + 3)
        .map((vertex: number): IAutoMovieVector3 => triple(around.mesh.positions, vertex));
      const [a, b, c]: IAutoMovieVector3[] = corners;
      const x: number = (a!.x + b!.x + c!.x) / 3;
      const z: number = (a!.z + b!.z + c!.z) / 3;
      assert.ok(x <= 2.5 || x >= 3 || z <= -2.5 || z >= -2);
      assert.ok(corners.every((point: IAutoMovieVector3): boolean => nclose(point.y, 1.5, 1e-12)));
    }
  });

  it("averages face velocities from cells incident on each surface vertex", (): void => {
    const moving = pool(4, 4, new Array(16).fill(0), [
      0.5, 0.5, 0.25, 0.25, 0.5, 0.5, 0.25, 0.25, 0.5, 0.5, 0.25, 0.25, 0.5, 0.5, 0.25, 0.25,
    ]);
    const state = AutoMovieEngineFluid.simulateFluidDomain(moving, 20);
    const flowing = AutoMovieEngineFluid.fluidSurfaceGeometry({ domain: moving, state });
    for (let vertex: number = 0; vertex < 25; ++vertex) {
      const row: number = Math.floor(vertex / 5);
      const column: number = vertex % 5;
      let xSum: number = 0;
      let zSum: number = 0;
      let faces: number = 0;
      for (const r of [row - 1, row])
        for (const c of [column - 1, column]) {
          if (r < 0 || r >= 4 || c < 0 || c >= 4) continue;
          const cell: number = r * 4 + c;
          if (state.depth[cell]! <= moving.solver.dryDepth) continue;
          xSum += state.velocityX[r * 5 + c]! + state.velocityX[r * 5 + c + 1]!;
          zSum += state.velocityZ[cell]! + state.velocityZ[cell + 4]!;
          faces += 2;
        }
      assert.ok(nclose(flowing.flow[vertex * 2]!, xSum / Math.max(1, faces), 1e-12));
      assert.ok(nclose(flowing.flow[vertex * 2 + 1]!, zSum / Math.max(1, faces), 1e-12));
    }
    assert.ok(flowing.flow.some((value: number): boolean => value !== 0));
    assert.equal(flowing.step, 20);

    // Direct and prepared readers accept their own states and name a foreign one.
    const foreign = AutoMovieEngineFluid.simulateFluidDomain(fluidDomain({ id: "other-pool" }), 0);
    const read = AutoMovieEngineFluid.prepareFluidSurfaceGeometry(moving);
    const names = (error: unknown): boolean =>
      error instanceof Error && error.message.includes("reflecting-pool") && error.message.includes("other-pool");
    assert.throws(() => AutoMovieEngineFluid.fluidSurfaceGeometry({ domain: moving, state: foreign }), names);
    assert.throws(() => read(foreign), names);
    assert.equal(read(state).step, 20);
  });
});

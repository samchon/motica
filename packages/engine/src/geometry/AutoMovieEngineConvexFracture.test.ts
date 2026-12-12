import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import {
  AutoMovieEngineConvexFracture,
  AutoMovieEngineGeometry,
} from "../index";
import type { IAutoMovieMeshTopology, IAutoMovieVector3 } from "@automovie/interface";


test("AutoMovieEngineConvexFracture partitions authored convex bodies into closed cells with conserved measure", (): void => {
  function check(
    shards: readonly AutoMovieEngineConvexFracture.IShard[],
    volumes: readonly number[],
  ): void {
    assert.deepStrictEqual(shards.length, volumes.length, "one shard per site");
    for (const [index, shard] of shards.entries()) {
      const topology: IAutoMovieMeshTopology =
        AutoMovieEngineGeometry.inspectMeshTopology(shard.mesh);
      assert.deepStrictEqual(shard.site, index, "site ordinal retained");
      assert(
        topology.watertight &&
          topology.degenerate === 0 &&
          nclose(topology.volume, volumes[index]!, 1e-12),
        "closed outward volume in cubic metres",
      );
    }
  }

  const corners: IAutoMovieVector3[] = [];
  for (let corner: number = 0; corner < 8; corner++)
    corners.push({ x: corner & 1, y: (corner >> 1) & 1, z: (corner >> 2) & 1 });
  function partition(sites: readonly IAutoMovieVector3[]): AutoMovieEngineConvexFracture.IShard[] {
    const result = AutoMovieEngineConvexFracture.partition(corners, sites);
    assert.ok(result.success);
    return result.value;
  }

  const left: IAutoMovieVector3 = { x: 0.25, y: 0.5, z: 0.5 };
  const right: IAutoMovieVector3 = { x: 0.75, y: 0.5, z: 0.5 };
  const halves: AutoMovieEngineConvexFracture.IShard[] =
    partition([left, right]);
  check(halves, [0.5, 0.5]);
  const axis: number = 0;
  assert(
    halves.every((shard: AutoMovieEngineConvexFracture.IShard): boolean => {
      const xs: number[] = shard.mesh.positions.filter(
        (_: number, index: number): boolean => index % 3 === axis,
      );
      return (
        xs.includes(0.5) &&
        xs.every((value: number): boolean =>
          shard.site === 0 ? value <= 0.5 : value >= 0.5,
        )
      );
    }),
    "the x bisector belongs to both closed meshes and separates their interiors",
  );

  const sites: readonly IAutoMovieVector3[] = [
    { x: 0.25, y: 0.25, z: 0.5 },
    { x: 0.75, y: 0.25, z: 0.5 },
    { x: 0.25, y: 0.75, z: 0.5 },
    { x: 0.75, y: 0.75, z: 0.5 },
  ];
  check(
    partition([sites[0]!, sites[3]!]),
    [0.5, 0.5],
  );
  const quarters: AutoMovieEngineConvexFracture.IShard[] =
    partition(sites);
  check(quarters, [0.25, 0.25, 0.25, 0.25]);
  assert.deepStrictEqual(
    partition(sites),
    quarters,
    "repeated sites and hull replay the same meshes and shard order",
  );
  const duplicate = AutoMovieEngineConvexFracture.partition(corners, [left, left]);
  assert.ok(!duplicate.success && duplicate.value === null);
  assert.equal(duplicate.errors[0]?.path, "$input.sites[1]");
  assert.match(duplicate.errors[0]!.reason, /sites must be distinct/);
  const outside = AutoMovieEngineConvexFracture.partition(corners, [left, { ...right, x: 2 }]);
  assert.ok(!outside.success && outside.value === null);
  assert.equal(outside.errors[0]?.path, "$input.sites[1]");
  assert.match(outside.errors[0]!.reason, /site lies outside/);
  const unresolved = AutoMovieEngineConvexFracture.partition(corners, [
    { x: 0.25, y: 0.125, z: 0.5 },
    { x: 0.75, y: 0.875, z: 0.5 },
  ]);
  assert.ok(!unresolved.success);
  assert.equal(unresolved.value, null, "rounding one-sixth and five-sixths crosses each cell");
  assert.deepEqual(unresolved.errors.map((finding) => finding.path), ["$input.sites[0]", "$input.sites[1]"]);
  assert.ok(unresolved.errors.every(({ reason }) => reason.includes("rounding moves a corner outside")));
  const partial = AutoMovieEngineConvexFracture.partition(corners, [
    { x: 0.25, y: 0.125, z: 0.5 },
    { x: 0.5, y: 0.875, z: 0.5 },
  ]);
  assert.ok(!partial.success && partial.value !== null);
  assert.deepEqual(partial.errors.map((finding) => finding.path), ["$input.sites[0]"]);
  assert.deepEqual(partial.value.map((shard) => shard.site), [1]);
  const retained = AutoMovieEngineGeometry.inspectMeshTopology(partial.value[0]!.mesh);
  // The bisector reaches y = 5/8 and 7/24 at x = 0 and x = 1.
  assert.ok(retained.watertight && nclose(retained.volume, 13 / 24, 1e-12));
});

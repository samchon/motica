import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieConstructionNode,
  IAutoMovieConstructionPort,
  IAutoMovieConstructionPortLoop,
  IAutoMovieConstructionRealization,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineConstruction } from "../../geometry/AutoMovieEngineConstruction";
import { AutoMovieEngineSolidVector as Vector } from "../../geometry/AutoMovieEngineSolidVector";
import { ConstructionRead } from "../test/engine/construction/ConstructionRead";
import { ConstructionShapes } from "../test/engine/construction/ConstructionShapes";
import { constructionPortAddress } from "./constructionPortAddress";

describe("constructionPortRealize", () => {
  // A wall of radius 80 mm down -z from z = 0 (station 0) to -0.2 m, phase 0 at +x. A slit 0.04 mm tall and
  // 48 mm wide across its front at station 100 mm, its centre line falling 2.7 mm toward both ends, opens into
  // an ellipsoidal pocket inside the wall: half axes 12 mm up, 30 mm across and 25 mm deep about (50, 0, -100) mm.
  const loop: IAutoMovieConstructionPortLoop = {
    centre: { station: 0.1, phase: 0 },
    semi: { stationMetres: 0.00002, phaseRadians: 0.3 },
    sense: 1,
    bend: [0.0027, 0.0003, 0, 0.0003, 0.0027],
  };
  const port = (change: Partial<IAutoMovieConstructionPort> = {}): IAutoMovieConstructionPort => ({
    type: "port",
    name: "slit",
    host: ConstructionShapes.cylinder("wall", ConstructionShapes.DOWN, 0.08, 0.2),
    hostFace: "wall",
    loop,
    band: "band.slit",
    part: ConstructionShapes.ellipsoid(
      "pocket",
      { origin: { x: 0.05, y: 0, z: -0.1 }, u: { x: 0, y: 0, z: 1 }, v: { x: 0, y: 1, z: 0 } },
      0.012,
      0.03,
      0.025,
    ),
    partFace: "pocket",
    recess: true,
    partEnd: "top",
    rail: 0.008,
    correspondence: "length",
    crease: [-1, 0, 0],
    count: 32,
    rows: 4,
    ...change,
  });
  const realize = (root: IAutoMovieConstructionNode): IAutoMovieConstructionRealization.IRealization =>
    AutoMovieEngineConstruction.realize({ name: "made", root }, { chord: 1e-4 });

  test("opens a bent slit whose band leaves both rims as a crease", () => {
    const real = realize(port());
    assert.deepEqual(real.diagnostics, []);
    const wall: IAutoMovieSolidSurface = ConstructionRead.surface(real, "wall");
    const band: IAutoMovieSolidSurface = ConstructionRead.surface(real, "band.slit");
    for (let k: number = 0; k < 24; ++k) {
      const c: number = (2 * Math.PI * k) / 24;
      // The band starts on the wall at the bent loop's own address.
      const [u, v] = constructionPortAddress(loop, c, 1);
      const start = band.jet(0, c);
      const expected = wall.jet(u, v).p;
      assert.ok(Vector.norm(Vector.sub(start.p, expected)) < 1e-6, `clock ${c}: ${start.p} vs ${expected}`);
      // It leaves straight into the wall, along the crease.
      const leaving = Vector.unit(start.u)!;
      assert.ok(Vector.dot(leaving, [-1, 0, 0]) > 1 - 1e-9, `clock ${c}: ${leaving}`);
    }
    // The rims stand the slit's 0.04 mm apart at its middle, and the centre line falls 2.7 mm to its ends.
    const top = band.jet(0, 0).p;
    const bottom = band.jet(0, Math.PI).p;
    assert.ok(Math.abs(Vector.norm(Vector.sub(top, bottom)) - 0.04) < 1e-6, `${top} ${bottom}`);
    const end = band.jet(0, Math.PI / 2).p;
    assert.ok(Math.abs(end[2] - (-100 - 2.7)) < 1e-6, `${end}`);
  });

  test("ends the band's stations on its length for any row count", () => {
    for (const rows of [5, 6, 7, 11, 12, 13]) {
      const real = realize(port({ rows }));
      assert.deepEqual(real.diagnostics, [], `rows ${rows}`);
      const solid = real.chains.find((chain): boolean => chain.solid?.surface.name === "band.slit")?.solid;
      assert.ok(solid !== undefined, `rows ${rows}: no band chain`);
      assert.equal(solid.stations.length, rows + 1);
      assert.equal(solid.stations.at(-1), solid.surface.domain![1], `rows ${rows}`);
    }
  });

  test("lays the collar's rings square to the slit, its first ring the wall's nearest vertices to the rim", () => {
    const collar: number[] = [0.0003, 0.0006];
    const plain = realize(port());
    const real = realize(port({ collar }));
    assert.deepEqual(real.diagnostics, []);
    const { positions, indices, coordinates, owners } = real.mesh;
    const wall: number = owners.indexOf("wall");
    const banded: number = owners.indexOf("band.slit");
    const point = (v: number): [number, number, number] => [
      1000 * positions[3 * v]!,
      1000 * positions[3 * v + 1]!,
      1000 * positions[3 * v + 2]!,
    ];
    // Each edge bounds at most two triangles, and the collar opens no edge the wall without it leaves closed.
    const edges = (mesh: { indices: number[] }): Map<string, number> => {
      const count: Map<string, number> = new Map();
      for (let t: number = 0; t < mesh.indices.length; t += 3)
        for (let k: number = 0; k < 3; ++k) {
          const a: number = mesh.indices[t + k]!;
          const b: number = mesh.indices[t + ((k + 1) % 3)]!;
          const key: string = a < b ? `${a}/${b}` : `${b}/${a}`;
          count.set(key, (count.get(key) ?? 0) + 1);
        }
      return count;
    };
    const open = (count: Map<string, number>): number => [...count.values()].filter((n: number): boolean => n === 1).length;
    const counted: Map<string, number> = edges(real.mesh);
    assert.ok([...counted.values()].every((n: number): boolean => n <= 2));
    assert.equal(open(counted), open(edges(plain.mesh)));
    // The rim: wall vertices sharing a triangle with the band.
    const neighbours: Map<number, Set<number>> = new Map();
    const rim: Set<number> = new Set();
    for (let t: number = 0; t < indices.length; t += 3) {
      const tri: number[] = [indices[t]!, indices[t + 1]!, indices[t + 2]!];
      const onBand: boolean = tri.some((v: number): boolean => coordinates[3 * v] === banded);
      for (const v of tri) {
        if (onBand && coordinates[3 * v] === wall) rim.add(v);
        for (const w of tri) if (w !== v) (neighbours.get(v) ?? neighbours.set(v, new Set()).get(v)!).add(w);
      }
    }
    assert.equal(rim.size, 32);
    const band: IAutoMovieSolidSurface = ConstructionRead.surface(real, "band.slit");
    for (const v of rim) {
      // The rim vertex's clock on the band, read by its nearest column.
      let c: number = 0;
      for (let k: number = 0; k < 32; ++k)
        if (Vector.norm(Vector.sub(band.jet(0, (2 * Math.PI * k) / 32).p, point(v))) < 1e-6) c = (2 * Math.PI * k) / 32;
      const along = Vector.unit(band.jet(0, c).v)!;
      let nearest: number = -1;
      let least: number = Infinity;
      for (const w of neighbours.get(v)!) {
        if (coordinates[3 * w] !== wall || rim.has(w)) continue;
        const d: number = Vector.norm(Vector.sub(point(w), point(v)));
        if (d < least) [nearest, least] = [w, d];
      }
      // The rings stand at their distances' shares of the wall's length out to the last, which exceeds its chord by a few parts in a
      // million on this wall's bend.
      assert.ok(least > 0 && least <= 1000 * collar[0]! * (1 + 1e-4), `rim vertex at clock ${c}: nearest wall vertex ${least} mm away`);
      const step = Vector.unit(Vector.sub(point(nearest), point(v)))!;
      assert.ok(Math.abs(Vector.dot(step, along)) < 0.02, `rim vertex at clock ${c}: step ${step} against the slit ${along}`);
    }
  });

  test("keeps a creased collar on a wall convex from its rims, the rims on the loop where the slit's sides already meet", () => {
    // The wall turns convex at the loop itself, so each side's line meets the other's at the rims in the section square to the
    // slit: no apex lies behind them.
    const real = realize(port({ collar: [0.0003, 0.0006] }));
    assert.deepEqual(real.diagnostics, []);
    const band: IAutoMovieSolidSurface = ConstructionRead.surface(real, "band.slit");
    const wall: IAutoMovieSolidSurface = ConstructionRead.surface(real, "wall");
    for (let k: number = 0; k < 32; ++k) {
      const c: number = (2 * Math.PI * k) / 32;
      const [u, v] = constructionPortAddress(loop, c, 1);
      const start = band.jet(0, c).p;
      const expected = wall.jet(u, v).p;
      assert.ok(Vector.norm(Vector.sub(start, expected)) < 1e-6, `clock ${c}: rim ${start} vs ${expected}`);
    }
    const { positions, coordinates, owners } = real.mesh;
    const owner: number = owners.indexOf("wall");
    let near: number = 0;
    for (let v: number = 0; 3 * v < positions.length; ++v) {
      if (coordinates[3 * v] !== owner) continue;
      const [x, y, z] = [0, 1, 2].map((i: number): number => 1000 * positions[3 * v + i]!) as [number, number, number];
      if (Math.abs(z + 100) > 3.5 || x < 0) continue;
      ++near;
      assert.ok(Math.abs(Math.hypot(x, y) - 80) < 1e-6, `collar vertex ${[x, y, z]} off the wall by ${Math.hypot(x, y) - 80} mm`);
    }
    assert.ok(near >= 96, `${near} wall vertices about the slit`);
  });

  test("refuses a collar that is not increasing positive distances", () => {
    for (const collar of [[], [0], [0.0006, 0.0003]])
      assert.throws(() => realize(port({ collar })), /collar is not at least one increasing positive distance/);
  });

  test("admits a bent loop on a port only", () => {
    assert.throws(
      () => realize(port({ crease: [0, 0, 0] })),
      /crease is not a finite direction of positive length/,
    );
    assert.throws(() => realize(port({ loop: { ...loop, bend: [0.001] } })), /loop bend is not at least 2 finite station offsets/);
  });
});

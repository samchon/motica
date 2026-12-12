import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { prepareHumanSkinTargetShape } from "../skin-rig/prepareHumanSkinTargetShape";
import { createHumanSkinTubeFace } from "../test/skin-rig/createHumanSkinTubeFace";
import { humanEyelidPortBand } from "../head/eyelid-port/humanEyelidPortBand";
import { prepareHumanFaceUnitRegion } from "./prepareHumanFaceUnitRegion";
import { prepareHumanFaceUnitTargets } from "./prepareHumanFaceUnitTargets";
import { prepareHumanThinPlateSpline } from "../thin-plate-spline/prepareHumanThinPlateSpline";
import { bindHumanFaceUnits } from "./bindHumanFaceUnits";
import { carryHumanFaceUnits } from "./carryHumanFaceUnits";
import { decodeHumanFaceUnits } from "./decodeHumanFaceUnits";
import { HUMAN_FACE_UNITS_HM08 } from "./HUMAN_FACE_UNITS_HM08";
import type { IHumanFaceUnits } from "./IHumanFaceUnits";
import type { IHumanFaceUnitsFollowers } from "./IHumanFaceUnitsFollowers";
import type { IHumanFaceUnitsSubdivision } from "./IHumanFaceUnitsSubdivision";
import { subdivideHumanFaceUnits } from "./subdivideHumanFaceUnits";

const UNITS: IHumanFaceUnits = decodeHumanFaceUnits(HUMAN_FACE_UNITS_HM08);
const COUNT: number = UNITS.teethStart;
const LANDMARKS: (readonly number[])[] = [...UNITS.landmarks.values()];

/** HM08's region as a skin: its positions, its polygons fanned into triangles. */
const skin = (warp: (p: readonly number[]) => number[]) => {
  const positions: number[] = [];
  for (let v: number = 0; v < COUNT; ++v)
    positions.push(
      ...warp([
        UNITS.positions[3 * v]!,
        UNITS.positions[3 * v + 1]!,
        UNITS.positions[3 * v + 2]!,
      ]),
    );
  const indices: number[] = [];
  for (let f: number = 0; f + 1 < UNITS.polygonStarts.length; ++f) {
    const start: number = UNITS.polygonStarts[f]!;
    for (let k: number = start + 1; k + 1 < UNITS.polygonStarts[f + 1]!; ++k)
      indices.push(
        UNITS.polygons[start]!,
        UNITS.polygons[k]!,
        UNITS.polygons[k + 1]!,
      );
  }
  return {
    positions,
    normals: new Array<number>(positions.length).fill(0),
    indices,
    coincident: Int32Array.from({ length: COUNT }, (_, v: number): number => v),
  };
};

/** HM08's region outside its oral cavity, the vertices a skin binds. */
const VERTICES: Int32Array = Int32Array.from(
  { length: COUNT },
  (_, v: number): number => v,
).filter((v: number): boolean => (UNITS.flags[v]! & 1) === 0);

/**
 * HM08's own binding classes, read from its MPFB2 weights: every vertex names
 * its side of the mouth, and a lid vertex its lid.
 */
const CLASSES: Uint8Array = Uint8Array.from(
  VERTICES,
  (v: number): number =>
    (UNITS.jaw[v]! >= 0.5 ? 3 : 1) |
    (UNITS.upperLid[v]! > UNITS.lowerLid[v]! ? 4 : 0) |
    (UNITS.lowerLid[v]! > UNITS.upperLid[v]! ? 8 : 0),
);

const NO_FOLLOWERS: IHumanFaceUnitsFollowers = {
  vertices: new Int32Array(0),
  starts: Int32Array.of(0),
  leaders: new Int32Array(0),
  weights: new Float64Array(0),
};

describe("carryHumanFaceUnits", (): void => {
  /**
   * @evidence contracts/development/testing.md#behavioral-verification Sample the same donor motion on a cheek, the eyelid strip and its pocket. Coincident copies on the pocket seam have to stay together.
   * @evidence contracts/development/testing.md#independent-expectations An unrelated cheek movement fades from full at the facial boundary to zero in the orbit. Symmetric boundary data leave half the shift halfway across.
   */
  test("face targets cannot move the rigid orbit through an eyelid seam", (): void => {
    const { faceLandmarks } = createHumanSkinTubeFace();
    const owners: string[] = ["trunk", humanEyelidPortBand("eye.pocket"), "eye.pocket"];
    const coordinates: number[] = [
      0, 0, 0, 1, 1, 0, 1, 2, 0, 1, 3, 0, 2, 0, 0, 0, 0, 0,
    ];
    const positions: number[] = Array.from({ length: 6 }, () => [0.09, 1.565, 0.032]).flat();
    const region = prepareHumanFaceUnitRegion({
      positions, coordinates, owners,
      palette: ["head"],
      boneIndices: new Uint8Array(24),
      weights: Array.from({ length: 6 }, () => [1, 0, 0, 0]).flat(),
      rimSides: new Int8Array(6),
      lipContact: (): number => faceLandmarks.stomion[1]!,
      landmarks: faceLandmarks,
    });
    const targets = prepareHumanFaceUnitTargets(
      region, NO_FOLLOWERS, Int32Array.of(0, 1, 2, 3, 4, 4),
      (shift, moved) => ({
        indices: [...moved],
        positions: moved.flatMap((v: number) => Array.from(shift.slice(3 * v, 3 * v + 3))),
        normals: Array<number>(3 * moved.length).fill(0),
      }),
      (name: string): boolean => name === "jawOpen" || name === "cheekPuff",
    );
    assert.ok(targets.length > 0);
    for (const target of targets) {
      const magnitude = (v: number): number => {
        const k: number = target.indices!.indexOf(v);
        return k === -1 ? 0 : Math.hypot(...target.positions.slice(3 * k, 3 * k + 3));
      };
      assert.ok(magnitude(0) > 0);
      assert.equal(magnitude(4), 0, target.name);
      assert.equal(magnitude(5), 0, target.name);
      assert.ok(magnitude(1) > magnitude(2) && magnitude(2) > magnitude(3));
      assert.ok(Math.abs(magnitude(2) / magnitude(0) - 0.5) < 1e-8);
    }
  });

  test("HM08's subdivided surface bound to itself reproduces every subdivided target", (): void => {
    const subdivision: IHumanFaceUnitsSubdivision = subdivideHumanFaceUnits(
      UNITS,
      Float64Array.from(UNITS.positions),
      2,
    );
    const count: number = subdivision.vertexCount;
    const indices: number[] = [];
    for (let q: number = 0; 4 * q < subdivision.quads.length; ++q) {
      const [a, b, c, d] = subdivision.quads.subarray(4 * q, 4 * q + 4);
      indices.push(a!, b!, c!, a!, c!, d!);
    }
    const mesh = {
      positions: Array.from(subdivision.positions),
      normals: new Array<number>(3 * count).fill(0),
      indices,
      coincident: Int32Array.from({ length: count }, (_, v: number) => v),
    };
    const binding = bindHumanFaceUnits(
      UNITS,
      subdivision,
      mesh.positions,
      Int32Array.from({ length: count }, (_, v: number): number => v),
      new Uint8Array(count),
    );
    const targets = carryHumanFaceUnits(
      UNITS,
      subdivision,
      binding,
      NO_FOLLOWERS,
      prepareHumanThinPlateSpline(LANDMARKS, LANDMARKS),
      mesh.coincident,
      prepareHumanSkinTargetShape(mesh),
    );
    const carried = new Map(targets.map((t) => [t.name, t]));
    for (const source of UNITS.targets) {
      const delta: Map<number, number[]> = new Map(
        Array.from(source.indices, (u: number, r: number) => [
          u,
          [0, 1, 2].map((a: number): number => source.deltas[3 * r + a]!),
        ]),
      );
      const target = carried.get(source.name);
      const at: Map<number, number> = new Map(
        (target?.indices ?? []).map((v: number, r: number) => [v, r]),
      );
      for (let v: number = 0; v < count; ++v) {
        const d: number[] = [0, 0, 0];
        for (
          let k: number = subdivision.stencilStarts[v]!;
          k < subdivision.stencilStarts[v + 1]!;
          ++k
        ) {
          const shift: number[] | undefined = delta.get(
            subdivision.stencilSources[k]!,
          );
          if (shift !== undefined)
            for (let a: number = 0; a < 3; ++a)
              d[a]! += subdivision.stencilWeights[k]! * shift[a]!;
        }
        if (Math.hypot(d[0]!, d[1]!, d[2]!) < 1e-5) continue;
        const row: number | undefined = at.get(v);
        assert.ok(row !== undefined, `${source.name} drops vertex ${v}`);
        for (let a: number = 0; a < 3; ++a)
          assert.ok(
            Math.abs(target!.positions[3 * row + a]! - d[a]!) <= 1e-9,
            `${source.name} at ${v}`,
          );
      }
    }
  });

  test("every bound vertex takes only polygons its class admits", (): void => {
    const mesh = skin((p) => [p[0]! + 0.002, p[1]!, p[2]! * 1.03]);
    const subdivision: IHumanFaceUnitsSubdivision = subdivideHumanFaceUnits(
      UNITS,
      Float64Array.from(UNITS.positions),
      2,
    );
    const binding = bindHumanFaceUnits(
      UNITS,
      subdivision,
      mesh.positions,
      VERTICES,
      CLASSES,
    );
    // Each subdivided vertex's region polygons, as corner lists.
    const polygons: number[][][] = Array.from(
      { length: subdivision.vertexCount },
      (): number[][] => [],
    );
    for (let q: number = 0; 4 * q < subdivision.quads.length; ++q) {
      const f: number = subdivision.parents[q]!;
      const corners: number[] = Array.from(
        UNITS.polygons.subarray(
          UNITS.polygonStarts[f]!,
          UNITS.polygonStarts[f + 1]!,
        ),
      );
      for (const u of subdivision.quads.subarray(4 * q, 4 * q + 4))
        polygons[u]!.push(corners);
    }
    const lid = (u: number): number =>
      Math.sign(UNITS.upperLid[u]! - UNITS.lowerLid[u]!);
    const admits = (c: number, corners: number[]): boolean =>
      corners.some((u: number): boolean => (UNITS.flags[u]! & 3) === 0) &&
      corners.some(
        (u: number): boolean => UNITS.jaw[u]! >= 0.5 === ((c & 2) !== 0),
      ) &&
      ((c & 4) === 0 ||
        !corners.some((u: number): boolean => lid(u) < 0) ||
        corners.some((u: number): boolean => lid(u) > 0)) &&
      ((c & 8) === 0 ||
        !corners.some((u: number): boolean => lid(u) > 0) ||
        corners.some((u: number): boolean => lid(u) < 0));
    for (let n: number = 0; n < VERTICES.length; ++n) {
      let total: number = 0;
      for (
        let k: number = binding.starts[n]!;
        k < binding.starts[n + 1]!;
        ++k
      ) {
        const u: number = binding.sources[k]!;
        total += binding.weights[k]!;
        assert.ok(
          polygons[u]!.some((corners: number[]): boolean =>
            admits(CLASSES[n]!, corners),
          ),
          `vertex ${VERTICES[n]} binds across a fissure to ${u}`,
        );
      }
      if (binding.starts[n + 1]! > binding.starts[n]!)
        assert.ok(Math.abs(total - 1) <= 1e-9, `vertex ${VERTICES[n]}`);
    }
  });

  test("a symmetric warp keeps each Left target the mirror of its Right target", (): void => {
    const warp = (p: readonly number[]): number[] => [
      1.04 * p[0]! + 0.3 * p[2]! * p[2]!,
      0.97 * p[1]! + 0.1 * p[0]! * p[0]!,
      1.08 * p[2]!,
    ];
    // Mirror pairs by position: HM08's region is symmetric about z = 0.
    const key = (x: number, y: number, z: number): string => `${x},${y},${z}`;
    const at: Map<string, number> = new Map();
    for (let v: number = 0; v < COUNT; ++v)
      at.set(
        key(
          UNITS.positions[3 * v]!,
          UNITS.positions[3 * v + 1]!,
          UNITS.positions[3 * v + 2]!,
        ),
        v,
      );
    const mirror: Int32Array = Int32Array.from(
      { length: COUNT },
      (_, v: number): number =>
        at.get(
          key(
            UNITS.positions[3 * v]!,
            UNITS.positions[3 * v + 1]!,
            -UNITS.positions[3 * v + 2]!,
          ),
        ) ?? -1,
    );
    // Make each Right target the exact mirror of its Left one.
    const symmetric: IHumanFaceUnits = {
      ...UNITS,
      targets: UNITS.targets.flatMap((t) => {
        if (t.name.endsWith("Right")) return [];
        if (!t.name.endsWith("Left")) return [t];
        const rows: [number, number, number, number][] = [];
        t.indices.forEach((v: number, r: number): void => {
          if (v >= COUNT || mirror[v]! === -1) return;
          rows.push([
            mirror[v]!,
            t.deltas[3 * r]!,
            t.deltas[3 * r + 1]!,
            -t.deltas[3 * r + 2]!,
          ]);
        });
        rows.sort((a, b) => a[0] - b[0]);
        return [
          t,
          {
            ...t,
            name: t.name.replace(/Left$/, "Right"),
            indices: Uint16Array.from(rows.map((r) => r[0])),
            deltas: Float32Array.from(rows.flatMap((r) => [r[1], r[2], r[3]])),
          },
        ];
      }),
    };
    const mesh = skin(warp);
    const spline = prepareHumanThinPlateSpline(LANDMARKS, LANDMARKS.map(warp));
    const warped: Float64Array = new Float64Array(3 * UNITS.vertexCount);
    const image: number[] = [0, 0, 0];
    for (let v: number = 0; v < UNITS.vertexCount; ++v) {
      spline.map(
        [
          UNITS.positions[3 * v]!,
          UNITS.positions[3 * v + 1]!,
          UNITS.positions[3 * v + 2]!,
        ],
        image,
      );
      warped.set(image, 3 * v);
    }
    const subdivision: IHumanFaceUnitsSubdivision = subdivideHumanFaceUnits(
      symmetric,
      warped,
      2,
    );
    const binding = bindHumanFaceUnits(
      symmetric,
      subdivision,
      mesh.positions,
      VERTICES,
      CLASSES,
    );
    const carried = new Map(
      carryHumanFaceUnits(
        symmetric,
        subdivision,
        binding,
        NO_FOLLOWERS,
        spline,
        mesh.coincident,
        prepareHumanSkinTargetShape(mesh),
      ).map((t) => [t.name, t]),
    );
    const shift = (name: string, v: number): number[] => {
      const t = carried.get(name)!;
      const r: number = t.indices!.indexOf(v);
      return r === -1
        ? [0, 0, 0]
        : [0, 1, 2].map((a: number): number => t.positions[3 * r + a]!);
    };
    for (const name of [...carried.keys()].filter((n: string): boolean =>
      n.endsWith("Left"),
    )) {
      const right: string = name.replace(/Left$/, "Right");
      for (const v of carried.get(name)!.indices!) {
        if (mirror[v]! === -1) continue;
        const l: number[] = shift(name, v);
        const r: number[] = shift(right, mirror[v]!);
        assert.ok(
          Math.hypot(l[0]! - r[0]!, l[1]! - r[1]!, l[2]! + r[2]!) <= 1e-6,
          `${name} at ${v}`,
        );
      }
    }
  });
});

import assert from "node:assert/strict";
import { nclose } from "@automovie/config";
import { describe, test } from "vitest";
import { AutoMovieEngineConstruction, AutoMovieEngineViewLoft } from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionRealization,
  IAutoMovieHumanMouthConstruction,
  IAutoMovieHumanOralAnatomy,
  IAutoMovieHumanToothPlacement,
  IAutoMovieSolidSurface,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { humanMouthCreate } from "../mouth/humanMouthCreate";
import { HUMAN_MOUTH_PRIOR_GINGIVA } from "../mouth-prior/HUMAN_MOUTH_PRIOR_GINGIVA";
import { HUMAN_MOUTH_PRIOR_TONGUE } from "../mouth-prior/HUMAN_MOUTH_PRIOR_TONGUE";
import { humanMouthLingualCurve } from "./humanMouthLingualCurve";
import { humanMouthParts } from "./humanMouthParts";

/** A generic adult head's mouth inputs, millimetres, the stomion at height 0 and the face's front near x = 90. */
function inputs(): IAutoMovieHumanMouthConstruction.IInputs {
  return {
    stomion: 0,
    width: 25,
    upper: 8,
    lower: 10,
    gap: 0,
    subnasale: 20,
    menton: [65, -45],
    cervical: [40, -45],
    sex: 0,
    gonion: 0,
    jaw: [-90, 20],
    contact: (u: number): number => -1.5 * u * u,
    front: (y: number, z: number): number => 90 - (z * z) / 60 - (y * y) / 200,
  };
}

/** Largest distance a realized triangle stands off its part, mm. */
const CHORD_MM: number = 0.2;

const REALIZED: Map<IAutoMovieViewPart, IAutoMovieConstructionRealization.IRealization> = new Map();

/** Each part's realization, once. */
function realize(part: IAutoMovieViewPart): IAutoMovieConstructionRealization.IRealization {
  const found: IAutoMovieConstructionRealization.IRealization | undefined = REALIZED.get(part);
  if (found !== undefined) return found;
  const real: IAutoMovieConstructionRealization.IRealization = AutoMovieEngineConstruction.realize(
    { name: part.name, root: { type: "source", name: part.name, source: part.name } },
    { chord: CHORD_MM / 1000, sources: new Map([[part.name, part]]) },
  );
  REALIZED.set(part, real);
  return real;
}

/** Edges used by exactly one triangle. */
function openEdges(indices: ArrayLike<number>): number {
  const count: Map<number, number> = new Map();
  for (let t: number = 0; t < indices.length; t += 3)
    for (let k: number = 0; k < 3; ++k) {
      const a: number = indices[t + k]!;
      const b: number = indices[t + ((k + 1) % 3)]!;
      const key: number = a < b ? a * 4294967296 + b : b * 4294967296 + a;
      count.set(key, (count.get(key) ?? 0) + 1);
    }
  let open: number = 0;
  for (const n of count.values()) if (n === 1) ++open;
  return open;
}

describe("humanMouthParts", (): void => {
  const mouth: IAutoMovieHumanOralAnatomy = humanMouthCreate(inputs()).mouth;
  const parts: IAutoMovieViewPart[] = humanMouthParts(mouth, 0.5);

  test("builds every crown, both gums and the tongue", (): void => {
    assert.equal(parts.length, mouth.teeth.length + 3);
    assert.deepEqual(
      parts.slice(-3).map((part: IAutoMovieViewPart): string => part.name),
      ["mouth.gum.upper", "mouth.gum.lower", "mouth.tongue"],
    );
  });

  test("realizes each part as one closed surface", (): void => {
    for (const part of parts) {
      const real = realize(part);
      assert.deepEqual(real.diagnostics, [], part.name);
      assert.ok(real.mesh.indices.length > 0, part.name);
      assert.equal(openEdges(real.mesh.indices), 0, `${part.name} is closed`);
    }
  });

  test("keeps each crown between its root's stub and its edge along its axis", (): void => {
    for (const tooth of mouth.teeth) {
      const part: IAutoMovieViewPart = parts.find(
        (p: IAutoMovieViewPart): boolean => p.name === `mouth.tooth.${tooth.name}`,
      )!;
      const positions: ArrayLike<number> = realize(part).mesh.positions;
      const reach: number = Math.hypot(tooth.crown.width, tooth.crown.depth) / 2;
      for (let i: number = 0; i < positions.length; i += 3) {
        const d: number[] = [0, 1, 2].map(
          (k: number): number => positions[i + k]! * 1000 - tooth.neck[k]!,
        );
        const along: number = d[0]! * tooth.axis[0] + d[1]! * tooth.axis[1] + d[2]! * tooth.axis[2];
        const across: number = Math.sqrt(Math.max(0, d[0]! ** 2 + d[1]! ** 2 + d[2]! ** 2 - along ** 2));
        assert.ok(along >= -HUMAN_MOUTH_PRIOR_GINGIVA - 1e-6, `${tooth.name} reaches below its stub`);
        assert.ok(along <= tooth.crown.height + 1e-6, `${tooth.name} reaches past its edge`);
        assert.ok(across <= reach + 1e-6, `${tooth.name} reaches past its crown`);
      }
    }
  });

  test("narrows the tongue's dorsum and margins ever faster into its tip, with no rim round it", (): void => {
    const part: IAutoMovieViewPart = parts.at(-1)!;
    const surface: IAutoMovieSolidSurface = AutoMovieEngineViewLoft.create(part).surface!;
    const first: number = part.stations[0]!;
    const length: number = part.stations.at(-1)! - first;
    // The section's top and half width at a share of the length, by its outline's samples.
    const reach = (share: number): [number, number] => {
      let top: number = -Infinity;
      let half: number = 0;
      for (let j: number = 0; j < 256; ++j) {
        const p: AutoMovieVector3Tuple = surface.jet(first + share * length, (2 * Math.PI * j) / 256).p;
        top = Math.max(top, p[1]);
        half = Math.max(half, Math.abs(p[2]));
      }
      return [top, half];
    };
    // Over the last held section and the closure past it: each step falls and narrows by more than the one before.
    const step: number = 0.0025;
    let previous: [number, number] | null = null;
    let [top, half] = reach(0.97);
    for (let share: number = 0.97 + step; share < 0.995; share += step) {
      const [nextTop, nextHalf] = reach(share);
      const slopes: [number, number] = [nextTop - top, nextHalf - half];
      assert.ok(slopes[0] < 0 && slopes[1] < 0, `the tip rises or widens at ${share}`);
      if (previous !== null)
        assert.ok(
          slopes[0] < previous[0] + 1e-3 && slopes[1] < previous[1] + 1e-3,
          `the tip's taper slows at ${share}: ${slopes} after ${previous}`,
        );
      previous = slopes;
      [top, half] = [nextTop, nextHalf];
    }
  });

  /**
   * The tip is the foremost pole on the tongue. Its height is prescribed by
   * the lower incisors even if the tongue body has different proportions.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Read the closed loft's front pole on the realized triangles.
   * @evidence contracts/development/testing.md#independent-expectations The placement contract supplies the height independently of the tongue outline and its section law.
   */
  test("the tongue tip follows the height placed by the lower incisors", (): void => {
    const positions: number[] = realize(parts.at(-1)!).mesh.positions;
    let tip: number = 0;
    for (let i: number = 3; i < positions.length; i += 3)
      if (positions[i]! > positions[tip]!) tip = i;
    assert.ok(nclose(positions[tip + 1]! * 1000, mouth.tongue.tipTop, 1e-6),
      `tip at ${positions[tip + 1]! * 1000}, expected ${mouth.tongue.tipTop} mm`);
  });

  test("rests the tongue between the floor and the dorsum, from its back to its tip", (): void => {
    const positions: ArrayLike<number> = realize(parts.at(-1)!).mesh.positions;
    const { tongue } = mouth;
    // A smooth loft through sampled sections may pass a held extreme by a sliver of the height between samples.
    const slack: number = 0.02 * (tongue.dorsum - tongue.floor);
    for (let i: number = 0; i < positions.length; i += 3) {
      const x: number = positions[i]! * 1000;
      const y: number = positions[i + 1]! * 1000;
      assert.ok(x >= tongue.back - slack && x <= tongue.tip + slack, `x ${x}`);
      assert.ok(y >= tongue.floor - slack && y <= tongue.dorsum + slack, `y ${y}`);
    }
  });

  test("rests the tongue's margins the law's clearance inside the lower crowns' lingual faces, its tip behind the incisors", (): void => {
    const positions: ArrayLike<number> = realize(parts.at(-1)!).mesh.positions;
    const curve: [number, number][] = humanMouthLingualCurve(mouth.teeth);
    const lingual = (x: number): number => {
      const i: number = curve.findIndex(([b]: [number, number]): boolean => b >= x);
      const [a, za] = curve[i - 1]!;
      const [b, zb] = curve[i]!;
      return za + ((zb - za) * (x - a)) / (b - a);
    };
    // MetaHuman's margins stand 1 to 1.7 mm inside its crowns, the law's
    // clearance at the median. One scale on the law's smooth widths cannot
    // follow the lingual curve's corners from crown to crown, which leaves
    // about a millimetre more or less.
    const { clearance } = HUMAN_MOUTH_PRIOR_TONGUE;
    const tolerance: number = 1.25;
    let front: number = -Infinity;
    for (let i: number = 0; i < positions.length; i += 3) front = Math.max(front, positions[i]! * 1000);
    assert.ok(front < curve.at(-1)![0], `the tip at ${front} stands behind the incisors`);
    // The margins, short of the tip's rounded end.
    for (let x: number = curve[0]![0] + 0.25; x < front - 1; x += 0.5) {
      let half: number = 0;
      for (let i: number = 0; i < positions.length; i += 3)
        if (Math.abs(positions[i]! * 1000 - x) < 0.25) half = Math.max(half, Math.abs(positions[i + 2]! * 1000));
      assert.ok(half < lingual(x), `margin ${half} past the crowns' ${lingual(x)} at ${x}`);
      assert.ok(Math.abs(half - (lingual(x) - clearance)) <= tolerance, `margin ${half} against ${lingual(x)} at ${x}`);
    }
  });

  test("wraps every neck of a jaw in its gum", (): void => {
    for (const jaw of ["upper", "lower"] as const) {
      const positions: ArrayLike<number> = realize(
        parts.find((p: IAutoMovieViewPart): boolean => p.name === `mouth.gum.${jaw}`)!,
      ).mesh.positions;
      const lo: number[] = [Infinity, Infinity, Infinity];
      const hi: number[] = [-Infinity, -Infinity, -Infinity];
      for (let i: number = 0; i < positions.length; i += 3)
        for (let k: number = 0; k < 3; ++k) {
          lo[k] = Math.min(lo[k]!, positions[i + k]! * 1000);
          hi[k] = Math.max(hi[k]!, positions[i + k]! * 1000);
        }
      for (const tooth of mouth.teeth.filter(
        (t: IAutoMovieHumanToothPlacement): boolean => t.jaw === jaw,
      ))
        // The margin runs at the neck, so the neck may sit on the gum's chord-sampled bound.
        tooth.neck.forEach((value: number, k: number): void =>
          assert.ok(value >= lo[k]! - CHORD_MM && value <= hi[k]! + CHORD_MM, `${tooth.name}'s neck lies in its gum`),
        );
    }
  });
});

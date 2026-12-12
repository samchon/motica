import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineConstruction, AutoMovieEngineSolidVector } from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanMouthConstruction,
  IAutoMovieHumanOralAnatomy,
} from "@automovie/interface";

import { HUMAN_MOUTH_PRIOR_GINGIVA } from "../mouth-prior/HUMAN_MOUTH_PRIOR_GINGIVA";
import { HUMAN_MOUTH_PRIOR_MUCOSA } from "../mouth-prior/HUMAN_MOUTH_PRIOR_MUCOSA";
import { humanMouthCreate } from "../mouth/humanMouthCreate";
import type { IHumanMouthConstructionParams } from "./IHumanMouthConstructionParams";
import { humanMouthArchEnvelope } from "./humanMouthArchEnvelope";
import { humanOralSac } from "./humanOralSac";
import { humanToothCrownSections } from "./humanToothCrownSections";

/** A generic adult head's mouth inputs, millimetres, the stomion at height 0 and the face's front near x = 90. */
const INPUTS: IAutoMovieHumanMouthConstruction.IInputs = {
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

const PARAMS: IHumanMouthConstructionParams = {
  sex: 0,
  mentonStationMm: 0,
  contactSamples: 8,
  valleyReachMm: 6,
  sac: {
    stepMm: 0.5,
    shoulder: 0.8,
    domeClearanceMm: 2,
    domeShares: [1, 0.7, 0.5, 0.35, 0.25, 0.16, 0.1, 0.06, 0.03, 0.012],
    archStepMm: 2,
    order: 16,
    samples: 64,
  },
  port: { rails: 16, columns: 32, collarMm: [0.5] },
  partStepMm: 0.5,
  partChordMm: 0.2,
};

describe("humanOralSac", (): void => {
  const mouth: IAutoMovieHumanOralAnatomy = humanMouthCreate(INPUTS).mouth;

  /**
   * @evidence contracts/development/testing.md#behavioral-verification Locate the lower turn of the vestibule relative to the placed, inclined crown after the two arches have been separated.
   * @evidence contracts/development/testing.md#independent-expectations The attached gingiva spans its height from the neck. The turn belongs in its outer covering, which extends half a mucosa beyond the gum. The floor continues below this turn.
   */
  test("the lower vestibule turns at the covered incisor gum", (): void => {
    const { vestibule, teeth }: IAutoMovieHumanOralAnatomy = mouth;
    for (const tooth of teeth) {
      if (tooth.jaw !== "lower" || !tooth.name.endsWith(".centralIncisor")) continue;
      const margin: number = tooth.neck[1] - HUMAN_MOUTH_PRIOR_GINGIVA;
      const turn: number = vestibule.y - vestibule.down;
      assert.ok(turn <= margin && turn >= margin - HUMAN_MOUTH_PRIOR_MUCOSA / 2 - 1e-9,
        `${tooth.name} turn ${margin - turn} mm below attached gingiva`);
    }
  });

  test("grows the arch's plan by the clearance and closes it in front", (): void => {
    const envelope: (x: number) => number = humanMouthArchEnvelope(mouth.teeth, 2);
    let front: number = -Infinity;
    for (const tooth of mouth.teeth) {
      const crown = humanToothCrownSections(tooth);
      for (const [above, half, labial] of crown.held) {
        for (const [a, b] of [[half, 0], [-half, 0], [0, labial]] as const) {
          const p: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.add(
            AutoMovieEngineSolidVector.add(tooth.neck, AutoMovieEngineSolidVector.scale(crown.axis, above)),
            AutoMovieEngineSolidVector.add(
              AutoMovieEngineSolidVector.scale(crown.u, a),
              AutoMovieEngineSolidVector.scale(crown.v, b),
            ),
          );
          front = Math.max(front, p[0]);
          assert.ok(envelope(p[0]) >= Math.abs(p[2]) + 2 - 1e-9, `${tooth.name} stands inside the grown arch`);
        }
      }
    }
    assert.equal(envelope(front + 2.5), 0);
  });

  // The lining's realized mesh, millimetres, and the distances along a ray from a point at which it crosses the lining.
  const sac = humanOralSac(mouth, PARAMS);
  const real = AutoMovieEngineConstruction.realize(
    { name: sac.part.name, root: { type: "source", name: sac.part.name, source: sac.part.name } },
    { chord: 0.0002, sources: new Map([[sac.part.name, sac.part]]) },
  );
  const crossings = (p: AutoMovieVector3Tuple, dir: AutoMovieVector3Tuple): number[] => {
    const positions: ArrayLike<number> = real.mesh.positions;
    const indices: ArrayLike<number> = real.mesh.indices;
    const found: number[] = [];
    for (let t: number = 0; t < indices.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map(
        (k: number): AutoMovieVector3Tuple => [0, 1, 2].map(
          (d: number): number => positions[3 * indices[t + k]! + d]! * 1000,
        ) as AutoMovieVector3Tuple,
      ) as [AutoMovieVector3Tuple, AutoMovieVector3Tuple, AutoMovieVector3Tuple];
      const e1 = AutoMovieEngineSolidVector.sub(b, a);
      const e2 = AutoMovieEngineSolidVector.sub(c, a);
      const h = AutoMovieEngineSolidVector.cross(dir, e2);
      const det: number = AutoMovieEngineSolidVector.dot(e1, h);
      if (Math.abs(det) < 1e-12) continue;
      const o = AutoMovieEngineSolidVector.sub(p, a);
      const u: number = AutoMovieEngineSolidVector.dot(o, h) / det;
      if (u < 0 || u > 1) continue;
      const q = AutoMovieEngineSolidVector.cross(o, e1);
      const v: number = AutoMovieEngineSolidVector.dot(dir, q) / det;
      if (v < 0 || u + v > 1) continue;
      const along: number = AutoMovieEngineSolidVector.dot(e2, q) / det;
      if (along > 0) found.push(along);
    }
    return found;
  };

  test("realizes one closed lining that holds every crown", (): void => {
    assert.ok(sac.back < sac.front);
    assert.deepEqual(real.diagnostics, []);
    // A point is inside a closed surface when a ray from it crosses the surface an odd number of times.
    const inside = (p: AutoMovieVector3Tuple): boolean => crossings(p, [0.31, 0.83, 0.47]).length % 2 === 1;
    for (const tooth of mouth.teeth) {
      const crown = humanToothCrownSections(tooth);
      const r: number = (1 + crown.shoulder) / 2;
      for (const [above, half, labial, lingual] of crown.held)
        for (const [a, b] of [[half, 0], [-half, 0], [0, labial], [0, -lingual], [r * half, r * labial], [-r * half, r * labial]] as const) {
          const p: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.add(
            AutoMovieEngineSolidVector.add(tooth.neck, AutoMovieEngineSolidVector.scale(crown.axis, above)),
            AutoMovieEngineSolidVector.add(
              AutoMovieEngineSolidVector.scale(crown.u, a),
              AutoMovieEngineSolidVector.scale(crown.v, b),
            ),
          );
          assert.ok(inside(p), `${tooth.name} lies within the lining at ${p.map((x: number): string => x.toFixed(1)).join(",")}`);
        }
    }
  });

  test("rests the roof on the upper gum", (): void => {
    // The palate and the cheek meet the alveolar process at its gum, so above each upper molar's and premolar's neck the
    // lining stands within the gum's height and a mucosa, on the buccal side and the palatal; the palate falls on to the
    // central incisors' palatal gum too.
    for (const tooth of mouth.teeth.filter((t) => t.jaw === "upper"
      && (t.crown.kind === "molar" || t.crown.kind === "premolar" || t.name.endsWith(".centralIncisor")))) {
      const plan: number = Math.hypot(tooth.out[0], tooth.out[2]);
      for (const sign of tooth.crown.kind === "incisor" ? [-1] : [1, -1]) {
        const reach: number = (sign * tooth.crown.depth) / 2;
        const p: AutoMovieVector3Tuple = [
          tooth.neck[0] + (tooth.out[0] / plan) * reach,
          tooth.neck[1],
          tooth.neck[2] + (tooth.out[2] / plan) * reach,
        ];
        const above: number = Math.min(...crossings(p, [0, 1, 0]));
        assert.ok(
          above <= HUMAN_MOUTH_PRIOR_GINGIVA + HUMAN_MOUTH_PRIOR_MUCOSA,
          `${tooth.name}'s ${sign > 0 ? "buccal" : "palatal"} neck lies ${above.toFixed(2)} mm under the lining`,
        );
      }
    }
  });
});

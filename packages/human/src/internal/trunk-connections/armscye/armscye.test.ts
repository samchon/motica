import { nclose, throwsError } from "@automovie/config";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanSegmentFrame,
  IAutoMovieViewPart,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { makeCylinderPart } from "../../test/geometry/makeCylinderPart";
import type { IHumanArmscyeContact } from "./IHumanArmscyeContact";
import type { IHumanArmscyeParams } from "./IHumanArmscyeParams";
import { createHumanArmscyeContact } from "./createHumanArmscyeContact";
import { createHumanArmscyeSurface } from "./createHumanArmscyeSurface";
import { fairHumanPeriodicStations } from "./fairHumanPeriodicStations";

const SYNTHETIC_PARAMS: IHumanArmscyeParams = {
  ringMm: 100,
  nearMm: 40,
  carriedMm: 20,
  phases: 120,
  fairingSigmaRad: 0.15,
  bracketStepMm: 1,
  outermostStepMm: 1,
  bisectionIterations: 40,
  contactPortMarginMm: 4,
  landmarksThoraxMm: [
    [0, 40, 100],
    [40, 0, 100],
    [-40, 0, 100],
    [0, -40, 100],
  ],
};

describe("fairHumanPeriodicStations", () => {
  test("preserves constants and sample mean, is circularly shift-invariant, and reduces L2 roughness", () => {
    const constant: number[] = Array.from({ length: 72 }, (): number => 42.5);
    for (const v of fairHumanPeriodicStations(constant, 0.25))
      assert.ok(nclose(v, 42.5, 1e-12));

    const wave: number[] = Array.from(
      { length: 72 },
      (_: unknown, k: number): number =>
        30 + 4 * Math.cos((2 * Math.PI * k) / 72) + 2 * Math.sin((12 * Math.PI * k) / 72),
    );
    const faired: number[] = fairHumanPeriodicStations(wave, 0.3);
    const meanRaw: number =
      wave.reduce((a: number, b: number): number => a + b, 0) / wave.length;
    const meanFaired: number =
      faired.reduce((a: number, b: number): number => a + b, 0) / faired.length;
    assert.ok(nclose(meanFaired, meanRaw, 1e-10));

    function roughness(xs: readonly number[]): number {
      return xs.reduce(
        (sum: number, x: number, k: number): number =>
          sum + (x - xs[(k + 1) % xs.length]!) ** 2,
        0,
      );
    }
    assert.ok(roughness(faired) < roughness(wave));

    // Circular shift invariance.
    const shift: number = 17;
    const shifted: number[] = wave.map(
      (_: number, k: number): number => wave[(k + shift) % wave.length]!,
    );
    const fairedShifted: number[] = fairHumanPeriodicStations(shifted, 0.3);
    faired.forEach((v: number, k: number): void => {
      assert.ok(nclose(fairedShifted[(k - shift + wave.length) % wave.length]!, v, 1e-12));
    });
  });

  test("returns exact copy when sigmaRad is 0 and refuses empty or negative sigma", () => {
    assert.deepStrictEqual(fairHumanPeriodicStations([1, 2, 3], 0), [1, 2, 3]);
    assert.ok(throwsError(() => fairHumanPeriodicStations([], 0.1), "at least one"));
    assert.ok(throwsError(() => fairHumanPeriodicStations([1], -0.1), "non-negative"));
  });
});

describe("createHumanArmscyeSurface & createHumanArmscyeContact", () => {
  test("dividing landmark surface separates elbow (+side) from medial trunk (-side) under rigid frame transport", () => {
    const thorax: IAutoMovieHumanSegmentFrame = {
      origin: [10, 500, 0],
      axes: [
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
      ],
    };
    const shoulder: AutoMovieVector3Tuple = [10, 500, 100];
    const elbow: AutoMovieVector3Tuple = [10, 500, 350];
    const surface = createHumanArmscyeSurface(
      thorax,
      shoulder,
      elbow,
      SYNTHETIC_PARAMS.landmarksThoraxMm,
    );
    assert.ok(surface.side([10, 500, 220]) > 0);
    assert.ok(surface.side([10, 500, 20]) < 0);
  });

  test("finds exact zero-gap star-shaped contact loop between orthogonal intersecting cylinders", () => {
    // Trunk cylinder along +Y (radius 100 mm), arm cylinder along +Z (radius 30 mm) centred at y = 200.
    // Exact intersection lies at z = sqrt(100^2 - x^2) in [sqrt(9100), 100] = [95.394, 100] mm.
    const trunk: IAutoMovieViewPart = makeCylinderPart(
      "synthetic.trunk",
      [0, 0, 0],
      [0, 400, 0],
      [1, 0, 0],
      100,
      [0, 100, 200, 300, 400],
    );
    const arm: IAutoMovieViewPart = makeCylinderPart(
      "synthetic.arm",
      [0, 200, 0],
      [0, 200, 250],
      [1, 0, 0],
      30,
      [50, 100, 150, 200],
    );
    const contact: IHumanArmscyeContact = createHumanArmscyeContact(
      trunk,
      arm,
      64,
      { ...SYNTHETIC_PARAMS, fairingSigmaRad: 0 },
      { type: "ring", ring: 98, near: 15 },
    );
    assert.strictEqual(contact.loop.shape?.length, 64);
    assert.ok(contact.gap < 1e-4);
    assert.ok(nclose(contact.loop.centre.station * 1000, 200, 1e-3));
    assert.ok(nclose(contact.loop.centre.phase, Math.PI / 2, 1e-3));
  });

  test("refuses invalid column count or arm starting past search window", () => {
    const trunk: IAutoMovieViewPart = makeCylinderPart(
      "synthetic.trunk",
      [0, 0, 0],
      [0, 400, 0],
      [1, 0, 0],
      100,
      [0, 200, 400],
    );
    const arm: IAutoMovieViewPart = makeCylinderPart(
      "synthetic.arm",
      [0, 200, 0],
      [0, 200, 250],
      [1, 0, 0],
      30,
      [95, 150, 200],
    );
    assert.ok(
      throwsError(
        () => createHumanArmscyeContact(trunk, arm, 2, SYNTHETIC_PARAMS),
        "integer >= 3",
      ),
    );
    assert.ok(
      throwsError(
        () =>
          createHumanArmscyeContact(trunk, arm, 32, SYNTHETIC_PARAMS, {
            type: "ring",
            ring: 98,
            near: 10,
          }),
        "past the contact's reach",
      ),
    );
  });
});

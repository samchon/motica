import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieVector3,
  IAutoMovieWaterSurfaceGerstner,
  IAutoMovieWaterSurfaceSea,
} from "@automovie/interface";

import { AutoMovieEngineWaterSurface } from "../index";

// One deep-water wave with a known 30° phase: horizontal bearing (0.6, 0.8),
// reach steepness / k = 0.5 and angular frequency sqrt(g k) with k = 1.
const WAVE: IAutoMovieWaterSurfaceGerstner.IWave = {
  direction: { x: 3, y: 20, z: 4 },
  amplitude: 0.75,
  length: 2 * Math.PI,
  steepness: 0.5,
  phase: 30,
};
const SEA: IAutoMovieWaterSurfaceGerstner = {
  type: "gerstner",
  level: 2,
  waves: [WAVE],
};
const OMEGA: number = Math.sqrt(9.80665);
const COSINE: number = Math.sqrt(3) / 2;
const HEIGHT: number = 2 + 0.75 * COSINE;
const SPECTRUM: IAutoMovieWaterSurfaceSea = {
  type: "sea",
  seed: "wind",
  shortest: 2,
  level: 0,
  wind: { x: 4, y: 0, z: 0 },
};

/** Prepare a sea that the test expects to admit. */
function prepared(
  sea: IAutoMovieWaterSurfaceGerstner | IAutoMovieWaterSurfaceSea,
): AutoMovieEngineWaterSurface.IPrepared {
  const result = AutoMovieEngineWaterSurface.prepare(sea);
  if (!result.success) throw new Error(result.errors[0]!.fix);
  return result.value;
}

describe("AutoMovieEngineWaterSurface.prepare", (): void => {
  test("displaces the material point at its phase and reads the Eulerian surface there", (): void => {
    const surface = prepared(SEA);
    // The trochoid's tangent at the known label gives the slope.
    const slope: number = 0.375 / (1 - 0.5 * COSINE);
    const norm: number = Math.hypot(1, slope);
    assert.ok(
      vclose(surface.particle(0, 0, 0), { x: -0.15, y: HEIGHT, z: -0.2 }, 1e-12),
    );
    const sample = surface.at(-0.15, -0.2, 0);
    assert.ok(nclose(sample.height, HEIGHT, 0.001));
    assert.ok(
      vclose(
        sample.normal,
        { x: (0.6 * slope) / norm, y: 1 / norm, z: (0.8 * slope) / norm },
        0.001,
      ),
    );
    assert.ok(
      vclose(
        sample.velocity,
        { x: 0.3 * OMEGA * COSINE, y: 0.375 * OMEGA, z: 0.4 * OMEGA * COSINE },
        0.001,
      ),
    );
    const replay = surface.at(-0.15, -0.2, 0);
    assert.equal(replay.height, sample.height);
    assert.deepEqual(replay.normal, sample.normal);
    assert.deepEqual(replay.velocity, sample.velocity);
  });

  test("binds a later crest's ground at full height with an upward normal", (): void => {
    const surface = prepared(SEA);
    const ground = surface.ground(Math.PI / (6 * OMEGA));
    const support = ground.sample!(0, 0);
    assert.ok(nclose(surface.crest, 0.75, 1e-12));
    assert.ok(nclose(ground.height(0, 0), 2.75, 0.001));
    assert.ok(nclose(support.height, 2.75, 0.001));
    assert.ok(support.normal !== null);
    assert.ok(vclose(support.normal, { x: 0, y: 1, z: 0 }, 0.001));
  });

  test("resolves a short wave's normal below film position resolution", (): void => {
    const wavelength: number = 0.012;
    const steepness: number = 0.35;
    const amplitude: number = steepness / ((2 * Math.PI) / wavelength);
    // A half-degree phase error moves height by less than amplitude * π/360.
    const heightTolerance: number = 6e-6;
    const surface = prepared({
      type: "gerstner",
      level: 2,
      waves: [
        {
          amplitude,
          length: wavelength,
          direction: { x: 1, y: 0, z: 0 },
          phase: 90,
          steepness,
        },
      ],
    });
    const norm: number = Math.hypot(steepness, 1);
    const expected: IAutoMovieVector3 = { x: steepness / norm, y: 1 / norm, z: 0 };
    const world = surface.at(-amplitude, 0, 0);
    assert.ok(nclose(world.height, 2, heightTolerance));
    assert.ok(vclose(world.normal, expected, 0.001));
    const ground = surface.ground(0);
    const paired = ground.sample!(-amplitude, 0);
    const normal = ground.normal!(-amplitude, 0);
    assert.ok(nclose(ground.height(-amplitude, 0), 2, heightTolerance));
    assert.ok(nclose(paired.height, 2, heightTolerance));
    assert.ok(paired.normal !== null && vclose(paired.normal, expected, 0.001));
    assert.ok(normal !== null && vclose(normal, expected, 0.001));
  });

  test("cancels opposing held crests and adds quadrature vertical rates", (): void => {
    const surface = prepared({
      ...SEA,
      waves: [
        { ...WAVE, direction: { x: 1, y: 0, z: 0 }, steepness: 0, phase: 0 },
        { ...WAVE, direction: { x: 0, y: 0, z: 1 }, steepness: 0, phase: 0 },
      ],
    });
    const heldTime: number = Math.PI / (2 * OMEGA);
    const held = surface.ground(heldTime);
    const cancelled = held.sample!(Math.PI / 2, (3 * Math.PI) / 2);
    assert.ok(nclose(cancelled.height, SEA.level, 1e-12));
    assert.ok(
      cancelled.normal !== null &&
        vclose(cancelled.normal, { x: 0, y: 1, z: 0 }, 1e-12),
    );
    assert.ok(nclose(held.height(Math.PI, Math.PI), SEA.level, 1e-12));
    assert.ok(
      vclose(
        surface.at(Math.PI, Math.PI, heldTime).velocity,
        { x: 0, y: 1.5 * OMEGA, z: 0 },
        1e-12,
      ),
    );
  });

  test("keeps a steep representable normal upward and a subnormal direction's bearing", (): void => {
    const steep = prepared({
      ...SEA,
      waves: [
        {
          ...WAVE,
          direction: { x: 1, y: 0, z: 0 },
          length: Math.PI / 16,
          amplitude: 5e306,
          steepness: 0.75,
          phase: 120,
        },
      ],
    });
    const normal = steep.at((-0.75 * COSINE) / 32, 0, 0).normal;
    assert.ok(nclose(normal.x, 1, 1e-12));
    assert.ok(normal.y > 0);
    assert.ok(nclose(normal.z, 0, 1e-12));
    const diagonal = prepared({
      ...SEA,
      waves: [
        { ...WAVE, direction: { x: Number.MIN_VALUE, y: 0, z: Number.MIN_VALUE } },
      ],
    });
    const shift: number = -0.25 / Math.SQRT2;
    assert.ok(
      vclose(diagonal.particle(0, 0, 0), { x: shift, y: HEIGHT, z: shift }, 1e-12),
    );
  });

  test("throws for an overflowing live phase and an inverse stalled above film resolution", (): void => {
    assert.throws(() => prepared(SEA).at(0, 0, Number.MAX_VALUE), RangeError);
    const long = prepared({
      ...SEA,
      waves: [
        { ...WAVE, length: 1e20, phase: 18, direction: { x: 1, y: 0, z: 0 } },
      ],
    });
    assert.throws(() => long.ground(0).height(0, 0), RangeError);
  });

  test("refuses coincident waves whose combined bound overflows", (): void => {
    for (const extreme of [
      { ...WAVE, length: Math.PI / 2, amplitude: 2e307, steepness: 0, phase: 90 },
      { ...WAVE, length: Math.PI / 50, amplitude: 1e306, steepness: 0, phase: 90 },
    ]) {
      assert.equal(
        AutoMovieEngineWaterSurface.prepare({ ...SEA, waves: [extreme] }).success,
        true,
      );
      const doubled = AutoMovieEngineWaterSurface.prepare({
        ...SEA,
        waves: [extreme, extreme],
      });
      assert.ok(!doubled.success);
      assert.equal(doubled.errors[0]!.cause, "waves");
      assert.equal(doubled.errors[0]!.axis, "waves[1]");
    }
  });

  test("refuses authored waves outside their domain at the offending axis", (): void => {
    const cases: [IAutoMovieWaterSurfaceGerstner.IWave[], string][] = [
      [[], "waves"],
      [[{ ...WAVE, amplitude: 0 }], "waves[0].amplitude"],
      [[{ ...WAVE, length: 0 }], "waves[0].length"],
      [[{ ...WAVE, direction: { x: 0, y: 1, z: 0 } }], "waves[0].direction"],
      // The horizontal displacement underflows to zero for a nonzero steepness.
      [[{ ...WAVE, length: Math.PI / 2, steepness: Number.MIN_VALUE }], "waves[0]"],
      [[WAVE, WAVE], "waves[1].steepness"],
    ];
    for (const [waves, axis] of cases) {
      const rejected = AutoMovieEngineWaterSurface.prepare({ ...SEA, waves });
      assert.ok(!rejected.success, axis);
      assert.equal(rejected.errors[0]!.axis, axis);
      assert.equal(
        rejected.errors[0]!.cause,
        axis.endsWith(".steepness") ? "steepness" : "waves",
      );
    }
  });

  test("replays a seeded wind sea and varies with seed and time", (): void => {
    const windSea = prepared(SPECTRUM);
    const windy = windSea.at(2, -1, 3);
    assert.ok(windy.normal.y > 0);
    assert.ok(Math.abs(windy.height) <= windSea.crest);
    assert.equal(windy.height, prepared({ ...SPECTRUM }).at(2, -1, 3).height);
    assert.notEqual(windy.height, prepared({ ...SPECTRUM, seed: "gust" }).at(2, -1, 3).height);
    assert.notEqual(windy.height, windSea.at(2, -1, 0).height);
  });

  test("refuses spectrum inputs outside their domain before synthesis", (): void => {
    const cases: [Partial<IAutoMovieWaterSurfaceSea>, string][] = [
      [{ wind: { x: 0, y: 4, z: 0 } }, "wind"],
      [{ shortest: 0 }, "shortest"],
      [{ count: 1.5 }, "count"],
      [{ choppiness: 2 }, "choppiness"],
    ];
    for (const [params, axis] of cases) {
      const rejected = AutoMovieEngineWaterSurface.prepare({
        ...SPECTRUM,
        ...params,
      });
      assert.ok(!rejected.success, axis);
      assert.equal(rejected.errors[0]!.axis, axis);
      assert.equal(
        rejected.errors[0]!.cause,
        axis === "choppiness" ? "steepness" : "spectrum",
      );
    }
  });
});

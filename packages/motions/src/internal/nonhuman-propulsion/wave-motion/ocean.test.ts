import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionGround, IAutoMovieVector3, IAutoMovieWaterSurfaceGerstner, IAutoMovieWaterSurfaceSea } from "@automovie/interface";
import { vehicleEntities } from "../../test/motions/vehicleEntities";
import { ocean as waveOcean } from "./ocean";
import { drive as vehicleDrive } from "../../nonhuman-transport/vehicle-motion/drive";

/** Assert a condition, naming the check. */
function predicate(title: string, condition: boolean | (() => boolean)): void {
  assert.ok(typeof condition === "function" ? condition() : condition, title);
}

/** Assert deep equality, naming the check. */
function equals<T>(title: string, actual: T, expected: T): void {
  assert.deepEqual(actual, expected, title);
}

/**
 * Float the four hull supports on a travelling beam sea.
 *
 * Scenarios:
 * 1. Both rails at x = ±0.6 sample half amplitude on a 3.6 m wave.
 * 2. Half a period later they drop equally, and a replay recovers the crest.
 * 3. Preparation copies the hull points once. Each fit reads one height per point.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the crest, trough, replay and fixed contact reads.
 * @evidence contracts/development/testing.md#behavioral-verification Uses the public drive with an authored water surface and observable fixed contacts.
 * @evidence contracts/development/testing.md#independent-expectations The wave equation gives the contrasting heights. Four supports give four coordinate reads during preparation and four height reads per placement.
 */
describe("entity vehicle hull wave", () => {
  test("float the four hull supports on a travelling beam sea", () => {
    const water = waveOcean({
      type: "gerstner",
      level: 2,
      waves: [
        {
          amplitude: 0.4,
          length: 3.6,
          steepness: 0,
          direction: { x: 1, y: 0, z: 0 },
        },
      ],
    });
    if (!water.success) throw new Error(water.errors.map(({ reason }) => reason).join("\n"));
    const { entity, vehicle } = vehicleEntities.boat();
    let contactReads: number = 0;
    let heightReads: number = 0;
    const samples: IAutoMovieVector3[] = vehicle.samples.map(
      (point: IAutoMovieVector3): IAutoMovieVector3 => ({
        get x(): number {
          ++contactReads;
          return point.x;
        },
        y: point.y,
        z: point.z,
      }),
    );
    const ride = vehicleDrive({
      entity,
      vehicle: { ...vehicle, samples },
      trajectory: vehicleEntities.plan({
        start: { x: 0, z: 0, heading: 0 },
        legs: [{ kind: "straight", length: 31 }],
        cruise: 2,
        acceleration: 1,
        deceleration: 1,
      }),
      surface: (time: number): IAutoMovieMotionGround => {
        const ground: IAutoMovieMotionGround = water.value.ground(time);
        return {
          height: (x: number, z: number): number => {
            ++heightReads;
            return ground.height(x, z);
          },
        };
      },
    });
    if (!ride.success) throw new Error(ride.errors[0]!.reason);
    equals(
      "one height read per hull support at admission",
      heightReads,
      4,
    );
    const halfPeriod: number = Math.PI / Math.sqrt((9.80665 * 2 * Math.PI) / 3.6);
    for (const [second, height] of [
      [0, 2.2],
      [halfPeriod, 1.8],
      [0, 2.2],
    ] as const) {
      const before: number = heightReads;
      predicate(
        "hull follows both rails",
        nclose(ride.value.pose(second).root.position.y, height, 1e-9),
      );
      equals(
        "one height read per hull support at a pose",
        heightReads - before,
        4,
      );
    }
    equals("each hull point is prepared once", contactReads, 4);
  });
});

/** Verifies wave geometry, seed replay and admission through the public surface. */
describe("entity wave", () => {
  test("float the four hull supports on a travelling beam sea", () => {
    gerstner();
    seeded();
    refusals();
  });


  /**
   * Publish the authored ocean as a world surface, a particle path and a support.
   *
   * Scenarios:
   * 1. A 90-degree phase puts the crest at z = -1 m at second zero.
   * 2. Half a wavelength farther along +Z, the trough is below still water.
   * 3. A mesh point at the crest and the bound support share its world height.
   */
  function gerstner(): void {
    const ocean = waveOcean({
      type: "gerstner",
      level: 2,
      waves: [
        {
          amplitude: 0.4,
          direction: { x: 0, y: 0, z: 1 },
          length: 4,
          steepness: 0.25,
          phase: 90,
        },
      ],
    });
    if (!ocean.success) throw new Error(ocean.errors.map(({ reason }) => reason).join("\n"));
    const ground: IAutoMovieMotionGround = ocean.value.ground(0);

    predicate(
      "authored crest at the phase-selected world point",
      nclose(ocean.value.at(3, -1, 0).height, 2.4, 1e-9),
    );
    predicate(
      "authored trough half a wavelength downwave",
      nclose(ocean.value.at(3, 1, 0).height, 1.6, 1e-9),
    );
    predicate(
      "mesh crest remains at the authored rest point in XZ",
      vclose(ocean.value.particle(3, -1, 0), { x: 3, y: 2.4, z: -1 }, 1e-9),
    );
    predicate(
      "support at second zero carries the same crest and trough",
      nclose(ground.height(3, -1), 2.4, 1e-9) &&
        nclose(ground.height(3, 1), 1.6, 1e-9),
    );
  }

  /**
   * Replay a seeded sea without depending on the order of film reads.
   *
   * Scenarios:
   * 1. Sample three distinct film seconds at one world point.
   * 2. Bind support at seconds zero and three, then revisit both out of order.
   * 3. Revisit all surface reads in reverse and repeat with a fresh equal seed.
   * 4. A different seed changes the water at the same point and second.
   */
  function seeded(): void {
    const sea: IAutoMovieWaterSurfaceSea = {
      type: "sea",
      seed: "wind",
      shortest: 2,
      level: 3,
      wind: { x: 4, y: 0, z: 0 },
    };
    const ocean = waveOcean(sea);
    const repeat = waveOcean({ ...sea });
    const alternate = waveOcean({ ...sea, seed: "gust" });
    if (!ocean.success || !repeat.success || !alternate.success)
      throw new Error("All three seas should prepare.");

    const seconds: readonly number[] = [0, 1.5, 3];
    const forward = seconds.map((t) => ocean.value.at(2, -1, t));
    predicate(
      "the film clock moves the sea at a fixed world point",
      !nclose(forward[0]!.height, forward[2]!.height, 1e-9),
    );
    const firstGround: IAutoMovieMotionGround = ocean.value.ground(0);
    const lastGround: IAutoMovieMotionGround = ocean.value.ground(3);
    predicate(
      "each support keeps its own bound film second",
      nclose(lastGround.height(2, -1), forward[2]!.height, 1e-9) &&
        nclose(firstGround.height(2, -1), forward[0]!.height, 1e-9),
    );
    for (let i: number = seconds.length - 1; i >= 0; --i) {
      const second: number = seconds[i]!;
      const expected = forward[i]!;
      const reverse = ocean.value.at(2, -1, second);
      const reseeded = repeat.value.at(2, -1, second);
      predicate(
        `water fields replay at film second ${second}`,
        nclose(reverse.height, expected.height, 1e-9) &&
          vclose(reverse.normal, expected.normal, 1e-9) &&
          vclose(reverse.velocity, expected.velocity, 1e-9) &&
          nclose(reseeded.height, expected.height, 1e-9) &&
          vclose(reseeded.normal, expected.normal, 1e-9) &&
          vclose(reseeded.velocity, expected.velocity, 1e-9),
      );
    }
    predicate(
      "changing the seed changes the wave at a fixed second",
      !nclose(alternate.value.at(2, -1, 3).height, forward[2]!.height, 1e-9),
    );
  }

  /**
   * Preserve the wave engine's preparation refusals at the template entry.
   *
   * Scenarios:
   * 1. An empty authored sea is refused, and one wave is admitted.
   * 2. A total steepness of one is refused, and a sum just below one is admitted.
   * 3. A zero mode count reports a minimum of one, which is admitted.
   */
  function refusals(): void {
    const wave: IAutoMovieWaterSurfaceGerstner.IWave = {
      amplitude: 0.2,
      direction: { x: 1, y: 0, z: 0 },
      length: 4,
      steepness: 0.5,
    };
    const authored: IAutoMovieWaterSurfaceGerstner = {
      type: "gerstner",
      level: 0,
      waves: [wave],
    };
    const seeded: IAutoMovieWaterSurfaceSea = {
      type: "sea",
      level: 0,
      wind: { x: 4, y: 0, z: 0 },
      shortest: 2,
      seed: "wind",
      count: 1,
    };

    for (const [admit, reject, type, axis] of [
      [authored, { ...authored, waves: [] }, "waves", "waves"],
      [
        { ...authored, waves: [wave, { ...wave, steepness: 0.499 }] },
        { ...authored, waves: [wave, wave] },
        "steepness",
        "waves[1].steepness",
      ],
      [seeded, { ...seeded, count: 0 }, "spectrum", "count"],
    ] as const) {
      predicate(`${axis} admits the valid input`, () =>
        waveOcean(admit).success,
      );
      const refusal = waveOcean(reject);
      predicate(
        `${axis} reports the invalid input`,
        !refusal.success &&
          refusal.errors.some((error) =>
            error.cause === type &&
            error.axis === axis &&
            error.fix.length > 0 &&
            (type !== "spectrum" ||
              (error.feasible?.kind === "range" && error.feasible.minimum === 1)),
          ),
      );
    }
  }
});

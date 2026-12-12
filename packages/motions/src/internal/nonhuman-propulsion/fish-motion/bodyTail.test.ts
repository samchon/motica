import { nclose, qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRigidTransform } from "@automovie/interface";
import type { AutoMovieMotionFish } from "../../../entity/AutoMovieMotionFish";
import { bodyTail as fishBodyTail } from "./bodyTail";

/** Assert a condition, naming the check. */
function predicate(title: string, condition: boolean): void {
  assert.ok(condition, title);
}

/** Assert deep equality, naming the check. */
function equals<T>(title: string, actual: T, expected: T): void {
  assert.deepEqual(actual, expected, title);
}

/**
 * Stage fish and eel strokes with the authored envelope and a fixed head.
 *
 * Scenarios:
 * 1. Five envelopes progressively confine the stroke to the tail. The
 *    leading points move in XZ and the final link still turns in a tail stroke.
 * 2. The envelope is read at preparation, and shuffled reads replay the pose
 *    to within 1e-6 metres and quaternion dot-product error.
 * 3. A nonzero head amplitude is refused on the amplitude axis.
 */
describe("entity fish body tail", () => {
  test("stage fish and eel strokes with the authored envelope and a fixed head", () => {
    const props: Omit<AutoMovieMotionFish.IBodyTail, "amplitude"> = {
      links: [0.125, 0.125, 0.25, 0.25, 0.25],
      wavelength: 1,
      frequency: 2,
      phase: 0.5625,
    };
    const rows: readonly (readonly [string, number])[] = [
      ["anguilliform", 0.125],
      ["subcarangiform", 0.25],
      ["carangiform", 0.5],
      ["thunniform", 0.75],
      ["ostraciiform", 1],
    ];
    const expectedStations: readonly number[] = [0, 0.125, 0.25, 0.5, 0.75, 1];
    for (const [mode, firstMovingStation] of rows) {
      const stations: number[] = [];
      const result: ReturnType<typeof fishBodyTail> =
        fishBodyTail({
          ...props,
          amplitude: (distance: number): number => {
            stations.push(distance);
            return distance >= firstMovingStation ? 0.06 : 0;
          },
        });
      if (!result.success) assert.fail(result.errors.map(({ path, reason }) => `${path}: ${reason}`).join("\n"));

      const plan: typeof result.value = result.value;
      const entry: IAutoMovieRigidTransform[] = plan.at(0);
      const opposite: IAutoMovieRigidTransform[] = plan.at(0.25);
      equals(`${mode} frame count`, entry.length, 5);
      predicate(
        `${mode} head stays at the origin`,
        vclose(entry[0]!.position, { x: 0, y: 0, z: 0 }) &&
          vclose(opposite[0]!.position, { x: 0, y: 0, z: 0 }),
      );
      for (const [index, frame] of entry.entries()) {
        const distance: number = expectedStations[index]!;
        const other: IAutoMovieRigidTransform = opposite[index]!;
        predicate(
          `${mode} station ${index} uses the lateral envelope`,
          nclose(frame.position.y, 0) &&
            nclose(frame.position.z, -distance) &&
            (distance < firstMovingStation
              ? nclose(frame.position.x, 0) && nclose(other.position.x, 0)
              : frame.position.x * other.position.x < 0),
        );
      }
      predicate(
        `${mode} the last link swings`,
        !qclose(entry[4]!.rotation, opposite[4]!.rotation),
      );
      plan.at(0.125);
      const replay: IAutoMovieRigidTransform[] = plan.at(0);
      predicate(
        `${mode} entry replays with no more envelope reads`,
        stations.length === expectedStations.length &&
          stations.every((s, i): boolean => nclose(s, expectedStations[i]!)) &&
          replay.every(
            (frame, i): boolean =>
              vclose(frame.position, entry[i]!.position) &&
              qclose(frame.rotation, entry[i]!.rotation),
          ),
      );
    }

    const refused: ReturnType<typeof fishBodyTail> =
      fishBodyTail({ ...props, amplitude: (): number => 0.001 });
    predicate(
      "the authored envelope must start with a stationary head",
      !refused.success && refused.errors.some(({ cause, axis }) =>
        cause === "amplitude" && axis === "amplitude",
      ),
    );
  });
});

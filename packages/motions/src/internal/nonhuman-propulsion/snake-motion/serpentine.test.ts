import { nclose, qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRigidTransform } from "@automovie/interface";
import type { AutoMovieMotionSnake } from "../../../entity/AutoMovieMotionSnake";
import { serpentine as snakeSerpentine } from "./serpentine";

/** Assert a condition, naming the check. */
function predicate(title: string, condition: boolean): void {
  assert.ok(condition, title);
}

/** Assert deep equality, naming the check. */
function equals<T>(title: string, actual: T, expected: T): void {
  assert.deepEqual(actual, expected, title);
}

/**
 * Stage a planar serpentine action with a fixed head.
 *
 * Scenarios:
 * 1. Three links undulate to opposite sides of the heading within the XZ plane.
 * 2. Out-of-order reads replay the entry shape with no further phase reads.
 * 3. The winding boundary admits a straight snake and refuses a negative angle.
 */
describe("entity snake serpentine", () => {
  test("stage a planar serpentine action with a fixed head", () => {
    let phaseReads: number = 0;
    const props: AutoMovieMotionSnake.ISerpentine = {
      links: [0.15, 0.15, 0.15],
      wavelength: 0.9,
      frequency: 2,
      winding: 32,
      get phase(): number {
        ++phaseReads;
        return 0.625;
      },
    };
    const result: ReturnType<typeof snakeSerpentine> =
      snakeSerpentine(props);
    if (!result.success) assert.fail(result.errors.map(({ path, reason }) => `${path}: ${reason}`).join("\n"));

    const preparedReads: number = phaseReads;
    const entry: IAutoMovieRigidTransform[] = result.value.at(0);
    const opposite: IAutoMovieRigidTransform[] = result.value.at(0.25);
    for (const frames of [entry, opposite, result.value.at(0.125)]) {
      equals("one frame per link", frames.length, 3);
      predicate(
        "head at the origin and all links in the ground plane",
        vclose(frames[0]!.position, { x: 0, y: 0, z: 0 }) &&
          frames.every(({ position }): boolean => nclose(position.y, 0)),
      );
    }
    predicate(
      "the second link changes sides after half a cycle",
      entry[1]!.position.x > 0 && opposite[1]!.position.x < 0,
    );
    const replay: IAutoMovieRigidTransform[] = result.value.at(0);
    predicate(
      "the entry shape replays after shuffled samples",
      replay.every(
        (frame: IAutoMovieRigidTransform, i: number): boolean =>
          vclose(frame.position, entry[i]!.position) &&
          qclose(frame.rotation, entry[i]!.rotation),
      ),
    );
    predicate(
      "only preparation reads the authored phase",
      preparedReads > 0 && phaseReads === preparedReads,
    );

    const flat: ReturnType<typeof snakeSerpentine> =
      snakeSerpentine({ ...props, winding: 0 });
    predicate(
      "zero winding places the tail straight behind the head",
      flat.success &&
        vclose(flat.value.at(0.125)[2]!.position, { x: 0, y: 0, z: -0.3 }),
    );
    const refused: ReturnType<typeof snakeSerpentine> =
      snakeSerpentine({ ...props, winding: -0.001 });
    predicate(
      "negative winding reports the feasible angle range",
      !refused.success && refused.errors.some((error) =>
        error.cause === "amplitude" &&
        error.axis === "winding" &&
        error.value === -0.001 &&
        error.feasible?.kind === "range" &&
        error.feasible.minimum === 0 &&
        error.feasible.maximum === 180,
      ),
    );
  });
});

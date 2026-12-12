import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieBeatEndActorState,
  IAutoMovieBeatEndState,
} from "@automovie/interface";

import { validateContinuity } from "./validateContinuity";

function actor(node: string, x: number): IAutoMovieBeatEndActorState {
  return {
    node,
    transform: {
      translation: { x, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    },
    facing: { x: 0, y: 0, z: 1 },
    pose: null,
    motion: null,
    time: 0,
    gaitPhase: null,
    rootVelocity: null,
    footPlants: null,
    mount: null,
  };
}

function state(actors: IAutoMovieBeatEndActorState[]): IAutoMovieBeatEndState {
  return { beat: "b", shot: "s", actors };
}

describe("validateContinuity", (): void => {
  test("an unmoved actor succeeds with no warning", (): void => {
    assert.deepEqual(
      validateContinuity({ previous: state([actor("a", 0)]), opening: state([actor("a", 0)]) }),
      { success: true, value: null },
    );
  });

  test("drift past the default 5 cm is an advisory warning, still a success", (): void => {
    const result = validateContinuity({ previous: state([actor("a", 0)]), opening: state([actor("a", 0.06)]) });
    assert.equal(result.success, true);
    assert.equal(result.success && result.warnings?.length, 1);
  });

  test("a widened tolerance admits the same drift", (): void => {
    assert.deepEqual(
      validateContinuity({
        previous: state([actor("a", 0)]),
        opening: state([actor("a", 0.06)]),
        positionTolerance: 0.1,
      }),
      { success: true, value: null },
    );
  });

  test("a bad tolerance fails before any comparison", (): void => {
    const result = validateContinuity({
      previous: state([actor("a", 0)]),
      opening: state([actor("a", 9)]),
      facingToleranceDeg: 200,
    });
    assert.equal(result.success, false);
    assert.deepEqual(
      !result.success && result.errors.map((v) => v.path),
      ["$input.facingToleranceDeg"],
    );
  });
});

import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieConstraintViolation,
  IAutoMovieValidateFilmContinuity,
} from "@automovie/interface";

import { validateFilmContinuity } from "./validateFilmContinuity";

// A beat the validator must never resolve: touching it throws.
const untouchable = new Proxy(
  {},
  {
    get: (): never => {
      throw new Error("a beat was resolved");
    },
  },
);

const run = (props: object) =>
  validateFilmContinuity(props as unknown as IAutoMovieValidateFilmContinuity.IProps);

describe("validateFilmContinuity", (): void => {
  test("fewer than two beats have no boundary, so none is resolved", (): void => {
    assert.deepEqual(run({ beats: [] }), { success: true, value: null });
    assert.deepEqual(run({ beats: [untouchable] }), { success: true, value: null });
  });

  test("an invalid tolerance refuses before any beat is resolved", (): void => {
    const result = run({
      beats: [untouchable, untouchable],
      positionTolerance: -0.1,
      facingToleranceDeg: 181,
    });
    assert.equal(result.success, false);
    assert.deepEqual(
      result.success ? [] : result.errors.map((v: IAutoMovieConstraintViolation): string => v.path),
      ["$input.positionTolerance", "$input.facingToleranceDeg"],
    );
  });
});

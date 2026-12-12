import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieHumanJawArticulation,
  IAutoMovieHumanPreparedSkinJaw,
} from "@automovie/interface";

import { AutoMovieHumanJawPose } from "../../skeleton/AutoMovieHumanJawPose";

/**
 * @evidence contracts/development/testing.md#independent-expectations The opening read back from the flexion is the chord of a circle of the jaw's reach, compared with the pose's opening; channel weights are compared with the shifts' ratios.
 */
describe("AutoMovieHumanJawPose", (): void => {
  const jaw: IAutoMovieHumanPreparedSkinJaw = {
    reach: 80,
    protrusion: 8,
    lateral: 12,
  };

  test("converts an opening to flexion and back", (): void => {
    for (const opening of [0, 5, 20, 37.5, 52.9]) {
      const flexion: number = AutoMovieHumanJawPose.read(
        { jaw },
        { opening },
      ).flexion;
      const back: number = AutoMovieHumanJawPose.opening({ jaw }, flexion);
      assert.ok(Math.abs(back - opening) < 1e-9, `${opening} -> ${back}`);
    }
    // A chord of a quarter turn spans reach times the square root of two.
    const quarter: number = AutoMovieHumanJawPose.read(
      { jaw },
      { opening: jaw.reach * Math.SQRT2 },
    ).flexion;
    assert.ok(Math.abs(quarter - 90) < 1e-9, `${quarter}`);
  });

  test("weighs the channels by the incisal shifts at weight 1", (): void => {
    const left: IAutoMovieHumanJawArticulation = AutoMovieHumanJawPose.read(
      { jaw },
      { protrusion: 4, lateralExcursion: 6 },
    );
    assert.deepEqual(
      [left.jawForward, left.jawLeft, left.jawRight],
      [0.5, 0.5, 0],
    );
    const right: IAutoMovieHumanJawArticulation = AutoMovieHumanJawPose.read(
      { jaw },
      { lateralExcursion: -24 },
    );
    assert.deepEqual(
      [right.flexion, right.jawForward, right.jawLeft, right.jawRight],
      [0, 0, 0, 1],
    );
  });
});

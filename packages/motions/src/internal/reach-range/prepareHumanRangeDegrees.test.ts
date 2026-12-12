import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineDefaultHumanoidRom } from "@automovie/engine";

import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareHumanRangeDegrees } from "./prepareHumanRangeDegrees";

test(
  "resolves named and explicit ranges in their axis and refuses invalid requests",
  () => {
    const ROUNDING: number = 1e-12;

    const neck: { min: number; max: number } =
      AutoMovieEngineDefaultHumanoidRom.neck!.flexion!;
    assert.ok(
      nclose(
        requireMotionValue(prepareHumanRangeDegrees("neck", "flexion")("light")),
        0.25 * neck.max,
        ROUNDING,
      ) &&
      nclose(
        requireMotionValue(prepareHumanRangeDegrees("neck", "extension")("half")),
        0.5 * neck.min,
        ROUNDING,
      ) &&
      requireMotionValue(prepareHumanRangeDegrees("neck", "extension")({
        degrees: 10,
        source: "a cue",
      })) === -10,
      "degrees from the joint's own range",
    );

    const outside = readMotionFinding(prepareHumanRangeDegrees("neck", "flexion")({
          degrees: 500,
          source: "a cue",
        }));
    assert.equal(outside.path, "neck flexion");
    const unsourced = readMotionFinding(prepareHumanRangeDegrees("neck", "flexion")({
            degrees: 5,
            source: " ",
          }));
    assert.match(unsourced.reason, /state their source/);
    assert.match(readMotionFinding(prepareHumanRangeDegrees("leftLowerLeg", "abduction")("light")).reason, /has no range/);

    assert.equal(requireMotionValue(prepareHumanRangeDegrees("neck", "extension")({
      type: "explicit",
      degrees: 10,
      source: "score",
    })), -10);
  },
);

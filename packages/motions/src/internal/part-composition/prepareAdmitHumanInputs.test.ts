import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import { ORIGIN } from "../reference-frames/ORIGIN";
import { prepareAdmitHumanInputs } from "./prepareAdmitHumanInputs";

/** A part with nothing of its own, every list empty. */
const EMPTY: IAutoMovieMotionHumanPreparedPart = {
  tracks: [],
  inputs: [],
  events: [],
  contacts: [],
  claims: [],
  defaults: [],
  variations: [],
  holds: [],
  wears: [],
  mounts: [],
  drives: [],
  launches: [],
  cues: [],
  weapons: [],
  limits: [],
  forces: [],
  flights: 0,
};

/** An input of a name reading the world frame at `x` metres, after `delay`. */
function input(name: string, x: number = 0, delay?: number): IAutoMovieMotionHumanPreparedInput {
  return {
    name,
    target: {
      type: "world",
      transform: { ...ORIGIN, position: { x, y: 0, z: 0 } },
    },
    ...(delay === undefined ? {} : { delay }),
  };
}

describe("prepareAdmitHumanInputs", () => {
  test("admits a repeated name that reads the same frame after the same delay", () => {
    const admit: ReturnType<typeof prepareAdmitHumanInputs> = prepareAdmitHumanInputs();
    admit("base", { ...EMPTY, inputs: [input("cup", 0, 0)] });
    // No delay is a delay of zero.
    assert.equal(admit("parts[0]", { ...EMPTY, inputs: [input("cup")] }), undefined);
  });

  test("refuses a repeated name that reads another delay or frame, at its index", () => {
    const delayed: ReturnType<typeof prepareAdmitHumanInputs> = prepareAdmitHumanInputs();
    delayed("base", { ...EMPTY, inputs: [input("cup")] });
    assert.equal(
      delayed("parts[0]", { ...EMPTY, inputs: [input("lid"), input("cup", 0, 0.1)] })?.axis,
      "parts[0].inputs[1].name",
    );
    const moved: ReturnType<typeof prepareAdmitHumanInputs> = prepareAdmitHumanInputs();
    moved("base", { ...EMPTY, inputs: [input("cup")] });
    assert.equal(
      moved("parts[0]", { ...EMPTY, inputs: [input("cup", 0.5)] })?.axis,
      "parts[0].inputs[0].name",
    );
  });

  test("compares a name with its first input, not a later admitted repeat", () => {
    const admit: ReturnType<typeof prepareAdmitHumanInputs> =
      prepareAdmitHumanInputs([{ ...EMPTY, inputs: [input("cup")] }]);
    assert.equal(
      admit("parts[1]", { ...EMPTY, inputs: [input("cup", 1)] })?.axis,
      "parts[1].inputs[0].name",
    );
  });

  test("reads each part's inputs once across a chain of parts", () => {
    // 32 parts each add one distinct input: rebuilding the earlier table per
    // part would read the earlier parts' inputs again, 528 reads in all.
    let reads: number = 0;
    const admit: ReturnType<typeof prepareAdmitHumanInputs> = prepareAdmitHumanInputs();
    for (let i: number = 0; i < 32; ++i) {
      const own: readonly IAutoMovieMotionHumanPreparedInput[] = [input(`n${i}`)];
      admit(`parts[${i}]`, {
        ...EMPTY,
        get inputs(): readonly IAutoMovieMotionHumanPreparedInput[] {
          ++reads;
          return own;
        },
      });
    }
    assert.equal(reads, 32);
  });
});

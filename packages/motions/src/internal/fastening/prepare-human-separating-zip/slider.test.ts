import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { testAffordance } from "../../test/motions/testAffordance";
import { ORIGIN } from "../../reference-frames/ORIGIN";
import { ZERO } from "../../reference-frames/ZERO";
import { slider } from "./slider";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

const HALF: number = Math.SQRT1_2;
// A pin sliding 20 mm along its +X, a quarter turn about +Z: +X along +Y.
const PIN: IAutoMovieAffordance = testAffordance(
  "pin",
  "slider",
  ZERO,
  { x: 0, y: 0, z: HALF, w: HALF },
  { travel: 0.02, parts: ["pin-body"] },
);

function reader(
  site: IAutoMovieAffordance,
  prop: Partial<IAutoMovieMotionHumanProp> = {},
): IAutoMovieMotionHumanPropReader {
  return {
    prop: {
      subject: "jacket",
      frame: ORIGIN,
      points: {},
      affordances: [site],
      articulate: (): IAutoMovieMotionHumanProp.IPosed => ({ affordances: [site] }),
      ...prop,
    },
    frame: (): IAutoMovieRigidTransform => ORIGIN,
  };
}

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) < 1e-12,
    `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`,
  );
}

function refused(run: () => Parameters<typeof readMotionFinding>[0]): void {
  const error: ReturnType<typeof readMotionFinding> = readMotionFinding(run());
  assert.equal(error.kind, "affordance");
  assert.equal(error.axis, "fastener.articulation");
  assert.equal(error.value, "pin");
}

describe("slider", () => {
  test("reads the slider, its travel and its turned +X", () => {
    const pin = requireMotionValue(slider(reader(PIN), "pin"));
    assert.equal(pin.site, PIN);
    assert.equal(pin.travel, 0.02);
    near(pin.axis, { x: 0, y: 1, z: 0 });
    // An explicit zero reverse stop still travels from zero.
    requireMotionValue(slider(reader({ ...PIN, reverse: 0 }), "pin"));
  });

  test("refuses a part without an independent positive travel from zero", () => {
    const sites: IAutoMovieAffordance[] = [
      { ...PIN, kind: "hinge" },
      { ...PIN, travel: undefined },
      { ...PIN, travel: 0 },
      { ...PIN, reverse: 0.001 },
      { ...PIN, parts: undefined },
      { ...PIN, parts: [] },
      { ...PIN, rides: "carrier" },
      { ...PIN, follows: { type: "ratio", id: "carrier", ratio: 1 } },
    ];
    for (const site of sites) refused(() => slider(reader(site), "pin"));
    refused(() => slider(reader(PIN, { articulate: undefined }), "pin"));
    // A name the prop does not declare.
    refused(() => slider(reader({ ...PIN, id: "pull" }), "pin"));
  });
});

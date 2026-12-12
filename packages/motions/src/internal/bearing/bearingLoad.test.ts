import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionHumanBody, IAutoMovieMotionHumanPosture } from "@automovie/interface";

import { bearingLoad } from "./bearingLoad";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

function tipped(body: IAutoMovieMotionHumanBody, roll: number, pitch: number = 0) {
  const standing: IAutoMovieMotionHumanPosture = motionActionContext(body, {}).entry.posture;
  return motionActionContext(body, {}, { posture: { ...standing, roll, pitch } });
}

test("scales the named segments' mass fraction by the share", async () => {
  const context = motionActionContext(await humanFixtureBody("m-average"), {});
  const whole: number = requireMotionValue(bearingLoad(context, { type: "segments", segments: ["hips", "spine"], share: 1 }, 0));
  assert.ok(0 < whole && whole < 1);
  // (m / M) s is linear in the share, bit for bit.
  assert.equal(requireMotionValue(bearingLoad(context, { type: "segments", segments: ["hips", "spine"], share: 0.25 }, 0)), whole * 0.25);
  assert.equal(requireMotionValue(bearingLoad(context, { type: "segments", segments: ["hips", "spine"], share: 0 }, 0)), 0);
  // Segment masses add.
  const hips: number = requireMotionValue(bearingLoad(context, { type: "segments", segments: ["hips"], share: 1 }, 0));
  const spine: number = requireMotionValue(bearingLoad(context, { type: "segments", segments: ["spine"], share: 1 }, 0));
  assert.ok(Math.abs(hips + spine - whole) < 1e-15);
});

test("refuses a share outside [0, 1] and segments without mass", async () => {
  const context = motionActionContext(await humanFixtureBody("m-average"), {});
  for (const share of [1.5, -0.1]) {
    const result = bearingLoad(context, { type: "segments", segments: ["hips"], share }, 0);
    assert.equal(result.value, null);
    assert.equal(readMotionFinding(result).path, "load.share");
  }
  const missing = bearingLoad(context, { type: "segments", segments: [], share: 0.5 }, 0);
  assert.equal(missing.value, null);
  assert.equal(readMotionFinding(missing).path, "load.segments");
});

test("grows the lean share as the trunk tips and mirrors it across sides", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const shares: number[] = [0, 10, 20, 30].map((roll: number): number =>
    requireMotionValue(bearingLoad(tipped(body, roll), { type: "lean" }, 0)),
  );
  for (let i: number = 1; i < shares.length; ++i) assert.ok(shares[i - 1]! < shares[i]!, `roll ${i * 10}`);
  // A mirror-symmetric body tipped either way bears the same lean.
  const left: number = requireMotionValue(bearingLoad(tipped(body, -20), { type: "lean" }, 0));
  assert.ok(Math.abs(left - shares[2]!) < 1e-9);
});

test("refuses a lean whose trunk points below the hips", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  for (const context of [tipped(body, 180), tipped(body, 0, 120)]) {
    const result = bearingLoad(context, { type: "lean" }, 0);
    assert.equal(result.value, null);
    assert.equal(readMotionFinding(result).path, "load");
  }
});

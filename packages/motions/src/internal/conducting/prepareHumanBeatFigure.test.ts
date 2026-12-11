import assert from "node:assert/strict";
import { test } from "vitest";
import type { AutoMovieHumanSide, IAutoMovieMotionHumanBody, IAutoMovieMotionHumanProp, IAutoMovieVector3 } from "@automovie/interface";

import { prepareHumanBeatFigure } from "./prepareHumanBeatFigure";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const BATON: IAutoMovieMotionHumanProp = {
  subject: "baton",
  frame: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
  points: { tip: { point: { x: 0, y: 0, z: 0.1 }, normal: { x: 0, y: 1, z: 0 } } },
};
const TWO = [
  { inward: 0, up: -1 },
  { inward: -0.2, up: -0.4 },
] as const;
const HALF: number = 0.18;

function holding(body: IAutoMovieMotionHumanBody, side: AutoMovieHumanSide) {
  return motionActionContext(body, {}, { holds: { [side]: "baton" }, carried: { [side]: BATON.frame }, props: [BATON] });
}

function close(actual: IAutoMovieVector3, expected: IAutoMovieVector3, label: string): void {
  const gap: number = Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z);
  assert.ok(gap < 1e-12, `${label} misses by ${gap} m`);
}

test("reports the absent baton at entry without scheduling a beat", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const result: ReturnType<typeof prepareHumanBeatFigure> = prepareHumanBeatFigure(
    motionActionContext(body, {}, { holds: { right: "baton" }, offset: 3 }),
    { baton: "baton", ictuses: TWO },
  );
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.equal(result.errors.length, 1);
  assert.equal(result.errors[0]!.path, "baton");
  assert.equal(result.errors[0]!.value, "baton");
  assert.equal(result.errors[0]!.location?.filmTime, 3);
});

test("beats a 2/4 bar at 120 bpm on the half seconds and recovers over one period", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const plan = requireMotionValue(prepareHumanBeatFigure(holding(body, "right"), { baton: "baton", ictuses: TWO, bars: 1 }));
  assert.equal(plan.side, "right");
  assert.equal(plan.phases.end, 1.5);
  assert.equal(plan.phases.time("strokeStart"), 0.5);
  assert.equal(plan.phases.time("strokeEnd"), 1);
  // The rise sits a quarter of the lead-in, each ictus on its beat, the
  // rebound midway between them, then the return.
  assert.deepEqual(plan.ratios, [0, 0.125 / 1.5, 0.5 / 1.5, 0.75 / 1.5, 1 / 1.5, 1]);
});

test("places the ictuses about a centre ahead of the holding shoulder", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const { shoulderHalfWidth, shoulderHeight, forearm, upperArm } = body.measure;
  const centre: IAutoMovieVector3 = { x: -shoulderHalfWidth / 2, y: shoulderHeight - 0.1, z: forearm + 0.6 * upperArm };
  const { path } = requireMotionValue(prepareHumanBeatFigure(holding(body, "right"), { baton: "baton", ictuses: TWO, bars: 1 }));
  if (path.type !== "polyline") throw new Error("expected a polyline");
  const [tip, rise, down, rebound, side, back] = path.points;
  assert.equal(path.points.length, 6);
  assert.deepEqual(back, tip);
  close(rise!, { x: centre.x, y: centre.y + HALF, z: centre.z }, "rise");
  close(down!, { x: centre.x, y: centre.y - HALF, z: centre.z }, "first ictus");
  close(side!, { x: centre.x - 0.2 * HALF, y: centre.y - 0.4 * HALF, z: centre.z }, "second ictus");
  // The rebound lifts 0.6 of the half height above the ictuses' midpoint.
  close(rebound!, { x: centre.x - 0.1 * HALF, y: centre.y - 0.7 * HALF + 0.6 * HALF, z: centre.z }, "rebound");
});

test("mirrors the figure for a left-handed baton", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const right = requireMotionValue(prepareHumanBeatFigure(holding(body, "right"), { baton: "baton", ictuses: TWO, bars: 1 }));
  const left = requireMotionValue(prepareHumanBeatFigure(holding(body, "left"), { baton: "baton", ictuses: TWO, bars: 1 }));
  if (right.path.type !== "polyline" || left.path.type !== "polyline") throw new Error("expected polylines");
  assert.equal(left.side, "left");
  for (let i: number = 1; i < right.path.points.length - 1; ++i) {
    const r: IAutoMovieVector3 = right.path.points[i]!;
    close(left.path.points[i]!, { x: -r.x, y: r.y, z: r.z }, `point ${i}`);
  }
});

test("refuses a hand that does not hold the baton and a non-integral bar count", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context = holding(body, "right");
  assert.equal(readMotionFinding(prepareHumanBeatFigure(context, { baton: "baton", ictuses: TWO, hand: "left" })).axis, "baton");
  assert.equal(readMotionFinding(prepareHumanBeatFigure(context, { baton: "baton", ictuses: TWO, bars: 1.5 })).axis, "bars");
});

import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import { AutoMovieHumanCanonicalBody } from "@automovie/human";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanGait,
} from "@automovie/interface";

import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanBody } from "../../body/AutoMovieMotionHumanBody";
import { m1 } from "../../executable/population/human-parameters/internal/m1";
import { humanGaitDoubleTime } from "../locomotion/humanGaitDoubleTime";
import { humanGaitMarch } from "../locomotion/humanGaitMarch";
import { requireMotionValue } from "../test/motions/requireMotionValue";

test("refits a timed flight only when its stance inputs change", () => {
  const canonical = AutoMovieHumanCanonicalBody.prepare(m1, { id: "m1", mass: 75 });
  const source = AutoMovieMotionHumanBody.create(canonical.skeleton, canonical.profile);
  const rest = source.rest.slice();
  const index = AutoMovieEngineBoneIndex.leftUpperLeg;
  const hip = rest[index]!;
  let hipReads = 0;
  rest[index] = {
    ...hip,
    get y(): number {
      ++hipReads;
      return hip.y;
    },
  };
  const body: IAutoMovieMotionHumanBody = { ...source, rest };
  const offset = 4;
  const to = { x: 0, y: 0, z: 3 };
  const cases = [
    { law: humanGaitDoubleTime, station: 1.45, beat: 1 / 3, reads: 5 },
    { law: humanGaitDoubleTime, station: 1.66, beat: 0.36, reads: 3 },
    { law: humanGaitDoubleTime, station: null, beat: null, reads: 2 },
    { law: humanGaitMarch, station: 2.66, beat: 0.5, reads: 0 },
  ];
  const ends: number[] = [];
  for (const { law, station, beat, reads } of cases) {
    const params: IAutoMovieMotionHumanGait.IParams = {
      to,
      facing: { type: "yaw", yaw: 0 },
      ...(beat === null ? {} : { cadence: { cue: "pulse" } }),
      ...(station === null ? {} : { station: {
        slot: 0,
        formation: {
          blocks: [{
            count: 1,
            layout: {
              kind: "line", files: 1, ranks: 1,
              spacing: { lateral: 1, depth: 1 },
            },
          }],
          frame: { kind: "trajectory", samples: [
            { time: offset, x: 0, y: 0, z: 0 },
            { time: offset + station, ...to },
          ] },
        },
      } }),
    };
    const context = {
      ...motionActionContext(body, params, { offset }),
      attributes: { discipline: 1 },
      cue: () => ({
        success: true as const,
        value: beat === null ? [] : Array.from({ length: 30 }, (_, index) => ({
          name: "beat", time: offset + 0.61 + index * beat,
        })),
      }),
    };
    hipReads = 0;
    const plan: IAutoMovieMotionHumanActionPlan = requireMotionValue(law.plan(context));
    // The first plan on a body reads the rest hip three times to cache its
    // quiet-stance arm-clearance baseline (zero times on subsequent plans for
    // the same body). Flight reads it once to bind leg lengths and once per
    // distinct stance to set pelvis height (1+1 in cases 1 and 3, 1+2 in case
    // 2 where the refit changes stance inputs, 0 in march).
    assert.equal(hipReads, reads);
    ends.push(plan.end);
    const times = [0, ...plan.events.map(({ time }) => time), plan.end / 2, plan.end];
    const forward = times.map((time) => plan.posture(time));
    assert.deepEqual([...times].reverse().map((time) => plan.posture(time)).reverse(), forward);
    assert.deepEqual(times.map((time) => plan.posture(time)), forward);
  }
  // The slower cue moves the actual closing strike rather than merely
  // repeating another request for the first station's completed plan.
  assert.ok(ends[0]! < ends[1]!);
});

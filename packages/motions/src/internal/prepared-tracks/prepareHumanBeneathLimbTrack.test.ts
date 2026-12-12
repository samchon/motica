import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { ORIGIN } from "../reference-frames/ORIGIN";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareHumanBeneathLimbTrack } from "./prepareHumanBeneathLimbTrack";

test("a later missing input keeps the earlier key's warning and refuses the track", async (): Promise<void> => {
  const entry: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"), {}, { offset: 2 },
  );
  const warning: IAutoMovieMotionError = toHumanMotionError({
    kind: "reach", axis: "support", value: "rail",
    reason: "the rail is near its stop", fix: "move the stop",
  }, 2, undefined, "warning");
  const error: IAutoMovieMotionError = toHumanMotionError({
    kind: "affordance", axis: "support", value: "rail",
    reason: "the rail has ended", fix: "end the reach earlier",
  }, 2.5);
  const samples: number[] = [];
  const prop: IAutoMovieMotionHumanPropReader = {
    prop: { subject: "support", frame: ORIGIN, points: {} },
    frame: (): IAutoMovieRigidTransform => ORIGIN,
    prepareSite: (): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>> =>
      (film: number): ReturnType<ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>>> => {
        samples.push(film);
        return film <= 2
          ? { success: true, value: ORIGIN, warnings: [warning] }
          : { success: false, value: null, errors: [error] };
      },
  };
  const track: ReturnType<typeof prepareHumanBeneathLimbTrack> = prepareHumanBeneathLimbTrack(
    { ...entry, prop: (): IAutoMovieMotionHumanPropReader => prop },
    {
      limb: "rightArm", command: "reach", start: 0.25, end: 0.75,
      input: { name: "rail", target: { type: "site", entity: "support", site: "rail" }, delay: 0.25 },
    },
  );
  const result: ReturnType<typeof track> = track([
    { type: "stop", time: 0.25, point: ORIGIN.position, rotation: ORIGIN.rotation },
    { type: "stop", time: 0.75, point: ORIGIN.position, rotation: ORIGIN.rotation },
  ]);
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.deepEqual(samples, [2, 2.5]);
  assert.deepEqual(result.errors, [error]);
  assert.deepEqual(result.warnings, [warning]);
});

import { requireMotionValue } from "../test/motions/requireMotionValue";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { ORIGIN } from "../reference-frames/ORIGIN";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { goalAtEntry } from "./goalAtEntry";
import { keyedLimb } from "./keyedLimb";
import { prepareObservedReachFit } from "./prepareObservedReachFit";

test("the last live stroke key refuses a lost slider after an unchanged frame warned", async (): Promise<void> => {
  type SiteReader = ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>>;
  const entrance: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"), {}, { offset: 2 },
  );
  const failure: IAutoMovieMotionError = toHumanMotionError({
    kind: "affordance", axis: "rail", value: "handle",
    reason: "the slider left its rail", fix: "stop the reach earlier",
  }, 2.75);
  const prop: IAutoMovieMotionHumanPropReader = {
    prop: { subject: "slider", frame: ORIGIN, points: {} },
    frame: (): IAutoMovieRigidTransform => ORIGIN,
    prepareSite: (): SiteReader => (film: number): ReturnType<SiteReader> => {
      const warning: IAutoMovieMotionError = toHumanMotionError({
        kind: "reach", axis: "rail", value: film,
        reason: "the slider is near its stop", fix: "shorten the stroke",
      }, film, undefined, "warning");
      return film === 2.75
        ? { success: false, value: ORIGIN, warnings: [warning], errors: [failure] }
        : { success: true, value: ORIGIN, warnings: [warning] };
    },
  };
  const context: IAutoMovieMotionHumanActionContext = {
    ...entrance, prop: (): IAutoMovieMotionHumanPropReader => prop,
  };
  const target: IAutoMovieMotionFrameTargetSite = { type: "site", entity: "slider", site: "handle" };
  const fit: ReturnType<typeof prepareObservedReachFit> = prepareObservedReachFit(
    context, target, ORIGIN,
    requireMotionValue(AutoMovieMotionHumanPhases.of(context, { approach: 0.25, hold: 0.5, release: 0.25 })),
  );
  assert.ok(fit !== undefined);
  const goal: ReturnType<typeof goalAtEntry> = goalAtEntry(context, "rightArm", "right");
  const result: ReturnType<typeof keyedLimb> = keyedLimb(context, {
    limb: "rightArm",
    side: "right",
    end: 1,
    command: "AutoMovieMotionHumanReach.arm",
    observation: { nominal: context, target, reference: ORIGIN, fit },
    trajectory: {
      start: 0, ready: 0.25, relax: 0.75, end: 1,
      keys: [
        { time: 0.25, type: "stop" },
        { time: 0.5, type: "pass" },
        { time: 0.75, type: "stop" },
      ],
      read: (): typeof goal => goal,
    },
  });
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.deepEqual(result.errors.map((error: IAutoMovieMotionError): string => error.path), [failure.path]);
  assert.deepEqual(result.warnings?.map(
    (error: IAutoMovieMotionError): number | undefined => error.location?.filmTime,
  ), [2.5, 2.75]);
});

test("a path key keeps the same checked wrist goal that certified the curve", async (): Promise<void> => {
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"), {},
  );
  const goal: ReturnType<typeof goalAtEntry> = goalAtEntry(context, "rightArm", "right");
  const warning: IAutoMovieMotionError = toHumanMotionError({
    kind: "reach", axis: "path", value: 0.5,
    reason: "the wrist approaches the edge", fix: "allow a wider margin",
  }, 0.5, undefined, "warning");
  function observe(
    _posture: typeof context.entry.posture,
    time: number,
  ): ReturnType<NonNullable<Parameters<typeof keyedLimb>[1]["trajectory"]["read"]["observe"]>> {
    return { success: true, value: goal, ...(time === 0.5 ? { warnings: [warning] } : {}) };
  }
  const result: ReturnType<typeof keyedLimb> = keyedLimb(context, {
    limb: "rightArm",
    side: "right",
    end: 1,
    command: "AutoMovieMotionHumanReach.arm",
    trajectory: {
      start: 0, ready: 0.25, relax: 0.75, end: 1,
      followsPath: true,
      keys: [
        { time: 0.25, type: "stop" },
        { time: 0.5, type: "pass" },
        { time: 0.75, type: "stop" },
      ],
      read: Object.assign((): typeof goal => goal, { observe }),
    },
  });
  assert.equal(result.success, true);
  assert.deepEqual(result.warnings, [warning]);
});

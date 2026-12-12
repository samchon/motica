import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import type { IHumanLimbKey } from "../prepared-tracks/IHumanLimbKey";
import { prepareHumanLimbTrackResult } from "../prepared-tracks/prepareHumanLimbTrackResult";
import { goalAtEntry } from "../reach/goalAtEntry";
import { ORIGIN } from "../reference-frames/ORIGIN";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareHumanWarpEffector } from "./prepareHumanWarpEffector";

test("the landing wrist and its lower track share one delayed input sample", async (): Promise<void> => {
  type SiteReader = ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>>;
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"), {}, { offset: 2 },
  );
  const phases: IAutoMovieMotionHumanPhases<"start" | "lead" | "move" | "hold" | "end"> =
    requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "lead", length: 0.25, fixed: true },
        { name: "move", length: 0.5, fixed: true },
        { name: "hold", length: 0.25, fixed: true },
      ],
    }));
  const goal: IHumanLimbKey["goal"] = goalAtEntry(context, "rightArm", "right");
  const track: IAutoMovieMotionHumanPreparedLimb = requireMotionValue(prepareHumanLimbTrackResult({
    start: 0, end: 1, body: context.body, limb: "rightArm", input: "rail",
    command: "AutoMovieMotionHumanWarp.effector",
    keys: [0, 1].map((time: number): IHumanLimbKey => ({
      type: "stop", time, goal, pose: context.entry.pose, frame: ORIGIN,
    })),
  }));
  const warning: IAutoMovieMotionError = toHumanMotionError({
    kind: "reach", axis: "rail", value: 2.625,
    reason: "the handle approaches the rail stop", fix: "shorten the stroke",
  }, 2.625, undefined, "warning");
  const samples: number[] = [];
  const reader: IAutoMovieMotionHumanPropReader = {
    prop: { subject: "panel", frame: ORIGIN, points: {} },
    frame: (): IAutoMovieRigidTransform => ORIGIN,
    prepareSite: (): SiteReader => (film: number): ReturnType<SiteReader> => {
      samples.push(film);
      return { success: true, value: ORIGIN, ...(film === 2.625 ? { warnings: [warning] } : {}) };
    },
  };
  const result: ReturnType<typeof prepareHumanWarpEffector> = prepareHumanWarpEffector({
    ...context,
    prop: (): IAutoMovieMotionHumanPropReader => reader,
    beneath: [prepareHumanPart({
      tracks: [track],
      inputs: [{
        name: "rail", delay: 0.125,
        target: { type: "site", entity: "panel", site: "handle" },
      }],
    })],
  }, {
    phases, start: "move", time: "hold",
    effector: { type: "hand", side: "right", surface: "wrist" },
    target: { type: "world", transform: { position: goal.point, rotation: goal.rotation } },
  });
  assert.equal(result.success, true);
  assert.deepEqual(result.warnings, [warning]);
  assert.equal(samples.filter((film: number): boolean => film === 2.625).length, 1);
});

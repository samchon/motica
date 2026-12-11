import { nclose } from "@automovie/config";
import { AutoMovieEngineMotionFrame } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { ORIGIN } from "../reference-frames/ORIGIN";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

test("aligned wrist measurement uses one external site through every lean trial", async (): Promise<void> => {
  type SiteReader = ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>>;
  const entry: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"), {}, { offset: 2 },
  );
  const destination: IAutoMovieRigidTransform = {
    ...ORIGIN, position: { x: 0.2, y: 1.2, z: 1.8 },
  };
  const times: number[] = [];
  const warning: IAutoMovieMotionError = toHumanMotionError({
    kind: "reach", axis: "rail", value: "handle",
    reason: "the handle is near its stop", fix: "move the stop",
  }, 2.5, undefined, "warning");
  const prop: IAutoMovieMotionHumanPropReader = {
    prop: { subject: "rail", frame: ORIGIN, points: {} },
    frame: (): IAutoMovieRigidTransform => ORIGIN,
    prepareSite: (): SiteReader => (film: number): ReturnType<SiteReader> => {
      times.push(film);
      return { success: true, value: destination, warnings: [warning] };
    },
  };
  const measure: ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasureFrame> =
    AutoMovieMotionHumanReach.prepareMeasureFrame({
      ...entry, prop: (): IAutoMovieMotionHumanPropReader => prop,
    }, {
      limb: "rightArm", side: "right", align: "contact",
      target: { type: "site", entity: "rail", site: "handle" },
      effector: { type: "hand", side: "right", surface: "palm" },
    });
  const result: ReturnType<typeof measure> = measure(0.5);
  assert.equal(result.success, true);
  assert.deepEqual(result.value.frame, destination);
  assert.ok(result.value.measured.slack < 0 && result.value.measured.lean > 0);
  assert.deepEqual(result.warnings, [warning]);
  assert.deepEqual(times, [2.5]);
});

test("the carried point supplies both the travel origin and its wrist offset", async (): Promise<void> => {
  type SiteReader = ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>>;
  const entry: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"), {}, {
      offset: 4,
      props: [{ subject: "brush", frame: ORIGIN, points: {} }],
      holds: { right: "brush" },
    },
  );
  const tip: IAutoMovieRigidTransform = {
    ...ORIGIN, position: { x: 0.2, y: 1.2, z: 0.3 },
  };
  const samples: number[] = [];
  const warning: IAutoMovieMotionError = toHumanMotionError({
    kind: "reach", axis: "brush", value: "tip",
    reason: "the brush is close to the wrist", fix: "hold the other end",
  }, 4, undefined, "warning");
  const brush: IAutoMovieMotionHumanPropReader = {
    ...entry.prop("brush"),
    prepareSite: (): SiteReader => (t: number): ReturnType<SiteReader> => {
      samples.push(t);
      return { success: true, value: tip, warnings: [warning] };
    },
  };
  const measure: ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasure> =
    AutoMovieMotionHumanReach.prepareMeasure({
      ...entry, prop: (): IAutoMovieMotionHumanPropReader => brush,
    }, {
      limb: "rightArm", side: "right", align: "frame",
      effector: { type: "held", prop: "brush", site: "tip" },
      target: { type: "world", transform: tip },
    });
  const result: ReturnType<typeof measure> = measure(0.5);
  assert.ok(result.success);
  assert.ok(nclose(result.value.travel, 0));
  assert.deepEqual(result.warnings, [warning]);
  assert.deepEqual(samples, [4]);
});

test("a reach retains a delayed support's warnings and refuses its missing velocity sample", async (): Promise<void> => {
  const entry: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"), {}, { offset: 2 },
  );
  const step: number = AutoMovieEngineMotionFrame.STEP;
  const error: IAutoMovieMotionError = toHumanMotionError({
    kind: "affordance", axis: "platform.travel", value: "rail",
    reason: "the carrier left its rail", fix: "end the reach before the rail ends",
  }, 2.5 + step);
  const prop: IAutoMovieMotionHumanPropReader = {
    prop: { subject: "carrier", frame: ORIGIN, points: {} },
    frame: (): IAutoMovieRigidTransform => ORIGIN,
    prepareSite: (): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>> =>
      (film: number): ReturnType<ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>>> => {
        const warning: IAutoMovieMotionError = toHumanMotionError({
          kind: "reach", axis: "platform.travel", value: film,
          reason: "the carrier is near its stop", fix: "move the stop",
        }, film, undefined, "warning");
        return film > 2.5
          ? { success: false, value: ORIGIN, errors: [error], warnings: [warning] }
          : { success: true, value: ORIGIN, warnings: [warning] };
      },
  };
  const read: ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasureFrame> =
    AutoMovieMotionHumanReach.prepareMeasureFrame({
      ...entry,
      prop: (): IAutoMovieMotionHumanPropReader => prop,
      beneath: [prepareHumanPart({
        inputs: [{
          name: "support", delay: 0.25,
          target: { type: "site", entity: "carrier", site: "rail" },
        }],
      })],
    }, { limb: "rightArm", side: "right", target: { type: "world", transform: ORIGIN } });
  const blocked: ReturnType<typeof read> = read(0.75);
  assert.equal(blocked.success, false);
  assert.equal(blocked.value, null);
  assert.equal(blocked.errors.length, 1);
  assert.equal(blocked.errors[0], error);
  const admitted: ReturnType<typeof read> = read(0.5);
  assert.equal(admitted.success, true);
  for (const result of [admitted, blocked]) {
    const center: number = result.success ? 2.25 : 2.5;
    assert.equal(result.warnings?.length, 3);
    assert.ok(nclose(result.warnings[0]!.location!.filmTime!, center, 1e-12));
    assert.ok(nclose(result.warnings[1]!.location!.filmTime!, center - step, 1e-12));
    assert.ok(nclose(result.warnings[2]!.location!.filmTime!, center + step, 1e-12));
  }
});

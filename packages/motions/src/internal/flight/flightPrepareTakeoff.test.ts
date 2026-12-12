import assert from "node:assert/strict";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";
import { test } from "vitest";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { flightPrepareTakeoff } from "./flightPrepareTakeoff";

test("only a prefix that reached its bearing loses the takeoff's airborne end", async (): Promise<void> => {
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"), {},
  );
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"push" | "air">> =
    AutoMovieMotionHumanPhases.sequenceResult<"push" | "air">(context, {
      phases: [
        { name: "push", length: 0.5, fixed: true, event: false },
        { name: "air", length: 0.5, fixed: true, event: false },
      ],
    });
  const phases: IAutoMovieMotionHumanPhases<"start" | "push" | "air" | "end"> = requireMotionValue(clock);
  const launched: IAutoMovieMotionHumanFlight.IPreparedTakeoff = requireMotionValue(
    flightPrepareTakeoff(context, {
      phases, start: "start", time: "air",
      feet: "both", depth: 60, arms: false, velocity: { x: 0, y: 0.8, z: 0 },
    }),
  );
  const stopped: ReturnType<typeof refuseHumanMotion> = refuseHumanMotion({
    kind: "parameter", axis: "end", value: 0.75,
    reason: "friction has not stopped the slide", fix: "allow time to settle",
  });
  const warning: IAutoMovieMotionError = { ...stopped.errors[0]!, severity: "warning" };
  const before: ReturnType<typeof launched.compose> = launched.compose({
    phases, parts: [stopped],
  });
  assert.ok(!before.success && before.value !== null);
  assert.equal(before.value.end, 0.5);
  assert.equal(before.value.ends?.kind, "airborne");
  const bearing: IAutoMovieMotionHumanPreparedPart = prepareHumanPlan({
    end: 0.75,
    events: [{ name: "slide", time: 0.625 }],
    contacts: [{
      kind: "bear", part: "back", support: { kind: "ground" },
      start: 0.625 / 0.75, end: 1,
    }],
    posture: (): IAutoMovieMotionHumanPosture => context.entry.posture,
  }, { name: "slide", channels: ["root"], start: 0.625, end: 0.75 });
  const after: ReturnType<typeof launched.compose> = launched.compose({
    phases,
    parts: [{ ...stopped, warnings: [warning], value: bearing }],
  });
  assert.ok(!after.success && after.value !== null);
  assert.deepEqual(after.errors, stopped.errors);
  assert.deepEqual(after.warnings, [warning]);
  assert.equal(after.value.end, 0.75);
  assert.equal(after.value.decisive, undefined);
  assert.deepEqual(
    [after.value.ends, after.value.contacts.at(-1)],
    [undefined, bearing.contacts[0]],
  );
});

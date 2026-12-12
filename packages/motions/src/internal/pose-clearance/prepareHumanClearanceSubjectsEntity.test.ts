import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanReach,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanClearance } from "../../authoring/AutoMovieMotionHumanClearance";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareHumanClearanceSubjectsKeeper } from "./prepareHumanClearanceSubjectsKeeper";

test("a constrained collider remains measurable but cannot certify a kept arm", async (): Promise<void> => {
  const frame: IAutoMovieRigidTransform = {
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
  };
  const base: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"), {}, {
      offset: 2,
      props: [{ subject: "roller", points: {}, frame }],
    },
  );
  const warning: IAutoMovieArchetypeError = {
    domain: "archetype", archetype: "roller", kind: "articulation",
    severity: "warning", path: "roll", axis: "roll", value: 95,
    feasible: null, expected: "90 degrees", reason: "the stop limits the roll",
    fix: "reduce the roll to 90 degrees",
  };
  const refused: IAutoMovieArchetypeError = {
    ...warning, severity: "error", path: "extension", axis: "extension",
    value: 1, expected: "0.5 m", reason: "the extension cannot pass its stop",
    fix: "shorten the extension",
  };
  const reader: IAutoMovieMotionHumanPropReader = base.prop("roller");
  const context: IAutoMovieMotionHumanActionContext = {
    ...base,
    prop: (): IAutoMovieMotionHumanPropReader => ({
      ...reader,
      snapshot(film: number): IAutoMovieMotionHumanPropReader.ISnapshot {
        return {
          frame,
          posed: {
            affordances: [],
            shapes: film === 3 ? [] : [{
              id: "end", kind: "sphere", radius: 0.1, material: "rubber", transform: frame,
            }],
          },
          diagnostics: film === 2 ? [warning] : [warning, refused],
        };
      },
    }),
  };
  const subjects: IAutoMovieMotionHumanReach.IKeep["subjects"] = [{ type: "entity", entity: "roller" }];
  const query: ReturnType<typeof AutoMovieMotionHumanClearance.prepareQuery> =
    AutoMovieMotionHumanClearance.prepareQuery(context, { parts: ["rightHand"], subjects });
  const first: ReturnType<typeof query> = query(context.entry.posture, 0);
  assert.ok(first.success);
  assert.equal(first.warnings?.[0]?.source, warning);
  const measured: ReturnType<typeof query> = query(context.entry.posture, 0.5);
  assert.ok(!measured.success);
  assert.deepEqual(measured.value, first.value);
  assert.equal(measured.warnings?.[0]?.source, warning);
  assert.equal(measured.errors[0]?.source, refused);
  assert.equal(measured.errors[0]?.location?.filmTime, 2.5);
  const missing: ReturnType<typeof query> = query(context.entry.posture, 1);
  assert.ok(!missing.success && missing.value === null);
  assert.equal(missing.errors[0]?.source, refused);
  assert.equal(missing.errors[1]?.axis, "subjects");
  const keep: ReturnType<typeof prepareHumanClearanceSubjectsKeeper> =
    prepareHumanClearanceSubjectsKeeper(context, { subjects });
  const goal: ReturnType<typeof keep> = keep({ point: frame.position, bend: frame.position }, 0.5);
  assert.ok(!goal.success && goal.value === null);
  assert.equal(goal.errors[0]?.source, refused);
  assert.equal(goal.warnings?.[0]?.source, warning);
});

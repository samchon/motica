import { requireMotionValue } from "../test/motions/requireMotionValue";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBearing,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionMeeting,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { motionCoupleContext } from "../test/motions/authoring/motionCoupleContext";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionHumanBearingCouple } from "./motionHumanBearingCouple";

test("maps meeting refusals to the authored holds and extra load while keeping the remaining findings", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const partners: IAutoMovieMotionHumanBearing.ICouplePartners = { bearer: "a", borne: "b" };
  const context: IAutoMovieMotionHumanActionContext = motionCoupleContext("a", {
    a: { body, at: { x: 0, y: 0, z: 0 } },
    b: { body, at: { x: 0, y: 0, z: -0.4 } },
  }, { bearer: "a", borne: "b" }, []);
  const props: IAutoMovieMotionHumanBearing.ICouple<string> = {
    role: "bearer",
    partners,
    phases: requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, { phases: [{ name: "hold", length: 2 }] })),
    start: "start",
    end: "end",
    key: {
      rests: "sternum", on: "upperBack", turn: 0, pitch: 20,
      legs: [70, 80, 25], clings: [null, null], holds: [null, null],
    },
  };
  const errors: IAutoMovieMotionError[] = ["carry", "mass", "elbow"].map(
    (axis: string): IAutoMovieMotionError => toHumanMotionError({
      kind: "reach", axis, value: 3, reason: "outside reach", fix: "move closer",
    }, 2, { x: 0, y: 1, z: 2 }),
  );
  const refused: ReturnType<typeof motionHumanBearingCouple> = motionHumanBearingCouple({
    ...context, meeting: (): IAutoMovieMotionMeeting.IResult => ({ success: false, value: null, errors }),
  }, props);
  assert.ok(!refused.success);
  assert.equal(refused.value, null);
  assert.deepEqual(refused.errors, [
    { ...errors[0], axis: "key.holds", path: "key.holds" },
    { ...errors[1], axis: "extra", path: "extra" },
    errors[2],
  ]);
  const error: Error = new Error("meeting failed");
  assert.throws(
    (): ReturnType<typeof motionHumanBearingCouple> => motionHumanBearingCouple({
      ...context, meeting: (): never => { throw error; },
    }, props),
    (thrown: unknown): boolean => thrown === error,
  );
});

import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformerReader,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { refuseHumanMissing } from "../../human-performance-reading/refuseHumanMissing";
import { motionCoupleContext } from "../../test/motions/authoring/motionCoupleContext";
import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { reader } from "./reader";

test("reads the partner and locates absent performers at the authored role", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context: IAutoMovieMotionHumanActionContext = motionCoupleContext("a", {
    a: { body, at: { x: 0, y: 0, z: 0 } },
    ben: { body, at: { x: 0, y: 0, z: 1 } },
  }, { bearer: "ben", borne: "a" }, []);
  const read: IAutoMovieMotionHumanPerformerReader = context.performer("ben");
  assert.equal(requireMotionValue(reader({ ...context, performer: (): typeof read => read }, "bearer", "ben")), read);
  const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(
    reader(context, "bearer", "absent"),
  );
  assert.equal(refusal.axis, "partners.bearer");
  assert.equal(refusal.value, "absent");
  assert.equal(refusal.reason, "the performance has no performer named absent");

  const error: Error = new Error("reader failed");
  assert.throws(
    (): ReturnType<typeof reader> =>
      reader({ ...context, performer: (): never => { throw error; } }, "bearer", "ben"),
    (thrown: unknown): boolean => thrown === error,
  );

  // A partner reader can fail on its own dependency. That does not make Ben absent.
  const nested: ReturnType<typeof refuseHumanMissing> =
    refuseHumanMissing("performer", "cole", ["a", "ben"]);
  assert.throws(
    (): ReturnType<typeof reader> =>
      reader({ ...context, performer: (): never => { throw nested; } }, "bearer", "ben"),
    (thrown: unknown): boolean => thrown === nested,
  );
  assert.equal(refusal.location?.subject, "absent");
  assert.equal(refusal.location?.filmTime, context.offset);
});

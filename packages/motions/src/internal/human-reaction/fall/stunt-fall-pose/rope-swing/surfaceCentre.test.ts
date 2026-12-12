import assert from "node:assert/strict";
import { test } from "vitest";
import { nclose } from "@automovie/config";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
} from "@automovie/interface";

import { refuseHumanMissing } from "../../../../human-performance-reading/refuseHumanMissing";
import { humanFixtureBody } from "../../../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../../../test/motions/motionActionContext";
import { surfaceCentre } from "./surfaceCentre";

test("a missing landing returns its performer and film time while unrelated lookup failures escape", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(
    body,
    {},
    { subject: "acrobat", offset: 4.5 },
  );
  const landing: ReturnType<typeof surfaceCentre> = surfaceCentre(context, "mat", "top");
  assert.ok(!landing.success);
  assert.equal(landing.value, null);
  assert.equal(landing.errors.length, 1);
  const error: IAutoMovieMotionError = landing.errors[0]!;
  assert.equal(error.kind, "affordance");
  assert.equal(error.axis, "prop");
  assert.equal(error.value, "mat");
  assert.equal(error.performer, "acrobat");
  assert.ok(error.location !== undefined);
  assert.equal(error.location.subject, "acrobat");
  assert.ok(error.location.filmTime !== undefined && nclose(error.location.filmTime, 4.5, 1e-9));

  const unrelated: ReturnType<typeof refuseHumanMissing> = refuseHumanMissing("prop", "rope", []);
  assert.throws(
    (): ReturnType<typeof surfaceCentre> => surfaceCentre(
      { ...context, prop: (): never => { throw unrelated; } },
      "mat",
      "top",
    ),
    (cause: unknown): boolean => cause === unrelated,
  );
});

import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireHumanEntryPartner } from "./requireHumanEntryPartner";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");

describe("requireHumanEntryPartner", (): void => {
  test("returns a named performer distinct from the acting subject", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {}, { subject: "alice" });
    assert.deepEqual(
      requireHumanEntryPartner(context, { partner: "bob", axis: "partner" }),
      { success: true, value: "bob" },
    );
  });

  test("refuses an omitted partner and a self-reference as participant refusals", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {}, { subject: "alice" });
    for (const axis of ["partner", "target"] as const) {
      const partner: string | undefined = axis === "partner" ? undefined : "alice";
      const result: ReturnType<typeof requireHumanEntryPartner> = requireHumanEntryPartner(context, { partner, axis });
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.equal(result.errors[0]!.kind, "participant");
      assert.equal(result.errors[0]!.axis, axis);
      assert.equal(result.errors[0]!.value, partner ?? null);
      assert.equal(result.errors[0]!.performer, "alice");
      assert.equal(result.errors[0]!.location?.filmTime, context.offset);
    }
  });
});

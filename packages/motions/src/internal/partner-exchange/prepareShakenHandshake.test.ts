import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieMotionHumanExchange } from "../../handling/AutoMovieMotionHumanExchange";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

test("an absent handshake initiator leaves neither a clasp nor its events", async (): Promise<void> => {
  const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanExchange.IHandshakeParams> =
    motionActionContext(await humanFixtureBody("m-average"), { partner: "a" }, { subject: "b", offset: 4 });
  const result: ReturnType<typeof AutoMovieMotionHumanExchange.handshake> =
    AutoMovieMotionHumanExchange.handshake(context);
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.equal(result.errors.length, 1);
  assert.equal(result.errors[0]!.kind, "participant");
  assert.equal(result.errors[0]!.value, "a");
  assert.equal(result.errors[0]!.location?.filmTime, 4);
});

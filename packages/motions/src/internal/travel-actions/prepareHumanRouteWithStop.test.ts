import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieQuaternion,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieMotionHumanLocomotion } from "../../locomotion/AutoMovieMotionHumanLocomotion";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

/** A declined restart leaves the route on the stop through the scheduled departure. */
test("keeps both feet planted until the refused restart and no later", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const rotation: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
  const context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanLocomotion.IRouteWithStop> =
    motionActionContext(body, {
      stop: { type: "world", transform: { position: { x: 0, y: 0, z: 1 }, rotation } },
      target: { type: "world", transform: { position: { x: 0, y: 0, z: 4 }, rotation } },
      firstSeconds: 4,
      secondSeconds: 0.1,
    });
  const planned: ReturnType<typeof AutoMovieMotionHumanLocomotion.routeWithStop> =
    AutoMovieMotionHumanLocomotion.routeWithStop(context);
  assert.equal(planned.success, false);
  assert.equal(planned.errors[0]?.axis, "to");
  assert.ok(planned.value);
  assert.equal(planned.value.end, 4);
  const planted: Set<string> = new Set();
  for (const contact of planned.value.contacts)
    if (contact.kind === "plant" && contact.end === 1)
      planted.add(contact.part);
  assert.deepEqual(planted, new Set(["leftFoot", "rightFoot"]));
  for (const event of planned.value.events)
    assert.ok(event.time <= 4 && event.name !== "arrive" && event.name !== "resume");
});

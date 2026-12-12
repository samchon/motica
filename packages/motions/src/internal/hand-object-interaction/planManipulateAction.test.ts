import { AutoMovieArchetypeDesktopKeyboard } from "@automovie/archetypes";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanManipulate,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieMotionHumanObject } from "../../perform/AutoMovieMotionHumanObject";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireArchetypeFixture } from "../test/requireArchetypeFixture";
import { humanManipulateType } from "./humanManipulateType";
import { planManipulateAction } from "./planManipulateAction";

test("retains playable presses and their times before an unavailable contact", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const keyboard: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
    "keyboard",
    requireArchetypeFixture(AutoMovieArchetypeDesktopKeyboard.create()),
    { at: { x: 0, y: 0.9, z: 0.25 }, yaw: 0 },
  );
  const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanManipulate.IParams> =
    motionActionContext(body, { prop: keyboard.subject }, { props: [keyboard] });
  const missing: ReturnType<typeof planManipulateAction> = planManipulateAction({
    ...context,
    params: {
      ...context.params,
      contacts: [{ site: "homeRow", digit: "index", time: 0.4 }, { site: "missing", time: 0.8 }],
    },
  });
  const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(missing);
  assert.equal(finding.axis, "contacts.site");
  assert.equal(finding.value, "missing");
  assert.deepEqual(missing.value?.events, [{ name: "press1", time: 0.4 }]);

  const registered: ReturnType<typeof humanManipulateType.plan> = humanManipulateType.plan({
    ...context,
    params: {
      prop: keyboard.subject,
      contacts: [{ site: "homeRow", digit: "index", time: 0.4 }, { site: "missing", time: 0.8 }],
    },
  });
  assert.equal(readMotionFinding(registered).value, "missing");
  assert.deepEqual(registered.value?.events, [{ name: "press1", time: 0.4 }]);

  const unavailable: ReturnType<typeof planManipulateAction> = planManipulateAction({
    ...context,
    params: { ...context.params, text: "a#" },
  });
  assert.equal(readMotionFinding(unavailable).axis, "text");
  assert.equal(readMotionFinding(unavailable).value, "#");
  assert.equal(unavailable.value?.events.length, 1);

  const mixed: ReturnType<typeof planManipulateAction> = planManipulateAction({
    ...context,
    params: { ...context.params, contacts: [{ site: "homeRow", time: 0.4 }, { site: "keys" }] },
  });
  assert.equal(readMotionFinding(mixed).axis, "contacts.at");
  assert.equal(mixed.value, null);
});

import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { ORIGIN } from "../reference-frames/ORIGIN";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareCatchGlovePocket } from "./prepareCatchGlovePocket";

test("a blocked worn pocket retains its findings without admitting a catch at the prop origin", async (): Promise<void> => {
  const context: IAutoMovieMotionHumanActionContext =
    motionActionContext(await humanFixtureBody("m-average"), {}, { offset: 2 });
  const error: IAutoMovieMotionError = toHumanMotionError({
    kind: "reach",
    axis: "pocket",
    value: "glove",
    reason: "the pocket cannot reach the displayed hand",
    fix: "restore the worn frame",
  }, context.offset);
  const warning: IAutoMovieMotionError = { ...error, severity: "warning", reason: "the pocket reached its limit" };
  type Site = ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>>;
  const reader: IAutoMovieMotionHumanPropReader = {
    prop: {
      subject: "glove",
      frame: ORIGIN,
      points: {},
      worn: { subject: context.subject, bone: "rightHand", offset: ORIGIN },
      affordances: [{
        id: "pocket",
        kind: "surface",
        frame: { translation: ORIGIN.position, rotation: ORIGIN.rotation, scale: { x: 1, y: 1, z: 1 } },
        extent: null,
      }],
    },
    frame: (): IAutoMovieRigidTransform => ORIGIN,
    prepareSite: (id: string): Site => (film: number): ReturnType<Site> => {
      assert.equal(id, "pocket");
      assert.equal(film, context.offset);
      return { success: false, value: ORIGIN, errors: [error], warnings: [warning] };
    },
  };
  const result: ReturnType<typeof prepareCatchGlovePocket> = prepareCatchGlovePocket(
    { ...context, prop: (): IAutoMovieMotionHumanPropReader => reader }, "glove", ["right"],
  );
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.equal(result.errors[0], error);
  assert.equal(result.warnings?.[0], warning);
});

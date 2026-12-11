import assert from "node:assert/strict";
import { nclose, vclose } from "@automovie/config";
import { AutoMovieEngineMotionFrame } from "@automovie/engine";
import { test } from "vitest";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import type { HumanFrameAtResult } from "./HumanFrameAtResult";
import { ORIGIN } from "./ORIGIN";
import { prepareHumanFrameReader } from "./prepareHumanFrameReader";

test("an absent rigid site reports the authored site and its requested film second", async (): Promise<void> => {
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"), {}, { subject: "player", offset: 2 },
  );
  const prop: IAutoMovieMotionHumanPropReader = {
    prop: { subject: "handle", frame: ORIGIN, points: {} },
    frame: (): IAutoMovieRigidTransform => ORIGIN,
  };
  const read: ReturnType<ReturnType<typeof prepareHumanFrameReader>> =
    prepareHumanFrameReader({ ...context, prop: (): IAutoMovieMotionHumanPropReader => prop }, {
      type: "site", entity: "handle", site: "left",
    })();
  const result: ReturnType<HumanFrameAtResult> = read.atResult(0.25);
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]!.kind, "affordance");
  assert.equal(result.errors[0]!.axis, "target.site");
  assert.equal(result.errors[0]!.value, "left");
  assert.equal(result.errors[0]!.performer, "player");
  assert.ok(nclose(result.errors[0]!.location!.filmTime!, 2.25, 1e-12));
});

test("a moving pair of sites retains both warnings and refuses a missing endpoint", async (): Promise<void> => {
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"), {}, { offset: 2 },
  );
  const bound: string[] = [];
  const error: IAutoMovieMotionError = toHumanMotionError({
    kind: "affordance", axis: "right", value: "handle",
    reason: "the end has detached", fix: "attach the end",
  }, 2.5);
  const prop: IAutoMovieMotionHumanPropReader = {
    prop: { subject: "handle", frame: ORIGIN, points: {} },
    frame: (): IAutoMovieRigidTransform => ORIGIN,
    prepareSite(): never {
      throw new Error("a checked site must not bind the unchecked reader");
    },
    prepareSiteResult(site: string): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSiteResult"]>> {
      bound.push(site);
      return (film: number): ReturnType<ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSiteResult"]>>> => {
        const warning: IAutoMovieMotionError = toHumanMotionError({
          kind: "reach", axis: site, value: film, reason: "at travel limit", fix: "shorten travel",
        }, film, undefined, "warning");
        return site === "right" && film >= 2.5
          ? { success: false, value: ORIGIN, errors: [error], warnings: [warning] }
          : {
              success: true,
              value: { ...ORIGIN, position: { x: film, y: 0, z: site === "left" ? -1 : 1 } },
              warnings: [warning],
            };
      };
    },
  };
  const reader: ReturnType<ReturnType<typeof prepareHumanFrameReader>> =
    prepareHumanFrameReader({ ...context, prop: (): IAutoMovieMotionHumanPropReader => prop }, {
      type: "between",
      a: { type: "site", entity: "handle", site: "left" },
      b: { type: "site", entity: "handle", site: "right" },
    })();
  assert.deepEqual(bound, []);
  for (const time of [0.25, 0.5, 0.25]) {
    const result: ReturnType<HumanFrameAtResult> = reader.atResult(time);
    assert.deepEqual(result.warnings?.map((item: IAutoMovieMotionError): string => item.axis), ["left", "right"]);
    if (time === 0.5) {
      assert.equal(result.success, false);
      assert.equal(result.value, null);
      assert.equal(result.errors.length, 1);
      assert.equal(result.errors[0], error);
    } else {
      assert.equal(result.success, true);
      assert.ok(vclose(result.value.position, { x: 2.25, y: 0, z: 0 }, 1e-12));
    }
  }
  const sampled: ReturnType<typeof reader.sampleResult> = reader.sampleResult(0.25);
  assert.equal(sampled.success, true);
  assert.ok(vclose(sampled.value.velocity, { x: 1, y: 0, z: 0 }, 1e-10));
  assert.deepEqual(sampled.warnings?.map((item: IAutoMovieMotionError): string => item.axis),
    ["left", "right", "left", "right", "left", "right"]);
  const failed: ReturnType<typeof reader.sampleResult> =
    reader.sampleResult(0.5 - AutoMovieEngineMotionFrame.STEP);
  assert.equal(failed.success, false);
  assert.equal(failed.value, null);
  assert.equal(failed.errors.length, 1);
  assert.equal(failed.errors[0], error);
  assert.equal(failed.warnings?.length, 6);
  assert.deepEqual(bound, ["left", "right"]);
});

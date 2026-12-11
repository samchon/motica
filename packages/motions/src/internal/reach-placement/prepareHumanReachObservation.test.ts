import { nclose } from "@automovie/config";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { ORIGIN } from "../reference-frames/ORIGIN";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareHumanReachObservation } from "./prepareHumanReachObservation";

type SiteReader = ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSiteResult"]>>;

test("an observed reach keeps its entry site and finding while the live site travels", async (): Promise<void> => {
  const offset: number = 3;
  const entrance: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"), {}, { offset },
  );
  let samples: number = 0;
  const prop: IAutoMovieMotionHumanPropReader = {
    prop: { subject: "slider", frame: ORIGIN, points: {} },
    frame: (): IAutoMovieRigidTransform => ORIGIN,
    prepareSiteResult(id: string): SiteReader {
      return (film: number): ReturnType<SiteReader> => {
        ++samples;
        const warning: IAutoMovieMotionError = toHumanMotionError({
          kind: "reach", axis: id, value: film,
          reason: "the slider is near its stop", fix: "shorten the stroke",
        }, film, undefined, "warning");
        return {
          success: true,
          value: { ...ORIGIN, position: { x: film, y: 0, z: 0 } },
          warnings: [warning],
        };
      };
    },
  };
  const context: IAutoMovieMotionHumanActionContext = {
    ...entrance, prop: (): IAutoMovieMotionHumanPropReader => prop,
  };
  const nominal: IAutoMovieMotionHumanActionContext = prepareHumanReachObservation(context, "slider");
  function bind(source: IAutoMovieMotionHumanActionContext): ReturnType<typeof AutoMovieMotionHumanFrame.prepareAtResult> {
    return AutoMovieMotionHumanFrame.prepareAtResult(source, {
      target: { type: "site", entity: "slider", site: "handle" },
    });
  }
  const read: ReturnType<typeof bind> = bind(nominal);
  assert.equal(samples, 0);
  for (const time of [1, 0, 0.25, 1]) {
    const result: ReturnType<typeof read> = read(time);
    assert.ok(result.success);
    assert.ok(nclose(result.value.position.x, offset));
    assert.ok(nclose(result.warnings![0]!.location!.filmTime!, offset));
  }
  assert.equal(samples, 1);
  const live: ReturnType<typeof read> = bind(context)(1);
  assert.ok(live.success && nclose(live.value.position.x, 4));
});

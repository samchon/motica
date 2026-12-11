import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanScene,
} from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { snowboardRide } from "./snowboardRide";

describe("snowboardRide", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const ride: IAutoMovieMotionHumanScene.ISnowboardRide = {
    on: "deck",
    duration: 2,
    edge: "leftEdge",
    edgeAt: 1,
    snow: 0,
  };

  test("excludes both ends of the ride before requesting the board", (): void => {
    for (const edgeAt of [0, 2]) {
      const result: ReturnType<typeof snowboardRide> = snowboardRide(
        motionActionContext(body, { ...ride, edgeAt }),
      );
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.equal(result.errors[0]!.axis, "edgeAt");
      assert.deepEqual(result.errors[0]!.feasible, {
        kind: "range", minimum: 0, maximum: 2, open: "both", unit: "s",
      });
    }
  });

  test("reports both absent bindings at entry and the absent edge at its cue", (): void => {
    const board: IAutoMovieMotionHumanProp = {
      subject: "deck",
      points: {},
      frame: {
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
    };
    const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanScene.ISnowboardRide> =
      motionActionContext(body, ride, { props: [board], offset: 3 });
    const result: ReturnType<typeof snowboardRide> = snowboardRide(context);
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.deepEqual(
      result.errors.map((finding: IAutoMovieMotionError): readonly [unknown, number | undefined] =>
        [finding.value, finding.location?.filmTime]),
      [["frontBinding", 3], ["rearBinding", 3], ["leftEdge", 4]],
    );
  });
});

import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPutDown,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { ORIGIN } from "../reference-frames/ORIGIN";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { preparePutDownTargetSeated } from "./preparePutDownTargetSeated";

test.each([["shelf", undefined], ["cup", "bottom"]] as const)(
  "reports the missing %s when binding the seated frame",
  async (missing: string, via: string | undefined): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const onto: NonNullable<IAutoMovieMotionHumanPutDown.IParams["onto"]> = {
      prop: "shelf", point: "top", ...(via === undefined ? {} : { via }),
    };
    const params: IAutoMovieMotionHumanPutDown.IParams = { prop: "cup", onto };
    const result: ReturnType<typeof preparePutDownTargetSeated> = preparePutDownTargetSeated(
      motionActionContext(body, params, { offset: 3 }), onto, ORIGIN.position,
    );
    assert.ok(!result.success);
    assert.equal(result.errors[0]!.value, missing);
    assert.equal(result.errors[0]!.location?.filmTime, 3);
  },
);

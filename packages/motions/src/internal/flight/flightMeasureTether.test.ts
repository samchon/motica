import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanFlightTethered,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { flightMeasureTether } from "./flightMeasureTether";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");
const ID = { x: 0, y: 0, z: 0, w: 1 } as const;

describe("flightMeasureTether", () => {
  test("measures taut and lowest instants for a valid cord and returns structured failure for invalid length", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const context = motionActionContext(body, {}, { at: { x: 0, y: 10, z: 0 } });
    const root = context.entry.posture.root;
    const anchor = {
      type: "world" as const,
      transform: { position: { x: root.x, y: root.y + 0.5, z: root.z }, rotation: ID },
    };

    const valid: IAutoMovieMotionHumanFlightTethered = requireMotionValue(
      flightMeasureTether(context, { anchor, length: 4, stiffness: 400 }),
    );
    assert.ok(valid.taut > 0);
    assert.ok(valid.lowest > valid.taut);

    const invalid: ReturnType<typeof flightMeasureTether> = flightMeasureTether(context, {
      anchor,
      length: -1,
      stiffness: 400,
    });
    assert.equal(invalid.value, null);
    assert.equal(readMotionFinding(invalid).kind, "parameter");
  });
});

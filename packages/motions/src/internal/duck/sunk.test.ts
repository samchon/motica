import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPreparedTrack,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import type { IKey } from "./IKey";
import { prepareDucked } from "./prepareDucked";
import { sunk } from "./sunk";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("sunk", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
  const entry = context.entry.posture;
  const ducked = prepareDucked(body, entry);
  const keys: readonly IKey[] = [
    { time: 1, posture: entry, duck: { share: 0, drop: 0 } },
    { time: 1.3, posture: ducked({ share: 1, drop: 0.1 }), duck: { share: 1, drop: 0.1 } },
    { time: 1.6, posture: entry, duck: { share: 0, drop: 0 } },
  ];

  test("prepares the root and both legs over the duck's window", () => {
    const tracks: IAutoMovieMotionHumanPreparedTrack[] =
      requireMotionValue(sunk(context, keys, { start: 1, end: 1.6 }));
    assert.deepEqual(
      tracks.map((track) => (track.type === "limb" ? track.limb : track.type)),
      ["root", "leftLeg", "rightLeg"],
    );
    for (const track of tracks) assert.deepEqual([track.start, track.end], [1, 1.6]);
  });
});

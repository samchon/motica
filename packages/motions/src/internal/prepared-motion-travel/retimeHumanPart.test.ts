import type {
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { prepareHumanJointTrack } from "../prepared-tracks/prepareHumanJointTrack";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { retimeHumanPart } from "./retimeHumanPart";

test("moves prepared track times and refuses scaling a gravity launch", (): void => {
  const joint: IAutoMovieMotionHumanPreparedJoint = prepareHumanJointTrack({
    start: 0,
    end: 1,
    bone: "head",
    blend: "add",
    angles: [{ type: "stop", time: 0, value: { x: 10, y: 0, z: 0 } }],
  });
  const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(retimeHumanPart(
    prepareHumanPart({
      tracks: [joint],
      events: [{ name: "hit", time: 0.5 }],
      cues: [{ entity: "bob", name: "flinch", time: 0.5 }],
      weapons: [
        {
          id: "fist",
          bone: "rightHand",
          tip: { x: 0, y: 0, z: 0 },
          tail: { x: 0, y: 0.1, z: 0 },
          radius: 0.05,
          start: 0.25,
          end: 0.75,
          speed: 6,
        },
      ],
    }),
    { offset: 1, scale: 2, sourceEnd: 1, targetEnd: 4 },
  ));
  assert.deepEqual(
    [
      part.tracks[0]!.start,
      part.tracks[0]!.end,
      part.events[0]!.time,
      part.cues[0]!.time,
      part.weapons[0]!.start,
      part.weapons[0]!.end,
      part.weapons[0]!.speed,
    ],
    [1, 3, 2, 2, 1.5, 2.5, 3],
    "mapped",
  );

  const throwing: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    launches: [
      {
        prop: "ball",
        time: 0.5,
        point: { x: 0, y: 1.5, z: 0 },
        velocity: { x: 0, y: 2, z: 5 },
      },
    ],
  });
  const refused: ReturnType<typeof retimeHumanPart> = retimeHumanPart(throwing, {
    offset: 0, scale: 2, sourceEnd: 1, targetEnd: 2,
  });
  assert.ok(!refused.success, "scaled launch");
  assert.equal(refused.value, null);
  assert.equal(refused.errors[0]!.axis, "scale");
  assert.equal(
    requireMotionValue(retimeHumanPart(throwing, { offset: 1, scale: 1, sourceEnd: 1, targetEnd: 2 }))
      .launches[0]!.time,
    1.5,
    "moved launch",
  );
});

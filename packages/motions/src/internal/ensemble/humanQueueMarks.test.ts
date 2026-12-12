import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import type { IMember } from "./human-queue-marks/IMember";
import { humanQueueMarks } from "./humanQueueMarks";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");

function rank(
  body: IAutoMovieMotionHumanBody,
  subject: string,
  z: number,
  x: number = 0,
  detail: IMember["detail"] = "full",
): IMember {
  return {
    subject,
    body,
    detail,
    place: { at: { x, y: 0, z }, yaw: 0 },
  };
}

describe("humanQueueMarks", () => {
  test("projects ordered queue members along the head-to-exit axis", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const marks = requireMotionValue(humanQueueMarks(
      [rank(body, "head", 0), rank(body, "second", -1.2), rank(body, "third", -2.5)],
      { exit: { x: 0, y: 0, z: 1.5 }, delay: 0.2 },
    ));
    assert.equal(marks.length, 3);
    assert.ok(nclose(marks[0]!, 0, 1e-12));
    assert.ok(nclose(marks[1]!, -1.2, 1e-12));
    assert.ok(nclose(marks[2]!, -2.5, 1e-12));
  });

  test("refuses empty queue, negative delay, coincident exit, off-line or non-full member, and overlapping spacing", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const exit = { x: 0, y: 0, z: 1.5 };

    const head: IMember = rank(body, "head", 0);
    for (const [expected, members, request] of [
      [["participant", "queue", ""], [], { exit }],
      [["parameter", "wait", ""], [head], { exit, delay: -0.1 }],
      [["parameter", "exit", "head"], [head], { exit: { x: 0, y: 0, z: 0 } }],
      [["participant", "queue", "off"], [head, rank(body, "off", -1.2, 0.5)], { exit }],
      [["participant", "queue", "close"], [head, rank(body, "close", -0.1)], { exit }],
    ] as const) {
      const finding = readMotionFinding(humanQueueMarks(members, request));
      assert.deepEqual([finding.kind, finding.path, finding.performer], expected);
    }
  });
});

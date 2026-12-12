import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieMotionHumanChain, AutoMovieMotionHumanPerformance, AutoMovieMotionHumanTerrain } from "../index";
import { assertTakeClean } from "../internal/test/motions/authoring/assertTakeClean";
import { terrainTraverseFixture } from "../internal/test/motions/authoring/terrainTraverseFixture";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";

/** Verify the placed surface follows every declared contact and passes the public film verdict. */
test("judges each placed terrain crossing at the film rate", async () => {
  const { ROWS, TERRAIN, expectFoot } = terrainTraverseFixture;
  assert.deepEqual(ROWS.map(({ label }) => label), [
    "uphill slope",
    "downhill ramp",
    "rough ground",
    "curb",
    "stepping stones",
    "authored ice slide",
  ]);
  const body = await humanFixtureBody("m-average");
  const { ballRight, ballLeft } = body.surfaces.sockets;
  for (const row of ROWS) {
    const { at, params, first, last } = terrainTraverseFixture.place(body, row);
    const subject: string = "walker";
    const prepared = AutoMovieMotionHumanPerformance.prepare({
      seed: "authored terrain",
      performers: [{ subject, body, at, yaw: 0, proficiency: { type: "level", level: "trained" } }],
      props: [TERRAIN],
      composition: AutoMovieMotionHumanChain.subject(subject).play({
        name: "traverseTerrain", anchor: "crossing", template: AutoMovieMotionHumanTerrain.traverse, params,
      }).node,
    });
    if (!prepared.success) assert.fail(row.label + ": " + JSON.stringify(prepared.errors));
    const take: AutoMovieMotionHumanPerformance = prepared.value;
    const segment = take.segments(subject)[0];
    assert.ok(segment);
    const read = take.bones(subject);
    expectFoot(row.label, "right", read(segment.offset + 0.625), ballRight, first);
    expectFoot(row.label, "left", read(segment.offset + 1.625), ballLeft, last);
    expectFoot(row.label, "right", read(segment.offset + 1), ballRight, first);
    assertTakeClean(row.label, take);
  }
});

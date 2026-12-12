import assert from "node:assert/strict";
import { test } from "vitest";
import { nclose } from "@automovie/config";

import { AutoMovieMotionHumanChain, AutoMovieMotionHumanDressing, AutoMovieMotionHumanPerformance } from "../index";
import { assertTakeClean } from "../internal/test/motions/authoring/assertTakeClean";
import { wardrobeFastenFixture } from "../internal/test/motions/authoring/wardrobeFastenFixture";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";

/** Judge visible contacts and retained hardware travel on each placed fastening. */
test("judges each button and zipper take at the film rate", async () => {
  const { FIXTURE, fixture, parameters, readyHand, rows } = wardrobeFastenFixture;
  assert.deepEqual(rows.map(({ name, direction, travel }) => [name, direction, travel]), [
    ["button", undefined, undefined],
    ["button", "open", undefined],
    ["zip", "open", undefined],
    ["zip", "close", undefined],
    ["zip", "open", 0.018],
  ]);
  const body = await humanFixtureBody("m-average");
  const subject: string = "actor";
  const performer = {
    subject, body, at: { x: 0, y: 0, z: 0 }, yaw: 0,
    proficiency: { type: "level", level: "trained" } as const,
  };
  const ready = AutoMovieMotionHumanChain.subject(subject).play({
    name: "readyFastener", template: readyHand, params: {},
  });
  const setup = AutoMovieMotionHumanPerformance.prepare({
    seed: "fasten-take", performers: [performer], composition: ready.node,
  });
  if (!setup.success) assert.fail(JSON.stringify(setup.errors));
  const approach = setup.value.pose(subject)(setup.value.end);
  for (const row of rows) {
    const label: string = row.name + " " + (row.direction ?? "close") + " to " + row.to;
    const prepared = AutoMovieMotionHumanPerformance.prepare({
      seed: "fasten-take", performers: [performer], props: [fixture(body, approach, row)],
      composition: ready.play({
        name: row.name, template: AutoMovieMotionHumanDressing.fasten, params: parameters(row),
      }).node,
    });
    if (!prepared.success) assert.fail(label + ": " + JSON.stringify(prepared.errors));
    const take: AutoMovieMotionHumanPerformance = prepared.value;
    const segment = take.segments(subject).find(({ name }) => name === row.name);
    assert.ok(segment, label);
    const { motion, offset } = segment;
    const stroke = motion.events.find(({ name }) => name === "stroke");
    const release = motion.events.find(({ name }) => name === "relax");
    assert.ok(stroke && release && nclose(take.end, offset + motion.end), label + " placed phase clock");
    const state = take.state(FIXTURE);
    assert.ok(
      nclose(state(offset + stroke.time).slider!, row.from) &&
      nclose(state(offset + release.time).slider!, row.to) &&
      nclose(state(take.end).slider!, row.to),
      label + " displayed slider endpoints and retained travel",
    );
    assertTakeClean(label, take);
  }
});

import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieIntentUntilEvent,
  IAutoMovieIntentUntilShare,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanSegment,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanExpression,
  AutoMovieMotionHumanGait,
  AutoMovieMotionHumanHandling,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanSeatedTransitions,
  AutoMovieMotionHumanVerdicts,
} from "../index";
import { pickUpBottle } from "../internal/test/motions/authoring/pickUpBottle";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

interface ICutCase {
  before: (chain: AutoMovieMotionHumanChain) => AutoMovieMotionHumanChain;
  until: IAutoMovieIntentUntilShare | IAutoMovieIntentUntilEvent;
  after: (chain: AutoMovieMotionHumanChain) => AutoMovieMotionHumanChain;
}

/**
 * @evidence contracts/development/testing.md#behavioral-verification Cuts placed actions into real runs, seating and pickup, and measures their displayed supports and physical verdicts.
 * @evidence contracts/development/testing.md#independent-expectations The authored cut shares and events set the join, and the midpoint of a whole gesture's displayed stroke must refuse the same destination.
 */
test("ordinary upper-body exits admit the requested actions at their legal cuts", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const performer: IAutoMovieMotionHumanPerformer = {
    subject: "actor",
    body,
    at: { x: 0, y: 0, z: 0 },
    yaw: 0,
    proficiency: { type: "level", level: "trained" },
  };
  const seed: string = "noncontact cut controls";
  const neutral = new AutoMovieMotionHumanPerformance({
    seed,
    performers: [performer],
    composition: { type: "sequence", parts: [] },
  });
  const shoulder = neutral.bones("actor")(0)[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
  const { bottle } = pickUpBottle(body, shoulder, 0.03, "bottle", "grip");
  const design = { seed, performers: [performer], props: [bottle] };
  const chain = (): AutoMovieMotionHumanChain => AutoMovieMotionHumanChain.subject("actor");
  const run = (from: AutoMovieMotionHumanChain): AutoMovieMotionHumanChain =>
    from.play({
      name: "run",
      anchor: "after",
      template: AutoMovieMotionHumanGait.run,
      params: { to: { x: 0, y: 0, z: 4 } },
    });
  const sit = (from: AutoMovieMotionHumanChain): AutoMovieMotionHumanChain =>
    from.play({
      name: "sit",
      anchor: "after",
      template: AutoMovieMotionHumanSeatedTransitions.sit,
      params: { seat: {
        at: { x: 0, y: body.measure.ankleHeight + body.measure.shank - body.measure.thighRadius,
          z: body.rest[AutoMovieEngineBoneIndex.leftFoot]!.z - 0.1 },
        yaw: 0,
        depth: 0.45,
      } },
    });
  const pickUp = (from: AutoMovieMotionHumanChain): AutoMovieMotionHumanChain =>
    from.play({
      name: "pickUp",
      anchor: "after",
      template: AutoMovieMotionHumanHandling.pickUp,
      params: { prop: "bottle", handle: "grip", hand: "right", lift: 0 },
    });
  const gesture = (from: AutoMovieMotionHumanChain): AutoMovieMotionHumanChain =>
    from.play({
      name: "gesture", anchor: "before", template: AutoMovieMotionHumanEveryday.gesture,
      params: { kind: "shrug", count: 1 },
    });
  const rows: readonly ICutCase[] = [
    {
      before: (from) => from.play({
        name: "look", anchor: "before", template: AutoMovieMotionHumanEveryday.look,
        params: { target: { kind: "point", frame: "world", at: { x: 0.2, y: 1.6, z: 4 } }, duration: 1 },
      }),
      until: { type: "share", ratio: 0.5 },
      after: run,
    },
    {
      before: (from) => from.play({
        name: "brace", anchor: "before", template: AutoMovieMotionHumanEveryday.brace,
        params: { hold: 2 },
      }),
      until: { type: "share", ratio: 0.5 },
      after: sit,
    },
    { before: gesture, until: { type: "event", event: "strokeEnd" }, after: pickUp },
    {
      before: (from) => from.play({
        name: "laugh", anchor: "before", template: AutoMovieMotionHumanExpression.laugh, params: {},
      }),
      until: { type: "event", event: "recover" },
      after: run,
    },
    {
      before: (from) => from.play({
        name: "cry", anchor: "before", template: AutoMovieMotionHumanExpression.cry, params: {},
      }),
      until: { type: "event", event: "release" },
      after: sit,
    },
  ];
  for (const row of rows) {
    const result = AutoMovieMotionHumanPerformance.prepare({
      ...design, composition: row.after(row.before(chain()).until(row.until)).node,
    });
    if (!result.success) assert.fail(JSON.stringify(result.errors));
    const take = result.value;
    const [from, next]: readonly IAutoMovieMotionHumanSegment[] = take.segments("actor");
    assert.ok(from !== undefined && next !== undefined);
    assert.equal(next.id, "after");
    assert.equal(from.id, "before");
    const cut: number = row.until.type === "share"
      ? from.offset + row.until.ratio * from.motion.end
      : requireMotionValue(take.time({ of: "before", event: row.until.event }));
    assert.equal(next.entryTime, cut);
    assert.ok(next.context.entry.feet.left.planted || next.context.entry.feet.right.planted);
    const findings = AutoMovieMotionHumanVerdicts.read(take).findings;
    assert.deepEqual(findings.filter(({ check }) =>
      ["turn", "skate", "floor", "balance"].includes(check)), [], `${from.name} to ${next.name}`);
  }

  const whole = AutoMovieMotionHumanPerformance.prepare({ ...design, composition: gesture(chain()).node });
  if (!whole.success) assert.fail(JSON.stringify(whole.errors));
  const gestureStart: number = requireMotionValue(whole.value.time({ of: "before", event: "strokeStart" }));
  const gestureEnd: number = requireMotionValue(whole.value.time({ of: "before", event: "strokeEnd" }));
  const motionEnd: number = whole.value.segments("actor")[0]!.motion.end;
  const cut = AutoMovieMotionHumanPerformance.prepare({
    ...design,
    composition: pickUp(gesture(chain()).until({
      type: "share", ratio: (gestureStart + gestureEnd) / (2 * motionEnd),
    })).node,
  });
  if (cut.success) assert.fail("a gesture's protected stroke admitted an intervening pickup");
  assert.ok(cut.errors.some(({ kind }) => kind === "cut"), JSON.stringify(cut.errors));
  assert.ok(cut.value.segments("actor").every(({ id }) => id !== "after"));
});

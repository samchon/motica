import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeBed } from "@automovie/archetypes";
import { nclose } from "@automovie/config";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPosture,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanFloor,
  AutoMovieMotionHumanObject,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";

describe("floor historical rows plan", () => {
  /** Read a required event at its action-relative second. */
  function cue(plan: IAutoMovieMotionHumanPrepared, name: string): number {
    const found = plan.events.find((event): boolean => event.name === name);
    assert.ok(found, name);
    return found.time;
  }

  /**
   * One knee or bear cycle keeps diagonal partners on the same gait beat.
   *
   * The knee row bears on the knees and the bear row keeps them clear. Each
   * crawl row admits one cycle and refuses zero.
   */
  test("One knee or bear cycle keeps diagonal partners on the same gait beat", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const one = motionActionContext(body, { count: 1 });
    const zero = motionActionContext(body, { count: 0 });
    const period: number = 1.2 * Math.sqrt(body.measure.hipHeight / 0.93);
    for (const [label, prepare, exit] of [
      ["knees", AutoMovieMotionHumanFloor.crawl, "kneeling"],
      ["bear", AutoMovieMotionHumanFloor.bearCrawl, "crouched"],
    ] as const) {
      const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(prepare(one));
      const down: number = cue(plan, "down");
      assert.equal(plan.decisive, "down", label);
      assert.equal(plan.ends?.kind, exit, label);
      assert.ok(nclose(cue(plan, "leftHandLiftoff1"), down), label);
      assert.ok(nclose(cue(plan, "rightKneeLiftoff1"), down), label);
      assert.ok(nclose(cue(plan, "rightHandLiftoff1"), down + period / 2), label);
      assert.ok(nclose(cue(plan, "leftKneeLiftoff1"), down + period / 2), label);
      assert.ok(
        nclose(cue(plan, "leftHandTouchdown1"), down + 0.4 * period),
        label,
      );
      assert.equal(
        plan.contacts.some(({ region }) => region === "kneeLeft"),
        label === "knees",
        label,
      );
      assert.ok(
        !plan.events.some(({ name }) => name === "leftHandLiftoff2"),
        label,
      );
      const refused = prepare(zero);
      assert.equal(refused.success, false);
      assert.equal(refused.value, null);
      assert.equal(refused.errors[0]?.kind, "parameter");
      assert.equal(refused.errors[0]?.axis, "count");
    }
  });

  /** An inchworm reaches a plank, folds and rises in that order, and refuses zero cycles. */
  test("An inchworm reaches a plank, folds and rises in that order", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const one = motionActionContext(body, { count: 1 });
    const zero = motionActionContext(body, { count: 0 });
    const inchworm: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanFloor.inchworm(one));
    assert.equal(inchworm.ends?.kind, "standing");
    assert.ok(cue(inchworm, "down") < cue(inchworm, "plank1"));
    assert.ok(cue(inchworm, "plank1") < cue(inchworm, "folded1"));
    assert.ok(cue(inchworm, "folded1") < cue(inchworm, "standing"));
    assert.ok(!inchworm.events.some(({ name }) => name === "plank2"));
    const refused = AutoMovieMotionHumanFloor.inchworm(zero);
    assert.equal(refused.success, false);
    assert.equal(refused.value, null);
    assert.equal(refused.errors[0]?.kind, "parameter");
    assert.equal(refused.errors[0]?.axis, "count");
  });

  /** The four resting floor rows keep their three-second hold and terminal base. */
  test("The four resting floor rows keep their three-second hold and terminal base", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const rest = motionActionContext(body, {}, { seed: "floor-rows" });
    for (const [prepare, arrival, exit] of [
      [AutoMovieMotionHumanFloor.lieStill, "supine", "lying"],
      [AutoMovieMotionHumanFloor.sitOnFloor, "seated", "seated"],
      [AutoMovieMotionHumanFloor.sitCrossLegged, "seated", "seated"],
      [AutoMovieMotionHumanFloor.sitSideways, "seated", "seated"],
    ] as const) {
      const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(prepare(rest));
      const settled: number = cue(plan, "settled");
      assert.equal(plan.ends?.kind, exit);
      assert.ok(nclose(cue(plan, arrival), settled));
      assert.ok(nclose(plan.end - settled, 3));
      assert.deepEqual(plan.interrupts.crawl?.[0]?.window, {
        start: "settled",
        end: 1,
      });
    }
  });

  test("Rising from a crossed floor seat gains foot support before the seat lifts", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const seated: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanFloor.sitCrossLegged(motionActionContext(body, {})));
    const down = seated.tracks.find(
      (track): track is IAutoMovieMotionHumanPreparedPosture => track.type === "posture" && !track.over,
    );
    assert.ok(down !== undefined && seated.ends?.kind === "seated");
    const entry = down.read(seated.end);
    const context = motionActionContext(body, {}, {
      posture: entry,
      base: seated.ends,
      supports: seated.contacts.filter(({ end }) => end === 1),
    });
    const plan = requireMotionValue(AutoMovieMotionHumanFloor.getUp(context));
    const up = plan.tracks.find(
      (track): track is IAutoMovieMotionHumanPreparedPosture => track.type === "posture" && !track.over,
    );
    assert.ok(up !== undefined && plan.ends?.kind === "standing");
    assert.ok(up.read(plan.end).root.y > entry.root.y);
    const loading: number = cue(plan, "seated") / plan.end;
    for (const part of ["seat", "leftFoot", "rightFoot"] as const)
      assert.ok(plan.contacts.some((contact) =>
        contact.part === part && contact.support.kind === "ground" &&
        contact.start <= loading && loading <= contact.end,
      ), part);

    assert.ok(((error) => error.axis === "base")(readMotionFinding(AutoMovieMotionHumanFloor.getUp({
      ...context,
      entry: {
        ...context.entry,
        supports: [{ part: "seat", kind: "seat", support: { kind: "prop", subject: "chair" } }],
      },
    }))));
  });

  test("A raised-surface rise cannot start from standing or a different bed", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const bed = AutoMovieMotionHumanObject.prop(
      "bed",
      requireArchetypeFixture(AutoMovieArchetypeBed.create({ kind: "single" })),
      { at: { x: 0, y: 0, z: 0 }, yaw: 0 },
    );
    const context = motionActionContext(
      body,
      { prop: "bed", edge: "rightSide", rise: true },
      { props: [bed] },
    );
    const refusal = (result: ReturnType<typeof AutoMovieMotionHumanFloor.lieOnSurface>): void => {
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
      assert.deepEqual([finding.kind, finding.axis], ["base", "surface"]);
    };
    refusal(AutoMovieMotionHumanFloor.lieOnSurface(context));
    refusal(AutoMovieMotionHumanFloor.lieOnSurface({
      ...context,
      entry: {
        ...context.entry,
        base: { kind: "lying" },
        supports: [{ part: "back", kind: "lie", support: { kind: "prop", subject: "other", point: "surface" } }],
      },
    }));
  });

  /** The two roll rows use the same cuts and travel in opposite directions. */
  test("The two roll rows use the same cuts and travel in opposite directions", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const rest = motionActionContext(body, {}, { seed: "floor-rows" });
    for (const [prepare, direction] of [
      [AutoMovieMotionHumanFloor.forwardRoll, 1],
      [AutoMovieMotionHumanFloor.backwardRoll, -1],
    ] as const) {
      const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(prepare(rest));
      const track: IAutoMovieMotionHumanPreparedPosture | undefined =
        plan.tracks.find(
          (part): part is IAutoMovieMotionHumanPreparedPosture =>
            part.type === "posture" && !part.over,
        );
      assert.ok(track);
      assert.equal(plan.ends?.kind, "standing");
      assert.ok(
        direction * (track.read(cue(plan, "risen")).root.z - track.read(0).root.z) > 0,
      );
      assert.deepEqual(plan.interrupts.any?.[0]?.window, {
        start: "risen",
        end: 1,
      });
    }
  });

  /**
   * Chest-up travel just beyond one stride takes two cycles, and diagonal
   * partners bear together on the same clock.
   */
  test("Chest-up travel just beyond one stride takes two cycles", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const crabContext = motionActionContext(body, {
      to: { x: 0, y: 0, z: 0.16 * body.measure.stature },
    });
    const oneStride: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanFloor.crabWalk(crabContext));
    const crab: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanFloor.crabWalk(
      {
        ...crabContext,
        params: {
          to: { ...crabContext.params.to, z: 0.2 * body.measure.stature },
        },
      },
    ));
    const settled: number = cue(crab, "settled");
    const arrived: number = cue(crab, "arrived");
    assert.ok(nclose(settled, cue(oneStride, "settled")));
    assert.ok(nclose(arrived - settled, 2 * (oneStride.end - settled)));
    assert.ok(nclose(arrived, crab.end));
    const hand = crab.contacts.filter(
      ({ part, kind }) => part === "rightHand" && kind === "plant",
    );
    const foot = crab.contacts.filter(
      ({ part, kind }) => part === "leftFoot" && kind === "plant",
    );
    assert.equal(hand.length, 2);
    assert.equal(foot.length, hand.length);
    assert.ok(hand.every(({ start, end }, i) =>
      nclose(start, foot[i]!.start) && nclose(end, foot[i]!.end),
    ));
  });
});

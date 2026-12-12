import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { vclose } from "@automovie/config";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBend,
  IAutoMovieMotionHumanVariation,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanVerdicts,
} from "../../index";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { REVERSED } from "./REVERSED";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { rest } from "./rest";
import { restGoal } from "./restGoal";
import { TOWARD_MINUS_X } from "./TOWARD_MINUS_X";

describe("restGoal", () => {
  const crossed: Record<AutoMovieHumanSide, IAutoMovieMotionHumanBend.ICrossedArm> = {
    left: {
      palm: { type: "site", site: "upperArmRight" },
      elbow: {
        type: "world",
        transform: { position: { x: -0.18, y: 1.12, z: 0.16 }, rotation: REVERSED },
      },
    },
    right: {
      palm: { type: "site", site: "upperArmLeft" },
      elbow: {
        type: "world",
        transform: { position: { x: 0.18, y: 1.14, z: 0.18 }, rotation: REVERSED },
      },
    },
  };

  test("leaves a side hand unclaimed and routes pocket, clasp, and behind-head places", () => {
    assert.equal(restGoal("left", "side", "side", 0, undefined), undefined);
    assert.deepEqual(restGoal("right", "pocket", "side", 0, undefined), {
      effector: { type: "hand", side: "right", surface: "palm" },
      target: { type: "site", site: "pocketFrontRight" },
    });
    assert.deepEqual(restGoal("left", "claspedFront", "claspedFront", 0, undefined), {
      effector: { type: "hand", side: "left", surface: "palm" },
      target: { type: "place", name: "clasp", side: "left" },
      align: "contact",
    });
    assert.deepEqual(restGoal("right", "behindHead", "side", 0, undefined), {
      effector: { type: "hand", side: "right", surface: "palm" },
      target: { type: "place", name: "behindHead", side: "right" },
      align: "contact",
    });
  });

  test("lays the akimbo palms on the hip regions, fingers forward and turned down by the drop", () => {
    // The right region's +X is up and the left's down, the two mirroring
    // each other, so a hand turned down carries its fingers to -X on the
    // right and to +X on the left.
    for (const [side, site, down] of [["left", "hipLeft", 1], ["right", "hipRight", -1]] as const) {
      const goal = restGoal(side, "hip", "hip", 25, undefined)!;
      assert.deepEqual(goal.effector, { type: "hand", side, surface: "palm" });
      assert.deepEqual(goal.target, { type: "site", site });
      assert.equal(goal.align, "contact");
      const fingers = AutoMovieEngineQuaternion.rotateVector(goal.offset!.rotation, { x: 0, y: 0, z: 1 });
      assert.ok(vclose(fingers, { x: down * Math.sin((25 * Math.PI) / 180), y: 0, z: Math.cos((25 * Math.PI) / 180) }, 1e-9), `${side} fingers ${JSON.stringify(fingers)}`);
    }
  });

  // Each akimbo hand draws its own turn, the habit shared by both hands: the
  // two hands differ, another take sets them otherwise, and every draw stays
  // within the 11 to 39 degree envelope.
  test("draws each akimbo hand's turn for the performer and the take", async () => {
    const body = await humanFixtureBody("m-average");
    function drops(seed: string): number[] {
      const plan: NonNullable<ReturnType<typeof rest>["value"]> = requireMotionValue(rest(motionActionContext(body, { left: "hip", right: "hip", hold: 1.2 }, { seed })));
      return plan.variations.filter(({ key }: IAutoMovieMotionHumanVariation.IUse): boolean => key === "rest.hip.drop").map(({ value }: IAutoMovieMotionHumanVariation.IUse): number => value);
    }
    const a: number[] = drops("akimbo-a");
    const b: number[] = drops("akimbo-b");
    assert.equal(a.length, 2);
    assert.deepEqual(drops("akimbo-a"), a);
    assert.notEqual(a[0], a[1]);
    assert.notDeepEqual(a, b);
    for (const drop of [...a, ...b]) assert.ok(drop >= 25 * (1 - 0.2 * 2 * Math.SQRT2) && drop <= 25 * (1 + 0.2 * 2 * Math.SQRT2), `drop ${drop}`);
    assert.ok(!requireMotionValue(rest(motionActionContext(body, { left: "pocket", right: "pocket", hold: 1.2 }))).variations.some(({ key }: IAutoMovieMotionHumanVariation.IUse): boolean => key === "rest.hip.drop"), "a hand off the hip draws no turn");
  });

  // Laid unturned along the crest, the average man's thumb base sank 10.6 mm
  // into the pelvis, past the skin's 10 mm, for the whole hold.
  for (const name of ["m-average", "f-small"] as const)
    test(`keeps every akimbo hand within the skin over its approach and hold, ${name}`, async () => {
      const body = await humanFixtureBody(name);
      for (const seed of ["akimbo-a", "akimbo-b", "akimbo-c"]) {
        const performance: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance({
          seed,
          performers: [{ subject: "a", body, at: { x: 0, y: 0, z: 0 }, yaw: 0, proficiency: { type: "level", level: "trained" } }],
          props: [],
          composition: AutoMovieMotionHumanChain.subject("a").play({ name: "rest", template: rest, params: { left: "hip", right: "hip", hold: 1.2 } }).node,
        });
        const report = AutoMovieMotionHumanVerdicts.read(performance, 24);
        assert.ok(report.clean, `${seed}: ${AutoMovieMotionHumanVerdicts.describe(report)}`);
      }
    });

  // The bake refused a wave entered from this rest: the next arm trajectory
  // read the akimbo hand inside the hips at its first instant. A hand laid on
  // the hip must lie on it, so the following action can start from it.
  for (const name of ["m-average", "f-small"] as const)
    test(`lays an akimbo hand on the hip so a wave can start from it, ${name}`, async () => {
      const body = await humanFixtureBody(name);
      const chain = AutoMovieMotionHumanChain.subject("a")
        .play({ name: "rest", template: rest, params: { left: "hip", right: "hip", hold: 1.2 } })
        .play({ name: "gesture", template: AutoMovieMotionHumanEveryday.gesture, params: { kind: "wave" } });
      const performance: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance({
        seed: "akimbo-then-wave",
        performers: [{ subject: "a", body, at: { x: 0, y: 0, z: 0 }, yaw: 0, proficiency: { type: "level", level: "trained" } }],
        props: [],
        composition: chain.node,
      });
      assert.deepEqual(
        performance.segments("a").map(({ name: action }) => action),
        ["rest", "gesture"],
      );
    });

  test("distinguishes parade rest, crossed arms, solo vs stacked chin rest, and opposite elbow support", () => {
    const leftParade = restGoal("left", "claspedBehind", "claspedBehind", 0, undefined)!;
    const rightParade = restGoal("right", "claspedBehind", "claspedBehind", 0, undefined)!;
    assert.deepEqual(leftParade.effector, { type: "hand", side: "left", surface: "handBack" });
    assert.deepEqual(leftParade.target, { type: "site", site: "lowerBack" });
    assert.deepEqual(leftParade.offset?.rotation, TOWARD_MINUS_X);
    assert.deepEqual(rightParade.target, { type: "site", site: "palmLeft" });
    assert.deepEqual(rightParade.offset?.rotation, REVERSED);

    const crossedLeft = restGoal("left", "crossed", "crossed", 0, crossed)!;
    assert.deepEqual(crossedLeft.target, crossed.left.palm);

    const soloChin = restGoal("right", "chinRest", "elbowSupport", 0, undefined)!;
    const stackedChin = restGoal("right", "chinRest", "chinRest", 0, undefined)!;
    assert.deepEqual(soloChin.effector, { type: "hand", side: "right", surface: "fist" });
    assert.deepEqual(soloChin.target, { type: "site", site: "chin" });
    assert.deepEqual(stackedChin.target, { type: "place", name: "chinOnFists", side: "right" });

    const supportLeft = restGoal("left", "elbowSupport", "chinRest", 0, undefined)!;
    assert.deepEqual(supportLeft.target, { type: "site", site: "elbowRight" });
  });
});

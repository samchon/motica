import { AutoMovieArchetypeDoor } from "@automovie/archetypes";
import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanOperate,
  IAutoMovieMotionHumanOperateMechanismHinge,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanVariation,
} from "@automovie/interface";

import { AutoMovieMotionHumanAffordance } from "../../affordance/AutoMovieMotionHumanAffordance";
import { AutoMovieMotionHumanObject } from "../../perform/AutoMovieMotionHumanObject";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { requireArchetypeFixture } from "../test/requireArchetypeFixture";

import { affordanceOperate } from "./affordanceOperate";

describe("affordanceOperate", () => {
  // A wall button ahead of the right shoulder, within the standing arm.
  async function press(seed: string, p: number, styleSeed?: string): Promise<IAutoMovieMotionHumanPrepared> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const params: IAutoMovieMotionHumanOperate.IParams = {
      kind: {
        kind: "button",
        at: {
          kind: "point",
          at: {
            x: -body.measure.shoulderHalfWidth,
            y: body.measure.shoulderHeight - 0.1,
            z: 0.45 * (body.measure.upperArm + body.measure.forearm),
          },
          frame: "world",
        },
      },
    };
    return requireMotionValue(affordanceOperate({
      ...motionActionContext<IAutoMovieMotionHumanOperate.IParams>(body, params, { seed }),
      skill: motionActionContext.skill(p, seed),
      ...(styleSeed === undefined ? {} : { styleSeed }),
    }));
  }

  function value(motion: IAutoMovieMotionHumanPrepared, key: string, nth: number = 0): number {
    const uses: IAutoMovieMotionHumanVariation.IUse[] = motion.variations.filter(
      (u: IAutoMovieMotionHumanVariation.IUse): boolean => u.key === key,
    );
    assert.ok(uses[nth] !== undefined, `${key} #${nth} is reported`);
    return uses[nth]!.value;
  }

  function relative(xs: readonly number[]): number {
    const mean: number = xs.reduce((a: number, b: number): number => a + b, 0) / xs.length;
    const variance: number =
      xs.reduce((sum: number, x: number): number => sum + (x - mean) ** 2, 0) / (xs.length - 1);
    return Math.sqrt(variance) / mean;
  }

  test("replays the same operation for the same seed and skill", async () => {
    const a: IAutoMovieMotionHumanPrepared = await press("take", 2 / 3);
    const b: IAutoMovieMotionHumanPrepared = await press("take", 2 / 3);
    assert.deepEqual(a.variations, b.variations);
    assert.equal(a.end, b.end);
  });

  test("times the operation differently under another take seed", async () => {
    const a: IAutoMovieMotionHumanPrepared = await press("take-a", 2 / 3);
    const b: IAutoMovieMotionHumanPrepared = await press("take-b", 2 / 3);
    assert.notEqual(value(a, "operate.rate"), value(b, "operate.rate"));
    assert.notEqual(value(a, "operate.dwell"), value(b, "operate.dwell"));
    assert.notEqual(a.end, b.end);
  });

  test("times the operation differently for another character in the same take", async () => {
    const a: IAutoMovieMotionHumanPrepared = await press("take", 2 / 3, "persona-a");
    const b: IAutoMovieMotionHumanPrepared = await press("take", 2 / 3, "persona-b");
    assert.notEqual(value(a, "operate.rate"), value(b, "operate.rate"));
    assert.notEqual(a.end, b.end);
  });

  test("operates with the dominant hand when the author names none", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const params: IAutoMovieMotionHumanOperate.IParams = {
      kind: {
        kind: "button",
        at: {
          kind: "point",
          at: { x: 0, y: body.measure.shoulderHeight - 0.1, z: 0.45 * (body.measure.upperArm + body.measure.forearm) },
          frame: "world",
        },
      },
    };
    // The arms the operation drives, as its posture tracks declare them: an
    // arm only hung or swung is left out of `driven`.
    function arms(hand: "left" | "right"): string[] {
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(affordanceOperate({
        ...motionActionContext<IAutoMovieMotionHumanOperate.IParams>(body, params, { seed: "take" }),
        dominance: { hand, foot: hand },
      }));
      return [
        ...new Set(
          motion.tracks.flatMap((t) =>
            t.type === "posture"
              ? t.driven.filter((c): boolean => c === "leftArm" || c === "rightArm")
              : [],
          ),
        ),
      ];
    }
    assert.deepEqual(arms("left"), ["leftArm"]);
    assert.deepEqual(arms("right"), ["rightArm"]);
  });

  test("dwells longer and scatters more for a novice than an elite", async () => {
    const novice: IAutoMovieMotionHumanPrepared[] = [];
    const elite: IAutoMovieMotionHumanPrepared[] = [];
    for (let i: number = 0; i < 16; ++i) {
      novice.push(await press(`spread-${i}`, 0));
      elite.push(await press(`spread-${i}`, 1));
    }
    function spread(motions: IAutoMovieMotionHumanPrepared[], key: string): number {
      return relative(motions.map((m: IAutoMovieMotionHumanPrepared): number => value(m, key)));
    }
    for (const key of ["operate.rate", "operate.dwell"])
      assert.ok(spread(novice, key) > spread(elite, key), `${key}: ${spread(novice, key)} vs ${spread(elite, key)}`);
    const mean = (ms: IAutoMovieMotionHumanPrepared[]): number =>
      ms.reduce((sum: number, m: IAutoMovieMotionHumanPrepared): number => sum + m.end, 0) / ms.length;
    assert.ok(mean(novice) > mean(elite), `novice ${mean(novice)} s, elite ${mean(elite)} s`);
  });

  /**
   * A loaded operation retimes the leaf and contact together.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Identifies the force-limited stroke and its breakaway refusal.
   * @evidence contracts/development/testing.md#behavioral-verification Plans the same native hinge with different inertia, friction and tempo, and checks the driven joint and hand contact.
   * @evidence contracts/development/testing.md#independent-expectations At fixed net torque, doubling inertia halves acceleration and multiplies the rest-to-rest duration by the square root of two. A faster requested tempo cannot defeat the force limit.
   */
  test("retimes the loaded hinge and refuses a pull below breakaway", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const door = requireArchetypeFixture(AutoMovieArchetypeDoor.create({ mass: 45, force: 22.2 }));
    const handle = door.affordance("pull").frame.translation;
    const prop = AutoMovieMotionHumanObject.prop("door", door, {
      type: "rigid",
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      fixed: true,
    });
    const load: IAutoMovieMotionHumanOperateMechanismHinge.ILoad = {
      ...requireArchetypeFixture(AutoMovieArchetypeDoor.hingeResistance(door)),
      maxForce: 35,
    };
    function prepare(
      applied: IAutoMovieMotionHumanOperateMechanismHinge.ILoad,
      tempo: number = 1,
    ): ReturnType<typeof AutoMovieMotionHumanAffordance.operate> {
      return AutoMovieMotionHumanAffordance.operate(
        motionActionContext<IAutoMovieMotionHumanOperate.IParams>(
          body,
          {
            hand: "right",
            kind: {
              kind: "hinge",
              at: { kind: "prop", subject: "door", point: "pull" },
              swing: 20,
              load: applied,
            },
          },
          {
            at: { x: handle.x - 0.17, y: 0, z: handle.z + 0.37 },
            yaw: 180,
            props: [prop],
            tempo,
          },
        ),
      );
    }
    function time(motion: IAutoMovieMotionHumanPrepared, name: string): number {
      return motion.events.find((event) => event.name === name)!.time;
    }
    function stroke(motion: IAutoMovieMotionHumanPrepared): number {
      return time(motion, "strokeEnd") - time(motion, "strokeStart");
    }
    const open = prepare(load);
    assert.ok(open.success);
    const loaded: IAutoMovieMotionHumanPrepared = open.value;
    const lighter = prepare({ ...load, frictionTorque: 0 });
    assert.ok(lighter.success);
    assert(stroke(lighter.value) < stroke(loaded));
    const heavier = prepare({ ...load, inertia: 2 * load.inertia }, 0.5);
    assert.ok(heavier.success);
    assert(nclose(stroke(heavier.value), Math.SQRT2 * stroke(loaded)));
    assert.equal(loaded.drives[0]!.articulation, "hinge");
    const middle: number = (time(loaded, "strokeStart") + time(loaded, "strokeEnd")) / (2 * loaded.end);
    assert(loaded.contacts.some(({ start, end, kind, support }) =>
      start <= middle && middle < end && kind === "grip" &&
      support.kind === "prop" && support.subject === "door"));
    const limited = prepare({ ...load, maxForce: 22 });
    assert.ok(!limited.success && limited.value === null);
    assert.equal(limited.errors[0]?.axis, "kind.load.maxForce");
  });
});

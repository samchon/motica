import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import { AutoMovieArchetypeHandgun } from "@automovie/archetypes";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionTarget,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanFirearm,
  AutoMovieMotionHumanHandling,
  AutoMovieMotionHumanObject,
} from "../index";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";

/** Seconds of agreement between an authored and a planned instant. */
const SECONDS: number = 1e-6;

/** The mark's world point: eye height, 10 m down the range. */
const MARK: IAutoMovieVector3 = { x: 0, y: 1.5, z: 10 };

/** The mark as a target. */
const DOWNRANGE: IAutoMovieMotionTarget = { kind: "point", at: MARK, frame: "world" };

/** The seconds of the named cue, or -1 when the plan lacks it. */
function at(plan: IAutoMovieMotionHumanPrepared, name: string): number {
  return plan.events.find((event) => event.name === name)?.time ?? -1;
}

/** A standing shooter with a compact handgun already in the right hand. */
async function shooter<P extends object>(
  params: P,
): Promise<IAutoMovieMotionHumanActionContext<P>> {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const gun: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
    "gun",
    requireArchetypeFixture(AutoMovieArchetypeHandgun.create({ frame: "compact" })),
    { at: { x: 0.25, y: 0.9, z: 0.2 }, yaw: 0, fixed: false },
  );
  return motionActionContext(body, params, {
    props: [gun],
    holds: { right: gun.subject },
    carried: {
      right: {
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
    },
  });
}

/** A plan's world bones at an action second. */
function sampler(
  context: IAutoMovieMotionHumanActionContext,
  plan: IAutoMovieMotionHumanPrepared,
): (t: number) => IAutoMovieResolvedBones {
  const read = AutoMovieMotionHumanEvaluator.prepareRead(context.body, plan);
  const display = motionActionContext.prepareDisplay(context.body);
  return (t: number) => display(read(t, [], undefined, context.entry.posture)).bones;
}

/** A bone's world joint, copied out of the reused pose. */
function joint(bones: IAutoMovieResolvedBones, bone: AutoMovieHumanoidBone): IAutoMovieVector3 {
  const { x, y, z } = bones[AutoMovieEngineBoneIndex[bone]]!.worldPosition;
  return { x, y, z };
}

/** The distance between two points. */
function distance(a: IAutoMovieVector3, b: IAutoMovieVector3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

/** How far a point lies along, and off, the ray from one point toward another. */
function onRay(
  p: IAutoMovieVector3,
  from: IAutoMovieVector3,
  toward: IAutoMovieVector3,
): { along: number; off: number } {
  const length: number = distance(from, toward);
  const u: IAutoMovieVector3 = {
    x: (toward.x - from.x) / length,
    y: (toward.y - from.y) / length,
    z: (toward.z - from.z) / length,
  };
  const d: IAutoMovieVector3 = { x: p.x - from.x, y: p.y - from.y, z: p.z - from.z };
  const along: number = d.x * u.x + d.y * u.y + d.z * u.z;
  return {
    along,
    off: Math.hypot(d.x - along * u.x, d.y - along * u.y, d.z - along * u.z),
  };
}

/**
 * Pin the handgun templates' clocks, the carriages they reach and the hands
 * they leave free.
 *
 * Scenarios:
 *
 * 1. Aiming down the range reaches the line of aim at `presented`, 0.7 s in,
 *    and holds it for the default second; the head and the other arm stay
 *    free. Mid-hold the shooting wrist lies on the line from the eye to the
 *    mark, within a gun's height of it, at a forearm's length or more out.
 * 2. High and low ready keep the same clock with an authored hold. The low
 *    ready wrist sits more than 0.35 m below the eye, below the high ready
 *    wrist, which is below the eye.
 * 3. A shot breaks at 0.1 s, the muzzle rises to 0.17 s and returns by
 *    0.42 s: the hand holding the gun pitches up more than 3 degrees from
 *    `break` to `risen`, and by the end the wrist is back within 0.02 m and
 *    the hand within 2 degrees of their place at `break`.
 * 4. A surrender reaches the head at `surrendered`, 0.8 s in, and holds
 *    two seconds with both arms claimed; mid-hold both wrists are within
 *    0.25 m of the head joint and above the shoulders.
 * 5. Entered with the gun already in the right hand, as a draw leaves it,
 *    present and fire each grip that gun with the right hand from start to
 *    end, carrying it, and leave it held after the act, so the hand that
 *    holds the gun may lay it.
 * 6. A negative hold refuses on `hold`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names each cue the firearm rows publish, the carriages, the shot's phases, the sampled pose outcomes and the refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the public present, fire and surrender templates for a stored body holding a produced handgun, inspects the cue times and yielded channels, and samples the prepared posture at the cues.
 * @evidence contracts/development/testing.md#independent-expectations The cue times are the running sums of the authored phase seconds. The pose bounds come from the mark's own point, the displayed eye, head and shoulder joints and the body's forearm length, not from the template's offsets.
 */
describe("firearm template plan", () => {
  test("Aiming lays the gun on the line to the mark at 0.7 s and holds a second", async () => {
    const context = await shooter({ gun: "gun", target: DOWNRANGE });
    const aim: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanFirearm.present(context));
    assert.ok(nclose(at(aim, "presented"), 0.7, SECONDS) && nclose(aim.end, 1.7, SECONDS), "presented at 0.7 s, held to 1.7 s");
    assert.deepStrictEqual(aim.yields, ["head", "leftArm", "leftHand"], "the head and the support arm stay free");
    const entry: IAutoMovieResolvedBones = motionActionContext.prepareDisplay(context.body)(context.entry.posture).bones;
    const forearm: number = distance(joint(entry, "rightLowerArm"), joint(entry, "rightHand"));
    const bones: IAutoMovieResolvedBones = sampler(context, aim)(1.2);
    const { along, off } = onRay(joint(bones, "rightHand"), joint(bones, "rightEye"), MARK);
    assert.ok(off < 0.15, `the wrist lies ${off.toFixed(3)} m off the line of aim`);
    assert.ok(along > forearm, `the wrist is ${along.toFixed(3)} m out along the line`);
  });

  test("Ready carriages keep the clock and hold the gun below the line", async () => {
    const wrists: Record<"highReady" | "lowReady", number> = { highReady: 0, lowReady: 0 };
    for (const carriage of ["highReady", "lowReady"] as const) {
      const context = await shooter({ gun: "gun", target: DOWNRANGE, carriage, hold: 0.5 });
      const ready: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanFirearm.present(context));
      assert.ok(nclose(at(ready, "presented"), 0.7, SECONDS) && nclose(ready.end, 1.2, SECONDS), `${carriage} reached at 0.7 s and held 0.5 s`);
      const bones: IAutoMovieResolvedBones = sampler(context, ready)(0.95);
      wrists[carriage] = joint(bones, "rightEye").y - joint(bones, "rightHand").y;
    }
    assert.ok(wrists.lowReady > 0.35, `the low ready wrist is ${wrists.lowReady.toFixed(3)} m below the eye`);
    assert.ok(wrists.highReady > 0 && wrists.highReady < wrists.lowReady, "the high ready wrist is below the eye and above the low ready one");
  });

  test("A shot breaks, rises and returns", async () => {
    const context = await shooter({ gun: "gun", target: DOWNRANGE });
    const shot: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanFirearm.fire(context));
    assert.ok(nclose(at(shot, "break"), 0.1, SECONDS) &&
        nclose(at(shot, "risen"), 0.17, SECONDS) &&
        nclose(shot.end, 0.42, SECONDS), "break at 0.1 s, risen at 0.17 s, back by 0.42 s");
    const sample = sampler(context, shot);
    /** The elevation of the hand, which holds the gun rigidly, from the wrist to the middle knuckle. */
    const pitch = (t: number): number => {
      const bones: IAutoMovieResolvedBones = sample(t);
      const wrist: IAutoMovieVector3 = joint(bones, "rightHand");
      const knuckle: IAutoMovieVector3 = joint(bones, "rightMiddleProximal");
      return Math.asin((knuckle.y - wrist.y) / distance(knuckle, wrist));
    };
    const rise: number = ((pitch(0.17) - pitch(0.1)) * 180) / Math.PI;
    assert.ok(rise > 3, `the hand and the gun in it pitch up ${rise.toFixed(1)} degrees at the rise, from ${((pitch(0.1) * 180) / Math.PI).toFixed(1)}`);
    const broke: IAutoMovieVector3 = joint(sample(0.1), "rightHand");
    const back: IAutoMovieVector3 = joint(sample(0.42), "rightHand");
    assert.ok(distance(broke, back) < 0.02, "the wrist returns to its place at the break");
    assert.ok(nclose(pitch(0.42), pitch(0.1), (2 * Math.PI) / 180), "the hand returns to its pitch at the break");
  });

  test("A surrender lays both hands on the head and holds", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {});
    const surrender: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanFirearm.surrender(context));
    assert.ok(nclose(at(surrender, "surrendered"), 0.8, SECONDS) && nclose(surrender.end, 2.8, SECONDS), "hands on the head at 0.8 s, held to 2.8 s");
    assert.deepStrictEqual(surrender.yields, ["head"], "both arms stay with the surrender");
    const bones: IAutoMovieResolvedBones = sampler(context, surrender)(1.8);
    const head: IAutoMovieVector3 = joint(bones, "head");
    for (const side of ["left", "right"] as const) {
      const wrist: IAutoMovieVector3 = joint(bones, `${side}Hand`);
      assert.ok(distance(wrist, head) < 0.25, `the ${side} wrist is at the head`);
      assert.ok(wrist.y > joint(bones, `${side}UpperArm`).y, `the ${side} wrist is above the shoulder`);
    }
  });

  test("The hand that holds the gun from the draw presents and fires it", async () => {
    for (const [name, act] of [
      ["present", AutoMovieMotionHumanFirearm.present],
      ["fire", AutoMovieMotionHumanFirearm.fire],
    ] as const) {
      const context = await shooter({ gun: "gun", target: DOWNRANGE });
      const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(act(context));
      const grip = plan.contacts.find(
        (c) => c.part === "rightHand" && c.kind === "grip" && c.support.kind === "prop" && c.support.subject === "gun",
      );
      assert.ok(grip !== undefined && nclose(grip.start, 0, 1e-9) && nclose(grip.end, 1, 1e-9), `${name}: the right hand grips the gun it holds from start to end`);
      assert.ok(grip.support.kind === "prop" && grip.support.carries !== false, `${name}: the grip carries the gun`);
      assert.ok(
        plan.holds.some((h) => h.side === "right" && h.prop === "gun"),
        `${name}: the right hand still holds the gun after the act`,
      );
    }
  });

  test("A negative hold refuses", async () => {
    const context = await shooter({ gun: "gun", hold: -1 });
    const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanFirearm.present(context),
    );
    assert.deepStrictEqual([refusal?.kind, refusal?.axis], ["parameter", "hold"], "a negative hold refuses");
  });
});

/**
 * A plan's projection a row must share with its base command: the end, the
 * decisive instant and every event's name and second.
 */
function outline(prepare: () => IAutoMovieMotionHumanPrepared): Pick<
  IAutoMovieMotionHumanPrepared, "end" | "decisive" | "events"
> {
  const plan: IAutoMovieMotionHumanPrepared = prepare();
  return {
    end: plan.end,
    decisive: plan.decisive,
    events: plan.events.map(({ name, time }) => ({ name, time })),
  };
}

/**
 * The draw and the holster are rows of the pick-up and the put-down.
 *
 * Scenarios:
 *
 * 1. A draw is the pick-up of the holstered gun by its grip, lifted 0.15 m
 *    clear, its bore continuing the forearm from the muzzle.
 * 2. A holster is the put-down of the gun in hand where the holster holds it,
 *    here on the hips.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name each row and the parameters it fixes.
 * @evidence contracts/development/testing.md#behavioral-verification Each public row produces a plan on its in-memory standing entry.
 * @evidence contracts/development/testing.md#independent-expectations Each row's plan is compared with its base command's plan for the parameters written in the test.
 */
describe("firearm draw and holster rows", () => {
  test("The draw and the holster are rows of the pick-up and the put-down", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    // The gun holstered on the right hip, grip up.
    const holstered: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "gun",
      requireArchetypeFixture(AutoMovieArchetypeHandgun.create({ frame: "compact" })),
      { at: { x: -0.2, y: 0.95, z: 0 }, yaw: 0, fixed: false },
    );
    const drawing = motionActionContext(body, { prop: "gun" }, { props: [holstered] });
    assert.deepStrictEqual(
      outline((): IAutoMovieMotionHumanPrepared => requireMotionValue(AutoMovieMotionHumanFirearm.draw(drawing))),
      outline((): IAutoMovieMotionHumanPrepared =>
        requireMotionValue(AutoMovieMotionHumanHandling.pickUp({
          ...drawing,
          params: { prop: "gun", handle: "grip", lift: 0.15, use: { tip: "muzzle", line: "forearm" } },
        })),
      ),
      "draw",
    );

    const holstering = await shooter({
      type: "bone" as const,
      prop: "gun",
      on: {
        bone: "hips" as const,
        offset: { position: { x: -0.2, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
      },
    });
    assert.deepStrictEqual(
      outline((): IAutoMovieMotionHumanPrepared => requireMotionValue(AutoMovieMotionHumanFirearm.holster(holstering))),
      outline((): IAutoMovieMotionHumanPrepared => requireMotionValue(AutoMovieMotionHumanHandling.putDown(holstering))),
      "holster",
    );
  });
});

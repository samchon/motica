import assert from "node:assert/strict";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanImpulse,
  IAutoMovieMotionHumanKnockdown,
  IAutoMovieMotionHumanPerturb,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionTargetPerson,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanDefaults,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanFloor,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanReaction,
  AutoMovieMotionHumanStrike,
  AutoMovieMotionHumanTouch,
} from "../index";
import { prepareHumanColliderMinima } from "../internal/collider-placement/bounds/prepareHumanColliderMinima";
import { humanMotionDrives } from "../internal/held-stroke/humanMotionDrives";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { syntheticHumanPlan } from "../internal/test/motions/synthetic/syntheticHumanPlan";
import { formatHumanRefusal } from "../internal/human-refusal-diagnostics/formatHumanRefusal";

/**
 * Place the knockdown's floor contact at the authored seating event.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The case relates the seat's first bearing and both feet's pivot windows to the named event.
 * @evidence contracts/development/testing.md#behavioral-verification The test reads the contact and event records from the public reaction template on a standing entry.
 * @evidence contracts/development/testing.md#independent-expectations The declared `seated` event ends the feet's pivots and starts the seat's instantaneous support. The final pose remains lying for the given hold.
 */
test("records both feet and the seat's witness at the knockdown landing", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanReaction.knockdown(
    motionActionContext<IAutoMovieMotionHumanKnockdown.IParams>(body, { hold: 1 }),
  ));
  const seated: number | undefined = plan.events.find(({ name }) => name === "seated")?.time;
  const down: number | undefined = plan.events.find(({ name }) => name === "down")?.time;
  assert.ok(seated !== undefined && down !== undefined);

  const seat: IAutoMovieMotionHumanPreparedContact | undefined = plan.contacts.find(
    ({ part, kind }): boolean => part === "seat" && kind === "seat",
  );
  assert.ok(seat?.material);
  assert.equal(seat.support.kind, "ground");
  assert.ok(nclose(seat.start * plan.end, seated, 1e-9));
  assert.ok(nclose(seat.end * plan.end, seated, 1e-9));
  for (const part of ["leftFoot", "rightFoot"] as const) {
    const foot: IAutoMovieMotionHumanPreparedContact | undefined = plan.contacts.find(
      (contact): boolean => contact.part === part && contact.kind === "pivot",
    );
    assert.ok(foot);
    assert.equal(foot.start, 0);
    assert.ok(nclose(foot.end * plan.end, seated, 1e-9));
  }
  assert.equal(plan.ends?.kind, "lying");
  assert.ok(nclose(plan.end, down + 1, 1e-9));
});

/**
 * Display a knockdown for the small and tall sweep bodies. Read the lowest
 * seat collider and each foot separately at the published seating second.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Each body uses the same public knockdown and grounded standing entry.
 * @evidence contracts/development/testing.md#behavioral-verification The test places the public template in the performance and measures the displayed bones at the placed landing event.
 * @evidence contracts/development/testing.md#independent-expectations The acceptance bound is 10 mm from the ground plane for each of the three regions, including penetration.
 */
test.each(["f-small", "m-tall"] as const)(
  "%s reaches the floor with the seat and both feet at the knockdown landing",
  async (size: "f-small" | "m-tall") => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody(size);
    const prepared = AutoMovieMotionHumanPerformance.prepare({
      seed: "reaction",
      performers: [
        {
          subject: "a",
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      composition: AutoMovieMotionHumanChain.subject("a").play({
        name: "knockdown",
        template: AutoMovieMotionHumanReaction.knockdown,
        params: {},
      }).node,
    });
    assert.ok(
      prepared.success,
      prepared.success ? undefined : prepared.errors
        .map((error) => formatHumanRefusal(error))
        .join("\n"),
    );
    const performance: AutoMovieMotionHumanPerformance = prepared.value;
    const segment: IAutoMovieMotionHumanSegment | undefined =
      performance.segments("a").find(({ name }) => name === "knockdown");
    assert.ok(segment);
    const seated: number | undefined = segment.motion.events
      .find(({ name }) => name === "seated")?.time;
    assert.ok(seated !== undefined);

    const minimum: ReturnType<typeof prepareHumanColliderMinima> =
      prepareHumanColliderMinima(body, [
        ["hips", "leftUpperLeg", "rightUpperLeg"],
        ["leftLowerLeg", "leftFoot", "leftToes"],
        ["rightLowerLeg", "rightFoot", "rightToes"],
      ]);
    const heights: readonly number[] =
      minimum(performance.bones("a")(segment.offset + seated));
    const regions: readonly string[] = ["seat", "left foot", "right foot"];
    for (const [index, region] of regions.entries()) {
      const height: number = heights[index]!;
      assert.ok(
        Math.abs(height) <= 0.01,
        `${size} ${region} is ${(height * 1000).toFixed(1)} mm from the floor at seated`,
      );
    }
  },
);

/**
 * Start the capture response at the scheduled disturbance cue.
 *
 * Scenarios:
 *
 * 1. A small disturbance keeps both entry contacts without adding a footfall.
 * 2. An admitted recovery step lands one step period after the cue.
 * 3. A disturbance outside capture reach and a recovery cut short refuse.
 */
describe("sport balance recovery plan", () => {
  test("Start the capture response at the scheduled disturbance cue", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const params: AutoMovieMotionHumanReaction.IBalanceRecovery = {
      impulse: { x: 0, y: 0, z: 5 },
      wait: 0.2,
      recover: 2.8,
    };
    const context = motionActionContext(body, params, { offset: 7 });
    const absorbed: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanReaction.balanceRecovery(context));
    assert.deepEqual(absorbed.events.map(({ name }): string => name), ["disturbed"], "absorbed disturbance has no recovery footfall");
    assert.ok(nclose(absorbed.events[0]!.time, 0.2) &&
        nclose(absorbed.end, 3) &&
        absorbed.decisive === "disturbed" &&
        absorbed.contacts.filter(({ kind }): boolean => kind === "plant").length === 2, "the cue and stance keep their authored action timing");

    const refused = AutoMovieMotionHumanReaction.balanceRecovery(
      motionActionContext(body, { ...params, impulse: { x: 0, y: 0, z: 1500 } }),
    );
    assert.ok(!refused.success && refused.value !== null);
    assert.equal(refused.value.end, params.wait);
    assert.deepEqual(refused.value.events, []);
    const beyond = refused.errors[0];
    if (beyond?.kind !== "base" || beyond.axis !== "impulse" || beyond.feasible?.kind !== "range")
      throw new Error("Expected the capture limit on the impulse");
    const stepping: AutoMovieMotionHumanReaction.IBalanceRecovery = {
      ...params,
      impulse: { x: 0, y: 0, z: 0.7 * beyond.feasible.maximum! },
    };
    const recovered: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanReaction.balanceRecovery(
        motionActionContext(body, stepping),
      ));
    const period: number = AutoMovieMotionHumanDefaults.number(context, {
      key: "step.period",
    }).value;
    assert.ok(nclose(
        recovered.events.find(({ name }): boolean => name === "capture1")!.time,
        0.2 + period,
      ), "the first capture is on the disturbance clock");
    const interrupted = AutoMovieMotionHumanReaction.balanceRecovery(
      motionActionContext(body, { ...stepping, recover: period - 1e-6 }),
    );
    assert.ok(!interrupted.success && interrupted.value !== null);
    assert.deepEqual(interrupted.value.events, []);
    const tooShort = interrupted.errors[0];
    assert.deepEqual([tooShort?.kind, tooShort?.axis], ["parameter", "time"], "short recovery");
  });
});

/**
 * Answer the impulses on the body just before the start.
 *
 * Scenarios:
 *
 * 1. A small push from behind, 5 N s just before the start, is absorbed over
 *    both planted feet, which keep their two plants.
 * 2. Asking that push for a fall refuses `parameter` on `outcome` with the
 *    impulse range that falls.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the outcome and the refusal.
 * @evidence contracts/development/testing.md#behavioral-verification The public row is called on an in-memory standing entry whose forces carry one impulse, and its plan or refusal is read.
 * @evidence contracts/development/testing.md#independent-expectations The impulse is written in the test; the plants and the refusal axis are the contract's.
 */
describe("reaction perturbation plan", () => {
  test("A small push is absorbed over the planted feet, and a fall it cannot produce refuses", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const push: IAutoMovieMotionHumanImpulse = {
      kind: "impulse",
      subject: "a",
      at: { type: "region", region: "sternum" },
      time: -0.01,
      impulse: { x: 0, y: 0, z: 5 },
    };
    const pushed = (params: IAutoMovieMotionHumanPerturb.IParams) => ({
      ...motionActionContext(body, params),
      forces: (start: number, end: number): readonly IAutoMovieMotionHumanImpulse[] =>
        start <= push.time && push.time < end ? [push] : [],
    });
    const absorbed: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanReaction.perturb(pushed({})));
    assert.equal(
      absorbed.contacts.filter(({ kind }): boolean => kind === "plant").length,
      2,
      "both feet keep their plants",
    );
    const refused = AutoMovieMotionHumanReaction.perturb(pushed({ outcome: "fall" }));
    assert.ok(!refused.success && refused.value === null);
    const refusal = refused.errors[0];
    assert.deepStrictEqual(
      [refusal?.kind, refusal?.axis, refusal?.feasible?.kind],
      ["parameter", "outcome", "range"],
      "a fall the push cannot produce",
    );
  });
});

/**
 * Flinch on the startle's clock.
 *
 * Scenarios:
 *
 * 1. A flinch decides at `stroke`, its peak, after `strokeStart` at the start;
 *    `relax` opens at the peak and the act ends after it.
 * 2. Intensity sizes the flinch but not its clock: half and full intensity
 *    keep the same events and end.
 * 3. An intensity of 0 or above 1 refuses `parameter` on `intensity`.
 * 4. A hand holding a sword keeps its grip: only the free hand covers the
 *    face, while both hands cover when neither holds anything.
 * 5. Being borne off may cut the flinch at any time.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the peak, the unchanged clock, the refused intensities, the held hand and the cut.
 * @evidence contracts/development/testing.md#behavioral-verification The public template is called on an in-memory standing entry, bare-handed or holding a sword, and its plan is read.
 * @evidence contracts/development/testing.md#independent-expectations The peak follows the start, the half-intensity plan is compared with the full one on the same seed, and the armed plan with the bare-handed one.
 */
describe("AutoMovieMotionHumanReaction.flinch", () => {
  test("Flinch on the startle's clock", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    // The startle comes from a mark on a prop before the face.
    const source: IAutoMovieMotionHumanProp = {
      subject: "source",
      frame: { position: { x: 0, y: 0, z: 0.6 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
      points: {
        mark: {
          point: { x: 0, y: 0.9 * body.measure.stature, z: 0 },
          normal: { x: 0, y: 0, z: -1 },
        },
      },
    };
    const at = { kind: "prop", subject: "source", point: "mark" } as const;
    const context = motionActionContext(body, { target: at, intensity: 1 }, { props: [source] });
    const full: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanReaction.flinch(context));
    const time = (motion: IAutoMovieMotionHumanPrepared, name: string): number =>
      motion.events.find((event) => event.name === name)!.time;
    assert.equal(full.decisive, "stroke");
    assert.ok(nclose(time(full, "strokeStart"), 0), `strokeStart at ${time(full, "strokeStart")} s`);
    assert.ok(time(full, "stroke") > 0, `the peak at ${time(full, "stroke")} s`);
    assert.ok(nclose(time(full, "relax"), time(full, "stroke")), "the return opens at the peak");
    assert.ok(full.end > time(full, "relax"), `the act ends at ${full.end} s`);
    const half: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanReaction.flinch({
      ...context,
      params: { target: at, intensity: 0.5 },
    }));
    assert.deepEqual(
      half.events.map(({ name, time }) => [name, time]),
      full.events.map(({ name, time }) => [name, time]),
    );
    assert.ok(nclose(half.end, full.end));
    for (const intensity of [0, 1.5])
      assert.deepEqual(
        [
          readMotionFinding(
            AutoMovieMotionHumanReaction.flinch({ ...context, params: { target: at, intensity } }),
          )?.axis,
        ],
        ["intensity"],
        `intensity ${intensity}`,
      );

    // A hand holding a sword keeps its grip: only the free hand covers.
    const sword: IAutoMovieMotionHumanProp = {
      subject: "sword",
      frame: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
      points: {},
    };
    const armed: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanReaction.flinch(
      motionActionContext(body, { target: at, intensity: 1 }, {
        props: [source, sword],
        holds: { right: "sword" },
      }),
    ));
    assert.ok(humanMotionDrives(armed, "left") && humanMotionDrives(full, "left"), "the free hand covers");
    assert.ok(humanMotionDrives(full, "right"), "a free right hand covers too");
    assert.ok(!humanMotionDrives(armed, "right"), "the sword hand keeps its grip");
    assert.deepEqual(full.interrupts.borne?.[0]?.window, { start: 0, end: 1 }, "being borne off cuts the flinch at any time");
  });
});

/** `a`'s entry before `b`, who stands 0.45 m ahead facing it. */
async function facing<P extends object>(
  params: P,
): Promise<IAutoMovieMotionHumanActionContext<P>> {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const partner = motionActionContext(body, {}, {
    subject: "b",
    at: { x: 0, y: 0, z: 0.45 },
    yaw: 180,
  });
  return motionActionContext(body, params, {
    seed: "reaction-rows",
    partners: [
      {
        subject: "b",
        body,
        plan: syntheticHumanPlan({ duration: 4, posture: partner.entry.posture }),
      },
    ],
  });
}

/** The plan's data a row and its base command must share. */
function shape(motion: IAutoMovieMotionHumanPrepared): unknown {
  return {
    end: motion.end,
    decisive: motion.decisive,
    events: motion.events.map(({ name, time }) => [name, time]),
    contacts: motion.contacts.map(({ kind, part, start, end }) => [kind, part, start, end]),
  };
}

/** `b`'s region. */
function on(region: IAutoMovieMotionTargetPerson["region"]): IAutoMovieMotionTargetPerson {
  return { kind: "person", subject: "b", region };
}

/**
 * The stage fight's reactions and evasions are rows of the give, the touch,
 * the flinch, the guard step, the crouch and the lie-down.
 *
 * Scenarios:
 *
 * 1. `slapped` gives the head away from the hand; `grabbed` leads the trunk
 *    toward it; `pushed` and `leanBack` give the trunk away from it.
 * 2. `struggle` squeezes both palms on the attacker's forearms.
 * 3. `startle` is the flinch at full intensity whatever intensity is asked of
 *    the manner, and `wince` is the flinch from no place.
 * 4. `dodge` is one guard step to the right.
 * 5. `duck` is the partial crouch held 0.3 s, and `diveForCover` the prone
 *    lie-down held 3 s.
 * 6. `shoved` is the stagger away from the hand at 0.8 m/s.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name each row and the parameters it fixes.
 * @evidence contracts/development/testing.md#behavioral-verification Each public row is called on an in-memory standing entry facing a standing partner and its plan is read.
 * @evidence contracts/development/testing.md#independent-expectations Each row's plan is compared with its base command's plan for the parameters written in the test.
 */
describe("AutoMovieMotionHumanReaction rows", () => {
  test("The stage fight's reactions and evasions are rows of the give, the touch, the flinch, the guard step, the crouch, the lie-down and the stagger", async () => {
    const hand = await facing({ target: on("palmRight") });
    const gives = [
      ["slapped", AutoMovieMotionHumanReaction.slapped, "head", "away"],
      ["grabbed", AutoMovieMotionHumanReaction.grabbed, "trunk", "toward"],
      ["pushed", AutoMovieMotionHumanReaction.pushed, "trunk", "away"],
      ["leanBack", AutoMovieMotionHumanReaction.leanBack, "trunk", "away"],
    ] as const;
    for (const [name, row, part, way] of gives)
      assert.deepEqual(
        shape(requireMotionValue(row(hand))),
        shape(requireMotionValue(AutoMovieMotionHumanReaction.give({ ...hand, params: { ...hand.params, part, way } }))),
        name,
      );

    const arms = await facing({ target: on("forearmLeft"), other: on("forearmRight") });
    assert.deepEqual(
      shape(requireMotionValue(AutoMovieMotionHumanReaction.struggle(arms))),
      shape(
        requireMotionValue(AutoMovieMotionHumanTouch.touch({
          ...arms,
          params: { ...arms.params, effector: "palm", kind: "squeeze", count: 1 },
        })),
      ),
      "struggle",
    );

    const threat = await facing({ target: on("handBackRight"), manner: { intensity: 0.5 } });
    assert.deepEqual(
      shape(requireMotionValue(AutoMovieMotionHumanReaction.startle(threat))),
      shape(requireMotionValue(AutoMovieMotionHumanReaction.flinch({ ...threat, params: { ...threat.params, intensity: 1 } }))),
      "startle",
    );
    const pain = await facing({ intensity: 0.5 });
    assert.deepEqual(
      shape(requireMotionValue(AutoMovieMotionHumanReaction.wince(pain))),
      shape(requireMotionValue(AutoMovieMotionHumanReaction.flinch(pain))),
      "wince",
    );

    const step: Parameters<typeof AutoMovieMotionHumanReaction.dodge>[0] = await facing({ length: 0.3 });
    assert.deepEqual(
      shape(requireMotionValue(AutoMovieMotionHumanReaction.dodge(step))),
      shape(
        requireMotionValue(AutoMovieMotionHumanStrike.step({
          ...step,
          params: { length: 0.3, direction: "right", steps: 1 },
        })),
      ),
      "dodge",
    );

    const still = await facing({});
    assert.deepEqual(
      shape(requireMotionValue(AutoMovieMotionHumanReaction.duck(still))),
      shape(
        requireMotionValue(AutoMovieMotionHumanEveryday.crouch({
          ...still,
          params: { depth: "partial", hold: 0.3 },
        })),
      ),
      "duck",
    );
    assert.deepEqual(
      shape(requireMotionValue(AutoMovieMotionHumanReaction.diveForCover(still))),
      shape(
        requireMotionValue(AutoMovieMotionHumanFloor.lieDown({
          ...still,
          params: { kind: "prone", hold: 3 },
        })),
      ),
      "diveForCover",
    );

    assert.deepEqual(
      shape(requireMotionValue(AutoMovieMotionHumanReaction.shoved(hand))),
      shape(
        requireMotionValue(AutoMovieMotionHumanReaction.stagger({
          ...hand,
          params: { ...hand.params, speed: 0.8 },
        })),
      ),
      "shoved",
    );
  });
});

/**
 * Catch a stated push with recovery steps.
 *
 * Scenarios:
 *
 * 1. A 0.8 m/s push from the partner's hand ahead is caught inside the action:
 *    `caught` lies after `tipped` and before the end, and a foot's plant breaks
 *    for a step.
 * 2. A 6 m/s push is refused on its speed, the refusal naming the fastest push
 *    the body catches, and a push at that speed is caught.
 *
 * @evidence contracts/development/testing.md#behavioral-verification The public template is called on an in-memory standing entry facing a standing partner and its plan's events and contacts are read.
 * @evidence contracts/development/testing.md#independent-expectations The caught speed and the refused speed are written in the test; the bound is read from the refusal and played back.
 */
describe("AutoMovieMotionHumanReaction.stagger", () => {
  test("Catch a stated push with recovery steps, and refuse one no steps catch", async () => {
    const pushed = await facing({ target: on("palmRight"), speed: 0.8 });
    const caught: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanReaction.stagger(pushed));
    const time = (name: string): number | undefined =>
      caught.events.find((event) => event.name === name)?.time;
    const tipped: number | undefined = time("tipped");
    const landed: number | undefined = time("caught");
    assert.ok(
      tipped !== undefined && landed !== undefined && 0 < tipped && tipped < landed && landed < caught.end,
      `tipped ${tipped} s, then caught ${landed} s, inside ${caught.end} s`,
    );
    assert.ok(
      caught.contacts.some((window: IAutoMovieMotionHumanPreparedContact): boolean => window.kind === "plant" && window.start === 0 && window.end < 1),
      "a foot planted from the start lifts for a recovery step",
    );

    const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanReaction.stagger({
        ...pushed,
        params: { ...pushed.params, speed: 6 },
      }),
    );
    if (refusal?.axis !== "speed" || refusal.feasible?.kind !== "range")
      throw new Error("a 6 m/s push is refused on its speed with a feasible range");
    const fastest: number = refusal.feasible.maximum!;
    assert.ok(fastest > 0.8 && fastest < 6, `the fastest caught push ${fastest} m/s lies between the caught and the refused one`);
    assert.ok(
      requireMotionValue(AutoMovieMotionHumanReaction.stagger({
        ...pushed,
        params: { ...pushed.params, speed: fastest },
      })).events.some((event: IAutoMovieMotionHumanPrepared["events"][number]): boolean => event.name === "caught"),
      "a push at the reported bound is caught",
    );
  });
});

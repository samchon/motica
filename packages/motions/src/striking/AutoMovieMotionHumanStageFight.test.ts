import assert from "node:assert/strict";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanStageProp,
  IAutoMovieMotionHumanTouch,
  IAutoMovieMotionTargetPerson,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanDominance,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanHandFrame,
  AutoMovieMotionHumanStageFight,
  AutoMovieMotionHumanStrike,
  AutoMovieMotionHumanTouch,
  AutoMovieMotionHumanVariation,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { syntheticHumanPlan } from "../internal/test/motions/synthetic/syntheticHumanPlan";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");

/**
 * A prop cue keeps custody while exposing its authored screen events.
 *
 * Scenarios:
 *
 * 1. The hand holds a digital prop during an accent and return; the plan
 *    declares itself composable over a carrier and emits no force or drive.
 * 2. The same cue is refused when the prop is held in the other hand or in both hands.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The single-grip cue and the two-grip refusal use the same staged pose.
 * @evidence contracts/development/testing.md#behavioral-verification Both cases enter the public propCue template and read the prepared action or its refusal.
 * @evidence contracts/development/testing.md#independent-expectations The decisive instant and restore second are the approach and approach plus hold supplied to the template. The hand and prop identity come from the fixture.
 */
describe("AutoMovieMotionHumanStageFight.propCue", () => {
  test("places the cue on the authored clock and retains the held prop", async () => {
    const { body, params, prop }: IPropCueFixture = await propCueFixture();
    const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStageProp.ICue> =
      motionActionContext(body, params, {
        props: [prop],
        holds: { right: prop.subject },
      });
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanStageFight.propCue(context));

    assert.equal(plan.overlay, true);
    assert.equal(plan.decisive, "accent");
    assert.equal(plan.end, 3);
    assert.deepEqual(
      plan.events
        .filter(({ name }): boolean => name === "accent" || name === "restore")
        .map(({ name, time }): [string, number] => [name, time]),
      [["accent", 1], ["restore", 2]],
    );
    assert.ok(
      plan.holds.some(
        ({ side, prop: held }): boolean => side === "right" && held === prop.subject,
      ),
    );
    assert.equal(plan.drives.length, 0);
    assert.equal(plan.forces.length, 0);
    assert.equal(plan.launches.length, 0);
    assert.equal(plan.weapons.length, 0);
  });

  test("refuses moving the prop away from an existing second grip", async () => {
    const { body, params, prop }: IPropCueFixture = await propCueFixture();
    const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStageProp.ICue> =
      motionActionContext(body, params, {
        props: [prop],
        holds: { left: prop.subject, right: prop.subject },
      });
    const result: ReturnType<typeof AutoMovieMotionHumanStageFight.propCue> =
      AutoMovieMotionHumanStageFight.propCue(context);
    const error: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
    assert.equal(result.value, null);
    assert.deepEqual([error.kind, error.axis, error.value], ["affordance", "hand", params.hand]);
  });

  test("refuses a cue whose prop is held only by the other hand", async () => {
    const { body, params, prop }: IPropCueFixture = await propCueFixture();
    const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStageProp.ICue> =
      motionActionContext(body, params, {
        props: [prop],
        holds: { left: prop.subject },
      });
    const result: ReturnType<typeof AutoMovieMotionHumanStageFight.propCue> =
      AutoMovieMotionHumanStageFight.propCue(context);
    const error: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
    assert.equal(result.value, null);
    assert.deepEqual([error.kind, error.axis, error.value], ["affordance", "hand", params.hand]);
  });
});

/** Inputs shared by the admitted and refused prop cues. */
interface IPropCueFixture {
  body: IAutoMovieMotionHumanBody;
  params: IAutoMovieMotionHumanStageProp.ICue;
  prop: IAutoMovieMotionHumanProp;
}

/** A digital marker already held at the fixture performer's right grip. */
async function propCueFixture(): Promise<IPropCueFixture> {
  const body: IAutoMovieMotionHumanBody = await BODY;
  const standing: IAutoMovieMotionHumanActionContext<object> = motionActionContext(body, {});
  const grip: ReturnType<ReturnType<typeof AutoMovieMotionHumanHandFrame.prepareOfPose>> =
    AutoMovieMotionHumanHandFrame.prepareOfPose(body, "right", "grip")(standing.entry.pose);
  const frame: IAutoMovieRigidTransform = {
    position: grip.point,
    rotation: body.poseResolution.resolveMap(standing.entry.pose)[AutoMovieEngineBoneIndex.rightHand]!.worldRotation,
  };
  const prop: IAutoMovieMotionHumanProp = {
    subject: "marker",
    frame,
    points: {},
    shapes: [],
    affordances: [],
  };
  const entry: IAutoMovieMotionHumanActionContext<object> = motionActionContext(body, {}, {
    props: [prop],
    holds: { right: prop.subject },
  });
  const local: IAutoMovieRigidTransform = requireMotionValue(
    AutoMovieMotionHumanFrame.prepareRelative(entry, {
      target: { type: "root", entity: prop.subject },
      in: { type: "root" },
    })(0),
  );
  return {
    body,
    prop,
    params: {
      prop: prop.subject,
      hand: "right",
      pose: { ...local, position: { ...local.position, z: local.position.z + 0.02 } },
      approach: 1,
      hold: 1,
      recover: 1,
    },
  };
}

/** Performer `a` before partner `b`, who stands 0.45 m ahead facing it. */
async function facing<P extends object>(
  params: P,
  seed: string = "stage-fight",
): Promise<IAutoMovieMotionHumanActionContext<P>> {
  const body: IAutoMovieMotionHumanBody = await BODY;
  const partner = motionActionContext(body, {}, {
    subject: "b",
    at: { x: 0, y: 0, z: 0.45 },
    yaw: 180,
  });
  return motionActionContext(body, params, {
    seed,
    partners: [
      {
        subject: "b",
        body,
        plan: syntheticHumanPlan({
          duration: 4,
          posture: partner.entry.posture,
        }),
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
    contacts: motion.contacts.map(({ kind, part, start, end }) => [
      kind,
      part,
      start,
      end,
    ]),
  };
}

/** `b`'s region. */
function on(region: IAutoMovieMotionTargetPerson["region"]): IAutoMovieMotionTargetPerson {
  return { kind: "person", subject: "b", region };
}

/**
 * Each open-hand strike is a touch row.
 *
 * Scenarios:
 *
 * 1. A slap and a backhand plan as one tap of the palm or the hand's back
 *    swung across the cheek; a stage slap is the slap passing half a hand's
 *    length clear of the cheek.
 * 2. A poke plans as the forefinger's taps, as many as asked.
 * 3. A shove plans as one press of the palm on the sternum.
 * 4. Each row strikes with the performer's dominant hand when none is named.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name each row and the touch parameters it fixes.
 * @evidence contracts/development/testing.md#behavioral-verification Each public row is called on an in-memory standing entry facing a standing partner and its plan is read.
 * @evidence contracts/development/testing.md#independent-expectations Each row's plan is compared with the touch command's plan for the parameters written in the test.
 */
describe("AutoMovieMotionHumanStageFight rows", () => {
  test("Each open-hand strike is a touch row", async () => {
    const rows: readonly [
      string,
      (context: IAutoMovieMotionHumanActionContext<never>) => ReturnType<typeof AutoMovieMotionHumanTouch.touch>,
      Omit<IAutoMovieMotionHumanTouch.IParams, "target">,
      IAutoMovieMotionTargetPerson,
      object,
    ][] = [
      ["slap", AutoMovieMotionHumanStageFight.slap, { effector: "palm", kind: "tap", count: 1, tangent: "across" }, on("cheekLeft"), {}],
      ["stageSlap", AutoMovieMotionHumanStageFight.stageSlap, { effector: "palm", kind: "tap", count: 1, tangent: "across", clear: 0.5 }, on("cheekLeft"), {}],
      ["backhand", AutoMovieMotionHumanStageFight.backhand, { effector: "handBack", kind: "tap", count: 1, tangent: "across" }, on("cheekRight"), {}],
      ["poke", AutoMovieMotionHumanStageFight.poke, { effector: "forefinger", kind: "tap", count: 2 }, on("chestLeft"), { count: 2 }],
      ["shove", AutoMovieMotionHumanStageFight.shove, { effector: "palm", kind: "press", count: 1 }, on("sternum"), {}],
    ];
    for (const [name, row, fixed, target, given] of rows) {
      const context = await facing({ target, ...given });
      assert.deepEqual(
        shape(requireMotionValue(row(context as IAutoMovieMotionHumanActionContext<never>))),
        shape(
          requireMotionValue(AutoMovieMotionHumanTouch.touch({
            ...context,
            params: {
              target,
              ...fixed,
              hand: AutoMovieMotionHumanDominance.hand(context),
            },
          })),
        ),
        name,
      );
    }
  });
});

/**
 * The stage palm strike and the stage headbutt are the punch and the close
 * strike stopped short.
 *
 * Scenarios:
 *
 * 1. A stage palm strike plans as the rear palm heel's punch feinted at 0.85
 *    of its delivery.
 * 2. A stage headbutt plans as the headbutt feinted at 0.85 of its delivery.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name each row and the parameters it fixes.
 * @evidence contracts/development/testing.md#behavioral-verification Each public row is called on an in-memory standing entry facing a standing partner and its plan is read.
 * @evidence contracts/development/testing.md#independent-expectations Each row's plan is compared with the strike command's plan for the parameters written in the test.
 */
describe("AutoMovieMotionHumanStageFight stopped strikes", () => {
  test("The stage palm strike and the stage headbutt are the punch and the close strike stopped short", async () => {
    const palm = await facing({ at: on("sternum") });
    assert.deepEqual(
      shape(requireMotionValue(AutoMovieMotionHumanStageFight.stagePalmStrike(palm))),
      shape(
        requireMotionValue(AutoMovieMotionHumanStrike.punch({
          ...palm,
          params: { at: on("sternum"), technique: "palmHeel", hand: "rear", feint: 0.85 },
        })),
      ),
      "stagePalmStrike",
    );
    const butt = await facing({ at: on("face") });
    assert.deepEqual(
      shape(requireMotionValue(AutoMovieMotionHumanStageFight.stageHeadbutt(butt))),
      shape(
        requireMotionValue(AutoMovieMotionHumanStrike.closeStrike({
          ...butt,
          params: { at: on("face"), technique: "headbutt", feint: 0.85 },
        })),
      ),
      "stageHeadbutt",
    );
  });
});

/**
 * A slap aims within the struck region by the performer's seeded strike
 * offset.
 *
 * Scenarios:
 *
 * 1. Under a manner variation, the slap is the touch aimed at the region's
 *    point moved by the seeded strike offset keyed `slap`.
 * 2. The same seed replays the same plan.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the aim's draw and its replay.
 * @evidence contracts/development/testing.md#behavioral-verification The public row is called on an in-memory entry facing a standing partner and its plan is read.
 * @evidence contracts/development/testing.md#independent-expectations The expected aim is drawn in the test from the public variation owner and laid on the touch.
 */
describe("AutoMovieMotionHumanStageFight aim", () => {
  test("A slap aims within the struck region by the performer's seeded strike offset", async () => {
    const target: IAutoMovieMotionTargetPerson = on("cheekLeft");
    const context = await facing(
      { target, manner: { variation: 1 } },
      "stage-fight-aim",
    );
    const offset: NonNullable<ReturnType<typeof AutoMovieMotionHumanVariation.strike>["value"]> = requireMotionValue(AutoMovieMotionHumanVariation.strike(context, {
      key: "slap",
      radius:
        context.performer("b").body.surfaces.regions.cheekLeft.radius ?? 0,
      scatter: 0,
      manner: { variation: 1 },
    }));
    const slap: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanStageFight.slap(context));
    assert.deepEqual(
      shape(slap),
      shape(
        requireMotionValue(AutoMovieMotionHumanTouch.touch({
          ...context,
          params: {
            target: { ...target, tangent: offset },
            manner: { variation: 1 },
            effector: "palm",
            kind: "tap",
            count: 1,
            tangent: "across",
            hand: AutoMovieMotionHumanDominance.hand(context),
          },
        })),
      ),
    );
    assert.deepEqual(
      shape(requireMotionValue(AutoMovieMotionHumanStageFight.slap(context))),
      shape(slap),
      "the seed replays",
    );
  });
});

import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanWalkSteps,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanGait,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanPosture,
} from "../../index";
import {
  planWalkSteps,
} from "./planWalkSteps";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import {
  prepareStandPosture,
} from "../locomotion/prepareStandPosture";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { preparedMotion } from "../test/motions/preparedMotion";

/** Plan steps from a flying entry state cut at 0.6 s. */
async function flightCut(): Promise<void> {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const origin = { x: 0, y: 0, z: 0 };
  const posture = prepareStandPosture(body)(origin, 0);
  function makeFoot(
    x: number,
    z: number,
  ): IAutoMovieMotionHumanEntryState.IFoot {
    return {
      ankle: { x, y: body.measure.ankleHeight + 0.1, z },
      rotation: AutoMovieEngineQuaternion.identity(),
      planted: false,
      velocity: { x: 0, y: 0, z: 1 },
      acceleration: origin,
      spin: origin,
    };
  }
  const landing = {
    ...posture,
    limbs: {
      ...posture.limbs,
      rightLeg: {
        ...posture.limbs.rightLeg!,
        point: { x: -0.11, y: body.measure.ankleHeight + 0.027, z: 0.46 },
        rotation: AutoMovieEngineQuaternion.prepareAxisAngle({
          x: 1,
          y: 0,
          z: 0,
        })(20),
      },
    },
  };
  const motion = preparedMotion.of([
    {
      type: "posture",
      name: "outgoing",
      slot: 0,
      over: false,
      start: 0,
      end: 1,
      channels: ["rightLeg"],
      driven: ["rightLeg"],
      read: () => landing,
    },
  ]);
  motion.contacts = [
    {
      kind: "plant",
      part: "leftFoot",
      support: { kind: "ground" },
      start: 0.34,
      end: 0.58,
    },
    {
      kind: "plant",
      part: "rightFoot",
      support: { kind: "ground" },
      start: 0.74,
      end: 0.92,
    },
  ];
  const entry: IAutoMovieMotionHumanEntryState = {
    time: 0.6,
    pose: AutoMovieMotionHumanPosture.prepareDisplay(body)(posture),
    velocity: {
      linear: { x: 0, y: 0.3, z: 2 },
      angular: origin,
      joints: [],
      spins: [],
    },
    acceleration: origin,
    posture,
    feet: { left: makeFoot(0.1, -0.16), right: makeFoot(-0.1, 0.12) },
    supports: [],
    holds: {},
    uses: {},
    base: { kind: "standing" },
    from: {
      name: "run",
      family: "run",
      params: { pace: "sprint" },
      motion,
      offset: 0,
      share: 0.6,
    },
  };
  for (const swing of [0.8, 1.2, 1.5]) {
    const stepped: IAutoMovieMotionHumanWalkSteps.IPlan = requireMotionValue(planWalkSteps({
      offset: 0,
      subject: "walker",
    }, {
      body,
      entry,
      to: { x: 0, y: 0, z: 5 },
      speed: 2,
      longest: 0.8,
      period: (): number => 0.35,
      swing,
    }));
    const first = stepped.stances.reduce(
      (a, b): IAutoMovieMotionHumanWalkSteps.IStance =>
        a.start <= b.start ? a : b,
    );
    assert.ok(first.side === "right" && nclose(first.start, 0.14, ROUNDING), "the inherited flight ends at the outgoing next right-foot strike");
    assert.ok(vclose(
        stepped.foot("right", first.start).placement.ankle,
        landing.limbs.rightLeg.point,
        ROUNDING,
      ), "the strike retains the outgoing displayed first landing");
    for (const time of [0.1, 0, 0.139, 0.02])
      assert.ok(stepped.foot("right", time).swing?.off === 0 &&
          stepped.foot("left", time).swing?.off === 0, "both feet remain airborne before the inherited plant");
    assert.ok(vclose(
        stepped.foot("right", 0).placement.ankle,
        entry.feet.right.ankle,
        ROUNDING,
      ) &&
        vclose(
          stepped.foot("left", 0).placement.ankle,
          entry.feet.left.ankle,
          ROUNDING,
        ), "both first swings open at the displayed ankle positions");
  }
}

/**
 * Enter a walk through the public chain while the outgoing sprint is flying.
 *
 * Scenarios:
 *
 * 1. Find a double flight in the untouched sprint's measured schedule. Cut at the
 *    middle and carry the same remaining ground-contact gap.
 * 2. Both visible ankles stay continuous through the cut in shuffled reads.
 */
async function flightCutPlayback(): Promise<void> {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const input: Omit<IAutoMovieMotionHumanPerformance.IInput, "composition"> = {
    seed: "flight-cut",
    props: [],
    performers: [
      {
        subject: "runner",
        body,
        at: { x: 0, y: 0, z: 0 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" },
      },
    ],
  };
  const sprint = AutoMovieMotionHumanChain.subject("runner").play({
    name: "run",
    template: AutoMovieMotionHumanGait.run,
    params: {
      to: { x: 0, y: 0, z: 7 },
      pace: "sprint",
    },
  });
  const uninterrupted: AutoMovieMotionHumanPerformance =
    new AutoMovieMotionHumanPerformance({
      ...input,
      composition: sprint.node,
    });
  const full: IAutoMovieMotionHumanSegment =
    uninterrupted.segments("runner")[0]!;
  let before: number = 0;
  let next: IAutoMovieMotionHumanContactWindow | undefined;
  for (const window of [...full.motion.contacts].sort(
    (
      a: IAutoMovieMotionHumanContactWindow,
      b: IAutoMovieMotionHumanContactWindow,
    ): number => a.start - b.start,
  )) {
    if (window.start > before + 0.005 && before > 0) {
      next = window;
      break;
    }
    before = Math.max(before, window.end);
  }
  assert.ok(next !== undefined, "the sprint has a double-flight gap");
  const share: number = (before + next!.start) / 2;
  const performance: AutoMovieMotionHumanPerformance =
    new AutoMovieMotionHumanPerformance({
      ...input,
      composition: sprint
        .until({ type: "share", ratio: share })
        .play({
          name: "walk",
          template: AutoMovieMotionHumanGait.walk,
          params: { to: { x: 0, y: 0, z: 8 } },
        }).node,
    });
  const incoming: IAutoMovieMotionHumanSegment =
    performance.segments("runner")[1]!;
  const toPlant: IAutoMovieMotionHumanContactWindow =
    incoming.motion.contacts.reduce(
      (
        a: IAutoMovieMotionHumanContactWindow,
        b: IAutoMovieMotionHumanContactWindow,
      ): IAutoMovieMotionHumanContactWindow => (a.start <= b.start ? a : b),
    );
  assert.ok(next!.part === toPlant.part &&
      nclose(
        toPlant.start * incoming.motion.end,
        (next!.start - share) * full.motion.end,
        HANDOFF_ROUNDING,
      ) &&
      !incoming.context.entry.feet.left.planted &&
      !incoming.context.entry.feet.right.planted, "the public chain hands flight to the same next ground contact");
  const bones = performance.bones("runner");
  function ankle(side: AutoMovieHumanoidBone, time: number): IAutoMovieVector3 {
    return bones(incoming.entryTime + time)[AutoMovieEngineBoneIndex[side]]!
      .worldPosition;
  }
  const delta: number = 0.00001;
  for (const side of ["leftFoot", "rightFoot"] as const) {
    const after: IAutoMovieVector3 = ankle(side, delta);
    const before: IAutoMovieVector3 = ankle(side, -delta);
    assert.ok(AutoMovieEngineVector3.distance(before, after) < 0.002, "the displayed ankle joins through the flight");
    assert.ok(vclose(ankle(side, delta), after, 1e-12), "shuffled playback retains the same ankle");
  }
}

/** Rounding of a planned strike's second and ankle placement. */
const ROUNDING: number = 1e-12;

/** Rounding of the performance's contact handoff, seconds. */
const HANDOFF_ROUNDING: number = 1e-9;

/**
 * `planWalkSteps` entered from a run cut in double flight keeps the outgoing
 * run's unplanted feet and its scheduled next strike.
 *
 * Scenarios:
 *
 * 1. A jog or sprint cut at 0.6 s preserves the next right-foot plant at 0.74 s
 *    when the successor changes its cadence or becomes a walk.
 * 2. Both displayed ankles enter in swing and arbitrary seeks keep the same next
 *    contact regardless of requested order.
 * 3. Through the public chain, a walk entered in the middle of an untouched
 *    sprint's double flight carries the same remaining ground-contact gap, both
 *    visible ankles continuous through the cut in shuffled reads.
 *
 * @evidence contracts/development/common.md#meaningful-documentation A run cut in double flight keeps its scheduled next strike and its first landing.
 * @evidence contracts/development/testing.md#behavioral-verification Plans steps from a flying entry state and follows public connected sprint segments through the inherited airborne window.
 * @evidence contracts/development/testing.md#independent-expectations The outgoing strike time, airborne feet and displayed ankle positions supply the incoming segment's boundary expectations.
 */
describe("planWalkSteps flight cut", () => {
  test("keeps a run's airborne feet and next strike across a double-flight cut", async () => {
    await flightCut();
    await flightCutPlayback();
  });
});

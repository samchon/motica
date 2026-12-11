import {
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanReach,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareReleaseHand } from "../throwing/prepareReleaseHand";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanCustody,
  AutoMovieMotionHumanEntry,
  AutoMovieMotionHumanFoot,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPose,
  AutoMovieMotionHumanReach,
  AutoMovieMotionHumanTrunk,
} from "../../authoring";
import {
  portableHumanPropSphere,
} from "../prop-contact/portableHumanPropSphere";
import type {
  IWindmillSportBallThrow,
} from "./prepare-windmill-sport-ball-throw/IWindmillSportBallThrow";
import type { Instant } from "./prepare-windmill-sport-ball-throw/Instant";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanEntryHeld } from "../action-entry/requireHumanEntryHeld";
import { admitHumanEntryPlanted } from "../action-entry/requireHumanEntryPlanted";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * Compose a one-revolution delivery, lead-foot loading and a shallow launch.
 *
 * WBSC 2026–2029 Fast Pitch rule 4.3.3 describes the underhand release,
 * continuous arm, forward follow-through and permitted pivot-foot drag.
 * Oliver and Plummer (2011, PMID 21678150) measured loading at stride-foot
 * contact. Oliver et al. (2021, PMC8358524) measure the pelvis and trunk at
 * foot contact and release. The clock and amplitudes below stage those
 * landmarks in a staged delivery.
 */
export function prepareWindmillSportBallThrow(
  context: IAutoMovieMotionHumanActionContext<IWindmillSportBallThrow>,
): ReturnType<typeof prepareHumanSupportedAction> {
  const { side, ball, stride, target }: IWindmillSportBallThrow = context.params;
  if (context.carrier !== undefined)
    return refuseHumanMotion({
      kind: "base",
      axis: "over",
      value: context.carrier.name,
      reason: "the windmill delivery needs ground contact for its stride",
      fix: "start the delivery from two planted feet on the ground",
    }, context.offset);
  const standing: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["standing"]);
  if (!standing.success) return standing;
  const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
  if (!planted.success) return planted;
  const lead: AutoMovieHumanSide = side === "left" ? "right" : "left";
  if (AutoMovieMotionHumanEntry.support(context, `${side}Foot`)?.support.kind !== "ground" ||
      AutoMovieMotionHumanEntry.support(context, `${lead}Foot`)?.support.kind !== "ground")
    return refuseHumanMotion({
      kind: "base",
      axis: "base",
      value: context.entry.base.kind,
      reason: "the drive and stride feet need stationary ground plants at entry",
      fix: "enter from a two-foot ground stand",
    }, context.offset);
  const held: ReturnType<typeof admitHumanEntryHeld> = admitHumanEntryHeld(context, { prop: ball, side, axis: "ball" });
  if (!held.success) return held;
  const found: ReturnType<typeof readHumanValidation<IAutoMovieMotionHumanPropReader>> =
    readHumanValidation(context, (): IAutoMovieMotionHumanPropReader => context.prop(ball));
  if (!found.success) return found;
  const { prop }: IAutoMovieMotionHumanPropReader = found.value;
  if (portableHumanPropSphere(prop) === undefined || prop.soft !== undefined ||
      AutoMovieMotionHumanEntry.holding(context, ball).length !== 1)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "ball",
      value: ball,
      reason: "the pitch needs one rigid portable sphere held only in the throwing hand",
      fix: `enter holding a spherical sports ball solely in the ${side} hand`,
    }, context.offset);
  const distance: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("stride", stride, {
    kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "m",
  });
  if (!distance.success) return distance;

  const { yaw, root }: typeof context.entry.posture = context.entry.posture;
  const floor: IAutoMovieMotionHumanFrame.IFloor = AutoMovieMotionHumanFrame.floor(
    root,
    yaw,
  );
  if (floor.local(target).z <= stride)
    return refuseHumanMotion({
      kind: "reach",
      axis: "target",
      value: target,
      reason: "the aim point must lie ahead of the advancing pitcher",
      fix: "place the aim point ahead of the stride",
    }, context.offset, target);

  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<Instant>> = AutoMovieMotionHumanPhases.sequenceResult<Instant>(
    context,
    {
      phases: [
        { name: "windup", length: 0.67, fixed: true, event: false },
        { name: "front", length: 0.67, fixed: true, event: false },
        { name: "apex", length: 0.67, fixed: true },
        { name: "plant", length: 0.10, fixed: true },
        { name: "drag", length: 0.50, fixed: true },
        { name: "low", length: 0.50, fixed: true, event: false },
        { name: "release", length: 0.13, fixed: true },
        { name: "through", length: 0.45, fixed: true, event: false },
        { name: "follow", length: 0.58, fixed: true },
      ],
    },
  );
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<Instant> = clock.value;
  const support: ReturnType<typeof AutoMovieMotionHumanBase.footwork<Instant>> = AutoMovieMotionHumanBase.footwork(
    context,
    {
      phases,
      start: "start",
      end: "end",
      steps: [
        {
          side: lead,
          leave: "apex",
          time: "plant",
          point: "ball",
          target: foot(lead, stride),
        },
        {
          side,
          leave: "drag",
          time: "follow",
          point: "ball",
          target: foot(side, stride),
          slide: true,
        },
      ],
      sink: [{ time: "plant", depth: 0.02 * context.body.measure.stature }],
    },
  );
  return prepareHumanSupportedAction(context, phases, withContactWarnings(support, clock), (base: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> => {
  const based: IAutoMovieMotionHumanActionContext = AutoMovieMotionHumanAuthoring.over(
    context,
    [base],
  );
  const mirror: number = side === "left" ? 1 : -1;
  // Open toward the throwing arm at plant and unwind toward the target
  // before release while the stride foot still bears.
  const trunk: ReturnType<typeof AutoMovieMotionHumanTrunk.turn<Instant>> = AutoMovieMotionHumanTrunk.turn(
    based,
    {
      phases,
      by: { type: "yaw", degrees: mirror * 20 },
      start: "apex",
      end: "release",
      rise: phases.time("plant") - phases.time("apex"),
      fall: phases.time("release") - phases.time("plant"),
      righting: true,
    },
  );
  if (!trunk.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base, parts: [trunk] });

  const chest: IAutoMovieMotionFrameTarget = { type: "link", link: "chest" };
  const thorax: ReturnType<typeof entry> = entry(chest);
  if (!thorax.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base, parts: [trunk, thorax] });
  const upperArm: ReturnType<typeof entry> = entry({ type: "link", link: `${side}UpperArm` });
  if (!upperArm.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases, base, parts: [trunk, withContactWarnings(upperArm, thorax)],
    });
  const thigh: ReturnType<typeof entry> = entry({ type: "link", link: `${side}UpperLeg` });
  if (!thigh.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases, base, parts: [trunk, withContactWarnings(thigh, thorax, upperArm)],
    });
  const hand: ReturnType<typeof entry> = entry({ type: "link", link: `${side}Hand` });
  if (!hand.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases, base, parts: [trunk, withContactWarnings(hand, thorax, upperArm, thigh)],
    });
  const shoulder: IAutoMovieRigidTransform = {
    position: upperArm.value.position,
    rotation: floor.turn,
  };
  const course: IAutoMovieMotionFrameTarget = {
    type: "offset",
    of: chest,
    transform: AutoMovieEngineRigidTransform.prepareRelative(thorax.value)(
      shoulder,
    ),
  };
  const local: (world: IAutoMovieVector3) => IAutoMovieVector3 = AutoMovieEngineRigidTransform.prepareLocalPoint(
    shoulder,
  );
  const hip: IAutoMovieVector3 = local(
    thigh.value.position,
  );
  const arm: number = context.body.measure.upperArm + context.body.measure.forearm;
  function point(outward: number, height: number, forward: number): IAutoMovieVector3 {
    return { x: mirror * outward * arm, y: height * arm, z: forward * arm };
  }
  const wrist: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareRelative(shoulder)(
    hand.value,
  );
  // Release falls inside the forward reach from the low point, so the hand
  // keeps moving at release. The two outward keys clear the trunk on the
  // way down and on the return to the entered arm.
  const landmarks: readonly (readonly [Instant, IAutoMovieVector3])[] = [
    ["front", point(0.30, 0.05, 0.62)],
    ["apex", point(0.35, 0.77, 0.02)],
    ["plant", point(0.42, 0.20, -0.58)],
    ["low", point(0.44, -0.62, -0.33)],
    ["through", { ...point(0.25, 0, 0.20), y: hip.y - 0.035 * arm }],
    ["follow", point(0.40, -0.44, 0.56)],
  ];
  const delivery: ReturnType<typeof AutoMovieMotionHumanReach.arm<Instant>> = AutoMovieMotionHumanReach.arm(
    AutoMovieMotionHumanAuthoring.over(based, [trunk.value]),
    {
      phases,
      side,
      start: "start",
      back: "end",
      recourse: [],
      stages: landmarks.map(
        ([start, position]): IAutoMovieMotionHumanReach.IStage<Instant> => ({
          type: "goal",
          start,
          touch: true,
          goal: {
            effector: { type: "hand", side, surface: "wrist" },
            target: {
              type: "offset",
              of: course,
              transform: { position, rotation: wrist.rotation },
            },
            align: "frame",
          },
        }),
      ),
    },
  );
  const delivered: typeof delivery = withContactWarnings(delivery, thorax, upperArm, thigh, hand);
  if (!delivery.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base, parts: [trunk, delivered] });
  // The free arm opens with the turn so the advancing thigh clears its hand.
  const balance: ReturnType<typeof AutoMovieMotionHumanPose.add<Instant>> = AutoMovieMotionHumanPose.add(
    context,
    {
      phases,
      start: "start",
      end: "end",
      rise: phases.time("apex"),
      fall: phases.end - phases.time("follow"),
      angles: { [`${lead}UpperArm`]: [0, 12, 0] },
    },
  );
  if (!balance.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base, parts: [trunk, delivered, balance] });
  const launch: ReturnType<typeof AutoMovieMotionHumanCustody.prepareLaunch<Instant>> = AutoMovieMotionHumanCustody.prepareLaunch(
    AutoMovieMotionHumanAuthoring.over(based, [trunk.value, delivery.value]),
    {
      phases,
      prop: ball,
      sides: [side],
      time: "release",
      aim: {
        type: "angle",
        elevation: 2,
        tolerance: 0,
        target: {
          type: "world",
          transform: { position: target, rotation: floor.turn },
        },
      },
    },
  );
  if (!launch.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base, parts: [trunk, delivered, balance, launch] });
  if (AutoMovieEngineVector3.dot(launch.value.launches[0]!.velocity, floor.forward) <= 0) {
    const refused: ReturnType<typeof humanValidationFailure> = humanValidationFailure(context, [{
      kind: "reach",
      axis: "target",
      value: target,
      reason: "the aimed flight must travel forward from the ball's release",
      fix: "place the aim farther ahead of the pitcher",
    }], phases.time("release"), target);
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases, base, parts: [trunk, delivered, balance, withContactWarnings(refused, launch)],
    });
  }
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base,
    parts: [
      trunk,
      delivered,
      balance,
      ...prepareReleaseHand(context, {
        phases,
        side,
        shape: "flat",
        start: "release",
      }, launch),
    ],
    decisive: "release",
  });

  });

  function entry(target: IAutoMovieMotionFrameTarget): ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> {
    return AutoMovieMotionHumanFrame.prepareAt(context, { target })(0);
  }

  function foot(footSide: AutoMovieHumanSide, travel: number): IAutoMovieMotionFrameTarget {
    const ball: IAutoMovieMotionHumanFoot.ISocket = AutoMovieMotionHumanFoot.prepareSockets(context, { side: footSide })()[1]!;
    return {
      type: "world",
      transform: {
        position: AutoMovieEngineVector3.addScaled(
          ball.point,
          floor.forward,
          travel,
        ),
        rotation: context.entry.feet[footSide].rotation,
      },
    };
  }
}

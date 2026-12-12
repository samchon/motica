import type {
  AutoMovieHumanSide,
  IAutoMovieMotionClock,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanClimbStairsFlight,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanLean,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanStep,
  IAutoMovieMotionHumanTrunk,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDominance } from "../../../authoring/AutoMovieMotionHumanDominance";
import { humanPostureHeading } from "../../body-kinematics/humanPostureHeading";
import { prepareLowerHumanPosture } from "../../body-kinematics/prepareLowerHumanPosture";
import { on as humanSupportCarryOn } from "../../carrier-support/human-support-carry/on";
import { prepareSwungArms } from "../../carrier-support/prepareSwungArms";
import { prepareHumanFrame } from "../../floor-support/crawl/prepareHumanFrame";
import type { IStandFootprints } from "../../foot-support/IStandFootprints";
import { standFootprints } from "../../foot-support/standFootprints";
import { WALK_LEAN } from "../../locomotion/WALK_LEAN";
import { prepareStandRoot } from "../../locomotion/prepareStandRoot";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";
import { readHumanPropBinding } from "../../human-performance-reading/readHumanPropBinding";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { composeMotionHumanAction } from "../../phase-clock/composeMotionHumanAction";
import { motionClock } from "../../phase-clock/motionClock";
import { prepareHipJoints } from "../../rider-placement/equestrian/prepareHipJoints";
import { humanBaseStill } from "../../stance-preparation/humanBaseStill";
import { prepareHumanTrunkPoseIncline } from "../../trunk-pose/prepareHumanTrunkPoseIncline";
import { prepareHumanTrunkPosePivot } from "../../trunk-pose/prepareHumanTrunkPosePivot";
import { CLIMB_STAIRS_BOUNDS_EDGE_MARGIN } from "../CLIMB_STAIRS_BOUNDS_EDGE_MARGIN";
import { type IClimbStairsPrintsEntry } from "../IClimbStairsPrintsEntry";
import { type IClimbStairsPrintsPrints } from "../IClimbStairsPrintsPrints";
import { type IClimbStairsPrintsStep } from "../IClimbStairsPrintsStep";
import { type IClimbStairsToesFrame } from "../IClimbStairsToesFrame";
import type { IHumanFramePrepared } from "../IHumanFramePrepared";
import { climbStairsCarryBoarded } from "../climbStairsCarryBoarded";
import { climbStairsPlants } from "../climbStairsPlants";
import { climbStairsPrintsSchedule } from "../climbStairsPrintsSchedule";
import { prepareClimbStairsCarry } from "../prepareClimbStairsCarry";
import { prepareClimbStairsFeet } from "../prepareClimbStairsFeet";
import { prepareClimbStairsFlightFlight } from "../prepareClimbStairsFlightFlight";
import { prepareClimbStairsPelvis } from "../prepareClimbStairsPelvis";
import { prepareClimbStairsPrints } from "../prepareClimbStairsPrints";
import { prepareClimbStairsProfile } from "../prepareClimbStairsProfile";
import { prepareClimbStairsRail } from "../prepareClimbStairsRail";
import { prepareClimbStairsRocker } from "../prepareClimbStairsRocker";
import { prepareClimbStairsSwing } from "../prepareClimbStairsSwing";
import { prepareClimbStairsToes } from "../prepareClimbStairsToes";
import { prepareClimbStairsWeight } from "../prepareClimbStairsWeight";
import type { ClimbStairsLeg } from "./ClimbStairsLeg";
import type { IClimbStairsFrame } from "./IClimbStairsFrame";
import type { IClimbStairsLegStep } from "./IClimbStairsLegStep";
import type { IClimbStairsSchedule } from "./IClimbStairsSchedule";
import type { IClimbStairsStepValues } from "./IClimbStairsStepValues";
import { prepareClimbStairsLeg } from "./prepareClimbStairsLeg";
import { scheduleClimbStairs } from "./scheduleClimbStairs";

/**
 * The climb's plan over the act's duration.
 */
export function climb<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  p: IAutoMovieMotionHumanStep.IClimb<Instant>,
  values: IClimbStairsStepValues,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, IAutoMovieMotionHumanActionPlan | null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const lead: AutoMovieHumanSide = AutoMovieMotionHumanDominance.foot(
    context,
    p.lead,
  );
  // The feet leave the floor from the entry; the treads repeat the settled
  // stance's flat feet (`stand.footprints`).
  const opening: ReturnType<typeof standFootprints> = standFootprints(context);
  if (!opening.success) return opening;
  const stood: IStandFootprints = opening.value;
  const standing: IAutoMovieMotionHumanPosture = stood.standing;
  const entered: Record<AutoMovieHumanSide, IAutoMovieMotionHumanFoot.IPlacement> =
    stood.entered;
  const flats: Record<AutoMovieHumanSide, IAutoMovieMotionHumanFoot.IPlacement> =
    stood.settled;
  const yaw: number = standing.yaw;
  const flight: ReturnType<ReturnType<typeof prepareClimbStairsFlightFlight>> =
    prepareClimbStairsFlightFlight(body)(standing, p, values.start, values.count);
  if (!flight.success) return withContactWarnings(humanValidationFailure(context, flight.errors), opening, flight);
  const stairs: IAutoMovieMotionHumanClimbStairsFlight.IFlight = flight.value;
  const framed: IHumanFramePrepared = prepareHumanFrame(stairs.frame);
  const sign: number = stairs.direction === "up" ? 1 : -1;

  // Footprints: the settled flat sole on its tread at the standing lateral
  // place.
  const footing: IClimbStairsPrintsPrints = prepareClimbStairsPrints(
    body,
    entered,
    flats,
    stairs,
    framed,
    sign,
    values.edge,
  );
  const goals: IClimbStairsPrintsPrints["goals"] = footing.goals;
  const print: IClimbStairsPrintsPrints["print"] = footing.print;

  // The height asked of a swinging ankle along the flight: every sole point
  // on or above the surface under it, and the clearance above an edge it is
  // passing.
  const profile: (z: number) => number = prepareClimbStairsProfile(
    stairs,
    values.edge - CLIMB_STAIRS_BOUNDS_EDGE_MARGIN,
    values.clearance,
  );

  // The step schedule: which foot goes to which tread, in order.
  const steps: IClimbStairsPrintsStep[] = climbStairsPrintsSchedule(
    p.pattern ?? "stepOverStep",
    stairs.count,
    lead,
  );

  // The clock: the steps share the time to the arrival in their relative
  // durations, the swing at the end of each, and the feet hold on the last
  // tread to the end.
  const duration: number = p.phases.end;
  const { moves, instants }: IClimbStairsSchedule = scheduleClimbStairs(
    steps,
    values,
    p.phases.time(p.end),
    duration,
  );
  const clock: IAutoMovieMotionClock = motionClock(duration, instants);
  const rightLoad: (t: number) => number = prepareClimbStairsWeight(
    moves,
    duration,
  );

  // The root as high as both legs reach from it.
  const lower: (
    posture: IAutoMovieMotionHumanPosture,
  ) => IAutoMovieMotionHumanPosture = prepareLowerHumanPosture(body)();
  function reached(
    posture: IAutoMovieMotionHumanPosture,
    left: IAutoMovieMotionHumanFoot.IPlacement,
    right: IAutoMovieMotionHumanFoot.IPlacement,
  ): IAutoMovieVector3 {
    return lower({
      ...posture,
      limbs: {
        ...posture.limbs,
        leftLeg: goals.left(posture, left, true),
        rightLeg: goals.right(posture, right, true),
      },
    }).root;
  }
  // The stances: both feet after each step, and the root over their middle
  // as high as both legs reach from it.
  const rootOver: ReturnType<typeof prepareStandRoot> = prepareStandRoot(body);
  function stanceOn(
    left: IAutoMovieMotionHumanFoot.IPlacement,
    right: IAutoMovieMotionHumanFoot.IPlacement,
  ): IAutoMovieVector3 {
    const root: IAutoMovieVector3 = rootOver(
      { left: left.ankle, right: right.ankle },
      yaw,
    );
    return reached(
      {
        ...standing,
        root: {
          ...root,
          y: root.y + Math.abs(left.ankle.y - right.ankle.y) / 2,
        },
      },
      left,
      right,
    );
  }
  const leftPrints: IClimbStairsPrintsEntry[] = [{ print: print.left(0) }];
  const rightPrints: IClimbStairsPrintsEntry[] = [{ print: print.right(0) }];
  const stance: IAutoMovieVector3[] = [standing.root];
  for (const move of moves) {
    if (move.side === "left")
      leftPrints.push({ print: print.left(move.level), move });
    else rightPrints.push({ print: print.right(move.level), move });
    stance.push(
      stanceOn(
        leftPrints.at(-1)!.print.placement,
        rightPrints.at(-1)!.print.placement,
      ),
    );
  }
  const prints: Record<AutoMovieHumanSide, readonly IClimbStairsPrintsEntry[]> =
    { left: leftPrints, right: rightPrints };

  // A swinging foot's path over the flight, lifted before it travels.
  const footAt: ReturnType<typeof prepareClimbStairsFeet> =
    prepareClimbStairsFeet(prints, {
      left: prepareClimbStairsSwing(framed, footing.required.left(profile)),
      right: prepareClimbStairsSwing(framed, footing.required.right(profile)),
    });
  const rootAt: (t: number) => IAutoMovieVector3 = prepareClimbStairsPelvis(
    stance,
    moves,
    duration,
  );

  // The trunk inclines forward over the climb, more ascending than on the
  // level, shared by the pelvis and the spine.
  const inclined: IAutoMovieMotionHumanTrunk.IInclineResult =
    prepareHumanTrunkPoseIncline()(
      body.upright.joints,
      p.direction === "down" ? WALK_LEAN : values.lean,
    );
  const inclination: IAutoMovieMotionHumanLean.IAngles = {
    pitch: inclined.pitch,
    roll: 0,
  };
  const pivot: ReturnType<typeof prepareHumanTrunkPosePivot> =
    prepareHumanTrunkPosePivot(body);
  // The pelvis and both feet at a second, the root as high as both legs
  // reach (`prepareLowerHumanPosture`, closed form).
  function frameAt(
    posture: IAutoMovieMotionHumanPosture,
    t: number,
  ): IClimbStairsFrame {
    const placed: IAutoMovieMotionHumanPosture = pivot(
      {
        ...posture,
        root: rootAt(t),
        yaw,
        joints: { ...posture.joints, ...inclined.joints },
      },
      inclination,
    );
    // The root stays where the swinging leg reaches its foot too, so the
    // foot keeps its clearing path.
    const feet: IClimbStairsFrame["feet"] = {
      left: footAt.left(t),
      right: footAt.right(t),
    };
    const root: IAutoMovieVector3 = reached(
      placed,
      feet.left.placement,
      feet.right.placement,
    );
    return { placed, feet, root };
  }
  const hipsOf: ReturnType<typeof prepareHipJoints> = prepareHipJoints(body);
  const flexions: Record<AutoMovieHumanSide, (t: number) => number[]> =
    prepareClimbStairsToes({
      end: duration,
      breaks: { left: footAt.left.breaks, right: footAt.right.breaks },
      frameAt: (t): IClimbStairsToesFrame => {
        const { placed, feet, root } = frameAt(standing, t);
        return {
          feet,
          hips: hipsOf(root, humanPostureHeading(placed), placed.joints.hips),
        };
      },
      rightLoad,
      rockers: prepareClimbStairsRocker(body, prints),
    });
  const leftLeg: ClimbStairsLeg = prepareClimbStairsLeg(
    body,
    "left",
    goals.left,
    yaw,
    flexions.left,
  );
  const rightLeg: ClimbStairsLeg = prepareClimbStairsLeg(
    body,
    "right",
    goals.right,
    yaw,
    flexions.right,
  );
  const legs: IAutoMovieMotionHumanPrimitive = {
    channels: ["root", "trunk", "leftLeg", "rightLeg"],
    reads: ["root", "trunk", "leftLeg", "rightLeg"],
    start: 0,
    end: duration,
    write: (
      posture: IAutoMovieMotionHumanPosture,
      t: number,
      _before?: IAutoMovieMotionHumanPrimitive.Reader,
    ): IAutoMovieMotionHumanPosture => {
      const { placed, feet, root }: IClimbStairsFrame = frameAt(posture, t);
      const left: IClimbStairsLegStep = leftLeg(t, root, feet.left);
      const right: IClimbStairsLegStep = rightLeg(t, root, feet.right);
      return {
        ...placed,
        root,
        joints: {
          ...placed.joints,
          ...(left.toes === undefined ? {} : { leftToes: left.toes }),
          ...(right.toes === undefined ? {} : { rightToes: right.toes }),
        },
        limbs: { ...posture.limbs, leftLeg: left.goal, rightLeg: right.goal },
      };
    },
  };

  // Plant windows between each foot's swings, on the floor or on the flight.
  const contacts: IAutoMovieMotionHumanContactWindow[] = climbStairsPlants(
    prints,
    duration,
    {
      floor: stairs.frame.origin.y,
      riser: stairs.riser,
      sign,
      ...(p.on === undefined ? {} : { on: p.on }),
    },
  );

  // The steps over the standing entry: the plants are the part's own, so
  // the legs' claim leaves them whole, and the steps' instants are its
  // events.
  const composed: ReturnType<typeof composeMotionHumanAction> = composeMotionHumanAction({
    base: humanBaseStill(duration, standing),
    clock: p.phases.clock,
    primitives: [legs],
  });
  if (!composed.success) return withContactWarnings(composed, opening, flight);
  const planned: IAutoMovieMotionHumanActionPlan = {
    ...composed.value,
    events: [...p.phases.events(), ...clock.events()],
    contacts,
  };
  const binding: ReturnType<typeof readHumanPropBinding> | undefined =
    p.on === undefined ? undefined : readHumanPropBinding(context, p.on);
  if (binding?.success === false) return withContactWarnings(binding, opening, flight, composed);
  const prop: IAutoMovieMotionHumanPropReader | undefined = binding?.value;
  const held: ReturnType<typeof prepareClimbStairsRail> | undefined =
    p.rail === undefined ? undefined : prepareClimbStairsRail(context, planned, p.rail, p.on, prop);
  if (held?.success === false) return withContactWarnings(held, opening, flight, composed, binding);
  const railed: IAutoMovieMotionHumanActionPlan = held?.value ?? planned;

  // A flight on a moving prop is planned where it stood at the start and
  // carried by the prop. A rider already on it (an escalator's inclined
  // steps) is carried whole from the start, as a walk on a moving support
  // is; one boarding it from the floor (a turning disc's raised deck) is
  // carried footprint by footprint, a floor print staying in the world and a
  // tread print riding from its touchdown (`prepareClimbStairsCarry`).
  const moved: IAutoMovieMotionHumanActionPlan =
    p.on === undefined || prop?.prop.motion === undefined
      ? railed
      : climbStairsCarryBoarded(context)
        ? humanSupportCarryOn(context.offset, railed, prop, prop.frame(context.offset))
        : prepareClimbStairsCarry(context.offset, railed, p.on, prop);
  // The arms the climb leaves hanging are let out of the thighs the steps
  // raise and spread under them (`prepareSwungArms`); a hand on the rail is
  // the rail's.
  const arms: ReturnType<typeof prepareSwungArms> = prepareSwungArms(
    moved,
    body,
    (["left", "right"] as const).filter(
      (side: AutoMovieHumanSide): boolean => p.rail?.hand !== side,
    ),
  );
  return withContactWarnings({ success: true, value: arms }, opening, flight, composed, binding, held);
}

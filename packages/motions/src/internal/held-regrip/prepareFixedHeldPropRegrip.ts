import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanHeld,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanProp,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { prepareOffset as humanHandPrepareOffset } from "../hand-placement/human-hand/prepareOffset";
import { humanHeldHold } from "../held-prop/humanHeldHold";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { prepareMotionIntervalProgress } from "../phase-clock/prepareMotionIntervalProgress";
import { prepareCustodyAxialTurn } from "../prepared-tracks/prepareCustodyAxialTurn";
import { humanCustodyGrip } from "../prop-custody/humanCustodyGrip";
import { prepareCustodyRollOffset } from "../prop-custody/prepareCustodyRollOffset";
import { prepareHumanRegripShift } from "./humanRegripShifted";
import { readHumanRegripSite } from "./humanRegripSite";
import { humanRegripStill } from "./humanRegripStill";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Move a rigid prop on its current grip without publishing a second hold.
 *
 * A twist moves the wrist about a fixed axis. A shift or roll moves the
 * prop against the still wrist by sampling the prepared in-hand offset.
 */
export function prepareFixedHeldPropRegrip(
  context: IAutoMovieMotionHumanActionContext,
  held: IAutoMovieMotionHumanHeld.IHeld,
  move: Exclude<IAutoMovieMotionHumanCustody.IRegripMove, { type: "pass" }>,
  { start, end, motionEnd }: IWindow,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const film: number = context.offset + start;
  if (start < 0 || end > motionEnd)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "to",
      value: end,
      reason: "the complete regrip window must lie within its action",
      fix: "place both regrip boundaries within the action phases",
    }, film);

  const { side, prop: subject, frame: initial } = held;
  const prop: IAutoMovieMotionHumanProp = context.prop(subject).prop;
  const id: string = move.type === "twist" ? move.axis : move.site.site;
  const located: ReturnType<typeof readHumanRegripSite> = readHumanRegripSite(prop, id, film);
  if (!located.success) return located;
  const site: NonNullable<typeof located.value> = located.value;
  const other: "left" | "right" = side === "left" ? "right" : "left";
  if (
    context.entry.holds[other] === subject ||
    prop.fixed === true ||
    prop.motion !== undefined ||
    prop.soft !== undefined ||
    prop.point !== undefined ||
    prop.poseAt !== undefined ||
    (prop.hasArticulations ??
      (prop.articulate !== undefined || prop.articulateSite !== undefined)) ||
    site.rides !== undefined
  )
    return refuseHumanMotion({
      kind: "affordance",
      axis: "prop",
      value: subject,
      reason: "the regrip needs one holding hand and rigid prop geometry",
      fix: "use a portable rigid prop with a grip site fixed in its own frame",
    }, film);

  if (move.type === "twist") {
    const turned: ReturnType<typeof prepareCustodyAxialTurn> = prepareCustodyAxialTurn(context, held, site, move.angle, {
        start, end, through: motionEnd, motionEnd,
    });
    if (!turned.success) return turned;
    const value: ReturnType<typeof joinHumanParts> = joinHumanParts([
      turned.value,
      prepareHumanPart({
        contacts: [humanCustodyGrip(side, subject, 0, 1)],
        holds: [humanHeldHold(context, held)],
      }),
    ]);
    return { ...turned, value };
  }
  const shifted: ReturnType<typeof prepareShift> =
    move.type === "roll"
      ? prepareCustodyRollOffset(context, held, site, start)
      : prepareShift(context, { side, initial, prop, site, film });
  if (!shifted.success) return shifted;
  const displacement: NonNullable<typeof shifted.value> = shifted.value;
  const final: IAutoMovieRigidTransform = displacement(1);
  const from: number = start / motionEnd;
  const to: number = end / motionEnd;
  const progress: (ratio: number) => number =
    prepareMotionIntervalProgress(from, to);

  const { hand, goal } = humanRegripStill(context, side);
  const limb: "leftArm" | "rightArm" = `${side}Arm`;
  const fixed: IAutoMovieHumanLimbGoal = {
    point: hand.position,
    rotation: hand.rotation,
    bend: goal.bend,
    reach: "exact",
  };
  const posture: IAutoMovieMotionHumanPosture = {
    ...context.entry.posture,
    limbs: { [limb]: fixed },
  };
  // A roll that remains on the same round affordance retains its known site.
  // A moving registration to another site has no single site for this hold.
  const retained =
    move.type === "roll" && site.symmetry === "round" && held.site === id
      ? held
      : { ...held, site: undefined, grip: undefined, axialRoll: undefined };
  const value: ReturnType<typeof prepareHumanPlan> = prepareHumanPlan(
    {
      end: motionEnd,
      events: [],
      posture: (): IAutoMovieMotionHumanPosture => posture,
      contacts: [
        {
          ...humanCustodyGrip(side, subject, 0, 1),
          inHand(ratio: number): IAutoMovieRigidTransform {
            if (ratio <= from) return IDENTITY;
            if (ratio >= to) return final;
            return displacement(progress(ratio));
          },
        },
      ],
      holds: [humanHeldHold(context, retained)],
    },
    { name: `regrip:${side}:${subject}`, start, end, channels: [limb] },
  );
  return { ...shifted, value };
}

interface IShift {
  side: IAutoMovieMotionHumanHeld.IHeld["side"];
  initial: IAutoMovieRigidTransform;
  prop: IAutoMovieMotionHumanProp;
  site: IAutoMovieAffordance;
  film: number;
}

/** Bind the translation and turn between two fixed grip registrations. */
function prepareShift(
  context: IAutoMovieMotionHumanActionContext,
  { side, initial, prop, site, film }: IShift,
): IAutoMovieResult<(u: number) => IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
  const socket: IAutoMovieVector3 = humanHandPrepareOffset(
    context.body, side, "grip",
  )().point;
  const grasp: ReturnType<typeof prepareHumanRegripShift> = prepareHumanRegripShift(
    context,
    side,
    prop,
    IDENTITY,
    site,
    socket,
    film,
  );
  if (!grasp.success) return grasp;
  const settled: IAutoMovieRigidTransform = grasp.value;
  const inverse: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.inverse(initial);
  const final: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareCompose(settled)(inverse);
  const position: (u: number) => IAutoMovieVector3 =
    AutoMovieEngineVector3.prepareLerp(initial.position, settled.position);
  const rotation: (u: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareSlerp(IDENTITY.rotation, final.rotation);
  function value(u: number): IAutoMovieRigidTransform {
    const turn: IAutoMovieQuaternion = rotation(u);
    // Drake's rigid composition gives D * start = sampled offset.
    return {
      position: AutoMovieEngineVector3.subtract(
        position(u),
        AutoMovieEngineQuaternion.rotateVector(turn, initial.position),
      ),
      rotation: turn,
    };
  }
  return { ...grasp, value };
}

/** Action seconds at the move's boundaries and the end of its action. */
interface IWindow {
  start: number;
  end: number;
  motionEnd: number;
}

const IDENTITY: IAutoMovieRigidTransform = {
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
};

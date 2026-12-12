import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineGravity,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEdgeRescue,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { LIE_DOWN_POSES } from "../floor-support/recovery/LIE_DOWN_POSES";
import {
  prepareStuntFallLowest,
} from "../human-reaction/fall/stunt-fall-pose/prepareStuntFallLowest";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import type { IEdgeRescueScene } from "./IEdgeRescueScene";
import { edgeRescueTimeline } from "./edgeRescueTimeline";

/** Place the shared grip from the ledge, refusing unsupported or overextended reaches. */
export function prepareEdgeRescueScene(
  context: IAutoMovieMotionHumanActionContext,
  p: IAutoMovieMotionHumanEdgeRescue.IParams,
  rescuer: IAutoMovieMotionHumanBody,
  faller: IAutoMovieMotionHumanBody,
): IAutoMovieResult<IEdgeRescueScene, IAutoMovieMotionError, null> {
  const reader: IAutoMovieMotionHumanPropReader = context.prop(p.ledge);
  const edge: IAutoMovieAffordance | undefined =
    reader.prop.affordances?.find(
      (item: IAutoMovieAffordance): boolean =>
        item.id === p.edge && item.kind === "ledge",
    );
  if (edge === undefined)
    return refusal(context, "edge", p.edge, `${p.ledge} has no ledge ${p.edge}`);
  const world: IAutoMovieRigidTransform = reader.frame(context.offset);
  const turn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
    world.rotation,
    edge.frame.rotation,
  );
  const along: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    turn,
    {
      x: 1,
      y: 0,
      z: 0,
    },
  );
  const out: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(turn, {
    x: 0,
    y: 0,
    z: 1,
  });
  const lip: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    AutoMovieEngineVector3.add(
      world.position,
      AutoMovieEngineQuaternion.rotateVector(
        world.rotation,
        edge.frame.translation,
      ),
    ),
    AutoMovieEngineVector3.scale(along, p.along ?? 0),
  );
  const hold: number = p.hold ?? HOLD;
  if (hold < DROP)
    return refusal(
      context,
      "hold",
      hold,
      `the rescuer needs ${DROP} s to get down at the lip before the grip goes`,
    );

  // The pull the rescuer's supports must hold, and the margin behind the lip.
  const g: number = AutoMovieEngineGravity.STANDARD;
  const pull: number =
    (faller.massModel.mass * g) / Math.exp((LIP_FRICTION * Math.PI) / 2);
  const holdable: number = GROUND_FRICTION * rescuer.massModel.mass * g;
  const holds: boolean = (p.outcome ?? "caught") === "caught";
  if (holds && pull > holdable)
    return refusal(
      context,
      "partner",
      p.partner,
      `the faller's pull over the lip, ${pull.toFixed(0)} N, exceeds the ${holdable.toFixed(0)} N the rescuer's supports hold`,
    );
  const reach: number = p.reach ?? REACH;
  const margin: number = COM_BEHIND * rescuer.measure.hipHeight - reach;
  if (margin < MARGIN)
    return refusal(
      context,
      "reach",
      reach,
      `the rescuer's centre of mass would lie ${margin.toFixed(3)} m behind the lip, under the ${MARGIN} m margin`,
    );

  // The grip most of an arm below the prone rescuer's shoulders, which lie
  // `reach` past the lip at the height the lying pose holds them over the
  // top.
  // The arm to the grip's centre in the hand: the upper arm, the forearm and
  // half the hand.
  const arm: number =
    rescuer.measure.upperArm +
    rescuer.measure.forearm +
    rescuer.measure.hand / 2;
  const shoulder: number = proneShoulder(rescuer);
  const grip: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    AutoMovieEngineVector3.add(lip, AutoMovieEngineVector3.scale(out, reach)),
    { x: 0, y: shoulder - HANG * arm, z: 0 },
  );
  return { success: true, value: edgeRescueTimeline({ lip, reach, out, along, hold, holds, grip }) };
}

/** Read the shoulder height above the prone support surface in metres. */
function proneShoulder(body: IAutoMovieMotionHumanBody): number {
  const prone: IAutoMovieMotionHumanPosture = {
    root: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: LIE_DOWN_POSES.prone.pitch,
    roll: LIE_DOWN_POSES.prone.roll,
    joints: LIE_DOWN_POSES.prone.joints,
    limbs: {},
  };
  const bones: IAutoMovieResolvedBones = preparePoseBones(body)(
    prepareResolveHumanPosture(body)(prone).pose,
  );
  return (
    (bones[AutoMovieEngineBoneIndex.leftUpperArm]!.worldPosition.y +
      bones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition.y) /
      2 -
    prepareStuntFallLowest(body)(prone)
  );
}

/** Report an infeasible grip or reach before placing the rescue. */
function refusal(
  context: IAutoMovieMotionHumanActionContext,
  axis: string,
  value: unknown,
  reason: string,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return humanValidationFailure(context, [{
    kind: "reach",
    axis,
    value,
    reason,
    fix: "brace a heavier rescuer, reach less far over, or let the catch miss",
  }]);
}

/** Default seconds of staged hang before release. */
const HOLD: number = 1.2;

/** Minimum seconds to get down to the lip. */
const DROP: number = 0.8;

/** Default shoulder reach beyond the lip in metres. */
const REACH: number = 0.1;

/** Fraction of arm length below the shoulders at the hanging grip. */
const HANG: number = 0.95;

/** Dimensionless static friction of the rescuer on the ledge. */
const GROUND_FRICTION: number = 0.6;

/** Dimensionless arm friction at the quarter-turn around the lip. */
const LIP_FRICTION: number = 0.5;

/** Centre of mass behind the prone shoulders, in hip heights. */
const COM_BEHIND: number = 0.45;

/** Minimum centre-of-mass distance behind the lip in metres. */
const MARGIN: number = 0.15;

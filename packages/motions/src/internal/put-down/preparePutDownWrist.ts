import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanPutDown,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import { prepareHumanArmReachAttitude } from "../arm-joint-range/prepareHumanArmReachAttitude";
import { prepareHumanGraspSearch } from "../body-kinematics/prepareHumanGraspSearch";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { prepareReaches as pickUpPosturePrepareReaches } from "../pickup/pick-up-posture/prepareReaches";
import type { IPreparedPutDownWrist } from "./IPreparedPutDownWrist";
import type { IPutDownWrist } from "./IPutDownWrist";
import { PUT_DOWN_HEADINGS } from "./PUT_DOWN_HEADINGS";
import { preparePutDownTarget } from "./preparePutDownTarget";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The wrist a put down lays its prop with: the rigid hand-to-prop offset the
 * grip keeps (the displayed hand and prop at the start), then the hand that
 * holds the prop at its destination by that offset. A declared resting attitude
 * is laid exactly, at the asked heading or the nearest the arm meets
 * (`humanArmReachAttitude`); a placement on the performer's
 * bone or another prop's socket is laid on that frame; a free placement keeps
 * an authored heading, or rests at whichever heading the arm can lay it down at
 * exactly (`HumanGraspSearch` over `putDown.HEADINGS`).
 * Parameter context: The put down's context.
 * Parameter side: The holding hand.
 * Parameter body: The performer's body.
 * Parameter held: The first posture to try.
 * Parameter rested: How far from its socket, world metres, a prop set through
 * an opening rests (`putDownAperture`); on the socket when absent.
 * Returns: The first wrist and the same placement prepared on another posture.
 * When no destination is named.
 */
export function preparePutDownWrist(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPutDown.IParams>,
  side: AutoMovieHumanSide,
  body: IAutoMovieMotionHumanBody,
  held: IAutoMovieMotionHumanPosture,
  rested?: IAutoMovieVector3,
): IAutoMovieResult<IPreparedPutDownWrist, IAutoMovieMotionError, null> {
  // The hand-to-prop offset the grip keeps, from the displayed frames now.
  const handBone: `${AutoMovieHumanSide}Hand` = `${side}Hand`;
  const hand: IAutoMovieResolvedBone = preparePoseBones(body, [handBone])(
    context.entry.pose,
  )[AutoMovieEngineBoneIndex[handBone]]!;
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, context.params.prop);
  if (!binding.success) return binding;
  const reader: IAutoMovieMotionHumanPropReader = binding.value;
  const prop: IAutoMovieRigidTransform = reader.frame(context.offset);
  const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    hand.worldRotation,
  );
  const offset: IAutoMovieRigidTransform = {
    position: AutoMovieEngineQuaternion.rotateVector(
      inverse,
      AutoMovieEngineVector3.subtract(prop.position, hand.worldPosition),
    ),
    rotation: AutoMovieEngineQuaternion.multiply(inverse, prop.rotation),
  };

  // The prop's resting frame, then the hand that holds it there.
  function heading(q: IAutoMovieQuaternion): number {
    const f: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(q, {
      x: 0,
      y: 0,
      z: 1,
    });
    return (Math.atan2(f.x, f.z) * 180) / Math.PI;
  }
  // Turn the prop's declared rest attitude to the requested heading.
  const authored: IAutoMovieQuaternion = reader.prop.frame.rotation;
  const declaredHeading: number = heading(authored);
  const unhold: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    offset.rotation,
  );
  const aboutUp: (degrees: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });
  function holding(yaw: number): IAutoMovieMotionHumanHand.IWrist {
    const rest: IAutoMovieQuaternion = AutoMovieEngineQuaternion.normalize(
      AutoMovieEngineQuaternion.multiply(
        aboutUp(yaw - declaredHeading),
        authored,
      ),
    );
    const r: IAutoMovieQuaternion = AutoMovieEngineQuaternion.normalize(
      AutoMovieEngineQuaternion.multiply(rest, unhold),
    );
    return {
      point: AutoMovieEngineVector3.subtract(
        context.params.to!,
        AutoMovieEngineQuaternion.rotateVector(r, offset.position),
      ),
      rotation: r,
    };
  }

  // An authored heading is kept; otherwise the prop may rest at whichever
  // heading the arm can lay it down at exactly.
  const bendOf: ReturnType<typeof AutoMovieMotionHumanBend.prepareHang> =
    AutoMovieMotionHumanBend.prepareHang(body, side);
  const firstBend: IAutoMovieVector3 = bendOf(held);
  const on: IAutoMovieMotionHumanPutDown.IParams["on"] = context.params.on;
  const onto: IAutoMovieMotionHumanPutDown.IParams["onto"] =
    context.params.onto;
  const target: ReturnType<typeof preparePutDownTarget> = preparePutDownTarget(context);
  if (!target.success) return target;
  const socket: IAutoMovieRigidTransform | undefined = target.value((): IAutoMoviePose => context.entry.pose);
  const wearing: IAutoMovieRigidTransform | undefined =
    socket === undefined || rested === undefined
      ? socket
      : {
          position: AutoMovieEngineVector3.add(socket.position, rested),
          rotation: socket.rotation,
        };
  if (wearing === undefined && context.params.to === undefined)
    return { ...refuseHumanMotion({
      kind: "parameter",
      axis: "to",
      value: "absent",
      feasible: { kind: "alternatives", values: ["at", "on", "onto"] },
      reason:
        "a put down names where the prop goes: a place, a bone or another prop's socket",
      fix: "give `at`, a world point, `on`, a bone of the performer and the prop's frame on it, or `onto`, another prop's socket",
    }, context.offset), ...(target.warnings === undefined ? {} : { warnings: target.warnings }) };
  // A declared resting attitude is laid exactly, through the same grip.
  const attitude: IAutoMovieQuaternion | undefined =
    wearing === undefined ? context.params.rotation : undefined;
  let choose: Placement;
  if (attitude !== undefined) {
    const asked: IAutoMovieQuaternion = AutoMovieEngineQuaternion.normalize(
      AutoMovieEngineQuaternion.multiply(
        AutoMovieEngineQuaternion.normalize(attitude),
        unhold,
      ),
    );
    function at(rotation: IAutoMovieQuaternion): IAutoMovieVector3 {
      return AutoMovieEngineVector3.subtract(
        context.params.to!,
        AutoMovieEngineQuaternion.rotateVector(rotation, offset.position),
      );
    }
    if (context.params.yaw !== undefined) {
      const fixed: IAutoMovieMotionHumanHand.IWrist = {
        point: at(asked),
        rotation: asked,
      };
      choose = () => ({ success: true, value: fixed });
    } else {
      // A card face up can turn about the vertical to the nearest heading
      // that the posture can reach without losing the laying attitude.
      const reach: ReturnType<typeof prepareHumanArmReachAttitude> =
        prepareHumanArmReachAttitude({ body, side, name: "rotation" });
      choose = (posture, bend) => {
        const fitted: ReturnType<typeof reach> = reach({
          posture,
          bend,
          requested: asked,
          axis: { x: 0, y: 1, z: 0 },
          wrist: at,
        }, context.offset);
        if (!fitted.success) return fitted;
        const { rotation }: typeof fitted.value = fitted.value;
        return { ...fitted, value: { point: at(rotation), rotation } };
      };
    }
  } else if (wearing !== undefined) {
    const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.normalize(
      AutoMovieEngineQuaternion.multiply(wearing.rotation, unhold),
    );
    const fixed: IAutoMovieMotionHumanHand.IWrist = {
      point: AutoMovieEngineVector3.subtract(
        wearing.position,
        AutoMovieEngineQuaternion.rotateVector(rotation, offset.position),
      ),
      rotation,
    };
    choose = () => ({ success: true, value: fixed });
  } else if (context.params.yaw === undefined) {
    const carriedHeading: number = heading(prop.rotation);
    const search: ReturnType<typeof prepareHumanGraspSearch> =
      prepareHumanGraspSearch(body, side, true);
    const reaches: ReturnType<ReturnType<typeof pickUpPosturePrepareReaches>> =
      pickUpPosturePrepareReaches(context, side)(context.entry.posture);
    choose = (posture, bend) => ({
      success: true,
      value: search(posture, bend)(
        (turn: number) => holding(carriedHeading + turn),
        [0],
        undefined,
        PUT_DOWN_HEADINGS,
        undefined,
        reaches,
      ).wrist,
    });
  } else {
    const fixed: IAutoMovieMotionHumanHand.IWrist = holding(context.params.yaw);
    choose = () => ({ success: true, value: fixed });
  }
  function atPosture(
    posture: IAutoMovieMotionHumanPosture,
    bend: IAutoMovieVector3,
  ): ReturnType<IPreparedPutDownWrist["refit"]> {
    const fitted: ReturnType<Placement> = choose(posture, bend);
    if (!fitted.success) return fitted;
    const value: IPutDownWrist = {
      hand,
      offset,
      bend,
      on,
      onto,
      attitude,
      chosen: fitted.value,
    };
    return { ...fitted, value };
  }
  const initial: ReturnType<typeof atPosture> = atPosture(held, firstBend);
  const warnings: readonly IAutoMovieMotionError[] = [...(target.warnings ?? []), ...(initial.warnings ?? [])];
  const metadata: Pick<typeof initial, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (!initial.success) return { ...initial, ...metadata };
  const value: IPreparedPutDownWrist = {
    first: initial.value,
    refit: (posture) => atPosture(posture, bendOf(posture)),
  };
  return { ...target, value, ...metadata };
}

type Placement = (
  posture: IAutoMovieMotionHumanPosture,
  bend: IAutoMovieVector3,
) => IAutoMovieResult<IAutoMovieMotionHumanHand.IWrist, IAutoMovieMotionError, null>;

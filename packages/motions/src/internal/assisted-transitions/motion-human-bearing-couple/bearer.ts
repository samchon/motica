import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineMotionStack,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  AutoMovieHumanoidRegion,
  AutoMovieMotionHumanChannel,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionCoupling,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBearing,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanCarried,
  IAutoMovieMotionHumanCarriedCouplingLoad,
  IAutoMovieMotionHumanCarriedCouplingPose,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  prepareHumanChannelMerge,
} from "../../action-channels/prepareHumanChannelMerge";
import { readPreparedHumanPlan } from "../../action-preparation/readPreparedHumanPlan";
import type { IHumanPlan } from "../../action-preparation/IHumanPlan";
import {
  prepareHumanArmAnglesAngles,
} from "../../arm-placement/prepareHumanArmAnglesAngles";
import {
  humanArmCarryCarried,
} from "../../arm-trajectory/humanArmCarryCarried";
import {
  prepareBendLowerLower,
} from "../../bend-lowering/prepareBendLowerLower";
import {
  prepareHumanCarriedGrip,
} from "../../body-kinematics/prepareHumanCarriedGrip";
import {
  prepareReadHumanStance,
} from "../../foot-support/prepareReadHumanStance";
import { humanHandShape } from "../../hand-kinematics/humanHandShape";
import {
  prepareHumanHandGoal,
} from "../../hand-kinematics/prepareHumanHandGoal";
import {
  composeMotionHumanAction,
} from "../../phase-clock/composeMotionHumanAction";
import {
  prepareMixHumanPosture,
} from "../../rider-placement/equestrian/prepareMixHumanPosture";
import {
  prepareHumanCarriedCouplingLoadLean,
} from "../load/prepareHumanCarriedCouplingLoadLean";
import {
  prepareHumanCarriedCouplingPoseBones,
} from "../placement/prepareHumanCarriedCouplingPoseBones";
import {
  prepareHumanCarriedCouplingPoseStance,
} from "../placement/prepareHumanCarriedCouplingPoseStance";
import {
  prepareHumanCarriedCouplingPoseStood,
} from "../placement/prepareHumanCarriedCouplingPoseStood";
import { prepareCarriedHoldGeometry } from "../prepareCarriedHoldGeometry";
import {
  prepareHumanCarriedLeanTipped,
} from "../prepareHumanCarriedLeanTipped";
import { noHumanMotionValue } from "../../human-refusal-diagnostics/noHumanMotionValue";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import type { ICoupled } from "./ICoupled";
import type { IHand } from "./IHand";
import type { ILocal } from "./ILocal";
import type { IMembers } from "./IMembers";
import type { IWindow } from "./IWindow";
import { STANCE } from "./STANCE";
import type { Surface } from "./Surface";
import { prepareLocal } from "./prepareLocal";
import { row } from "./row";
import { seated } from "./seated";
import { subjectOf } from "./subjectOf";

/**
 * A bearer's part: each holding palm on its held region in the anchor bone's
 * frame, the hold's hand shape, and for a lone bearer the key stance tipped by
 * the pair's balance.
 */
export function bearer(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBearing.ICouple<string>,
  coupling: IAutoMovieMotionCoupling,
  at: IWindow,
  end: number,
  weight: (t: number) => number,
  members: IMembers,
): IAutoMovieResult<ICoupled, IAutoMovieMotionError, ICoupled | null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const key: IAutoMovieMotionHumanBearing.ICoupleKey =
    props.role === "second" ? props.secondKey! : props.key;
  const own: IAutoMovieMotionHumanCarried.IRow = row(key);
  const coupled: IAutoMovieMotionHumanCarriedCouplingPose.IHoldsResult =
    prepareCarriedHoldGeometry(
      members.borne.body,
      coupling,
      own,
    )(props.role);
  // A lone bearer carries the body on its own stance; two helpers keep
  // theirs, since the body rides the first and a tip of either would carry
  // the other's contacts off it.
  const lone: boolean = coupling.bearers === undefined;
  const stance: IAutoMovieMotionCoupling.IStance =
    lone && props.role === "bearer"
      ? coupling.key.stance
      : { incline: 0, depth: 0 };
  const gripStance: IAutoMovieMotionHumanPosture =
    prepareHumanCarriedCouplingPoseStance(body)(stance);
  const anchorIndex: number = AutoMovieEngineBoneIndex[coupled.anchor];
  const anchorBones: ReturnType<typeof prepareHumanCarriedCouplingPoseBones> =
    prepareHumanCarriedCouplingPoseBones(body, coupled.anchor, [
      coupled.anchor,
    ]);
  // A hand clasped on the other bearer holds the place that bearer's region
  // has at the key, carried into this bearer's anchor frame through the
  // coupling's frame of the second bearer. Both bearers are upright there,
  // and the clasp is fixed in the frames they keep, so neither reads the
  // other live and the two plans stay in order.
  const frame: IAutoMovieMotionCoupling.IBearerFrame | undefined =
    coupling.bearers?.second;
  // The coupling already places a named lock's palm under its borne region.
  // Keep that point and its clearance, with the palm facing up in the stance.
  const lockFrame: IAutoMovieQuaternion | undefined =
    seated(key).length === 0
      ? undefined
      : AutoMovieEngineQuaternion.inverse(
          anchorBones(gripStance)[anchorIndex]!.worldRotation,
        );
  // A region's place in the frame of its bearer's anchor, that bearer in the
  // stance.
  function anchoredPlace(
    on: IAutoMovieMotionHumanBody,
    bent: IAutoMovieMotionCoupling.IStance,
    anchor: AutoMovieHumanoidBone,
    region: AutoMovieHumanoidRegion,
  ): IAutoMovieMotionHumanCarriedCouplingPose.IHold {
    const bones: IAutoMovieResolvedBones =
      prepareHumanCarriedCouplingPoseStood(on)(bent);
    const surface: Surface = on.surfaces.regions[region];
    const place: IAutoMovieMotionHumanCarriedCouplingPose.IHold =
      AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(
        surface,
      )(bones[AutoMovieEngineBoneIndex[surface.bone]]!);
    const { unturn, local }: ILocal = prepareLocal(
      bones[AutoMovieEngineBoneIndex[anchor]]!,
    );
    return {
      point: local(place.point),
      normal: AutoMovieEngineQuaternion.rotateVector(unturn, place.normal),
    };
  }
  function clasp(
    grip: IAutoMovieMotionHumanBearing.ICoupleGrip | undefined,
  ): IAutoMovieMotionHumanCarriedCouplingPose.IHold | null {
    if (grip === undefined || grip.type === "borne") return null;
    // The own region where it lies with the bearer in its stance.
    if (grip.type === "own")
      return anchoredPlace(body, stance, coupled.anchor, grip.region);
    if (frame === undefined) return null;
    const { point, normal }: IAutoMovieMotionHumanCarriedCouplingPose.IHold =
      anchoredPlace(
        (grip.role === "bearer" ? members.bearer : members.second!).body,
        { incline: 0, depth: 0 },
        grip.role === "bearer" ? coupling.anchor : frame.anchor,
        grip.region,
      );
    if (grip.role === "second")
      return {
        point: AutoMovieEngineVector3.add(
          frame.position,
          AutoMovieEngineQuaternion.rotateVector(frame.rotation, point),
        ),
        normal: AutoMovieEngineQuaternion.rotateVector(frame.rotation, normal),
      };
    const undo: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
      frame.rotation,
    );
    return {
      point: AutoMovieEngineQuaternion.rotateVector(
        undo,
        AutoMovieEngineVector3.subtract(point, frame.position),
      ),
      normal: AutoMovieEngineQuaternion.rotateVector(undo, normal),
    };
  }
  function prepareHand({
    side,
    hold,
    held,
    freeOther,
    grip,
  }: IHand): readonly IAutoMovieMotionHumanPrimitive[] {
    const part: "leftHand" | "rightHand" =
      side === "left" ? "leftHand" : "rightHand";
    const region: AutoMovieHumanoidRegion =
      side === "left" ? "palmLeft" : "palmRight";
    const bearing: IAutoMovieMotionHumanCarriedCouplingPose.IGrip | null =
      held !== null &&
      grip !== undefined &&
      grip.type !== "borne" &&
      grip.at !== undefined
        ? {
            ...held,
            normal: AutoMovieEngineQuaternion.rotateVector(lockFrame!, {
              x: 0,
              y: -1,
              z: 0,
            }),
            forward:
              held.forward ??
              AutoMovieEngineQuaternion.rotateVector(lockFrame!, {
                x: 0,
                y: 0,
                z: 1,
              }),
          }
        : held;
    const clasped: IAutoMovieMotionHumanCarriedCouplingPose.IHold | null =
      bearing === null ? clasp(grip) : null;
    const local: IAutoMovieMotionHumanCarriedCouplingPose.IHold | null =
      bearing ?? clasped;
    if (hold === null || local === null) return [];
    const tangent: IAutoMovieVector3 | undefined =
      bearing === null
        ? undefined
        : prepareHumanCarriedGrip(
            body,
            side,
            coupled.anchor,
            hold,
            freeOther,
          )(gripStance, bearing);
    const palm: ReturnType<typeof prepareHumanHandGoal> =
      prepareHumanHandGoal(body, side, {
        bend:
          clasped !== null || local.forward !== undefined ? "front" : "hang",
        ...(hold.shape === undefined ? {} : { shape: hold.shape }),
      });
    const arm: IAutoMovieMotionHumanPrimitive = humanArmCarryCarried(
      {
        body,
        side,
        start: at.reach,
        end: at.back,
        rest: prepareHumanArmAnglesAngles(side)(context.entry.pose),
        goal: (
          posture: IAutoMovieMotionHumanPosture,
          _t: number,
        ): IAutoMovieHumanLimbGoal => {
          // The palm, not the wrist, lies on the held region, facing it, in
          // the frame of the bone the borne body rides, so a layer that tips
          // the bearer after this part carries the hand with the body.
          const anchor: IAutoMovieResolvedBone =
            anchorBones(posture)[anchorIndex]!;
          const { unturn, local: toBone }: ILocal = prepareLocal(anchor);
          const world: IAutoMovieHumanLimbGoal = palm(
            posture,
            {
              point: AutoMovieEngineVector3.add(
                anchor.worldPosition,
                AutoMovieEngineQuaternion.rotateVector(
                  anchor.worldRotation,
                  local.point,
                ),
              ),
              normal: AutoMovieEngineQuaternion.rotateVector(
                anchor.worldRotation,
                local.normal,
              ),
            },
            tangent === undefined
              ? undefined
              : AutoMovieEngineQuaternion.rotateVector(
                  anchor.worldRotation,
                  tangent,
                ),
          );
          return {
            ...world,
            point: toBone(world.point),
            bend: toBone(world.bend),
            ...(world.rotation === undefined
              ? {}
              : {
                  rotation: AutoMovieEngineQuaternion.multiply(
                    unturn,
                    world.rotation,
                  ),
                }),
            on: coupled.anchor,
            ...(bearing === null ? {} : { clearanceOn: bearing.clearance }),
          };
        },
        weight,
      },
    );
    // The palm grips the borne region over the hold, bearing nothing itself:
    // its share is the borne side's contact.
    const hand: IAutoMovieMotionHumanPrimitive = {
      ...arm,
      contacts: [
        ...(arm.contacts ?? []),
        // A clasp grips the other bearer's region over the hold, and that
        // bearer's own clasp declares the same contact from its side; an own
        // grip is a self grip window on the bearer's other arm.
        ...(grip === undefined || grip.type === "borne"
          ? []
          : [
              {
                part,
                kind: "grip",
                start: at.start / end,
                end: at.end / end,
                load: 0,
                support: {
                  kind: "person",
                  subject:
                    grip.type === "own"
                      ? context.subject
                      : subjectOf(props.partners, grip.role),
                  region: grip.region,
                },
              } satisfies IAutoMovieMotionHumanContactWindow,
            ]),
        ...coupling.contacts
          .filter(
            (contact: IAutoMovieMotionCoupling.IContact): boolean =>
              contact.kind === "bear" &&
              contact.on.role === props.role &&
              contact.on.region === region,
          )
          .map(
            (
              contact: IAutoMovieMotionCoupling.IContact,
            ): IAutoMovieMotionHumanContactWindow => ({
              part,
              kind: "grip",
              start: at.start / end,
              end: at.end / end,
              load: 0,
              support: {
                kind: "person",
                subject: props.partners.borne,
                region: contact.region,
              },
            }),
          ),
      ],
    };
    if (hold.shape === undefined) return [hand];
    return [
      hand,
      humanHandShape({
        side,
        shape: hold.shape,
        start: at.reach,
        end: at.back,
        weight,
      }),
    ];
  }
  const primitives: readonly IAutoMovieMotionHumanPrimitive[] = [
    ...prepareHand({
      side: "left",
      hold: own.holds[0] ?? null,
      held: coupled.places[0] ?? null,
      freeOther: coupled.places[1] === null,
      grip: key.holds[0]?.grips,
    }),
    ...prepareHand({
      side: "right",
      hold: own.holds[1] ?? null,
      held: coupled.places[1] ?? null,
      freeOther: coupled.places[0] === null,
      grip: key.holds[1]?.grips,
    }),
  ];
  const channels: readonly AutoMovieMotionHumanChannel[] = primitives.flatMap(
    (
      primitive: IAutoMovieMotionHumanPrimitive,
    ): readonly AutoMovieMotionHumanChannel[] => primitive.channels,
  );
  const composed: ReturnType<typeof composeMotionHumanAction> = composeMotionHumanAction({
    base: {
      end,
      events: [],
      contacts: [],
      posture: prepareReadHumanStance(context),
    },
    clock: props.phases.clock,
    primitives,
  });
  if (composed.value === null) return noHumanMotionValue(composed);
  const settled: ReturnType<typeof readPreparedHumanPlan> = withContactWarnings(
    readPreparedHumanPlan(composed.value), composed,
  );
  const result: ReturnType<typeof readPreparedHumanPlan> = composed.success ? settled : {
    ...settled, success: false, errors: [...composed.errors, ...(settled.success ? [] : settled.errors)],
  };
  if (result.value === null) return noHumanMotionValue(result);
  const prepared: IAutoMovieMotionHumanActionPlan = result.value;
  const plan: IHumanPlan = {
    end: prepared.end,
    events: result.success ? [] : prepared.events,
    contacts: prepared.contacts,
    posture: (t: number): IAutoMovieMotionHumanPosture => prepared.posture(t),
  };
  if (
    !result.success ||
    !lone ||
    props.role !== "bearer" ||
    context.carrier !== undefined ||
    at.back <= at.reach
  )
    return { ...result, value: { channels, plan } };
  // The lone bearer takes the key stance (its trunk inclined and its knees
  // lowered) and tips about its feet by the pair's balance as its hands take
  // the body, which rides it and so tips with it.
  const tip: IAutoMovieMotionHumanCarriedCouplingLoad.ILeanResult =
    prepareHumanCarriedCouplingLoadLean(body, coupling)(props.role);
  const upright: boolean = stance.incline === 0 && stance.depth === 0;
  const bend: ReturnType<typeof prepareBendLowerLower> | undefined = upright
    ? undefined
    : prepareBendLowerLower(body, "squat");
  const lean: ReturnType<typeof prepareHumanCarriedLeanTipped> =
    prepareHumanCarriedLeanTipped(tip.pitch, tip.roll);
  function tipped(
    posture: IAutoMovieMotionHumanPosture,
  ): IAutoMovieMotionHumanPosture {
    return lean(
      bend === undefined ||
        posture.limbs.leftLeg === undefined ||
        posture.limbs.rightLeg === undefined
        ? posture
        : bend(posture, stance.incline, stance.depth, 0),
    );
  }
  const tipping: (t: number) => number =
    AutoMovieEngineMotionStack.prepareWeight({
      start: at.reach,
      end: at.back,
      rise: at.start - at.reach,
      fall: at.back - at.end,
      peak: 1,
    });
  const merge: (
    base: IAutoMovieMotionHumanPosture,
    written: IAutoMovieMotionHumanPosture,
  ) => IAutoMovieMotionHumanPosture = prepareHumanChannelMerge(STANCE);
  const value: ICoupled = {
    channels: [...STANCE, ...channels],
    plan: {
      ...plan,
      posture: (t: number): IAutoMovieMotionHumanPosture => {
        const posture: IAutoMovieMotionHumanPosture = plan.posture(t);
        const weight: number = tipping(t);
        return weight === 0
          ? posture
          : merge(
              posture,
              prepareMixHumanPosture(posture, tipped(posture))(weight),
            );
      },
    },
  };
  return { ...result, value };
}

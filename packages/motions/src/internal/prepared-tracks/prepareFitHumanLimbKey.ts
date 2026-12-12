import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineRomTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieJointPose,
  IAutoMovieMotionError,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
  IAutoMovieSeededChainFit,
  IAutoMovieSwivelNear,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareFrameHumanBone } from "../action-preparation/prepareFrameHumanBone";
import { worldHumanLimbGoal } from "../action-preparation/worldHumanLimbGoal";
import { prepareFitHumanLimb } from "../arm-pose-planning/prepareFitHumanLimb";
import { prepareFitHumanFixedWrist } from "../hand-kinematics/prepareFitHumanFixedWrist";
import { HumanLimbVanishedRefusal } from "../limb-chain-placement/HumanLimbVanishedRefusal";
import type { IHumanLimbKey } from "./IHumanLimbKey";
import type { IHumanLimbTrackKeys } from "./IHumanLimbTrackKeys";
import type { FittedHumanLimbKey } from "./prepare-fit-human-limb-key/FittedHumanLimbKey";
import { prepareStraightLimbSwivel } from "./prepare-fit-human-limb-key/prepareStraightLimbSwivel";
import { prepareFitHumanLimbKeyContact } from "./prepareFitHumanLimbKeyContact";
import { isHumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * One key's fit, its goal carried from the input's frame into the world. A fit
 * that refuses refuses the track with the same refusal, its axis prefixed by
 * the key's index; a fit with no seed (a chain that is not hinged) is refused
 * as `reach`. Reuse a key's verified swivel and twist when already available.
 *
 * Each kernel a key kind needs is prepared here once, for the kinds the
 * caller's keys take (`serves`): an arm's fixed-wrist fit where a key fixes
 * the wrist, and the wrist's frame and a resting palm's contact refinement
 * where a key retains its fitted wrist.
 * Parameter props: The limb, its body and the track's fixed options.
 * Parameter serves: The kinds of the keys the fit is asked, one entry per kind
 * or per key.
 * Parameter continueStraight: Whether the reader has adjacent fitted keys to
 *   carry a swivel through full extension.
 */
export function prepareFitHumanLimbKey(
  props: Pick<
    IHumanLimbTrackKeys,
    "input" | "limb" | "body" | "work" | "command" | "wristAngles"
  >,
  serves: readonly Pick<IHumanLimbKey, "fixedWrist" | "retainFittedWrist" | "freeAnkle">[],
  continueStraight: boolean = false,
): (key: IHumanLimbKey, index: number) => IAutoMovieResult<FittedHumanLimbKey, IAutoMovieMotionError, null> {
  const { input, limb, body, command }: typeof props = props;
  const side: AutoMovieHumanSide | undefined =
    limb === "leftArm" ? "left" : limb === "rightArm" ? "right" : undefined;
  const fixing: boolean = serves.some(
    (kind: Pick<IHumanLimbKey, "fixedWrist">): boolean => kind.fixedWrist === true,
  );
  const retaining: boolean = serves.some(
    (kind: Pick<IHumanLimbKey, "retainFittedWrist" | "freeAnkle">): boolean =>
      kind.retainFittedWrist === true || kind.freeAnkle === true,
  );
  // A fixed wrist is fitted by its own kernel on an arm; every other key by
  // the limb's.
  const fit: ReturnType<typeof prepareFitHumanLimb> | undefined = serves.some(
    (kind: Pick<IHumanLimbKey, "fixedWrist">): boolean =>
      kind.fixedWrist !== true || side === undefined,
  )
    ? prepareFitHumanLimb(body, limb)
    : undefined;
  const fixed: ReturnType<typeof prepareFitHumanFixedWrist> | undefined =
    side !== undefined && fixing
      ? prepareFitHumanFixedWrist(body, side)
      : undefined;
  const wrist: ReturnType<typeof prepareFrameHumanBone> | undefined = retaining
    ? prepareFrameHumanBone(body, body.chains[limb]!.chain.effector)
    : undefined;
  const close: ReturnType<typeof prepareFitHumanLimbKeyContact> | undefined =
    side !== undefined && retaining
      ? prepareFitHumanLimbKeyContact(body, side)
      : undefined;
  const straight: ReturnType<typeof prepareStraightLimbSwivel> | undefined =
    continueStraight ? prepareStraightLimbSwivel(props) : undefined;
  return (key: IHumanLimbKey, index: number): IAutoMovieResult<FittedHumanLimbKey, IAutoMovieMotionError, null> => {
    if (input !== undefined && key.frame === undefined)
      return refuseHumanMotion({
        kind: "parameter",
        axis: `keys[${index}].frame`,
        value: undefined,
        reason: `the ${limb} goal is in input "${input}", whose frame the key lacks`,
        fix: "give each key the input's world frame at its second",
      });
    if (key.fitted !== undefined) return { success: true, value: key.fitted };
    const requested: IAutoMovieHumanLimbGoal =
      key.frame === undefined
        ? key.goal
        : worldHumanLimbGoal(key.frame, key.goal);
    // The entry rotation fills the playback curve, but imposing it on a
    // free ankle can move a prescribed knee off its target. Keep the end
    // frame actually reached by the free fit for playback instead.
    const goal: IAutoMovieHumanLimbGoal = key.freeAnkle === true
      ? { ...requested, rotation: undefined } : requested;
    props.work?.({ kind: "fit", operation: "fitHumanLimb", command });
    let tried: IAutoMovieSeededChainFit | undefined;
    try {
      if (key.fixedWrist === true && side !== undefined) {
        const shown = fixed!(key.pose, goal, key.placed ?? []);
        if (!shown.held) {
          const bound =
            shown.miss > AutoMovieEngineFilmTolerance.REFINEMENT
              ? {
                  value: shown.miss,
                  maximum: AutoMovieEngineFilmTolerance.REFINEMENT,
                  unit: "m",
                }
              : shown.degrees > AutoMovieEngineRomTolerance
                ? {
                    value: shown.degrees,
                    maximum: AutoMovieEngineRomTolerance,
                    unit: "deg",
                  }
                : undefined;
          return refuseHumanMotion({
            kind: "reach",
            axis: `keys[${index}].goal`,
            value: bound?.value,
            feasible:
              bound === undefined
                ? null
                : {
                    kind: "range",
                    minimum: 0,
                    maximum: bound.maximum,
                    unit: bound.unit,
                  },
            reason: `the ${limb} has no legal fixed wrist on the displayed base; the fitted wrist misses by ${(1000 * shown.miss).toFixed(1)} mm and ${shown.degrees.toFixed(2)} degrees`,
            fix: "bring the body closer while keeping its supports or select another grip",
          });
        }
        return {
          success: true,
          value: props.wristAngles === true
            ? {
              ...shown.fitted.seed!,
              wristAngles: readWristAngles(shown.fitted),
              }
            : shown.fitted.seed!,
        };
      }
      let fitted: IAutoMovieSeededChainFit = fit!(
        key.pose,
        goal,
        key.placed ?? [],
      );
      tried = fitted;
      if (fitted.seed !== null) {
        if (key.retainFittedWrist !== true && key.freeAnkle !== true) {
          const seed: FittedHumanLimbKey = readSeed(fitted);
          const continued: ReturnType<NonNullable<typeof straight>> = straight?.(fitted, goal);
          if (continued === undefined) return { success: true, value: seed };
          return {
            success: true,
            value: {
              ...seed,
              continueSwivel: (swivel: number): FittedHumanLimbKey => {
              const near: IAutoMovieSwivelNear | undefined = continued(swivel);
              if (near === undefined) return seed;
              props.work?.({ kind: "fit", operation: "fitHumanLimb", command });
              try {
                const candidate: IAutoMovieSeededChainFit = fit!(
                  key.pose,
                  goal,
                  key.placed ?? [],
                  undefined,
                  near,
                );
                if (straight!(candidate, goal) !== undefined) return readSeed(candidate);
              } catch (error: unknown) {
                if (!(error instanceof HumanLimbVanishedRefusal)) throw error;
              }
              return seed;
              },
            },
          };
        }
        const read: ReturnType<typeof prepareFrameHumanBone> = wrist!;
        let world: IAutoMovieRigidTransform = read(
          body.poseResolution.read(fitted.pose),
        );
        if (
          close !== undefined &&
          goal.restsOwn !== undefined &&
          goal.contact !== undefined &&
          goal.rotation !== undefined
        ) {
          const anchor: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint({
            position: goal.point,
            rotation: goal.rotation,
          })(goal.contact);
          const actual: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(world)(
            goal.contact,
          );
          if (AutoMovieEngineVector3.distance(anchor, actual) > AutoMovieEngineFilmTolerance.REFINEMENT) {
            props.work?.({
              kind: "fit",
              operation: "prepareFitHumanLimbKeyContact",
              command,
            });
            const candidate: IAutoMovieSeededChainFit = close(
              fitted,
              goal,
              key.placed ?? [],
            );
            if (candidate !== fitted) {
              fitted = candidate;
              world = read(body.poseResolution.read(fitted.pose));
            }
          }
        }
        return {
          success: true,
          value: {
          ...fitted.seed!,
          ...(props.wristAngles === true ? { wristAngles: readWristAngles(fitted) } : {}),
          wrist:
            key.frame === undefined
              ? world
              : AutoMovieEngineRigidTransform.prepareRelative(key.frame)(world),
          },
        };
      }
    } catch (error) {
      if (!isHumanMotionAbort(error) || error.structural) throw error;
      return {
        success: false,
        value: null,
        errors: (error.findings ?? [{ refusal: error }]).map(
          ({ refusal, time, point }): IAutoMovieMotionError => toHumanMotionError(
            { ...refusal, axis: `keys[${index}].${refusal.axis}` }, time, point,
          ),
        ),
      };
    }
    return refuse(index, key, goal, tried);
  };

  function readSeed(fit: IAutoMovieSeededChainFit): FittedHumanLimbKey {
    return props.wristAngles === true
      ? { ...fit.seed!, wristAngles: readWristAngles(fit) }
      : fit.seed!;
  }

  /*
   * The refusal of a key no hinged candidate lays on its goal, by its cause:
   * the goal beyond the limb's length from its root on the key's pose, every
   * swivel that reaches it past the joints' range, or the end's asked rotation
   * out of the joints' reach.
   */
  function refuse(
    index: number,
    key: IHumanLimbKey,
    goal: IAutoMovieHumanLimbGoal,
    tried: IAutoMovieSeededChainFit | undefined,
  ): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    const chain = body.chains[limb]!.chain;
    const length: number =
      AutoMovieEngineVector3.distance(
        body.rest[AutoMovieEngineBoneIndex[chain.upper]]!,
        body.rest[AutoMovieEngineBoneIndex[chain.lower]]!,
      ) +
      AutoMovieEngineVector3.distance(
        body.rest[AutoMovieEngineBoneIndex[chain.lower]]!,
        body.rest[AutoMovieEngineBoneIndex[chain.effector]]!,
      );
    const root: IAutoMovieVector3 = prepareFrameHumanBone(body, chain.upper)(
      body.poseResolution.read(key.pose),
    ).position;
    const apart: number = AutoMovieEngineVector3.distance(root, goal.point);
    const axis: string = `keys[${index}].goal`;
    if (apart > length + AutoMovieEngineFilmTolerance.REFINEMENT)
      return refuseHumanMotion({
        kind: "reach",
        axis,
        value: apart,
        feasible: { kind: "range", minimum: 0, maximum: length, unit: "m" },
        reason: `the ${limb} reaches ${(1000 * length).toFixed(0)} mm from its root and the goal lies ${(1000 * apart).toFixed(0)} mm away`,
        fix: "bring the goal within the limb's length, or move or turn the body toward it first",
      });
    const overshoot: number = tried?.value?.overshoot ?? 0;
    if (overshoot > 0)
      return refuseHumanMotion({
        kind: "reach",
        axis,
        value: overshoot,
        feasible: { kind: "range", minimum: 0, maximum: 0, unit: "deg" },
        reason: `every elbow or knee placement of the ${limb} that lays its end on the goal passes the joints' range by ${overshoot.toFixed(1)} degrees`,
        fix: "turn or lean the body toward the goal, or give a goal the joints reach",
      });
    return refuseHumanMotion({
      kind: "reach",
      axis,
      value: goal.point,
      reason: `no elbow or knee placement of the ${limb} lays its end on the goal${tried?.value === undefined ? "" : ` with the asked rotation, missed by ${tried.value.error.toFixed(1)} degrees at best`}`,
      fix: "give a goal and rotation the limb reaches from where the body stands",
    });
  }

  function readWristAngles(fit: IAutoMovieSeededChainFit): IAutoMovieVector3 {
    const hand = body.chains[limb]!.chain.effector;
    for (let i: number = fit.pose.joints.length - 1; i >= 0; --i) {
      const joint: IAutoMovieJointPose = fit.pose.joints[i]!;
      if (joint.bone === hand)
        return { x: joint.flexion ?? 0, y: joint.abduction ?? 0, z: joint.twist ?? 0 };
    }
    return { x: 0, y: 0, z: 0 };
  }
}

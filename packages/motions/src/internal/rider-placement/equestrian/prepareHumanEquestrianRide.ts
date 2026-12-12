import {
  AutoMovieEngineKinematics,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanRide,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanPostureHeading } from "../../body-kinematics/humanPostureHeading";
import { readHumanBone } from "../../body-kinematics/readHumanBone";
import type { IHumanEquestrianRhythmJump } from "./IHumanEquestrianRhythmJump";
import type { IHumanEquestrianRhythmResponse } from "./IHumanEquestrianRhythmResponse";
import { prepareHumanEquestrianRhythm } from "./prepareHumanEquestrianRhythm";
import type { Context } from "./prepareHumanEquestrianRide-operations/Context";
import type { ILook } from "./prepareHumanEquestrianRide-operations/ILook";
import type { IPrepared } from "./prepareHumanEquestrianRide-operations/IPrepared";
import type { IStrideWindow } from "./prepareHumanEquestrianRide-operations/IStrideWindow";
import type { ITrunkJoint } from "./prepareHumanEquestrianRide-operations/ITrunkJoint";
import { instant } from "./prepareHumanEquestrianRide-operations/instant";
import { prepareBounded } from "./prepareHumanEquestrianRide-operations/prepareBounded";
import { prepareStrideAt } from "./prepareHumanEquestrianRide-operations/prepareStrideAt";
import { refuse } from "./prepareHumanEquestrianRide-operations/refuse";
import { strideWindows } from "./prepareHumanEquestrianRide-operations/strideWindows";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";

/**
 * Prepare opt-in riding articulation from the support's film cues. Collected
 * walk and trot show opposing saddle and pelvic pitch during early stance, with
 * the lumbar spine extending in early trot stance (Byström et al., PMID
 * 20525053 and 19469236). Uses that relative phase and small authored
 * amplitudes. Canter varies with lead, using authored timing and amplitude; the
 * gallop rocks and rolls as the canter does, at the canter's amplitudes
 * (provisional: no source read gives a rider's pelvis at the gallop). Jump
 * flight starts at last hind liftoff and ends at first fore landing (Clayton
 * 1989, doi:10.1016/S0737-0806(89)80073-5). The scene author supplies those
 * instants from a jumping support. The over-shoulder pose follows a single film
 * cue, with pelvis and horse direction independent of the turn.
 * Parameter context: The ride's context and its performance cue tracks.
 * Parameter origin: The support frame when the ride begins.
 * Parameter saddle: The support's seat, world metres at the ride's entry, resolved
 * by the ride.
 * Returns: The rider-only response for this ride, or undefined for ordinary
 * riding.
 * For missing support, missing or ambiguous cues, or
 * incompatible jumping support.
 */
export function prepareHumanEquestrianRide(
  context: Context,
  origin: IAutoMovieRigidTransform,
  saddle: IAutoMovieVector3 | undefined,
): IAutoMovieResult<IPrepared | undefined, IAutoMovieMotionError, null> {
  const options: IAutoMovieMotionHumanRide.IParams["equestrian"] =
    context.params.equestrian;
  if (options === undefined) return { success: true, value: undefined };
  if (saddle === undefined)
    return { success: false, value: null, errors: [toHumanMotionError({
      kind: "affordance",
      axis: "seat",
      value: context.params.seat,
      feasible: null,
      reason: "equestrian riding needs the carried location of its saddle",
      fix: "name a saddle point on the current support",
    })] };
  if (
    options.stride === undefined &&
    options.jump === undefined &&
    options.lookBack === undefined
  )
    return refuse(
      "equestrian",
      options,
      "no equestrian motion was selected",
      "choose stride, jump or lookBack",
    );

  const end: number = context.params.duration;
  const timed = strideWindows(
    context,
    options.stride,
    end,
  );
  if (!timed.success) return timed;
  const strides: readonly IStrideWindow[] = timed.value;
  const warnings: IAutoMovieMotionError[] = [...(timed.warnings ?? [])];

  let jump: IHumanEquestrianRhythmJump | undefined;
  if (options.jump !== undefined) {
    const {
      approach,
      takeoff,
      landing,
      recovery,
    }: NonNullable<typeof options.jump> = options.jump;
    const feet: IAutoMovieMotionHumanRide.IParams["feet"] = context.params.feet;
    if (
      feet?.left === undefined ||
      feet.right === undefined ||
      feet.left === feet.right ||
      !context.entry.feet.left.planted ||
      !context.entry.feet.right.planted ||
      context.params.rising !== undefined
    )
      return { success: false, value: null, errors: [toHumanMotionError({
        kind: "affordance",
        axis: "equestrian.jump",
        value: options.jump,
        feasible: null,
        reason:
          "the jump needs both feet on distinct stirrups and no rising trot",
        fix: "enter sitting on the saddle with both feet supported, and name both stirrup points",
      })], ...(warnings.length === 0 ? {} : { warnings }) };
    const approaching = instant(context, approach, "equestrian.jump.approach");
    const leaving = instant(context, takeoff, "equestrian.jump.takeoff");
    const returning = instant(context, landing, "equestrian.jump.landing");
    const recovering = instant(context, recovery, "equestrian.jump.recovery");
    const errors: IAutoMovieMotionError[] = [];
    for (const result of [approaching, leaving, returning, recovering]) {
      warnings.push(...(result.warnings ?? []));
      if (!result.success) errors.push(...result.errors);
    }
    if (!approaching.success || !leaving.success || !returning.success || !recovering.success)
      return { success: false, value: null, errors, ...(warnings.length === 0 ? {} : { warnings }) };
    jump = [approaching.value, leaving.value, returning.value, recovering.value];
    if (jump[0] >= jump[1] || jump[1] >= jump[2] || jump[2] >= jump[3])
      return {
        ...refuse(
        "equestrian.jump",
        options.jump,
        "the jumping cues do not give a positive approach, flight and recovery",
        "place approach, takeoff, landing and recovery in that order",
        ),
        ...(warnings.length === 0 ? {} : { warnings }),
      };
  }

  let look: ILook | undefined;
  if (options.lookBack !== undefined) {
    const cue = instant(
      context,
      options.lookBack.cue,
      "equestrian.lookBack.cue",
    );
    warnings.push(...(cue.warnings ?? []));
    if (!cue.success) return { ...cue, ...(warnings.length === 0 ? {} : { warnings }) };
    const peak: number = cue.value;
    const length: number = options.lookBack.duration;
    const half: number = length / 2;
    if (half <= 0 || peak - half < 0 || peak + half > end)
      return {
        ...refuse(
        "equestrian.lookBack.duration",
        length,
        "the turn and return do not fit inside the ride about the film cue",
        "shorten the turn or place its cue within the ride",
        ),
        ...(warnings.length === 0 ? {} : { warnings }),
      };
    look = { peak, half, direction: options.lookBack.side === "left" ? 1 : -1 };
  }

  const fade: number = Math.min(0.2, end / 2);
  const length: number = context.body.measure.thigh;
  const offset: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.inverse(origin.rotation),
    AutoMovieEngineVector3.subtract(saddle, origin.position),
  );
  // Each of the four joints' range, which no second changes, and where its twist ends when the rider looks back.
  function prepareJoint(bone: AutoMovieHumanoidBone, weight: number): ITrunkJoint {
    const limits: ReturnType<typeof AutoMovieEngineKinematics.getConstraint> =
      AutoMovieEngineKinematics.getConstraint(
        bone,
        readHumanBone(context.body, bone)?.constraint ?? null,
      );
    return {
      bone,
      weight,
      flexion: prepareBounded(limits?.flexion),
      abduction: prepareBounded(limits?.abduction),
      end: look?.direction === 1 ? limits?.twist?.max : limits?.twist?.min,
    };
  }
  const spine: ITrunkJoint = prepareJoint("spine", 0.45);
  const chest: ITrunkJoint = prepareJoint("chest", 0.45);
  const neck: ITrunkJoint = prepareJoint("neck", 0.85);
  const head: ITrunkJoint = prepareJoint("head", 0.9);
  const strideAt: ReturnType<typeof prepareStrideAt> = prepareStrideAt(strides);
  const rhythm = prepareHumanEquestrianRhythm({
    ...(jump === undefined ? {} : { jump }),
    ...(look === undefined ? {} : { look }),
  });
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const value: IPrepared = {
    ...(jump === undefined ? {} : { offSeat: [jump[0], jump[3]] as const }),
    at: (
      t: number,
      posture: IAutoMovieMotionHumanPosture,
      carrier: IAutoMovieRigidTransform,
      seatDrift: IAutoMovieVector3,
      up: IAutoMovieVector3,
    ): IAutoMovieMotionHumanPosture => {
      const stride: IStrideWindow | undefined = strideAt(t);
      const gait: number = stride?.phaseAt(t) ?? 0;
      const active: number =
        gait === 0 || fade === 0
          ? 0
          : share(Math.min(1, t / fade)) * share(Math.min(1, (end - t) / fade));
      const {
        pitch,
        roll,
        rise,
        airborne,
        turn,
      }: IHumanEquestrianRhythmResponse = rhythm({
        t,
        ...(stride === undefined
          ? {}
          : { stride: stride.rock(gait, active) }),
      });
      if (gait === 0 && rise === 0 && turn === 0) return posture;
      const out: IAutoMovieMotionHumanPosture = { ...posture, joints: { ...posture.joints } };
      if (pitch !== 0 || roll !== 0 || rise !== 0) {
        const original: IAutoMovieQuaternion = humanPostureHeading(posture);
        out.pitch = (posture.pitch ?? 0) + pitch + 6 * rise;
        out.roll = (posture.roll ?? 0) + roll;
        const tilt: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
          humanPostureHeading(out),
          AutoMovieEngineQuaternion.inverse(original),
        );
        const seat: IAutoMovieVector3 = AutoMovieEngineVector3.add(
          AutoMovieEngineVector3.add(carrier.position, seatDrift),
          AutoMovieEngineQuaternion.rotateVector(carrier.rotation, offset),
        );
        out.root = AutoMovieEngineVector3.add(
          AutoMovieEngineVector3.add(
            seat,
            AutoMovieEngineQuaternion.rotateVector(
              tilt,
              AutoMovieEngineVector3.subtract(posture.root, seat),
            ),
          ),
          AutoMovieEngineVector3.scale(up, 0.12 * length * rise),
        );
      }

      // Share the response across separately limited joints. For the film cue the shoulders and head turn to the same side.
      function write(limits: ITrunkJoint, flex: number, bend: number): void {
        const { bone, weight }: ITrunkJoint = limits;
        const before: readonly [number, number, number] = posture.joints[
          bone
        ] ?? [0, 0, 0];
        out.joints[bone] = [
          limits.flexion(before[0], flex),
          limits.abduction(before[1], bend),
          limits.end === undefined
            ? before[2]
            : before[2] + weight * turn * (limits.end - before[2]),
        ];
      }
      write(spine, -0.65 * pitch + 11 * rise + 3 * airborne, -0.4 * roll);
      write(chest, -0.23 * pitch + 8 * rise + 2 * airborne, -0.3 * roll);
      write(neck, -0.1 * pitch - 8 * rise, -0.15 * roll);
      write(head, -0.08 * pitch - 5 * rise, -0.15 * roll);
      return out;
    },
  };
  return warnings.length === 0 ? { success: true, value } : { success: true, value, warnings };
}

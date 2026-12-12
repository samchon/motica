import { AutoMovieEngineQuaternion, AutoMovieEngineRigidTransform, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGrip,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { readMotionHumanHeld } from "../compose/motionHumanHeld";
import { humanHandAlignmentBasis } from "../hand-kinematics/humanHandAlignmentBasis";
import { prepareOffset as prepareHandOffset } from "../hand-placement/human-hand/prepareOffset";
import { humanHeldGrip } from "../held-prop/humanHeldGrip";
import { humanHeldHold } from "../held-prop/humanHeldHold";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { prepareHumanArticulatedToolTarget } from "../object-articulation/prepareHumanArticulatedToolTarget";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { held as prepareHeldEffectorInHand } from "../reach-placement/prepare-human-reach-trajectory-arm/held";
import { UP } from "../reference-frames/UP";

/** Fit one held tool to the material frame driven by its own turn. */
export function gripDriveTool<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanGrip.IToolDrive<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const { phases, side, target, tool } = props;
  const grip: ReturnType<typeof readMotionHumanHeld> = readMotionHumanHeld(context, side, tool.prop);
  if (!grip.success) return grip;
  const retained: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    contacts: [humanHeldGrip(grip.value)],
    holds: [humanHeldHold(context, grip.value)],
  });
  const warnings: IAutoMovieMotionError[] = [...(grip.warnings ?? [])];
  function decline(failure: IAutoMovieResult.IFailure<null, IAutoMovieMotionError>): IAutoMovieResult.IFailure<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError> {
    const carried: readonly IAutoMovieMotionError[] = [...warnings, ...(failure.warnings ?? [])];
    return carried.length === 0
      ? { ...failure, value: retained }
      : { ...failure, value: retained, warnings: carried };
  }
  if (target.entity === tool.prop)
    return decline(refuseHumanMotion({
      kind: "parameter",
      axis: "target.entity",
      value: target.entity,
      reason: "a held tool cannot drive its own mating frame",
      fix: "name the distinct prop the tool turns",
    }, context.offset));
  const engaged: number = phases.time(props.time);
  const turned: number = phases.time(props.holdEnd);
  const returned: number = phases.time(props.end);
  if (!(engaged < turned && turned < returned))
    return decline(refuseHumanMotion({
      kind: "parameter",
      axis: "holdEnd",
      value: turned,
      reason: "the tool needs distinct engagement, turn and return instants",
      fix: "put holdEnd after engagement and before return",
    }, context.offset + turned));
  const clearance: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("clearance", props.clearance, {
    kind: "range", minimum: 0, maximum: null, unit: "m",
  });
  if (!clearance.success) return decline(clearance);
  const material: ReturnType<typeof prepareHumanArticulatedToolTarget> = prepareHumanArticulatedToolTarget(context, {
    target,
    start: engaged,
    end: turned,
    angle: props.angle,
  });
  if (!material.success) return decline(material);
  warnings.push(...(material.warnings ?? []));
  const mate: ReturnType<typeof prepareHeldEffectorInHand> = prepareHeldEffectorInHand(context, side, {
    type: "held", prop: tool.prop, site: tool.site,
  });
  if (!mate.success) return decline(mate);
  warnings.push(...(mate.warnings ?? []));
  const mating: IAutoMovieRigidTransform = mate.value;
  const wrist: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.inverse(mating);
  // The wrist contact uses the hand's rest basis. Its target must still place
  // the tool's mating frame on the receiver and retreat along the receiver's axis.
  const offset: IAutoMovieRigidTransform = {
    position: wrist.position,
    rotation: AutoMovieEngineQuaternion.multiply(
      wrist.rotation,
      humanHandAlignmentBasis(prepareHandOffset(context.body, side, "wrist")()),
    ),
  };
  const approach: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.inverse(offset.rotation),
    AutoMovieEngineVector3.scale(UP, -1),
  );
  const arm: ReturnType<typeof AutoMovieMotionHumanReach.prepareArm> = AutoMovieMotionHumanReach.prepareArm(
    material.value.posed,
    {
      phases,
      side,
      stages: [{
        type: "goal",
        goal: {
          target,
          effector: { type: "hand", side, surface: "wrist" },
          align: "frame",
          freedom: { type: "fixed" },
          track: "live",
          offset,
          approach,
          setback: clearance.value,
          retreat: clearance.value,
        },
        start: props.time,
        end: props.holdEnd,
        touch: true,
        fixedWrist: true,
      }],
      back: props.end,
      upright: props.end,
    },
  );
  if (!arm.success) return decline(arm);
  warnings.push(...(arm.warnings ?? []));
  const value: IAutoMovieMotionHumanPreparedPart = joinHumanParts([
    ...arm.value.base,
    arm.value.part,
    retained,
    prepareHumanPart({ drives: [material.value.drive] }),
  ]);
  return warnings.length === 0 ? { success: true, value } : { success: true, value, warnings };
}

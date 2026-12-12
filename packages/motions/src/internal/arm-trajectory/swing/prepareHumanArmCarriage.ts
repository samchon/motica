import { locateHumanFrameFailure } from "../../reference-frames/locateHumanFrameFailure";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import { humanArmSwingAbduction as abduction } from "../humanArmSwingAbduction";
import { HUMAN_ARM_SWING_SPAN } from "./HUMAN_ARM_SWING_SPAN";
import type {
  IPreparedHumanArmSwingClearance as IPreparedSwingClearance,
} from "./IPreparedHumanArmSwingClearance";
import {
  prepareHumanArmSwingClearance as prepareCleared,
} from "./prepareHumanArmSwingClearance";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";

/**
 * The carriage of a gait's swinging arms: for each named arm, the one
 * abduction a take adds to what the gait writes, the least that keeps the arm
 * clear (as `of` clears one posture) in every posture of the take, read once
 * at `PHASES` phases of one full stride and held through it. People walk with
 * the arms carried a little out from the body, the hands passing the thighs
 * (the shoulder ranges about 20 degrees in abduction and adduction over a
 * stride, Kang et al. 2023, Clinical Shoulder and Elbow; a carriage of a few
 * degrees over a gait's written abduction stays inside it; provisional), and
 * the carriage of one take does not change from step to step; a clearance
 * searched afresh in every frame would follow every hundredth of a degree of
 * a fingertip grazing a thigh along the swing, where abduction barely moves
 * it off.
 * Parameter body: The body.
 * Parameter sides: The arms carried.
 * Parameter projection: Optional genuine ROM projector borrowed only for this
 * operation.
 * Parameter clearance: The occurrence's cap on added abduction, degrees.
 * Parameter filmAt: Convert the gait sample to its film second when its clock is known.
 * Returns: The reader of the degrees of abduction per arm, at the instants read,
 * the phases of one of the take's full strides, and the take's complete posture
 * before carriage, optionally borrowing the current FK3/ROM4 operation
 * metadata.
 */
export function prepareHumanArmCarriage(
  body: IAutoMovieMotionHumanBody,
  sides: readonly AutoMovieHumanSide[],
  projection?: IAutoMovieMotionHumanPosture.Projection,
  clearance?: IAutoMovieMotionHumanDefault.INumbered,
  filmAt?: (t: number) => number,
): (
  times: readonly number[],
  posture: IAutoMovieMotionHumanActionPlan.Read,
) => IAutoMovieResult<Record<AutoMovieHumanSide, number>, IAutoMovieMotionError, null> {
  const project: IAutoMovieMotionHumanPosture.Projection =
    projection ?? body.projection;
  const cap: number = clearance?.value ?? HUMAN_ARM_SWING_SPAN;
  const authored: boolean = clearance?.use.overridden ?? false;
  if (authored) {
    const admitted: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
      "clearance.armSwing",
      cap,
      { kind: "range", minimum: 0, maximum: null, unit: "degrees" },
    );
    if (!admitted.success)
      return (): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> => admitted;
  }
  const { write: cleared }: IPreparedSwingClearance = prepareCleared(body)(sides)(cap);
  const left: boolean = sides.some(
    (side: AutoMovieHumanSide): boolean => side === "left",
  );
  const right: boolean = sides.some(
    (side: AutoMovieHumanSide): boolean => side === "right",
  );
  return (
    times: readonly number[],
    posture: IAutoMovieMotionHumanActionPlan.Read,
  ): IAutoMovieResult<Record<AutoMovieHumanSide, number>, IAutoMovieMotionError, null> => {
    const most: Record<AutoMovieHumanSide, number> = { left: 0, right: 0 };
    for (let i: number = 0; i < times.length; ++i) {
      const t: number = times[i]!;
      const at: IAutoMovieMotionHumanPosture = posture(t, project);
      const raw: IAutoMovieMotionHumanPosture["joints"] = at.joints;
      const checked: ReturnType<typeof cleared> = cleared(
        at,
        undefined,
        most,
        undefined,
        undefined,
        undefined,
        authored ? t : undefined,
      );
      if (!checked.success)
        return filmAt === undefined ? checked : locateHumanFrameFailure(checked, "", filmAt(t));
      const clear: IAutoMovieMotionHumanPosture["joints"] = checked.value.joints;
      if (left)
        most.left = Math.max(
          most.left,
          abduction(clear.leftUpperArm) - abduction(raw.leftUpperArm),
        );
      if (right)
        most.right = Math.max(
          most.right,
          abduction(clear.rightUpperArm) - abduction(raw.rightUpperArm),
        );
    }
    return { success: true, value: most };
  };
}

import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanScene,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { BINDING } from "./BINDING";
import { readBoardSite } from "./readBoardSite";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";

/** Refuse a snowboard ride whose entry ankles miss the board's bindings. */
export function admitBindings(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanScene.ISnowboardRide>,
  board: IAutoMovieMotionHumanPropReader,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  const ankles: readonly IAutoMovieVector3[] = [
    context.entry.feet.left.ankle,
    context.entry.feet.right.ankle,
  ];
  for (const binding of ["frontBinding", "rearBinding"] as const) {
    const placed: ReturnType<typeof readBoardSite> = readBoardSite(context, board, binding, 0);
    if (placed.warnings !== undefined) warnings.push(...placed.warnings);
    if (!placed.success) {
      errors.push(...placed.errors);
      continue;
    }
    const site: typeof placed.value = placed.value;
    const near: boolean =
      site !== undefined &&
      ankles.some(
        (ankle: IAutoMovieVector3): boolean =>
          Math.hypot(ankle.x - site.position.x, ankle.z - site.position.z) <=
          BINDING,
      );
    if (!near)
      errors.push(toHumanMotionError({
        performer: context.subject,
        kind: "affordance",
        axis: "on",
        value: binding,
        reason:
          site === undefined
            ? `${board.prop.subject} has no ${binding}`
            : `no foot stands within ${BINDING} m of the board's ${binding}`,
        fix: "step onto the board so each foot lands on its binding",
      }, context.offset, site?.position));
  }
  return errors.length === 0
    ? { success: true, value: undefined, ...(warnings.length === 0 ? {} : { warnings }) }
    : { success: false, value: null, errors, ...(warnings.length === 0 ? {} : { warnings }) };
}

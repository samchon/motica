import type {
  IAutoMovieBody,
  IAutoMovieBodyContact,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropFlight,
  IAutoMovieProjectileContinue,
  IAutoMovieResult,
} from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";


/**
 * What a contact that embeds nothing does, by the body's data.
 */
export function rebound(
  prop: IAutoMovieMotionHumanProp,
  body: IAutoMovieBody,
  contact: IAutoMovieBodyContact | undefined,
  size: number | undefined,
  struck: IAutoMovieMotionHumanPropFlight.IStruck,
  filmTime?: number,
): IAutoMovieResult<IAutoMovieProjectileContinue.IOutcome | undefined, IAutoMovieMotionError, null> {
  if (struck.kind === "person" && contact?.passLoss !== undefined)
    return { success: true, value: { kind: "pass", loss: contact.passLoss } };
  const friction: number | null | undefined =
    body.kineticFriction ?? body.friction;
  const restitution: number | undefined = body.restitution;
  if (friction !== null && friction !== undefined && size !== undefined) {
    if (restitution === undefined) {
      if (struck.kind === "ground" && contact?.rolling !== undefined)
        return { success: true, value: { kind: "roll", resistance: contact.rolling } };
      return refuseHumanMotion({
        kind: "parameter",
        axis: "restitution",
        value: restitution,
        feasible: null,
        reason: `prop ${prop.subject} needs a measured or explicitly authored restitution for the contacting materials before a physical rebound`,
        fix: "declare the prop body's normal restitution before asking it to rebound",
      }, filmTime);
    }
    if (restitution < 0 || restitution > 1)
      return refuseHumanMotion({
        kind: "parameter",
        axis: "restitution",
        value: restitution,
        feasible: { kind: "range", minimum: 0, maximum: 1, unit: "" },
        reason: `prop ${prop.subject} needs a normal speed ratio from zero through one`,
        fix: "declare a restitution in that interval",
      }, filmTime);
    if (restitution > 0)
      return { success: true, value: {
        kind: "bounce",
        restitution,
        friction,
        ...(contact?.rolling === undefined
          ? {}
          : { roll: { radius: size, resistance: contact.rolling } }),
      } };
  }
  if (struck.kind === "ground" && contact?.rolling !== undefined)
    return { success: true, value: { kind: "roll", resistance: contact.rolling } };
  return { success: true, value: undefined };
}

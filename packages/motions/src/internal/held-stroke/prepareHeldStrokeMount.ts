import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHeldWork,
  IAutoMovieMotionPropMount,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * A prop set on a contact at a share of the work, refused when the contact
 * does not exist: a socket, or a working point such as a fork's face, which
 * the prop then rides as it rides a socket.
 * Parameter context: The action's context.
 * Parameter mount: The prop and the socket.
 * Parameter onto: The socket's prop.
 * Parameter ratio: The share of the work it is set at.
 * Parameter time: The action-local second of the mount.
 * Returns: The mount or the finding for the missing contact.
 */
export function prepareHeldStrokeMount(
  context: IAutoMovieMotionHumanActionContext<object>,
  mount: IAutoMovieMotionHumanHeldWork.IMount,
  onto: string,
  ratio: number,
  time: number,
): IAutoMovieResult<IAutoMovieMotionPropMount, IAutoMovieMotionError, null> {
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, onto, time);
  if (!binding.success) return binding;
  const sites: readonly IAutoMovieAffordance[] =
    binding.value.prop.affordances ?? [];
  if (!sites.some((a: IAutoMovieAffordance): boolean => a.id === mount.point))
    return humanValidationFailure(context, [{
      kind: "affordance",
      axis: "point",
      value: mount.point,
      feasible: {
        kind: "alternatives",
        values: sites.map((a: IAutoMovieAffordance): string => a.id),
      },
      reason: `${onto} has no contact called ${mount.point}`,
      fix: "name a contact the receiving prop declares",
    }], time);
  return {
    success: true,
    value: { prop: mount.prop, onto, point: mount.point, start: ratio },
  };
}

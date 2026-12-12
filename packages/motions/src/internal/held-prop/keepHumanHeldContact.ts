import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanHeld,
} from "@automovie/interface";

import { mapPreparedHumanPlan } from "../action-preparation/mapPreparedHumanPlan";
import { humanHeldGrip } from "./humanHeldGrip";
import { humanHeldHold } from "./humanHeldHold";

/**
 * A plan whose hand grips its prop through the whole act and keeps it after:
 * the grip window that takes the hand over from the hold the prop came with,
 * and the hold the act leaves.
 * Parameter context: The action's context; the fingers are read at the entry.
 * Parameter plan: The act's plan, whose arm was built with the fingers kept.
 * Parameter held: The prop and the entry grip already fitted for this action.
 * Returns: The plan.
 */
export function keepHumanHeldContact(
  context: Pick<IAutoMovieMotionHumanActionContext, "entry">,
  plan: IAutoMovieMotionHumanActionPlan,
  held: IAutoMovieMotionHumanHeld.IHeld,
): IAutoMovieMotionHumanActionPlan {
  const grip: ReturnType<typeof humanHeldGrip> = humanHeldGrip(held);
  const holds: ReturnType<typeof humanHeldHold>[] = [humanHeldHold(context, held)];
  function keep(source: IAutoMovieMotionHumanActionPlan): IAutoMovieMotionHumanActionPlan {
    const { prepare: _prepare, ...prepared } = source;
    return { ...prepared, contacts: [...source.contacts, grip], holds };
  }
  return {
    ...keep(plan),
    ...(plan.prepare === undefined
      ? {}
      : { prepare: (): ReturnType<typeof mapPreparedHumanPlan> => mapPreparedHumanPlan(plan, keep) }),
  };
}

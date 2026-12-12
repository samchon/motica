import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanKeyedSelfSupport } from "./IHumanKeyedSelfSupport";
import { prepareHumanKeyedSupportContactParameter as parameter } from "./prepareHumanKeyedSupportContactParameter";

/** Lay each relative limb after the overlapping tracks that place its frame. */
export function orderHumanKeyedSelfSupports(
  context: IAutoMovieMotionHumanActionContext,
  contacts: readonly IHumanKeyedSelfSupport[],
): IAutoMovieResult<readonly IHumanKeyedSelfSupport[], IAutoMovieMotionError, null> {
  const ordered = new Set<IHumanKeyedSelfSupport>();
  const waiting = new Set<IHumanKeyedSelfSupport>();
  for (const contact of contacts) {
    const failed: ReturnType<typeof place> = place(contact);
    if (failed !== undefined) return failed;
  }
  return { success: true, value: [...ordered] };

  function place(contact: IHumanKeyedSelfSupport): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> | undefined {
    if (ordered.has(contact)) return;
    const axis = `selfContacts[${contact.index}]`;
    if (waiting.has(contact))
      return parameter(context, `${axis}.on.bone`, contact.on, "these relative limb goals form a dependency cycle", "anchor one of the linked limbs on a bone outside the cycle", contact.start);
    waiting.add(contact);
    for (const other of contacts) {
      if (other === contact || other.start > contact.end || contact.start > other.end)
        continue;
      if (other.limb === contact.limb)
        return parameter(context, axis, contact.limb, "the same limb has overlapping relative goals", "place the limb on one goal at a time", Math.max(contact.start, other.start));
      if (other.limb === contact.owner) {
        const failed: ReturnType<typeof place> = place(other);
        if (failed !== undefined) return failed;
      }
    }
    waiting.delete(contact);
    ordered.add(contact);
    return undefined;
  }
}

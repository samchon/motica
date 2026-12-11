import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanKeyedSupportContact } from "./IHumanKeyedSupportContact";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IPrepareHumanKeyedSupportSwing as ISwing } from "./IPrepareHumanKeyedSupportSwing";

/**
 * A static support between two key poses moves through one cleared swing key.
 *
 * A gap that holds a stated posture key swings through that key instead: the
 * key states the free part's pose, and a cleared key beside it would drive
 * the part back toward the floor between the two.
 *
 * @param contacts The support's contacts.
 * @param keys The stated posture keys' seconds, increasing.
 * @returns The cleared swing keys.
 */
export function prepareHumanKeyedSupportSwings(
  contacts: readonly IHumanKeyedSupportContact[],
  keys: readonly number[],
): IAutoMovieResult<ISwing[], IAutoMovieMotionError, null> {
  const warnings: IAutoMovieMotionError[] = [];
  const ordered: readonly IHumanKeyedSupportContact[] = [...contacts].sort(
    (a, b): number => a.start - b.start,
  );
  const previous: Partial<Record<IHumanKeyedSupportContact["window"]["part"], IHumanKeyedSupportContact>> = {};
  const swings: ISwing[] = [];
  for (const contact of ordered) {
    const part: IHumanKeyedSupportContact["window"]["part"] = contact.window.part;
    const before: IHumanKeyedSupportContact | undefined = previous[part];
    previous[part] = contact;
    if (
      before === undefined ||
      before.end >= contact.start ||
      before.frame !== contact.frame ||
      keys.some((time: number): boolean => before.end < time && time < contact.start)
    )
      continue;
    const departure: ReturnType<typeof before.at> = before.at(before.end);
    if (!departure.success) return withContactWarnings(departure, { warnings });
    warnings.push(...(departure.warnings ?? []));
    const arrival: ReturnType<typeof contact.at> = contact.at(contact.start);
    if (!arrival.success) return withContactWarnings(arrival, { warnings });
    warnings.push(...(arrival.warnings ?? []));
    const from: IAutoMovieRigidTransform = departure.value;
    const to: IAutoMovieRigidTransform = arrival.value;
    const middle: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(from.position, to.position)(
      0.5,
    );
    swings.push({
      contact,
      time: before.end + (contact.start - before.end) / 2,
      frame: {
        position: {
          ...middle,
          y: Math.max(from.position.y, to.position.y) + contact.lift,
        },
        rotation: from.rotation,
      },
    });
  }
  return withContactWarnings({ success: true, value: swings }, { warnings });
}

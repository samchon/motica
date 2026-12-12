import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
} from "@automovie/interface";

import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { admitExpectedHumanBase } from "../entry-support/expectHumanBase";
import { prepareBaseDip } from "../prepared-tracks/prepareBaseDip";

/**
 * Lower and return the pelvis over the two entry foot plants.
 *
 * A hand that holds a prop at the entry keeps it: the base leaves that arm and
 * hand to the custody that holds them, as `Base.stand` does.
 */
export function baseDip<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IDip<Instant>,
): ReturnType<typeof prepareBaseDip> {
  const entry: ReturnType<typeof admitExpectedHumanBase> = admitExpectedHumanBase(context, "standing");
  if (!entry.success) return entry;
  return prepareBaseDip(
    context,
    props,
    AutoMovieMotionHumanBase.entered(context, props),
  );
}

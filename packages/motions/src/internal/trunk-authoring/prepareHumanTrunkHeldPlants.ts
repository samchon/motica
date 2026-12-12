import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionInfluence,
} from "@automovie/interface";

/**
 * The entered ground plants a trunk change holds under the legs it writes,
 * published for the span its leg tracks claim.
 *
 * A part writing a leg track releases the base's contacts on that limb
 * (`releaseHumanContacts`), so a lean or a crouch that keeps its feet on the
 * ground states those plants itself. Over a carrier or another action beneath,
 * whose own contacts stand, it states none. A change whose heels rise frees
 * the plants' held socket, so the audits read the sole's lowest socket as it
 * rolls onto the ball.
 *
 * @param context The action's context, whose entry plants are held.
 * @param props The legs written, the change's influence, the plan's end in
 *   seconds and whether the heels rise.
 * @returns The held plants, as shares of the plan.
 */
export function prepareHumanTrunkHeldPlants(
  context: IAutoMovieMotionHumanActionContext,
  props: {
    legs: readonly AutoMovieHumanSide[];
    influence: IAutoMovieMotionInfluence;
    end: number;
    rolls: boolean;
  },
): IAutoMovieMotionHumanPreparedContact[] {
  if (context.carrier !== undefined || (context.beneath?.length ?? 0) > 0)
    return [];
  return context.entry.supports.flatMap(
    (
      support: IAutoMovieMotionHumanEntryState.ISupport,
    ): IAutoMovieMotionHumanPreparedContact[] => {
      if (
        support.kind !== "plant" ||
        support.support.kind !== "ground" ||
        !props.legs.some(
          (side: AutoMovieHumanSide): boolean =>
            context.entry.feet[side].planted && support.part === `${side}Foot`,
        )
      )
        return [];
      const { socket, ...held } = support;
      return [
        {
          ...held,
          ...(props.rolls || socket === undefined ? {} : { socket }),
          start: props.influence.start / props.end,
          end: props.influence.end / props.end,
        },
      ];
    },
  );
}

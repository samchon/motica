import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../../authoring/AutoMovieMotionHumanFrame";

/**
 * The side wall the free hand takes to put a helmet on in both hands: of the
 * prop's two side holds (`hold` and `brace`), the one the holding hand does not
 * hold, the farther from that hand as the act enters; none for an item
 * without both, which is steadied on the head instead.
 */
export function oppositeSide(
  context: IAutoMovieMotionHumanActionContext<object>,
  prop: string,
  holder: AutoMovieHumanSide,
): IAutoMovieResult<string | undefined, IAutoMovieMotionError, null> {
  const sites: readonly string[] = ["hold", "brace"];
  const declared: readonly IAutoMovieAffordance[] =
    context.prop(prop).prop.affordances ?? [];
  if (
    !sites.every((site: string): boolean =>
      declared.some(
        (affordance: IAutoMovieAffordance): boolean => affordance.id === site,
      ),
    )
  )
    return { success: true, value: undefined };
  const hand: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(context, {
    target: { type: "link", link: `${holder}Hand` },
  })(0);
  if (!hand.success) return hand;
  const origin: typeof hand.value.position = hand.value.position;
  function far(site: string): IAutoMovieResult<number, IAutoMovieMotionError, null> {
    const target: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(context, {
      target: { type: "site", entity: prop, site },
    })(0);
    return target.success
      ? { ...target, value: AutoMovieEngineVector3.distance(origin, target.value.position) }
      : target;
  }
  const hold: ReturnType<typeof far> = far("hold");
  if (!hold.success) return withContactWarnings(hold, hand);
  const brace: ReturnType<typeof far> = far("brace");
  if (!brace.success) return withContactWarnings(brace, hand, hold);
  return withContactWarnings({
    success: true, value: hold.value >= brace.value ? "hold" : "brace",
  }, hand, hold, brace);
}

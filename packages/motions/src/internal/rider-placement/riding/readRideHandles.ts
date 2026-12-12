import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareOffset as humanHandPrepareOffset } from "../../hand-placement/human-hand/prepareOffset";
import { preparePlaceRideReinPalm } from "../equestrian/preparePlaceRideReinPalm";
import type { IHumanRideHandsHandle } from "./IHumanRideHandsHandle";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Read the support's points a ride's hands are told to hold (`HumanRideHands`):
 * each point's rest geometry and declaration, and for a rein the body's own
 * palm frame the hand meets it with.
 * Parameter body: The body.
 * Parameter on: The support's subject id, for the refusal.
 * Parameter support: The support.
 * Parameter hands: The point each hand holds, by id; none when absent.
 * Returns: Each holding hand's handle record.
 * When a hand names a point the support lacks, listing
 * its points.
 */
export function readRideHandles(
  body: IAutoMovieMotionHumanBody,
  on: string,
  support: IAutoMovieMotionHumanPropReader,
  hands: Partial<Record<AutoMovieHumanSide, string>> | undefined,
  filmTime: number,
): IAutoMovieResult<Partial<Record<AutoMovieHumanSide, IHumanRideHandsHandle>>, IAutoMovieMotionError, null> {
  const handles: Partial<Record<AutoMovieHumanSide, IHumanRideHandsHandle>> =
    {};
  for (const side of ["left", "right"] as const) {
    const id: string | undefined =
      side === "left" ? hands?.left : hands?.right;
    if (id === undefined) continue;
    const rest: IAutoMovieMotionHumanPropReader["prop"]["points"][string] | undefined =
      support.prop.points[id];
    if (rest === undefined)
      return refuseHumanMotion({
        kind: "affordance",
        axis: "hands",
        value: id,
        feasible: {
          kind: "alternatives",
          values: Object.keys(support.prop.points),
        },
        reason: `${on} has no point ${id} for the ${side} hand`,
        fix: "name one of the support's points",
      }, filmTime);
    const affordance: IAutoMovieAffordance | undefined =
      support.prop.affordances?.find(
        (a: IAutoMovieAffordance): boolean => a.id === id,
      );
    const handle: IHumanRideHandsHandle = {
      id,
      side,
      rest,
      affordance,
      ...(affordance?.kind === "rein"
        ? {
            reinPalm: preparePlaceRideReinPalm(
              humanHandPrepareOffset(body, side, "palm")(),
            ),
          }
        : {}),
    };
    if (side === "left") handles.left = handle;
    else handles.right = handle;
  }
  return { success: true, value: handles };
}

import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanHand,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IFreePress } from "./IFreePress";
import type { IFingerStep } from "./IFingerStep";

/**
 * Minimize wrist travel on the layered graph of digit assignments.
 *
 * Adapted from the existing manipulate planner (AutoMovie e18bc0389,
 * authoring/internal/fingerSites.ts). Handrix §5.2 motivates the wrist-motion
 * cost (ElKoura and Singh, SCA 2003, pp. 110–119).
 */
export function fingerSites(
  presses: readonly IFreePress[],
  free: readonly IAutoMovieMotionHumanHand.DigitSurface[],
  wrist: (press: IAutoMovieMotionHumanHand.ISitePress) => IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null>,
): IAutoMovieResult<readonly IAutoMovieMotionHumanHand.DigitSurface[], IAutoMovieMotionError, null> {
  const warnings: IAutoMovieMotionError[] = [];
  const errors: IAutoMovieMotionError[] = [];
  const layers: IFingerStep[][] = [];
  for (const press of presses) {
    const digits: readonly IAutoMovieMotionHumanHand.DigitSurface[] =
      press.digit === undefined ? free : [press.digit];
    const layer: IFingerStep[] = [];
    for (const digit of digits) {
      const placed: ReturnType<typeof wrist> = wrist({ ...press, digit });
      warnings.push(...(placed.warnings ?? []));
      if (!placed.success) errors.push(...placed.errors);
      else layer.push({ digit, place: placed.value, cost: 0, next: undefined });
    }
    layers.push(layer);
  }
  const notices: Pick<ReturnType<typeof fingerSites>, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (errors.length !== 0) return { success: false, value: null, errors, ...notices };
  let suffix: readonly IFingerStep[] = [];
  for (let i: number = layers.length - 1; i >= 0; --i) {
    const layer: IFingerStep[] = layers[i]!;
    for (const step of layer) {
      let cost: number = Infinity;
      let next: IFingerStep | undefined;
      for (const candidate of suffix) {
        const travel: number =
          AutoMovieEngineVector3.distance(step.place, candidate.place) + candidate.cost;
        // The layer is in finger order, so equal costs keep the earlier suffix.
        if (next === undefined || travel < cost) {
          cost = travel;
          next = candidate;
        }
      }
      step.cost = next === undefined ? 0 : cost;
      step.next = next;
    }
    suffix = layer;
  }
  const first: IFingerStep | undefined = suffix.reduce<IFingerStep | undefined>(
    (best: IFingerStep | undefined, step: IFingerStep): IFingerStep | undefined => best === undefined || step.cost < best.cost ? step : best,
    undefined,
  );
  const digits: IAutoMovieMotionHumanHand.DigitSurface[] = [];
  for (let step: IFingerStep | undefined = first; step !== undefined; step = step.next)
    digits.push(step.digit);
  return { success: true, value: digits, ...notices };
}

import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanProp,
  IAutoMovieResult,
  IAutoMovieTransform,
} from "@automovie/interface";

import { custodySiteExtent } from "../prop-custody/custodySiteExtent";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * Measure a prop's solid extent below a site's local XZ plane, in metres.
 */
export function custodyDepth(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCustody.IDepth,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, props.prop);
  if (!binding.success) return binding;
  const model: IAutoMovieMotionHumanProp = binding.value.prop;
  const affordances: readonly IAutoMovieAffordance[] =
    model.affordances ?? [];
  const site: IAutoMovieTransform | undefined = affordances.find(
    (affordance: IAutoMovieAffordance): boolean =>
      affordance.id === props.site,
  )?.frame;
  if (site === undefined)
    return humanValidationFailure(context, [{
      kind: "affordance",
      axis: "site",
      value: props.site,
      feasible: {
        kind: "alternatives",
        values: affordances.map(
          (affordance: IAutoMovieAffordance): string => affordance.id,
        ),
      },
      reason: `prop "${props.prop}" declares no site "${props.site}"`,
      fix: "name a site the prop declares",
    }]);
  return { success: true, value: custodySiteExtent(model, site, "below") };
}

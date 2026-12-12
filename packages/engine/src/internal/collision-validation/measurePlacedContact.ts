import type { IAutoMoviePlacedContact } from "@automovie/interface";

import { measureGrip } from "./measureGrip";
import { measureSupport } from "./measureSupport";
import { unsupportedPlacedCheck } from "./unsupportedPlacedCheck";

/**
 * Measure a support or grip at one film instant, or report an absent sample
 * as unsupported.
 */
export function measurePlacedContact(
  props: IAutoMoviePlacedContact.IProps,
): IAutoMoviePlacedContact.IResult {
  if (props.sample === undefined)
    return unsupportedPlacedCheck(`${props.path}.sample`, "A placed support or grip sample");
  return props.kind === "support"
    ? measureSupport(props, props.sample)
    : measureGrip(props, props.sample);
}

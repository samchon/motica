import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
} from "@automovie/interface";

import type { ISpan } from "./read-human-affordance-span/ISpan";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Read distance along a named affordance from its centre in metres. */
export function readHumanAffordanceSpan(
  context: Pick<IAutoMovieMotionHumanActionContext, "prop">,
  subject: string,
  id: string,
  share: number,
): IAutoMovieResult<ISpan, IAutoMovieMotionError, null> {
  const admitted: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("site.along", share, {
    kind: "range", minimum: -0.5, maximum: 0.5, unit: "",
  });
  if (!admitted.success) return admitted;
  const prepared: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, subject);
  if (!prepared.success) return prepared;
  const read: IAutoMovieMotionHumanPropReader = prepared.value;
  const found: IAutoMovieAffordance | undefined = (
    read.prop.affordances ?? []
  ).find((affordance: IAutoMovieAffordance): boolean => affordance.id === id);
  if (found === undefined || found.length === undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "site",
      value: `${subject}.${id}`,
      feasible: {
        kind: "alternatives",
        values: (read.prop.affordances ?? [])
          .filter(
            (affordance: IAutoMovieAffordance): boolean =>
              affordance.length !== undefined,
          )
          .map((affordance: IAutoMovieAffordance): string => affordance.id),
      },
      reason: `${subject} declares no contact named ${id} with a length to lie along`,
      fix: "name a contact of the prop that has a length, or state the site as an offset",
    });
  return { ...prepared, value: { read, found, distance: admitted.value * found.length } };
}

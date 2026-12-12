import type {
  IAutoMovieConstraintError,
  IAutoMovieMotionGround,
  IAutoMovieResult,
  IAutoMovieMotionStride,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieEngineMotionFoothold } from "../../motion/AutoMovieEngineMotionFoothold";
import { readStrideError } from "../motion-stride/readStrideError";
import { admitKernelResult } from "../validation-shared/admitKernelResult";
import type { IContact } from "./IContact";
import { MAX_CANDIDATES } from "./MAX_CANDIDATES";
import { contact } from "./contact";
import { offsets } from "./offsets";
import { prepareFootholdAtPoint } from "./prepareFootholdAtPoint";

/**
 * Find the nearest sampled holding contact within the stance's range.
 *
 * Fankhauser, Perceptive Locomotion for Legged Robots in Rough Terrain
 * (2018), section 5.4.2, Algorithm 1, visits map sites by planar distance
 * from the nominal plant and tests terrain before reachability. The motion
 * ground exposes point queries, so stride samples a disk and admits each
 * patch with the prepared sole fit.
 */
export function findStrideFoothold(
  search: IAutoMovieMotionStride.IFootholdSearch,
  spacing: number,
  ground: IAutoMovieMotionGround,
  near: IAutoMovieVector3,
  heading: number,
  contains?: (position: IAutoMovieVector3) => boolean,
): IAutoMovieResult<IContact, IAutoMovieConstraintError, null> {
  const { radius }: IAutoMovieMotionStride.IFootholdSearch = search;
  const prepared: ReturnType<typeof prepareFootholdAtPoint> =
    prepareFootholdAtPoint({ ...search, ground, heading });
  if (!prepared.success) return admitKernelResult(prepared);
  const fitAt: typeof prepared.value = prepared.value;
  const nominal: ReturnType<typeof fitAt> = fitAt(near.x, near.z);
  if (nominal.success && holds(nominal.value)) return contact(nominal.value);
  if (radius > 0) {
    const rings: number = Math.max(1, Math.floor(radius / spacing));
    // The nearest rings still use the requested spacing if the count overflows.
    const step: number = rings === Infinity ? spacing : radius / rings;
    let tried: number = 1;
    for (const offset of offsets(rings)) {
      if (tried === MAX_CANDIDATES)
        return {
          success: false,
          value: null,
          errors: [
            {
              ...readStrideError(
                "coverage",
                "foothold.radius",
                radius,
                "A supported foothold within the search budget.",
                `foothold search unresolved after ${MAX_CANDIDATES} site trials within ${radius} m`,
                "Increase foothold spacing or reduce the radius.",
              ),
              cause: "search",
              location: { point: near },
            },
            ...(nominal.success ? [] : admitKernelResult(nominal).errors),
          ],
        };
      ++tried;
      const fit: ReturnType<typeof fitAt> = fitAt(
        near.x + offset.x * step,
        near.z + offset.z * step,
      );
      if (fit.success && holds(fit.value)) return contact(fit.value);
    }
  }
  if (!nominal.success) {
    const rejected = admitKernelResult(nominal);
    return {
      ...rejected,
      errors: rejected.errors.map((error) => ({ ...error, location: { point: near } })),
    };
  }
  const slips: boolean = nominal.value.slips;
  const reason: string = slips
    ? "the nominal sole slips"
    : "the grounded nominal sole lies outside the stance range";
  return {
    success: false,
    value: null,
    errors: [{
      ...readStrideError(
        "physics",
        "foothold",
        slips ? nominal.value.demand : nominal.value.position,
        "A holding foothold within the stance's range.",
        `no holding foothold found at the sampled sites within ${radius} m (${reason})`,
        slips ? "Increase sole friction or use a shallower support." : "Adjust the stance range or foothold search.",
      ),
      cause: slips ? "slips" : "range",
      location: { point: nominal.value.position },
    }],
  };

  function holds(foothold: AutoMovieEngineMotionFoothold.IFoothold): boolean {
    return !foothold.slips && (contains?.(foothold.position) ?? true);
  }
}

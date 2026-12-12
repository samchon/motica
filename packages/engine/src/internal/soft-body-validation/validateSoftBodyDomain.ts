import type {
  IAutoMovieValidateSoftBodyDomain,
  IAutoMovieConstraintValidation,
} from "@automovie/interface";

import { shortestIndexedSoftClothRest } from "../soft-body-topology/shortestIndexedSoftClothRest";
import { inspectSoftBodyDomain } from "./inspectSoftBodyDomain";

/** Validate a domain, reading an indexed cloth's shortest rest edge. */
export function validateSoftBodyDomain(
  props: IAutoMovieValidateSoftBodyDomain.IProps,
): IAutoMovieConstraintValidation {
  return inspectSoftBodyDomain(props, shortestIndexedSoftClothRest);
}

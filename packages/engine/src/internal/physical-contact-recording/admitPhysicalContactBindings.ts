import type {
  IAutoMoviePhysicalContactBinding,
  IAutoMoviePhysicalPointBound,
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  preparePhysicalContactBindingAdmission,
} from "../physical-contact-targets/preparePhysicalContactBindingAdmission";

export function admitPhysicalContactBindings(
  input: IAutoMoviePhysicalSimulationInput.IInput,
  body: IAutoMoviePhysicalSimulationInput.IBody,
  bindings: IAutoMoviePhysicalContactBinding[] | undefined,
  pointBounds?: IAutoMoviePhysicalPointBound[],
): IAutoMovieResult<null, IAutoMoviePhysicalSimulationError> {
  const admission = preparePhysicalContactBindingAdmission(input.bodies);
  return admission.forBody(body, !!(bindings?.length || pointBounds?.length))(
    bindings,
    pointBounds,
  );
}

import type {
  IAutoMoviePhysicalContactBindingRows,
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePoses,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type {
  IPhysicalContactPoseReference,
} from "../physical-contact-targets/IPhysicalContactPoseReference";
import {
  preparePhysicalContactBindingRows,
} from "../physical-contact-targets/preparePhysicalContactBindingRows";

export function physicalContactBindingRows(
  input: IAutoMoviePhysicalContactBindingRows.IInput,
): IAutoMovieResult<IAutoMoviePhysicalContactBindingRows.IResult, IAutoMoviePhysicalSimulationError, null> {
  /*
   * Prepare one body's relationship witnesses. Same-body endpoints follow the
   * candidate and outside receivers read the original actual snapshot.
   */
  return preparePhysicalContactBindingRows(
    input,
    (body: string, bone: string): IPhysicalContactPoseReference => {
      if (body === input.body)
        return {
          key: bone,
          read: (poses: IAutoMoviePoses): IAutoMovieRigidTransform =>
            poses[bone]!,
        };
      const pose = input.actual[body]?.[bone];
      return { read: (): IAutoMovieRigidTransform => pose! };
    },
  );
}

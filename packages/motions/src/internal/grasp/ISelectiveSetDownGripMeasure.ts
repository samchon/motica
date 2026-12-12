import type {
  IAutoMovieGeometryError,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalShapeBox,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanGripPressed } from "./IHumanGripPressed";

/** The selective set-down grip's contacts, read on one placed hand. */
export interface ISelectiveSetDownGripMeasure {
  selected(
    shape: IAutoMoviePhysicalShapeBox,
    frame: IAutoMovieRigidTransform,
    axis?: IAutoMovieVector3,
  ): IAutoMovieResult<boolean, IAutoMovieGeometryError, null>;
  pinchGaps(
    shape: IAutoMoviePhysicalShapeBox,
    frame: IAutoMovieRigidTransform,
    axis: IAutoMovieVector3,
  ): IAutoMovieResult<string, IAutoMovieGeometryError, null>;
  retained(
    shape: IAutoMoviePhysicalShapeBox,
    frame: IAutoMovieRigidTransform,
    axis?: IAutoMovieVector3,
  ): IAutoMovieResult<boolean, IAutoMovieGeometryError, null>;
  clear(
    shape: IAutoMoviePhysicalShape,
    frame: IAutoMovieRigidTransform,
    pressed?: IHumanGripPressed,
  ): boolean;
  clearanceFailure(
    shape: IAutoMoviePhysicalShape,
    frame: IAutoMovieRigidTransform,
    pressed: IHumanGripPressed,
  ): string | undefined;
}

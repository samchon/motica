import type {
  IAutoMovieMotionGround,
  IAutoMovieMotionGroundFit,
  IAutoMovieQuaternion,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineQuaternion } from "../../math/AutoMovieEngineQuaternion";
import { heading as spatialFrameHeading } from "../motion-frame/spatial-frame/heading";
import { prepareOnPlane as spatialFramePrepareOnPlane } from "../motion-frame/spatial-frame/prepareOnPlane";
import { preparePoint as spatialFramePreparePoint } from "../motion-frame/spatial-frame/preparePoint";
import { yaw as spatialFrameYaw } from "../motion-frame/spatial-frame/yaw";
import type { FitReader } from "./FitReader";
import type { ICentroidAxis } from "./ICentroidAxis";
import { LEVEL } from "./LEVEL";
import { groundFitPlane } from "./groundFitPlane";
import { prepareCentroidAxis } from "./prepareCentroidAxis";
import { refuseEmptyGroundFit } from "./refuseEmptyGroundFit";

/** Fit the level contacts and finish the requested result. */
export function prepare<Value>(
  props: Omit<IAutoMovieMotionGroundFit.IProps, "placement">,
  finish: (
    placement: IAutoMovieTransform,
    plane: IAutoMovieMotionGroundFit.IPlane,
    ground: IAutoMovieMotionGround,
    contacts: readonly IAutoMovieVector3[],
  ) => Value,
): FitReader<Value> {
  const defaultGround: IAutoMovieMotionGround = props.ground ?? LEVEL;
  const contacts: IAutoMovieVector3[] = props.contacts.map(
    (contact: IAutoMovieVector3): IAutoMovieVector3 => ({ ...contact }),
  );
  const count: number = contacts.length;
  if (count === 0) {
    const empty = refuseEmptyGroundFit("$input.contacts");
    return (): IAutoMovieMotionGroundFit.IResult<never> => empty;
  }
  const headroom: number = 2 ** Math.ceil(Math.log2(count + 1));
  const centroidX: ICentroidAxis = prepareCentroidAxis(contacts, "x", headroom);
  const centroidY: ICentroidAxis = prepareCentroidAxis(contacts, "y", headroom);
  const centroidZ: ICentroidAxis = prepareCentroidAxis(contacts, "z", headroom);
  const deferDivision: boolean =
    centroidX.divisor !== 1 ||
    centroidY.divisor !== 1 ||
    centroidZ.divisor !== 1;
  return (
    given: IAutoMovieMotionGroundFit.IProps["placement"],
    ground: IAutoMovieMotionGround = defaultGround,
  ): IAutoMovieMotionGroundFit.IResult<Value> => {
    const heading: number = spatialFrameHeading(given.rotation);
    const level: IAutoMovieTransform = {
      translation: given.translation,
      rotation: spatialFrameYaw(heading),
      scale: given.scale,
    };
    const levelPoint: (local: IAutoMovieVector3) => IAutoMovieVector3 =
      spatialFramePreparePoint(level);
    const under: IAutoMovieVector3[] = contacts.map(
      (contact: IAutoMovieVector3): IAutoMovieVector3 => {
        const p: IAutoMovieVector3 = levelPoint(contact);
        p.y = ground.height(p.x, p.z);
        return p;
      },
    );
    const fitted: IAutoMovieMotionGroundFit.IResult<IAutoMovieMotionGroundFit.IPlane> = groundFitPlane(under);
    if (fitted.success === false) return fitted;
    const surface: IAutoMovieMotionGroundFit.IPlane = fitted.value;

    const rotation: IAutoMovieQuaternion = spatialFramePrepareOnPlane(
      heading,
    )(surface.normal);
    const localCentroid: IAutoMovieVector3 = {
      x: centroidX.numerator * given.scale.x,
      y: centroidY.numerator * given.scale.y,
      z: centroidZ.numerator * given.scale.z,
    };
    if (deferDivision) {
      localCentroid.x /= centroidX.divisor;
      localCentroid.y /= centroidY.divisor;
      localCentroid.z /= centroidZ.divisor;
    }
    const carried: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      rotation,
      localCentroid,
    );
    const placement: IAutoMovieTransform = {
      translation: {
        x: surface.point.x - carried.x,
        y: surface.point.y - carried.y,
        z: surface.point.z - carried.z,
      },
      rotation,
      scale: { ...given.scale },
    };
    return {
      success: true,
      value: finish(placement, surface, ground, contacts),
    };
  };
}

import type {
  AutoMovieHumanoidBone,
  IAutoMovieGeometryActorReader,
  IAutoMovieGeometryError,
  IAutoMovieGeometrySelector,
  IAutoMovieResolvedBone,
  IAutoMovieResult,
  IAutoMovieSkeleton,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineHumanoidJointAxes } from "../../kinematics/AutoMovieEngineHumanoidJointAxes";
import { placeTransformedPoint } from "../film-shared/placeTransformedPoint";
import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { prepareResolvePose } from "../pose-resolution/prepareResolvePose";
import { of } from "../rigid-transforms/transform/of";
import { prepareOrRefuse } from "./prepareOrRefuse";

/** Bind the point an actor selector names: its root, or one resolved bone. */
export function prepareActorSelector(
  selector: Extract<IAutoMovieGeometrySelector, { kind: "actor" }>,
  actor: IAutoMovieGeometryActorReader.ICompiledActor,
): (spatial: IAutoMovieGeometryActorReader.ISpatialSample) => IAutoMovieResult<IAutoMovieVector3, IAutoMovieGeometryError, null> {
  if (selector.bone === undefined)
    return (spatial) => ({ success: true, value: spatial.position });
  const rig: IAutoMovieSkeleton | null = actor.model.skeleton;
  const resolve =
    rig === null
      ? null
      : prepareOrRefuse(() =>
          prepareResolvePose(
            rig,
            AutoMovieEngineHumanoidJointAxes,
            undefined,
            undefined,
            [selector.bone as AutoMovieHumanoidBone],
          ),
        );
  return (spatial): IAutoMovieResult<IAutoMovieVector3, IAutoMovieGeometryError, null> => {
    if (resolve === null)
      return refuseGeometry("measurement",
        `Actor "${selector.actor}" has no skeleton, so bone "${selector.bone}" cannot resolve.`,
        {
          path: "$input.selector.bone",
          value: selector.bone,
          location: { subject: selector.actor, point: spatial.position },
        },
      );
    const [bone]: IAutoMovieResolvedBone[] = resolve(spatial.pose);
    if (bone === undefined)
      return refuseGeometry("measurement",
        `Actor "${selector.actor}" has no resolved bone "${selector.bone}". Correct the selector or rig.`,
        {
          path: "$input.selector.bone",
          value: selector.bone,
          location: { subject: selector.actor, point: spatial.position },
        },
      );
    const rootPoint: IAutoMovieVector3 =
      spatial.poseRoot === null
        ? bone.worldPosition
        : placeTransformedPoint(
            of(spatial.poseRoot.translation, spatial.poseRoot.rotation),
            bone.worldPosition,
          );
    return { success: true, value: placeTransformedPoint(spatial.nodeTransform, rootPoint) };
  };
}

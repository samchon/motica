import type {
  IAutoMovieBuiltPopulation,
  IAutoMovieConstraintError,
  IAutoMovieExplicitInstanceTransform,
  IAutoMovieInstanceSetDesign,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieSubjectBox,
  IAutoMovieVector3,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import {
  AutoMovieEngineArchitecture,
} from "../../architecture/AutoMovieEngineArchitecture";
import {
  AutoMovieEngineViolationCollector,
} from "../../validation/AutoMovieEngineViolationCollector";
import { multiply } from "../rotation/quaternion/multiply";
import { normalize } from "../rotation/quaternion/normalize";
import { prepareAxisAngle } from "../rotation/quaternion/prepareAxisAngle";
import { rotateVector } from "../rotation/quaternion/rotateVector";
import { UP } from "../vectors/vector3/UP";
import { add } from "../vectors/vector3/add";
import { boundWorldPoints } from "../world-point-bounds/boundWorldPoints";
import { instanceSetExtremeSlots } from "./instanceSetExtremeSlots";
import { placeInstancePoint } from "./placeInstancePoint";
import { prototypeBoxCorners } from "./prototypeBoxCorners";
import { prototypeOffsetBounds } from "./prototypeOffsetBounds";
import { scaled } from "./scaled";

export function instanceSetPlacementBounds(
  set: IAutoMovieInstanceSetDesign,
  prototypeBounds: IAutoMovieBuiltPopulation["prototypeBounds"],
  path: string = "$input",
): IAutoMovieResult<IAutoMovieSubjectBox, IAutoMovieConstraintError, null> {
  const layout: IAutoMovieInstanceSetDesign["layout"] = set.layout;
  const collector: IAutoMovieViolationCollector =
    new AutoMovieEngineViolationCollector();
  AutoMovieEngineArchitecture.validateBuiltPopulation(
    { set, prototypeBounds },
    path,
    collector,
  );
  const admission = collector.toValidation();
  if (!admission.success)
    return {
      success: false,
      value: null,
      errors: admission.errors.map((finding) => ({
        ...finding,
        location: { ...finding.location, subject: set.id },
      })),
      ...(admission.warnings === undefined ? {} : { warnings: admission.warnings }),
    };
  if (layout.kind === "along-route")
    throw new Error("Population admission accepted a production-world route layout.");
  const warnings = admission.warnings === undefined ? {} : { warnings: admission.warnings };
  const corners: IAutoMovieVector3[] = prototypeBoxCorners(prototypeBounds);
  const facing: IAutoMovieQuaternion =
    prepareAxisAngle(UP)(set.facingDeg);
  if (layout.kind === "explicit")
    return { success: true, ...warnings, value: boundWorldPoints(
      layout.transforms
        .slice(0, set.count)
        .flatMap(
          (
            transform: IAutoMovieExplicitInstanceTransform,
          ): IAutoMovieVector3[] => {
            const position: IAutoMovieVector3 = placeInstancePoint(
              set,
              transform.translation,
            );
            const rotation: IAutoMovieQuaternion =
              normalize(
                multiply(
                  facing,
                  transform.rotation,
                ),
              );
            return corners.map(
              (corner: IAutoMovieVector3): IAutoMovieVector3 =>
                add(
                  position,
                  rotateVector(
                    rotation,
                    scaled(corner, transform.scale),
                  ),
                ),
            );
          },
        ),
    )! };
  const placement: IAutoMovieSubjectBox =
    layout.kind === "scatter"
      ? {
          min: {
            x: set.anchor.x - layout.radius,
            y: set.anchor.y,
            z: set.anchor.z - layout.radius,
          },
          max: {
            x: set.anchor.x + layout.radius,
            y: set.anchor.y,
            z: set.anchor.z + layout.radius,
          },
        }
      : boundWorldPoints(
          instanceSetExtremeSlots(set, layout).map(
            (point: IAutoMovieVector3): IAutoMovieVector3 =>
              placeInstancePoint(set, point),
          ),
        )!;
  const offset: IAutoMovieSubjectBox = prototypeOffsetBounds(set, corners);
  return {
    success: true,
    ...warnings,
    value: {
      min: add(placement.min, offset.min),
      max: add(placement.max, offset.max),
    },
  };
}

import {
  IAutoMovieGeometryResult,
  type IAutoMovieGeometryError,
  type IAutoMovieGeometryMeasurementInput,
  type IAutoMovieGeometryQuery,
  type IAutoMovieResult,
} from "@automovie/interface";

import { measureGeometryCamera } from "../internal/measureGeometryCamera";
import { measureGeometryDistance } from "../internal/measureGeometryDistance";
import { measureGeometryEffect } from "../internal/measureGeometryEffect";
import { measureGeometryFormation } from "../internal/measureGeometryFormation";
import { measureGeometryGround } from "../internal/measureGeometryGround";
import { measureGeometryPose } from "../internal/measureGeometryPose";
import { measureGeometryReach } from "../internal/measureGeometryReach";

/** Measure current film geometry from caller-established records. */
export namespace AutoMovieEngineGeometryObservation {
  /**
   * Answer one geometry question from current records or report the unresolved
   * record, selector or sample time.
   */
  export function measure(
    props: IAutoMovieGeometryMeasurementInput,
  ): IAutoMovieResult<IAutoMovieGeometryResult, IAutoMovieGeometryError, null> {
    const request: IAutoMovieGeometryQuery = props.request;
    switch (request.query) {
      case "distance":
        return measureGeometryDistance(props, request);
      case "reach":
        return measureGeometryReach(props, request);
      case "ground":
        return measureGeometryGround(props, request);
      case "formation":
        return measureGeometryFormation(props, request);
      case "effect":
        return measureGeometryEffect(props, request);
      case "pose":
        return measureGeometryPose(props, request);
      case "camera":
        return measureGeometryCamera(props, request);
    }
  }
}

import {
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanProp,
  IAutoMovieResult,
  IAutoMoviePhysicalShapeBounds,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanRegripLine } from "./IHumanRegripLine";
import { readHumanRegripSite } from "./humanRegripSite";

/**
 * The site's +X line in the world. Any point on the line gives the same turn;
 * the pivot is the midpoint of the prop's extent projected on the line, so an
 * orientation error has the shortest largest lever to either end.
 */
export function prepareHumanRegripLine(
  prop: IAutoMovieMotionHumanProp,
  id: string,
  filmTime?: number,
): IAutoMovieResult<(frame: IAutoMovieRigidTransform) => IHumanRegripLine, IAutoMovieMotionError, null> {
  const site: ReturnType<typeof readHumanRegripSite> = readHumanRegripSite(prop, id, filmTime);
  if (!site.success) return site;
  const affordance: IAutoMovieAffordance = site.value;
  let low: number = 0;
  let high: number = 0;
  if (prop.shapes !== undefined && prop.shapes.length !== 0) {
    const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
      affordance.frame.rotation,
    );
    const relative: IAutoMovieRigidTransform = {
      position: AutoMovieEngineQuaternion.rotateVector(
        inverse,
        AutoMovieEngineVector3.scale(affordance.frame.translation, -1),
      ),
      rotation: inverse,
    };
    for (const shape of prop.shapes) {
      const bounds: IAutoMoviePhysicalShapeBounds.IResult =
        AutoMovieEnginePhysics.preparePhysicalShapeBounds(shape)(relative);
      low = Math.min(low, bounds.min.x);
      high = Math.max(high, bounds.max.x);
    }
  }
  const middle: number = (low + high) / 2;
  return { ...site, value };
  function value(frame: IAutoMovieRigidTransform): IHumanRegripLine {
    const direction: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      AutoMovieEngineQuaternion.multiply(
        frame.rotation,
        affordance.frame.rotation,
      ),
      { x: 1, y: 0, z: 0 },
    );
    return {
      pivot: AutoMovieEngineVector3.add(
        AutoMovieEngineVector3.add(
          frame.position,
          AutoMovieEngineQuaternion.rotateVector(
            frame.rotation,
            affordance.frame.translation,
          ),
        ),
        AutoMovieEngineVector3.scale(direction, middle),
      ),
      direction,
    };
  }
}

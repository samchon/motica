import type { IAutoMovieVector3 } from "@automovie/interface";
import * as THREE from "three";

import type { IAutoMovieRenderViewerSubjectBounds } from "../../scene/IAutoMovieRenderViewerSubjectBounds";
import type { IAutoMovieRenderViewerSubjectLens } from "../../scene/IAutoMovieRenderViewerSubjectLens";
import type { IAutoMovieRenderViewerSubjectPose } from "../../scene/IAutoMovieRenderViewerSubjectPose";
import type { IAutoMovieRenderViewerViewpoint } from "../../scene/IAutoMovieRenderViewerViewpoint";
import { framingRadius } from "./framingRadius";

/**
 * Frame a finite ordered world-space box using its half-diagonal sphere and
 * the narrower perspective field. A point uses a 0.5-metre sphere. Factor at least
 * one is needed for the angular full-sphere fit; the near-clip floor can still
 * crop its near edge with very wide lenses. Valid finite angles/lens/bounds and
 * arithmetic range remain caller premises.
 */
export function frameViewerSubject(
  bounds: IAutoMovieRenderViewerSubjectBounds,
  viewpoint: IAutoMovieRenderViewerViewpoint,
  lens: IAutoMovieRenderViewerSubjectLens,
): IAutoMovieRenderViewerSubjectPose {
  if (lens.fovDeg <= 0 || lens.fovDeg >= 180)
    throw new RangeError(
      `inspection lens field of view must be within (0, 180) degrees, not ${lens.fovDeg}`,
    );
  if (lens.aspect <= 0)
    throw new RangeError(
      `inspection lens aspect must be positive, not ${lens.aspect}`,
    );
  const center: IAutoMovieVector3 = {
    x: (bounds.min.x + bounds.max.x) / 2,
    y: (bounds.min.y + bounds.max.y) / 2,
    z: (bounds.min.z + bounds.max.z) / 2,
  };
  const radius: number = framingRadius({
    x: (bounds.max.x - bounds.min.x) / 2,
    y: (bounds.max.y - bounds.min.y) / 2,
    z: (bounds.max.z - bounds.min.z) / 2,
  });
  const verticalHalf: number = THREE.MathUtils.degToRad(lens.fovDeg) / 2;
  // The horizontal field follows the aspect; fit the narrower field so the other field cannot crop the bounding sphere.
  const horizontalHalf: number = Math.atan(
    Math.tan(verticalHalf) * lens.aspect,
  );
  const distance: number =
    (radius / Math.sin(Math.min(verticalHalf, horizontalHalf))) *
    viewpoint.distanceFactor;
  const azimuth: number = THREE.MathUtils.degToRad(viewpoint.azimuthDeg);
  const elevation: number = THREE.MathUtils.degToRad(viewpoint.elevationDeg);
  const horizontal: number = Math.cos(elevation);
  return {
    position: {
      x: center.x + Math.sin(azimuth) * horizontal * distance,
      y: center.y + Math.sin(elevation) * distance,
      z: center.z + Math.cos(azimuth) * horizontal * distance,
    },
    target: center,
    lens,
    // Half the gap to the subject's near side, floored off zero so a distance factor of exactly one still has a positive near plane.
    near: Math.max((distance - radius) / 2, radius / 1000),
    // Four radii past the subject's far side retain the requested neighborhood beyond the bounding sphere.
    far: distance + radius * 5,
  };
}

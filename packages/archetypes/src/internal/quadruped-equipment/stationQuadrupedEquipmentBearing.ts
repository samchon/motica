import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { IQuadrupedBarrelSection } from "../quadruped-anatomy/IQuadrupedBarrelSection";
import type { IQuadrupedBarrelWrap } from "../quadruped-anatomy/IQuadrupedBarrelWrap";
import { QUADRUPED_BARREL_SIDES } from "../quadruped-anatomy/QUADRUPED_BARREL_SIDES";
import { vertexQuadrupedBarrel } from "../quadruped-anatomy/vertexQuadrupedBarrel";
import type { IQuadrupedEquipmentBearingStation } from "./IQuadrupedEquipmentBearingStation";
import type { IQuadrupedEquipmentPlan } from "./IQuadrupedEquipmentPlan";

/**
 * Choose the nearest shared closed-upper-flank vertex that admits a straight
 * link. The common +Z placement maps the primitive's radial XZ plane onto
 * model XY; both ends of the contact use opposite vertices of its same even
 * profile. A link centre must stay at least the sum of radii above the body's
 * tangent plane, because its whole circular section must stay outside that
 * plane.
 * @param plan The equipment preflight that refuses.
 * @param section The barrel's oval section, metres.
 * @param frame The frame rail's offset from the barrel axis, metres.
 * @param separation The least clearance of the link's centre above the
 * tangent plane, metres.
 * @returns The admitted station farthest from its tangent plane, or null.
 */
export function stationQuadrupedEquipmentBearing(
  plan: IQuadrupedEquipmentPlan,
  section: IQuadrupedBarrelSection,
  frame: IAutoMovieVector3,
  separation: number,
): IQuadrupedEquipmentBearingStation | null {
  let selected: IQuadrupedEquipmentBearingStation | undefined;
  let best: number = -Infinity;
  for (let index: number = 0; index <= QUADRUPED_BARREL_SIDES / 4; index++) {
    // The drawn barrel's ring vertex on the closed upper flank, and the oval's outward normal there.
    const unit: IQuadrupedBarrelWrap = vertexQuadrupedBarrel(index);
    const point: IAutoMovieVector3 = {
      x: Math.sign(frame.x) * section.halfWidth * unit.across,
      y: section.halfDepth * unit.along,
      z: 0,
    };
    const normal: IAutoMovieVector3 = AutoMovieEngineVector3.normalize({
      x: Math.sign(frame.x) * section.halfDepth * unit.across,
      y: section.halfWidth * unit.along,
      z: 0,
    });
    const projection: number = AutoMovieEngineVector3.dot(
      normal,
      AutoMovieEngineVector3.subtract(frame, point),
    );
    if (projection >= separation && projection > best) {
      selected = { point, normal };
      best = projection;
    }
  }
  if (selected === undefined)
    plan.parameter(
      "pack.bearing",
      { frame, separation },
      "no closed-upper-flank barrel ring vertex can connect to the frame without crossing the body's tangent plane",
      "supply frame dimensions with lateral distance at least the body and bearing radii combined",
    );
  return selected ?? null;
}

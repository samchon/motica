import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineSwingTwistBasis,
} from "@automovie/engine";
import type {
  IAutoMovieJoint,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";


import { refuseVehicleDrive, type VehicleDriveRefusal } from "../refuseVehicleDrive";
import { VEHICLE_FORWARD } from "../vehicleRide";
import { prepareVehicleWheelTravel } from "../vehicleWheels";
import type { ITrackedLink } from "./ITrackedLink";
import type { ITrackedShoe } from "./ITrackedShoe";
import type { ITrackedShoeInput } from "./ITrackedShoeInput";
import { TRACKED_GEOMETRY_EPSILON } from "./TRACKED_GEOMETRY_EPSILON";
import { readTrackedAxialSign } from "./readTrackedAxialSign";
import { readTrackedParent } from "./readTrackedParent";

/**
 * Prepare a track shoe on its full-turn hinge under two independent slides
 * spanning the belt plane. The inverse of the two slide axes is bound once, so
 * a sample solves the shoe's position for its two slides in closed form and
 * its turn from the station's rest tangent for the hinge.
 *
 * @returns The shoe's writer, or a refusal at its field: a rig that is not a
 *   hinge on two parent slides over fixed links, a joint another part drives,
 *   slide axes that do not span the belt plane, a rest origin off its
 *   station, or slides too short to reach every belt vertex.
 */
export function prepareTrackedShoe<Link extends string>({
  shoe,
  field,
  path,
  origin,
  links,
  driven,
}: ITrackedShoeInput<Link>): ITrackedShoe<Link> | VehicleDriveRefusal {
  const shoeLink: ITrackedLink<Link> | undefined = links.get(shoe);
  const first: ITrackedLink<Link> | undefined = readTrackedParent(
    shoeLink,
    links,
  );
  const second: ITrackedLink<Link> | undefined = readTrackedParent(
    first,
    links,
  );
  const hinge: IAutoMovieJoint | undefined = shoeLink?.bone.joint;
  const a: IAutoMovieJoint | undefined = first?.bone.joint;
  const b: IAutoMovieJoint | undefined = second?.bone.joint;
  if (
    shoeLink === undefined ||
    first === undefined ||
    second === undefined ||
    (hinge?.type !== "continuous" && hinge?.type !== "revolute") ||
    a?.type !== "prismatic" ||
    b?.type !== "prismatic" ||
    [hinge, a, b].some(
      (joint) => joint.coupling !== undefined || joint.interlock !== undefined,
    ) ||
    (hinge.type === "revolute" && hinge.limit.max - hinge.limit.min < 360)
  )
    return refuseVehicleDrive(field, 0, "give the shoe a full-turn hinge on two independent parent slides");
  const aLink: Link = first.bone.bone;
  const bLink: Link = second.bone.bone;
  if ([shoe, aLink, bLink].some((link) => driven.has(link)))
    return refuseVehicleDrive(field, 0, "give each shoe its own three driven joints");
  for (
    let ancestor: ITrackedLink<Link> | undefined = readTrackedParent(second, links);
    ancestor !== undefined;
    ancestor = readTrackedParent(ancestor, links)
  )
    if (ancestor.bone.joint.type !== "fixed")
      return refuseVehicleDrive(field, 0, "attach the shoe slides to a fixed chassis link");
  const direction: number = readTrackedAxialSign(shoeLink.rest, hinge.axis);
  const u: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    first.rest.rotation,
    a.axis,
  );
  const v: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    second.rest.rotation,
    b.axis,
  );
  const determinant: number = u.y * v.z - v.y * u.z;
  if (
    direction === 0 ||
    Math.abs(u.x) > TRACKED_GEOMETRY_EPSILON ||
    Math.abs(v.x) > TRACKED_GEOMETRY_EPSILON ||
    Math.abs(determinant) <= TRACKED_GEOMETRY_EPSILON
  )
    return refuseVehicleDrive(field, 0, "span the belt plane with the two slide axes and put the hinge normal to it",
    );
  const neutral: IAutoMovieVector3 = shoeLink.rest.translation;
  const { x, y, z }: IAutoMovieVector3 = origin.translation;
  if (Math.hypot(neutral.x - x, neutral.y - y, neutral.z - z) > TRACKED_GEOMETRY_EPSILON)
    return refuseVehicleDrive(field, 0, "put the shoe's rest origin at its station on the belt path");
  // Cramer's rule on the two slide axes in the belt's YZ plane.
  const slideA = (point: IAutoMovieVector3): number =>
    ((point.y - y) * v.z - (point.z - z) * v.y) / determinant;
  const slideB = (point: IAutoMovieVector3): number =>
    (u.y * (point.z - z) - u.z * (point.y - y)) / determinant;
  for (const point of path) {
    const da: number = slideA(point);
    const db: number = slideB(point);
    if (
      da < a.limit.min ||
      da > a.limit.max ||
      db < b.limit.min ||
      db > b.limit.max
    )
      return refuseVehicleDrive(field, 0, "give both shoe slides enough travel to reach every belt vertex");
  }
  driven.add(shoe);
  driven.add(aLink);
  driven.add(bLink);
  const travel: (degrees: number) => number = prepareVehicleWheelTravel(hinge);
  const tangent: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    origin.rotation,
    VEHICLE_FORWARD,
  );
  return {
    write: (sample: IAutoMovieTransform, travels: Partial<Record<Link, number>>): void => {
      travels[aLink] = slideA(sample.translation);
      travels[bLink] = slideB(sample.translation);
      const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        sample.rotation,
        VEHICLE_FORWARD,
      );
      travels[shoe] = travel(
        direction *
          AutoMovieEngineSwingTwistBasis.DEG *
          Math.atan2(
            tangent.y * forward.z - tangent.z * forward.y,
            tangent.y * forward.y + tangent.z * forward.z,
          ),
      );
    },
  };
}

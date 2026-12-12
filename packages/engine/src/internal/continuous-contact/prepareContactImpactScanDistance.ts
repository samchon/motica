import type { IAutoMovieResolveContactEvents } from "@automovie/interface";

import type { ContactImpactScanDistance } from "./ContactImpactScanDistance";

/**
 * Prepare the measure of one pair: through the body's frame composed at a
 * lockstep grid second when the resolver hands one, else through the body.
 */
export function prepareContactImpactScanDistance(
  weapon: IAutoMovieResolveContactEvents.IWeapon,
  body: IAutoMovieResolveContactEvents.IBody,
): ContactImpactScanDistance {
  const taper: readonly [number, number] | undefined =
    weapon.tailRadius === undefined
      ? undefined
      : [weapon.radius, weapon.tailRadius];
  return (
    t: number,
    frame: IAutoMovieResolveContactEvents.IWeaponFrame,
    stops: IAutoMovieResolveContactEvents.IStops,
    posed?: IAutoMovieResolveContactEvents.IBodyFrame,
  ): number => {
    if (frame.tail !== undefined && body.axis === undefined)
      throw new Error(
        `Body ${body.id} measures no segment for capsule weapon ${weapon.id}`,
      );
    if (posed !== undefined && (frame.tail === undefined || posed.axis !== undefined))
      return frame.tail === undefined
        ? posed.distance(frame.position) - weapon.radius
        : taper === undefined
          ? posed.axis!(frame.position, frame.tail) - weapon.radius
          : posed.axis!(frame.position, frame.tail, taper);
    return frame.tail === undefined
      ? body.distance(frame.position, t, stops) - weapon.radius
      : taper === undefined
        ? body.axis!(frame.position, frame.tail, t, stops) - weapon.radius
        : body.axis!(frame.position, frame.tail, t, stops, taper);
  };
}

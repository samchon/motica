import type { IAutoMovieResolveContactEvents } from "@automovie/interface";

import type { ContactWeaponReader } from "./ContactWeaponReader";

/**
 * Prepare the reader of one weapon's actual geometry at an exact time and stops.
 *
 * An optional combined `sample` replaces the separate endpoint callbacks while
 * keeping the weapon's declared sphere or capsule kind. Each frame is borrowed
 * only for the call: the centre and optional capsule end, world metres.
 *
 * @throws {Error} When a combined sample changes the declared kind.
 */
export function prepareSampleContactWeapon(
  weapon: IAutoMovieResolveContactEvents.IWeapon,
): ContactWeaponReader {
  if (weapon.sample === undefined)
    return (
      t: number,
      stops: IAutoMovieResolveContactEvents.IStops,
    ): IAutoMovieResolveContactEvents.IWeaponFrame => ({
      position: weapon.position(t, stops),
      tail: weapon.tail?.(t, stops),
    });
  const capsule: boolean = weapon.tail !== undefined;
  return (
    t: number,
    stops: IAutoMovieResolveContactEvents.IStops,
  ): IAutoMovieResolveContactEvents.IWeaponFrame => {
    const frame: IAutoMovieResolveContactEvents.IWeaponFrame = weapon.sample!(
      t,
      stops,
    );
    if ((frame.tail !== undefined) !== capsule)
      throw new Error(
        `Contact weapon ${weapon.id} sampled a different sphere or capsule kind`,
      );
    return frame;
  };
}

import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanAquaticCrew,
  IAutoMovieMotionSlot,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { prepareScullSeatPoint } from "../aquatic-ensemble/prepare-scull-station/prepareScullSeatPoint";
import type { Links } from "./Links";
import type { SiteRead } from "./SiteRead";
import type { StationRead } from "./StationRead";

/** Bind the seven sites of one station to the prepared world link slots. */
export function prepareStation(
  station: IAutoMovieMotionHumanAquaticCrew.IStationIdentity,
  bind: (
    site: string,
    kind: IAutoMovieAffordance["kind"],
    role?: IAutoMovieMotionSlot.Role,
  ) => SiteRead | null,
  waterline: number,
): StationRead | null {
  const seat = bind(station.seat, "seat", "seat");
  const leftFoot = bind(station.leftFoot, "surface");
  const rightFoot = bind(station.rightFoot, "surface");
  const leftGrip = bind(station.leftGrip, "handle", "grip");
  const rightGrip = bind(station.rightGrip, "handle", "grip");
  const leftBlade = bind(station.leftBlade, "surface");
  const rightBlade = bind(station.rightBlade, "surface");
  if (seat === null || leftFoot === null || rightFoot === null ||
      leftGrip === null || rightGrip === null || leftBlade === null ||
      rightBlade === null)
    return null;
  const seatPoint = prepareScullSeatPoint(seat.depth);
  function blade(
    frame: IAutoMovieRigidTransform,
  ): IAutoMovieMotionHumanAquaticCrew.IBlade {
    return { frame, inWater: frame.position.y < waterline };
  }
  return (links: Links): IAutoMovieMotionHumanAquaticCrew.IStationFrame => {
    const sitting: IAutoMovieRigidTransform = seat.frame(links);
    return {
      seat: sitting,
      seatPoint: seatPoint(sitting.position, sitting.rotation),
      leftFoot: leftFoot.frame(links),
      rightFoot: rightFoot.frame(links),
      leftGrip: leftGrip.frame(links),
      rightGrip: rightGrip.frame(links),
      leftBlade: blade(leftBlade.frame(links)),
      rightBlade: blade(rightBlade.frame(links)),
    };
  };
}

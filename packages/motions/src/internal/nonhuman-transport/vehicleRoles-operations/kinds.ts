import type { IAutoMovieVehicle } from "@automovie/interface";

import type { IVehicleRole } from "../vehicleAdmission";
import { BOUNDED } from "./BOUNDED";
import { PEDAL } from "./PEDAL";
import { SLIDING } from "./SLIDING";
import { TURNING } from "./TURNING";
import { role } from "./role";

/**
 * The links a vehicle's own kind names beyond its wheels.
 */
export function kinds<Link extends string>(
  vehicle: IAutoMovieVehicle<Link>,
): IVehicleRole<Link>[] {
  switch (vehicle.type) {
    case "ackermann":
      return [
        role(vehicle.column, "vehicle.column", BOUNDED),
        ...(vehicle.accelerator === undefined
          ? []
          : [
              role(
                vehicle.accelerator.link,
                "vehicle.accelerator.link",
                PEDAL,
              ),
            ]),
        ...(vehicle.brake === undefined
          ? []
          : [role(vehicle.brake.link, "vehicle.brake.link", PEDAL)]),
      ];
    case "two-wheel":
      return [
        ...(vehicle.fork === undefined
          ? []
          : [role(vehicle.fork, "vehicle.fork", BOUNDED)]),
        ...(vehicle.chain === undefined
          ? []
          : [role(vehicle.chain.crank, "vehicle.chain.crank", TURNING)]),
      ];
    case "hull": {
      if (vehicle.oars === undefined) return [];
      const oars: IAutoMovieVehicle.IOars<Link> = vehicle.oars;
      return [
        ...oars.sweep.map(
          (link: Link, i: number): IVehicleRole<Link> =>
            role(link, `vehicle.oars.sweep[${i}]`, BOUNDED),
        ),
        ...oars.lift.flatMap((lift, index): IVehicleRole<Link>[] =>
          typeof lift === "string"
            ? [role(lift, `vehicle.oars.lift[${index}]`, BOUNDED)]
            : lift.links.map((link, i) => role(link, `vehicle.oars.lift[${index}].links[${i}]`, BOUNDED)),
        ),
        ...(oars.feather ?? []).map(
          (link: Link, i: number): IVehicleRole<Link> =>
            role(link, `vehicle.oars.feather[${i}]`, BOUNDED),
        ),
        ...(oars.slide?.links ?? []).map(
          (link: Link, i: number): IVehicleRole<Link> =>
            role(link, `vehicle.oars.slide.links[${i}]`, SLIDING),
        ),
      ];
    }
    case "differential":
    case "tracked":
      return [];
  }
}

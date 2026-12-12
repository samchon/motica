import type { IAutoMovieServiceSystemReach } from "@automovie/interface";

import { findServiceSystem } from "./findServiceSystem";
import { walkServiceSystem } from "./walkServiceSystem";

/** Find the declared nodes reachable through a service system. */
export function serviceSystemReach(
  props: IAutoMovieServiceSystemReach.IProps,
): IAutoMovieServiceSystemReach.IResult {
  const system = findServiceSystem(props.network, props.system);
  return system.success
    ? {
        success: true,
        value: walkServiceSystem(
          props.network,
          system.value,
          props.closedValvesBlock === true,
        ),
      }
    : system;
}

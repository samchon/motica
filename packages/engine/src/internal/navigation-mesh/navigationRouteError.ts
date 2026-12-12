import type {
  IAutoMovieNavigationRouteOffFloor,
  IAutoMovieNavigationRouteUnreachable,
  IAutoMovieVector3,
} from "@automovie/interface";

/** Describe the failed endpoint or the destination the mesh cannot connect. */
export function navigationRouteError(
  kind: "offFloor" | "unreachable",
  end: "from" | "to",
  point: IAutoMovieVector3,
): IAutoMovieNavigationRouteOffFloor | IAutoMovieNavigationRouteUnreachable {
  const offFloor: boolean = kind === "offFloor";
  const name: string = end === "from" ? "start" : "goal";
  return {
    domain: "route",
    kind,
    end,
    severity: "error",
    path: `$input.${end}`,
    value: point,
    expected: offFloor ? "A point on the prepared mesh" : "A connected walking route",
    reason: offFloor
      ? `The ${name} is off the prepared walking mesh`
      : "The prepared walking mesh cannot connect the start and goal",
    fix: offFloor
      ? `Project the ${name} onto the mesh`
      : "Connect the two parts of the mesh",
    location: { point },
  };
}

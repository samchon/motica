import { AutoMovieEngineMath } from "../../math/AutoMovieEngineMath";
import { FILM_REFINEMENT } from "../film-tolerance/FILM_REFINEMENT";
import type { IOrbitAscentFlight } from "./IOrbitAscentFlight";

/** Bound the convex vertical burn at its lowest endpoint or zero velocity. */
export function orbitAscentVerticalMinimum(
  read: (t: number) => IOrbitAscentFlight,
  initial: IOrbitAscentFlight,
  terminal: IOrbitAscentFlight,
  duration: number,
): number {
  // An overflowed vertical speed has no bound; admission reads it as overflow.
  if (Math.abs(terminal.up) === Infinity) return Infinity;
  if (initial.up >= 0 || terminal.up <= 0)
    return Math.min(initial.height, terminal.height);
  const scale: number = Math.max(-initial.up, terminal.up);
  const root: ReturnType<typeof AutoMovieEngineMath.bracketedRootSearch> =
    AutoMovieEngineMath.bracketedRootSearch(
      (t: number): number => read(t).up,
      0,
      duration,
      FILM_REFINEMENT / scale,
    );
  // An unresolved turning point has no bound; admission reads it as overflow.
  return typeof root.value === "number" ? read(root.value).height : Infinity;
}

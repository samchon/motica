import type {
  IAutoMovieLoftContract,
  IAutoMovieViewCurves,
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { create as createViewOutline } from "../engineViewOutline/create";

/** Prepare every source edge, without fullness or a section. */
export function create(
  part: IAutoMovieViewPart,
): IAutoMovieViewCurves.IResult {
  const diagnostics: IAutoMovieLoftContract.IDiagnostic[] = [];
  const ends: IAutoMovieViewOutline.IEnds = {};
  const first: number | undefined = part.stations[0];
  const last: number | undefined = part.stations[part.stations.length - 1];
  const bottom: boolean = part.pole === "bottom" || part.pole === "both";
  const top: boolean = part.pole === "top" || part.pole === "both";
  // A declared pole stands at a principal station; without one no edge has
  // its pole, and each edge is reported as unprepared.
  const unplaced: boolean = (bottom || top) && first === undefined;
  if (unplaced)
    diagnostics.push({
      producer: `view.${part.name}`,
      level: 2,
      contract: "stations",
      detail: `pole ${part.pole} has no principal station to stand at`,
    });
  if (bottom && first !== undefined) ends.bottom = first;
  if (top && last !== undefined) ends.top = last;
  const curves: IAutoMovieViewCurves.ICurve[] = [];
  for (const view of ["front", "side"] as const)
    for (const sign of ["positive", "negative"] as const) {
      const name: IAutoMovieViewCurves.ICurve["name"] = `${view}.${sign}`;
      const direction: IAutoMovieViewCurves.ICurve["direction"] =
        view === "front" ? "u" : "v";
      if (unplaced) {
        curves.push({ name, direction, outline: null });
        continue;
      }
      const prepared: IAutoMovieViewOutline.IResult =
        createViewOutline(part[view][sign], ends);
      if (!prepared.success)
        for (const error of prepared.errors)
          diagnostics.push({
            producer: `view.${part.name}`,
            level: 2,
            contract: error.contract,
            detail: `${name}: ${error.reason}`,
          });
      curves.push({
        name,
        direction,
        outline: !prepared.success ? null : prepared.value,
      });
    }
  return { curves, diagnostics };
}

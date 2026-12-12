import type {
  IAutoMovieQuarters,
  IAutoMovieRootSearch,
  IAutoMovieViewSection,
  IAutoMovieViewSectionRange,
} from "@automovie/interface";

import { searchIllinoisRoot } from "../../numeric-search/searchIllinoisRoot";
import { fault } from "../engineViewSectionConic/fault";
import { TOLERANCE } from "../engineViewSectionRange/TOLERANCE";
import { nearby } from "../engineViewSectionRange/nearby";
import { ITERATIONS } from "./ITERATIONS";
import type { Measured } from "./Measured";
import { completed } from "./completed";
import { range } from "./range";

/** Solve the source section of a requested girth, or its reach diagnostic. */
export function solve(
  producer: string,
  box: IAutoMovieViewSection.IBox,
  girth: number,
  departures: IAutoMovieQuarters<number> = [0, 0, 0, 0],
): IAutoMovieViewSection.ISolved {
  const e: IAutoMovieQuarters<number> = box.extents;
  const W: number = e[0] + e[2];
  const D: number = e[1] + e[3];
  const family: IAutoMovieViewSectionRange.IFamily =
    nearby(box, departures, girth);
  if (family.accepted !== undefined)
    return { section: completed(family.accepted.source), diagnostics: [] };
  let local: boolean = family.range !== null;
  let reach: IAutoMovieViewSection.IRange | null =
    family.range ?? range(box, departures);

  // Only an admitted local solve may retry through the unchanged complete
  // reach path; original callback exceptions are never caught or replaced.
  for (;;) {
    if (reach === null)
      return {
        section: null,
        diagnostics: [
          {
            producer,
            level: 2,
            contract: "view section",
            detail: `the box [${e.join(", ")}] mm with departures [${departures.join(", ")}] has no admitted source/girth reach from the ellipse's shoulder`,
          },
        ],
      };
    const [lo, hi]: [number, number] = reach.girth;
    if (girth < lo || girth > hi) {
      const end: number = girth < lo ? reach.shoulder[0] : reach.shoulder[1];
      return {
        section: completed(family.at(end).source),
        diagnostics: [
          {
            producer,
            level: 2,
            contract: "girth in reach",
            detail: `girth ${girth} mm outside the reach ${lo} to ${hi} mm of the box ${W} by ${D} mm (rhombus ${2 * Math.hypot(W, D)} mm, rectangle ${2 * (W + D)} mm); the section is the shoulder ${end}`,
          },
        ],
      };
    }
    // A refused local trial has no reading and ends the search with no
    // shoulder to read.
    const found: IAutoMovieRootSearch = searchIllinoisRoot(
      (x: number): number | null => {
        const trial: IAutoMovieViewSectionRange.ITrial = family.at(x);
        if (local && trial.fault !== null) return null;
        return trial.source.girth - girth;
      },
      reach.shoulder[0],
      reach.shoulder[1],
      TOLERANCE,
      ITERATIONS,
    );
    const localRefusal: boolean =
      typeof found.value !== "number" && found.value.type === "evaluation";
    const value: Measured | null = typeof found.value === "number"
      ? family.at(found.value).source
      : null;
    const failure: string | null =
      value === null ? "no bracketed shoulder estimate" : fault(value);
    const residual: number | null =
      value === null ? null : value.girth - girth;
    const section: IAutoMovieViewSection.ISection | null =
      value === null ? null : completed(value);
    const refused: boolean =
      localRefusal ||
      failure !== null ||
      residual === null ||
      Math.abs(residual) > TOLERANCE;
    if (local && refused) {
      local = false;
      reach = range(box, departures);
      continue;
    }
    if (refused)
      return {
        section,
        diagnostics: [
          {
            producer,
            level: 2,
            contract: "girth solve",
            detail: `girth ${girth} has no admitted residual within ${TOLERANCE}; residual ${residual}; ${failure ?? "iteration bound exhausted"}`,
          },
        ],
      };
    return { section, diagnostics: [] };
  }
}

import { AutoMovieEngineIllinois } from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanArmBreadth,
  IAutoMovieHumanSectionSite,
  IAutoMovieHumanSectionSource,
  IAutoMovieResult,
  IAutoMovieRootSearch,
} from "@automovie/interface";

import { humanResultFailure } from "../../result/humanResultFailure";
import { humanArmBreadthMaximum } from "./humanArmBreadthMaximum";

/** Solve the fixed source family's public width, then verify the actual residual. */
export function humanArmBreadthFit(
  input: IAutoMovieHumanSectionSource,
  side: "left" | "right",
  domain: IAutoMovieHumanArmBreadth.Domain,
  breadth: number,
  lateral: number,
): IAutoMovieResult<IAutoMovieHumanArmBreadth.IResult, IAutoMovieGeometryError, null> {
  const target: number = breadth / 2 - lateral;
  if (target <= 0)
    return humanResultFailure(
      "Bideltoid leaves no positive outward support at the independently placed GH",
      "$input.breadth",
      { breadth, lateral, target },
      "a positive outward support",
    );
  function family(scale: number): IAutoMovieHumanSectionSource {
    return {
      ...input,
      sites: input.sites.map(
        (site: IAutoMovieHumanSectionSite): IAutoMovieHumanSectionSite =>
          site.site === "deltoid" || site.site === "biceps"
            ? {
                ...site,
                edges: [
                  site.edges[0],
                  site.edges[1] * scale,
                  site.edges[2],
                  site.edges[3] * scale,
                ],
              }
            : site,
      ),
    };
  }
  // A refused support has no residual; its refusal is kept for the caller.
  let failure: IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> | null = null;
  function residual(scale: number): number | null {
    const support: ReturnType<typeof humanArmBreadthMaximum> = humanArmBreadthMaximum(
      family(scale),
      side,
      domain,
    );
    if (!support.success) {
      failure = support;
      return null;
    }
    return support.value.radius - target;
  }
  function refused(): IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> {
    return failure ?? humanResultFailure(
      "Bideltoid fixed source family lost its support",
      "$input.domain",
      domain,
      "a source domain with admitted outward support",
    );
  }
  const lower: number | null = residual(0);
  let upper: number = 1;
  let value: number | null = residual(upper);
  for (let step: number = 0; step < 32 && value !== null && value < 0; step++)
    value = residual((upper *= 2));
  if (lower === null || value === null) return refused();
  if (lower >= 0 || value < 0)
    return humanResultFailure(
      `Bideltoid fixed source family has no positive sign bracket: ${lower}, ${value}`,
      "$input.breadth",
      { breadth, lower, upper: value },
      "a positive breadth with a support bracket",
    );
  const found: IAutoMovieRootSearch = AutoMovieEngineIllinois.search(
    residual,
    0,
    upper,
    1e-10,
    100,
  );
  if (typeof found.value !== "number" && found.value.type === "evaluation") return refused();
  if (!found.success || typeof found.value !== "number" || found.value <= 0)
    return humanResultFailure(
      "Bideltoid fixed source family has no positive multiplier",
      "$input.breadth",
      breadth,
      "a breadth with a positive scale",
    );
  const scale: number = found.value;
  const error: number | null = residual(scale);
  if (error === null) return refused();
  if (Math.abs(error) > 1e-9)
    return humanResultFailure(
      `Bideltoid source residual ${error} mm exceeds 1e-9`,
      "$input.breadth",
      { breadth, error },
      "a source breadth within the declared residual",
    );
  return { success: true, value: { input: family(scale), scale } };
}

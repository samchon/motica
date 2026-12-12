import {
  AutoMovieEngineConstructionViews,
  AutoMovieEngineViewSection,
} from "@automovie/engine";
import type {
  IAutoMovieHumanSectionSite,
  IAutoMovieHumanSectionSource,
  IAutoMovieHumanSiteConstraints,
  IAutoMovieHumanSiteControls,
  IAutoMovieLoftContract,
  IAutoMovieLoftViewSource,
  IAutoMovieViewAxis,
  IAutoMovieViewPart,
  IAutoMovieViewSection,
} from "@automovie/interface";

import { humanSiteControlsNative } from "./humanSiteControlsNative";
import { humanSiteControlsOutline } from "./humanSiteControlsOutline";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Resolve original scalar controls directly from anatomical/site input.
 * Global natural interpolation requires its whole original knot set; that
 * mathematical dependency is kept without constructing a neighbouring part.
 * Native contact readers and actual part publication consume this same
 * call-owned declaration, physical parameter and available source jets.
 */
export function humanSiteControlsPrepare(
  input: IAutoMovieHumanSectionSource,
  constraints?: IAutoMovieHumanSiteConstraints.IOwner,
  sharedFrame?: IAutoMovieHumanSiteControls.IFrame,
): IAutoMovieHumanSiteControls.IOutput {
  const diagnostics: IAutoMovieLoftContract.IDiagnostic[] = [];
  const producer: string = `view.${input.name}`;
  function fail(
    contract: string,
    detail: string,
  ): IAutoMovieHumanSiteControls.IOutput {
    diagnostics.push({ producer, level: 2, contract, detail });
    return { controls: null, diagnostics };
  }
  if (sharedFrame !== undefined && sharedFrame.definition !== input.axis)
    return fail(
      "axis",
      "Shared frame belongs to another canonical axis declaration",
    );
  let frame: IAutoMovieViewAxis.IAxis | undefined = sharedFrame?.value;
  if (frame === undefined) {
    const evaluated = AutoMovieEngineConstructionViews.frame(input.axis);
    if (!evaluated.success) return fail("axis", humanResultReason(evaluated));
    frame = evaluated.value;
  }
  const sites: IAutoMovieHumanSectionSite[] = input.sites;
  if (sites.length < 2)
    return fail("sites", `${sites.length} sites; a part needs at least two`);
  for (let k: number = 0; k < sites.length; k++) {
    const s: IAutoMovieHumanSectionSite = sites[k]!;
    if (k > 0 && s.station <= sites[k - 1]!.station)
      return fail(
        "sites",
        `site ${s.site} at ${s.station} mm does not rise above ${sites[k - 1]!.site}`,
      );
    if (
      s.edges[0] <= 0 || s.edges[1] <= 0 || s.edges[2] >= 0 || s.edges[3] >= 0
    )
      return fail(
        "sites",
        `site ${s.site}: edges [${s.edges.join(", ")}] mm do not hold the axis inside the box`,
      );
  }
  const pole: IAutoMovieHumanSectionSource["pole"] = input.pole;
  const bottom: number | null =
    pole === undefined || pole.end === "top"
      ? null
      : pole.end === "both"
        ? pole.bottom
        : pole.station;
  const top: number | null =
    pole === undefined || pole.end === "bottom"
      ? null
      : pole.end === "both"
        ? pole.top
        : pole.station;
  if (
    (input.poleJets?.bottom !== undefined && bottom === null) ||
    (input.poleJets?.top !== undefined && top === null)
  )
    return fail(
      "pole jets",
      "closing-knot jets require the corresponding declared pole",
    );
  if (bottom !== null && bottom >= sites[0]!.station)
    return fail(
      "pole",
      `the bottom pole at ${bottom} mm does not lie below the first site`,
    );
  if (top !== null && top <= sites.at(-1)!.station)
    return fail(
      "pole",
      `the top pole at ${top} mm does not lie above the last site`,
    );

  // A tape solve remains owned by the shared section factory, once per site.
  const shoulders: number[] = [];
  for (const site of sites) {
    const fullness: IAutoMovieHumanSectionSite.IFullness = site.fullness;
    if (fullness.type === "shoulder") {
      shoulders.push(fullness.shoulder);
      continue;
    }
    const solve: IAutoMovieHumanSiteConstraints.IOwner["solve"] =
      constraints?.solve ??
      ((
        name: string,
        extents: [number, number, number, number],
        girth: number,
      ): IAutoMovieViewSection.ISolved =>
        AutoMovieEngineViewSection.solve(name, { extents }, girth));
    const solved: IAutoMovieViewSection.ISolved = solve(
      `${producer} ${site.site}`,
      [site.edges[0], site.edges[1], -site.edges[2], -site.edges[3]],
      fullness.girth,
    );
    diagnostics.push(...solved.diagnostics);
    if (solved.section === null)
      return fail(
        "fullness",
        `site ${site.site}: no section fits the tape ${fullness.girth} mm`,
      );
    shoulders.push(solved.section.shoulders[0]);
  }
  const shoulderKnots: IAutoMovieViewPart.IKnot[] = sites.map(
    (
      site: IAutoMovieHumanSectionSite,
      k: number,
    ): IAutoMovieViewPart.IKnot => {
      const jet: IAutoMovieViewPart.IKnot["jet"] = site.fullness.jet;
      return {
        site: site.site,
        station: site.station,
        value: shoulders[k]!,
        ...(jet === undefined ? {} : { jet }),
      };
    },
  );
  if (bottom !== null)
    shoulderKnots.unshift({
      site: "bottom pole",
      station: bottom,
      value: shoulders[0]!,
      ...(input.fullnessPoleJets?.bottom === undefined
        ? {}
        : { jet: input.fullnessPoleJets.bottom }),
    });
  if (top !== null)
    shoulderKnots.push({
      site: "top pole",
      station: top,
      value: shoulders.at(-1)!,
      ...(input.fullnessPoleJets?.top === undefined
        ? {}
        : { jet: input.fullnessPoleJets.top }),
    });
  const stations: number[] = sites.map(
    (site: IAutoMovieHumanSectionSite): number => site.station,
  );
  if (bottom !== null) stations.unshift(bottom);
  if (top !== null) stations.push(top);
  const scalars: IAutoMovieLoftViewSource.IInput = {
    stations: subdivide(stations, input.gap),
    front: { positive: humanSiteControlsOutline(input, 0), negative: humanSiteControlsOutline(input, 2) },
    side: { positive: humanSiteControlsOutline(input, 1), negative: humanSiteControlsOutline(input, 3) },
    fullness: {
      kind: "shoulder",
      shoulder: {
        knots: shoulderKnots,
        ...(input.fullnessRange === undefined
          ? {}
          : { range: input.fullnessRange }),
      },
      ...(input.departures === undefined
        ? {}
        : { departures: input.departures }),
    },
    ...(pole === undefined ? {} : { pole: pole.end }),
  };
  return {
    controls: {
      input,
      axis: frame,
      scalars,
      field: humanSiteControlsNative(input.name, scalars),
    },
    diagnostics,
  };
}

/**
 * Retain every named station and the original bounded-spacing subdivision rule.
 */
function subdivide(kept: readonly number[], gap: number): number[] {
  const out: number[] = [kept[0]!];
  for (let k: number = 1; k < kept.length; k++) {
    const a: number = kept[k - 1]!;
    const b: number = kept[k]!;
    const count: number = Math.max(1, Math.ceil((b - a) / gap - 1e-9));
    for (let i: number = 1; i <= count; i++)
      out.push(i === count ? b : a + ((b - a) * i) / count);
  }
  return out;
}

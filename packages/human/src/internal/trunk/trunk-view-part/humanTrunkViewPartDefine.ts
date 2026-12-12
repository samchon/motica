import { AutoMovieEngineViewParameter } from "@automovie/engine";
import type {
  IAutoMovieHumanSectionSite,
  IAutoMovieHumanSectionSiteShoulder,
  IAutoMovieHumanSectionSource,
  IAutoMovieHumanSourceDefinition,
  IAutoMovieHumanTrunkAxis,
  IAutoMovieHumanTrunkSectionFamily,
  IAutoMovieHumanTrunkViewPart,
  IAutoMovieHumanTrunkViews,
  IAutoMovieLoftContract,
  IAutoMovieGeometryError,
  IAutoMovieViewPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanSiteControlsOutline } from "../../calibration/site-controls/humanSiteControlsOutline";
import { humanSiteDefinitionOf } from "../../calibration/site-definition/humanSiteDefinitionOf";
import { humanTrunkAxisCreate } from "../trunk-axis/humanTrunkAxisCreate";
import { humanTrunkConnectionApply } from "../trunk-connection/humanTrunkConnectionApply";
import { humanTrunkSectionFamilyDefine } from "../trunk-section-family/humanTrunkSectionFamilyDefine";
import { HUMAN_TRUNK_VIEW_PART_GAP } from "./HUMAN_TRUNK_VIEW_PART_GAP";
import { HUMAN_TRUNK_VIEW_PART_NAME } from "./HUMAN_TRUNK_VIEW_PART_NAME";
import { HUMAN_TRUNK_VIEW_PART_ORDER } from "./HUMAN_TRUNK_VIEW_PART_ORDER";
import { HUMAN_TRUNK_VIEW_PART_SAMPLES } from "./HUMAN_TRUNK_VIEW_PART_SAMPLES";
import { humanResultReason } from "../../result/humanResultReason";

/** Prepare the identical original outlines, fullness, canonical neck and axis before raw lofting. */
export function humanTrunkViewPartDefine(
  views: IAutoMovieHumanTrunkViews,
  top?: IAutoMovieHumanTrunkViewPart.ITop,
  sections: ReadonlyMap<
    string,
    IAutoMovieHumanTrunkSectionFamily.IPlane
  > = humanTrunkSectionFamilyDefine(views),
): IAutoMovieHumanSourceDefinition {
  // A site whose back stands at or before its front has no depth, and one
  // at or under the perineum no place above the pole.
  const diagnostics: IAutoMovieLoftContract.IDiagnostic[] = [];
  if (views.sites.length < 2)
    diagnostics.push({
      producer: `view.${HUMAN_TRUNK_VIEW_PART_NAME}`,
      level: 2,
      contract: "sites",
      detail: "the trunk needs at least two sites above its perineum",
    });
  for (const s of views.sites)
    if (s.front <= s.back || s.y <= views.perineum.y)
      diagnostics.push({
        producer: `view.${HUMAN_TRUNK_VIEW_PART_NAME}`,
        level: 2,
        contract: "sites",
        detail: `site ${s.site} at ${s.y} mm: front ${s.front} mm over back ${s.back} mm, perineum at ${views.perineum.y} mm`,
      });
  if (diagnostics.length !== 0) return { part: null, view: null, diagnostics };

  // Candidate shoulders remain candidate-dependent. Independent tape sites
  // retain the same box and solve once for this common original family.
  const fullness: Map<string, IAutoMovieHumanSectionSiteShoulder> = new Map();
  let unavailable: boolean = false;
  for (const site of views.sites) {
    const plane: IAutoMovieHumanTrunkSectionFamily.IPlane | undefined =
      sections.get(site.site);
    const depth: number = (site.front - site.back) / 2;
    const extents: readonly number[] = site.sectionBox?.extents ?? [
      depth,
      site.half,
      depth,
      site.half,
    ];
    if (
      plane === undefined ||
      plane.y !== site.y ||
      plane.back !== site.back ||
      plane.origin[0] !==
        (site.sectionBox === undefined
          ? (site.front + site.back) / 2
          : site.back + extents[2]!) ||
      plane.origin[1] !== 0 ||
      (site.sectionBox !== undefined &&
        (extents[0] !== extents[2] ||
          extents[1] !== site.half ||
          extents[3] !== site.half ||
          site.front !== site.back + (extents[0]! + extents[2]!))) ||
      plane.box.extents.some(
        (extent: number, quarter: number): boolean =>
          extent !== extents[quarter],
      )
    ) {
      diagnostics.push({
        producer: `view.${HUMAN_TRUNK_VIEW_PART_NAME}`,
        level: 2,
        contract: "original section family",
        detail: `site ${site.site} does not belong to the supplied common plane`,
      });
      unavailable = true;
      continue;
    }
    const authored: IAutoMovieHumanTrunkViews.IFullness = site.fullness;
    if (authored.type === "shoulder") {
      fullness.set(site.site, authored);
      continue;
    }
    if (
      plane.fullness !== authored &&
      (plane.fullness.type !== "girth" ||
        plane.fullness.girth !== authored.girth)
    ) {
      diagnostics.push({
        producer: `view.${HUMAN_TRUNK_VIEW_PART_NAME}`,
        level: 2,
        contract: "original section family",
        detail: `tape ${site.site} does not belong to the supplied common plane`,
      });
      unavailable = true;
      continue;
    }
    const solved: IAutoMovieHumanTrunkSectionFamily.IFullness =
      plane.resolve();
    diagnostics.push(...solved.diagnostics);
    if (solved.fullness === null) unavailable = true;
    else fullness.set(site.site, solved.fullness);
  }
  if (unavailable) return { part: null, view: null, diagnostics };

  const last: IAutoMovieHumanTrunkViews.ISite =
    views.sites[views.sites.length - 1]!;
  if (top !== undefined && top.y <= last.y)
    return {
      part: null,
      view: null,
      diagnostics: [
        ...diagnostics,
        {
          producer: `view.${HUMAN_TRUNK_VIEW_PART_NAME}`,
          level: 2,
          contract: "top closure",
          detail: `top [${top.x}, ${top.y}] mm must be above the last neck site at ${last.y} mm`,
        },
      ],
    };

  // The hidden cap's nonzero tangent is authored in normalized angle tau.
  // The shared map owns theta; no physical station jet is fabricated at a pole.
  let poleJets: IAutoMovieHumanSectionSource["poleJets"] = undefined;
  if (top !== undefined) {
    const theta: number = AutoMovieEngineViewParameter.at(
      { type: "angle", bottom: views.perineum.y, top: top.y },
      last.y,
    );
    const secant: number = -Math.PI / (Math.PI - theta);
    const depth: number = (last.front - last.back) / 2;
    const jet: (edge: number) => IAutoMovieViewPart.IKnot["jet"] = (
      edge: number,
    ): IAutoMovieViewPart.IKnot["jet"] => ({
      first: edge * secant,
      second: 0,
    });
    poleJets = {
      top: [jet(depth), jet(last.half), jet(-depth), jet(-last.half)],
    };
  }

  const definition: Pick<
    IAutoMovieHumanSectionSource,
    "sites" | "pole" | "poleJets" | "ranges" | "fullnessRange"
  > = {
    // Native shoulder values must stay in (0,1) between their named sites.
    // The existing C2 hull law prepares automatic jets here, before the
    // connection transfers those real derivatives into explicit quarters.
    // Positive endpoint values and this closed control hull keep every
    // interior shoulder positive without clamping an evaluated source.
    fullnessRange: { minimum: 0, maximum: 1 },
    sites: views.sites.map(
      (s: IAutoMovieHumanTrunkViews.ISite): IAutoMovieHumanSectionSite => {
        const plane: IAutoMovieHumanTrunkSectionFamily.IPlane = sections.get(
          s.site,
        )!;
        return {
          site: s.site,
          station: plane.y,
          edges: [
            plane.box.extents[0]!,
            plane.box.extents[1]!,
            -plane.box.extents[2]!,
            -plane.box.extents[3]!,
          ],
          fullness: fullness.get(s.site)!,
        };
      },
    ),
    pole:
      top === undefined
        ? { end: "bottom", station: views.perineum.y }
        : { end: "both", bottom: views.perineum.y, top: top.y },
    ...(top === undefined
      ? {}
      : {
          poleJets,
          ranges: [
            { minimum: 0, maximum: null },
            { minimum: 0, maximum: null },
            { minimum: null, maximum: 0 },
            { minimum: null, maximum: 0 },
          ] as NonNullable<IAutoMovieHumanSectionSource["ranges"]>,
        }),
  };
  const back: IAutoMovieViewPart.IOutline = {
    knots: [
      {
        site: "perineum",
        station: views.perineum.y,
        value: views.perineum.x,
      },
      ...views.sites.map(
        (s: IAutoMovieHumanTrunkViews.ISite): IAutoMovieViewPart.IKnot => ({
          site: s.site,
          station: s.y,
          value: sections.get(s.site)!.back,
        }),
      ),
      ...(top === undefined
        ? []
        : [{ site: "top pole", station: top.y, value: top.x }]),
      ...(views.backProfile ?? []).map(
        (
          s: NonNullable<IAutoMovieHumanTrunkViews["backProfile"]>[number],
        ): IAutoMovieViewPart.IKnot => ({
          site: s.site,
          station: s.y,
          value: s.back,
        }),
      ),
    ].sort(
      (a: IAutoMovieViewPart.IKnot, b: IAutoMovieViewPart.IKnot): number =>
        a.station - b.station,
    ),
  };
  const axisResult: IAutoMovieResult<IAutoMovieHumanTrunkAxis.IResult, IAutoMovieGeometryError, null> =
    humanTrunkAxisCreate(back, humanSiteControlsOutline(definition, 0), {
      bottom: views.perineum.y,
      ...(top === undefined ? {} : { top: top.y }),
    });
  if (!axisResult.success)
    return {
      part: null,
      view: null,
      diagnostics: [
        ...diagnostics,
        {
          producer: `view.${HUMAN_TRUNK_VIEW_PART_NAME}`,
          level: 2,
          contract: "world back source",
          detail: humanResultReason(axisResult),
        },
      ],
    };
  const axis: IAutoMovieHumanTrunkAxis.IResult = axisResult.value;
  const built: IAutoMovieHumanSourceDefinition =
    humanSiteDefinitionOf({
      name: HUMAN_TRUNK_VIEW_PART_NAME,
      axis: axis.axis,
      ...definition,
      order: HUMAN_TRUNK_VIEW_PART_ORDER,
      samples: HUMAN_TRUNK_VIEW_PART_SAMPLES,
      gap: HUMAN_TRUNK_VIEW_PART_GAP,
    });
  const prepared: IAutoMovieHumanSourceDefinition = {
    ...built,
    diagnostics: [...diagnostics, ...built.diagnostics],
  };
  return views.connection === undefined
    ? prepared
    : humanTrunkConnectionApply(prepared, views.connection);
}

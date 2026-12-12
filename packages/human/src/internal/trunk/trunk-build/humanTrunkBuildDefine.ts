import type {
  IAutoMovieConstructionView,
  IAutoMovieHumanBodyTree,
  IAutoMovieHumanNamedSource,
  IAutoMovieHumanSourceRealization,
  IAutoMovieHumanTrunkBuild,
  IAutoMovieHumanTrunkSectionFamily,
  IAutoMovieHumanTrunkTape,
  IAutoMovieHumanTrunkViews,
  IAutoMovieLoftContract,
} from "@automovie/interface";

import { humanTrunkLegsPair } from "../trunk-legs/humanTrunkLegsPair";
import { humanTrunkLegsTrial } from "../trunk-legs/humanTrunkLegsTrial";
import { humanTrunkSectionFamilyDefine } from "../trunk-section-family/humanTrunkSectionFamilyDefine";
import { humanTrunkTapeSolve } from "../trunk-tape/humanTrunkTapeSolve";
import { HUMAN_TRUNK_VIEW_PART_NAME } from "../trunk-view-part/HUMAN_TRUNK_VIEW_PART_NAME";
import { humanTrunkViewPartDefine } from "../trunk-view-part/humanTrunkViewPartDefine";
import type { IHumanTrunkBuildMass } from "./IHumanTrunkBuildMass";
import { humanTrunkBuildMasses } from "./humanTrunkBuildMasses";

/**
 * Prepare the identical two tape passes from original fields, without raw
 * lofts, a mesh or final realization.
 */
export function humanTrunkBuildDefine(
  input: IAutoMovieHumanTrunkBuild.IInput,
): IAutoMovieHumanTrunkBuild.IOutput {
  const sections: ReadonlyMap<
    string,
    IAutoMovieHumanTrunkSectionFamily.IPlane
  > = humanTrunkSectionFamilyDefine(input.views);
  const diagnostics: IAutoMovieLoftContract.IDiagnostic[] = [];
  const sources: IAutoMovieHumanNamedSource[] = [];
  function out(
    trunk: IAutoMovieConstructionView | null,
    masses: IAutoMovieHumanBodyTree.IFold[],
  ): IAutoMovieHumanTrunkBuild.IOutput {
    return {
      trunk,
      masses,
      diagnostics,
      sources,
      sections,
    };
  }

  // Pass 1: the base with the ellipse's shoulders, the masses on it.
  const first: IAutoMovieHumanSourceRealization = {
    ...humanTrunkViewPartDefine(input.views, input.top, sections),
    loft: null,
  };
  sources.push({ name: HUMAN_TRUNK_VIEW_PART_NAME, result: first });
  if (first.part === null || first.view === null) {
    diagnostics.push(...first.diagnostics);
    return out(null, []);
  }
  const firstInput: IAutoMovieHumanTrunkBuild.IInput = {
    ...input,
    legs: humanTrunkLegsPair(input, first),
  };
  const masses1: IHumanTrunkBuildMass[] = humanTrunkBuildMasses(firstInput, first.part, [], sources);

  // The original-source tape-plane envelope sets the base's shoulders.
  // This is not a cut of final Boolean skin or a whole-body tape proof.
  const solved: IAutoMovieHumanTrunkViews = {
    ...input.views,
    sites: input.views.sites.map(
      (
        s: IAutoMovieHumanTrunkViews.ISite,
      ): IAutoMovieHumanTrunkViews.ISite => {
        const kind: "breast" | "gluteal" | null =
          s.site === "chest"
            ? "breast"
            : s.site === "buttock"
              ? "gluteal"
              : null;
        if (kind === null) return s;
        const plane: IAutoMovieHumanTrunkSectionFamily.IPlane = sections.get(
          s.site,
        )!;
        const tape: IAutoMovieHumanTrunkTape.IResult =
          humanTrunkTapeSolve({
            producer: `view.trunk ${s.site}`,
            plane,
            masses: masses1
              .filter((m: IHumanTrunkBuildMass): boolean => m.kind === kind)
              .map(
                (m: IHumanTrunkBuildMass): IAutoMovieHumanTrunkTape.IMass => ({
                  part: m.source,
                  view: m.view,
                }),
              ),
            parentsAt:
              kind === "gluteal"
                ? (
                    shoulder: number,
                  ): NonNullable<
                    IAutoMovieHumanTrunkTape.IInput["parents"]
                  > =>
                    humanTrunkLegsTrial(
                      input,
                      s,
                      shoulder,
                      sections,
                    )
                : undefined,
            tape: kind === "breast" ? input.tapes.chest : input.tapes.hip,
          });
        diagnostics.push(...tape.diagnostics);
        return tape.shoulder === null
          ? s
          : { ...s, fullness: { type: "shoulder", shoulder: tape.shoulder } };
      },
    ),
  };
  const base: IAutoMovieHumanSourceRealization = {
    ...humanTrunkViewPartDefine(solved, input.top, sections),
    loft: null,
  };
  sources.push({ name: HUMAN_TRUNK_VIEW_PART_NAME, result: base });
  diagnostics.push(...base.diagnostics);
  if (base.part === null || base.view === null) return out(null, []);
  input = { ...input, legs: humanTrunkLegsPair(input, base) };

  // Pass 2 publishes originals and fold declarations. The actual lower
  // guide exit/host is resolved only by the later body-tree assembly.
  const folds: IAutoMovieHumanBodyTree.IFold[] = humanTrunkBuildMasses(
    input,
    base.part,
    diagnostics,
    sources,
  ).map(
    (m: IHumanTrunkBuildMass): IAutoMovieHumanBodyTree.IFold => ({
      part: m.view,
      partFace: m.source.name,
      hostFace: HUMAN_TRUNK_VIEW_PART_NAME,
      search: { phase: Math.PI, from: 0, to: 1 },
      radius: m.law.fold,
      cap: m.cap,
    }),
  );
  return out(base.view, folds);
}

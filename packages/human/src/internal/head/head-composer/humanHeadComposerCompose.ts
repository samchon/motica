import type {
  IAutoMovieConstructionView,
  IAutoMovieGeometryError,
  IAutoMovieHumanEar,
  IAutoMovieHumanHeadCanonical,
  IAutoMovieHumanHeadComposer,
  IAutoMovieHumanHeadDome,
  IAutoMovieHumanHeadFeatures,
  IAutoMovieHumanHeadLayout,
  IAutoMovieHumanPair,
  IAutoMovieLoftContract,
  IAutoMovieResult,
  IAutoMovieViewLoft,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { humanHeadTreeLeaf } from "../head-tree/humanHeadTreeLeaf";
import { humanHeadTreeView } from "../head-tree/humanHeadTreeView";
import { humanHeadComposerDefine } from "./humanHeadComposerDefine";
import { humanHeadComposerPrepare } from "./humanHeadComposerPrepare";

/**
 * Compose the head.
 *
 * @param skeleton The landmark skeleton, the vault exponent solved.
 * @param ears The two auricles' inputs, world mm.
 * @param neckBase The original neck scaffold's bottom mean, calibration mm,
 *   locating an internal body overlap; absent, the layout's top mean. This is
 *   not a named base-tape point.
 * @param places Heights the published laws give, calibration mm; absent, the
 *   skeleton's own.
 * @evidence contracts/common.md#principled-implementation Retains every authored millimetre part unchanged for both its raw loft and invocation-bound production leaf; arbitrary original frame/scalar callbacks are not converted to sampled declarations.
 * @evidence contracts/common.md#clear-and-simple-design A mass and an ordered list of features become one output record; joins remain in the tree.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts A missing intersection remains a tree diagnostic; a parent-foot translation cannot hide or change it.
 * @evidence contracts/common.md#meaningful-documentation Defines the input layout, optional published places and ownership of placement versus joins.
 * @evidence contracts/performance.md#efficient-algorithms Tree authoring creates original leaves and getter records only. Explicit raw requests create at most one result per selected name; reading diagnostics enumerates only already-performed admissions.
 * @evidence contracts/performance.md#reuse-equivalent-work Parents, children and selected raw readers borrow the same actual definition and source map; source-leaf realization never requires a preloft or sampled callback.
 * @evidence contracts/performance.md#bound-retention-and-release-resources The caller owns the original definition, parts and any explicitly requested raw results; immutable dependencies share that lifetime without a global registry.
 */
export function humanHeadComposerCompose(
  skeleton: IAutoMovieHumanHeadLayout,
  ears: IAutoMovieHumanPair<IAutoMovieHumanEar>,
  neckBase?: number,
  places?: IAutoMovieHumanHeadComposer.IPlaces,
  prepared?: IAutoMovieHumanHeadComposer.IBase,
  originals?: IAutoMovieHumanHeadComposer.IDefinition,
): IAutoMovieResult<IAutoMovieHumanHeadComposer.IOutput, IAutoMovieGeometryError, null> {
  // A selected definition, and one authored on the pre-closure host whose
  // mass is exact only below nasion, cannot stand in for the closed head.
  if (
    originals?.requestScope === "selected-top-level" ||
    originals?.requestScope === "selected-tape-invariant" ||
    originals?.requestScope === "unrequested"
  )
    throw new Error(
      "An unrequested or selected original definition cannot assemble a complete head",
    );
  const existing = originals?.base ?? prepared;
  const admitted: ReturnType<typeof humanHeadComposerPrepare> =
    existing === undefined
      ? humanHeadComposerPrepare(skeleton, ears, neckBase, places)
      : { success: true, value: existing };
  if (!admitted.success) return admitted;
  const base = admitted.value;
  const {
    plan,
    part: massPart,
  }: IAutoMovieHumanHeadCanonical.IOutput["tape"] = base.closed().tape;
  const definition: IAutoMovieHumanHeadComposer.IDefinition =
    originals ?? humanHeadComposerDefine(base, ears, places);
  const attachments: IAutoMovieHumanHeadDome.IAttempt[] =
    definition.attachments;

  // Parents precede their children, but never relocate their geometry.
  // The supplied anatomy owns each frame; intersection and blend failures
  // are the tree's observations of those unchanged curves. A failed
  // regional attachment authors no part, so the head is composed without
  // it; only a head whose every attachment fails is refused.
  const failures: IAutoMovieHumanHeadDome.IAttempt[] = attachments.filter(
    (attempt: IAutoMovieHumanHeadDome.IAttempt): boolean =>
      attempt.error !== null,
  );
  if (failures.length > 0 && failures.length === attachments.length)
    throw new Error(
      `Head original attachment failures: ${JSON.stringify(
        attachments.map(
          (attempt: IAutoMovieHumanHeadDome.IAttempt): object => {
            const owner: IAutoMovieViewPart | null = attempt.parentSource;
            const domain: [number, number] | null = attempt.domain;
            return {
              name: attempt.name,
              parent: attempt.parent,
              domain,
              base: attempt.base,
              point: attempt.point,
              definition: attempt.definition,
              endpointPlanes:
                owner === null || domain === null
                  ? null
                  : domain.map(
                      (
                        station: number,
                      ): ReturnType<IAutoMovieViewPart["axis"]["at"]> =>
                        owner.axis.at(station),
                    ),
              station: attempt.attachment?.station ?? null,
              frame: attempt.attachment?.frame ?? null,
              error: attempt.error,
            };
          },
        ),
      )}`,
    );
  function place(
    feature: IAutoMovieHumanHeadFeatures.IFeature,
  ): IAutoMovieHumanHeadComposer.IPlaced {
    return {
      feature,
      view: humanHeadTreeLeaf(feature.part),
      get loft(): IAutoMovieViewLoft.IResult {
        return definition.loft(feature.part.name);
      },
    };
  }
  const parts: IAutoMovieHumanHeadComposer.IPlaced[] =
    definition.parts.map(place);

  const studies: IAutoMovieHumanHeadComposer.IOutput["studies"] =
    definition.studies.map(
      (
        part: IAutoMovieViewPart,
      ): IAutoMovieHumanHeadComposer.IOutput["studies"][number] => {
        const view: IAutoMovieConstructionView =
          humanHeadTreeView(part);
        return {
          part,
          view,
          get loft(): IAutoMovieViewLoft.IResult {
            return definition.loft(part.name);
          },
        };
      },
    );
  const sources: ReadonlyMap<string, IAutoMovieViewPart> = definition.sources;
  const value: IAutoMovieHumanHeadComposer.IOutput = {
    plan,
    definition,
    massPart,
    massView: humanHeadTreeLeaf(massPart),
    sources,
    attachments,
    neck: base.neck,
    parts,
    studies,
    /**
     * Only explicit raw demand invokes the identical definition's supplier.
     */
    get mass(): IAutoMovieViewLoft.IResult {
      return definition.loft(massPart.name);
    },
    /**
     * Reading diagnostics enumerates performed admissions, never unrequested
     * geometry.
     */
    get diagnostics(): IAutoMovieLoftContract.IDiagnostic[] {
      return [
        ...base.diagnostics,
        ...(definition.lofts.has(massPart.name)
          ? []
          : (base.raw?.diagnostics ?? [])),
        ...[...definition.lofts.values()].flatMap(
          (
            result: IAutoMovieViewLoft.IResult,
          ): IAutoMovieLoftContract.IDiagnostic[] => result.diagnostics,
        ),
      ];
    },
  };
  return { success: true, value };
}

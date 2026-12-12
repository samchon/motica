import { AutoMovieEngineViewParallelAxis } from "@automovie/engine";
import type {
  IAutoMovieHumanSourceDefinition,
  IAutoMovieHumanToePart,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { humanSiteDefinitionOf } from "../../calibration/site-definition/humanSiteDefinitionOf";
import { humanConstructionViewOf } from "../../construction/construction-view/humanConstructionViewOf";
import { humanToePartSource } from "./humanToePartSource";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Prepare the actual original once, leaving realization to the caller.
 *
 * @evidence contracts/common.md#principled-implementation The same canonical parallel axis reads the authored height source, while final upper/lower curves retain that source's exact clock, knots and jets.
 * @evidence contracts/common.md#clear-and-simple-design Replaces only the two vertical original curves and unions their emission knots; horizontal guides and fullness retain their original ownership.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Does not re-solve independent vertical sites or replace moving height with an endpoint affine approximation.
 * @evidence contracts/common.md#meaningful-documentation Distinguishes optional constant-height fixtures from production's explicit local-parent vertical transfer.
 * @evidence contracts/performance.md#efficient-algorithms One O(n) shared preparation precedes a finite station union and view conversion, without lofting.
 * @evidence contracts/performance.md#reuse-equivalent-work Returns the same final part/view for metric reads and one later loft.
 * @evidence contracts/performance.md#bound-retention-and-release-resources The synchronous caller owns the finite preparation and borrows only its own toe's original vertical source.
 */
export function humanToePartDefine(
  input: IAutoMovieHumanToePart.IInput,
): IAutoMovieHumanToePart.IDefinition {
  const source: IAutoMovieHumanToePart.ISourceResult = humanToePartSource(
    input,
  );
  const declaration: IAutoMovieHumanToePart.ISource | null = source.value.source;
  if (!source.success || declaration === null)
    return { part: null, view: null, diagnostics: source.value.diagnostics };
  const prepared: IAutoMovieHumanSourceDefinition =
    humanSiteDefinitionOf(declaration);
  if (prepared.part === null) return prepared;
  const axis = AutoMovieEngineViewParallelAxis.create(
    declaration.origin,
    [0, 1, 0],
    [input.along[2], 0, -input.along[0]],
  );
  if (!axis.success)
    return {
      part: null,
      view: null,
      diagnostics: [
        ...prepared.diagnostics,
        {
          producer: `view.${input.name}`,
          level: 2,
          contract: "axis",
          detail: humanResultReason(axis),
        },
      ],
    };
  const part: IAutoMovieViewPart = {
    ...prepared.part,
    axis: axis.value,
    ...(input.vertical === undefined
      ? {}
      : {
          front: {
            positive: input.vertical.upper,
            negative: input.vertical.lower,
          },
          stations: [
            ...new Set([
              ...prepared.part.stations,
              ...input.vertical.height.knots.map(
                (knot: IAutoMovieViewPart.IKnot): number => knot.station,
              ),
            ]),
          ].sort((a: number, b: number): number => a - b),
        }),
  };
  return {
    ...prepared,
    part,
    origin: declaration.origin,
    view: humanConstructionViewOf(part, declaration.axis),
  };
}

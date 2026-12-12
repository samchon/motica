import type {
  IAutoMovieHumanLegBones,
  IAutoMovieHumanLegProximal,
  IAutoMovieHumanLegWalk,
  IAutoMovieHumanWalkPart,
  IAutoMovieGeometryError,
  IAutoMovieViewPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanSiteDefinitionOf } from "../../calibration/site-definition/humanSiteDefinitionOf";
import { humanLegDistalRetain } from "../leg-distal/humanLegDistalRetain";
import { humanLegWalkReparent } from "./humanLegWalkReparent";
import { humanLegWalkSource } from "./humanLegWalkSource";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Prepare the actual leg family once; its retained distal interval serves the
 * foot while the full proximal source is separately assembled.
 *
 * @evidence contracts/common.md#principled-implementation WalkPart owns the unchanged bones/sites and ankle mapping; an actual supplied hip parent authors only the unmeasured outward prefix, preserving complete named-thigh-and-later source functions.
 * @evidence contracts/common.md#clear-and-simple-design Returns the pure part/view preparation and ankle station together, leaving one loft to its consumer.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Changes no bone, independent ankle section or public tape; a failed actual-parent transfer is not replaced by the old unsupported cap.
 * @evidence contracts/common.md#meaningful-documentation States calibration units and preserves a failed source as its axis diagnostic.
 * @evidence contracts/performance.md#efficient-algorithms Delegates one O(n) source/definition preparation without lofting.
 * @evidence contracts/performance.md#reuse-equivalent-work The returned definition is shared by the real leg loft and foot connection.
 * @evidence contracts/performance.md#bound-retention-and-release-resources The synchronous body definition owns the finite preparation and ankle station.
 */
export function humanLegWalkDefine(
  name: string,
  bones: Pick<IAutoMovieHumanLegBones.IBones, "hip" | "knee" | "ankle">,
  law: IAutoMovieHumanLegWalk.ILaw,
  gap: number,
  parent?: IAutoMovieHumanLegProximal.IParent,
): IAutoMovieHumanLegWalk.IDefinition {
  const preparedResult: IAutoMovieResult<IAutoMovieHumanWalkPart.ISource, IAutoMovieGeometryError, null> =
    humanLegWalkSource(name, bones, law, gap);
  if (!preparedResult.success)
    return {
      part: null,
      view: null,
      ankleStation: null,
      diagnostics: [
        {
          producer: `walk.${name}`,
          level: 2,
          contract: "axis",
          detail: humanResultReason(preparedResult),
        },
      ],
    };
  const prepared: IAutoMovieHumanWalkPart.ISource = preparedResult.value;
  const base: IAutoMovieHumanLegWalk.IDefinition = {
    ...humanSiteDefinitionOf(prepared.input),
    ankleStation: prepared.station(2, 1),
  };
  if (base.part !== null) {
    const thigh: IAutoMovieViewPart.IKnot | undefined =
      base.part.front.positive.knots.find(
        (k: IAutoMovieViewPart.IKnot): boolean => k.site === "thigh",
      );
    if (thigh === undefined)
      throw new Error(
        "The actual leg has no named thigh for its retained distal authority",
      );
    base.distal = humanLegDistalRetain(base.part, thigh.station);
  }
  return parent === undefined ? base : humanLegWalkReparent(base, parent);
}

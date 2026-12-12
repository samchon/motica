import type {
  IAutoMovieHumanFootSource,
  IAutoMovieHumanLegSourceFamily,
  IAutoMovieHumanLegWalk,
  IAutoMovieHumanSiteRegionControls,
  IAutoMovieHumanSourceDefinition,
  IAutoMovieHumanWalkPart,
  IAutoMovieGeometryError,
  IAutoMovieViewPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanSiteDefinitionPublish } from "../../calibration/site-definition/humanSiteDefinitionPublish";
import { humanSiteRegionControlsCreate } from "../../calibration/site-region-controls/humanSiteRegionControlsCreate";
import { humanFootSourceFromRegion } from "../../foot/foot-source/humanFootSourceFromRegion";
import { humanLegRegionFromControls } from "../leg-region/humanLegRegionFromControls";
import { humanLegWalkReparent } from "../leg-walk/humanLegWalkReparent";
import { humanLegWalkSource } from "../leg-walk/humanLegWalkSource";
import { humanResultReason } from "../../result/humanResultReason";
import { humanResultFailure } from "../../result/humanResultFailure";

/**
 * Own the lazy base and explicit completion without a global registry.
 *
 * @evidence contracts/common.md#principled-implementation Builds the original bone/site chart directly, authors one common bounded calf/ankle law and passes it to full leg and regional foot consumers. The full resolver requires a genuinely published coupled result.
 * @evidence contracts/common.md#clear-and-simple-design Three small demand methods close one production family's lifetime.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Does not substitute the base after failed completion or translate a failed parent into valid foot geometry.
 * @evidence contracts/common.md#meaningful-documentation The ankle capability qualifies only its retained interval; full-parent errors remain observable when that separate stage is requested.
 * @evidence contracts/performance.md#efficient-algorithms Local demand omits proximal tape solves; whole demand shares those already solved local tuples and the same prepared frame. No loft is prepared here.
 * @evidence contracts/performance.md#reuse-equivalent-work The final reparent and ankle owner share the base's same distal authority; a new family is required for a changed source epoch.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Keeps only the base, latest trial and one ankle owner for this context; no earlier trial list or process survives it.
 */
export function humanLegSourceFamilyCreate(
  input: IAutoMovieHumanLegSourceFamily.IInput,
): IAutoMovieHumanLegSourceFamily.IOutput {
  let initial: IAutoMovieHumanLegWalk.IDefinition | undefined;
  let coupled: IAutoMovieHumanLegWalk.IDefinition | undefined;
  let ankle: IAutoMovieHumanLegSourceFamily.IAnkle | undefined;
  let completing: boolean = false;
  let local: LocalResult | undefined;
  function regional(): ILocal {
    if (local !== undefined) {
      if (!local.success) throw local.errors[0]!.value;
      return local.value;
    }
    try {
      const chartResult: IAutoMovieResult<IAutoMovieHumanWalkPart.ISource, IAutoMovieGeometryError, null> =
        humanLegWalkSource(input.name, input.bones, input.law, input.gap);
      if (!chartResult.success) throw new Error(humanResultReason(chartResult));
      const chart: IAutoMovieHumanWalkPart.ISource = chartResult.value;
      const controls: IAutoMovieHumanSiteRegionControls.IOutput =
        humanSiteRegionControlsCreate(chart.input, "calf");
      const distal: IAutoMovieHumanFootSource.IRegion =
        humanLegRegionFromControls(controls.local);
      const value: ILocal = { chart, controls, distal };
      local = { success: true, value };
      return value;
    } catch (error: unknown) {
      local = humanResultFailure(
        error instanceof Error ? error.message : String(error), "$input.bones", error,
        "an admitted original bone chart and distal source", "construction",
      );
      throw error;
    }
  }
  function base(): IAutoMovieHumanLegWalk.IDefinition {
    if (initial !== undefined) return initial;
    const region: ILocal = regional();
    initial = {
      ...humanSiteDefinitionPublish(
        region.controls.prepare(region.chart.input),
      ),
      ankleStation: region.chart.station(2, 1),
      distal: region.distal,
    };
    return initial;
  }
  function full(): IAutoMovieResult<IAutoMovieViewPart, IAutoMovieGeometryError, null> {
    if (completing)
      throw new Error(
        `The actual coupled ${input.name} completion was reentered before publication`,
      );
    completing = true;
    try {
      const parent = input.complete?.();
      if (parent?.success === false) return parent;
      if (coupled === undefined || coupled.part === null)
        return humanResultFailure(
          "The actual coupled leg parent is unresolved.",
          input.name,
          coupled?.diagnostics ?? [],
          "a coupled parent admitting the complete leg source",
          "construction",
        );
      return { success: true, value: coupled.part };
    } finally {
      completing = false;
    }
  }
  return {
    current: (): IAutoMovieHumanLegWalk.IDefinition => coupled ?? base(),
    ankle(): IAutoMovieHumanLegSourceFamily.IAnkle {
      if (ankle !== undefined) return ankle;
      const region: ILocal = regional();
      ankle = {
        ankleStation: region.chart.station(2, 1),
        source: humanFootSourceFromRegion(region.distal, full),
      };
      return ankle;
    },
    bind(
      parent: IAutoMovieHumanSourceDefinition,
      station: number,
    ): IAutoMovieHumanLegWalk.IDefinition {
      coupled = humanLegWalkReparent(base(), {
        definition: parent,
        station,
      });
      return coupled;
    },
  };
}

type LocalResult = IAutoMovieResult<ILocal, IAutoMovieGeometryError, null>;

/**
 * One actual bone chart and its independently prepared calf/ankle scalar
 * family.
 */
interface ILocal {
  /**
   * Original unsolved site inputs and bone/share station map.
   */
  chart: IAutoMovieHumanWalkPart.ISource;

  /**
   * Shared local C2 coefficients, independent site constraints and full-source
   * connection.
   */
  controls: IAutoMovieHumanSiteRegionControls.IOutput;

  /**
   * Same bounded contact authority retained by the leg and foot, without
   * full-parent demand.
   */
  distal: IAutoMovieHumanFootSource.IRegion;
}

import type {
  IAutoMovieConstructionNode,
  IAutoMovieHumanF1,
  IAutoMovieHumanMouthConstruction,
  IAutoMovieHumanOralAnatomy,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { HUMAN_F1_MOUTH_PARAMS } from "../../internal/head/HUMAN_F1_MOUTH_PARAMS";
import type { IHumanMouthConstructionParams } from "../../internal/head/mouth-construction/IHumanMouthConstructionParams";
import { cutHumanMouth } from "../../internal/head/mouth-construction/cutHumanMouth";
import { humanMouthParts } from "../../internal/head/mouth-construction/humanMouthParts";
import type { IHumanTrunkChartPoint } from "../../internal/native-body/port-loop/IHumanTrunkChartPoint";

/**
 * The oral fissure, the lining and the mouth's parts, delegating to the
 * general mouth-construction builders with the F1 specimen preset as the
 * default argument.
 */
export namespace AutoMovieHumanF1MouthConstruction {
  /**
   * Open the oral fissure in the head wall along the lips' contact line and
   * line the mouth behind it.
   */
  export function cut(
    placed: IAutoMovieHumanF1.IAssembly,
    chart: (p: readonly number[]) => IHumanTrunkChartPoint,
    host: IAutoMovieConstructionNode,
    hostFace: string,
    sources: Map<string, IAutoMovieViewPart>,
    params: IHumanMouthConstructionParams = HUMAN_F1_MOUTH_PARAMS,
  ): {
    node: IAutoMovieConstructionNode;
    mouth: IAutoMovieHumanMouthConstruction.IOutput;
  } {
    return cutHumanMouth(
      { point: placed.point, chart },
      host,
      hostFace,
      sources,
      params,
    );
  }

  /** The teeth's crowns, the gums and the tongue as closed lofts. */
  export function parts(
    mouth: IAutoMovieHumanOralAnatomy,
    params: IHumanMouthConstructionParams = HUMAN_F1_MOUTH_PARAMS,
  ): IAutoMovieViewPart[] {
    return humanMouthParts(mouth, params.partStepMm);
  }

  /** Largest distance a part's triangles stand off its surface, metres. */
  export function chord(
    params: IHumanMouthConstructionParams = HUMAN_F1_MOUTH_PARAMS,
  ): number {
    return params.partChordMm / 1000;
  }
}

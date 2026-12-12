import {
  AutoMovieEngineViewOutline,
  AutoMovieEngineViewOutlineRead,
} from "@automovie/engine";
import type {
  IAutoMovieHumanFootFrame,
  IAutoMovieHumanFootHost,
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { HUMAN_REFERENCE_OUTLINES_FOOT } from "../../body-anatomy/reference-outlines/HUMAN_REFERENCE_OUTLINES_FOOT";
import { humanReferenceOutlinesAt } from "../../body-anatomy/reference-outlines/humanReferenceOutlinesAt";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Brannock horizontal breadth is the distance between across support planes
 * at the metatarsal heads, not one cut or their oblique chord (ANSUR II
 * handbook pp.83/84/112/113). The first head's public length and the retained
 * cascade convention bound the head region. The complete retained host uses
 * the same named knots and two-pole parameter as the foot builder. These
 * independent, dimensionless host supports transfer head-u before the
 * complete group's one common scale is solved. They are not themselves the
 * target public breadth. No section or skin is read.
 */
export function humanFootHostAcrossSupport(
  d: IAutoMovieHumanFootFrame.IDimensions,
  plan: IAutoMovieHumanFootHost.IPlan,
): IAutoMovieHumanFootHost.ITransverse {
  function supportOf(column: string): number {
    const knots: IAutoMovieViewPart.IKnot[] = [
      { site: "bottom pole", station: 0, value: 0 },
      ...plan.named.map(
        ([site, share]: [string, number]): IAutoMovieViewPart.IKnot => ({
          site,
          station: share * d.length,
          value: humanReferenceOutlinesAt(
            HUMAN_REFERENCE_OUTLINES_FOOT,
            column,
            share,
          ),
        }),
      ),
      { site: "top pole", station: plan.end * d.length, value: 0 },
    ];
    const sourceResult: IAutoMovieViewOutline.IResult =
      AutoMovieEngineViewOutline.create(
        { knots },
        { bottom: 0, top: plan.end * d.length },
      );
    if (!sourceResult.success)
      throw new Error(
        `The foot's ${column} source failed: ${humanResultReason(sourceResult)}`,
      );
    const source: IAutoMovieViewOutline.IOutline = sourceResult.value;
    const from: number = plan.fifth * d.length;
    const to: number = plan.first * d.length;
    const stations: number[] = [
      from,
      to,
      ...AutoMovieEngineViewOutline.criticalStations(source).filter(
        (station: number): boolean => station > from && station < to,
      ),
    ];
    return Math.max(
      ...stations.map((station: number): number => {
        const valueResult = AutoMovieEngineViewOutlineRead.value(source, station);
        if (!valueResult.success)
          throw new Error(
            `The foot's ${column} source support failed: ${humanResultReason(valueResult)}`,
          );
        return valueResult.value;
      }),
    );
  }
  const lateral: number = supportOf("lateral");
  const medial: number = supportOf("medial");
  const support: number = lateral + medial;
  if (support <= 0)
    throw new Error(
      "The foot's metatarsal source supports must span positive breadth",
    );
  return { lateral, medial };
}

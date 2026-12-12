import type { IAutoMovieHumanOralAnatomy } from "@automovie/interface";

import { humanMouthVestibuleWall } from "../head/mouth/humanMouthVestibuleWall";
import { HUMAN_MOUTH_PRIOR_MUCOSA } from "../head/mouth-prior/HUMAN_MOUTH_PRIOR_MUCOSA";
import { smoothstep5 } from "./smoothstep5";

/**
 * Limit the inner lip's retreat against the upper dental arch in speech.
 *
 * VocalTractLab places the lips in front of the gum ridge. Human measures
 * the recipient's envelope at both lateral coordinates. The donor can
 * compress a layer by at most its own free depth. The smooth limit and
 * anatomical support are geometric estimates. See
 * docs/sources/birkholz-2013-vocal-tract.md.
 *
 * @param mouth The recipient's registered anatomy in millimetres.
 * @param positions Rest points of the prepared surface in metres.
 * @returns Forward relief in metres for a vertex and its proposed position
 *   in metres, after the jaw slide and free lining transfer.
 */
export function prepareHumanLipCompression(
  mouth: IAutoMovieHumanOralAnatomy,
  positions: ArrayLike<number>,
): (vertex: number, x: number, y: number, z: number) => number {
  const margin: number = HUMAN_MOUTH_PRIOR_MUCOSA / 1000;
  const start: number = mouth.edge[1] / 1000 - margin;
  const width: number = mouth.vestibule.width / 1000;
  const ceiling: number = (mouth.vestibule.y + mouth.vestibule.up) / 1000;
  const depths: Map<number, number> = new Map();
  function envelope(z: number): number {
    return humanMouthVestibuleWall(mouth, 1000 * z) / 1000 - margin;
  }
  return (vertex: number, x: number, y: number, z: number): number => {
    if (y <= start || y >= ceiling || Math.abs(z) >= width) return 0;
    let gap: number | undefined = depths.get(vertex);
    if (gap === undefined) {
      gap = positions[3 * vertex]! - envelope(positions[3 * vertex + 2]!);
      depths.set(vertex, gap);
    }
    if (gap <= 0) return 0;
    const retreat: number = gap - (x - envelope(z));
    if (retreat <= 0) return 0;
    const weight: number = smoothstep5((y - start) / margin) *
      smoothstep5((ceiling - y) / margin) * smoothstep5((width - Math.abs(z)) / margin);
    return weight * retreat * (1 - gap / Math.hypot(gap, retreat));
  };
}

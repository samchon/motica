import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { IQuadrupedSkinBar } from "./IQuadrupedSkinBar";
import type { IQuadrupedSkinStation } from "./IQuadrupedSkinStation";

/**
 * The sections of a skin tube along a chain of bars. A bar's skin follows its
 * own joint part alone. Across each joint between two bars, the skin blends
 * linearly from one part to the next: wholly the first at `reach` before the
 * joint, half each at the joint, and wholly the second at `reach` after it,
 * with a section every half reach. The section widens to the thicker bar's
 * at the joint, as each bar's rounded end does there. `reach` is the thinner
 * bar's smaller semi-axis, at most two fifths of the shorter bar, so two
 * blends never meet on one bar.
 *
 * @param nodes The chain's joints from one end to the other, model metres;
 *   one more than the bars.
 * @param bars The bar between each two consecutive nodes.
 * @param before The joint place the first node blends into, as a limb's top
 *   follows the body it hangs from; none keeps the first node on its bar.
 * @param after Likewise at the last node.
 * @returns The sections, in order along the chain.
 * @throws {RangeError} For a chain of no bar, or nodes not one more than the
 *   bars, a producer's defect.
 */
export function stationsQuadrupedSkin(
  nodes: readonly IAutoMovieVector3[],
  bars: readonly IQuadrupedSkinBar[],
  before?: number,
  after?: number,
): IQuadrupedSkinStation[] {
  const count: number = bars.length;
  if (count === 0 || nodes.length !== count + 1)
    throw new RangeError(
      "A skin chain needs at least one bar and one more node than its bars",
    );
  const lengths: readonly number[] = bars.map(
    (_bar: IQuadrupedSkinBar, k: number): number =>
      AutoMovieEngineVector3.distance(nodes[k]!, nodes[k + 1]!),
  );
  const directions: readonly IAutoMovieVector3[] = bars.map(
    (_bar: IQuadrupedSkinBar, k: number): IAutoMovieVector3 =>
      AutoMovieEngineVector3.normalize(
        AutoMovieEngineVector3.subtract(nodes[k + 1]!, nodes[k]!),
      ),
  );
  const result: IQuadrupedSkinStation[] = [];
  for (let k: number = 0; k <= count; k++) {
    const node: IAutoMovieVector3 = nodes[k]!;
    const previous: IQuadrupedSkinBar | undefined = bars[k - 1];
    const next: IQuadrupedSkinBar | undefined = bars[k];
    // The part on each side of the node, with the section the skin has there.
    const left: IQuadrupedSkinBar | undefined =
      previous ??
      (before === undefined ? undefined : { ...next!, joint: before });
    const right: IQuadrupedSkinBar | undefined =
      next ?? (after === undefined ? undefined : { ...previous!, joint: after });
    if (left === undefined || right === undefined) {
      const own: IQuadrupedSkinBar = (left ?? right)!;
      result.push({
        centre: { ...node },
        across: own.across,
        along: own.along,
        influences: [[own.joint, 1]],
      });
      continue;
    }
    const reach: number = Math.min(
      left.across,
      left.along,
      right.across,
      right.along,
      0.4 *
        Math.min(
          ...[lengths[k - 1], lengths[k]].filter(
            (length: number | undefined): length is number =>
              length !== undefined,
          ),
        ),
    );
    const widest: Pick<IQuadrupedSkinBar, "across" | "along"> = {
      across: Math.max(left.across, right.across),
      along: Math.max(left.along, right.along),
    };
    // A side the chain does not run on, past its first or last node, has no section.
    for (const share of [-1, -0.5, 0, 0.5, 1]) {
      if (share < 0 && previous === undefined) continue;
      if (share > 0 && next === undefined) continue;
      const side: IQuadrupedSkinBar = share < 0 ? left : right;
      const weight: number = 0.5 + 0.5 * share;
      const mix: number = 1 - Math.abs(share);
      result.push({
        centre:
          share === 0
            ? { ...node }
            : AutoMovieEngineVector3.addScaled(
                node,
                directions[share < 0 ? k - 1 : k]!,
                share * reach,
              ),
        across: side.across + (widest.across - side.across) * mix,
        along: side.along + (widest.along - side.along) * mix,
        influences:
          weight === 0
            ? [[left.joint, 1]]
            : weight === 1
              ? [[right.joint, 1]]
              : [
                  [left.joint, 1 - weight],
                  [right.joint, weight],
                ],
      });
    }
  }
  return result;
}

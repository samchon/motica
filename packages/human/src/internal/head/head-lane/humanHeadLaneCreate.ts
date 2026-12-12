import type {
  AutoMovieHumanSex,
  IAutoMovieGeometryError,
  IAutoMovieHumanHeadComposer,
  IAutoMovieHumanHeadInputs,
  IAutoMovieHumanHeadLane,
  IAutoMovieHumanHermiteCurve,
  IAutoMovieHumanNeckSource,
  IAutoMovieLoftSectionFrame,
  IAutoMovieResult,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { humanHeadComposerCompose } from "../head-composer/humanHeadComposerCompose";
import { humanHeadTreeOf } from "../head-tree/humanHeadTreeOf";
import { humanHeadLanePrepare } from "./humanHeadLanePrepare";

/**
 * The head lane of a person.
 *
 * @param inputs The head construction's inputs
 *   (`AutoMovieHumanBodyLaw.headInputs`).
 * @param sex The person's sex.
 * @param neck The pure generating source shared with the transitional trunk
 *   adapter; its bottom mean locates the head mass's internal overlap.
 * @returns The subtree and its fold.
 * @evidence contracts/common.md#principled-implementation Consumes the analytic neck layout, applies the same published tragion, ear-top and face-fullness laws as the debug consumers, and seats globes on the orbit cutters' profile/recess definition.
 * @evidence contracts/common.md#clear-and-simple-design Returns the head tree together with the small records needed by actual body, skeleton and appearance consumers.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Each eye and ear reads its own dimensions. The measured old-to-new eye displacement is a deliberate definition change, not an output-preserving optimization.
 * @evidence contracts/common.md#meaningful-documentation Names the consumed input context and records, their calibration units and the pending eye-part boundary.
 * @evidence contracts/performance.md#efficient-algorithms Builds one layout and one set of bare view lofts; the body's engine realization remains the single composed skin.
 * @evidence contracts/performance.md#reuse-equivalent-work One plan and one seat supply both globe records and attachment readers without rebuilding an old head.
 * @evidence contracts/performance.md#bound-retention-and-release-resources The returned source intentionally retains actual millimetre parts, invocation map and raw lofts; these and the tree, lip curve and canonical records share the caller's definition lifetime.
 */
export function humanHeadLaneCreate(
  inputs: IAutoMovieHumanHeadInputs,
  sex: AutoMovieHumanSex,
  neck: IAutoMovieHumanNeckSource.IOutput,
  prepared?: IAutoMovieHumanHeadLane.IPrepared,
): IAutoMovieResult<IAutoMovieHumanHeadLane.IOutput, IAutoMovieGeometryError, null> {
  const admitted: ReturnType<typeof humanHeadLanePrepare> = prepared === undefined
    ? humanHeadLanePrepare(inputs, sex, neck)
    : { success: true, value: prepared };
  if (!admitted.success) return admitted;
  const canonical = admitted.value;
  const composition = humanHeadComposerCompose(
      canonical.source.closed().tape.plan,
      inputs.head.earPair,
      neck.bottom[1],
      canonical.places,
      canonical.source,
      canonical.originals(),
    );
  if (!composition.success) return composition;
  const composed = composition.value;
  const value: IAutoMovieHumanHeadLane.IOutput = {
    root: humanHeadTreeOf(composed).root,
    source: composed,
    face: canonical.face,
    search: canonical.search,
    radius: canonical.radius,
    cap: canonical.cap,
    vermilion: vermilion(composed),
    eyes: canonical.eyes,
    landmarks: canonical.landmarks,
    stature: canonical.stature,
    skeleton: canonical.skeleton,
  };
  return { success: true, value };
}

/**
 * The colour border reads the upper source's front-positive knot points from
 * one corner to the other, then the lower's front-negative points back. The
 * appearance Hermite spans use neighbouring chord differences; this
 * approximation is not the engine source's exact continuous curve. Empty when
 * either source lip is missing.
 */
function vermilion(
  composed: IAutoMovieHumanHeadComposer.IOutput,
): IAutoMovieHumanHermiteCurve {
  const out: IAutoMovieHumanHermiteCurve = {
    name: "vermilion",
    chain: "head.mass",
    closed: true,
    spans: [],
  };
  function lip(
    name: string,
  ): IAutoMovieHumanHeadComposer.IPlaced | undefined {
    return composed.parts.find(
      (p: IAutoMovieHumanHeadComposer.IPlaced): boolean =>
        p.feature.part.name === name,
    );
  }
  const upper: IAutoMovieHumanHeadComposer.IPlaced | undefined =
    lip("lip.upper");
  const lower: IAutoMovieHumanHeadComposer.IPlaced | undefined =
    lip("lip.lower");
  if (upper === undefined || lower === undefined) return out;
  function half(
    placed: IAutoMovieHumanHeadComposer.IPlaced,
    upper: boolean,
  ): [number, number, number][] {
    const part: IAutoMovieViewPart = placed.feature.part;
    return (upper ? part.front.positive : part.front.negative).knots.map(
      (k: IAutoMovieViewPart.IKnot): [number, number, number] => {
        const frame: IAutoMovieLoftSectionFrame = part.axis.at(k.station);
        return [
          frame.origin[0] + k.value * frame.u[0],
          frame.origin[1] + k.value * frame.u[1],
          frame.origin[2] + k.value * frame.u[2],
        ];
      },
    );
  }
  const points: [number, number, number][] = [
    ...half(upper, true),
    ...half(lower, false).reverse().slice(1, -1),
  ];
  const n: number = points.length;
  function chord(i: number, j: number): number {
    return Math.hypot(
      points[j]![0] - points[i]![0],
      points[j]![1] - points[i]![1],
      points[j]![2] - points[i]![2],
    );
  }
  function slope(i: number): [number, number, number] {
    const p: [number, number, number] = points[(i - 1 + n) % n]!;
    const q: [number, number, number] = points[(i + 1) % n]!;
    const l: number = Math.max(1e-9, chord((i - 1 + n) % n, (i + 1) % n));
    return [(q[0] - p[0]) / l, (q[1] - p[1]) / l, (q[2] - p[2]) / l];
  }
  for (let i: number = 0; i < n; i++) {
    const j: number = (i + 1) % n;
    out.spans.push({
      address: `vermilion.${i}`,
      interval: Math.max(1e-6, chord(i, j)),
      start: points[i]!,
      end: points[j]!,
      startDerivative: slope(i),
      endDerivative: slope(j),
    });
  }
  return out;
}

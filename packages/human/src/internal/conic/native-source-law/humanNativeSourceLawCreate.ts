import {
  AutoMovieEngineViewOutline,
  AutoMovieEngineViewOutlineRead,
} from "@automovie/engine";
import type {
  AutoMovieVector2Tuple,
  IAutoMovieLoftRelief,
  IAutoMovieViewAxis,
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
  IAutoMovieViewPartTop,
} from "@automovie/interface";

import type { AutoMovieHumanNativeScaleProfile } from "../../../generation/AutoMovieHumanNativeScaleProfile";
import { humanNativeScaleProfileConstant } from "../../shape-curves/native-scale-profile/humanNativeScaleProfileConstant";
import { humanNativeSourceLawVarying } from "./humanNativeSourceLawVarying";
import { humanResultReason } from "../../result/humanResultReason";

/** Build an actual native source under the requested directional scale. */
export function humanNativeSourceLawCreate(
  original: IAutoMovieViewPart,
  axis: IAutoMovieViewAxis.IAxis,
  scale: AutoMovieVector2Tuple | AutoMovieHumanNativeScaleProfile.IScale,
  features: IAutoMovieLoftRelief[],
  centre?: AutoMovieHumanNativeScaleProfile.ICentre,
): IAutoMovieViewPart {
  if (!Array.isArray(scale) && scale.constant === null)
    return humanNativeSourceLawVarying(original, axis, scale, features, centre);
  const [a, b]: AutoMovieVector2Tuple = Array.isArray(scale)
    ? scale
    : scale.constant!;

  // A constant ratio about a centre line is still a station function, e(s)·(1 - c) + c·f(s), unless the ratio is exactly 1.
  if (centre !== undefined && !(a === 1 && b === 1))
    return humanNativeSourceLawVarying(
      original,
      axis,
      Array.isArray(scale) ? humanNativeScaleProfileConstant(scale) : scale,
      features,
      centre,
    );
  if (a <= 0 || b <= 0)
    throw new Error("native root calipers require positive factors");
  function coordinate(
    source: IAutoMovieViewPart.IOutline,
    factor: number,
  ): IAutoMovieViewPart.IOutline {
    return factor === 1
      ? source
      : {
          ...source,
          knots: source.knots.map(
            (k: IAutoMovieViewPart.IKnot): IAutoMovieViewPart.IKnot => ({
              ...k,
              value: k.value * factor,
              ...(k.jet === undefined
                ? {}
                : {
                    jet: {
                      first:
                        k.jet.first === null ? null : k.jet.first * factor,
                      second:
                        k.jet.second === null ? null : k.jet.second * factor,
                    },
                  }),
            }),
          ),
          ...(source.range === undefined
            ? {}
            : {
                range: {
                  minimum:
                    source.range.minimum === null
                      ? null
                      : source.range.minimum * factor,
                  maximum:
                    source.range.maximum === null
                      ? null
                      : source.range.maximum * factor,
                },
              }),
        };
  }
  function angle(
    source: IAutoMovieViewPart.IOutline,
  ): IAutoMovieViewPart.IOutline {
    if (a === b) return source;
    const preparedResult: IAutoMovieViewOutline.IResult =
      AutoMovieEngineViewOutline.create(source);
    if (!preparedResult.success) throw new Error(humanResultReason(preparedResult));
    const prepared: IAutoMovieViewOutline.IOutline = preparedResult.value;
    const span: number = prepared.spline.xs.at(-1)! - prepared.spline.xs[0]!;
    function transform(theta: number): number {
      const raw: number = Math.atan2(b * Math.sin(theta), a * Math.cos(theta));
      return raw + 2 * Math.PI * Math.round((theta - raw) / (2 * Math.PI));
    }
    return {
      ...source,
      knots: source.knots.map(
        (k: IAutoMovieViewPart.IKnot): IAutoMovieViewPart.IKnot => {
          const readResult = AutoMovieEngineViewOutlineRead.at(prepared, k.station);
          if (!readResult.success) throw new Error(humanResultReason(readResult));
          const read = readResult.value;
          const theta: number = read.value;
          const [c, s] = [Math.cos(theta), Math.sin(theta)];
          const denominator: number = a * a * c * c + b * b * s * s;
          const first: number = (a * b) / denominator;
          const second: number =
            (2 * a * b * (a * a - b * b) * s * c) /
            (denominator * denominator);
          const value: number = transform(theta);
          const d1: number = first * read.parameterJet[0] * span;
          const d2: number =
            (second * read.parameterJet[0] ** 2 +
              first * read.parameterJet[1]) *
            span *
            span;
          if ([value, d1, d2].some((x: number): boolean => Math.abs(x) === Infinity))
            throw new Error("native transformed angle2 is not representable");
          return { ...k, value, jet: { first: d1, second: d2 } };
        },
      ),
      ...(source.range === undefined
        ? {}
        : {
            range: {
              minimum:
                source.range.minimum === null
                  ? null
                  : transform(source.range.minimum),
              maximum:
                source.range.maximum === null
                  ? null
                  : transform(source.range.maximum),
            },
          }),
    };
  }
  function quarters<T>(
    items: IAutoMovieViewPart.IQuarters<T>,
    map: (item: T, k: number) => T,
  ): IAutoMovieViewPart.IQuarters<T> {
    return items.map(map) as IAutoMovieViewPart.IQuarters<T>;
  }
  if (original.fullness.kind !== "top")
    throw new Error(
      "native F1 root controls require the actual complete top source",
    );
  const top: IAutoMovieViewPartTop = original.fullness;
  function split(
    part: IAutoMovieViewPart.ISplit,
  ): IAutoMovieViewPart.ISplit {
    return ({
      u: coordinate(part.u, a),
      v: coordinate(part.v, b),
      angle: angle(part.angle),
      shoulder: part.shoulder,
    });
  }
  return {
    ...original,
    axis,
    front: {
      positive: coordinate(original.front.positive, a),
      negative: coordinate(original.front.negative, a),
    },
    side: {
      positive: coordinate(original.side.positive, b),
      negative: coordinate(original.side.negative, b),
    },
    fullness: {
      ...top,
      ...(top.touch === undefined
        ? {}
        : {
            touch: quarters(top.touch, (item, q) =>
              coordinate(item, q % 2 === 0 ? b : a),
            ),
          }),
      ...(top.splits === undefined
        ? {}
        : { splits: quarters(top.splits, (item) => split(item)) }),
      ...(top.pieces === undefined
        ? {}
        : { pieces: quarters(top.pieces, (items) => items.map(split)) }),
    },
    ...(features.length === 0
      ? { reliefs: undefined }
      : { reliefs: features }),
  };
}

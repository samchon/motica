import {
  AutoMovieEngineLoftContract,
  AutoMovieEngineViewOutline,
  AutoMovieEngineViewOutlineRead,
  AutoMovieEngineViewParameter,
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
import { humanNativeScaleCentreApply } from "../../calibration/native-scale-centre/humanNativeScaleCentreApply";
import { readHumanNativeSourceEnds } from "../native-source-authority/readHumanNativeSourceEnds";
import type { IHumanNativeSourceLawJet3 } from "./IHumanNativeSourceLawJet3";
import type { IHumanNativeSourceLawKnotPlace } from "./IHumanNativeSourceLawKnotPlace";
import type { IHumanNativeSourceLawScaleJet } from "./IHumanNativeSourceLawScaleJet";
import type { IHumanNativeSourceLawVaryingJet } from "./IHumanNativeSourceLawVaryingJet";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * The source under a station-varying scale: every coordinate c(s)·f(s), every
 * tangent angle through the scaled tangent, every shoulder unchanged, with the
 * scale law's breaks added as knots.
 */
export function humanNativeSourceLawVarying(
  original: IAutoMovieViewPart,
  axis: IAutoMovieViewAxis.IAxis,
  scale: AutoMovieHumanNativeScaleProfile.IScale,
  features: IAutoMovieLoftRelief[],
  centre?: AutoMovieHumanNativeScaleProfile.ICentre,
  displacement?: AutoMovieHumanNativeScaleProfile.ICentre,
): IAutoMovieViewPart {
  if (original.fullness.kind !== "top")
    throw new Error(
      "native F1 root controls require the actual complete top source",
    );
  const top: IAutoMovieViewPartTop = original.fullness;
  if (centre !== undefined && top.touch === undefined)
    throw new Error(
      "a scaling centre needs the source's touch offsets: a guide moved off its axis line has nowhere to stand without them",
    );
  if (displacement !== undefined && top.touch === undefined)
    throw new Error("section translation needs the source's touch offsets");

  // A radial outline closes at the part's poles, and the engine reads it in the pole's root or angle parameter; the scaled knots are
  // read and written in that same parameter. Angles and shoulders are not radial and stay open.
  const radial: IAutoMovieViewOutline.IEnds = readHumanNativeSourceEnds(
    original,
  );

  // Without a centre the coordinate is c·f about the path point. With one it is e + c·(f - e), e the centre's coordinate along the
  // same chart direction with its jet in the same parameter (AutoMovieHumanNativeScaleCentre.apply).
  const coordinate =
    (k: 0 | 1) =>
    (
      [f, fx, fxx]: IHumanNativeSourceLawJet3,
      c: IHumanNativeSourceLawScaleJet,
      e: IHumanNativeSourceLawScaleJet | null,
      shift: IHumanNativeSourceLawScaleJet | null,
    ): IHumanNativeSourceLawJet3 => {
      const scaled: IHumanNativeSourceLawJet3 =
        e === null
          ? [
              c.value[k] * f,
              c.first[k] * f + c.value[k] * fx,
              c.second[k] * f + 2 * c.first[k] * fx + c.value[k] * fxx,
            ]
          : [
              ...humanNativeScaleCentreApply(
                [c.value[k], c.first[k], c.second[k]],
                [f, fx, fxx],
                [e.value[k], e.first[k], e.second[k]],
              ),
            ];
      return shift === null
        ? scaled
        : [
            scaled[0] + shift.value[k],
            scaled[1] + shift.first[k],
            scaled[2] + shift.second[k],
          ];
    };

  // T = atan2(v, u) with u = a cos θ and v = b sin θ; T' = (u v' - v u') / r² and
  // T'' = (u v'' - v u'') / r² - 2 (u u' + v v')(u v' - v u') / r⁴, r² = u² + v².
  function angle([t, tx, txx]: IHumanNativeSourceLawJet3, c: IHumanNativeSourceLawScaleJet): IHumanNativeSourceLawJet3 {
    const [a, b]: AutoMovieVector2Tuple = c.value;
    const [ax, bx]: AutoMovieVector2Tuple = c.first;
    const [axx, bxx]: AutoMovieVector2Tuple = c.second;
    const cos: number = Math.cos(t);
    const sin: number = Math.sin(t);
    const u: number = a * cos;
    const v: number = b * sin;
    const ux: number = ax * cos - a * sin * tx;
    const vx: number = bx * sin + b * cos * tx;
    const uxx: number =
      axx * cos - 2 * ax * sin * tx - a * cos * tx * tx - a * sin * txx;
    const vxx: number =
      bxx * sin + 2 * bx * cos * tx - b * sin * tx * tx + b * cos * txx;
    const r2: number = u * u + v * v;
    const turn: number = u * vx - v * ux;
    const raw: number = Math.atan2(v, u);
    return [
      raw + 2 * Math.PI * Math.round((t - raw) / (2 * Math.PI)),
      turn / r2,
      (u * vxx - v * uxx) / r2 - (2 * (u * ux + v * vx) * turn) / (r2 * r2),
    ];
  }
  const lineBreaks: readonly number[] = [
    ...scale.breaks,
    ...(centre?.breaks ?? []),
    ...(displacement?.breaks ?? []),
  ];
  function rebuild(
    source: IAutoMovieViewPart.IOutline,
    ends: IAutoMovieViewOutline.IEnds,
    law: (
      f: IHumanNativeSourceLawJet3,
      c: IHumanNativeSourceLawScaleJet,
      e: IHumanNativeSourceLawScaleJet | null,
      shift: IHumanNativeSourceLawScaleJet | null,
    ) => IHumanNativeSourceLawJet3,
  ): IAutoMovieViewPart.IOutline {
    if (source.range !== undefined)
      throw new Error(
        "a requested scalar range has no proven bound under a station-varying native scale",
      );
    const preparedResult: IAutoMovieViewOutline.IResult =
      AutoMovieEngineViewOutline.create(source, ends);
    if (!preparedResult.success) throw new Error(humanResultReason(preparedResult));
    const prepared: IAutoMovieViewOutline.IOutline = preparedResult.value;
    const span: number = prepared.spline.xs.at(-1)! - prepared.spline.xs[0]!;
    const [from, to]: readonly [number, number] = prepared.domain;
    const gap: number = AutoMovieEngineLoftContract.splineGap([from, to]);

    // Each break of the scale or of the centre line strictly inside the domain and clear of every knot (and of the breaks already
    // taken) by the engine's spline gap becomes a knot of its own.
    // Every knot's value is read again from the scaled law below, so a break
    // carries only its site and station.
    const breaks: IHumanNativeSourceLawKnotPlace[] = [];
    for (const s of lineBreaks)
      if (
        s - from >= gap &&
        to - s >= gap &&
        [...source.knots, ...breaks].every(
          (k: IHumanNativeSourceLawKnotPlace): boolean => Math.abs(k.station - s) >= gap,
        )
      )
        breaks.push({ site: "scale." + s, station: s });
    const knots: IAutoMovieViewPart.IKnot[] = [...source.knots, ...breaks]
      .sort((x: IHumanNativeSourceLawKnotPlace, y: IHumanNativeSourceLawKnotPlace): number => x.station - y.station)
      .map((knot: IHumanNativeSourceLawKnotPlace): IAutoMovieViewPart.IKnot => {
        const result = AutoMovieEngineViewOutlineRead.at(prepared, knot.station);
        const inverse: [number, number] | null =
          AutoMovieEngineViewParameter.inverseJet(prepared.parameter, knot.station);
        if (!result.success || inverse === null)
          throw new Error(
            "native scaled source parameter2 unavailable at " + knot.station,
          );
        const read = result.value;
        const [sx, sxx]: [number, number] = inverse;
        // A station jet in the outline's own parameter x: g_x = g' s_x and g_xx = g'' s_x^2 + g' s_xx.
        function own(g: AutoMovieHumanNativeScaleProfile.IJet): IHumanNativeSourceLawScaleJet {
          return ({
          value: g.value,
          first: [g.first[0] * sx, g.first[1] * sx],
          second: [
            g.second[0] * sx * sx + g.first[0] * sxx,
            g.second[1] * sx * sx + g.first[1] * sxx,
          ],
        });
        }
        const [value, first, second]: IHumanNativeSourceLawJet3 = law(
          [read.value, read.parameterJet[0], read.parameterJet[1]],
          own(scale.jet(knot.station)),
          centre === undefined ? null : own(centre.jet(knot.station)),
          displacement === undefined
            ? null
            : own(displacement.jet(knot.station)),
        );

        // A radial outline is 0 at its closing pole, so the scaled one must be too: e·(1 - c) there.
        if (
          (knot.station === ends.bottom || knot.station === ends.top) &&
          value !== 0
        )
          throw new Error(
            `a scaling centre must stand on the path, or its ratio be 1, at the closing pole ${knot.station}: the scaled radial coordinate reads ${value} there`,
          );
        const jet: IHumanNativeSourceLawVaryingJet = {
          first: first * span,
          second: second * span * span,
        };
        if ([value, jet.first, jet.second].some((x: number): boolean => Math.abs(x) === Infinity))
          throw new Error(
            "native scaled source2 is not representable at " + knot.station,
          );
        return { site: knot.site, station: knot.station, value, jet };
      });
    return { ...source, knots };
  }
  function split(
    part: IAutoMovieViewPart.ISplit,
  ): IAutoMovieViewPart.ISplit {
    return {
      u: rebuild(part.u, radial, coordinate(0)),
      v: rebuild(part.v, radial, coordinate(1)),
      angle: displacement === undefined
        ? rebuild(part.angle, {}, angle)
        : part.angle,
      shoulder: part.shoulder,
    };
  }
  return {
    ...original,
    axis,
    front: {
      positive: rebuild(original.front.positive, radial, coordinate(0)),
      negative: rebuild(original.front.negative, radial, coordinate(0)),
    },
    side: {
      positive: rebuild(original.side.positive, radial, coordinate(1)),
      negative: rebuild(original.side.negative, radial, coordinate(1)),
    },
    fullness: {
      ...top,
      ...(top.touch === undefined
        ? {}
        : {
            touch: top.touch.map((item, q) =>
              rebuild(item, radial, coordinate(q % 2 === 0 ? 1 : 0)),
            ) as IAutoMovieViewPart.IQuarters<IAutoMovieViewPart.IOutline>,
          }),
      ...(top.splits === undefined
        ? {}
        : {
            splits: top.splits.map(
              split,
            ) as IAutoMovieViewPart.IQuarters<IAutoMovieViewPart.ISplit>,
          }),
      ...(top.pieces === undefined
        ? {}
        : {
            pieces: top.pieces.map((items) =>
              items.map(split),
            ) as IAutoMovieViewPart.IQuarters<IAutoMovieViewPart.ISplit[]>,
          }),
    },
    ...(features.length === 0 ? { reliefs: undefined } : { reliefs: features }),
  };
}

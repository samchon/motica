import {
  AutoMovieEngineViewCurves,
  AutoMovieEngineViewOutline,
  AutoMovieEngineViewOutlineRead,
} from "@automovie/engine";
import type {
  IAutoMovieHumanNeckSource,
  IAutoMovieViewCurves,
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
} from "@automovie/interface";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Restrict the actual lower material before any loft, retaining its
 * parameter, all interior knots and both available scalar jets.
 */
export function humanNeckConstructionDefine(
  mass: IAutoMovieViewPart,
  placement: IAutoMovieHumanNeckSource.IOutput,
): IAutoMovieViewPart {
  const bottom: number = placement.bottom[1];
  const top: number = placement.head.backLevel;
  if (
    bottom >= top || bottom < mass.stations[0]! || top > mass.stations.at(-1)!
  )
    throw new Error(
      "Neck adapter needs an increasing regular interval inside the actual head source",
    );
  const source: IAutoMovieViewCurves.IResult =
    AutoMovieEngineViewCurves.create(mass);
  if (source.diagnostics.length !== 0)
    throw new Error(
      `Neck adapter source: ${JSON.stringify(source.diagnostics)}`,
    );
  if (mass.fullness.kind !== "shoulder")
    throw new Error(
      "Neck adapter requires the head mass's declared shoulder owner",
    );
  function interval(
    outline: IAutoMovieViewPart.IOutline,
    prepared: IAutoMovieViewOutline.IOutline,
  ): IAutoMovieViewPart.IOutline {
    function read(station: number): IAutoMovieViewOutline.IReading {
      const valueResult = AutoMovieEngineViewOutlineRead.at(prepared, station);
      if (!valueResult.success)
        throw new Error(`Neck interval source: ${humanResultReason(valueResult)}`);
      return valueResult.value;
    }
    const span: number = read(top).parameter - read(bottom).parameter;
    if (Math.abs(span) === Infinity || span <= 0)
      throw new Error(
        "Neck interval needs an increasing original parameter",
      );
    const knots: IAutoMovieViewPart.IKnot[] = [
      {
        site:
          prepared.knots.find(
            (k: IAutoMovieViewPart.IKnot): boolean => k.station === bottom,
          )?.site ?? "neck.adapter.bottom",
        station: bottom,
        value: 0,
      },
      ...prepared.knots.filter(
        (k: IAutoMovieViewPart.IKnot): boolean =>
          k.station > bottom && k.station < top,
      ),
      {
        site:
          prepared.knots.find(
            (k: IAutoMovieViewPart.IKnot): boolean => k.station === top,
          )?.site ?? "neck.adapter.top",
        station: top,
        value: 0,
      },
    ].map((k: IAutoMovieViewPart.IKnot): IAutoMovieViewPart.IKnot => {
      const value: IAutoMovieViewOutline.IReading = read(k.station);
      return {
        site: k.site,
        station: k.station,
        value: value.value,
        jet: {
          first: value.parameterJet[0] * span,
          second: value.parameterJet[1] * span * span,
        },
      };
    });
    return {
      ...outline,
      knots,
      ...(prepared.parameter === undefined
        ? {}
        : { parameter: prepared.parameter }),
    };
  }
  function edge(
    outline: IAutoMovieViewPart.IOutline,
    name: IAutoMovieViewCurves.ICurve["name"],
  ): IAutoMovieViewPart.IOutline {
    const prepared: IAutoMovieViewCurves.ICurve["outline"] =
      source.curves.find(
        (curve: IAutoMovieViewCurves.ICurve): boolean => curve.name === name,
      )!.outline;
    if (prepared === null)
      throw new Error(`Neck adapter has no original ${name}`);
    return interval(outline, prepared);
  }
  function fullness(
    outline: IAutoMovieViewPart.IOutline,
  ): IAutoMovieViewPart.IOutline {
    const preparedResult: IAutoMovieViewOutline.IResult =
      AutoMovieEngineViewOutline.create(outline);
    if (!preparedResult.success)
      throw new Error(`Neck interval fullness: ${humanResultReason(preparedResult)}`);
    const prepared: IAutoMovieViewOutline.IOutline = preparedResult.value;
    return interval(outline, prepared);
  }
  const originalDepartures:
    | IAutoMovieViewPart.IQuarters<IAutoMovieViewPart.IOutline>
    | undefined = mass.fullness.departures;
  const departures:
    | IAutoMovieViewPart.IQuarters<IAutoMovieViewPart.IOutline>
    | undefined =
    originalDepartures === undefined
      ? undefined
      : [
          fullness(originalDepartures[0]),
          fullness(originalDepartures[1]),
          fullness(originalDepartures[2]),
          fullness(originalDepartures[3]),
        ];
  const part: IAutoMovieViewPart = {
    name: "head",
    axis: mass.axis,
    order: placement.order,
    samples: placement.samples,
    stations: [
      bottom,
      ...mass.stations.filter(
        (station: number): boolean => station > bottom && station < top,
      ),
      top,
    ],
    front: {
      positive: edge(mass.front.positive, "front.positive"),
      negative: edge(mass.front.negative, "front.negative"),
    },
    side: {
      positive: edge(mass.side.positive, "side.positive"),
      negative: edge(mass.side.negative, "side.negative"),
    },
    fullness: {
      kind: "shoulder",
      shoulder: fullness(mass.fullness.shoulder),
      ...(departures === undefined ? {} : { departures }),
    },
  };
  return part;
}

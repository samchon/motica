import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPrehension,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanTimingAimed } from "../authored-motion-timing/prepareHumanTimingAimed";
import { preparePrehensionTransport } from "../prehension/preparePrehensionTransport";
import { readPrehensionCarryDuration } from "../prehension/readPrehensionCarryDuration";
import { readPrehensionDuration } from "../prehension/readPrehensionDuration";
import type { IPutDownRoute } from "./IPutDownRoute";
import type { IPutDownTravel } from "./IPutDownTravel";

/**
 * Time the loaded placement and the reverse of the empty-hand exit.
 */
export function preparePutDownTravel(
  context: IAutoMovieMotionHumanActionContext,
  entry: IAutoMovieRigidTransform,
  rest: IAutoMovieRigidTransform,
  home: IAutoMovieRigidTransform,
  setback: number,
  mouth?: IAutoMovieVector3,
  route?: IPutDownRoute,
): IPutDownTravel {
  function distance(a: IAutoMovieVector3, b: IAutoMovieVector3): number {
    return AutoMovieEngineVector3.length(AutoMovieEngineVector3.subtract(a, b));
  }
  function transport(
    from: IAutoMovieRigidTransform,
    to: IAutoMovieRigidTransform,
    duration: number,
    finalStretch: number,
  ): IAutoMovieMotionHumanPrehension.ITransport {
    return preparePrehensionTransport(
      from.position,
      to.position,
      { x: 0, y: -1, z: 0 },
      finalStretch,
      { from: from.rotation, to: to.rotation },
      duration,
    );
  }
  const nominal: ReturnType<typeof prepareHumanTimingAimed> =
    prepareHumanTimingAimed(0);
  const opening: IAutoMovieRigidTransform =
    mouth === undefined ? rest : { position: mouth, rotation: rest.rotation };
  if (route !== undefined) {
    function frame(offset: IAutoMovieVector3): IAutoMovieRigidTransform {
      return {
        position: AutoMovieEngineVector3.add(rest.position, offset),
        rotation: rest.rotation,
      };
    }
    const openings: readonly IAutoMovieRigidTransform[] = [
      ...route.approach.map(frame),
      opening,
      ...route.insertion.map(frame),
      rest,
    ];
    const first: IAutoMovieRigidTransform = openings[0]!;
    const along: IAutoMovieMotionHumanPrehension.ITransport[] = openings
      .slice(1)
      .map(
        (
          to: IAutoMovieRigidTransform,
          index: number,
        ): IAutoMovieMotionHumanPrehension.ITransport => {
          const from: IAutoMovieRigidTransform = openings[index]!;
          return transport(
            from,
            to,
            readPrehensionCarryDuration(distance(from.position, to.position)),
            0,
          );
        },
      );
    const approach: number = readPrehensionDuration(
      context.skill,
      context.random("place"),
      distance(entry.position, first.position),
      0,
    );
    const withdraw: number = nominal(distance(home.position, first.position));
    const stops: number[] = [approach];
    for (let i: number = 1; i < openings.length - 1; i++)
      stops.push(stops[i - 1]! + along[i - 1]!.duration);
    return {
      carry: joinRoute([transport(entry, first, approach, 0), ...along]),
      retreat: joinRoute([transport(home, first, withdraw, 0), ...along]),
      stops,
      aperture: stops[route.approach.length]!,
      free: { carry: approach, retreat: withdraw },
    };
  }

  const approach: number = readPrehensionDuration(
    context.skill,
    context.random("place"),
    distance(entry.position, opening.position),
    0,
  );
  const back: number = nominal(distance(home.position, opening.position));
  if (mouth === undefined)
    return {
      carry: transport(entry, rest, approach, setback),
      retreat: transport(home, rest, back, setback),
    };

  // An aligned hand enters and leaves along the same straight corridor.
  const insertion: IAutoMovieMotionHumanPrehension.ITransport = transport(
    opening,
    rest,
    readPrehensionCarryDuration(distance(mouth, rest.position)),
    0,
  );
  function join(
    first: IAutoMovieMotionHumanPrehension.ITransport,
  ): IAutoMovieMotionHumanPrehension.ITransport {
    return {
      duration: first.duration + insertion.duration,
      wrist: (t: number): IAutoMovieVector3 =>
        t < first.duration
          ? first.wrist(t)
          : insertion.wrist(t - first.duration),
      turn: (t: number): IAutoMovieRigidTransform["rotation"] =>
        t < first.duration ? first.turn(t) : insertion.turn(t - first.duration),
    };
  }
  return {
    carry: join(transport(entry, opening, approach, 0)),
    retreat: join(transport(home, opening, back, 0)),
    aperture: approach,
    free: { carry: approach, retreat: back },
  };
}

/**
 * Read the active minimum-jerk span on the local clock of the whole path.
 */
function joinRoute(
  spans: readonly IAutoMovieMotionHumanPrehension.ITransport[],
): IAutoMovieMotionHumanPrehension.ITransport {
  const duration: number = spans.reduce(
    (sum: number, span: IAutoMovieMotionHumanPrehension.ITransport): number =>
      sum + span.duration,
    0,
  );
  const last: IAutoMovieMotionHumanPrehension.ITransport =
    spans[spans.length - 1]!;
  function active(t: number): IActiveSpan {
    let local: number = t;
    for (const span of spans) {
      if (local < span.duration) return { span, local };
      local -= span.duration;
    }
    return { span: last, local: last.duration };
  }
  return {
    duration,
    wrist: (t: number): IAutoMovieVector3 => {
      const { span, local }: IActiveSpan = active(t);
      return span.wrist(local);
    },
    turn: (t: number): IAutoMovieRigidTransform["rotation"] => {
      const { span, local }: IActiveSpan = active(t);
      return span.turn(local);
    },
  };
}

/**
 * The route segment active at a path second and the second on its own clock.
 */
interface IActiveSpan {
  /**
   * The active segment.
   */
  span: IAutoMovieMotionHumanPrehension.ITransport;

  /**
   * Seconds since that segment began.
   */
  local: number;
}

import {
  AutoMovieEngineGravity,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanSkydive,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFrameForward } from "../../floor-support/crawl/humanFrameForward";
import { EXIT } from "./EXIT";
import { FLARE } from "./FLARE";
import { FORWARD } from "./FORWARD";
import type { IAt as ISkydivePathAt } from "./IAt";
import type { ICanopy as ISkydivePathCanopy } from "./ICanopy";
import type { IPath as ISkydivePathPath } from "./IPath";
import { OPEN } from "./OPEN";
import { SINK } from "./SINK";
import { TERMINAL } from "./TERMINAL";
import { TOUCH_FORWARD } from "./TOUCH_FORWARD";
import { TOUCH_SINK } from "./TOUCH_SINK";
import { prepareArc as skydivePathPrepareArc } from "./prepareArc";
import { prepareCanopy as skydivePathPrepareCanopy } from "./prepareCanopy";
import { prepareEased as skydivePathPrepareEased } from "./prepareEased";
import { refusal as skydivePathRefusal } from "./refusal";

/*
 * A parachute jump's hips path, closed form phase by phase: the freefall falls
 * with quadratic drag toward `TERMINAL` (`v = vt tanh(g t / vt)`, `drop = vt^2
 * / g ln cosh(g t / vt)`) gliding at the exit and track speed along a heading
 * turning at the freefall rate; the opening eases the speeds to the canopy's
 * over `OPEN`; the canopy sinks and flies forward at constant speeds along a
 * heading the held toggles turn; the flare eases them to the touchdown speeds
 * from `FLARE` to the ground. An eased speed's distance is the minimum-jerk
 * share's integral, `2.5 u^4 - 3 u^5 + u^6`.
 */

/**
 * Prepare the path.
 * Parameter p: The jump.
 * Parameter hips: The hips at the exit, world metres.
 * Parameter yaw: The exit heading, degrees.
 * Parameter ground: The landing ground's height, world metres.
 * Returns: The path or the deployment or toggle finding that prevents it.
 */
export function prepare(
  p: IAutoMovieMotionHumanSkydive.IParams,
  hips: IAutoMovieVector3,
  yaw: number,
  ground: number,
): IAutoMovieResult<ISkydivePathPath, IAutoMovieMotionError, null> {
  const g: number = AutoMovieEngineGravity.STANDARD;
  const height: number = hips.y - ground;
  if (p.deploy <= 0 || height <= p.deploy)
    return skydivePathRefusal(
      "deploy",
      p.deploy,
      `the exit is ${height.toFixed(1)} m up, not above the ${p.deploy} m deployment`,
    );
  const fall: number = height - p.deploy;
  const deploy: number =
    (TERMINAL / g) * Math.acosh(Math.exp((fall * g) / (TERMINAL * TERMINAL)));
  const speed: number = TERMINAL * Math.tanh((g * deploy) / TERMINAL);
  const opening: number = (OPEN * (speed + SINK)) / 2;
  if (p.deploy < opening + FLARE)
    return skydivePathRefusal(
      "deploy",
      p.deploy,
      `a deployment at ${p.deploy} m leaves too little height: the canopy needs ${(opening + FLARE).toFixed(1)} m to open and slow the body before the flare`,
    );
  const open: number = deploy + OPEN;
  const flare: number = open + (p.deploy - opening - FLARE) / SINK;
  const flareTime: number = (2 * FLARE) / (SINK + TOUCH_SINK);
  const touchdown: number = flare + flareTime;
  const glide: number = EXIT + (p.track ?? 0);
  const spin: number = p.turn ?? 0;
  const toggles: readonly IAutoMovieMotionHumanSkydive.IToggle[] = [
    ...(p.toggles ?? []),
  ].sort(
    (
      a: IAutoMovieMotionHumanSkydive.IToggle,
      b: IAutoMovieMotionHumanSkydive.IToggle,
    ): number => a.time - b.time,
  );
  let previousEnd: number = 0;
  for (const [i, toggle] of toggles.entries()) {
    if (toggle.time < previousEnd || toggle.hold <= 0)
      return skydivePathRefusal(
        `toggles[${i}]`,
        toggle,
        "toggle pulls start after opening, last a while and do not overlap",
      );
    previousEnd = toggle.time + toggle.hold;
  }

  // The freefall's end, the opening's end and the canopy's arcs.
  const ffHeading: number = yaw + spin * deploy;
  const freefall: ReturnType<typeof skydivePathPrepareArc> = skydivePathPrepareArc(
    glide,
    yaw,
    spin,
  );
  const openedDirection: IAutoMovieVector3 = humanFrameForward(ffHeading);
  const ffEnd: IAutoMovieVector3 = AutoMovieEngineVector3.add(hips, {
    ...freefall(deploy),
    y: -fall,
  });
  const openForward: ReturnType<typeof skydivePathPrepareEased> = skydivePathPrepareEased(
    glide,
    FORWARD,
  );
  const openSink: ReturnType<typeof skydivePathPrepareEased> = skydivePathPrepareEased(
    speed,
    SINK,
  );
  const flareForward: ReturnType<typeof skydivePathPrepareEased> = skydivePathPrepareEased(
    FORWARD,
    TOUCH_FORWARD,
  );
  const flareSink: ReturnType<typeof skydivePathPrepareEased> = skydivePathPrepareEased(
    SINK,
    TOUCH_SINK,
  );
  const drag: number = (TERMINAL * TERMINAL) / g;
  const openEnd: IAutoMovieVector3 = AutoMovieEngineVector3.add(ffEnd, {
    ...AutoMovieEngineVector3.scale(openedDirection, OPEN * openForward(1)),
    y: -OPEN * openSink(1),
  });
  const canopyAt: ReturnType<typeof skydivePathPrepareCanopy> = skydivePathPrepareCanopy(
    ffHeading,
    flare - open,
    toggles,
  );
  const flareStart: ISkydivePathCanopy = canopyAt(flare - open);
  const flareOrigin: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    openEnd,
    flareStart.offset,
  );
  const flareDirection: IAutoMovieVector3 = humanFrameForward(
    flareStart.heading,
  );

  function at(t: number): ISkydivePathAt {
    // Read clamped to the flight.
    const within: number = Math.max(0, Math.min(touchdown, t));
    if (within < deploy) {
      const drop: number =
        drag * Math.log(Math.cosh((g * within) / TERMINAL));
      return {
        hips: AutoMovieEngineVector3.add(hips, {
          ...freefall(within),
          y: -drop,
        }),
        heading: yaw + spin * within,
        phase: "freefall",
        ratio: within / deploy,
      };
    }
    if (within < open) {
      const u: number = (within - deploy) / OPEN;
      return {
        hips: AutoMovieEngineVector3.add(ffEnd, {
          ...AutoMovieEngineVector3.scale(
            openedDirection,
            OPEN * openForward(u),
          ),
          y: -OPEN * openSink(u),
        }),
        heading: ffHeading,
        phase: "opening",
        ratio: u,
      };
    }
    if (within < flare) {
      const c: ISkydivePathCanopy = canopyAt(within - open);
      return {
        hips: AutoMovieEngineVector3.add(openEnd, c.offset),
        heading: c.heading,
        phase: "canopy",
        ratio: (within - open) / Math.max(1e-6, flare - open),
      };
    }
    const u: number = (within - flare) / flareTime;
    return {
      hips: AutoMovieEngineVector3.add(flareOrigin, {
        ...AutoMovieEngineVector3.scale(
          flareDirection,
          flareTime * flareForward(u),
        ),
        y: -flareTime * flareSink(u),
      }),
      heading: flareStart.heading,
      phase: "flare",
      ratio: u,
    };
  }
  return { success: true, value: {
    deploy,
    open,
    flare,
    touchdown,
    landing: AutoMovieEngineVector3.scale(flareDirection, TOUCH_FORWARD),
    at,
  } };
}

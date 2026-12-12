import type {
  IAutoMovieHumanSurfaceContext,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import { humanBodySurfaceReadCapHeight } from "../internal/body-surface/body-surface-read/humanBodySurfaceReadCapHeight";
import { humanBodySurfaceReadChain } from "../internal/body-surface/body-surface-read/humanBodySurfaceReadChain";
import { humanBodySurfaceReadCircular } from "../internal/body-surface/body-surface-read/humanBodySurfaceReadCircular";
import { humanBodySurfaceReadEndHeight } from "../internal/body-surface/body-surface-read/humanBodySurfaceReadEndHeight";
import { humanBodySurfaceReadForward } from "../internal/body-surface/body-surface-read/humanBodySurfaceReadForward";
import { humanBodySurfaceReadInterval } from "../internal/body-surface/body-surface-read/humanBodySurfaceReadInterval";
import { humanBodySurfaceReadRingVertices } from "../internal/body-surface/body-surface-read/humanBodySurfaceReadRingVertices";

/** The body surface's readers: a chain by name, a ring's vertices, an end's height and the interval and circular arithmetic of phases. */
export namespace AutoMovieHumanBodySurfaceRead {
  /** Calibration chain by name; a missing chain is a calibration defect. */
  export function chain(
    context: IAutoMovieHumanSurfaceContext,
    name: string,
  ): IAutoMovieLoftChain {
    return humanBodySurfaceReadChain(context, name);
  }

  /**
   * Group name `<chain>/<k>` of the band between two station heights: k is
   * the principal interval containing the band's middle height.
   */
  export function interval(
    target: IAutoMovieLoftChain,
    lower: number,
    upper: number,
  ): string {
    return humanBodySurfaceReadInterval(target, lower, upper);
  }

  /** Forward phase distance from a to b in `[0, 2pi)`. */
  export function forward(a: number, b: number): number {
    return humanBodySurfaceReadForward(a, b);
  }

  /** Shortest circular distance between two phases. */
  export function circular(a: number, b: number): number {
    return humanBodySurfaceReadCircular(a, b);
  }

  /** Height of a chain's bottom or top principal layer in mm. */
  export function endHeight(
    target: IAutoMovieLoftChain,
    end: "bottom" | "top",
  ): number {
    return humanBodySurfaceReadEndHeight(target, end);
  }

  /** Read a retained true tip through the public Point0 owner. Stale or clipped ownership propagates its original failure; no private source domain or guessed endpoint is used. */
  export function capHeight(
    target: IAutoMovieLoftChain,
    end: "bottom" | "top",
  ): number | null {
    return humanBodySurfaceReadCapHeight(target, end);
  }

  /**
   * Create ring vertices and record their loft coordinates.
   *
   * @returns The new vertex indices in phase order, or a refusal before either buffer grows.
   */
  export function ringVertices(
    context: IAutoMovieHumanSurfaceContext,
    target: IAutoMovieLoftChain,
    station: number,
    phases: readonly number[],
  ): ReturnType<typeof humanBodySurfaceReadRingVertices> {
    return humanBodySurfaceReadRingVertices(context, target, station, phases);
  }
}

import type {
  AutoMovieHumanSide,
  AutoMovieMotionHumanTargetGridBase,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanTarget,
  IAutoMovieMotionHumanTargetGrid,
  IAutoMovieMotionHumanTargetGridBaseSource,
  IAutoMovieMotionHumanTargetGridGrid,
  IAutoMovieMotionHumanTargetGridGridPlace,
} from "@automovie/interface";

import { HUMAN_TARGET_DEFAULTS } from "../reference-frames/HUMAN_TARGET_DEFAULTS";
import { HUMAN_TARGET_GRID_DISTANCES } from "./HUMAN_TARGET_GRID_DISTANCES";
import { HUMAN_TARGET_GRID_HEIGHTS } from "./HUMAN_TARGET_GRID_HEIGHTS";
import { HUMAN_TARGET_GRID_LATERALS } from "./HUMAN_TARGET_GRID_LATERALS";
import { HUMAN_TARGET_GRID_NUDGE } from "./HUMAN_TARGET_GRID_NUDGE";
import { prepareHumanTargetGridHeight } from "./prepareHumanTargetGridHeight";
import { HumanMotionBound } from "../human-refusal-diagnostics/HumanMotionBound";

/**
 * The share record a place resolves to on a body, for the acting side.
 * @param body The body.
 * @param side The acting hand, which the lateral names and a nudge's `out`
 * mirror by.
 * @returns The share record `fallback` and `resolve` take, of a place on any
 * rung.
 * When a nudge's component exceeds `NUDGE`, a between share
 * lies outside [0, 1] or joins two facings, or an explicit place has an
 * empty source.
 */
export function preparePlaceHumanTargetGrid(
  body: Pick<IAutoMovieMotionHumanBody, "measure">,
  side: AutoMovieHumanSide,
): (
  input: IAutoMovieMotionHumanTargetGrid.Place,
) => IAutoMovieMotionHumanTarget.IDefault {
  const named: (
    base: IAutoMovieMotionHumanTargetGridBaseSource,
  ) => IAutoMovieMotionHumanTarget.IDefault = prepareNamed(body, side);
  const nudged: ReturnType<typeof prepareNudged> = prepareNudged(body, side);
  return (
    input: IAutoMovieMotionHumanTargetGrid.Place,
  ): IAutoMovieMotionHumanTarget.IDefault => {
    const place: IAutoMovieMotionHumanTargetGrid.IPlaceSource =
      admitPlace(input);
    switch (place.type) {
      case "named":
      case "grid":
        return named(place);
      case "explicit":
        if (place.source.trim() === "")
          throw new Error("An explicit place states its source");
        return place.explicit;
      case "nudged": {
        const base: IAutoMovieMotionHumanTargetGridBaseSource = admitBase(
          place.at,
        );
        return nudged(named(base), place.nudge, base);
      }
      case "between": {
        HumanMotionBound.within(
          "between.share",
          place.share,
          0,
          1,
        );
        const a: IAutoMovieMotionHumanTarget.IDefault = named(
          admitBase(place.between[0]),
        );
        const b: IAutoMovieMotionHumanTarget.IDefault = named(
          admitBase(place.between[1]),
        );
        if (a.facing !== b.facing)
          throw new Error("A place between two facings has no facing");
        const mix: (from: number, to: number) => number = prepareMix(
          place.share,
        );
        const mixed: IAutoMovieMotionHumanTarget.IDefault = {
          height: mix(a.height, b.height),
          range: mix(a.range, b.range),
          lateral: mix(a.lateral ?? 0, b.lateral ?? 0),
          facing: a.facing,
        };
        return place.nudge === undefined
          ? mixed
          : nudged(mixed, place.nudge, undefined);
      }
    }
  };
}

/**
 * The mix of two numbers by a weight.
 */
function prepareMix(weight: number): (from: number, to: number) => number {
  return (from: number, to: number): number => from + (to - from) * weight;
}

/**
 * The tagged source of a place. A place name or a plain grid is the base
 * shorthand, and untagged adjustments and explicit records predate the tag;
 * the type gives each saved form the others' fields as `never`, so its own
 * field tells them apart.
 */
function admitPlace(
  input: IAutoMovieMotionHumanTargetGrid.Place,
): IAutoMovieMotionHumanTargetGrid.IPlaceSource {
  if (typeof input === "string") return { type: "named", name: input };
  if (input.type !== undefined) return input;
  if (input.explicit !== undefined)
    return { type: "explicit", explicit: input.explicit, source: input.source };
  if (input.at !== undefined)
    return { type: "nudged", at: input.at, nudge: input.nudge };
  if (input.between !== undefined)
    return {
      type: "between",
      between: input.between,
      share: input.share,
      ...(input.nudge === undefined ? {} : { nudge: input.nudge }),
    };
  return gridOf(input);
}

/**
 * The tagged base a nudged or blended place starts from: a place name is the
 * named shorthand and an untagged grid predates the grid tag.
 */
function admitBase(
  input: AutoMovieMotionHumanTargetGridBase,
): IAutoMovieMotionHumanTargetGridBaseSource {
  if (typeof input === "string") return { type: "named", name: input };
  return input.type === undefined ? gridOf(input) : input;
}

/**
 * An untagged grid under its tag.
 */
function gridOf(
  grid: IAutoMovieMotionHumanTargetGridGrid,
): IAutoMovieMotionHumanTargetGridGridPlace {
  return {
    type: "grid",
    height: grid.height,
    lateral: grid.lateral,
    distance: grid.distance,
    ...(grid.facing === undefined ? {} : { facing: grid.facing }),
  };
}

/**
 * The share record of a whole place name or of three grid names, the lateral
 * mirrored by the side.
 */
function prepareNamed(
  body: Pick<IAutoMovieMotionHumanBody, "measure">,
  side: AutoMovieHumanSide,
): (
  base: IAutoMovieMotionHumanTargetGridBaseSource,
) => IAutoMovieMotionHumanTarget.IDefault {
  const height: ReturnType<typeof prepareHumanTargetGridHeight> =
    prepareHumanTargetGridHeight(body);
  const outward: number = side === "left" ? 1 : -1;
  return (
    base: IAutoMovieMotionHumanTargetGridBaseSource,
  ): IAutoMovieMotionHumanTarget.IDefault =>
    base.type === "named"
      ? HUMAN_TARGET_DEFAULTS[base.name]
      : {
          height: height(base.height),
          range: HUMAN_TARGET_GRID_DISTANCES[base.distance],
          lateral: outward * HUMAN_TARGET_GRID_LATERALS[base.lateral],
          facing: base.facing ?? "performer",
        };
}

/**
 * A share record moved by a nudge, each component converted from arm lengths to
 * its axis's unit; a component past the bound throws and names the neighbouring
 * name of `base`, when it has one.
 */
function prepareNudged(
  body: Pick<IAutoMovieMotionHumanBody, "measure">,
  side: AutoMovieHumanSide,
): (
  record: IAutoMovieMotionHumanTarget.IDefault,
  nudge: IAutoMovieMotionHumanTargetGrid.INudge,
  base: IAutoMovieMotionHumanTargetGridBaseSource | undefined,
) => IAutoMovieMotionHumanTarget.IDefault {
  const { upperArm, forearm, stature, shoulderHalfWidth } = body.measure;
  const arm: number = upperArm + forearm;
  const outward: number = side === "left" ? 1 : -1;
  return (
    record: IAutoMovieMotionHumanTarget.IDefault,
    nudge: IAutoMovieMotionHumanTargetGrid.INudge,
    base: IAutoMovieMotionHumanTargetGridBaseSource | undefined,
  ): IAutoMovieMotionHumanTarget.IDefault => {
    const grid: IAutoMovieMotionHumanTargetGridGridPlace | undefined =
      base?.type === "grid" ? base : undefined;
    const up: number = admitNudge("up", nudge.up, grid?.height, HEIGHTS);
    const forward: number = admitNudge(
      "forward",
      nudge.forward,
      grid?.distance,
      DISTANCES,
    );
    const out: number = admitNudge("out", nudge.out, grid?.lateral, LATERALS);
    return {
      height: record.height + (up * arm) / stature,
      range: record.range + forward,
      lateral:
        (record.lateral ?? 0) + (outward * out * arm) / shoulderHalfWidth,
      facing: record.facing,
    };
  };
}

/**
 * A nudge's component along an axis, whose names are given in order, refused
 * past the bound with the name beside the place's own.
 */
function admitNudge(
  axis: "out" | "up" | "forward",
  given: number | undefined,
  name: string | undefined,
  names: readonly string[],
): number {
  const value: number = given ?? 0;
  if (Math.abs(value) > HUMAN_TARGET_GRID_NUDGE) {
    const next: string | undefined =
      name === undefined
        ? undefined
        : names[names.indexOf(name) + (value > 0 ? 1 : -1)];
    throw new Error(
      `A nudge of ${value} ${axis} exceeds ${HUMAN_TARGET_GRID_NUDGE} arm lengths; ${
        next === undefined
          ? "state the place by nearer names"
          : `use the name ${next}`
      }`,
    );
  }
  return value;
}

/**
 * The names of heights, in order.
 */
const HEIGHTS: readonly string[] = HUMAN_TARGET_GRID_HEIGHTS;

/**
 * The names of laterals, in order.
 */
const LATERALS: readonly string[] = Object.keys(HUMAN_TARGET_GRID_LATERALS);

/**
 * The names of distances, in order.
 */
const DISTANCES: readonly string[] = Object.keys(HUMAN_TARGET_GRID_DISTANCES);

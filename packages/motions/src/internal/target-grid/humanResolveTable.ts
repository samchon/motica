import type {
  AutoMovieMotionHumanRangeLevel,
  IAutoMovieMotionHumanBend,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanResolve,
  IAutoMovieMotionHumanTarget,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import { HUMAN_RANGE_MOTIONS } from "../reach-range/HUMAN_RANGE_MOTIONS";
import { prepareHumanRangeLimit } from "../reach-range/prepareHumanRangeLimit";
import { HUMAN_TARGET_DEFAULTS } from "../reference-frames/HUMAN_TARGET_DEFAULTS";
import { HUMAN_RANGE_LEVELS } from "../seeded-variation/HUMAN_RANGE_LEVELS";
import { HUMAN_TARGET_GRID_DISTANCES } from "./HUMAN_TARGET_GRID_DISTANCES";
import { HUMAN_TARGET_GRID_HEIGHTS } from "./HUMAN_TARGET_GRID_HEIGHTS";
import { HUMAN_TARGET_GRID_LATERALS } from "./HUMAN_TARGET_GRID_LATERALS";
import { BONES } from "./human-resolve-table/BONES";
import { humanResolveBend } from "./human-resolve-table/humanResolveBend";
import { placeHumanResolve } from "./human-resolve-table/placeHumanResolve";
import { prepareHumanTargetGridHeight } from "./prepareHumanTargetGridHeight";

/*
 * What an authoring spec is on a body: a place in shares and in metres, an
 * elbow preset in shares and in metres, an amount as a share and in degrees,
 * the inverse from metres to shares, and a table of every name across a set of
 * bodies.
 *
 * A law is written in names and shares, and a correction is asked for in
 * centimetres ("3 cm further forward"). This owner shows both sides, so an
 * author reads what a spec is on a body before a capture and turns a requested
 * distance into the nudge that states it. Metres are in the performer's floor
 * frame: the origin on the floor under the root, `x` to the performer's left,
 * `y` up, `z` forward.
 */

/**
 * Every name on a set of bodies, as text: one row per whole place, height,
 * lateral, distance and elbow preset with one column per body, then one row
 * per joint motion with one column per level.
 * @param bodies The bodies, in column order.
 * @returns The table, lines joined by a line feed; lengths in metres to three
 * decimals, angles in degrees to two.
 */
export function humanResolveTable(
  bodies: readonly IAutoMovieMotionHumanResolve.IBody[],
): string {
  function row(
    label: string,
    cell: (body: Pick<IAutoMovieMotionHumanBody, "measure">) => string,
  ): string {
    return [
      label,
      ...bodies.map((b: IAutoMovieMotionHumanResolve.IBody): string =>
        cell(b.body),
      ),
    ].join("\t");
  }
  function f(value: number): string {
    return value.toFixed(3);
  }
  function point(v: IAutoMovieVector3): string {
    return `${f(v.x)},${f(v.y)},${f(v.z)}`;
  }
  const levels: AutoMovieMotionHumanRangeLevel[] = Object.keys(
    HUMAN_RANGE_LEVELS,
  ) as AutoMovieMotionHumanRangeLevel[];
  return [
    [
      "name",
      ...bodies.map(
        (b: IAutoMovieMotionHumanResolve.IBody): string => b.name,
      ),
    ].join("\t"),
    ...(
      Object.keys(HUMAN_TARGET_DEFAULTS) as IAutoMovieMotionHumanTarget.Name[]
    ).map((name): string =>
      row(`place ${name} (x,y,z m)`, (body): string =>
        point(placeHumanResolve(body, "left", name).metres),
      ),
    ),
    ...HUMAN_TARGET_GRID_HEIGHTS.map((name): string =>
      row(`height ${name} (share / m)`, (body): string => {
        const share: number = prepareHumanTargetGridHeight(body)(name);
        return `${f(share)} / ${f(share * body.measure.stature)}`;
      }),
    ),
    ...Object.entries(HUMAN_TARGET_GRID_LATERALS).map(
      ([name, lateral]): string =>
        row(
          `lateral ${name} (share / m)`,
          (body): string =>
            `${f(lateral)} / ${f(lateral * body.measure.shoulderHalfWidth)}`,
        ),
    ),
    ...Object.entries(HUMAN_TARGET_GRID_DISTANCES).map(
      ([name, distance]): string =>
        row(
          `distance ${name} (share / m)`,
          (body): string =>
            `${f(distance)} / ${f(
              distance * (body.measure.upperArm + body.measure.forearm),
            )}`,
        ),
    ),
    ...(
      Object.keys(
        AutoMovieMotionHumanBend.ARM,
      ) as IAutoMovieMotionHumanBend.Arm[]
    ).map((name): string =>
      row(`bend ${name} (out,up,forward m)`, (body): string =>
        point(humanResolveBend(body, { type: "preset", name }).metres),
      ),
    ),
    "",
    ["level (degrees)", ...levels].join("\t"),
    ...BONES.flatMap((bone): string[] => {
      const limit: ReturnType<typeof prepareHumanRangeLimit> =
        prepareHumanRangeLimit(bone);
      return HUMAN_RANGE_MOTIONS.flatMap((motion): string[] => {
        const end: number | null = limit(motion);
        if (end === null) return [];
        return [[
          `${bone} ${motion}`,
          ...levels.map((level: AutoMovieMotionHumanRangeLevel): string =>
            (HUMAN_RANGE_LEVELS[level] * end).toFixed(2),
          ),
        ].join("\t")];
      });
    }),
  ].join("\n");
}

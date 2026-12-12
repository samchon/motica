import type {
  IAutoMovieCollisionError,
  IAutoMovieClosestSegmentPoints,
  IAutoMovieSweptCapsuleCollision,
} from "@automovie/interface";

import { closestPointsBetweenSegments } from "../segment-geometry/segmentDistanceOperations/closestPointsBetweenSegments";
import type { ISweepCell } from "./ISweepCell";
import type { ISweepSample } from "./ISweepSample";
import type { IWitness } from "./IWitness";
import { admissible } from "./admissible";
import { blend } from "./blend";
import { deferSweptCapsulePrecision } from "./deferSweptCapsulePrecision";
import { down } from "./down";
import { measureWitness } from "./measureWitness";
import { sample } from "./sample";
import { squaredBoxGap } from "./squaredBoxGap";
import { up } from "./up";

/**
 * Find a sampled depth violation or prove clearance for a certified affine
 * capsule pair, with explicit work and numerical limits.
 *
 * The swept centreline bounds use both endpoints at each end of a cell. Every
 * point of an affine moving segment is a convex combination of those four
 * inputs. Separation of the resulting axis-aligned boxes supplies a lower
 * distance bound. Each ambiguous cell can contribute a sampled witness and
 * split into two cells.
 */
export function measureSweptCapsuleCollision(
  props: IAutoMovieSweptCapsuleCollision.IProps,
): IAutoMovieSweptCapsuleCollision.IResult {
  if (
    props.endSeconds <= props.startSeconds ||
    props.maxPenetration < 0 ||
    props.maxIntervals < 0
  )
    throw new Error("Invalid swept collision clock or work limit");

  const { first, second } = props;
  if (first === null || second === null)
    return {
      success: false,
      value: { type: "deferred", reason: "unsupported-motion", compared: 0 },
      errors: (["first", "second"] as const)
        .filter((span): boolean => props[span] === null)
        .map((span): IAutoMovieCollisionError => ({
          domain: "collision",
          kind: "unsupported-motion",
          severity: "error",
          path: `$input.${span}`,
          value: null,
          expected: "A capsule with certified affine motion throughout the interval",
          reason: `The source cannot certify the ${span} capsule's motion.`,
          fix: "Supply an affine capsule span or retain incomplete coverage.",
        })),
    };
  if (!admissible(first) || !admissible(second))
    throw new Error("Invalid affine collision capsule");

  const basis: "displayed" | "proxy" =
    first.basis === "displayed" && second.basis === "displayed"
      ? "displayed"
      : "proxy";
  const radius: number = first.radius + second.radius;

  const upper: number = up(up(radius) - props.maxPenetration);
  const lower: number = Math.max(0, down(down(radius) - props.maxPenetration));
  if (upper <= 0)
    return { success: true, value: { type: "clear", basis, compared: 0 } };
  const upperSquared: number = up(upper * upper);
  const firstShare: number = first.radius / radius;

  const cells: ISweepCell[] = [
    {
      start: sample(first, second, 0),
      end: sample(first, second, 1),
    },
  ];
  let compared: number = 0;
  for (let index: number = 0; index < cells.length; ++index) {
    if (compared === props.maxIntervals)
      return {
        success: false,
        value: { type: "deferred", reason: "budget", compared },
        errors: [
          {
            domain: "collision",
            kind: "budget",
            severity: "error",
            path: "$input.maxIntervals",
            value: props.maxIntervals,
            expected: "Enough intervals to establish clearance or sample a violation",
            reason: "The sweep used its interval budget before establishing coverage.",
            fix: "Allow more intervals for this sweep.",
          },
        ],
      };

    const cell: ISweepCell = cells[index]!;
    ++compared;
    if (squaredBoxGap(cell) > upperSquared) continue;

    const fraction: number = (cell.start.at + cell.end.at) / 2;
    const startSeconds: number = blend(
      props.startSeconds,
      props.endSeconds,
      cell.start.at,
    );
    const endSeconds: number = blend(
      props.startSeconds,
      props.endSeconds,
      cell.end.at,
    );
    const seconds: number = blend(
      props.startSeconds,
      props.endSeconds,
      fraction,
    );
    if (seconds <= startSeconds || seconds >= endSeconds)
      return deferSweptCapsulePrecision(compared, startSeconds, endSeconds);

    const middle: ISweepSample = sample(first, second, fraction);
    let witness: IWitness | null;
    try {
      const nearest: IAutoMovieClosestSegmentPoints =
        closestPointsBetweenSegments(
          middle.first[0].value,
          middle.first[1].value,
          middle.second[0].value,
          middle.second[1].value,
        );
      witness = measureWitness(middle, nearest, lower, radius, firstShare);
    } catch (_error) {
      return deferSweptCapsulePrecision(compared, startSeconds, endSeconds);
    }

    if (witness !== null)
      return {
        success: true,
        value: {
          type: basis === "displayed" ? "confirmed" : "proxy",
          seconds,
          startSeconds,
          endSeconds,
          ...witness,
          compared,
        },
      };

    cells.push(
      { start: cell.start, end: middle },
      { start: middle, end: cell.end },
    );
  }
  return { success: true, value: { type: "clear", basis, compared } };
}

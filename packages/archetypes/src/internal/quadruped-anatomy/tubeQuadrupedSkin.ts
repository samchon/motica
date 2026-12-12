import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { IQuadrupedSkinMesh } from "./IQuadrupedSkinMesh";
import type { IQuadrupedSkinStation } from "./IQuadrupedSkinStation";
import type { IQuadrupedSkinTube } from "./IQuadrupedSkinTube";
import { QUADRUPED_BARREL_LATITUDES } from "./QUADRUPED_BARREL_LATITUDES";

/**
 * Write one closed tube into a quadruped skin: a ring of vertices round each
 * section, quads between consecutive rings and a cap at each end, every
 * triangle wound outward. A dome closes an end as the barrel's hull does
 * (`pointsQuadrupedBarrel`): rings shrinking by the cosine of their latitude
 * up to a pole the dome's depth beyond the section. A flat cap is a disc on a
 * ring of its own, so its rim stays sharp, as a hoof's sole meets its wall.
 * Each section lies square to the tube's axis, except at a bend, where it lies
 * on the bisecting plane and is stretched across the bend to meet both
 * straight runs' surfaces (the mitre). A section with an explicit normal
 * keeps its ellipse in that plane. Every vertex takes its section's
 * influences, padded to four.
 *
 * @param mesh The skin's buffers, extended in place.
 * @param tube The tube.
 * @throws {RangeError} For a tube of fewer than two sections, a section with
 *   more than four influences, or an axis that turns straight back, a
 *   producer's defect.
 */
export function tubeQuadrupedSkin(
  mesh: IQuadrupedSkinMesh,
  tube: IQuadrupedSkinTube,
): void {
  const { stations, sides } = tube;
  if (stations.length < 2)
    throw new RangeError("A skin tube runs through at least two sections");
  const last: number = stations.length - 1;
  for (const station of stations)
    if (station.influences.length > 4)
      throw new RangeError("A skin vertex follows at most four joints");
  const frames: readonly IFrame[] = stations.map(
    (_station: IQuadrupedSkinStation, i: number): IFrame => frame(i),
  );

  // The rings from the start pole to the end pole, joined in order.
  const sequence: number[][] = [];
  if (tube.start > 0)
    for (let k: number = QUADRUPED_BARREL_LATITUDES - 1; k >= 1; k--)
      sequence.push(ring(0, k, -tube.start));
  for (let i: number = 0; i <= last; i++) sequence.push(ring(i, 0, 0));
  if (tube.end > 0)
    for (let k: number = 1; k < QUADRUPED_BARREL_LATITUDES; k++)
      sequence.push(ring(last, k, tube.end));
  for (let s: number = 0; s + 1 < sequence.length; s++)
    band(sequence[s]!, sequence[s + 1]!);

  const opening: readonly number[] =
    tube.start > 0 ? sequence[0]! : ring(0, 0, 0);
  const startPole: number = vertex(
    AutoMovieEngineVector3.addScaled(
      stations[0]!.centre,
      frames[0]!.tangent,
      -tube.start,
    ),
    stations[0]!,
  );
  for (let j: number = 0; j < sides; j++)
    mesh.indices.push(startPole, opening[(j + 1) % sides]!, opening[j]!);
  const closing: readonly number[] =
    tube.end > 0 ? sequence[sequence.length - 1]! : ring(last, 0, 0);
  const endPole: number = vertex(
    AutoMovieEngineVector3.addScaled(
      stations[last]!.centre,
      frames[last]!.tangent,
      tube.end,
    ),
    stations[last]!,
  );
  for (let j: number = 0; j < sides; j++)
    mesh.indices.push(closing[j]!, closing[(j + 1) % sides]!, endPole);

  /**
   * A section's frame: its axis, its two semi-axis directions and, at a bend,
   * the direction across the bend and how far the mitre stretches along it.
   */
  function frame(i: number): IFrame {
    const { centre, normal }: IQuadrupedSkinStation = stations[i]!;
    const incoming: IAutoMovieVector3 | undefined =
      i > 0
        ? AutoMovieEngineVector3.normalize(
            AutoMovieEngineVector3.subtract(centre, stations[i - 1]!.centre),
          )
        : undefined;
    const outgoing: IAutoMovieVector3 | undefined =
      i < last
        ? AutoMovieEngineVector3.normalize(
            AutoMovieEngineVector3.subtract(stations[i + 1]!.centre, centre),
          )
        : undefined;
    // An end section lies square to its one run.
    const sum: IAutoMovieVector3 | undefined =
      incoming !== undefined && outgoing !== undefined
        ? AutoMovieEngineVector3.add(incoming, outgoing)
        : (incoming ?? outgoing);
    if (sum === undefined || AutoMovieEngineVector3.length(sum) < 1e-9)
      throw new RangeError("A skin tube's axis cannot turn straight back");
    const tangent: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      normal ?? sum,
    );
    const across: IAutoMovieVector3 = square(tangent);
    const along: IAutoMovieVector3 = AutoMovieEngineVector3.cross(
      tangent,
      across,
    );
    if (normal !== undefined || incoming === undefined || outgoing === undefined)
      return { tangent, across, along, bend: undefined, stretch: 0 };
    const turn: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      outgoing,
      incoming,
    );
    const size: number = AutoMovieEngineVector3.length(turn);
    return size < 1e-12
      ? { tangent, across, along, bend: undefined, stretch: 0 }
      : {
          tangent,
          across,
          along,
          bend: AutoMovieEngineVector3.scale(turn, 1 / size),
          // The bisecting plane cuts each run's surface farther out across
          // the bend by the secant of half the turn.
          stretch: 1 / AutoMovieEngineVector3.dot(incoming, tangent) - 1,
        };
  }

  /**
   * A ring of `sides` vertices on a section, or on a dome's latitude `k`
   * beyond it by the dome's signed depth.
   */
  function ring(i: number, k: number, depth: number): number[] {
    const station: IQuadrupedSkinStation = stations[i]!;
    const at: IFrame = frames[i]!;
    const latitude: number = (k * Math.PI) / (2 * QUADRUPED_BARREL_LATITUDES);
    const shrink: number = Math.cos(latitude);
    const centre: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
      station.centre,
      at.tangent,
      depth * Math.sin(latitude),
    );
    return Array.from({ length: sides }, (_: unknown, j: number): number => {
      const angle: number = (2 * Math.PI * j) / sides;
      let offset: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        AutoMovieEngineVector3.scale(
          at.across,
          station.across * shrink * Math.cos(angle),
        ),
        AutoMovieEngineVector3.scale(
          at.along,
          station.along * shrink * Math.sin(angle),
        ),
      );
      if (at.bend !== undefined)
        offset = AutoMovieEngineVector3.addScaled(
          offset,
          at.bend,
          at.stretch * AutoMovieEngineVector3.dot(offset, at.bend),
        );
      return vertex(AutoMovieEngineVector3.add(centre, offset), station);
    });
  }

  /** Join two consecutive rings with outward quads. */
  function band(from: readonly number[], to: readonly number[]): void {
    for (let j: number = 0; j < sides; j++) {
      const next: number = (j + 1) % sides;
      mesh.indices.push(from[j]!, from[next]!, to[j]!);
      mesh.indices.push(from[next]!, to[next]!, to[j]!);
    }
  }

  /** Append one vertex with its section's influences. */
  function vertex(at: IAutoMovieVector3, station: IQuadrupedSkinStation): number {
    const index: number = mesh.positions.length / 3;
    mesh.positions.push(at.x, at.y, at.z);
    for (let k: number = 0; k < 4; k++) {
      const influence: readonly [number, number] | undefined =
        station.influences[k];
      mesh.boneIndices.push(influence?.[0] ?? 0);
      mesh.weights.push(influence?.[1] ?? 0);
    }
    return index;
  }
}

/** A section's frame. */
interface IFrame {
  /** The tube's axis there, pointing from the first section to the last. */
  tangent: IAutoMovieVector3;

  /** The direction of the `across` semi-axis. */
  across: IAutoMovieVector3;

  /** The direction of the `along` semi-axis: the axis crossed with `across`. */
  along: IAutoMovieVector3;

  /** The unit direction across a bend, in its plane; none on a straight run. */
  bend: IAutoMovieVector3 | undefined;

  /** How much farther out a point moves along `bend`, as a share of its reach. */
  stretch: number;
}

/**
 * The lateral `X` axis made square to an axis, or `Z` for an axis along `X`,
 * so neighbouring sections keep one orientation and the tube does not twist.
 */
function square(tangent: IAutoMovieVector3): IAutoMovieVector3 {
  for (const axis of [
    { x: 1, y: 0, z: 0 },
    { x: 0, y: 0, z: 1 },
  ]) {
    const rest: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
      axis,
      tangent,
      -AutoMovieEngineVector3.dot(axis, tangent),
    );
    if (AutoMovieEngineVector3.length(rest) > 0.1)
      return AutoMovieEngineVector3.normalize(rest);
  }
  throw new RangeError("A skin tube's axis has no square lateral direction");
}

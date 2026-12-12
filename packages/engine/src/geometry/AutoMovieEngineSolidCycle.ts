import type { IAutoMovieSolidCycle } from "@automovie/interface";

import { solidCycleCentre } from "../internal/solid-cycle/solidCycleCentre";
import { solidCycleCopy } from "../internal/solid-cycle/solidCycleCopy";
import { solidCycleDivide } from "../internal/solid-cycle/solidCycleDivide";
import { solidCycleFoot } from "../internal/solid-cycle/solidCycleFoot";
import { solidCycleHeld } from "../internal/solid-cycle/solidCycleHeld";
import { solidCyclePiece } from "../internal/solid-cycle/solidCyclePiece";
import { solidCyclePrepare } from "../internal/solid-cycle/solidCyclePrepare";
import { solidCycleRead } from "../internal/solid-cycle/solidCycleRead";
import { solidCycleShift } from "../internal/solid-cycle/solidCycleShift";
import { solidCycleStation } from "../internal/solid-cycle/solidCycleStation";

/**
 * A trim cycle of a face in its own chart: the closed boundary of the face's
 * kept region, a sequence of shared vertices with their charts on this face
 * and, per segment, the neighbour face across it with the segment's ends in the
 * neighbour's chart.
 *
 * Kinds, as `IAutoMovieSolidMesh.ILoop`: a `hole` encloses a region of the
 * chart and the face keeps its outside; an `island` keeps its inside. A `start`
 * or `end` cycle winds once round the face's periodic phase and the face keeps
 * the stations above or below it. Membership is read in the chart: the crossing
 * number of the cycle's polygon for a hole (its phases moved by whole periods
 * to the cycle's own), and ray-crossing parity for a winding cycle even when
 * that cycle turns back in phase; a winding cycle sampled from an exact curve
 * crosses each phase line on that curve between the vertices it samples. The
 * separate station reader returns only its first crossing and is not a general
 * inverse of that predicate.
 */
export namespace AutoMovieEngineSolidCycle {
  /**
   * The exact boundary one segment of a cycle lies on: the cycle's own for
   * every segment of a cycle as built, the segment's record on a cycle a clip
   * has edited.
   *
   * @param cycle The cycle.
   * @param k The segment, vertex `k` to `k + 1`.
   * @param reversed Whether the caller walks the segment from `k + 1` to `k`,
   *   as a clip does that joins two trims.
   * @returns The owner's readers with the removed side of the directed chord,
   *   or null where the segment is a chord.
   */
  export function piece(
    cycle: Pick<
      IAutoMovieSolidCycle.ICycle,
      "kind" | "chart" | "exact" | "segments"
    >,
    k: number,
    reversed: boolean = false,
  ): IAutoMovieSolidCycle.IExactSegment | null {
    return solidCyclePiece(cycle, k, reversed);
  }

  /**
   * Record that a clip places a vertex into a segment, before the caller
   * splices the vertex in: the segment becomes two chords, and every other
   * segment keeps the boundary it lies on.
   *
   * @param cycle The cycle; its `segments` are written.
   * @param segment The segment the vertex is placed into.
   */
  export function divide(
    cycle: IAutoMovieSolidCycle.ICycle,
    segment: number,
  ): void {
    return solidCycleDivide(cycle, segment);
  }

  /**
   * Whether a chart point lies on a cycle's kept side, each segment read as
   * what it is: the owner's curve where the segment lies on an exact boundary
   * (`piece`), its chord elsewhere (`kept`).
   *
   * A cycle as built reads its owner's curve alone. On an edited cycle the
   * chords give the reading, and it is reversed for a point between an exact
   * segment's chord and its curve: the cycle's true boundary is the chords with
   * each exact segment's chord replaced by its arc, and crossing parity adds
   * over those replacements, so the reading changes exactly inside the lens
   * between chord and arc. The lens a point can lie in is that of the segment
   * at its foot; the point is in it when the owner's curve and that chord
   * disagree about its side.
   *
   * @param cycle The cycle.
   * @param u The point's `u`.
   * @param v The point's `v`.
   * @param period The face's phase period; absent for a face that is not
   *   periodic.
   * @returns True on the kept side or on the boundary.
   */
  export function held(
    cycle: Pick<
      IAutoMovieSolidCycle.ICycle,
      "kind" | "chart" | "along" | "exact" | "segments"
    >,
    u: number,
    v: number,
    period: number | undefined,
  ): ReturnType<typeof solidCycleHeld> {
    return solidCycleHeld(cycle, u, v, period);
  }

  /**
   * A deep copy of a cycle, so later clips that edit cycles in place leave it
   * as it was; its exact curve and boundary readers are pure functions of the
   * owner's curve, shared rather than copied.
   *
   * @param c The cycle.
   * @returns The copy.
   */
  export function copy(
    c: IAutoMovieSolidCycle.ICycle,
  ): IAutoMovieSolidCycle.ICycle {
    return solidCycleCopy(c);
  }

  /**
   * Whether a chart point lies on a cycle's kept side or on the cycle.
   *
   * @param cycle The cycle.
   * @param u The point's `u`.
   * @param v The point's `v`.
   * @param period The face's phase period; absent for a face that is not
   *   periodic.
   * @returns True on the kept side.
   */
  export function kept(
    cycle: Pick<IAutoMovieSolidCycle.ICycle, "kind" | "chart" | "along">,
    u: number,
    v: number,
    period: number | undefined,
  ): ReturnType<typeof solidCycleRead> {
    return solidCycleRead(cycle, u, v, period);
  }

  /**
   * Repeated kept-side readings while kind, chart and period remain unchanged.
   * Polygon boundary ties are exactly kept's existing strict comparisons; this
   * does not establish the documented inclusive-boundary contract.
   */
  export function prepare(
    cycle: Pick<IAutoMovieSolidCycle.ICycle, "kind" | "chart" | "along">,
    period: number | undefined,
  ): ReturnType<typeof solidCyclePrepare> {
    return solidCyclePrepare(cycle, period);
  }

  /**
   * The station a winding cycle crosses a phase at, by linear interpolation in
   * its chart.
   *
   * @param cycle A `start` or `end` cycle.
   * @param v The phase.
   * @param period The face's phase period.
   * @returns The station. Requires a nonempty winding chart and a positive
   *   period. The first crossing wins; if none is found, the first vertex's
   *   station is returned. Multiple crossings are not resolved into a unique
   *   station.
   */
  export function station(
    cycle: Pick<IAutoMovieSolidCycle.ICycle, "chart">,
    v: number,
    period: number,
  ): number {
    return solidCycleStation(cycle, v, period);
  }

  /**
   * A point's nearest segment of a cycle in the chart.
   *
   * @param cycle The cycle.
   * @param u The point's `u`.
   * @param v The point's `v`.
   * @param period The face's phase period; absent for a face that is not
   *   periodic.
   * @returns The foot. Representable chart arithmetic is required for a
   *   meaningful nearest foot. Equal distances keep the earlier segment; a
   *   degenerate segment uses share zero, and an empty chart leaves distance
   *   infinite.
   */
  export function foot(
    cycle: Pick<IAutoMovieSolidCycle.ICycle, "chart">,
    u: number,
    v: number,
    period: number | undefined,
  ): IAutoMovieSolidCycle.IFoot {
    return solidCycleFoot(cycle, u, v, period);
  }

  /**
   * The arithmetic mean of the cycle's stored chart points, with no phase
   * reduction, over a nonempty chart; this is not an area centroid.
   */
  export function centre(
    cycle: Pick<IAutoMovieSolidCycle.ICycle, "chart">,
  ): [number, number] {
    return solidCycleCentre(cycle);
  }

  /**
   * A phase moved by whole periods nearest a reference.
   *
   * @param v The phase.
   * @param reference The phase to come near.
   * @param period The period; absent, no move.
   * @returns The moved phase. A defined period must be finite and positive for
   *   the nearest-period interpretation; Math.round retains its existing
   *   half-period tie rule.
   */
  export function shift(
    v: number,
    reference: number,
    period: number | undefined,
  ): number {
    return solidCycleShift(v, reference, period);
  }
}

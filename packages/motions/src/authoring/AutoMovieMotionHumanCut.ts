import type {
  IAutoMovieMotionHumanCut,
} from "@automovie/interface";

import { prepareHumanCutRow } from "../internal/action-cuts/prepareHumanCutRow";
import { prepareHumanCutTable } from "../internal/action-cuts/prepareHumanCutTable";
import { prepareHumanPhaseCut } from "../internal/action-cuts/prepareHumanPhaseCut";
import {
  readHumanCutBlendSeconds,
} from "../internal/action-cuts/readHumanCutBlendSeconds";

/**
 * Declares where a law's action may be cut into another: the legal window in
 * the source, how the change runs, where the target is entered and what it
 * keeps. The vocabulary blends a change of action by inertialization (Bollo
 * 2018), redirects a movement of the same family by superposing a new
 * minimum-jerk unit (Flash and Henis 1991), or continues a cycle on its
 * matching foot event; a cut the table does not declare is refused when the
 * performance is built.
 *
 * Use `row` for each declared cut and `table` to collect the rows for
 * `IAutoMovieMotionHumanAuthoring.IPrepare.interrupts`. A row names its
 * window by shares of the source in [0, 1], by the source's event names (the
 * phases' instants, such as `release`) or by a named window (`fromStroke`),
 * its entry by a share or a target event name, and its blend in seconds or by
 * name (`deliberate`), whose seconds are a default (`blend`). Most rows are an
 * inertialized cut entering the target at its start, so `kind` and `entry`
 * may be left out. Variation: none; a cut is a declaration.
 */
export namespace AutoMovieMotionHumanCut {
  /**
   * The seconds of a named blend: the default `cut.<name>`
   * (`AutoMovieMotionHumanDefaults.ENTRIES`), read as stated, since a cut
   * table is declared once for the law, outside any occurrence.
   *
   * Use it to read how long a named blend lasts; a row reads a named blend
   * itself, so pass `row` the name. Refusals: none. Skill and seed change
   * nothing.
   *
   * @param name The blend's name.
   * @returns Its seconds.
   */
  export function blend(name: IAutoMovieMotionHumanCut.Blend): number {
    return readHumanCutBlendSeconds(name);
  }

  /**
   * One declared cut, as the vocabulary reads it.
   *
   * Use it for each cut a law declares, then collect the rows into the law's
   * `interrupts` with `table`.
   *
   * A named window opens at the source's start (`anytime`) or at its
   * `stroke`, `strokeEnd` or `relax` instant and stays open to its end; a
   * named blend reads its seconds through {@link blend}.
   *
   * @param props The target action and the row: its window, kind
   *   (`inertialize` when absent), entry (0 when absent), what it keeps and
   *   the blend (0.2 s for an inertialized cut when absent).
   * @returns The interrupt row without its target or `parameter` findings on a window share or an
   *   entry share outside [0, 1] (axis `window.start`, `window.end` or
   *   `entry`; give a share from 0 to 1 or an event name), a window that
   *   closes before it opens (axis `window.end`; close it at or after its
   *   start), or a negative blend (axis `blend`; give 0 or more seconds).
   */
  export function row(
    props: IAutoMovieMotionHumanCut.IRow,
  ): ReturnType<typeof prepareHumanCutRow> {
    return prepareHumanCutRow(props);
  }

  /**
   * A law's whole cut table from its rows, grouped by target.
   *
   * Two rows on one target may not cover the same moment: windows given by
   * shares overlap when their spans share more than an endpoint (abutting
   * windows are fine), and windows given by event names overlap when they
   * name the same two events.
   *
   * @param props The rows.
   * @returns The admitted rows, or null if all failed, with a `cut` finding for two rows on one target
   *   over overlapping windows (axis `rows[i]`; give the target one row per
   *   window, or windows that do not overlap); and whatever {@link row}
   *   refuses for a row.
   */
  export function table(
    props: IAutoMovieMotionHumanCut.ITable,
  ): ReturnType<typeof prepareHumanCutTable> {
    return prepareHumanCutTable(props);
  }

  /**
   * Declare a cut from one cycle to another at an event both publish.
   *
   * Declare the row in `table` and schedule the source cut at an occurrence of
   * `marker`, for example `until({ type: "event", event: "leftHeelStrike2" })`.
   * The cut must be inside the declared window and at an event named `marker`
   * or `marker` followed by digits. The target enters at its earliest matching
   * event. Give the two motions matching support goals at that boundary.
   *
   * The row names `stanceFoot` in `keep` and the `smooth` blend unless given.
   * Follows the shared markers of Unreal Engine Sync Groups. Godot's
   * `AnimationNodeSync` (`8bcb798`, `scene/animation/animation_blend_tree.h`)
   * supplies the synchronization setting for blend nodes.
   *
   * @param props The target, marker, window, blend and what it keeps.
   * @returns The row for `table` or a `parameter` finding on `window.start` or
   *   `window.end` outside 0 to 1 or reversed: give shares in order; `parameter` on
   *   `blend` below 0: give 0 or more seconds. Placement refuses a source cut
   *   off the marker or a target without the marker.
   */
  export function phase(
    props: IAutoMovieMotionHumanCut.IPhase,
  ): ReturnType<typeof prepareHumanPhaseCut> {
    return prepareHumanPhaseCut(props);
  }
}

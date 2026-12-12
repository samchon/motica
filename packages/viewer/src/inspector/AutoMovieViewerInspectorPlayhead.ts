import type { IInspectorPlayheadState } from "../internal/playhead/IInspectorPlayheadState";
import { advanceInspectorPlayhead } from "../internal/playhead/advanceInspectorPlayhead";
import { initializeInspectorPlayhead } from "../internal/playhead/initializeInspectorPlayhead";
import { pauseInspectorPlayhead } from "../internal/playhead/pauseInspectorPlayhead";
import { playInspectorPlayhead } from "../internal/playhead/playInspectorPlayhead";
import { seekInspectorPlayhead } from "../internal/playhead/seekInspectorPlayhead";
import { setInspectorPlayheadDuration } from "../internal/playhead/setInspectorPlayheadDuration";
import { setInspectorPlayheadRate } from "../internal/playhead/setInspectorPlayheadRate";
import { subscribeInspectorPlayhead } from "../internal/playhead/subscribeInspectorPlayhead";

/**
 * The inspector's playhead: the second shown, the subject's duration, whether
 * it plays and how fast, kept outside React.
 *
 * The render loop advances it and reads it directly every frame. The time
 * readout reads its snapshot through `useSyncExternalStore` with `subscribe`
 * and `getSnapshot`, and the time panel only whether it plays, so a playing
 * frame re-renders the readout alone and a start or stop also the panel's play
 * button. A snapshot is replaced, never changed, so its identity tells a reader
 * whether anything moved. Seconds stay within `[0, durationSeconds]`.
 *
 * The rate scales how fast the preview plays and is not part of the request: it
 * changes no picture, and the capture grammar's `rate` key, stills per second,
 * is a different quantity.
 *
 * ```ts
 * const seconds = useSyncExternalStore(
 *   playhead.subscribe,
 *   playhead.getSnapshot,
 * ).seconds;
 * ```
 */
export class AutoMovieViewerInspectorPlayhead {
  private readonly state: IInspectorPlayheadState = initializeInspectorPlayhead();

  /** Call `listener` after every change, until the returned function is called. */
  public readonly subscribe: (listener: () => void) => () => void = (
    listener: () => void,
  ): (() => void) => {
    return subscribeInspectorPlayhead(this.state, listener);
  };

  /** The current snapshot, the same object until something changes. */
  public readonly getSnapshot: () => AutoMovieViewerInspectorPlayhead.ISnapshot =
    (): AutoMovieViewerInspectorPlayhead.ISnapshot => this.state.snapshot;

  /**
   * Set the subject's duration when an instance is ready, keeping the second
   * within it.
   *
   * It throws for a duration that is not positive.
   */
  public setDuration(durationSeconds: number): void {
    return setInspectorPlayheadDuration(this.state, durationSeconds);
  }

  /**
   * Start playing; from the end, play starts again at zero, which counts as a
   * jump.
   */
  public play(): void {
    return playInspectorPlayhead(this.state);
  }

  /** Stop playing where the playhead is. */
  public pause(): void {
    return pauseInspectorPlayhead(this.state);
  }

  /**
   * Show one second, clamped to `[0, durationSeconds]`; playing continues from
   * it. Moving to another second counts as a jump.
   */
  public seek(seconds: number): void {
    return seekInspectorPlayhead(this.state, seconds);
  }

  /**
   * Play `rate` subject seconds per wall second. It throws for a rate that is
   * not positive.
   */
  public setRate(rate: number): void {
    return setInspectorPlayheadRate(this.state, rate);
  }

  /**
   * Move a playing playhead by `wallSeconds` of wall time times the rate,
   * stopping at the end. A paused playhead does not move.
   */
  public advance(wallSeconds: number): void {
    return advanceInspectorPlayhead(this.state, wallSeconds);
  }

}

/** The playhead's state snapshot. */
export namespace AutoMovieViewerInspectorPlayhead {
  /** One immutable state of the playhead. */
  export interface ISnapshot {
    /** The second shown, subject seconds. */
    seconds: number;

    /** The subject's duration in seconds, zero until an instance is ready. */
    durationSeconds: number;

    /** Whether the loop advances the playhead. */
    playing: boolean;

    /**
     * Subject seconds played per wall second, positive.
     *
     * @exclusiveMinimum 0
     */
    rate: number;

    /**
     * Number of seeks to another second and restarts from the end so far; two
     * snapshots with the same count are joined by playback alone.
     */
    jump: number;
  }
}

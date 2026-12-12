import { AutoMovieEngineChain } from "@automovie/engine";
import type {
  IAutoMovieComposition,
  IAutoMovieIntent,
  IAutoMovieMotionHumanChainCore,
  IAutoMovieMotionHumanPlaying,
} from "@automovie/interface";

import { createHumanActionIntent } from "../internal/human-action-chain/createHumanActionIntent";
import { cutHumanActionChain } from "../internal/human-action-chain/cutHumanActionChain";
import { emptyHumanActionChain } from "../internal/human-action-chain/emptyHumanActionChain";
import { overlayHumanActionChain } from "../internal/human-action-chain/overlayHumanActionChain";
import { syncHumanActionChain } from "../internal/human-action-chain/syncHumanActionChain";

/**
 * A person's chain of action intents. `play` takes the template function and
 * the parameters it reads. `until`, `sync` and `over` shape the last act.
 *
 * A playing may carry an anchor. An anchor is an id, unique in the whole
 * composition, that names the appended action so
 * another chain can time itself to it: `sync({ of: anchor })` places an action
 * on one of its instants, and `until({ type: "anchor-event", of: anchor, event
 * })` cuts an action when one of its events happens. An anchor already taken by
 * an earlier action or by a cue track is a `parameter` refusal.
 *
 * Appending only records the intent; nothing is planned yet. The parameters are
 * checked when an `AutoMovieMotionHumanPerformance` is constructed from the
 * composition, and a value the action cannot perform throws an
 * `HumanMotionAbort` there, whose `kind` names what to change. The
 * template documents the refusals its parameters can raise.
 * Any action can also meet refusals that depend on the scene: `reach` (a target
 * the body cannot reach from where it is), `channel` (two movements claim one
 * body part at one time), `cut` (a cut outside the windows the action allows)
 * and `base` (the state the action is entered from does not allow it).
 */
export class AutoMovieMotionHumanChainCore extends AutoMovieEngineChain {
  /** The person whose actions this chain appends. */
  public readonly subject: string;

  /**
   * A chain of a person's actions.
   *
   * @param subject The person.
   * @param node The composition.
   */
  public constructor(subject: string, node: IAutoMovieComposition) {
    super(node);
    this.subject = subject;
  }

  /**
   * Play a template next.
   *
   * @param playing The template function, its parameters and what the
   *   composition must know before the motion is prepared.
   * @returns The chain with the act appended.
   */
  public play<P extends object>(
    playing: IAutoMovieMotionHumanPlaying<P>,
  ): this {
    const intent: IAutoMovieIntent = createHumanActionIntent(
      this.subject,
      playing,
    );
    return this.next(intent);
  }

  /**
   * Cut the last appended action: at a share, at one of its events, at another
   * action's event, or when a region comes near a target.
   *
   * @param until The tagged cut: `share`, `event`, `anchor-event` or
   *   `proximity`.
   * @returns The chain.
   * @throws {Error} When the chain ends in no action, or in one already synced
   *   (cut it before syncing it).
   */
  public until(until: IAutoMovieIntent.IUntil): this {
    const node: IAutoMovieComposition = cutHumanActionChain(this.node, until);
    return this.derive(node);
  }

  /**
   * Time the last appended action to an instant of another action or of a cue
   * track, as BML's synchronisation constraints do: one of its own instants
   * (`align`, its start when absent) falls on the instant named (`of` and
   * `event`), `offset` seconds later.
   *
   * The action starts as early as that needs. Where its performer's previous
   * action still runs then, that action is cut there, which its cancel table
   * must allow; an action that would have to start before its performer's
   * previous one, or before the film, is refused with the earliest instant it
   * can meet. What follows in the chain starts when the synced action ends.
   * `schedule.entries[i].end` is an action's uncut end; `segments()` holds the
   * cut one that plays. Cut the action (`until`) and put overlays on it
   * (`over`) before syncing it.
   *
   * ```ts
   * chain.play({ name: "walk", template: AutoMovieMotionHumanGait.walk, params: { to } })
   *   .sync({ of: "dialogue", event: "accent", index: 2 });
   * ```
   *
   * @param sync The instant to meet and which instant of the action meets it.
   * @returns The chain.
   * @throws {Error} When the chain ends in no action, or in one already synced
   *   (an action meets one instant).
   */
  public sync(sync: IAutoMovieMotionHumanChainCore.ISync): this {
    const node: IAutoMovieComposition = syncHumanActionChain(this.node, sync);
    return this.derive(node);
  }

  /**
   * Perform other actions over the last appended one, at the same time and on
   * other parts of the body: a wave or a phone during a walk.
   *
   * The last action carries the body (its root, its legs and whatever it does
   * not yield); the actions `build` appends to the empty chain it is given
   * start with it, follow one another, and each takes only the channels it
   * claims. The performance refuses an action that cannot ride a carrier, a
   * carrier that does not yield the channels asked, and two overlays that claim
   * one channel at one time, naming both claims.
   *
   * ```ts
   * chain.play(walk).over((overlay) => overlay.play(headTilt));
   * ```
   *
   * @param build Appends the overlaid actions to an empty chain of this person.
   * @returns The chain.
   * @throws {Error} When the chain ends in no action, or in one already synced
   *   (put the overlays on it before syncing it).
   */
  public over(build: (overlay: this) => AutoMovieMotionHumanChainCore): this {
    const node: IAutoMovieComposition = overlayHumanActionChain(this, () =>
      build(this.derive(emptyHumanActionChain())).node,
    );
    return this.derive(node);
  }

  /**
   * A new chain of the same person and class holding another node.
   *
   * @param node The node.
   * @returns The chain.
   */
  protected override derive(node: IAutoMovieComposition): this {
    return new (this.constructor as new (
      subject: string,
      node: IAutoMovieComposition,
    ) => this)(this.subject, node);
  }
}

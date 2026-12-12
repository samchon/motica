import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";

/**
 * A relay baton pass, one role of it, performed over a run (`AutoMovieMotionHumanChain.over`):
 * the outgoing runner's hand goes back, open, palm back and fingers down (the
 * upsweep), and the incoming runner's passing hand meets that palm at a film
 * second both roles state alike (`time`).
 *
 * The outgoing palm is held at an authored point from the pelvis along the
 * runner's own root frame (`palm`): no measured study places it, so the
 * author does. The incoming hand meets the outgoing runner's displayed palm,
 * read live, at `time`. Each arm leaves the run's swing over its reach's
 * transport time before `time` and goes back to the swing over the same time
 * after the hold, the hand-over hold (the defaults key `handover.hold`).
 *
 * First pass: the free distance is the composition's (where the two runs put
 * the runners at `time`); the runners do not adjust their speed to meet. The
 * pass is mimed: a worn baton is refused until a public command puts a worn
 * prop on the outgoing hand at an instant.
 */
export namespace IAutoMovieMotionHumanRelayPass {
  /** Parameters. */
  export interface IParams {
    /** Which runner: the one bringing the baton or the one taking it. */
    role: "incoming" | "outgoing";

    /** The other runner. */
    partner: string;

    /**
     * The film second the incoming hand meets the outgoing palm; both roles
     * give the same one.
     */
    time: number;

    /**
     * Where the outgoing runner holds its open palm for the pass: the palm's
     * centre from the pelvis along the runner's own root frame (`+Z` ahead,
     * `+Y` up, `+X` to the runner's left), metres. The origin is where the
     * pelvis stands over the rig origin at rest, and it rides the root, so
     * `{ x: -0.2, y: 0.1, z: -0.3 }` holds a right palm back beside the hip.
     * Required for the outgoing role; the incoming role ignores it.
     */
    palm?: IAutoMovieVector3;

    /**
     * The baton's subject. A worn baton is refused (`parameter`) until a
     * public command puts a worn prop on the outgoing hand at an instant;
     * leave it absent for a mimed pass.
     */
    baton?: string;

    /**
     * The baton's point that is pushed into the outgoing hand, one of its
     * points; refused with `baton`.
     */
    end?: string;

    /** This runner's passing hand, right when absent. */
    hand?: AutoMovieHumanSide;

    /** The partner's passing hand for an incoming role, this runner's side when absent. */
    partnerHand?: AutoMovieHumanSide;

    /** The takeover zone the baton must pass in; unchecked when absent. */
    zone?: IAutoMovieMotionHumanRelayPass.IZone;
  }

  /**
   * A relay takeover zone on the track: the lane's middle at the zone's entry
   * line and at its exit line, world metres on the floor. The pass at `time`
   * must fall between them (World Athletics TR24.19: a 30 m zone).
   */
  export interface IZone {
    /** The lane's middle on the zone's entry line, world metres. */
    from: IAutoMovieVector3;

    /** The lane's middle on the zone's exit line, world metres. */
    to: IAutoMovieVector3;
  }
}

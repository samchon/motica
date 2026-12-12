import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanClearance,
  IAutoMovieMotionHumanFrame,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_CLEARANCE_ROUNDS } from "../internal/pose-clearance/HUMAN_CLEARANCE_ROUNDS";
import type { IPrepareHumanClearanceCrownOpeningProps } from "../internal/pose-clearance/IPrepareHumanClearanceCrownOpeningProps";
import { prepareHumanClearanceCrownOpening } from "../internal/pose-clearance/prepareHumanClearanceCrownOpening";
import { prepareHumanClearanceOpeningEnvelope } from "../internal/pose-clearance/prepareHumanClearanceOpeningEnvelope";
import { prepareHumanClearanceQuery } from "../internal/pose-clearance/prepareHumanClearanceQuery";
import { prepareKeepHumanClearance } from "../internal/pose-clearance/prepareKeepHumanClearance";

/**
 * Clearance between body parts and what they must not pass through: signed
 * distances on a posture, each against the part's own collider (exact convex
 * distance, Gilbert, Johnson and Keerthi 1988), and a margin kept over a
 * window by the least change of the parts' free joints.
 */
export namespace AutoMovieMotionHumanClearance {
  /**
   * Fits the crown's duck under an opening's top and holds each solved share
   * until the adjacent samples, with an eased lead beyond them.
   *
   * @param props The body, the opening's place and extent, the sampling, the
   *   plan's reader, the bow and the refusal.
   * @returns The reader of the duck's share at an action second, or the
   *   sample that remains above the opening at the full bow.
   */
  export function prepareCrownOpening(
    props: IPrepareHumanClearanceCrownOpeningProps,
  ): ReturnType<typeof prepareHumanClearanceCrownOpening> {
    return prepareHumanClearanceCrownOpening(props);
  }

  /**
   * Measures the fitted body within a fixed opening's depth, in opening axes.
   *
   *   Binds each collider shape before sampling the posture over the
   *   crossing.
   *
   * @param body The fitted body.
   * @param frame The opening's frame.
   * @param toLocal The reader of a world point in the opening's axes.
   * @param depth The opening's near and far depth and the margin, metres.
   * @returns The reader of the body's envelope over a plan's crossing.
   */
  export function prepareOpeningEnvelope(
    body: IAutoMovieMotionHumanBody,
    frame: IAutoMovieMotionHumanFrame,
    toLocal: (point: IAutoMovieVector3) => IAutoMovieVector3,
    depth: { near: number; far: number; margin: number },
  ): (
    plan: Pick<IAutoMovieMotionHumanActionPlan, "end" | "posture">,
  ) => IOpeningEnvelope {
    return prepareHumanClearanceOpeningEnvelope(body, frame, toLocal, depth);
  }

  /** Extrema of the body where it overlaps the opening, in the opening's axes. */
  export interface IOpeningEnvelope {
    /**
     * Least opening X the body reaches, metres, at most 0.
     *
     * @maximum 0
     */
    left: number;

    /**
     * Greatest opening X the body reaches, metres, at least 0.
     *
     * @minimum 0
     */
    right: number;

    /**
     * Greatest opening Y the body reaches, metres, at least 0.
     *
     * @minimum 0
     */
    height: number;
  }

  /**
   * Signed distances between named parts and subjects, read on a posture;
   * negative inside.
   *
   * A part is every collider segment its bone carries on the performer's own
   * body, posed by the posture. A subject's colliders are read at the second:
   * the performer's own bones on the same posture (the part's own bone left
   * out); another performer's body as the performance places it; a prop's
   * shapes at its frame there; the scene's obstacles as prisms of their
   * footprints between their bottom and top, placed where a moving one is. Each
   * distance is the least exact convex distance over every pair of the part's
   * and the subject's shapes (`AutoMovieEnginePhysics.preparePhysicalShapePairDistance`),
   * so a part inside a subject reads how deep it lies. The distances are listed
   * part by part, each part's subjects in the order given.
   *
   * Refuses with `parameter` (axis `parts`) for a part whose bone carries no
   * collider, and with `participant` (axis `subjects`) for an entity with no
   * colliders the performance can place.
   *
   * @param context The action's context.
   * @param props The parts and the subjects.
   * @returns The reader, of a posture and its second, seconds of the action: one
   *   distance per part and subject, metres. A failed read retains every
   *   measurable pair in declaration order, or null when none was measured.
   */
  export function prepareQuery(
    context: IAutoMovieMotionHumanActionContext,
    props: Pick<IAutoMovieMotionHumanClearance.IQuery, "parts" | "subjects">,
  ): ReturnType<typeof prepareHumanClearanceQuery> {
    return prepareHumanClearanceQuery(context, props);
  }

  /**
   * Prepare joint tracks that keep parts clear over a half-open window.
   * The start is included and the end hands back to the tracks beneath.
   * The margin defaults to `clearance.margin`, or `clearance.partner` for a
   * performer.
   *
   * A part's free joints are its bone's chain from the spine (the trunk, the
   * neck, the head, a shoulder) or from the hip joint (a leg): the hips go
   * with the root, which the act places. The restoration is solved only at
   * keys, on the posture the act was entered in: AutoKnots (Vitenti et al.
   * 2024) places them, from the window's ends, wherever the joints' path
   * between keys would miss the solved one by more than the angle refinement
   * (`AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE`). At each key the parts
   * are measured as `prepareQuery` measures them. While a
   * part lies nearer a subject than its margin, the most broken pair is
   * restored: the part's collider centre is carried along the distance's
   * gradient (the direction that opens the gap fastest, read by central
   * differences of a rigid shift) by the margin's shortfall, and the chain
   * reaches that point from the posture so far under every joint's range
   * (`AutoMovieEngineMotionChain.prepareReach`, FABRIK, Aristidou and Lasenby 2011),
   * so the joints turn as little as the reach needs. Each restoration is
   * measured again, up to `ROUNDS` times. A posture already clear is left as
   * it is. A joint whose angles stay at their entry values across the keys
   * has no track. For each joint that changes, playback replaces its angles
   * over the window. The reach and distance queries run during preparation.
   *
   * A measured range in metres sets the minimum at the performer's proficiency.
   * The seed can choose a larger target, recorded in `variations`. First the
   * free joints restore every subject's minimum. If they cannot also reach the
   * larger target, they keep the first posture. The seed cannot lower the
   * minimum or cause a refusal.
   *
   * Each key resolves and poses only the bones it measures and moves, so its
   * cost grows with the kept parts, not with the body.
   *
   * An arm is not kept clear here: the arm's plan owns its trajectory, so the
   * arm and the prop it holds keep their
   * clearance through the planner, by `AutoMovieMotionHumanReach.arm`'s
   * `keep`.
   *
   * Refuses with `parameter` (axis `parts`) for an arm's bone or a bone with
   * no free chain (the hips) or no collider; with `participant` (axis
   * `subjects`) as `prepareQuery` does; and with `reach` (axis `parts`) at a second
   * where no pose within the joint ranges keeps the margin, or where only
   * moving a leg held by its goal (a planted or placed foot) would, which
   * would break the act's contact.
   *
   * @param context The action's context.
   * @param props The phases, the parts, the subjects, the margin and the window.
   * @returns The complete part, or null and the failed constraint.
   */
  export function keep<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanClearance.IKeep<Instant>,
  ): ReturnType<typeof prepareKeepHumanClearance<Instant>> {
    return prepareKeepHumanClearance(context, props);
  }

  /**
   * The most restorations `keep` tries for each target at one second. A
   * minimum still broken after these attempts is refused.
   */
  export const ROUNDS: number = HUMAN_CLEARANCE_ROUNDS;
}

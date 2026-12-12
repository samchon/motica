import { AutoMovieEngineSchedule } from "@automovie/engine";
import type {
  IAutoMovieConstraintError,
  IAutoMovieMotionHumanAuditMotion,
  IAutoMovieMotionHumanAuditTangle,
  IAutoMovieMotionHumanAuditTangleModel,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanColliders,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanColliderPlacement } from "../../collider-placement/prepareHumanColliderPlacement";
import type { IAutoMovieMotionHumanAuditExemption } from "../../human-motion-verdict/IAutoMovieMotionHumanAuditExemption";
import { readHumanAuditSampleTimes } from "../../motion-audit-timing/readHumanAuditSampleTimes";
import { NANOMETRE as AUTO_MOVIE_MOTION_HUMAN_AUDIT_TANGLE_MARGIN_NANOMETRE } from "../auto-movie-motion-human-audit-tangle-margin/NANOMETRE";
import { prepareTravel as autoMovieMotionHumanAuditTangleMarginPrepareTravel } from "../auto-movie-motion-human-audit-tangle-margin/prepareTravel";
import { prepareWithin as autoMovieMotionHumanAuditTangleMarginPrepareWithin } from "../auto-movie-motion-human-audit-tangle-margin/prepareWithin";
import type { IPairRecord } from "./IPairRecord";
import { exemptions } from "./exemptions";

/*
 * How deep a displayed body's own parts pass into one another: the tangle a
 * limb crossing through the trunk, a hand buried in the head or two legs run
 * through each other shows on screen.
 *
 * Every collider segment carries probes: the corners of its shapes as drawn,
 * and three points along its bone from its joint to each child joint, so a limb
 * that crosses another like an X, with no corner inside, is still read by its
 * axis. A probe's depth in another segment is how far it lies below that
 * segment's surface, exactly for a convex hull (the least distance to its face
 * planes) and by the engine's shape distance otherwise. The probes screen a
 * pair; wherever they read one whose shapes meet, the two segments' exact
 * convex depth is read too (`AutoMovieMotionHumanAuditTangleMargin.exact`), so
 * a face that passes between another's corners is not read short.
 *
 * Two readings are removed because they are the body's build and not the
 * motion's doing:
 *
 * - Pairs that are one part or share a joint: a bone and its parent, or the
 *   nearest ancestor that carries a collider when the bones between carry none
 *   (the upper arm and the chest meet at the shoulder girdle, whose clavicle
 *   bone has no collider of its own); their colliders overlap at the joint by
 *   construction and fold into each other as it bends, within its range of
 *   motion. Also the hand with its own fingers, the foot with its toes, and the
 *   forearm with the digits hung directly on the hand, which ride the carpus
 *   the wrist joins to it (the thumb's metacarpal base meets the forearm's
 *   distal end on a flexed wrist);
 * - What two segments already share in the body's two reference postures, the
 *   rest T-pose it was modelled in and the quiet stance every performer starts
 *   from (`stand.posture`): the thighs meet at the crotch as the body was
 *   modelled, and the hanging upper arm lies against the ribs, where flesh
 *   gives and a convex collider does not. Two such surfaces slide along each
 *   other as the body moves (a walking arm passes the flank it hangs against),
 *   so a corner's depth counts only beyond the deepest any corner of its
 *   segment lies in the other in either reference posture: the practice of a
 *   self-collision matrix, which sets aside the pairs that collide in the
 *   default pose (Chitta, Sucan and Cousins 2012, MoveIt, IEEE Robot Autom Mag
 *   19:18). Where that reference depth is itself more than the skin gives
 *   (`AutoMovieEngineFilmTolerance.SELF`), the two convex colliders occupy one volume by their build, as
 *   the upper arm's and the trunk's do along the flank, and their corners are
 *   set aside altogether, as that matrix does; below it the reference depth is
 *   kept as the allowance. A point of a bone's axis keeps its own reference
 *   depth in every pair, so a limb that crosses another is read in full however
 *   much their surfaces share. A tangle of the quiet stance itself is not this
 *   reading's to find.
 *
 * A caller may also exempt the hand a law declares in contact with the person's
 * own body from the bone that carries the touched region, for the span of that
 * contact window (`exemptions`): the hand is meant to lie there. An arm's
 * segment a law declares lying on a segment of the same person (a self-hug's
 * forearm on the other forearm or on the chest) is read against that segment
 * only beyond `AutoMovieEngineFilmTolerance.SELF` over its window: a resting forearm may press the skin as
 * far as it gives, and no deeper.
 */

/**
 * Read a person's self-penetration over the whole motion.
 *
 * The result is the one reading every pair at every grid instant gives
 * (`preparePose` at each instant, each pair keeping its deepest, first instant
 * on a tie), from fewer pair readings: a pair read at an instant is read
 * again only at the first instant its margin does not certify
 * (`AutoMovieMotionHumanAuditTangleMargin`, `advanceGrid`), the
 * margin being how far its depth can grow before it would add to the pair's
 * record and the bound how far its two segments can have moved, measured from
 * the motion's own poses on the grid.
 * Parameter motion: The motion.
 * Parameter subject: The person.
 * Parameter body: Their body.
 * Parameter rate: Grid samples per second.
 * Returns: The deepest pair and every pair.
 */
export function measure(
  motion: IAutoMovieMotionHumanAuditMotion,
  subject: string,
  body: IAutoMovieMotionHumanBody,
  rate: number = 24,
): IAutoMovieResult<IAutoMovieMotionHumanAuditTangle.IResult, IAutoMovieConstraintError> {
  const m: IAutoMovieMotionHumanAuditTangleModel.IModel = body.tangle;
  const exempt: IAutoMovieMotionHumanAuditExemption[] = exemptions(
    motion,
    subject,
    body,
  );
  const pairs: IAutoMovieMotionHumanAuditTangle.IPair[] = [];
  const errors: IAutoMovieConstraintError[] = [];
  const times: number[] = readHumanAuditSampleTimes(0, motion.end, rate);

  // Every instant's placed segments and each segment's travel to it, so a
  // pair read at an instant is next read at the first instant its margin
  // does not certify (`advanceGrid`); `due` holds that instant
  // per pair, by the pair's index.
  const place: ReturnType<typeof prepareHumanColliderPlacement> =
    prepareHumanColliderPlacement(body);
  const bonesAt: ReturnType<IAutoMovieMotionHumanAuditMotion["bones"]> =
    motion.bones(subject);
  const frames: IAutoMovieMotionHumanColliders.IPlaced[][] = times.map(
    (t: number): IAutoMovieMotionHumanColliders.IPlaced[] => place(bonesAt(t)),
  );
  const travelled: Float64Array[] =
    autoMovieMotionHumanAuditTangleMarginPrepareTravel(m)(frames);
  const within: ReturnType<
    typeof autoMovieMotionHumanAuditTangleMarginPrepareWithin
  > = autoMovieMotionHumanAuditTangleMarginPrepareWithin(m, exempt);
  const count: number = m.parts.length;

  // Each pair's record, by its index: the instant it is next due, the place
  // among those kept (-1 for none), the greatest depth it read (or the
  // nanometre a first record must pass), and its advance over the grid,
  // whose bound is how far its two segments can have moved.
  const records: IPairRecord[] = Array.from(
    { length: count * count },
    (_: unknown, index: number): IPairRecord => {
      const i: number = Math.floor(index / count);
      const j: number = index % count;
      return {
        due: 0,
        kept: -1,
        recorded: AUTO_MOVIE_MOTION_HUMAN_AUDIT_TANGLE_MARGIN_NANOMETRE,
        advance: AutoMovieEngineSchedule.prepareAdvanceGrid(
          times.length - 1,
          (from: number, to: number): number =>
            travelled[to]![i]! -
            travelled[from]![i]! +
            (travelled[to]![j]! - travelled[from]![j]!),
        ),
      };
    },
  );
  for (let k: number = 0; k < times.length; k++) {
    const t: number = times[k]!;
    for (const { index, base, apart, depth, pair } of within(
      frames[k]!,
      exempt.map((e: IAutoMovieMotionHumanAuditExemption): boolean =>
        e.holds(t),
      ),
      (index: number): boolean => k >= records[index]!.due,
    )) {
      // A pair read here cannot add to its record while both segments
      // travel less than its base plus the depth recorded for it (the
      // nanometre a depth must pass to be recorded at all, before any);
      // a pressed allowance only lowers what is read, so it is left
      // out. A pair whose bounding spheres were apart is not read
      // before the two travel the gap between them.
      const record: IPairRecord = records[index]!;
      record.recorded = Math.max(record.recorded, depth);
      const advance: ReturnType<IPairRecord["advance"]> = record.advance(
        k,
        apart ? base : base + record.recorded,
      );
      record.due = advance.value;
      if (!advance.success)
        for (const error of advance.errors)
          errors.push({ ...error, location: { ...error.location, subject, filmTime: t } });
      if (pair === undefined) continue;
      if (record.kept < 0) {
        record.kept = pairs.length;
        pairs.push({ ...pair, time: t });
      } else if (pair.depth > pairs[record.kept]!.depth)
        pairs[record.kept] = { ...pair, time: t };
    }
  }
  pairs.sort(
    (
      x: IAutoMovieMotionHumanAuditTangle.IPair,
      y: IAutoMovieMotionHumanAuditTangle.IPair,
    ): number => y.depth - x.depth,
  );
  const value: IAutoMovieMotionHumanAuditTangle.IResult = {
    worst:
      pairs.length === 0
        ? { value: 0, time: 0, where: "none" }
        : {
            value: pairs[0]!.depth,
            time: pairs[0]!.time,
            where: `${pairs[0]!.a} in ${pairs[0]!.b}`,
          },
    pairs,
  };
  return errors.length === 0 ? { success: true, value } : { success: false, value, errors };
}

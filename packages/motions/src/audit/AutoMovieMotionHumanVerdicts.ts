import type {
  IAutoMovieActingRhythmError,
  IAutoMovieConstraintError,
  IAutoMovieMotionHumanAuditMotion,
  IAutoMovieMotionHumanAuditPartner,
  IAutoMovieMotionHumanAuditTangle,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanVerdicts,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
} from "@automovie/interface";

import { preparePose as prepareTanglePose } from "../internal/collider-audit/auto-movie-motion-human-audit-tangle/preparePose";
import { measureHumanAuditPartnerContact } from "../internal/collider-audit/measureHumanAuditPartnerContact";
import { readHumanActingRhythm } from "../internal/human-motion-verdict/readHumanActingRhythm";
import { HUMAN_VERDICT_AIRBORNE } from "../internal/human-motion-verdict/HUMAN_VERDICT_AIRBORNE";
import { describeHumanMotionVerdict } from "../internal/human-motion-verdict/describeHumanMotionVerdict";
import { readHumanMotionVerdicts } from "../internal/human-motion-verdict/readHumanMotionVerdicts";
import { verdictsAirborne } from "../internal/verdicts/verdictsAirborne";

/**
 * The verdict report of a performance: every physical bound that holds for any
 * human motion whatever it means to do, read on the film a composition gives,
 * with each finding placed on the performer and the action it happens in.
 *
 * A composition that plans is not yet a composition that performs well: a hand
 * may pass through a hip, a foot may skate. A production checks its own scene
 * with this report before it looks at a single frame, and a scene is accepted
 * only when the report is clean, a cited signature value holds
 * (`AutoMovieMotionHumanSignature`) and the stills show no flaw.
 *
 * ```ts
 * const report = AutoMovieMotionHumanVerdicts.read(performance);
 * if (!report.clean)
 *   throw new Error(AutoMovieMotionHumanVerdicts.describe(report));
 * ```
 *
 * The bounds, the ones the vocabulary's own sweep holds every action to:
 *
 * - `timing`: every declared contact window and event is well formed.
 * - `tangle`: no part of a body passes more than 10 mm into another part of it
 *   (the skin's give where a hand rests on the body).
 * - `floor`, `slip`, `lift`: nothing sinks under the floor, and a planted foot
 *   neither slides nor leaves it: within the skin's 10 mm give under the floor
 *   and off it, and within 5 mm of slide, which an eye catches. The floor is the ground the
 *   person's bearing contacts declare (a bank, a slope), none while a prop or a
 *   partner bears them or an action carries them in water (its params name the
 *   water); a foot planted on a prop or a person is read in that support's
 *   frame, so a deck, tread or saddle carries it.
 * - `jump`, `reversal`, `speed`: every joint centre travels a continuous path
 *   with no out-and-back spike and no impossible speed.
 * - `balance`: while both feet alone bear the body, its extrapolated centre of
 *   mass stays over them.
 * - `skate`, `loose`, `afloat`: a foot the motion shows on the floor does not
 *   skate, and a declared plant is neither loose nor afloat.
 * - `statics`: while a held body's bearing contacts all declare their load, the
 *   load-weighted contact centre lies under the centre of mass within 2 % of
 *   stature.
 * - `range`: every joint stays within its range of motion, within `AutoMovieEngineFilmTolerance.RANGE` (1
 *   degree, the least turn a camera shows on a limb).
 * - `unloaded`: a foot no plant holds dorsiflexes no further than an ankle
 *   bearing no weight does (`AutoMovieEngineAnkleDorsiflexion.unloaded`),
 *   within `AutoMovieEngineFilmTolerance.RANGE`.
 * - `turn`: no bone snaps by more than 5 degrees, the turn left once an interval
 *   is halved until a smooth turn is gone.
 * - `partner`: two people do not pass more than 10 mm into each other.
 *
 * A performer who swims or climbs a ladder is not carried by the floor, so the
 * floor, plant and balance bounds are left unread for that performer. Each
 * reading is in its bound's own unit: metres, except metres per second for
 * `speed`, `skate` and `loose`, degrees for `range`, `unloaded` and `turn`, and
 * none for `timing`. Inside a window solved through the engine
 * (`AutoMovieMotionHumanPerformance.simulate`), the parts the solver owns are
 * judged by the solver's contacts instead of their declared plants, its owned
 * feet take no unloaded bound and a body whose root it owns takes no balance
 * judgement (`solvedHumanAuditSpans`); every check of the displayed bones still
 * reads it.
 */
export namespace AutoMovieMotionHumanVerdicts {
  /**
   * Prepare a self-contact inspection for one displayed pose.
   *
   * Use the resulting reader at an exact cue or at any film second. It
   * reports each overlapping bone pair once with its depth in metres.
   *
   * @param body The performer whose displayed bones will be read.
   * @returns The reader of that body's resolved bones.
   */
  export function prepareTangle(
    body: IAutoMovieMotionHumanBody,
  ): (bones: IAutoMovieResolvedBones) => IAutoMovieMotionHumanAuditTangle.IPair[] {
    return prepareTanglePose(body);
  }

  /**
   * Measure overlap between two performers across a prepared motion.
   *
   * @param motion The displayed bones and their film clock.
   * @param one The first performer.
   * @param other The second performer.
   * @param rate Samples per second, 24 when absent.
   * @returns The worst overlap and the bone pairs, deepest first.
   */
  export function partner(
    motion: IAutoMovieMotionHumanAuditMotion,
    one: IAutoMovieMotionHumanAuditPartner.IPerson,
    other: IAutoMovieMotionHumanAuditPartner.IPerson,
    rate?: number,
  ): IAutoMovieResult<IAutoMovieMotionHumanAuditPartner.IResult, IAutoMovieConstraintError> {
    return measureHumanAuditPartnerContact(motion, one, other, rate);
  }

  /**
   * Read visible acting rhythm and attention at a regular film grid.
   *
   * Inspect rapid sequences of stops, unsupported frozen poses, and facing
   * away during a declared focus window. Authored beats mask deliberate still
   * movement. The findings are advisory and include their displayed spans.
   *
   * @param performance The displayed motion.
   * @param options The authored holds, targets and sampling rate.
   * @returns The sampled scope and any acting-rhythm warnings.
   */
  export function readActingRhythm(
    performance: IAutoMovieMotionHumanVerdicts.IActingRhythmView,
    options: IAutoMovieMotionHumanVerdicts.IActingRhythmOptions = {},
  ): IAutoMovieResult<
    IAutoMovieMotionHumanVerdicts.IActingRhythmReport,
    IAutoMovieActingRhythmError
  > {
    return readHumanActingRhythm(performance, options);
  }
  /**
   * Read every bound on a performance, or on one span of its film.
   *
   * A span lets a long film be read in parts, each by its own caller: the
   * bounds are read over the span as a film of its own, starting at its `from`,
   * and every finding is placed at its film second. A bound that reads a step
   * between frames reads it only where both frames lie in the span, so parts
   * that are to cover a film whole overlap by two frames of the grid. The
   * timing faults belong to the schedule, not to a span, and are read whatever
   * the span.
   *
   * @param performance The performance.
   * @param rate Grid samples per second for the bounds read on a grid; 24 when
   *   absent.
   * @param span The film seconds the bounds are read over; the whole film when
   *   absent.
   * @returns The report.
   * @throws {Error} When the span does not lie within the
   *   film or ends before it starts.
   */
  export function read(
    performance: IAutoMovieMotionHumanVerdicts.IPerformance,
    rate: number = 24,
    span?: IAutoMovieMotionHumanVerdicts.IOfSpan,
  ): IAutoMovieMotionHumanVerdicts.IReport {
    return readHumanMotionVerdicts(performance, rate, span);
  }

  /** The actions whose body the floor does not carry. */
  export const AIRBORNE: readonly string[] = HUMAN_VERDICT_AIRBORNE;

  /**
   * Whether an action of one performer carries a body the floor does not: the
   * performer whose floor, plant and balance bounds `of` leaves unread.
   *
   * @param performance The performance.
   * @param subject The performer.
   * @returns Whether the performer swims or climbs a ladder.
   */
  export function airborne(
    performance: IAutoMovieMotionHumanVerdicts.IPerformance,
    subject: string,
  ): boolean {
    return verdictsAirborne(performance, subject);
  }

  /**
   * One line per finding, for a failed assertion's message.
   *
   * @param report A report.
   * @returns `clean`, or each finding as `subject.act#instance check value over
   *   limit at seconds (where)`.
   */
  export function describe(
    report: IAutoMovieMotionHumanVerdicts.IReport,
  ): string {
    return describeHumanMotionVerdict(report);
  }
}

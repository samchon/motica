import type {
  IAutoMovieConstraintError,
  IAutoMovieContactReceipt,
  IAutoMovieMark,
  IAutoMovieMarkContacts,
  IAutoMovieMarkSupportWrenches,
  IAutoMovieMeasureContact,
  IAutoMovieMotionInterval,
  IAutoMoviePhysicalOwnershipEvent,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalSupportWrench,
  IAutoMoviePreparePhysicalGeometry,
  IAutoMovieResolveContactEvents,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareContinuousContact } from "../internal/continuous-contact/prepareContinuousContact";
import { prepareResolveContactEvents } from "../internal/continuous-contact/prepareResolveContactEvents";
import { admitKernelResult } from "../internal/validation-shared/admitKernelResult";
import type { IAutoMovieEngineKernelError } from "../motion/IAutoMovieEngineKernelError";

/** Public operations for Auto Movie Engine Composition Contact. */
export namespace AutoMovieEngineCompositionContact {
  /** One oriented pair of collider slots and its half-open active windows. */
  export interface IContinuousPair {
    /** The first collider's slot in the props' `shapes`. */
    readonly a: number;
    /** The second collider's slot in the props' `shapes`. */
    readonly b: number;
    /**
     * Nonempty, ascending, disjoint windows of positive width in seconds.
     *
     * @minItems 1
     */
    readonly windows: readonly IAutoMovieMotionInterval[];
  }

  /** Collider and pair slots fixed before binding the displayed paths. */
  export interface IContinuousProps {
    /** The colliders, one per slot. */
    readonly shapes: readonly IAutoMoviePhysicalShape[];
    /** The oriented slot pairs to resolve, each with its active windows. */
    readonly pairs: readonly IContinuousPair[];
  }

  /** Fixed pair geometry ready for the current world paths. */
  export interface IContinuousBinding {
    /** Binds one path per shape slot, in seconds on the windows' clock. */
    preparePaths(
      paths: readonly IAutoMovieResolveContactEvents.IContinuousPath[],
    ): IAutoMovieResult<
      IAutoMovieResolveContactEvents.IContinuousRead,
      IAutoMovieEngineKernelError<"count" | "path">,
      null
    >;
  }

  /**
   * Binds unique sphere or capsule pairs for earliest continuous contact.
   *
   * The declared orientation sets the witness direction. Hits identify the
   * input pair slots and include every proved tie in that order. An unresolved
   * pair that can precede or tie the earliest hit prevents a hit result.
   *
   * Each ordinary search intersects the active windows. A terminal query
   * selects closing states with `start < time && time <= end`.
   * Unsupported geometry and missing coverage become issues in relevant windows.
   */
  export function prepareContinuous(
    props: IContinuousProps,
  ): IAutoMovieResult<IContinuousBinding, IAutoMovieEngineKernelError<"pair" | "times">, null> {
    return admitKernelResult(prepareContinuousContact(props));
  }

  /**
   * Prepare to measure whether two displayed bodies meet: the least signed separation, in
   * metres, between every declared collider of one body's named segments (an
   * effector, such as a striking surface) and every declared collider of the
   * other's (a region), at their displayed world poses, by the native geometric
   * contact query. Negative is compression. A pair beyond the prediction
   * distance reads as no contact. The measurement is of the displayed bodies,
   * never of two landmarks, so a refused contact means the bodies did not
   * meet.
   *
   * @returns The reader of both sides' displayed poses and the time: the least
   *   separation and its colliders, and the contact record `auditOutcome` reads
   *   when the separation is within `tolerance` (an impulse of zero: a geometric
   *   touch, not a solved one).
   */
  export function prepareMeasure(
    input: IMeasureFixed,
  ): (
    a: IAutoMovieMeasureContact.ISide["segments"],
    b: IAutoMovieMeasureContact.ISide["segments"],
    t: number,
  ) => IAutoMovieMeasureContact.IResult {
    const sources: IPosedColliders = preparePosedColliders(input.a);
    const targets: IPosedColliders = preparePosedColliders(input.b);
    const prediction: number = input.prediction ?? 1;
    const tolerance: number = input.tolerance ?? 0;
    return (
      a: IAutoMovieMeasureContact.ISide["segments"],
      b: IAutoMovieMeasureContact.ISide["segments"],
      t: number,
    ): IAutoMovieMeasureContact.IResult => {
      const from: IAutoMoviePreparePhysicalGeometry.ICollider[] = sources(a);
      const to: IAutoMoviePreparePhysicalGeometry.ICollider[] = targets(b);
      if (from.length === 0 || to.length === 0)
        throw new Error(
          `No declared colliders between ${input.a.subject} and ${input.b.subject}`,
        );
      let best: IAutoMovieMeasureContact.IResult = {
        separation: Infinity,
        a: null,
        b: null,
        contact: null,
      };
      for (const source of from)
        for (const target of to) {
          const separation: number =
            input.queries.contact(source, target, t, prediction)?.separation ??
            Infinity;
          if (separation < best.separation)
            best = {
              separation,
              a: source.bone,
              b: target.bone,
              contact: null,
            };
        }
      return best.separation <= tolerance
        ? {
            ...best,
            contact: {
              a: { subject: input.a.subject, region: input.a.region },
              b: { subject: input.b.subject, region: input.b.region },
              time: t,
              impulse: 0,
            },
          }
        : best;
    };
  }

  /** What a measure is fixed to: all but the displayed poses and the time. */
  export interface IMeasureFixed extends Omit<
    IAutoMovieMeasureContact.IInput,
    "a" | "b" | "time"
  > {
    /** One body, without its displayed poses. */
    a: Omit<IAutoMovieMeasureContact.ISide, "segments">;

    /** The other body, without its displayed poses. */
    b: Omit<IAutoMovieMeasureContact.ISide, "segments">;
  }

  /**
   * Prepare the contacts of several moving weapons with several bodies that may each
   * carry one of those weapons, resolved together and in time order: who meets
   * what, and when.
   *
   * Every weapon is a sphere whose centre moves on its free path (the path it
   * takes until it meets something), or a capsule, a segment swept by that
   * radius, when it also gives the axis's other end: a shin, a forearm, any
   * limb segment that strikes along its length, so another body crossing the
   * segment between its ends is met, not passed between sparse points; a
   * tapered capsule's radius runs linearly from one end to the other, as a limb
   * narrows from one joint to the next. Every body is a signed distance at a
   * second, from a point and, for capsule weapons, from a segment (the least
   * signed distance over the segment's points). Both may depend on which
   * weapons have already stopped, because a stopped weapon changes the pose of
   * the body that carries it. The method is the event loop of impulse-based
   * simulation (Mirtich 1996, Impulse-based Dynamic Simulation of Rigid Body
   * Systems, ch. 3) with continuous collision detection for each candidate
   * (Redon, Kheddar and Coquillart 2002): find every moving weapon's first time
   * of impact against the bodies it does not belong to, stop only the earliest,
   * and re-evaluate every other weapon against the poses that stop produces,
   * until no weapon meets anything. Each first impact is found by a fixed-step
   * scan of the signed gap and a bracketed root search of the first crossing to
   * a nanosecond, so the result is deterministic; a
   * contact shorter than one step (a weapon and a body passing through each
   * other within it) is the scan's stated blind spot, so the step must stay
   * below the time either needs to cross the other's thickness. A weapon that
   * states the span it is live in (`from`, `to`) is scanned only on the scan's
   * own steps that reach into that span, since outside it the weapon meets
   * nothing; the steps are the same as a scan of the whole span, so the result
   * is too, and a performance of many strikes scans each strike over its own
   * window instead of over the whole performance. Since only the earliest
   * impact is stopped, each round reads the moving weapons' scans together, one
   * grid step at a time and in the order the weapons become live: the step at
   * which a first scan finds a contact ends the round, so no weapon is read
   * past the earliest impact, and one that becomes live after it cannot be
   * earlier. Ties in time are broken by the weapons' ids, and a weapon that
   * touches the moment another stops is stopped at that same second, so the
   * result does not depend on the order the weapons are listed in.
   *
   * A weapon may produce both endpoints together through `sample`; this
   * replaces its separate endpoint calls for that exact query. The declared
   * presence of `tail` still fixes its sphere or capsule kind. Samples are
   * recomputed at every query and after each committed stop, including when two
   * events share the same second.
   *
   * Initial penetration or touch is a contact. A body may explicitly certify
   * that this initial episode was resolved and is departing: either no new
   * entry occurs in this search, or a positive-gap witness precedes any new
   * entry. Only that pair is deferred until its witness; the scan clock, other
   * bodies and later entry remain unchanged. Unknown departure retains initial
   * reporting. The body's physical model owns this information because signed
   * distance alone cannot establish it.
   *
   * A contact is mutual. A weapon and the body that carries it are two measures
   * of one limb (a capsule and that body's signed distance), and they need not
   * agree to the millimetre, so of two limbs swung into each other one weapon
   * touches the other body before the other weapon touches back. When the part
   * a weapon meets carries a weapon of its own that is still moving (the body
   * says so through `carried`), that weapon stops at the same second against
   * the striker's body: neither limb is driven on into the one that has already
   * stopped on it.
   *
   * Weapons may be the capsules of one rigid part (`group`): an arm's upper
   * arm, forearm and fist. The part stops where any of its capsules first meets
   * a body, so once one stops, the others are scanned no more and give no
   * event: what they touch afterwards is the stopped part resting on the body
   * it met, not a second strike.
   *
   * This resolves simultaneous strikes consistently: two fists crossing each
   * other's arms, two shins meeting, a block that arrives first. It is a
   * kinematic resolution of contact times, not a force simulation.
   *
   * The weapons' scans advance in lockstep on one grid. A body that composes
   * itself at a second (`at`) is composed once at each grid second, by the
   * first scan that reads it there, and that frame serves every weapon read at
   * the same second; the frame is dropped with the step. Off-grid reads, such
   * as a contact's bracket, still ask `distance` and `axis`.
   *
   * @param input The weapons, the bodies and the grid's step.
   * @returns The reader of the span's start and end: the stops, in time order.
   * @throws {Error} When the span or the step is not positive, the scan grid's
   *   step count over the span exceeds the safe-integer range (a RangeError
   *   from the scan), a weapon id repeats, a weapon's live span ends before it
   *   begins, a tail radius is given without a tail or is negative, a sample
   *   changes its declared sphere/capsule kind, a capsule weapon meets a body
   *   that measures no segment, a departure witness is invalid, or a body names
   *   a carried weapon that is not its own.
   */
  export function prepareResolveEvents(
    input: Omit<IAutoMovieResolveContactEvents.IInput, "start" | "end">,
  ): (
    start: number,
    end: number,
  ) => IAutoMovieResolveContactEvents.IEvent[] {
    return prepareResolveContactEvents(input);
  }

  /**
   * Prepare the solved contacts acting at one time as inspection marks: for
   * each contact, one arrow per collider at the contact point, along the force
   * that collider receives, as long as the mean force times a stated scale.
   *
   * A receipt acts at `t` when the solver measured it: its latest
   * completed step at or before `t`, within that step's duration, has a
   * positive finite impulse and no positive separation. Both arrows start at
   * that step's point and are `metresPerNewton` times the step's mean force,
   * its impulse over its duration, long. The first collider's arrow points
   * against the step's normal and the second collider's along it, because the
   * normal runs from the first toward the second and each is pushed away from
   * the other. Geometric receipts, which assert no impulse, draw nothing.
   *
   * Each mark has kind `contact`, label `contact force`, colour teal `00c2a8`
   * and the path `<body>/<bone>/contact/<receipt id>` of the collider it acts
   * on, first collider first, in world metres and unanchored, so selecting a
   * body selects the force it received whatever order the receipt names the
   * pair in. A collider's mark is flagged when `ownership` shows its segment
   * dynamic at the step, its segment's latest event at or before the step being
   * `dynamic`, and the step states that it received none of the solved impulse,
   * as when an exaggerated mode's response rounds the impulse to zero: the
   * solver measured a force that body never felt. The compliant solver gives a
   * static or kinematic side no impulse by design and states zero for it, so
   * such a side, including a segment without history such as the floor, is
   * never flagged; a step without the statement is a direct native measurement
   * and is not flagged; without `ownership` no mark is flagged, because a
   * stated zero alone cannot tell a rounded dynamic body from a static one.
   *
   * A rigid impact arrests a body within one step, so its mean force can be
   * tens of times its resting weight and no single scale draws both inside a
   * frame. With `maximumLength`, an arrow that would be longer keeps its
   * direction and is drawn at that length under kind `contact/clamped`, colour
   * dark teal `007a6a` and label `contact force clamped at <length> m (at least
   * <length / metresPerNewton> N)`, so a clamped arrow is never read at its
   * drawn length; `marks=contact` still selects it, because the kind lies
   * beneath `contact`. Clamping is not an anomaly and leaves the flag to the
   * transfer rule.
   *
   * It throws for a scale or a maximum length that is not positive and for an
   * acting step without a positive duration.
   *
   * @param props.receipts Contact episodes, as the composition's contact
   *   measurement and the solver record them.
   * @param props.metresPerNewton Arrow length per newton of mean force.
   * @param props.maximumLength Optional longest drawn arrow in metres.
   * @param props.ownership Optional ownership history of the same performance,
   *   which decides which sides are dynamic.
   * @returns The reader of the drawn film time, seconds: two marks per acting
   *   contact, in the receipts' order.
   */
  export function prepareMarkContacts(
    props: Omit<IAutoMovieMarkContacts.IProps, "time">,
  ): (t: number) => IAutoMovieMark[] {
    const prepared = prepareMarkContactsOutcome(props);
    if (!prepared.success) throw new Error(prepared.errors[0]!.reason);
    return (t) => {
      const sampled = prepared.value(t);
      if (!sampled.success) throw new Error(sampled.errors[0]!.reason);
      return sampled.value;
    };
  }

  /** Prepare inspection marks with located findings and independently sampled marks. */
  export function prepareMarkContactsOutcome(
    props: Omit<IAutoMovieMarkContacts.IProps, "time">,
  ): IAutoMovieResult<SampleMarks, IAutoMovieConstraintError, null> {
    const errors: IAutoMovieConstraintError[] = [];
    if (props.metresPerNewton <= 0)
      errors.push(markRange(
        "$input.metresPerNewton",
        props.metresPerNewton,
        `markAutoMovieContacts: metres per newton ${props.metresPerNewton} is not positive`,
        "Use a positive length in metres per newton",
      ));
    const maximum: number | undefined = props.maximumLength;
    if (maximum !== undefined && maximum <= 0)
      errors.push(markRange(
        "$input.maximumLength",
        maximum,
        `markAutoMovieContacts: maximum length ${maximum} is not positive`,
        "Use a positive maximum arrow length in metres",
      ));
    if (errors.length !== 0) return { success: false, value: null, errors };
    const clamped: string =
      maximum === undefined
        ? ""
        : `contact force clamped at ${maximum} m (at least ${Number((maximum / props.metresPerNewton).toPrecision(3))} N)`;

    const episodes: readonly IContactEpisode[] = props.receipts.flatMap(
      (receipt: IAutoMovieContactReceipt, index: number): IContactEpisode[] =>
        receipt.source !== "solver"
          ? []
          : [
              {
                receipt,
                index,
                steps: receipt.samples ?? [],
                sides: (["a", "b"] as const).map(
                  (side: "a" | "b"): IContactSide => ({
                    side,
                    path: `${receipt[side].body}/${receipt[side].bone}/contact/${receipt.id}`,
                    dynamic: prepareDynamic(
                      props.ownership,
                      receipt[side].body,
                      receipt[side].bone,
                    ),
                  }),
                ),
              },
            ],
    );
    const sample: SampleMarks = (t) => {
      const marks: IAutoMovieMark[] = [];
      const errors: IAutoMovieConstraintError[] = [];
      for (const { receipt, index, steps, sides } of episodes) {
        let stepIndex = steps.length - 1;
        while (stepIndex >= 0 && !(steps[stepIndex]!.start <= t + 1e-9))
          --stepIndex;
        const step = steps[stepIndex];
        if (step === undefined || step.impulse <= 0 || step.separation > 0)
          continue;
        if (step.end <= step.start) {
          errors.push(markRange(
            `$input.receipts[${index}].samples[${stepIndex}].end`,
            step.end,
            `markAutoMovieContacts: contact ${receipt.id} has a step without a positive duration`,
            `Use a step end later than its start at ${step.start} seconds`,
          ));
          continue;
        }
        if (t >= step.end) continue;
        const scaled: number =
        (step.impulse / (step.end - step.start)) * props.metresPerNewton;

      // Past the stated maximum the arrow keeps its direction and declares its clamp in its kind.
        const clamp: boolean = maximum !== undefined && scaled > maximum;
        const length: number = clamp ? maximum! : scaled;

      // The normal runs from a toward b, so a is pushed against it and b along it.
        for (const { side, path, dynamic } of sides) {
          const sign: number = side === "a" ? -length : length;
          marks.push({
          path,
          kind: clamp ? "contact/clamped" : "contact",
          label: clamp ? clamped : "contact force",
          color: clamp ? 0x007a6a : 0x00c2a8,
          shape: {
            type: "arrows",
            origins: [step.point.x, step.point.y, step.point.z],
            vectors: [
              step.normal.x * sign,
              step.normal.y * sign,
              step.normal.z * sign,
            ],
          },
          // A stated zero is an anomaly only for a side that was dynamic and so was owed the impulse.
          flagged:
            step.appliedImpulse?.[side] === 0 && dynamic(step.start),
          anchor: null,
        });
        }
      }
      return errors.length === 0
        ? { success: true, value: marks }
        : { success: false, value: marks.length === 0 ? null : marks, errors };
    };
    return { success: true, value: sample };
  }

  /**
   * Prepare the support wrenches governing one time as inspection marks: the
   * force the controller allocated to actual floor witnesses, and any shortfall
   * from what it requested.
   *
   * A body's wrench governs `t` when it is that body's latest record at
   * or before `t` and `t` lies before its time plus `interval`,
   * the cache step the controller allocated it for. Its allocated force is an
   * arrow from the recorded centre of mass, `metresPerNewton` times the force;
   * a zero allocation draws no such arrow. When the residual force exceeds the
   * optimisation error the allocator itself admits, 1e-6 of its scale, taken
   * here as the larger of 1 N and the requested force because the record keeps
   * no lever to restore the moment term, a second arrow starts at the allocated
   * arrow's tip, so the two arrows add up to the requested force. A body with
   * no witnesses therefore draws only its whole request as shortfall. Moments
   * are not drawn. Both quantities are motor demand before native caps and
   * integration, not measured load; `markContacts` draws the force contacts
   * actually transferred.
   *
   * The allocated mark has kind `support/allocated`, label `allocated support
   * force`, colour slate blue `7b68ee` and path `<body>/support/allocated`. The
   * shortfall mark has kind `support/shortfall`, label `support force
   * shortfall`, colour dark orange `ff8c00`, path `<body>/support/shortfall`
   * and is flagged, because a request the floor witnesses could not carry is an
   * anomaly. Both are in world metres and unanchored, in the order each body's
   * first record appears.
   *
   * It throws for an interval or a scale that is not positive.
   *
   * @param props.wrenches Support wrench records of a physics cache or
   *   playback.
   * @param props.interval The cache step each record governs.
   * @param props.metresPerNewton Arrow length per newton.
   * @returns The reader of the drawn film time, seconds: up to two marks per
   *   governed body.
   */
  export function prepareMarkSupportWrenches(
    props: Omit<IAutoMovieMarkSupportWrenches.IProps, "time">,
  ): (t: number) => IAutoMovieMark[] {
    const prepared = prepareMarkSupportWrenchesOutcome(props);
    if (!prepared.success) throw new Error(prepared.errors[0]!.reason);
    return (t) => {
      const sampled = prepared.value(t);
      if (!sampled.success) throw new Error(sampled.errors[0]!.reason);
      return sampled.value;
    };
  }

  /** Prepare support-force marks from the admitted interval and arrow scale. */
  export function prepareMarkSupportWrenchesOutcome(
    props: Omit<IAutoMovieMarkSupportWrenches.IProps, "time">,
  ): IAutoMovieResult<SampleMarks, IAutoMovieConstraintError, null> {
    const errors: IAutoMovieConstraintError[] = [];
    if (props.interval <= 0)
      errors.push(markRange(
        "$input.interval",
        props.interval,
        `markAutoMovieSupportWrenches: interval ${props.interval} is not positive`,
        "Use a positive recorded support interval",
      ));
    if (props.metresPerNewton <= 0)
      errors.push(markRange(
        "$input.metresPerNewton",
        props.metresPerNewton,
        `markAutoMovieSupportWrenches: metres per newton ${props.metresPerNewton} is not positive`,
        "Use a positive length in metres per newton",
      ));
    if (errors.length !== 0) return { success: false, value: null, errors };

    // Records are ordered by time, so the last one at or before the time is each
    // body's latest, and the bodies stand in the order of their first records.
    const bodies = new Map<string, IWrenchBody>();
    for (const wrench of props.wrenches) {
      const body = wrench.body;
      const entry = bodies.get(body);
      if (entry !== undefined) entry.wrenches.push(wrench);
      else
        bodies.set(body, {
          wrenches: [wrench],
          allocated: prepareArrow(body, "allocated", props.metresPerNewton),
          shortfall: prepareArrow(body, "shortfall", props.metresPerNewton),
        });
    }
    const sample: SampleMarks = (t) => {
      const marks: IAutoMovieMark[] = [];
      for (const body of bodies.values()) {
        let wrench: IAutoMoviePhysicalSupportWrench | undefined;
        for (const candidate of body.wrenches)
        if (candidate.time <= t + 1e-9) wrench = candidate;
        if (wrench === undefined || t - wrench.time >= props.interval) continue;
        const allocated: IAutoMovieVector3 = wrench.allocated.force;
        const tip: IAutoMovieVector3 = {
          x: wrench.origin.x + allocated.x * props.metresPerNewton,
          y: wrench.origin.y + allocated.y * props.metresPerNewton,
          z: wrench.origin.z + allocated.z * props.metresPerNewton,
        };
        if (norm(allocated) > 0)
        marks.push(body.allocated(wrench.origin, allocated));

      // Shortfall beyond the allocator's admitted optimisation error.
        const admitted: number = 1e-6 * Math.max(1, norm(wrench.requested.force));
        if (norm(wrench.residual.force) > admitted)
        marks.push(body.shortfall(tip, wrench.residual.force));
      }
      return { success: true, value: marks };
    };
    return { success: true, value: sample };
  }

  type SampleMarks = (t: number) => IAutoMovieResult<
    IAutoMovieMark[],
    IAutoMovieConstraintError,
    IAutoMovieMark[] | null
  >;

  function markRange(path: string, value: number, reason: string, fix: string): IAutoMovieConstraintError {
    return { domain: "constraint", kind: "range", severity: "error", path, value, expected: fix, reason, fix };
  }

  /*
   * A side's colliders at its displayed poses.
   */
  type IPosedColliders = (
    segments: IAutoMovieMeasureContact.ISide["segments"],
  ) => IAutoMoviePreparePhysicalGeometry.ICollider[];

  /*
   * Prepare the colliders of a side's named segments.
   */
  function preparePosedColliders(side: IMeasureFixed["a"]): IPosedColliders {
    const named: readonly IAutoMoviePhysicalSegment[] =
      side.profile.segments.filter(
        (segment: IAutoMoviePhysicalSegment): boolean =>
          side.bones.includes(segment.bone),
      );
    return (
      segments: IAutoMovieMeasureContact.ISide["segments"],
    ): IAutoMoviePreparePhysicalGeometry.ICollider[] =>
      named.flatMap(
        (
          segment: IAutoMoviePhysicalSegment,
        ): IAutoMoviePreparePhysicalGeometry.ICollider[] => {
          const pose: IAutoMovieRigidTransform | undefined =
            segments[segment.bone];
          if (!pose)
            throw new Error(
              `Missing displayed pose ${side.subject}.${segment.bone}`,
            );
          return segment.shapes.map(
            (
              shape: IAutoMoviePhysicalShape,
            ): IAutoMoviePreparePhysicalGeometry.ICollider => ({
              body: side.subject,
              bone: segment.bone,
              shape,
              pose,
            }),
          );
        },
      );
  }

  /*
   * One solved contact's steps and its two sides.
   */
  interface IContactEpisode {
    receipt: IAutoMovieContactReceipt;
    index: number;
    steps: NonNullable<IAutoMovieContactReceipt["samples"]>;
    sides: readonly IContactSide[];
  }

  /*
   * One side of a contact: its mark's path and whether it is dynamic at a time.
   */
  interface IContactSide {
    side: "a" | "b";
    path: string;
    dynamic: (t: number) => boolean;
  }

  /*
   * Prepare whether a segment's latest ownership event at or before a time is
   * dynamic; no history means static.
   */
  function prepareDynamic(
    ownership: IAutoMovieMarkContacts.IProps["ownership"],
    body: string,
    bone: string,
  ): (t: number) => boolean {
    const history: readonly IAutoMoviePhysicalOwnershipEvent[] = (
      ownership ?? []
    ).filter(
      (event: IAutoMoviePhysicalOwnershipEvent): boolean =>
        event.body === body && event.bone === bone,
    );
    return (t: number): boolean => {
      let kind: IAutoMoviePhysicalOwnershipEvent["kind"] | undefined;
      for (const event of history) if (event.time <= t + 1e-9) kind = event.kind;
      return kind === "dynamic";
    };
  }

  /*
   * One body's support wrenches in time and its two arrows.
   */
  interface IWrenchBody {
    wrenches: IAutoMoviePhysicalSupportWrench[];
    allocated: IArrow;
    shortfall: IArrow;
  }

  /*
   * One unanchored world arrow of a support force from its origin.
   */
  type IArrow = (
    origin: IAutoMovieVector3,
    force: IAutoMovieVector3,
  ) => IAutoMovieMark;

  /*
   * Prepare a body's unanchored world arrows of a support force, scaled to
   * metres.
   */
  function prepareArrow(
    body: string,
    part: "allocated" | "shortfall",
    metresPerNewton: number,
  ): IArrow {
    const path: string = `${body}/support/${part}`;
    const kind: string = `support/${part}`;
    const allocated: boolean = part === "allocated";
    return (
      origin: IAutoMovieVector3,
      force: IAutoMovieVector3,
    ): IAutoMovieMark => ({
      path,
      kind,
      label: allocated ? "allocated support force" : "support force shortfall",
      color: allocated ? 0x7b68ee : 0xff8c00,
      shape: {
        type: "arrows",
        origins: [origin.x, origin.y, origin.z],
        vectors: [
          force.x * metresPerNewton,
          force.y * metresPerNewton,
          force.z * metresPerNewton,
        ],
      },
      flagged: !allocated,
      anchor: null,
    });
  }

  /*
   * Euclidean length of a world vector.
   */
  function norm(vector: IAutoMovieVector3): number {
    return Math.hypot(vector.x, vector.y, vector.z);
  }
}

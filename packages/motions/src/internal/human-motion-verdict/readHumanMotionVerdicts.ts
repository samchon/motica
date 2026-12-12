import { AutoMovieEngineFilmTolerance } from "@automovie/engine";
import type {
  IAutoMovieConstraintError,
  IAutoMovieMotionHumanAudit,
  IAutoMovieMotionHumanAuditContact,
  IAutoMovieMotionHumanAuditMeasure,
  IAutoMovieMotionHumanAuditMotion,
  IAutoMovieMotionHumanAuditRange,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPropOutcome,
  IAutoMovieMotionHumanSimulation,
  IAutoMovieMotionHumanVerdicts,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import type { IHumanAuditPartners } from "../collider-audit/IHumanAuditPartners";
import { measureHumanAuditPartnerPair } from "../collider-audit/measureHumanAuditPartnerPair";
import { placeHumanAuditPartners } from "../collider-audit/placeHumanAuditPartners";
import { HUMAN_AUDIT_PLANT_SPEED } from "../floor-contact-audit/HUMAN_AUDIT_PLANT_SPEED";
import { measureHumanAuditFootContact } from "../floor-contact-audit/measureHumanAuditFootContact";
import { HUMAN_FOOT_BEARING } from "../foot-support/HUMAN_FOOT_BEARING";
import { measureHumanAuditJointRange } from "../joint-range-audit/measureHumanAuditJointRange";
import { measureHumanAuditUnloadedRange } from "../joint-range-audit/measureHumanAuditUnloadedRange";
import { prepareHumanAuditFilmTime } from "../motion-audit-timing/prepareHumanAuditFilmTime";
import { prepareHumanVerdictsSpan } from "../motion-audit-timing/prepareHumanVerdictsSpan";
import { readHumanAuditSampleTimes } from "../motion-audit-timing/readHumanAuditSampleTimes";
import { readHumanAuditTimingFaults } from "../motion-audit-timing/readHumanAuditTimingFaults";
import { readHumanAuditUnsolvedIntervals } from "../motion-audit-timing/readHumanAuditUnsolvedIntervals";
import { solvedHumanAuditSpans } from "../motion-audit-timing/solvedHumanAuditSpans";
import { HUMAN_AUDIT_TURN_SNAP } from "../motion-continuity-audit/HUMAN_AUDIT_TURN_SNAP";
import { measureHumanAuditBoneSpin } from "../motion-continuity-audit/measureHumanAuditBoneSpin";
import { HUMAN_PERFORMANCE_INSTANCES } from "../performance-playback/HUMAN_PERFORMANCE_INSTANCES";
import { HUMAN_AUDIT_STATIC_SUPPORT_SHARE } from "../support-balance-audit/HUMAN_AUDIT_STATIC_SUPPORT_SHARE";
import { measureHumanAuditStatics } from "../support-balance-audit/measureHumanAuditStatics";
import type { HumanVerdictPlace } from "./HumanVerdictPlace";
import type { IHumanVerdictAuditAction } from "./IHumanVerdictAuditAction";
import type { IHumanVerdictPlayed } from "./IHumanVerdictPlayed";
import { humanVerdictAuditAction } from "./humanVerdictAuditAction";
import { isHumanVerdictAirborne } from "./isHumanVerdictAirborne";
import { prepareHumanVerdictInWater } from "./prepareHumanVerdictInWater";
import { prepareHumanVerdictMotion } from "./prepareHumanVerdictMotion";
import { prepareHumanVerdictPlace } from "./prepareHumanVerdictPlace";
import { runHumanMotionAudit } from "./runHumanMotionAudit";
import { HumanMotionBound } from "../human-refusal-diagnostics/HumanMotionBound";

/** Read each physical bound over the requested film span. */
export function readHumanMotionVerdicts(
  performance: IAutoMovieMotionHumanVerdicts.IPerformance,
  rate: number,
  span?: IAutoMovieMotionHumanVerdicts.IOfSpan,
  sampled?: (bones: IAutoMovieMotionHumanVerdicts.IActingRhythmView["bones"]) => void,
): IAutoMovieMotionHumanVerdicts.IReport {
  const start: number = span?.start ?? 0;
  const end: number = span?.end ?? performance.end;
  HumanMotionBound.within(
    "span.from",
    start,
    0,
    performance.end,
    "s",
  );
  HumanMotionBound.within(
    "span.to",
    end,
    start,
    performance.end,
    "s",
  );
  const simulations: readonly IAutoMovieMotionHumanSimulation[] =
    performance.simulations?.() ?? [];
  const people: IAutoMovieMotionHumanVerdicts.IPerformance["performers"] =
    performance.performers;
  const played: readonly IHumanVerdictPlayed[] = people.map((person): IHumanVerdictPlayed => {
    const { subject, body } = person;
    const segments: readonly IAutoMovieMotionHumanVerdicts.ISegment[] =
      performance.segments(subject);
    const spans: readonly IHumanVerdictAuditAction[] = segments.map(humanVerdictAuditAction);
    return {
      subject,
      segments,
      spans,
      audit: simulations.length === 0
        ? spans
        : solvedHumanAuditSpans(spans, subject, body, simulations),
      water: prepareHumanVerdictInWater(segments),
    };
  });
  const film: IAutoMovieMotionHumanAuditMotion = prepareHumanVerdictMotion(
    performance,
    played,
  );
  const motion: IAutoMovieMotionHumanAuditMotion = prepareHumanVerdictsSpan(
    film,
    start,
    end,
  );
  const { duration, absolute }: ReturnType<typeof prepareHumanAuditFilmTime> =
    prepareHumanAuditFilmTime(start, end);
  const times: number[] = readHumanAuditSampleTimes(0, motion.end, rate);
  const sampleCount: number = times.length;
  // On an unpatched AutoMovieMotionHumanPerformance, bones(t) is the forward
  // kinematics of pose(t). Evaluating pose(t) once per shared grid instant and
  // deriving world bones from that pose serves every audit check without
  // re-solving postures, IK refits, or forward kinematics.
  const unifiedPoseBones: boolean =
    HUMAN_PERFORMANCE_INSTANCES.has(performance) &&
    !Object.prototype.hasOwnProperty.call(performance, "pose") &&
    !Object.prototype.hasOwnProperty.call(performance, "bones");
  interface IGridCache {
    readonly body: IAutoMovieMotionHumanBody;
    readPose?: (t: number) => IAutoMoviePose;
    readBones?: (t: number) => IAutoMovieResolvedBones;
    readonly poses: (IAutoMoviePose | undefined)[];
    readonly bones: (IAutoMovieResolvedBones | undefined)[];
  }
  const caches: Map<string, IGridCache> = new Map();
  for (let p: number = 0; p < people.length; ++p) {
    const person = people[p]!;
    caches.set(person.subject, {
      body: person.body,
      poses: new Array<IAutoMoviePose | undefined>(sampleCount),
      bones: new Array<IAutoMovieResolvedBones | undefined>(sampleCount),
    });
  }
  function gridPlace(t: number): number {
    const place: number =
      t === duration ? sampleCount - 1 : Math.round(t * rate);
    return times[place] === t ? place : -1;
  }
  function readCachedPose(
    subject: string,
  ): (t: number) => IAutoMoviePose {
    const entry: IGridCache | undefined = caches.get(subject);
    if (entry === undefined) {
      const read: (t: number) => IAutoMoviePose = performance.pose(subject);
      return (t: number): IAutoMoviePose => read(absolute(t));
    }
    const read: (t: number) => IAutoMoviePose =
      entry.readPose ?? (entry.readPose = performance.pose(subject));
    return (t: number): IAutoMoviePose => {
      const place: number = gridPlace(t);
      if (place < 0) return read(absolute(t));
      let value: IAutoMoviePose | undefined = entry.poses[place];
      if (value === undefined) {
        value = read(absolute(t));
        entry.poses[place] = value;
      }
      return value;
    };
  }
  function readCachedBones(
    subject: string,
  ): (t: number) => IAutoMovieResolvedBones {
    const entry: IGridCache | undefined = caches.get(subject);
    if (entry === undefined) return motion.bones(subject);
    if (unifiedPoseBones) {
      const readPose: (t: number) => IAutoMoviePose =
        entry.readPose ?? (entry.readPose = performance.pose(subject));
      return (t: number): IAutoMovieResolvedBones => {
        const place: number = gridPlace(t);
        if (place < 0) {
          const readBones: (t: number) => IAutoMovieResolvedBones =
            entry.readBones ?? (entry.readBones = motion.bones(subject));
          return readBones(t);
        }
        let bones: IAutoMovieResolvedBones | undefined = entry.bones[place];
        if (bones === undefined) {
          let pose: IAutoMoviePose | undefined = entry.poses[place];
          if (pose === undefined) {
            pose = readPose(absolute(t));
            entry.poses[place] = pose;
          }
          bones = entry.body.poseResolution.resolveMap(pose);
          entry.bones[place] = bones;
        }
        return bones;
      };
    }
    const readBones: (t: number) => IAutoMovieResolvedBones =
      entry.readBones ?? (entry.readBones = motion.bones(subject));
    return (t: number): IAutoMovieResolvedBones => {
      const place: number = gridPlace(t);
      if (place < 0) return readBones(t);
      let bones: IAutoMovieResolvedBones | undefined = entry.bones[place];
      if (bones === undefined) {
        bones = readBones(t);
        entry.bones[place] = bones;
      }
      return bones;
    };
  }
  const cachedMotion: IAutoMovieMotionHumanAuditMotion = {
    end: motion.end,
    segments: motion.segments.bind(motion),
    ...(motion.support === undefined
      ? {}
      : { support: motion.support.bind(motion) }),
    ...(motion.water === undefined ? {} : { water: motion.water.bind(motion) }),
    bones: readCachedBones,
  };
  // Range and unloaded read the canonical pose.
  const posed: IAutoMovieMotionHumanAuditRange.IPosed = {
    end: duration,
    pose: readCachedPose,
  };
  const findings: IAutoMovieMotionHumanVerdicts.IFinding[] = [];
  const errors: IAutoMovieConstraintError[] = [];
  function measured(
    subject: string,
    place: (t: number) => HumanVerdictPlace,
    check: string,
    measure: IAutoMovieMotionHumanAuditMeasure,
    limit: number,
  ): IAutoMovieMotionHumanVerdicts.IFinding[] {
    return measure.value > limit + 1e-9
      ? [
          {
            check,
            subject,
            ...place(absolute(measure.time)),
            value: measure.value,
            limit,
            time: absolute(measure.time),
            where: measure.where,
          },
        ]
      : [];
  }

  // Each person's actions, and the reader of the one a second lies in.
  const places: readonly ((t: number) => HumanVerdictPlace)[] = played.map(
    ({ segments }) => prepareHumanVerdictPlace(segments),
  );
  for (let p: number = 0; p < people.length; ++p) {
    const person = people[p]!;
    const who: string = person.subject;
    const { segments, spans }: IHumanVerdictPlayed = played[p]!;
    const place: (t: number) => HumanVerdictPlace = places[p]!;
    const airborne: boolean = isHumanVerdictAirborne(segments);
    for (const fault of readHumanAuditTimingFaults(spans))
      findings.push({
        check: "timing",
        subject: who,
        act: "",
        instance: 0,
        value: 0,
        limit: 0,
        time: 0,
        where: fault,
      });
    const report: IAutoMovieMotionHumanAudit.IReport =
      runHumanMotionAudit(cachedMotion, who, person.body, {
        rate,
        limits: airborne
          ? { floor: null, slip: null, lift: null, balance: null }
          : {},
      });
    for (const error of report.errors ?? []) placeError(error);
    for (const finding of report.findings)
      findings.push(
        ...measured(who, place, finding.check, finding, finding.limit),
      );
    if (!airborne) {
      // A foot the solver owns is judged by the solver's contacts: the
      // plant, skate and unloaded readings run outside those spans only.
      for (const unsolved of readHumanAuditUnsolvedIntervals(
        simulations,
        who,
        start,
        end,
      )) {
        const fullSpan: boolean =
          unsolved.start === start && unsolved.end === end;
        const piece: IAutoMovieMotionHumanAuditMotion = fullSpan
          ? cachedMotion
          : prepareHumanVerdictsSpan(film, unsolved.start, unsolved.end);
        const contact: IAutoMovieMotionHumanAuditContact.IResult =
          measureHumanAuditFootContact(piece, who, person.body, rate);
        const piecePosed: IAutoMovieMotionHumanAuditRange.IPosed = fullSpan
          ? posed
          : {
              end: unsolved.end - unsolved.start,
              pose: (subject: string): ((t: number) => IAutoMoviePose) => {
                const read: (t: number) => IAutoMoviePose =
                  posed.pose(subject);
                return (t: number): IAutoMoviePose =>
                  read(unsolved.start - start + t);
              },
            };
        for (const [check, reading, limit] of [
          ["skate", contact.skate, HUMAN_AUDIT_PLANT_SPEED],
          ["loose", contact.loose, HUMAN_AUDIT_PLANT_SPEED],
          ["afloat", contact.afloat, HUMAN_FOOT_BEARING],
          [
            "unloaded",
            measureHumanAuditUnloadedRange(
              piece,
              piecePosed,
              who,
              rate,
            ).overshoot,
            AutoMovieEngineFilmTolerance.RANGE,
          ],
        ] as const)
          findings.push(
            ...measured(
              who,
              place,
              check,
              {
                ...reading,
                time: unsolved.start - start + reading.time,
              },
              limit,
            ),
          );
      }
      findings.push(
        ...measured(
          who,
          place,
          "statics",
          measureHumanAuditStatics(
            cachedMotion,
            who,
            person.body,
            rate,
          ),
          HUMAN_AUDIT_STATIC_SUPPORT_SHARE *
            person.body.measure.stature,
        ),
      );
    }
    findings.push(
      ...measured(
        who,
        place,
        "range",
        measureHumanAuditJointRange(posed, who, rate).overshoot,
        AutoMovieEngineFilmTolerance.RANGE,
      ),
      ...measured(
        who,
        place,
        "turn",
        measureHumanAuditBoneSpin(cachedMotion, who).turn,
        HUMAN_AUDIT_TURN_SNAP,
      ),
    );
    // Poses are no longer needed after range/unloaded checks finish; keep only
    // cached world bones for the partner sweep below.
    caches.get(who)!.poses.length = 0;
  }
  // Each person is placed once at every sample for all their partners; only
  // the pairs whose boxes meet are read, in pair order, as a pair apart at
  // every sample reads no depth.
  const { placed, candidates }: IHumanAuditPartners = placeHumanAuditPartners(
    cachedMotion,
    people,
    times,
  );
  for (const { one, other, meets } of candidates) {
    const partner: ReturnType<typeof measureHumanAuditPartnerPair> =
      measureHumanAuditPartnerPair(placed[one]!, placed[other]!, times, meets);
    if (!partner.success) for (const error of partner.errors) placeError(error);
    findings.push(
      ...measured(
        `${people[one]!.subject}+${people[other]!.subject}`,
        places[one]!,
        "partner",
        partner.value.worst,
        AutoMovieEngineFilmTolerance.SELF,
      ),
    );
  }

  // Every launched prop's flights, those still airborne at the end apart.
  const launched: string[] = [];
  for (const { segments } of played)
    for (const s of segments)
      for (const l of s.motion.launches)
        if (!launched.includes(l.prop)) launched.push(l.prop);
  const unended: string[] = [];
  for (const prop of launched)
    for (const f of performance.flights(prop)) {
      const last: IAutoMovieMotionHumanPropOutcome.ILeg | undefined =
        f.legs?.at(-1);
      if (
        f.supersededAt === undefined &&
        (f.end === Infinity ||
          (last?.segment.kind === "flight" && last.end === Infinity))
      )
        unended.push(`${prop}@${f.launch.toFixed(3)}`);
    }
  sampled?.((subject: string): ((t: number) => IAutoMovieResolvedBones) => {
    const bones = readCachedBones(subject);
    return (t: number): IAutoMovieResolvedBones => {
      const relative: number = t - start;
      const place: number = t === end ? sampleCount - 1 : Math.round(relative * rate);
      const onGrid: number | undefined = times[place];
      return bones(onGrid !== undefined && absolute(onGrid) === t ? onGrid : relative);
    };
  });
  return {
    clean: findings.length === 0 && errors.length === 0,
    findings,
    unended,
    ...(errors.length === 0 ? {} : { errors }),
  };

  function placeError(error: IAutoMovieConstraintError): void {
    const time: number | undefined = error.location?.filmTime;
    errors.push(time === undefined ? error : { ...error, location: { ...error.location, filmTime: absolute(time) } });
  }
}

import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionInterval,
} from "@automovie/interface";

import { prepareReadHumanFrame } from "../frame-composition/prepareReadHumanFrame";
import { refuseHumanMissing } from "../human-performance-reading/refuseHumanMissing";
import type { HumanGroupPreparedTranslation } from "./HumanGroupPreparedTranslation";
import type { IHumanGroupArticulation } from "./IHumanGroupArticulation";
import type { IHumanGroupEdge as IEdge } from "./IHumanGroupEdge";
import type { IHumanGroupEndpoint as IEndpoint } from "./IHumanGroupEndpoint";
import type { IHumanGroupPairPhases } from "./IHumanGroupPairPhases";
import type { IHumanGroupPlaced } from "./IHumanGroupPlaced";
import type { IHumanGroupPlacedEdge as IPlacedEdge } from "./IHumanGroupPlacedEdge";
import type { IHumanGroupPose as IGroupPose } from "./IHumanGroupPose";
import { NO_EDGES } from "./NO_EDGES";
import { admitHumanGroupArticulation } from "./admitHumanGroupArticulation";
import { admitHumanGroupPhases } from "./admitHumanGroupPhases";
import { alignHumanGroupRoots } from "./alignHumanGroupRoots";
import { indexGroupContactPairs } from "./indexGroupContactPairs";
import { prepareHumanGroupEndpoint } from "./prepareHumanGroupEndpoint";
import { prepareHumanGroupPose } from "./prepareHumanGroupPose";
import { prepareHumanGroupRoleSpeeds } from "./prepareHumanGroupRoleSpeeds";
import { prepareHumanGroupTranslation } from "./prepareHumanGroupTranslation";
import { readHumanGroupPhaseBoundaries } from "./readHumanGroupPhaseBoundaries";
import { readHumanGroupTranslationCurve } from "./readHumanGroupTranslationCurve";
import { refuseHumanGroupContact as refuse } from "./refuseHumanGroupContact";
import { requireHumanGroupSpan } from "./requireHumanGroupSpan";

/** Planar alignment and the window awaiting group admission. */
interface IStagedGroup {
  axis: string;
  cast: ReadonlyMap<string, IAutoMovieMotionHumanSegment.IPerson>;
  edges: readonly IEdge[];
  first: number;
  last: number;
}

/** Stage the planar placement and bind the final display admission of each group. */
export function prepareHumanGroupContacts(
  people: readonly IAutoMovieMotionHumanSegment.IPerson[],
  declarations: readonly IAutoMovieMotionHumanPerformance.IGroupContacts[],
): IAutoMovieResult<
  () => IAutoMovieResult<NonNullable<IAutoMovieMotionHumanPerformanceState["groupContacts"]>, IAutoMovieMotionError>,
  IAutoMovieMotionError
> {
  const stageErrors: IAutoMovieMotionError[] = [];
  const stageWarnings: IAutoMovieMotionError[] = [];
  const performers: Map<string, IAutoMovieMotionHumanSegment.IPerson> = new Map(
    people.map((person) => [person.performer.subject, person]),
  );
  const seen: Set<string> = new Set();
  const groups: IStagedGroup[] = [];
  for (const [index, declaration] of declarations.entries()) {
    const axis: string = `groupContacts[${index}]`;
    const declared: readonly string[] = [
      ...declaration.members,
      ...declaration.contacts.flatMap(({ a, b }): string[] => [a.subject, b.subject]),
      ...(declaration.anchor === undefined ? [] : [declaration.anchor]),
    ];
    for (const subject of declared)
      if (!performers.has(subject))
        throw refuseHumanMissing("performer", subject, [...performers.keys()], axis);
    const staged: ReturnType<typeof stage> = stage(declaration, axis);
    if (staged.warnings !== undefined) stageWarnings.push(...staged.warnings);
    if (staged.success) groups.push(staged.value);
    else {
      const first: IAutoMovieMotionHumanPerformance.IGroupContact | undefined = declaration.contacts.reduce<IAutoMovieMotionHumanPerformance.IGroupContact | undefined>(
        (soonest, edge) => soonest === undefined || edge.start < soonest.start ? edge : soonest,
        undefined,
      );
      const subject: string | undefined = first?.a.subject ?? declaration.members[0];
      for (const error of staged.errors)
        stageErrors.push(locate(error, subject, Math.max(0, first?.start ?? 0)));
    }
  }

  return stageErrors.length === 0
    ? { success: true, value: settle, warnings: stageWarnings }
    : { success: false, value: settle, errors: stageErrors, warnings: stageWarnings };

  function stage(
    declaration: IAutoMovieMotionHumanPerformance.IGroupContacts,
    axis: string,
  ): IAutoMovieResult<IStagedGroup, IAutoMovieMotionError, null> {
    const cast: Map<string, IAutoMovieMotionHumanSegment.IPerson> = new Map();
    for (const subject of declaration.members) {
      if (seen.has(subject) || cast.has(subject))
        return refuse(
          axis, subject, "each group member must name a distinct performer",
        );
      cast.set(subject, performers.get(subject)!);
    }
    if (cast.size < 3)
      return refuse(axis, cast.size, "group contact requires at least three performers");
    let first = Infinity;
    let last = -Infinity;
    const participating: Set<string> = new Set();
    const edges: IEdge[] = [];
    for (const edge of declaration.contacts) {
      const left: ReturnType<typeof prepareHumanGroupEndpoint> = prepareHumanGroupEndpoint(axis, cast, edge.a);
      if (!left.success) return left;
      const right: ReturnType<typeof prepareHumanGroupEndpoint> = prepareHumanGroupEndpoint(axis, cast, edge.b);
      if (!right.success) return right;
      const a: IEndpoint = left.value;
      const b: IEndpoint = right.value;
      if (
        a.subject === b.subject ||
        edge.start < 0 ||
        edge.end <= edge.start
      )
        return refuse(
          axis, [edge.start, edge.end], "a contact needs two members and a positive film window",
        );
      first = Math.min(first, edge.start);
      last = Math.max(last, edge.end);
      participating.add(a.subject);
      participating.add(b.subject);
      edges.push({ a, b, start: edge.start, end: edge.end });
    }
    if (participating.size !== cast.size)
      return refuse(axis, [...cast.keys()], "every group member needs a declared contact");
    if (declaration.anchor !== undefined) {
      const aligned: ReturnType<typeof alignHumanGroupRoots> =
        alignHumanGroupRoots(axis, cast, edges, declaration.anchor);
      if (!aligned.success) return aligned;
    }
    for (const subject of cast.keys()) seen.add(subject);
    return { success: true, value: { axis, cast, edges, first, last } };
  }

  function locate(
    error: IAutoMovieMotionError,
    subject: string | undefined,
    time: number,
    placed: boolean = false,
  ): IAutoMovieMotionError {
    if (error.performer !== "" || subject === undefined) return error;
    const person: IAutoMovieMotionHumanSegment.IPerson = performers.get(subject)!;
    return {
      ...error,
      performer: subject,
      location: {
        subject,
        filmTime: time,
        point: placed ? prepareReadHumanFrame(person)(time).posture.root : person.initial.root,
        ...error.location,
      },
    };
  }

  function settle(): IAutoMovieResult<
    NonNullable<IAutoMovieMotionHumanPerformanceState["groupContacts"]>,
    IAutoMovieMotionError
  > {
    const errors: IAutoMovieMotionError[] = [];
    const warnings: IAutoMovieMotionError[] = [];
    const records: Map<
      IAutoMovieMotionHumanSegment,
      IAutoMovieMotionInterval & {
        contacts: IAutoMovieMotionHumanPerformanceState.IGroupContact[];
      }
    > = new Map();
    for (const group of groups) {
      const placement: ReturnType<typeof place> = place(group);
      if (placement.warnings !== undefined) warnings.push(...placement.warnings);
      if (!placement.success)
        for (const error of placement.errors)
          errors.push(locate(error, group.edges[0]!.a.subject, group.first, true));
    }
    return errors.length === 0
      ? { success: true, value: records, warnings }
      : { success: false, value: records, errors, warnings };

    function place({ axis, cast, edges, first, last }: IStagedGroup): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
      const posed: Map<string, IHumanGroupPlaced> = new Map();
      const endpoints: Map<string, IEndpoint[]> = new Map(
        [...cast.keys()].map((subject) => [subject, []]),
      );
      for (const { a, b } of edges) {
        endpoints.get(a.subject)!.push(a);
        endpoints.get(b.subject)!.push(b);
      }
      for (const [subject, person] of cast) {
        const span: ReturnType<typeof requireHumanGroupSpan> = requireHumanGroupSpan(
          axis,
          person,
          first,
          last,
        );
        if (!span.success) return span;
        const segment: IAutoMovieMotionHumanSegment = span.value;
        const curve: ReturnType<typeof readHumanGroupTranslationCurve> =
          readHumanGroupTranslationCurve(axis, person, segment, last);
        if (!curve.success) return curve;
        const translation: HumanGroupPreparedTranslation = prepareHumanGroupTranslation(curve.value, first);
        const sites: readonly IEndpoint[] = endpoints.get(subject)!;
        const admitted: ReturnType<typeof admitHumanGroupArticulation> = admitHumanGroupArticulation(
          axis,
          person,
          segment,
          sites,
          last,
        );
        if (!admitted.success) return admitted;
        const articulation: IHumanGroupArticulation | undefined = admitted.value;
        const read: IHumanGroupPlaced["read"] = prepareHumanGroupPose(
          axis,
          person,
          segment,
          sites,
        );
        const initial: ReturnType<typeof read> = read(first);
        if (!initial.success) return initial;
        const pose: IGroupPose = initial.value;
        posed.set(subject, { segment, pose, translation, articulation, read });
      }
      const placed: IPlacedEdge[] = edges.map((edge, index) => ({
        ...edge,
        index,
        aSite: posed.get(edge.a.subject)!.pose.site(edge.a),
        bSite: posed.get(edge.b.subject)!.pose.site(edge.b),
      }));
      const participants: [string, IHumanGroupPlaced][] = [...posed];
      const pairs: readonly ReadonlyMap<number, readonly IPlacedEdge[]>[] = indexGroupContactPairs(
        participants.map(([subject]): string => subject),
        placed,
      );
      // Every pair's phases are known before any is admitted, so each
      // articulated role bounds each distinct window it enters exactly once.
      const phases: IHumanGroupPairPhases[] = [];
      const incident: (readonly number[])[][] = participants.map(() => []);
      for (const [i, [, left]] of participants.entries()) {
        const row: ReadonlyMap<number, readonly IPlacedEdge[]> = pairs[i]!;
        for (let j = i + 1; j < participants.length; ++j) {
          const right: IHumanGroupPlaced = participants[j]![1];
          const edges: readonly IPlacedEdge[] = row.get(j) ?? NO_EDGES;
          const boundaries: readonly number[] | undefined = readHumanGroupPhaseBoundaries(
            left,
            right,
            edges,
            first,
            last,
          );
          if (boundaries !== undefined) {
            incident[i]!.push(boundaries);
            incident[j]!.push(boundaries);
          }
          phases.push({ i, j, edges, boundaries });
        }
      }
      const roles: IHumanGroupPlaced[] = participants.map(
        ([, placement], i): IHumanGroupPlaced =>
          placement.articulation === undefined
            ? placement
            : {
                ...placement,
                articulation: prepareHumanGroupRoleSpeeds(
                  placement.articulation,
                  incident[i]!,
                ),
              },
      );
      for (const { i, j, edges, boundaries } of phases) {
        const phase: ReturnType<typeof admitHumanGroupPhases> = admitHumanGroupPhases(
          axis,
          participants[i]![0],
          roles[i]!,
          participants[j]![0],
          roles[j]!,
          edges,
          first,
          boundaries,
        );
        if (!phase.success) return phase;
      }
      for (const { segment } of roles)
        records.set(segment, { start: first, end: last, contacts: [] });
      for (const edge of placed) {
        const { a, b, start, end } = edge;
        append(posed.get(a.subject)!.segment, a, b, start, end);
        append(posed.get(b.subject)!.segment, b, a, start, end);
      }
      return { success: true, value: undefined };
    }

    function append(
      segment: IAutoMovieMotionHumanSegment,
      own: IEndpoint,
      other: IEndpoint,
      start: number,
      end: number,
    ): void {
      records.get(segment)!.contacts.push({
        start,
        end,
        contact: {
          kind: "bear",
          load: 0,
          part: own.part,
          region: own.region,
          start: (start - segment.offset) / segment.motion.end,
          end: (end - segment.offset) / segment.motion.end,
          support: {
            kind: "person",
            type: "region",
            subject: other.subject,
            region: other.region,
          },
        },
      });
    }
  }
}

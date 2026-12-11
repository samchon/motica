import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionCoupling,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionJointTiming,
  IAutoMovieMotionMeeting,
  IAutoMovieMotionMeetingKind,
  IAutoMovieMotionMeetingRole,
  IAutoMovieMotionMeetingTiming,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IAgreeMotionJointTimingRole } from "../authored-motion-timing/IAgreeMotionJointTimingRole";
import { agreeMotionJointTiming } from "../authored-motion-timing/agreeMotionJointTiming";
import { prepareHumanFrameLocal } from "../reference-frames/prepareHumanFrameLocal";
import { prepareHumanTargetFallback } from "../reference-frames/prepareHumanTargetFallback";
import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * A kind's meeting of the roles present.
 */
export function motionMeetingMet(
  kind: IAutoMovieMotionMeetingKind,
  roles: readonly IAutoMovieMotionMeetingRole[],
  context: IAutoMovieMotionMeeting.IOfContext,
  window?: IAutoMovieMotionMeeting.IWindow,
): IAutoMovieMotionMeeting.IResult {
  if (roles.length === 0 || roles.length > kind.roles.length)
    return refuse({
      kind: "participant",
      axis: "roles",
      value: roles.length,
      feasible: {
        kind: "range",
        minimum: 1,
        maximum: kind.roles.length,
        unit: "",
        whole: true,
      },
      reason: `a ${kind.name} meets ${kind.roles.length} roles at most and one at least, and ${roles.length} were given`,
      fix: `give between one and ${kind.roles.length} of its roles: ${kind.roles.join(", ")}`,
    });
  for (const role of roles)
    if (!kind.roles.includes(role.name))
      return refuse({
        kind: "participant",
        axis: "role",
        value: role.name,
        feasible: {
          kind: "alternatives",
          values: [
            ...kind.roles.filter(
              (value: string, at: number, list: readonly string[]): boolean =>
                list.indexOf(value) === at,
            ),
          ],
        },
        reason: `a ${kind.name} has no role "${role.name}"; its roles are ${kind.roles.join(", ")}`,
        fix: "name one of the kind's roles",
      });
  const ordered: IAutoMovieMotionMeetingRole[] = [...roles].sort(
    (a: IAutoMovieMotionMeetingRole, b: IAutoMovieMotionMeetingRole): number =>
      a.name !== b.name
        ? a.name < b.name
          ? -1
          : 1
        : a.subject < b.subject
          ? -1
          : a.subject > b.subject
            ? 1
            : 0,
  );
  const solid: boolean = ordered.length === kind.roles.length;
  const floors: IAutoMovieVector3[] = ordered.map(
    (r: IAutoMovieMotionMeetingRole): IAutoMovieVector3 => ({
      x: r.posture.root.x,
      y: 0,
      z: r.posture.root.z,
    }),
  );
  const origin: IAutoMovieVector3 = AutoMovieEngineVector3.mean(floors);

  // From the first role toward the others: the second role of two, and
  // the middle of the rest when more meet, so no later role's place alone
  // turns the frame.
  const across: IAutoMovieVector3 =
    ordered.length < 2
      ? { x: 0, y: 0, z: 0 }
      : AutoMovieEngineVector3.subtract(
          AutoMovieEngineVector3.mean(floors.slice(1)),
          floors[0]!,
        );
  const frame: IAutoMovieMotionHumanFrame = {
    origin,
    yaw:
      AutoMovieEngineVector3.length(across) < 1e-9
        ? ordered[0]!.posture.yaw
        : (Math.atan2(across.x, across.z) * 180) / Math.PI,
  };
  const surfaced: IAutoMovieMotionMeetingKind.ISurfaceResult | undefined = solid ? kind.surfaces?.(ordered) : undefined;
  if (surfaced?.success === false && surfaced.value === null) return { ...surfaced, value: null };
  const surfaces: Record<string, IAutoMovieMotionMeetingKind.ISurface> | null | undefined = surfaced?.value;
  const placed = solid && surfaces === undefined ? kind.placeResult?.(ordered) : undefined;
  if (placed?.success === false && placed.value === null) return { ...placed, value: null };
  let world: Record<string, IAutoMovieVector3>;
  let normals: Record<string, IAutoMovieVector3> | undefined;
  let turns: Record<string, number> | undefined;
  if (surfaces !== undefined && surfaces !== null) {
    const axes: IAutoMovieMotionHumanFrame = {
      origin: { x: 0, y: 0, z: 0 },
      yaw: frame.yaw,
    };
    world = {};
    normals = {};
    const turned: (world: IAutoMovieVector3) => IAutoMovieVector3 =
      prepareHumanFrameLocal(axes);
    for (const [name, surface] of Object.entries(surfaces)) {
      world[name] = surface.point;
      normals[name] = turned(surface.normal);
      if (surface.turn !== undefined) (turns ??= {})[name] = surface.turn;
    }
  } else if (placed !== undefined && placed.value !== null) world = placed.value;
  else if (solid && kind.place !== undefined) world = kind.place(ordered);
  else {
    world = {};
    for (const [name, place] of Object.entries(kind.contacts))
      world[name] = AutoMovieEngineVector3.mean(
        ordered.map(
          (r: IAutoMovieMotionMeetingRole): IAutoMovieVector3 =>
            prepareHumanTargetFallback(r.body, place)(r.posture).point,
        ),
      );
  }
  // The instants are agreed as three phases ending at `ready`, `stroke` and
  // `relax` (`agreeMotionJointTiming`, the one agreement a mutual act's
  // phases use): the contact waits for the latest role's own arrival from the
  // second it sets out, and the dwell lasts the longest any role needs.
  // Every role names the three phases in one order, so the agreed phases are
  // these three in it.
  const timings: IAgreeMotionJointTimingRole[] = [];
  const warnings: IAutoMovieMotionError[] = [...(surfaced?.warnings ?? []), ...(placed?.warnings ?? [])];
  for (const role of ordered) {
    const authored: ReturnType<IAutoMovieMotionMeetingKind["timing"]> = kind.timing(role, world);
    let timing: IAutoMovieMotionMeetingTiming;
    if ("success" in authored) {
      warnings.push(...(authored.warnings ?? []));
      if (!authored.success)
        return {
          ...authored,
          errors: [
            ...(surfaced?.success === false ? surfaced.errors : []),
            ...(placed?.success === false ? placed.errors : []),
            ...authored.errors,
          ],
          ...(warnings.length === 0 ? {} : { warnings }),
        };
      timing = authored.value;
    } else timing = authored;
    timings.push({
      subject: role.subject,
      start: role.start ?? context.start,
      needs: [
        { name: "ready", least: timing.ready },
        { name: "stroke", least: timing.stroke - timing.ready },
        { name: "relax", least: timing.relax - timing.stroke },
      ],
    });
  }
  const agreement: ReturnType<typeof agreeMotionJointTiming> = agreeMotionJointTiming(timings);
  warnings.push(...(agreement.warnings ?? []));
  if (!agreement.success) return { ...agreement, warnings };
  const [readied, struck, relaxed]: readonly IAutoMovieMotionJointTiming.IPhase[] =
    agreement.value.phases;

  // A window moves the whole meeting later to its start and holds the
  // contact to its end.
  const shift: number =
    window?.start === undefined ? 0 : Math.max(0, window.start - struck!.end);
  const stroke: number = struck!.end + shift;
  if (window?.end !== undefined && window.end < stroke - 1e-9)
    return refuse({
      kind: "parameter",
      axis: "window",
      value: window.end,
      feasible: { kind: "range", minimum: stroke, maximum: null, unit: "s" },
      reason: `the ${kind.name} cannot make its contact before ${stroke.toFixed(2)} s, so a window that ends at ${window.end.toFixed(2)} s holds nothing`,
      fix: "end the window later, or start the action earlier",
    });
  const instants: IAutoMovieMotionMeetingTiming = {
    ready: readied!.end + shift,
    stroke,
    relax: window?.end ?? relaxed!.end + shift,
  };
  const tabletop: ReturnType<NonNullable<IAutoMovieMotionMeetingKind["tabletop"]>> | undefined =
    surfaced?.success === false || placed?.success === false ? undefined : kind.tabletop?.(ordered, instants);

  // A coupling is the kind's, from the ordered roles, and only when every
  // role is present.
  const coupled: IAutoMovieResult<IAutoMovieMotionCoupling, IAutoMovieMotionError, null> | undefined =
    solid && surfaced?.success !== false && placed?.success !== false && tabletop?.success !== false && kind.couple !== undefined
      ? kind.couple(ordered, instants)
      : undefined;
  const coupling: IAutoMovieMotionCoupling | undefined = coupled?.value ?? undefined;
  const local: (world: IAutoMovieVector3) => IAutoMovieVector3 =
    prepareHumanFrameLocal(frame);
  const contacts: Record<string, IAutoMovieVector3> = {};
  for (const [name, point] of Object.entries(world)) contacts[name] = local(point);
  const meeting: IAutoMovieMotionMeeting = {
    kind: kind.name,
    frame,
    ...(normals === undefined ? {} : { normals }),
    ...(turns === undefined ? {} : { turns }),
    ...(tabletop?.success === true ? { tabletop: tabletop.value } : {}),
    contacts,
    instants,
    roles: ordered.map(
      (
        r: IAutoMovieMotionMeetingRole,
      ): Pick<IAutoMovieMotionMeetingRole, "name" | "subject"> => ({
        name: r.name,
        subject: r.subject,
      }),
    ),
    solid: solid && surfaced?.success !== false && placed?.success !== false && tabletop?.success !== false && coupled?.success !== false,
    ...(coupling === undefined ? {} : { coupling }),
  };
  warnings.push(...(tabletop?.warnings ?? []), ...(coupled?.warnings ?? []));
  const notes = warnings.length === 0 ? {} : { warnings };
  if (surfaced?.success === false) return { ...surfaced, value: meeting, ...notes };
  if (placed?.success === false) return { ...placed, value: meeting, ...notes };
  if (tabletop?.success === false) return { ...tabletop, value: meeting, ...notes };
  if (coupled?.success === false) return { ...coupled, value: meeting, ...notes };
  return { success: true, value: meeting, ...notes };

  function refuse(
    finding: IHumanMotionAbortProps,
  ): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return { success: false, value: null, errors: [toHumanMotionError(finding, context.start)] };
  }
}

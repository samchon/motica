import type {
  IAutoMovieContactReceipt,
  IAutoMovieVector3,
  IAutoMoviePhysicalOwnershipEvent,
  IAutoMoviePhysicalPlayback,
  IAutoMoviePhysicalPlaybackError,
  IAutoMovieResult,
} from "@automovie/interface";

import { contactReceiptFault } from "../physical-simulation/contactReceiptFault";
import { refusePhysicalPlayback } from "./refusePhysicalPlayback";

/**
 * Refuse inconsistent causal metadata even when an archive has a valid
 * integrity trailer.
 *
 * Checks budgets, references, clocks, orderings, unit normals and allocation
 * residuals. Contact episodes must fit the archive's film duration and name
 * known segments or the floor.
 *
 */
export function admitPhysicalPlaybackMetadata(
  header: IAutoMoviePhysicalPlayback.IHeader,
): IAutoMovieResult<null, IAutoMoviePhysicalPlaybackError> {
  if (
    header.end <= 0 ||
    !Number.isSafeInteger(header.rate) ||
    header.rate <= 0 ||
    header.segments.length === 0
  )
    return refuse("header", header.identity, "Malformed physical playback metadata");
  const segments = new Map<string, Map<string, number>>();
  for (const [index, entry] of header.segments.entries()) {
    const { body, bone }: IAutoMoviePhysicalPlayback.ISegment = entry;
    if (!body.trim() || !bone.trim())
      return refuse(`segments[${index}]`, entry, "Malformed physical playback segment identity");
    let bones = segments.get(body);
    if (bones === undefined) segments.set(body, (bones = new Map()));
    if (bones.has(bone))
      return refuse(`segments[${index}]`, entry, "Duplicate physical playback segment identity");
    bones.set(bone, index);
  }
  function segmentOf(body: string, bone: string): number {
    return segments.get(body)?.get(bone) ?? -1;
  }
  function outside(t: number): boolean {
    return t < 0 || t > header.end;
  }
  function identity(side: IAutoMovieContactReceipt["a"]): boolean {
    return (
      (side.body === "floor" && side.bone === "floor") ||
      segmentOf(side.body, side.bone) >= 0
    );
  }
  if (
    header.ownership.length >
    (3 * header.end * header.rate + 1) * header.segments.length
  )
    return refuse("ownership", header.ownership.length, "Malformed physical playback ownership budget");
  const owners: (IAutoMoviePhysicalOwnershipEvent | undefined)[] =
    header.segments.map((): undefined => undefined);
  for (const entry of header.ownership) {
    const segment: number = segmentOf(entry.body, entry.bone);
    const previous: IAutoMoviePhysicalOwnershipEvent | undefined =
      owners[segment];
    if (
      segment < 0 ||
      outside(entry.time) ||
      (entry.stabilization !== undefined &&
        (entry.kind !== "return" || entry.stabilization < 0)) ||
      (!previous && (entry.time !== 0 || entry.kind === "return")) ||
      (previous &&
        (entry.time < previous.time ||
          entry.kind === previous.kind ||
          (entry.kind === "return" && previous.kind !== "dynamic") ||
          (entry.kind === "authored" && previous.kind !== "return")))
    )
      return refuse("ownership", entry, "Malformed physical playback ownership transition");
    owners[segment] = entry;
  }
  if (owners.some((entry): boolean => entry === undefined))
    return refuse("ownership", undefined, "Missing physical playback initial ownership");
  if (header.supportWrenches.length > Math.round(header.end * header.rate) * segments.size)
    return refuse("supportWrenches", header.supportWrenches.length, "Malformed physical playback support-wrench budget");
  const parts: (keyof (typeof header.supportWrenches)[number]["requested"])[] = ["force", "torque"];
  const axes: (keyof IAutoMovieVector3)[] = ["x", "y", "z"];
  const wrenchTimes = new Map<string, number>();
  for (const entry of header.supportWrenches) {
    if (
      !segments.has(entry.body) ||
      outside(entry.time) ||
      entry.time <= (wrenchTimes.get(entry.body) ?? -1) ||
      Math.abs(
        entry.time * header.rate - Math.round(entry.time * header.rate),
      ) > 1e-7 ||
      !Number.isSafeInteger(entry.pointCount) ||
      entry.pointCount < 0 ||
      entry.pointCount > 1024
    )
      return refuse("supportWrenches", entry, "Malformed physical playback support-wrench prediction");
    for (const kind of parts)
      for (const axis of axes)
        if (
          Math.abs(
            entry.requested[kind][axis] -
              entry.allocated[kind][axis] -
              entry.residual[kind][axis],
          ) >
            64 *
              Number.EPSILON *
              Math.max(
                1,
                Math.abs(entry.requested[kind][axis]),
                Math.abs(entry.allocated[kind][axis]),
              )
        )
          return refuse("supportWrenches", entry, "Inconsistent physical playback allocation residual");
    wrenchTimes.set(entry.body, entry.time);
  }
  for (const impulse of header.impulses)
    if (!segments.has(impulse.body) || outside(impulse.time))
      return refuse("impulses", impulse, "Malformed physical playback impulse");
  const contacts = new Set<string>();
  for (const receipt of header.contacts) {
    if (
      contacts.has(receipt.id) ||
      !identity(receipt.a) ||
      !identity(receipt.b) ||
      outside(receipt.start) ||
      outside(receipt.end)
    )
      return refuse("contacts", receipt, "Malformed physical playback contact episode");
    switch (contactReceiptFault(receipt)) {
      case "identity":
      case "episode":
      case "geometric-impulse":
      case "solver-impulse":
        return refuse("contacts", receipt, "Malformed physical playback contact episode");
      case "geometric-samples":
        return refuse("contacts", receipt, "Geometric contact cannot assert solved samples");
      case "sample":
        return refuse("contacts", receipt, "Malformed physical playback contact sample");
      case null:
        break;
    }
    contacts.add(receipt.id);
  }
  for (const [body, state] of Object.entries(header.recovery)) {
    function bone(name: string): boolean {
      return segmentOf(body, name) >= 0;
    }
    if (
      !segments.has(body) ||
      Object.keys(state.offsets).some((name: string): boolean => !bone(name)) ||
      [state.lostSince, state.outsideSince].some(
        (value: number | undefined): boolean =>
          value !== undefined && outside(value),
      ) ||
      (state.revision !== undefined && state.revision < 0) ||
      // A four-support body's swings are its gait's, one per bone, never
      // beside a two-support body's swing.
      (state.swings !== undefined &&
        (state.swing !== undefined ||
          Object.entries(state.swings).some(
            ([name, step]): boolean =>
              step.bone !== name,
          ))) ||
      (state.seating !== undefined &&
        Object.values(state.seating).some(
          (seat: NonNullable<typeof state.seating>[string]): boolean =>
            [seat.bearing, seat.flat, seat.entry].some(
              (ratio: number | undefined): boolean =>
                ratio !== undefined && (ratio < 0 || ratio > 1),
            ),
        ))
    )
      return refuse("recovery", body, "Malformed physical playback recovery state");
    for (let index: number = 1; index < state.steps.length; index++)
      if (state.steps[index]!.start < state.steps[index - 1]!.start)
        return refuse("recovery", body, "Nonchronological physical playback recovery steps");
    for (const step of [
      ...state.steps,
      ...(state.swing ? [state.swing] : []),
      ...Object.values(state.swings ?? {}),
    ]) {
      if (!bone(step.bone) || outside(step.start) || step.end <= step.start)
        return refuse("recovery", step, "Malformed physical playback recovery swing");
      // A final-frame recovery may still be airborne; its planned end can
      // legitimately lie beyond the completed film, unlike measured events.
      for (const placement of [step.from, step.to])
        if (placement.clearance < 0)
          return refuse("recovery", placement, "Malformed physical playback support placement");
    }
    let previous: number = -1;
    for (const landing of state.landings ?? []) {
      if (
        !bone(landing.bone) ||
        outside(landing.time) ||
        landing.time < previous
      )
        return refuse("recovery", landing, "Malformed physical playback measured landing");
      previous = landing.time;
    }
    for (const step of state.steps)
      if (
        step.resolved !== undefined &&
        (outside(step.resolved.time) ||
          step.resolved.time < step.start ||
          (step.resolved.status !== "cancelled" &&
            step.resolved.time < step.end))
      )
        return refuse("recovery", step, "Malformed physical playback recovery resolution");
    if (
      state.handoffs?.some(
        (handoff: NonNullable<typeof state.handoffs>[number]): boolean =>
          !bone(handoff.bone) || outside(handoff.time),
      )
    )
      return refuse("recovery", body, "Malformed physical playback recovery handoff");
    for (let index: number = 1; index < (state.handoffs?.length ?? 0); index++)
      if (state.handoffs![index]!.time < state.handoffs![index - 1]!.time)
        return refuse("recovery", body, "Nonchronological physical playback recovery handoffs");
  }
  return { success: true, value: null };
}

function refuse(
  path: string,
  value: unknown,
  reason: string,
): IAutoMovieResult.IFailure<null, IAutoMoviePhysicalPlaybackError> {
  return refusePhysicalPlayback(
    "metadata",
    path,
    value,
    "Causal metadata consistent with the recorded segments and film clock",
    reason,
    "Regenerate the archive from the matching physical performance.",
  );
}

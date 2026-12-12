import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanForceSustainedInput,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedDrive,
  IAutoMovieMotionHumanPreparedHold,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanPreparedWeapon,
  IAutoMovieMotionPropLaunch,
  IAutoMovieMotionPropMount,
  IAutoMovieMotionPropWear,
  IAutoMovieMotionSlot,
} from "@automovie/interface";

import type { IHumanRetiming } from "../action-admission/IHumanRetiming";
import { admitHumanRetiming } from "../action-admission/admitHumanRetiming";
import { prepareRetimeHumanShare } from "./prepareRetimeHumanShare";
import { retimeHumanCurve } from "./retimeHumanCurve";
import { retimeHumanLaunch } from "./retimeHumanLaunch";
import { retimeHumanSpan } from "./retimeHumanSpan";
import { retimeHumanTrack } from "./retimeHumanTrack";

/**
 * A part moved and scaled in time by its data alone: every second `t` of it
 * becomes `offset + scale t`, each curve and each weapon's speed reads its
 * rates divided by `scale`, and ratios of `sourceEnd` become ratios of
 * `targetEnd`. Use it to place a part prepared from zero at its phase, or to play a
 * cycle at another pace.
 *
 * No open-source builder retimes a whole part, so this map of each time field is
 * the repository's own; a curve's segments follow by the chain rule
 * (`retimeHumanCurve`), as Godot scales an animation's play speed.
 */
export function retimeHumanPart(
  part: IAutoMovieMotionHumanPreparedPart,
  retiming: IHumanRetiming,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const admitted: ReturnType<typeof admitHumanRetiming> = admitHumanRetiming(part, retiming);
  if (!admitted.success) return admitted;
  const { offset, scale }: IHumanRetiming = retiming;
  const retimeShare: (ratio: number) => number =
    prepareRetimeHumanShare(retiming);
  const value: IAutoMovieMotionHumanPreparedPart = {
    ...part,
    tracks: part.tracks.map(
      (
        track: IAutoMovieMotionHumanPreparedTrack,
      ): IAutoMovieMotionHumanPreparedTrack => retimeHumanTrack(track, retiming),
    ),
    events: part.events.map(
      (event: IAutoMovieMotionEvent): IAutoMovieMotionEvent => ({
        ...event,
        time: offset + scale * event.time,
      }),
    ),
    contacts: part.contacts.map(
      (
        contact: IAutoMovieMotionHumanPreparedContact,
      ): IAutoMovieMotionHumanPreparedContact => ({
        ...contact,
        start: retimeShare(contact.start),
        end: retimeShare(contact.end),
      }),
    ),
    claims: part.claims.map(
      (claim: IAutoMovieMotionSlot.IClaim): IAutoMovieMotionSlot.IClaim =>
        retimeHumanSpan(claim, retiming),
    ),
    holds: part.holds.map(
      (
        hold: IAutoMovieMotionHumanPreparedHold,
      ): IAutoMovieMotionHumanPreparedHold => ({
        ...hold,
        start: retimeShare(hold.start),
        ...(hold.caught === undefined
          ? {}
          : {
              caught: {
                ...hold.caught,
                launch: retimeHumanLaunch(hold.caught.launch, offset),
              },
            }),
      }),
    ),
    wears: part.wears.map(
      (wear: IAutoMovieMotionPropWear): IAutoMovieMotionPropWear => ({
        ...wear,
        start: retimeShare(wear.start),
      }),
    ),
    mounts: part.mounts.map(
      (mount: IAutoMovieMotionPropMount): IAutoMovieMotionPropMount => ({
        ...mount,
        start: retimeShare(mount.start),
      }),
    ),
    drives: part.drives.map(
      (
        drive: IAutoMovieMotionHumanPreparedDrive,
      ): IAutoMovieMotionHumanPreparedDrive => ({
        ...drive,
        travel: retimeHumanCurve(drive.travel, offset, scale),
      }),
    ),
    launches: part.launches.map(
      (launch: IAutoMovieMotionPropLaunch): IAutoMovieMotionPropLaunch =>
        retimeHumanLaunch(launch, offset),
    ),
    cues: part.cues.map(
      (
        cue: IAutoMovieMotionHumanAuthoring.ICue,
      ): IAutoMovieMotionHumanAuthoring.ICue => ({
        ...cue,
        time: offset + scale * cue.time,
      }),
    ),
    limits: part.limits.map(
      (
        limit: IAutoMovieMotionHumanAuthoring.ILimit,
      ): IAutoMovieMotionHumanAuthoring.ILimit =>
        retimeHumanSpan(limit, retiming),
    ),
    weapons: part.weapons.map(
      (
        weapon: IAutoMovieMotionHumanPreparedWeapon,
      ): IAutoMovieMotionHumanPreparedWeapon => ({
        ...retimeHumanSpan(weapon, retiming),
        speed: weapon.speed / scale,
      }),
    ),
    forces: part.forces.map(
      (
        force: IAutoMovieMotionHumanForceSustainedInput,
      ): IAutoMovieMotionHumanForceSustainedInput =>
        retimeHumanSpan(force, retiming),
    ),
  };
  return { ...admitted, value };
}

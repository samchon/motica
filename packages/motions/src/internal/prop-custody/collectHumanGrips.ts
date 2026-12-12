import type {
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanSegment,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import type { IHumanPersonGripSources } from "./IHumanPersonGripSources";
import { readHumanGripSources } from "./readHumanGripSources";

/**
 * Collect a prop's grip spans in chronological order.
 *
 * Reads the live declarations, or `indexed` when the caller prepared them
 * once for the whole placed cast (`indexHumanGripSources`).
 */
export function collectHumanGrips(
  self: Pick<IHumanPerformanceState, "people">,
  subject: string,
  definition: IAutoMovieMotionHumanProp | undefined,
  rebind?: (() => void)[],
  indexed?: ReadonlyMap<string, readonly IHumanPersonGripSources[]>,
): Grip[] {
  const out: Grip[] = [];
  const worn: Grip[] = [];

  // A fixture bears the hands that grip it and is never carried by them.
  if (definition?.fixed === true) return out;
  const declared: IAutoMovieMotionHumanProp.IWorn | undefined =
    definition?.worn;
  if (declared !== undefined)
    worn.push({
      subject: declared.subject,
      side: "right",
      bone: declared.bone,
      start: -Infinity,
      end: Infinity,
      offset: declared.offset,
    });
  const mounted: IAutoMovieMotionHumanProp.IMounted | undefined =
    definition?.mounted;
  if (mounted !== undefined)
    worn.push({
      subject: mounted.prop,
      side: "right",
      mount: { prop: mounted.prop, point: mounted.point },
      start: -Infinity,
      end: Infinity,
      offset: mounted.offset,
    });

  const people: Iterable<IHumanPersonGripSources> =
    indexed === undefined
      ? readLiveGripSources(self.people, subject)
      : (indexed.get(subject) ?? []);
  for (const { subject: performer, sources } of people) {
    const continuing: IContinuing[] = [];
    for (const source of sources) {
      if (source.type === "wear") {
        const { segment, wear } = source;
        const from: number = segment.offset + wear.start * segment.motion.end;
        if (from >= segment.entryTime - 1e-9 && from <= segment.end + 1e-9)
          worn.push({
            subject: wear.wearer ?? performer,
            side: "right",
            bone: wear.bone,
            start: from,
            end: Infinity,
          });
        continue;
      }
      if (source.type === "mount") {
        const { segment, mount } = source;
        const from: number = segment.offset + mount.start * segment.motion.end;
        if (from >= segment.entryTime - 1e-9 && from <= segment.end + 1e-9)
          worn.push({
            subject: performer,
            side: "right",
            mount: {
              prop: mount.onto,
              point: mount.point,
              ...(mount.offset === undefined ? {} : { seated: true }),
            },
            start: from,
            end: Infinity,
            ...(mount.offset === undefined ? {} : { offset: mount.offset }),
          });
        continue;
      }
      if (source.type === "hold") {
        const held: IAutoMovieMotionHumanSegment.IHeld = source.hold;
        const grip: Grip = {
          subject: performer,
          side: held.side,
          retained: true,
          start: held.start,
          end: held.end,
          ...(held.caught === undefined ? {} : { caught: held.caught }),
          ...(held.rebound === undefined ? {} : { rebound: held.rebound }),
          // Initially held props keep the offset resolved by their grasp.
          ...(held.offset === undefined ? {} : { offset: held.offset }),
        };
        out.push(grip);
        if (held.source !== undefined)
          continuing.push({ source: held.source, grip });
        continue;
      }

      const { segment, index, contact: c, side, materialParticle } = source;
      const from: number = Math.max(
        segment.entryTime,
        segment.offset + c.start * segment.motion.end,
      );
      const to: number = Math.min(
        segment.end,
        segment.offset + c.end * segment.motion.end,
      );
      if (to < from) continue;
      const carried: Grip | undefined = continuing.find(
        ({ source, grip }): boolean =>
          source === segment && grip.side === side && grip.start === from,
      )?.grip;
      const grip: Grip = {
        subject: performer,
        side,
        start: from,
        end: to,
        ...(materialParticle === undefined ? {} : { materialParticle }),
        ...(carried?.rebound === undefined ? {} : { rebound: carried.rebound }),
        ...(carried?.caught === undefined ? {} : { caught: carried.caught }),
      };
      out.push(grip);
      if (c.inHand === undefined) continue;
      grip.inHand = prepareDisplacement(segment, c, c.inHand);
      rebind?.push((): void => {
        const contact: IAutoMovieMotionHumanPreparedContact | undefined =
          segment.motion.contacts[index];
        if (
          contact?.inHand !== undefined &&
          contact.part === c.part &&
          contact.kind === c.kind &&
          contact.support.kind === "prop" &&
          contact.support.subject === subject
        )
          grip.inHand = prepareDisplacement(segment, contact, contact.inHand);
      });
      for (const { source, grip: next } of continuing)
        if (
          source === segment &&
          next.side === grip.side &&
          next.start === from &&
          next.end > to
        )
          next.inHand = (t, shown, readGrip): IAutoMovieRigidTransform => {
        const sample: number = Math.min(t, grip.end);
        return grip.inHand!(
              sample,
              sample === t ? shown : readGrip?.(sample),
              readGrip,
            );
      };
    }
  }

  // Wear lasts until a later grip, wear or mount takes over.
  const carriers: Grip[] = [...out, ...worn];
  for (const w of worn)
    for (const g of carriers)
      if (g.start > w.start + 1e-9 && g.start < w.end) w.end = g.start;
  // A hand's hold ends as a later wear or mount takes over.
  for (const g of out)
    for (const w of worn)
      if (w.start > g.start + 1e-9 && w.start < g.end) g.end = w.start;
  out.push(...worn);
  out.sort((a: Grip, b: Grip): number => a.start - b.start);
  return out;
}

type Grip = IAutoMovieMotionHumanPerformanceState.IGrip;

/** Read each person's live declarations of one prop. */
function* readLiveGripSources(
  people: readonly IAutoMovieMotionHumanSegment.IPerson[],
  subject: string,
): Iterable<IHumanPersonGripSources> {
  const includes = (prop: string): boolean => prop === subject;
  for (const person of people)
    yield {
      subject: person.performer.subject,
      sources: readHumanGripSources(person, includes),
    };
}

/** A hold declared by the same action as its contact can outlast that contact. */
interface IContinuing {
  source: IAutoMovieMotionHumanSegment;
  grip: Grip;
}

/** Read the contact's authored share on film seconds even when it is cut. */
function prepareDisplacement(
  segment: IAutoMovieMotionHumanSegment,
  contact: IAutoMovieMotionHumanPreparedContact,
  read: NonNullable<IAutoMovieMotionHumanPreparedContact["inHand"]>,
): NonNullable<Grip["inHand"]> {
  const start: number = segment.offset + contact.start * segment.motion.end;
  const span: number = (contact.end - contact.start) * segment.motion.end;
  return (t, grip, readGrip): IAutoMovieRigidTransform =>
    read(
      span > 0 ? Math.min(1, Math.max(0, (t - start) / span)) : 1,
      grip,
      readGrip,
    );
}

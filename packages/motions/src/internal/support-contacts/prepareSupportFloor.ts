import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import type { Entered } from "./Entered";
import type { IFloor } from "./IFloor";
import type { INamed } from "./INamed";
import type { ISupportContactPlaced } from "./ISupportContactPlaced";
import type { Point } from "./Point";
import { SAME_PLACE } from "./SAME_PLACE";
import type { SupportFloorLaid } from "./SupportFloorLaid";
import { prepareSupportContactOnFloors } from "./prepareSupportContactOnFloors";
import { prepareSupportContactPoints } from "./prepareSupportContactPoints";
import { prepareSupportWindowsBearing } from "./prepareSupportWindowsBearing";
import { sameFrame } from "./sameFrame";
import { supportContactOnFloor } from "./supportContactOnFloor";

/**
 * Identify inherited support at entry and record unnamed floor placements.
 * Parameter body: The same body at every key.
 * Parameter entryState: The actual displayed entry and its support report.
 * Parameter contacts: The first stance's contacts.
 * Parameter at: The first stance's initial named target lookup, world metres.
 * Parameter context: The performing subject and shared `on` target.
 * Returns: The inherited contacts and the sequence-local floor placements.
 */
export function prepareSupportFloor(
  body: IAutoMovieMotionHumanBody,
  entryState: IAutoMovieMotionHumanEntryState,
  contacts: readonly ISupportContactPlaced[],
  at: (contact: ISupportContactPlaced) => Point,
  context: Parameters<typeof prepareSupportWindowsBearing>[0],
): IFloor {
  // A bearing support held across stances does not slide: one without a
  // place keeps where its first key laid it, or its entry place for a part
  // the body already rests on as it enters.
  const entry: IAutoMovieMotionHumanPosture = entryState.posture;
  /**
   * Read each newly held floor datum once on this exact key, preserving first
   * contact identity.
   */
  function record(
    laid: SupportFloorLaid,
    posture: IAutoMovieMotionHumanPosture,
    contacts: readonly ISupportContactPlaced[],
  ): SupportFloorLaid {
    const firsts: (ISupportContactPlaced | undefined)[] = [];
    for (const contact of contacts)
      if (
        contact.target === undefined &&
        laid[contact.identity] === undefined &&
        firsts[contact.identity] === undefined
      )
        firsts[contact.identity] = contact;
    const added: readonly ISupportContactPlaced[] = contacts.filter(
      (contact: ISupportContactPlaced): boolean =>
        firsts[contact.identity] === contact,
    );
    if (added.length === 0) return laid;
    const points: readonly IAutoMovieVector3[] = prepareSupportContactOnFloors(
      body,
      added.map(
        ({ part }: ISupportContactPlaced): ISupportContactPlaced["part"] =>
          part,
      ),
    )(posture);
    const out: (IAutoMovieVector3 | undefined)[] = [...laid];
    added.forEach(({ identity }: ISupportContactPlaced, i: number): void => {
      out[identity] = points[i]!;
    });
    return out;
  }
  // The film names the lying window "back" in every orientation. Its
  // world support identifies the ground, and the displayed trunk tells
  // which surface is already bearing on it.
  const frontUp: number =
    entryState.base.kind === "lying"
      ? AutoMovieEngineQuaternion.rotateVector(humanPostureHeading(entry), {
          x: 0,
          y: 0,
          z: 1,
        }).y
      : 0;
  const bearing: ReturnType<typeof prepareSupportWindowsBearing> =
    prepareSupportWindowsBearing(context);
  const entered: readonly Entered[] = contacts.map(
    (contact: ISupportContactPlaced): Entered => {
      if (
        contact.step === true ||
        (contact.part === "front" && frontUp >= 0) ||
        (contact.part === "back" && frontUp <= 0)
      )
        return undefined;
      const identity: ReturnType<typeof bearing> = bearing(contact);
      if (
        identity === undefined ||
        !entryState.supports.some(
          (support: IAutoMovieMotionHumanEntryState.ISupport): boolean =>
            support.part === identity.part &&
            support.kind === identity.kind &&
            sameFrame(support.support, identity.support),
        )
      )
        return undefined;
      const target: Point = at(contact);
      const ground: boolean = identity.support.kind === "ground";
      if (target === null) return ground ? true : undefined;
      return !ground || supportContactOnFloor(target)
        ? { contact, at: target, ground }
        : undefined;
    },
  );
  const named: readonly INamed[] = entered.filter(
    (one: Entered): one is INamed => typeof one === "object",
  );
  const datum: readonly IAutoMovieVector3[] = prepareSupportContactPoints(
    body,
    named,
  )(entry, entryState.pose);
  const held: readonly boolean[] = named.map(
    ({ at: target, ground }: INamed, index: number): boolean => {
      const achieved: IAutoMovieVector3 = datum[index]!;
      return (
        Math.hypot(
          target.x - achieved.x,
          ground ? 0 : target.y - achieved.y,
          target.z - achieved.z,
        ) <= SAME_PLACE
      );
    },
  );
  const inherited: ISupportContactPlaced[] = [];
  let n: number = 0;
  entered.forEach((one: Entered, i: number): void => {
    const holds: boolean = one === true || (one !== undefined && held[n]!);
    if (typeof one === "object") ++n;
    if (holds) inherited.push(contacts[i]!);
  });
  return { inherited, laid: record([], entry, inherited), record };
}

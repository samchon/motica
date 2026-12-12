import { AutoMovieEngineKeyframeSearch } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { findHumanPersonSlot, findHumanPropSlot } from "../../action-placement";
import { prepareHumanGroundFrame } from "../../floor-contact-audit/prepareHumanGroundFrame";
import { preparePlaybackOrdinals } from "../../performance-playback/preparePlaybackOrdinals";
import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import type { CarrierBones } from "../CarrierBones";
import type { Hand } from "../Hand";
import { groupDisplayRows } from "../groupDisplayRows";
import { refuseHumanMissing } from "../refuseHumanMissing";
import { unavailable } from "../unavailable";
import type { ContactEvent } from "./ContactEvent";
import type { DisplayedContact } from "./DisplayedContact";
import type { IPersonDemand } from "./IPersonDemand";
import type { IPropDemand } from "./IPropDemand";
import type { IPropSample } from "./IPropSample";
import type { ISiteSample } from "./ISiteSample";
import type { ISupportSample } from "./ISupportSample";
import type { PlacedContact } from "./PlacedContact";
import type { Show } from "./Show";
import { bindDisplaySite } from "./bindDisplaySite";
import type { IBoundContact } from "./prepare-human-display-batch/IBoundContact";
import type { IDisplaySample } from "./prepare-human-display-batch/IDisplaySample";
import { admitDisplayPropFrame } from "./prepare-human-display-batch/admitDisplayPropFrame";
import { materialPoint } from "./prepare-human-display-batch/materialPoint";
import { prepareDisplayContacts } from "./prepareDisplayContacts";
import { prepareDisplayEffector } from "./prepareDisplayEffector";
import { prepareDisplayEvents } from "./prepareDisplayEvents";
import { prepareDisplayPerson } from "./prepareDisplayPerson";
import { prepareDisplayPersonSupport } from "./prepareDisplayPersonSupport";
import { prepareDisplayProp } from "./prepareDisplayProp";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";
import type { IDisplayPersonReader } from "./prepare-display-person/IDisplayPersonReader";

/** Bind one display demand to stable actor and prop ordinals and sample it by time. */
export function prepareHumanDisplayBatch(
  self: IHumanPerformanceState,
  end: number,
  demand: IAutoMovieMotionHumanPerformance.IDisplayDemand,
  show: (subject: string) => Show | undefined,
): IAutoMovieResult<
  IAutoMovieMotionHumanPerformance.IDisplayReader,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPerformance.IDisplayReader | null
> {
  const errors: IAutoMovieMotionError[] = [];
  const people: (IPersonDemand | undefined)[] = Array.from(
    self.people,
    (): undefined => undefined,
  );
  const props: (IPropDemand | undefined)[] = Array.from(
    self.props,
    (): undefined => undefined,
  );
  const personSlots: (number | undefined)[] = [];
  const propSlots: (number | undefined)[] = [];
  const carriers: Map<string, number> = new Map();
  function personAt(index: number): IPersonDemand {
    const registered: IPersonDemand | undefined = people[index];
    if (registered !== undefined) return registered;
    const bound: IPersonDemand = {
      person: self.people[index]!,
      world: [],
      pose: false,
      posture: false,
      all: false,
      contacts: false,
    };
    people[index] = bound;
    return bound;
  }
  function propAt(index: number): IPropDemand {
    const registered: IPropDemand | undefined = props[index];
    if (registered !== undefined) return registered;
    const bound: IPropDemand = {
      state: self.props[index]!,
      siteIds: [],
      sites: [],
      frame: false,
      travel: false,
    };
    props[index] = bound;
    return bound;
  }
  for (const { rows, positions } of groupDisplayRows(
    demand.people ?? [],
    (row) => row.subject,
  )) {
    const subject: string = rows[0]!.subject;
    const index: number = findHumanPersonSlot(self, subject);
    if (index < 0) {
      errors.push(toHumanMotionError(refuseHumanMissing(
        "performer",
        subject,
        self.people.map((p: (typeof self.people)[number]): string => p.performer.subject),
      )));
      continue;
    }
    const person: IPersonDemand = personAt(index);
    const hands: Hand[] = [];
    let handRequested: boolean = false;
    for (const row of rows) {
      person.pose ||= row.pose === true;
      person.posture ||= row.posture === true;
      person.contacts ||= row.contacts === true;
      if (row.bones === "all") person.all = true;
      else if (row.bones !== undefined) {
        person.bones = [...(person.bones ?? []), ...row.bones];
      }
      if (row.handSurfaces !== undefined) {
        handRequested = true;
        hands.push(...row.handSurfaces);
      }
    }
    if (handRequested)
      person.hands = groupDisplayRows(
        hands,
        (hand) => `${hand.side}:${hand.surface}`,
      ).map(({ rows }) => rows[0]!);
    for (const position of positions) personSlots[position] = index;
  }
  for (const { rows, positions } of groupDisplayRows(
    demand.props ?? [],
    (row) => row.subject,
  )) {
    const subject: string = rows[0]!.subject;
    const index: number = findHumanPropSlot(self, subject);
    if (index < 0) {
      errors.push(toHumanMotionError({
        kind: "participant",
        axis: "prop",
        value: subject,
        feasible: {
          kind: "alternatives",
          values: self.props.map((p) => p.prop.subject),
        },
        reason: `the performance has no prop named ${subject}`,
        fix: "name one of the performance's props",
      }));
      continue;
    }
    const prop: IPropDemand = propAt(index);
    const sites: string[] = [];
    let siteRequested: boolean = false;
    for (const row of rows) {
      prop.frame ||= row.frame === true;
      prop.travel ||= row.state === true;
      if (row.sites !== undefined) {
        siteRequested = true;
        sites.push(...row.sites);
      }
    }
    if (siteRequested)
      prop.requestedSites = groupDisplayRows(sites, (id) => id).flatMap(
        ({ rows }) => {
          const id: string = rows[0]!;
          const slot: number = bindDisplaySite(prop, id);
          if (slot < 0) {
            errors.push(toHumanMotionError({
              kind: "affordance",
              axis: "point",
              value: id,
              reason: `the prop ${subject} names no point ${id}`,
              fix: "name one of the prop's own points",
            }));
            return [];
          }
          return [slot];
        },
      );
    if (prop.frame || (prop.requestedSites?.length ?? 0) > 0) {
      const admission: ReturnType<typeof admitDisplayPropFrame> = admitDisplayPropFrame(prop.state);
      if (!admission.success) {
        errors.push(...admission.errors);
        prop.frame = false;
        if (prop.requestedSites !== undefined) prop.requestedSites = [];
      }
    }
    if (
      (prop.frame || (prop.requestedSites?.length ?? 0) > 0) &&
      prop.state.prop.motion === undefined
    ) {
      for (const grip of prop.state.grips ?? []) {
        let carrier: number | undefined = carriers.get(grip.subject);
        if (carrier === undefined) {
          carrier = findHumanPersonSlot(self, grip.subject);
          carriers.set(grip.subject, carrier);
        }
        if (carrier < 0) continue;
        const person: IPersonDemand = personAt(carrier);
        const { gripLeft, gripRight } =
          person.person.performer.body.surfaces.sockets;
        (person.carrierBones ??= new Set()).add(
          grip.bone ?? (grip.side === "left" ? gripLeft : gripRight).bone,
        );
      }
    }
    for (const position of positions) propSlots[position] = index;
  }
  const contactIds: readonly PlacedContact[] = people.some(
    (p) => p?.contacts === true,
  )
    ? prepareDisplayContacts(self.people, self.groupContacts)
    : [];
  const contacts: IBoundContact[] = [];
  for (const window of contactIds) {
    const person: number = findHumanPersonSlot(self, window.subject);
    const owner: IPersonDemand | undefined = people[person];
    if (owner?.contacts !== true) continue;
    const effector = prepareDisplayEffector(owner, window.contact);
    const declared = window.contact.support;
    if (declared.kind === "person") {
      const supporting: number = findHumanPersonSlot(self, declared.subject);
      if (supporting < 0)
        contacts.push({
          window,
          person,
          effector,
          supportPerson: -1,
          supportProp: -1,
          support: (): ISupportSample => ({
            point: unavailable("missingSubject"),
          }),
        });
      else {
        const support = prepareDisplayPersonSupport(
          personAt(supporting),
          declared,
        );
        contacts.push({
          window,
          person,
          effector,
          supportPerson: supporting,
          supportProp: -1,
          support: (sample) => support(sample.people[supporting]?.bones ?? []),
        });
      }
    } else if (declared.kind === "prop") {
      const supporting: number = findHumanPropSlot(self, declared.subject);
      const prop: IPropDemand | undefined =
        supporting < 0 ? undefined : propAt(supporting);
      const slot: number =
        prop === undefined || declared.point === undefined
          ? -1
          : bindDisplaySite(prop, declared.point);
      const reason =
        prop === undefined
          ? "missingSubject"
          : declared.point !== undefined && slot < 0
            ? "missingSite"
            : undefined;
      contacts.push({
        window,
        person,
        effector,
        supportPerson: -1,
        supportProp: reason === undefined ? supporting : -1,
        ...(slot < 0 ? {} : { supportSite: slot }),
        support:
          reason !== undefined
            ? (): ISupportSample => ({ point: unavailable(reason) })
            : (sample) => {
                const current: IPropSample = sample.props[supporting]!;
                if (!current.hasContactFrame)
                  return { point: unavailable("unsupportedGeometry") };
                const site: ISiteSample | undefined = current.sites[slot];
                const frame: IAutoMovieRigidTransform =
                  site === undefined ? current.frame! : site.frame;
                return {
                  frame,
                  point:
                    window.contact.material !== undefined
                      ? materialPoint(window.contact.material, frame)
                      : site !== undefined
                        ? { geometry: site.geometry }
                        : unavailable("unresolvedAnchor"),
                };
              },
      });
    } else {
      const frame: IAutoMovieRigidTransform = prepareHumanGroundFrame(declared);
      const support: ISupportSample = {
        frame,
        point:
          window.contact.material !== undefined
            ? materialPoint(window.contact.material, frame)
            : declared.point !== undefined
              ? materialPoint({ point: declared.point, normal: { x: 0, y: 1, z: 0 } }, frame)
              : unavailable("unresolvedAnchor"),
      };
      contacts.push({
        window,
        person,
        effector,
        supportPerson: -1,
        supportProp: -1,
        support: (): ISupportSample => support,
      });
    }
  }
  const readPeople: (IDisplayPersonReader | undefined)[] = people.map(
    (person: IPersonDemand | undefined): IDisplayPersonReader | undefined => {
      if (person === undefined) return undefined;
      const prepared: ReturnType<typeof prepareDisplayPerson> = prepareDisplayPerson(person, show);
      if (!prepared.success) errors.push(...prepared.errors);
      return prepared.value;
    },
  );
  const readProps = props.map((prop) =>
    prop === undefined ? undefined : prepareDisplayProp(prop),
  );
  const shownPersonSlots: number[] = personSlots.filter((index) => index !== undefined);
  const shownPropSlots: number[] = propSlots.filter((index) => index !== undefined);
  const events = prepareDisplayEvents(contactIds);
  const contactSlots: number[] = [];
  contacts.forEach(({ window }, index) => {
    contactSlots[window.id] = index;
  });
  const boundEvents = events.flatMap((event) => {
    const slot: number | undefined = contactSlots[event.id];
    return slot === undefined ? [] : [{ ...event, slot }];
  });
  const eventAt = AutoMovieEngineKeyframeSearch.prepareFirstAtOrAfter(
    boundEvents.length,
    (index) => boundEvents[index]!.time,
  );
  const eventAfter = AutoMovieEngineKeyframeSearch.prepareFirstAfter(
    boundEvents.length,
    (index) => boundEvents[index]!.time,
  );
  const firstContact: number = boundEvents[0]?.time ?? Infinity;
  const contactSlotsAt: (leaf: number) => readonly number[] =
    preparePlaybackOrdinals(boundEvents.length * 2, (cover): void => {
      // Give each exact boundary and the gap after it separate leaves.
      for (const [slot, { window }] of contacts.entries()) {
        const first: number = 2 * (eventAfter(window.start) - 1);
        const last: number = 2 * (eventAfter(window.end) - 1);
        if (window.start <= window.end) cover(first, last, slot);
        else {
          cover(first, first, slot);
          if (first !== last) cover(last, last, slot);
        }
      }
    });

  function read(
    requestedTime: number,
  ): IAutoMovieMotionHumanPerformance.IDisplayBatch {
    const time: number = Math.min(end, Math.max(0, requestedTime));
    const reached: number = eventAfter(requestedTime);
    const boundary: boolean = boundEvents[reached - 1]?.time === requestedTime;
    const live: readonly number[] =
      firstContact <= requestedTime
        ? contactSlotsAt(2 * (reached - 1) + (boundary ? 0 : 1))
        : [];
    const contactPeople: boolean[] = [];
    const contactProps: boolean[] = [];
    const contactSites: boolean[][] = [];
    for (const slot of live) {
      const { person, supportPerson, supportProp, supportSite }: IBoundContact =
        contacts[slot]!;
      contactPeople[person] = true;
      if (supportPerson >= 0) contactPeople[supportPerson] = true;
      if (supportProp >= 0) contactProps[supportProp] = true;
      if (supportProp >= 0 && supportSite !== undefined)
        (contactSites[supportProp] ?? (contactSites[supportProp] = []))[
          supportSite
        ] = true;
    }
    const sampledPeople = readPeople.map((read, index) =>
      read?.sample(time, contactPeople[index] === true),
    );
    const carrierBones: CarrierBones | undefined =
      carriers.size === 0
        ? undefined
        : (second, subject, bone) => {
            if (second !== time) return undefined;
            const index: number | undefined = carriers.get(subject);
            if (index === undefined) return undefined;
            return readPeople[index]?.carrier(time, bone, sampledPeople[index]!);
          };
    const sample: IDisplaySample = {
      people: sampledPeople,
      props: readProps.map((read, index) =>
        read?.sample(
          time,
          contactProps[index] === true,
          contactSites[index],
          carrierBones,
        ),
      ),
    };
    const active: DisplayedContact[][] = [];
    const pairs: DisplayedContact[] = [];
    for (const slot of live) {
      const { window, person, effector, support }: IBoundContact = contacts[slot]!;
      const { point, frame }: ISupportSample = support(sample);
      const pair: DisplayedContact = {
        window,
        effector: effector(sample.people[person]?.bones ?? []),
        support: point,
        ...(frame === undefined ? {} : { supportFrame: frame }),
      };
      if (window.start <= requestedTime && requestedTime < window.end)
        (active[person] ?? (active[person] = [])).push(pair);
      if (boundary) pairs[slot] = pair;
    }
    const exact: ContactEvent[][] = [];
    for (
      let index: number = boundary ? eventAt(requestedTime) : reached;
      index < reached;
      ++index
    ) {
      const event = boundEvents[index]!;
      const { person }: IBoundContact = contacts[event.slot]!;
      (exact[person] ?? (exact[person] = [])).push({
        time: event.time,
        order: event.order,
        event: { type: event.type, contact: pairs[event.slot]! },
      });
    }
    const displayedPeople = readPeople.map((read, index) =>
      read?.project(
        time,
        sample.people[index]!,
        active[index] ?? [],
        exact[index] ?? [],
      ),
    );
    const displayedProps = readProps.map((read, index) =>
      read?.project(sample.props[index]!),
    );
    return {
      requestedTime,
      time,
      people: shownPersonSlots.map((index) => displayedPeople[index]!),
      props: shownPropSlots.map((index) => displayedProps[index]!),
    };
  }
  if (errors.length !== 0 && shownPersonSlots.length + shownPropSlots.length === 0)
    return { success: false, value: null, errors };
  const value: IAutoMovieMotionHumanPerformance.IDisplayReader = Object.assign(read, {
    contacts: contacts.map(({ window }: IBoundContact): IBoundContact["window"] => window),
  });
  return errors.length === 0 ? { success: true, value } : { success: false, value, errors };
}

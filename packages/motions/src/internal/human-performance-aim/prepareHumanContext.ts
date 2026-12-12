import type {
  AutoMovieHumanoidBone,
  AutoMovieMotionHumanActionKey,
  AutoMovieMotionHumanScheduledInstant,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanComposed,
  IAutoMovieMotionHumanForce,
  IAutoMovieMotionHumanObstacle,
  IAutoMovieMotionHumanPerformanceAim,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionTarget,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import { countPlacedHumanActionOccurrences } from "../action-placement";
import { prepareHumanAheadDemands } from "../action-placement/prepareHumanAheadDemands";
import { readHumanAheadCut } from "../action-placement/readHumanAheadCut";
import { reader as humanPerformanceJointReader } from "../authored-motion-timing/human-performance-joint/reader";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareWithin as humanForcePrepareWithin } from "../force-exchange/human-force/prepareWithin";
import { HumanPerformancePlaceAction } from "../human-performance-reading/HumanPerformancePlaceAction";
import { HumanPerformancePlacePerformer } from "../human-performance-reading/HumanPerformancePlacePerformer";
import { HumanPerformancePlaceProp } from "../human-performance-reading/HumanPerformancePlaceProp";
import { reader as humanPerformanceMeetingReader } from "../human-performance-reading/human-performance-meeting/reader";
import { skill as humanPerformanceStyleSkill } from "../human-performance-reading/human-performance-style/skill";
import { composeHumanSegment } from "../part-composition/composeHumanSegment";
import { prepareHumanPlaceCue } from "../performance-cues/prepareHumanPlaceCue";
import { readHumanPerformanceInstant } from "../performance-layers/readHumanPerformanceInstant";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import type { IHumanPlacementDependency } from "../performance-state/IHumanPlacementDependency";
import { prepareHumanCarrier } from "../reference-frames/prepareHumanCarrier";
import { series as humanSkillSeries } from "../striking-timing/human-skill/series";
import { stream as humanSkillStream } from "../striking-timing/human-skill/stream";
import type { IProps as IPrepareHumanContextProps } from "./prepare-human-context/IProps";
import type { IResult as IPrepareHumanContextResult } from "./prepare-human-context/IResult";
import { beneath } from "./prepare-human-context/beneath";
import { prepareCarrierBones } from "./prepare-human-context/prepareCarrierBones";
import { prepareEntity } from "./prepare-human-context/prepareEntity";
import { settleHumanContext } from "./prepare-human-context/settleHumanContext";
import { waiting } from "./prepare-human-context/waiting";
import { prepareHumanAimPerformer } from "./prepareHumanAimPerformer";
import { prepareHumanAimTarget } from "./prepareHumanAimTarget";
import { prepareTravelPeers } from "./prepareTravelPeers";

/**
 * What one placed intent prepares from: its performer's entry state and the
 * performance's readers, each a closure over data alone.
 */
export function prepareHumanContext(
  self: IHumanPerformanceState,
  props: IPrepareHumanContextProps,
): IPrepareHumanContextResult {
  const { intent, person, playing, params, entry, previous, over } = props;
  const dependency: IHumanPlacementDependency | undefined =
    self.placement?.active;
  if (dependency !== undefined && (over || person.layers.length !== 0))
    dependency.readOpaque = true;
  const origin: number = props.start;
  const name: AutoMovieMotionHumanActionKey = intent.capability;
  const body: IAutoMovieMotionHumanBody = person.performer.body;
  const instance: number = countPlacedHumanActionOccurrences(
    self,
    person,
    intent.anchor ?? name,
  );
  const meetings: readonly (number | undefined)[] = waiting(
    self,
    intent.subject,
  );
  function prepareOwnBones(
    requested?: readonly AutoMovieHumanoidBone[],
  ): () => IAutoMovieResolvedBones {
    const bones: ReturnType<typeof preparePoseBones> = preparePoseBones(
      body,
      requested,
    );
    return (): IAutoMovieResolvedBones => bones(entry.pose);
  }
  function named(id: string, otherwise: string): string {
    return (
      Object.entries(params).find(
        ([, value]: [string, unknown]): boolean => value === id,
      )?.[0] ?? otherwise
    );
  }
  const aiming: IAutoMovieMotionHumanPerformanceAim.IOwn =
    prepareHumanAimPerformer(body, prepareOwnBones, intent.subject);
  const within: ReturnType<typeof humanForcePrepareWithin> =
    humanForcePrepareWithin(self.forces, intent.subject);
  function prepareForces(
    offset: number,
  ): NonNullable<IAutoMovieMotionHumanActionContext["forces"]> {
    return (start: number, end: number): readonly IAutoMovieMotionHumanForce[] => {
      if (dependency !== undefined) dependency.readForces = true;
      return within(offset + start, offset + end);
    };
  }
  function prop(
    carrier?: IAutoMovieMotionHumanComposed,
  ): IAutoMovieMotionHumanActionContext["prop"] {
    return HumanPerformancePlaceProp(
      self,
      intent.subject,
      carrier === undefined ? undefined : prepareCarrierBones(body, carrier),
      named,
      entry,
      prepareOwnBones,
      playing.catching,
    );
  }
  const carrier: IAutoMovieMotionHumanSegment | undefined = over
    ? previous
    : undefined;
  const priorOverlays: IAutoMovieMotionHumanSegment.IOverlay[] =
    carrier === undefined ? [] : [...person.overlays];
  const prior: ReadonlySet<number> | undefined =
    carrier === undefined
      ? undefined
      : new Set(
          [...person.segments, ...priorOverlays].map(({ entry }) => entry),
        );
  const rawCue: ReturnType<typeof prepareHumanPlaceCue> = prepareHumanPlaceCue(
    self,
    named,
  );
  const rawPerformer: ReturnType<typeof HumanPerformancePlacePerformer> =
    HumanPerformancePlacePerformer(
      self,
      intent.subject,
      prepareOwnBones,
      meetings,
      named,
    );
  const rawProp: IAutoMovieMotionHumanActionContext["prop"] = prop(
    carrier?.composed,
  );
  const rawMeeting: ReturnType<typeof humanPerformanceMeetingReader> =
    humanPerformanceMeetingReader(
      self,
      intent.subject,
      body,
      entry,
      origin,
      name,
      props.meetings,
    );
  const rawTiming: ReturnType<typeof humanPerformanceJointReader> =
    humanPerformanceJointReader(self, intent.subject, origin);
  const rawAction: ReturnType<typeof HumanPerformancePlaceAction> =
    HumanPerformancePlaceAction(self, named);
  const own: IAutoMovieMotionHumanActionContext = {
    subject: intent.subject,
    body,
    params,
    skill: humanPerformanceStyleSkill(person.performer, name, person.skill),
    ...(person.performer.style?.seed === undefined
      ? {}
      : { styleSeed: person.performer.style.seed }),
    dominance: person.dominance,
    ...(person.performer.attributes === undefined
      ? {}
      : { attributes: person.performer.attributes }),
    ...(playing.discipline === undefined
      ? {}
      : { discipline: playing.discipline }),
    entry,
    offset: origin,
    ...(over && previous !== undefined
      ? { beneath: [beneath(previous, origin)] }
      : {}),
    time: (at: AutoMovieMotionHumanScheduledInstant) => {
      if (dependency !== undefined && typeof at !== "number")
        dependency.readOpaque = true;
      return readHumanPerformanceInstant(self, at, props.entries);
    },
    prepareAim: (
      target: IAutoMovieMotionTarget,
    ): ReturnType<IAutoMovieMotionHumanActionContext["prepareAim"]> => {
      if (dependency !== undefined) dependency.readOpaque = true;
      const read: ReturnType<typeof prepareHumanAimTarget> =
        prepareHumanAimTarget(self, target, aiming, meetings);
      return (t: number): ReturnType<typeof read> =>
        read(t, entry.posture);
    },
    forces: prepareForces(origin),
    random: (channel: string): ReturnType<typeof humanSkillStream> =>
      humanSkillStream(
        person.skill,
        intent.subject,
        intent.anchor ?? name,
        instance,
        channel,
      ),
    series: (
      channel: string,
    ): IAutoMovieMotionHumanActionContext.ISeries => ({
      random: humanSkillSeries(
        person.skill,
        intent.subject,
        intent.anchor ?? name,
        channel,
      ),
      index: instance,
    }),
    cue:
      dependency === undefined
        ? rawCue
        : (...args: Parameters<typeof rawCue>): ReturnType<typeof rawCue> => {
            dependency.readOpaque = true;
            return rawCue(...args);
          },
    obstacles: (): readonly IAutoMovieMotionHumanObstacle[] => self.obstacles,
    ...("avoid" in params && params.avoid !== undefined
      ? { prepareTravelPeers: prepareTravelPeers(self, intent.subject) }
      : {}),
    performer:
      dependency === undefined
        ? rawPerformer
        : (subject: string): ReturnType<typeof rawPerformer> => {
            if (subject !== intent.subject)
              dependency.readPerformers.add(subject);
            return rawPerformer(subject);
          },
    prop:
      dependency === undefined
        ? rawProp
        : (...args: Parameters<typeof rawProp>): ReturnType<typeof rawProp> => {
            dependency.readOpaque = true;
            return rawProp(...args);
          },
    meeting:
      dependency === undefined
        ? rawMeeting
        : (
            ...args: Parameters<typeof rawMeeting>
          ): ReturnType<typeof rawMeeting> => {
            dependency.readOpaque = true;
            return rawMeeting(...args);
          },
    timing:
      dependency === undefined
        ? rawTiming
        : (
            ...args: Parameters<typeof rawTiming>
          ): ReturnType<typeof rawTiming> => {
            dependency.readOpaque = true;
            return rawTiming(...args);
          },
    action:
      dependency === undefined
        ? rawAction
        : (
            ...args: Parameters<typeof rawAction>
          ): ReturnType<typeof rawAction> => {
            dependency.readOpaque = true;
            return rawAction(...args);
          },
  };
  const cut: IAutoMovieMotionHumanActionContext.ICut | undefined = over
    ? undefined
    : readHumanAheadCut(self, intent, person.segments.length);
  const riding: IAutoMovieMotionHumanActionContext =
    over && previous !== undefined
      ? { ...own, carrier: prepareHumanCarrier(own, previous) }
      : own;
  const rawDemands: ReturnType<typeof prepareHumanAheadDemands> | undefined =
    over
      ? undefined
      : prepareHumanAheadDemands(self, riding, person.segments.length);
  const rawEntity: ReturnType<typeof prepareEntity> = prepareEntity(
    self,
    playing,
    riding,
  );
  const context: IAutoMovieMotionHumanActionContext = {
    ...riding,
    ...(rawDemands === undefined
      ? {}
      : {
          prepareDemands:
            dependency === undefined
              ? rawDemands
              : (
                  ...args: Parameters<typeof rawDemands>
                ): ReturnType<typeof rawDemands> => {
                  dependency.readOpaque = true;
                  return rawDemands(...args);
                },
        }),
    ...(cut === undefined ? {} : { cut }),
    entity:
      dependency === undefined
        ? rawEntity
        : (id: string): ReturnType<typeof rawEntity> => {
            dependency.readEntities.add(id);
            return rawEntity(id);
          },
  };
  return { context, rebase, settle };

  // A cut can start an action after its time zero. Forces follow that clock.
  function rebase(
    placed: IAutoMovieMotionHumanActionContext,
    offset: number,
  ): IAutoMovieMotionHumanActionContext {
    return placed.offset === offset
      ? placed
      : { ...placed, offset, forces: prepareForces(offset) };
  }

  function settle(
    placed: IAutoMovieMotionHumanActionContext,
  ): IAutoMovieMotionHumanActionContext {
    const settled: IAutoMovieMotionHumanActionContext = settleHumanContext(
      self,
      props.meetings,
      placed,
    );
    if (carrier === undefined || prior === undefined) return settled;
    const holds: IAutoMovieMotionHumanSegment.IHeld[] = person.holds
      .filter(({ source }) => source === undefined || prior.has(source.entry))
      .map((hold) =>
        hold.takenBy === undefined || prior.has(hold.takenBy)
          ? hold
          : { ...hold, end: Infinity, takenBy: undefined, riding: undefined },
      );
    const display: IAutoMovieMotionHumanComposed = composeHumanSegment(
      { ...person, overlays: priorOverlays, holds },
      { ...carrier, anchors: undefined },
    );
    const read: IAutoMovieMotionHumanActionContext = {
      ...settled,
      prop: prop(display),
    };
    return { ...read, entity: prepareEntity(self, playing, read) };
  }
}

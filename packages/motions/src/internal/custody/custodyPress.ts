import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPhasesAimed,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBearing } from "../../authoring/AutoMovieMotionHumanBearing";
import { AutoMovieMotionHumanEntry } from "../../authoring/AutoMovieMotionHumanEntry";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanHand } from "../../authoring/AutoMovieMotionHumanHand";
import { AutoMovieMotionHumanTrunk } from "../../authoring/AutoMovieMotionHumanTrunk";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";
import { admitHumanEntryPlanted } from "../action-entry/requireHumanEntryPlanted";
import { findHumanContactLimb } from "../action-preparation/findHumanContactLimb";
import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { custodyMeasurePush } from "./custodyMeasurePush";

/** Bind the material and effort before placing a stationary palm bearing. */
export function custodyPress(
  context: IAutoMovieMotionHumanActionContext,
  load: IAutoMovieMotionHumanCustody.IPress,
): IAutoMovieResult<IAutoMovieMotionHumanCustody.IPreparedPress, IAutoMovieMotionError, null> {
  const entered: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["standing"]);
  if (!entered.success) return entered;
  const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
  if (!planted.success) return withContactWarnings(planted, entered);
  const measured: ReturnType<typeof custodyMeasurePush> = custodyMeasurePush(context, load);
  if (!measured.success) return withContactWarnings(measured, entered, planted);
  const effort: NonNullable<typeof measured.value> = measured.value;
  if (load.handles.length === 2 && load.handles[0]!.site === load.handles[1]!.site)
    return withContactWarnings(humanValidationFailure(context, [{
      kind: "parameter",
      axis: "handles",
      value: load.handles,
      reason: "both open palms would bear at the same material point",
      fix: "give a separate material site for each palm",
    }]), entered, planted, measured);
  const forward: IAutoMovieVector3 = AutoMovieMotionHumanFrame.floor(
    context.entry.posture.root,
    context.entry.posture.yaw,
  ).forward;
  const normal: IAutoMovieVector3 =
    load.direction === "pull"
      ? forward
      : AutoMovieEngineVector3.scale(forward, -1);
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [
    ...(entered.warnings ?? []),
    ...(planted.warnings ?? []),
    ...(measured.warnings ?? []),
  ];
  const palms: IPreparedPalm[] = [];
  for (const { side, site } of load.handles) {
    const free: ReturnType<typeof admitHumanEntryFreeHand> = admitHumanEntryFreeHand(context, { side, axis: `handles.${side}` });
    warnings.push(...(free.warnings ?? []));
    if (!free.success) {
      errors.push(...free.errors);
      continue;
    }
    const support: ReturnType<typeof AutoMovieMotionHumanHand.palmSupport> = AutoMovieMotionHumanHand.palmSupport(context, {
      target: { type: "site", entity: load.carrier, site },
      normal,
    });
    warnings.push(...(support.warnings ?? []));
    if (!support.success) {
      errors.push(...support.errors);
      continue;
    }
    const face: NonNullable<typeof support.value> = support.value;
    const travel: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareDistance>> =
      AutoMovieMotionHumanFrame.prepareDistance(context, {
        from: { type: "link", link: `${side}Hand` },
        to: face.target,
      })(0);
    warnings.push(...(travel.warnings ?? []));
    if (!travel.success) {
      errors.push(...travel.errors);
      continue;
    }
    palms.push({ side, face, travel: travel.value });
  }
  const findings: { warnings?: typeof warnings } = warnings.length === 0 ? {} : { warnings };
  if (errors.length !== 0) return { success: false, value: null, errors, ...findings };
  const aim: IAutoMovieMotionHumanPhasesAimed = {
    type: "aimed",
    reach: Math.max(...palms.map(({ travel }) => travel)),
    target: Math.min(...palms.map(({ face }) => face.width)),
  };
  return { success: true, value: { aim, place }, ...findings };

  function place<Instant extends string>({
    phases,
    base,
    start,
    end,
  }: IAutoMovieMotionHumanCustody.IPressPlacement<Instant>): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
    const contact: number = phases.time(start);
    const release: number = phases.time(end);
    if (!(0 < contact && contact < release && release < phases.end))
      return humanValidationFailure(context, [{
        kind: "parameter",
        axis: "end",
        value: release,
        feasible: {
          kind: "range",
          minimum: contact,
          maximum: phases.end,
          unit: "s",
          open: "both",
        },
        reason: "the press needs time to approach, bear and return",
        fix: "name the contact and release strictly inside the action",
      }], release);
    const rested: ReturnType<typeof admitRestingSupports> = admitRestingSupports(context, load.carrier, phases.end);
    if (!rested.success) return rested;
    const entered: IAutoMovieMotionHumanActionContext =
      AutoMovieMotionHumanAuthoring.over(context, [base]);
    const warnings: IAutoMovieMotionError[] = [...(rested.warnings ?? [])];
    const leaned: ReturnType<typeof AutoMovieMotionHumanTrunk.lean> | undefined = effort.lean === 0
      ? undefined
      : AutoMovieMotionHumanTrunk.lean(entered, {
              phases,
              start: "start",
              end: "end",
              rise: contact,
              fall: phases.end - release,
              toward: { type: "heading", azimuth: effort.lean < 0 ? 180 : 0 },
              angle: Math.abs(effort.lean),
        });
    if (leaned?.success === false)
      return warnings.length === 0 ? leaned : { ...leaned, warnings: [...warnings, ...(leaned.warnings ?? [])] };
    warnings.push(...(leaned?.warnings ?? []));
    // The lean solves over the entered base. Its leg tracks replace the
    // base tracks, so they own the same stationary plants for this press.
    const trunk: IAutoMovieMotionHumanPreparedPart[] = leaned === undefined ? [] : [{
      ...leaned.value,
      contacts: [
        ...leaned.value.contacts,
        ...base.contacts.filter(
          (plant: IAutoMovieMotionHumanPreparedContact): boolean =>
            plant.kind === "plant" &&
            leaned.value.tracks.some(
              (track: IAutoMovieMotionHumanPreparedTrack): boolean =>
                track.type === "limb" &&
                track.limb === findHumanContactLimb(plant.part) &&
                track.start <= plant.start * phases.end &&
                track.end >= plant.end * phases.end,
            ),
        ),
      ],
    }];
    const leaning: IAutoMovieMotionHumanActionContext =
      AutoMovieMotionHumanAuthoring.over(entered, trunk);
    const parts: IAutoMovieMotionHumanPreparedPart[] = [...trunk];
    const errors: IAutoMovieMotionError[] = [];
    for (const { side, face } of palms) {
      const bearing: ReturnType<typeof AutoMovieMotionHumanBearing.bear> = AutoMovieMotionHumanBearing.bear(leaning, {
        phases,
        effector: { type: "hand", side, surface: "palm" },
        target: face.target,
        start,
        end,
        shape: "flat",
        exact: true,
        recourse: [],
      });
      warnings.push(...(bearing.warnings ?? []));
      if (bearing.success) parts.push(bearing.value);
      else errors.push(...bearing.errors);
    }
    const findings: { warnings?: typeof warnings } = warnings.length === 0 ? {} : { warnings };
    return errors.length === 0
      ? { success: true, value: joinHumanParts(parts), ...findings }
      : { success: false, value: null, errors, ...findings };
  }
}

interface IPreparedPalm {
  side: AutoMovieHumanSide;
  face: IAutoMovieMotionHumanHand.IPalmSupportFace;
  travel: number;
}

function admitRestingSupports(
  context: IAutoMovieMotionHumanActionContext,
  prop: string,
  duration: number,
): IAutoMovieResult<null, IAutoMovieMotionError> {
  const filmEnd: number = context.offset + duration;
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, prop);
  if (!binding.success) return binding;
  const reader: IAutoMovieMotionHumanPropReader = binding.value;
  const declared = reader.prop;
  const still: boolean =
    reader.restsThrough?.(filmEnd) ??
    (declared.motion === undefined &&
      declared.poseAt === undefined &&
      declared.point === undefined &&
      declared.worn === undefined &&
      declared.mounted === undefined);
  const errors: IHumanMotionAbortProps[] = [];
  if (!still)
    errors.push({
      kind: "base",
      axis: "prop",
      value: prop,
      reason: "stationary pressure needs fixed material through the release",
      fix: "keep the prop stationary through the press and return",
    });
  const supports: Map<string, boolean> = new Map([[prop, still]]);
  for (const foot of ["leftFoot", "rightFoot"] as const) {
    const contact: IAutoMovieMotionHumanEntryState.ISupport | null =
      AutoMovieMotionHumanEntry.support(context, foot);
    if (contact?.kind === "plant" && contact.support.kind === "ground") continue;
    if (contact?.kind === "plant" && contact.support.kind === "prop") {
      const subject: string = contact.support.subject;
      let fixed: boolean | undefined = supports.get(subject);
      if (fixed === undefined) {
        const base: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, subject, duration);
        if (!base.success) {
          errors.push(...base.errors);
          continue;
        }
        fixed = base.value.restsThrough?.(filmEnd) ?? false;
        supports.set(subject, fixed);
      }
      if (fixed) continue;
    }
    errors.push({
      kind: "base",
      axis: "base",
      value: foot,
      reason: "stationary pressure needs both feet planted on stationary supports",
      fix: "plant both feet on a fixed surface before pressing",
    });
  }
  return errors.length === 0
    ? { success: true, value: null }
    : humanValidationFailure(context, errors, duration);
}

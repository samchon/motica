import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidRegion,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readSupportObservation } from "../../carrier-support/readSupportObservation";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";

import type { IHumanPlan } from "../../action-preparation/IHumanPlan";
import { humanPostureHeading } from "../../body-kinematics/humanPostureHeading";
import { humanPostureHeadingAngles } from "../../body-kinematics/humanPostureHeadingAngles";
import { prepareCarryHumanPosture } from "../../body-kinematics/prepareCarryHumanPosture";
import { HUMAN_MATERIAL_CONTACT_NORMAL } from "../../material-contact/geometry/HUMAN_MATERIAL_CONTACT_NORMAL";
import type { IHumanMaterialContactFace } from "../../material-contact/geometry/IHumanMaterialContactFace";
import type { IHumanMaterialContactSite } from "../../material-contact/geometry/IHumanMaterialContactSite";
import { prepareHumanMaterialContactPosture } from "../../material-contact/posture/prepareHumanMaterialContactPosture";
import type {
  IHumanMaterialContactSnapshot,
} from "../../material-contact/site/IHumanMaterialContactSnapshot";
import type {
  IHumanPreparedMaterialContactSite,
} from "../../material-contact/site/IHumanPreparedMaterialContactSite";
import {
  prepareHumanMaterialContact,
} from "../../material-contact/site/prepareHumanMaterialContact";
import { prepareHumanMaterialContactStill } from "../../material-contact/site/prepareHumanMaterialContactStill";
import {
  readHumanMaterialContactSnapshot,
} from "../../material-contact/site/readHumanMaterialContactSnapshot";
import { prepareMotionIntervalLinear } from "../../phase-clock/prepareMotionIntervalLinear";
import { prepareHumanShapeBlend } from "../../pose-shape-blend/prepareHumanShapeBlend";
import { prepareHumanSampledTrajectoryResult } from "../../posture-curves/sampling/prepareHumanSampledTrajectory";
import { readHumanFrameProp } from "../../reference-frames/readHumanFrameProp";
import type { ILieOnSurfaceSeatKey } from "./ILieOnSurfaceSeatKey";
import { LIE_DOWN_POSES } from "./LIE_DOWN_POSES";
import { isBearingMaterial } from "./isBearingMaterial";
import { lieOnSurfaceSite } from "./lieOnSurfaceSite";
import { BEHIND } from "./motion-human-lie-on/BEHIND";
import type { IClock } from "./motion-human-lie-on/IClock";
import type { IKey } from "./motion-human-lie-on/IKey";
import type { IStage } from "./motion-human-lie-on/IStage";
import { MARGIN } from "./motion-human-lie-on/MARGIN";
import { first } from "./motion-human-lie-on/first";
import { prepareLieOnSurfaceFits } from "./prepareLieOnSurfaceFits";
import { prepareLieOnSurfaceSeatKey } from "./prepareLieOnSurfaceSeatKey";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";

/**
 * The base plan of a transition between sitting on a raised surface's long
 * edge and lying on it (`AutoMovieMotionHumanBase.lieOn`).
 *
 * Lying down, the trunk lowers onto the side that turns toward the head end
 * (the body's left on the edge whose left points there) while the legs swing
 * up onto the surface, then the body rolls onto its back; rising reverses the
 * route from lying to sitting on the edge, feet on the floor. The keys are the
 * floor's side-lying and supine postures (`lieDownPoses`, VanSant 1988
 * components) laid along the surface's length, the hips on its midline with
 * the head's room before them, the body turning on the shortest rotation
 * between the keys' tilts. Lying, the body rests on the surface's material
 * face: the root's height puts the lowest collider on it, the torso required
 * to bear on the face; between the edge and the side the hips travel on a
 * straight line. A moving surface carries the body with it.
 * Parameter context: The occurrence's context.
 * Parameter props: The phases, the prop's surface and edge, the position, the
 * direction, the start and the arrivals.
 * Returns: The base plan, lying or seated.
 * `base` without the entered bearing on the named edge or surface;
 * `affordance` for a surface or edge the prop does not declare, a surface with no lying face or
 * not level; the dimension's refusal for a surface shorter than the body and
 * `MARGIN` or narrower than the shoulders and twice `MARGIN`; `reach` on
 * `surface` when the torso misses it; `parameter` on `at` for a count of
 * arrivals the route does not have.
 */
export function motionHumanLieOn<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.ILieOn<Instant>,
): IAutoMovieResult<IHumanPlan, IAutoMovieMotionError, IHumanPlan | null> {
  const body: IAutoMovieMotionHumanActionContext["body"] = context.body;
  const rise: boolean = props.rise === true;
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  const reader: IAutoMovieMotionHumanPropReader | undefined = readHumanFrameProp(context, props.prop);
  if (reader === undefined)
    return humanValidationFailure(context, [{
      kind: "affordance", axis: "prop", value: props.prop,
      reason: "the named support is absent",
      fix: "name a staged surface with a seat at its edge",
    }], 0, entry.root);
  const receiving: ReturnType<typeof lieOnSurfaceSite> = lieOnSurfaceSite(
    reader,
    props.surface ?? "surface",
    "surface",
    context.offset,
  );
  if (!receiving.success) return receiving;
  const edging: ReturnType<typeof lieOnSurfaceSite> = lieOnSurfaceSite(
    reader,
    props.edge,
    "seat",
    context.offset,
  );
  if (!edging.success) return edging;
  const surface: IAutoMovieAffordance = receiving.value;
  const edge: IAutoMovieAffordance = edging.value;
  const enteredSite: string = rise ? surface.id : edge.id;
  const enteredBearing: boolean = context.entry.supports.some(
    ({ kind, support }: IAutoMovieMotionHumanEntryState.ISupport): boolean =>
      kind === (rise ? "lie" : "seat") && support.kind === "prop" &&
      support.subject === props.prop && support.point === enteredSite,
  );
  if (context.entry.base.kind !== (rise ? "lying" : "seated") || !enteredBearing)
    return humanValidationFailure(context, [{
      kind: "base",
      axis: rise ? "surface" : "edge",
      value: enteredSite,
      reason: rise
        ? "sitting up starts lying on the named surface"
        : "lying down onto a raised surface starts seated on its named edge",
      fix: rise ? "lie down on the named surface first" : "sit on the named edge first",
    }], 0, entry.root);
  const { offset: film } = context;
  const { end } = props.phases;
  const openingMaterial: IHumanMaterialContactSnapshot =
    readHumanMaterialContactSnapshot(reader, film);
  const prepared: IHumanPreparedMaterialContactSite | undefined =
    prepareHumanMaterialContact(reader, surface.id)(film, openingMaterial);
  if (prepared === undefined)
    return humanValidationFailure(context, [{
      kind: "affordance",
      axis: "surface",
      value: surface.id,
      reason: "the site does not declare a lying face",
      fix: "use a dimensioned bed or bench surface",
    }], 0, entry.root);
  const opened: ReturnType<typeof prepared.opening> = prepared.opening();
  if (!opened.success) return { ...opened, value: null };
  const face: IHumanMaterialContactFace = opened.value;
  const material: IHumanMaterialContactSite = prepareHumanMaterialContactStill(
    reader,
    prepared,
  )(film, film + end, face);
  const bed: IAutoMovieRigidTransform = face.frame;
  const carry: ReturnType<typeof prepareCarryHumanPosture> =
    prepareCarryHumanPosture(bed);
  const seat: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(
    openingMaterial.frame,
  )({ position: edge.frame.translation, rotation: edge.frame.rotation });
  const fits: ReturnType<ReturnType<typeof prepareLieOnSurfaceFits>> = prepareLieOnSurfaceFits(body, MARGIN)(surface, film);
  if (!fits.success) return withContactWarnings(fits, opened);

  // The head end lies along the surface's -Z; the body lies onto the side
  // that turns toward it.
  const head: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    bed.rotation,
    { x: 0, y: 0, z: -1 },
  );
  const out: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    seat.rotation,
    { x: 0, y: 0, z: 1 },
  );
  const yaw: number = (Math.atan2(out.x, out.z) * 180) / Math.PI;
  const left: IAutoMovieVector3 = {
    x: Math.cos((yaw * Math.PI) / 180),
    y: 0,
    z: -Math.sin((yaw * Math.PI) / 180),
  };
  const side: AutoMovieHumanSide =
    AutoMovieEngineVector3.dot(left, head) >= 0 ? "left" : "right";
  const roll: number = side === "left" ? -90 : 90;
  const hipsRest: IAutoMovieVector3 =
    body.rest[AutoMovieEngineBoneIndex.hips]!;
  function offset(posture: IAutoMovieMotionHumanPosture): IAutoMovieVector3 {
    return AutoMovieEngineQuaternion.rotateVector(
      humanPostureHeading(posture),
      hipsRest,
    );
  }
  const reach: number = body.measure.stature - hipsRest.y;
  const lyingHips: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    bed.position,
    AutoMovieEngineVector3.scale(head, surface.depth! / 2 - MARGIN - reach),
  );
  const entryHips: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    entry.root,
    offset(entry),
  );
  const along: number = AutoMovieEngineVector3.dot(
    AutoMovieEngineVector3.subtract(
      rise ? entryHips : lyingHips,
      seat.position,
    ),
    head,
  );
  const seatedHips: IAutoMovieVector3 = rise
    ? AutoMovieEngineVector3.add(
        AutoMovieEngineVector3.add(
          seat.position,
          AutoMovieEngineVector3.scale(head, along),
        ),
        {
          ...AutoMovieEngineVector3.scale(out, -BEHIND),
          y: entryHips.y - bed.position.y,
        },
      )
    : entryHips;
  const perched: ILieOnSurfaceSeatKey | undefined = rise
    ? prepareLieOnSurfaceSeatKey(body)(seatedHips.y, 0)
    : undefined;
  const seated: IKey = {
    pose: perched?.pose ?? { pitch: entry.pitch, roll: entry.roll, joints: entry.joints },
    yaw: rise ? yaw : entry.yaw,
    hips: seatedHips,
    lying: false,
  };
  const lateral: IKey = {
    pose: {
      ...(side === "left"
        ? LIE_DOWN_POSES.lateralLeft
        : LIE_DOWN_POSES.lateralRight),
      pitch: -2,
      roll,
    },
    yaw,
    hips: lyingHips,
    lying: true,
  };
  const supine: IKey = {
    pose: { ...LIE_DOWN_POSES.supine, pitch: -90, roll },
    yaw,
    hips: lyingHips,
    lying: true,
  };
  const position: "supine" | "lateral" = props.position ?? "supine";
  const lyingEntry: IKey = rise
    ? {
        pose: { pitch: entry.pitch, roll: entry.roll, joints: entry.joints },
        yaw: entry.yaw,
        hips: entryHips,
        lying: true,
      }
    : seated;
  const keys: readonly IKey[] = rise
    ? position === "supine"
      ? [lyingEntry, lateral, seated]
      : [lyingEntry, seated]
    : position === "supine"
      ? [seated, lateral, supine]
      : [seated, lateral];
  if (props.times.length !== keys.length - 1)
    return withContactWarnings(humanValidationFailure(context, [{
      kind: "parameter",
      axis: "at",
      value: props.times.length,
      feasible: {
        kind: "range",
        minimum: keys.length - 1,
        maximum: keys.length - 1,
        unit: "",
        whole: true,
      },
      reason: `this route reaches ${keys.length - 1} postures after its entry, and ${props.times.length} arrival instants were named`,
      fix: "name one arrival instant per posture of the route",
    }]), opened, fits);
  // Each stage's instants resolved once, where they enter.
  const opening: number = props.phases.time(props.start);
  const arrivals: number[] = props.times.map((name: Instant): number =>
    props.phases.time(name),
  );
  const { share } = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const clocks: IClock[] = [];
  for (const [i, arrival] of arrivals.entries()) {
    const start: number = i === 0 ? opening : arrivals[i - 1]!;
    if (arrival <= start)
      return withContactWarnings(humanValidationFailure(context, [{
        kind: "parameter",
        axis: "at",
        value: props.times[i]!,
        reason: "an arrival does not follow the previous posture",
        fix: "name the transition's arrivals in increasing time order",
      }], start), opened, fits);
    const progress: (t: number) => number = prepareMotionIntervalLinear(
      start,
      arrival,
    );
    clocks.push({ start, end: arrival, ratio: (t: number): number => share(progress(t)) });
  }
  const contact: ReturnType<typeof material.prepareContact> = material.prepareContact();
  const exteriorFit: ReturnType<typeof prepareHumanMaterialContactPosture> = prepareHumanMaterialContactPosture(
    body,
    material,
    body.colliders.bones,
    contact,
  );
  if (!exteriorFit.success) return withContactWarnings(exteriorFit, opened, fits);
  const exterior: typeof exteriorFit.value = exteriorFit.value;
  const torsoFit: ReturnType<typeof prepareHumanMaterialContactPosture> = prepareHumanMaterialContactPosture(
    body,
    material,
    ["hips", "spine", "chest"],
    contact,
  );
  if (!torsoFit.success) return withContactWarnings(torsoFit, opened, fits, exteriorFit);
  const torso: typeof torsoFit.value = torsoFit.value;
  const headFit: ReturnType<typeof prepareHumanMaterialContactPosture> = prepareHumanMaterialContactPosture(
    body,
    material,
    ["head"],
    contact,
  );
  if (!headFit.success) return withContactWarnings(headFit, opened, fits, exteriorFit, torsoFit);
  const headContact: typeof headFit.value = headFit.value;
  const warnings: IAutoMovieMotionError[] = [
    ...(opened.warnings ?? []), ...(fits.warnings ?? []), ...(exteriorFit.warnings ?? []),
    ...(torsoFit.warnings ?? []), ...(headFit.warnings ?? []),
  ];
  const vertical: number = AutoMovieEngineQuaternion.rotateVectorY(
    bed.rotation,
    HUMAN_MATERIAL_CONTACT_NORMAL,
  );
  if (vertical < 1 - 1e-12)
    return withContactWarnings(humanValidationFailure(context, [{
      kind: "affordance",
      axis: "surface",
      value: surface.id,
      reason: "the lying route requires a level receiving face",
      fix: "place the lying surface level",
    }], opening, bed.position), { warnings });
  function preparePosed(
    a: IKey,
    b: IKey,
  ): (ratio: number) => IAutoMovieMotionHumanPosture {
    // The whole body turns on the shortest rotation between the keys' own
    // tilts, whatever chart each was written in.
    const turn: (u: number) => IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareSlerp(
        humanPostureHeading({
          yaw: a.yaw,
          pitch: a.pose.pitch,
          roll: a.pose.roll,
        }),
        humanPostureHeading({
          yaw: b.yaw,
          pitch: b.pose.pitch,
          roll: b.pose.roll,
        }),
      );
    const blend: (weight: number) => IAutoMovieMotionHumanPosture["joints"] =
      prepareHumanShapeBlend(a.pose.joints, b.pose.joints);
    return (ratio: number): IAutoMovieMotionHumanPosture => ({
      root: { x: 0, y: 0, z: 0 },
      ...humanPostureHeadingAngles(turn(ratio)),
      joints: blend(ratio),
      limbs: {},
    });
  }
  // Set the body against actual material within the face. A limb hanging
  // beyond its perimeter cannot raise the torso.
  function height(
    posture: IAutoMovieMotionHumanPosture,
    second: () => number,
  ): IAutoMovieResult<number, IAutoMovieMotionError, null> {
    const held: IAutoMovieMotionHumanContactWindow.IMaterial | undefined =
      torso(posture, bed);
    const low: IAutoMovieMotionHumanContactWindow.IMaterial | undefined =
      exterior(posture, bed);
    if (held === undefined || low === undefined)
      return humanValidationFailure(context, [{
        kind: "reach",
        axis: "surface",
        value: surface.id,
        reason: "the lying torso misses the surface",
        fix: "move closer to the center of a wider bed",
      }], second(), posture.root);
    return { success: true, value: posture.root.y - low.clearance };
  }
  function positioned(
    posture: IAutoMovieMotionHumanPosture,
    hips: IAutoMovieVector3,
  ): IAutoMovieMotionHumanPosture {
    return {
      ...posture,
      root: AutoMovieEngineVector3.subtract(hips, offset(posture)),
    };
  }
  function prepareStage(clock: IClock, i: number): IAutoMovieResult<IStage, IAutoMovieMotionError, null> {
    const a: IKey = keys[i]!;
    const b: IKey = keys[i + 1]!;
    const posed: (ratio: number) => IAutoMovieMotionHumanPosture = preparePosed(
      a,
      b,
    );
    // A rise leaves from the height it lies at.
    const left: boolean = rise && i === 0;
    const first: IAutoMovieMotionHumanPosture = positioned(posed(0), a.hips);
    const from: ReturnType<typeof height> = a.lying && !left
      ? height(first, () => clock.start)
      : { success: true, value: first.root.y };
    if (!from.success) return from;
    const last: IAutoMovieMotionHumanPosture = positioned(posed(1), b.hips);
    const to: ReturnType<typeof height> = b.lying ? height(last, () => clock.end) : { success: true, value: last.root.y };
    if (!to.success) return to;
    const hips: (u: number) => IAutoMovieVector3 =
      AutoMovieEngineVector3.prepareLerp(a.hips, b.hips);
    const value: IStage = {
      ...clock,
      from: from.value,
      to: to.value,
      lying: a.lying && b.lying,
      placed: (ratio: number): IAutoMovieMotionHumanPosture =>
        positioned(posed(ratio), hips(ratio)),
    };
    return { success: true, value };
  }
  // The posture at a stage's time, its root at the stage's height.
  function prepareStaged(stage: IStage): IAutoMovieResult<(t: number) => IAutoMovieMotionHumanPosture, IAutoMovieMotionError, null> {
    const { ratio, from, to, placed }: IStage = stage;
    const span: number = to - from;
    const sampled: ReturnType<typeof prepareHumanSampledTrajectoryResult> | undefined = stage.lying
      ? prepareHumanSampledTrajectoryResult({
            start: 0,
            end: 1,
            sample: (u: number): IAutoMovieResult<readonly number[], IAutoMovieMotionError, null> => {
              if (u === 0 || u === 1) return { success: true, value: [u === 0 ? from : to] };
              const at: ReturnType<typeof height> = height(placed(u), () => secondAt(stage, u));
              return at.success ? { ...at, value: [at.value] } : at;
            },
            tolerance: { kind: "absolute", absolute: 0.0005 },
            step: 1 / 120,
          })
      : undefined;
    if (sampled?.success === false) return sampled;
    const rising: (ratio: number) => number = sampled === undefined
      ? (u: number): number => from + span * u
      : first(sampled.value);
    return {
      success: true,
      value: (t: number): IAutoMovieMotionHumanPosture => {
        const u: number = ratio(t);
        const posture: IAutoMovieMotionHumanPosture = placed(u);
        return { ...posture, root: { ...posture.root, y: rising(u) } };
      },
      ...(sampled?.warnings === undefined ? {} : { warnings: sampled.warnings }),
    };
  }
  function secondAt(stage: IStage, progress: number): number {
    let lower: number = 0;
    let upper: number = 1;
    for (;;) {
      const middle: number = (lower + upper) / 2;
      const moved: number = share(middle);
      if (middle === lower || middle === upper || moved === progress)
        return stage.start + (stage.end - stage.start) * middle;
      if (moved < progress) lower = middle;
      else upper = middle;
    }
  }

  const stages: IStage[] = [];
  const reads: ((t: number) => IAutoMovieMotionHumanPosture)[] = [];
  for (const [i, clock] of clocks.entries()) {
    const placed: ReturnType<typeof prepareStage> = prepareStage(clock, i);
    warnings.push(...(placed.warnings ?? []));
    if (!placed.success) return retain(placed);
    const sampled: ReturnType<typeof prepareStaged> = prepareStaged(placed.value);
    warnings.push(...(sampled.warnings ?? []));
    if (!sampled.success) return retain(sampled);
    stages.push(placed.value);
    reads.push(sampled.value);
  }
  return { success: true, value: build(end), ...(warnings.length === 0 ? {} : { warnings }) };

  function retain(failed: IAutoMovieResult.IFailure<null, IAutoMovieMotionError>): IAutoMovieResult.IFailure<IHumanPlan | null, IAutoMovieMotionError> {
    const terminal: IStage | undefined = stages.at(-1);
    return { ...failed, value: terminal === undefined ? null : build(terminal.end), ...(warnings.length === 0 ? {} : { warnings }) };
  }

  function build(end: number): IHumanPlan {
    const last: number = stages.length;
    const arrived: number = stages[last - 1]!.end;
    const seatedEnd: boolean = !keys[last]!.lying;
    const after: (t: number) => number =
      AutoMovieEngineKeyframeSearch.prepareFirstAfter(
        stages.length,
        (i: number): number => stages[i]!.start,
      );
    function staged(t: number): IAutoMovieMotionHumanPosture {
      return reads[Math.max(0, after(t) - 1)]!(t);
    }
    const turned: number = arrivals[0]! / end;
    const support: IAutoMovieMotionHumanContactWindow.ISupport = {
      kind: "prop",
      subject: props.prop,
      point: props.edge,
    };
    const lateralRegion: AutoMovieHumanoidRegion =
      side === "left" ? "ribsLeft" : "ribsRight";
    const holdAt: number = arrived / end;
    function materialContacts(
      start: number,
      until: number,
      region: AutoMovieHumanoidRegion,
      exact: boolean,
    ): IAutoMovieMotionHumanContactWindow[] {
      const value: IAutoMovieMotionHumanPosture = staged(start * end);
      const hull: IAutoMovieMotionHumanContactWindow.IMaterial | undefined =
        torso(value, bed);
      const cap: IAutoMovieMotionHumanContactWindow.IMaterial | undefined = exact
        ? headContact(value, bed)
        : undefined;
      return [
        ...(isBearingMaterial(hull)
          ? [
              {
                part:
                  region === "upperBack" ? ("back" as const) : ("chest" as const),
                kind: "lie" as const,
                region,
                start,
                end: until,
                support: material.support,
                ...(exact ? { material: hull } : {}),
              },
            ]
          : []),
        ...(isBearingMaterial(cap)
          ? [
              {
                part: "head" as const,
                kind: "bear" as const,
                region: "headBack" as const,
                start,
                end: until,
                support: material.support,
                material: cap,
              },
            ]
          : []),
      ];
    }
    const contacts: IAutoMovieMotionHumanContactWindow[] = rise
      ? [
          ...materialContacts(
            0,
            turned,
            position === "supine" ? "upperBack" : lateralRegion,
            false,
          ),
          ...(seatedEnd ? [{ part: "seat", kind: "seat", start: turned, end: 1, support } as const] : []),
          ...(seatedEnd && perched?.planted === true ? (["leftFoot", "rightFoot"] as const) : []).map(
            (
              part: "leftFoot" | "rightFoot",
            ): IAutoMovieMotionHumanContactWindow => ({
              part,
              kind: "plant",
              start: holdAt,
              end: 1,
              support: { kind: "ground" },
            }),
          ),
        ]
      : [
          { part: "seat", kind: "seat", start: 0, end: turned, support },
          ...(holdAt > turned
            ? materialContacts(turned, holdAt, lateralRegion, false)
            : []),
          ...materialContacts(
            holdAt,
            1,
            last === clocks.length && position === "supine" ? "upperBack" : lateralRegion,
            true,
          ),
        ];
    return {
      end,
      events: [],
      contacts,
      posture: (t: number): IAutoMovieMotionHumanPosture => {
        const held: number = Math.min(end, Math.max(0, t));
        const observed: IHumanMaterialContactFace | null = held === 0 ? face :
          readSupportObservation(context, material.at(film + held));
        return carry(staged(held))(observed?.frame ?? bed);
      },
      base: seatedEnd ? { kind: "seated" } : { kind: "lying" },
    };
  }
}

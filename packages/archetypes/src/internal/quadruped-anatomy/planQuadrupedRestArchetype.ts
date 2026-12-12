import {
  AutoMovieEngineQuaternion,
  type AutoMovieEnginePlanarSupport,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAngleRange,
  IAutoMovieArchetypeError,
  IAutoMovieModelPart,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import type { AutoMovieArchetypeQuadrupedRestPlan } from "../../animals/AutoMovieArchetypeQuadrupedRestPlan";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { QuadrupedRestFloorPartFloor } from "../quadruped-footing/QuadrupedRestFloorPartFloor";
import { preparePoseQuadrupedRestFloor } from "../quadruped-footing/preparePoseQuadrupedRestFloor";
import type { IPrepareQuadrupedPosePrepared } from "../quadruped-placement/IPrepareQuadrupedPosePrepared";
import type { IQuadrupedPosePlanSample } from "../quadruped-placement/IQuadrupedPosePlanSample";
import type { QuadrupedPosePlanGoals } from "../quadruped-placement/QuadrupedPosePlanGoals";
import type { QuadrupedPosePlanMutableGoals } from "../quadruped-placement/QuadrupedPosePlanMutableGoals";
import { admitQuadrupedRecord } from "../quadruped-placement/admitQuadrupedRecord";
import { prepareQuadrupedPose } from "../quadruped-placement/prepareQuadrupedPose";
import { UP } from "../world-axes/UP";
import { ZERO } from "../world-axes/ZERO";
import type { IQuadrupedRestGoal } from "./IQuadrupedRestGoal";
import type { IQuadrupedRestBodyStation } from "./IQuadrupedRestBodyStation";
import type { IQuadrupedRestPlacedPart } from "./IQuadrupedRestPlacedPart";
import type { IQuadrupedScapulaJoint } from "./IQuadrupedScapulaJoint";
import type { IQuadrupedTailBar } from "./IQuadrupedTailBar";
import { QUADRUPED_SCAPULA_BONES } from "./QUADRUPED_SCAPULA_BONES";
import { QUADRUPED_SCAPULA_RANGE } from "./QUADRUPED_SCAPULA_RANGE";
import { QUADRUPED_SKELETON_INDEX } from "./QUADRUPED_SKELETON_INDEX";
import type { QuadrupedScapulaBone } from "./QuadrupedScapulaBone";
import { directionsQuadrupedRest } from "./directionsQuadrupedRest";
import { drapeQuadrupedTail } from "./drapeQuadrupedTail";
import { glenoidQuadrupedScapula } from "./glenoidQuadrupedScapula";
import { prepareProjectedQuadrupedRestLimb } from "./prepareProjectedQuadrupedRestLimb";
import { type IQuadrupedRestPathPlacement, prepareProjectedQuadrupedRestPath } from "./prepareProjectedQuadrupedRestPath";
import { prepareProgressQuadrupedRest } from "./prepareProgressQuadrupedRest";
import { readQuadrupedJoints } from "./readQuadrupedJoints";
import { readQuadrupedTailBars } from "./readQuadrupedTailBars";
import { solveQuadrupedRestLimb } from "./solveQuadrupedRestLimb";
import { turnQuadrupedScapula } from "./turnQuadrupedScapula";

// The body's lateral axis and its rear in the model frame; the rest pitches the body about that axis.
const LATERAL: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };
const REARWARD: IAutoMovieVector3 = { x: 0, y: 0, z: -1 };

/**
 * Plans a symmetric sternal-rest cycle with authored foot transfers, refusing a
 * fold whose resting pose cannot be laid. The tail keeps its carriage on the
 * hindquarters and drapes over the floor where the floor reaches it
 * (`drapeQuadrupedTail`).
 */
export function planQuadrupedRestArchetype<Id extends string, Dimension extends string>(
  animal: AutoMovieArchetype<Id, Dimension>,
  params: AutoMovieArchetypeQuadrupedRestPlan.IParams,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadrupedRestPlan.IClip<Id, Dimension>> {
  const floorY: number = params.floorY;
  const lowering: number = params.loweringSeconds;
  const resting: number = params.restingSeconds;
  const rising: number = params.risingSeconds;
  const pitch: number = params.restPitch;
  const errors: IAutoMovieArchetypeError[] = [];
  const warnings: IAutoMovieArchetypeError[] = [];
  if (lowering <= 0) refuse("loweringSeconds", lowering, "Use positive lowering seconds.");
  if (resting < 0) refuse("restingSeconds", resting, "Use nonnegative resting seconds.");
  if (rising <= 0) refuse("risingSeconds", rising, "Use positive rising seconds.");
  if (Math.abs(pitch) >= 90) refuse("restPitch", pitch, "Keep the rest pitch strictly between −90 and 90 degrees.");
  for (const phase of ["body", "fore", "hind"] as const) {
    const window: AutoMovieArchetypeQuadrupedRestPlan.IWindow = params.windows[phase];
    if (window.startShare < 0 || window.endShare > 1 || window.startShare >= window.endShare)
      refuse(`windows.${phase}`, window, "Use a positive movement window wholly within the transition.");
  }
  const shifts = { fore: params.folded.fore.reposition, hind: params.folded.hind.reposition };
  for (const pair of ["fore", "hind"] as const) {
    const shift = shifts[pair];
    if (shift !== undefined && shift.lift <= 0)
      refuse(`folded.${pair}.reposition.lift`, shift.lift, "Use positive clearance for the foot transfer.");
  }
  const record: ReturnType<typeof admitQuadrupedRecord> = admitQuadrupedRecord(animal);
  if (!record.success) errors.push(...record.errors);
  if (errors.length !== 0) return { success: false, value: null, errors };
  const riseStart: number = lowering + resting;
  const duration: number = riseStart + rising;
  if (!(lowering <= riseStart && riseStart < duration)) {
    refuse("risingSeconds", rising, "Choose phases whose complete clock can represent the rise interval.");
    return { success: false, value: null, errors };
  }
  const windows: Record<
    "body" | "fore" | "hind",
    AutoMovieArchetypeQuadrupedRestPlan.IWindow
  > = {
    body: { ...params.windows.body },
    fore: { ...params.windows.fore },
    hind: { ...params.windows.hind },
  };
  const bodyProgress: (value: number) => number =
    prepareProgressQuadrupedRest(windows.body);
  const limbProgress: Record<"fore" | "hind", (value: number) => number> = {
    fore: prepareProgressQuadrupedRest(windows.fore),
    hind: prepareProgressQuadrupedRest(windows.hind),
  };
  const folded: Record<"fore" | "hind", AutoMovieEnginePlanarSupport.IPreferredDistal> = {
    fore: directionsQuadrupedRest(params.folded.fore),
    hind: directionsQuadrupedRest(params.folded.hind),
  };
  const partCarriers: readonly (
    | AutoMovieArchetypeQuadrupedBody.Bone
    | undefined
  )[] = [...params.parts];
  const contactCarriers: readonly AutoMovieArchetypeQuadrupedBody.Bone[] = [
    ...params.contacts,
  ];
  const prepared: IPrepareQuadrupedPosePrepared<Id, Dimension> = prepareQuadrupedPose(
    animal,
    partCarriers,
    contactCarriers,
    true,
  );
  const neutral: readonly (IAutoMovieTransform | undefined)[] =
    prepared.read().frames;
  // The caudal bars' lengths and radii, read once; an animal without them has no tail to drape.
  const caudal: IQuadrupedTailBar[] | undefined = readQuadrupedTailBars(
    animal.parts,
  )?.(animal.parts);
  const caudalLengths: readonly number[] =
    caudal?.map(
      (each: IQuadrupedTailBar): number =>
        AutoMovieEngineVector3.length(
          AutoMovieEngineVector3.subtract(each.tip, each.base),
        ),
    ) ?? [];
  const caudalRadii: readonly number[] =
    caudal?.map((each: IQuadrupedTailBar): number => each.radius) ?? [];
  const floorSurface: AutoMovieArchetypeQuadrupedFooting.ISurface = {
    point: { x: 0, y: floorY, z: 0 },
    normal: UP,
  };
  const source: ReturnType<typeof readQuadrupedJoints> =
    readQuadrupedJoints(animal);
  const parts: readonly IAutoMovieModelPart[] = animal.parts.map(
    (part: IAutoMovieModelPart): IAutoMovieModelPart => structuredClone(part),
  );
  const floors: readonly QuadrupedRestFloorPartFloor[] = preparePoseQuadrupedRestFloor(
    animal,
  );
  for (const [place, part] of animal.parts.entries())
    floor(place, part, part.transform);
  const trunk: IQuadrupedRestPlacedPart = bar("trunk");
  const trunkPlace: number = animal.parts.findIndex(
    (part: IAutoMovieModelPart): boolean => part.id === "trunk",
  );
  const sourceTrunk: IAutoMovieModelPart | undefined =
    animal.parts[trunkPlace];
  if (sourceTrunk === undefined)
    throw new RangeError("Rest requires actual trunk bar geometry");
  const tilt: (angleDeg: number) => IAutoMovieTransform["rotation"] =
    AutoMovieEngineQuaternion.prepareAxisAngle(LATERAL);
  const restTurn: IAutoMovieTransform["rotation"] = tilt(pitch);
  // The barrel's cell binds its own geometry, which the clone above copied.
  const rotatedTrunk: IQuadrupedRestPlacedPart = {
    ...trunk,
    geometry: sourceTrunk.geometry,
    transform: AutoMovieArchetypeFrame.move(
      { rotation: restTurn, translation: ZERO },
      trunk.transform,
    ),
  };
  const lowRoot: number =
    floorY - floor(trunkPlace, rotatedTrunk, rotatedTrunk.transform);

  // The smallest sole correction preserves the reach of a source limb that
  // already stands straight; the remaining legs flex onto their own soles.
  // Raising every root by the largest correction could overextend that limb.
  const terminals: Readonly<
    Record<AutoMovieArchetypeQuadrupedBody.Limb, IQuadrupedRestPlacedPart>
  > = {
    leftFore: bar(AutoMovieArchetypeQuadrupedBody.BONES.leftFore[3]),
    rightFore: bar(AutoMovieArchetypeQuadrupedBody.BONES.rightFore[3]),
    leftHind: bar(AutoMovieArchetypeQuadrupedBody.BONES.leftHind[3]),
    rightHind: bar(AutoMovieArchetypeQuadrupedBody.BONES.rightHind[3]),
  };
  const highRoot: number =
    floorY -
    Math.max(
      ...AutoMovieArchetypeQuadrupedBody.LIMBS.map(
        (limb: AutoMovieArchetypeQuadrupedBody.Limb): number => {
          const terminal: IQuadrupedRestPlacedPart = terminals[limb];
          const place: number = animal.parts.findIndex(
            (part: IAutoMovieModelPart): boolean => part.id === terminal.id,
          );
          return floor(place, terminal, terminal.transform);
        },
      ),
    );
  const footLengths = new Map(AutoMovieArchetypeQuadrupedBody.LIMBS.map((limb) => {
    const points: readonly IAutoMovieVector3[] = source.limbs[limb];
    const [fourth, fifth] = points.slice(3);
    if (fourth === undefined || fifth === undefined)
      throw new RangeError(`Rest requires five ${limb} joints`);
    return [limb, AutoMovieEngineVector3.distance(fourth, fifth)] as const;
  }));
  if (lowRoot >= highRoot) {
    refuse("restPitch", pitch, "Use an orientation with the trunk support below standing support.");
    return { success: false, value: null, errors };
  }
  const scale: number = Math.max(
    1,
    Math.abs(floorY),
    ...neutral.flatMap(
      (frame: IAutoMovieTransform | undefined): number[] =>
        frame === undefined
          ? []
          : [AutoMovieEngineVector3.length(frame.translation)],
    ),
  );

  // A fixed number of rigid compositions and circle operations accumulates
  // binary64 error. This budget scales with coordinates, never with a desired
  // floor gap or a missed contact that should instead be refused.
  const roundoff: number = 256 * Number.EPSILON * scale;
  const standing: number =
    riseStart +
    rising *
      Math.max(
        windows.body.endShare,
        windows.fore.endShare,
        windows.hind.endShare,
      );
  type Support = ReturnType<typeof prepareProjectedQuadrupedRestLimb>;
  type ProjectedPath = NonNullable<ReturnType<typeof prepareProjectedQuadrupedRestPath>["value"]>;
  const supported = new Map<
    AutoMovieArchetypeQuadrupedBody.Limb,
    ProjectedPath
  >();
  const restBlades: Map<QuadrupedScapulaBone, number> = new Map();
  // The resting pose is the fold itself, so a fold the joints' ranges or the floor cannot take refuses here, not mid-film.
  try {
    const requested: readonly AutoMovieArchetypeQuadrupedBody.Limb[] =
      AutoMovieArchetypeQuadrupedBody.LIMBS.filter(
        (limb) => params.folded[limb.endsWith("Fore") ? "fore" : "hind"].support === "projected",
      );
    if (requested.length > 0) {
      const bars = new Map(parts.map((part) => [part.id, part] as const));
      const stations: Map<number, IQuadrupedRestBodyStation> = new Map();
      for (const limb of requested) {
        const end = limb.endsWith("Fore") ? "fore" : "hind";
        const points = source.limbs[limb];
        const model: Support = prepareProjectedQuadrupedRestLimb(animal.archetype, limb, points, bars, prepared.rig, floorY);
        const foot: IAutoMovieVector3 = points[4]!;
        const blade: QuadrupedScapulaBone | undefined = scapula(limb);
        let angle: number = 0;
        const place = (ratio: number): IQuadrupedRestPathPlacement => {
          let preparedStation = stations.get(ratio);
          if (preparedStation === undefined) {
            const body: number = bodyProgress(ratio);
            preparedStation = { body, frames: prepared.read(bodyFrame(body)).frames };
            stations.set(ratio, preparedStation);
          }
          const turn: number = angle * (1 - preparedStation.body);
          return {
            root: shoulderAt(limb, blade, preparedStation.frames, turn),
            pitch: pitch * (1 - preparedStation.body) + turn,
            progress: limbProgress[end](ratio),
          };
        };
        const preferred: number = foot.z + (shifts[end]?.distance ?? 0);
        const projectLow = (): ReturnType<Support["project"]> => {
          const resting: IQuadrupedRestPathPlacement = place(0);
          return model.project(resting.root, resting.pitch, {
            minimum: resting.root.z - model.reach,
            maximum: resting.root.z + model.reach,
            preferred,
          }, folded[end]);
        };
        let low: ReturnType<Support["project"]> = projectLow();
        // A projected fore support can raise its shoulder by rotating its
        // blade within the rig's range while the trunk stays on the belly.
        if (!low.success && blade !== undefined) {
          angle = raisedBlade(limb, blade, stations.get(0)!.frames);
          if (angle !== 0) {
            const raised: ReturnType<Support["project"]> = projectLow();
            if (raised.success) low = raised;
          }
        }
        const high = model.project(place(1).root, 0, {
          minimum: foot.z,
          maximum: foot.z,
          preferred: foot.z,
        }, model.standing);
        warnings.push(...(low.warnings ?? []), ...(high.warnings ?? []));
        if (!low.success) errors.push(...low.errors);
        if (!high.success) errors.push(...high.errors);
        if (!low.success || !high.success) continue;
        const events: number[] = [...new Set([
          windows.body.startShare,
          windows.body.endShare,
          windows[end].startShare,
          windows[end].endShare,
        ])].filter((ratio: number) => ratio > 0 && ratio < 1).sort((a: number, b: number) => a - b);
        const transfer = prepareProjectedQuadrupedRestPath(
          model, place, low.value, high.value, events, shifts[end]?.lift ?? model.radius,
        );
        warnings.push(...(transfer.warnings ?? []));
        if (transfer.success) {
          supported.set(limb, transfer.value);
          if (blade !== undefined && angle !== 0) restBlades.set(blade, angle);
        }
        else errors.push(...transfer.errors);
      }
      stations.clear();
    }
    if (errors.length !== 0) return { success: false, value: null, errors, warnings };
    sample(lowering);
  } catch (error: unknown) {
    if (!(error instanceof RangeError)) throw error;
    return { success: false, value: null, warnings, errors: [createArchetypeError({
      kind: "parameter",
      archetype: animal.archetype,
      axis: "folded",
      path: "$input.folded",
      value: params.folded,
      feasible: null,
      reason: `the resting pose of this fold and rest pitch cannot be laid: ${error.message}`,
      fix: "Fold each limb within its joints' anatomical ranges (AutoMovieArchetypeQuadrupedSkeleton.prepareOf), with every bar above the floor and the belly on it.",
    })] };
  }
  return {
    success: true,
    value: {
      duration,
      events: Object.freeze({
        bellyOn: lowering * (1 - windows.body.startShare),
        riseStart,
        bellyOff: riseStart + rising * windows.body.startShare,
        standing,
      }),
      sample,
    },
    warnings,
  };

  function refuse(axis: string, value: IAutoMovieArchetypeError["value"], fix: string): void {
    errors.push(createArchetypeError({
      kind: "parameter", archetype: animal.archetype, axis, value,
      path: `$input.${axis}`,
      reason: `The sternal rest cannot be prepared with this ${axis}.`, fix,
    }));
  }

  function bodyFrame(progress: number): IAutoMovieTransform {
    return {
      translation: { x: 0, y: lowRoot + (highRoot - lowRoot) * progress, z: 0 },
      rotation: progress === 0 ? restTurn : tilt(pitch * (1 - progress)),
      scale: { x: 1, y: 1, z: 1 },
    };
  }

  function limbOrigin(
    limb: AutoMovieArchetypeQuadrupedBody.Limb,
    frames: readonly (IAutoMovieTransform | undefined)[],
  ): IAutoMovieVector3 {
    const bone: AutoMovieArchetypeQuadrupedBody.Bone = AutoMovieArchetypeQuadrupedBody.BONES[limb][0];
    const frame: IAutoMovieTransform | undefined = frames[QUADRUPED_SKELETON_INDEX[bone]];
    if (frame === undefined) throw new RangeError(`Rest requires the placed ${limb} root`);
    return frame.translation;
  }

  function scapula(limb: AutoMovieArchetypeQuadrupedBody.Limb): QuadrupedScapulaBone | undefined {
    return limb === "leftFore" || limb === "rightFore" ? QUADRUPED_SCAPULA_BONES[limb] : undefined;
  }

  function shoulderAt(
    limb: AutoMovieArchetypeQuadrupedBody.Limb,
    blade: QuadrupedScapulaBone | undefined,
    frames: readonly (IAutoMovieTransform | undefined)[],
    angle: number,
  ): IAutoMovieVector3 {
    const glenoid: IAutoMovieVector3 = limbOrigin(limb, frames);
    if (angle === 0 || blade === undefined) return glenoid;
    return glenoidQuadrupedScapula({
      glenoid,
      pivot: frames[QUADRUPED_SKELETON_INDEX[blade]]!.translation,
    }, angle * Math.PI / 180);
  }

  function raisedBlade(
    limb: AutoMovieArchetypeQuadrupedBody.Limb,
    blade: QuadrupedScapulaBone,
    frames: readonly (IAutoMovieTransform | undefined)[],
  ): number {
    const frame: IAutoMovieTransform | undefined = frames[QUADRUPED_SKELETON_INDEX[blade]];
    if (frame === undefined) return 0;
    const joint: IQuadrupedScapulaJoint = {
      glenoid: limbOrigin(limb, frames),
      pivot: frame.translation,
    };
    const limit: (typeof prepared.rig.bones)[number]["joint"] | undefined =
      prepared.rig.bones.find((bone) => bone.bone === blade)?.joint;
    const flexion: IAutoMovieAngleRange | null | undefined =
      limit?.type === "spherical" && limit.limit.type === "clinical"
        ? limit.limit.constraint.flexion
        : undefined;
    const minimum: number = Math.max(-QUADRUPED_SCAPULA_RANGE / 2, flexion?.min ?? -180);
    const maximum: number = Math.min(QUADRUPED_SCAPULA_RANGE / 2, flexion?.max ?? 180);
    const inset: number = Math.min((maximum - minimum) / 4, 64 * Number.EPSILON * 180);
    const vertical: number = turnQuadrupedScapula(joint, UP) * 180 / Math.PI;
    return Math.max(minimum + inset, Math.min(maximum - inset, vertical));
  }

  /**
   * Evaluate the complete independently posed sample from its finite clock.
   */
  function sample(
    t: number,
  ): AutoMovieArchetypeQuadrupedRestPlan.ISample<Id, Dimension> {
    if (t < 0 || t > duration)
      throw new RangeError(
        `Rest sample time must be in [0, ${duration}] seconds`,
      );
    const phase: AutoMovieArchetypeQuadrupedRestPlan.ISample<
      Id,
      Dimension
    >["phase"] =
      t < lowering
        ? "lowering"
        : t < riseStart
          ? "resting"
          : t < standing
            ? "rising"
            : "standing";
    const u: number =
      phase === "lowering"
        ? 1 - t / lowering
        : phase === "resting"
          ? 0
          : (t - riseStart) / rising;
    const body: number = bodyProgress(u);
    const root: IAutoMovieTransform = bodyFrame(body);
    const placed: readonly (IAutoMovieTransform | undefined)[] =
      prepared.read(root).frames;

    /**
     * Solve one limb onto its own floor footprint.
     */
    function goal(limb: AutoMovieArchetypeQuadrupedBody.Limb): IQuadrupedRestGoal {
      const end: "fore" | "hind" = limb.endsWith("Fore") ? "fore" : "hind";
      const current: number = limbProgress[end](u);
      const fitted = supported.get(limb);
      const blade: QuadrupedScapulaBone | undefined = scapula(limb);
      const turn: number = blade === undefined ? 0 : (restBlades.get(blade) ?? 0) * (1 - body);
      const limbRoot: IAutoMovieVector3 = shoulderAt(limb, blade, placed, turn);
      const shift = shifts[end];
      const transfer: number = 4 * current * (1 - current);
      if (fitted !== undefined)
        return fitted(u, { root: limbRoot, pitch: pitch * (1 - body) + turn, progress: current });
      const points: readonly IAutoMovieVector3[] = source.limbs[limb];
      const [, , third, fourth, fifth] = points;
      if (third === undefined || fourth === undefined || fifth === undefined)
        throw new RangeError(`Rest requires five ${limb} joints`);
      function angle(
        from: IAutoMovieVector3,
        to: IAutoMovieVector3,
        rest: number,
      ): number {
        const vector: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
          to,
          from,
        );
        const neutralAngle: number = Math.atan2(vector.z, -vector.y);
        return direction(rest, neutralAngle);
      }
      function direction(from: number, to: number): number {
        return from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * current;
      }
      const distal: [number, number] = [
        angle(third, fourth, folded[end].third),
        angle(fourth, fifth, folded[end].fourth),
      ];
      const shape: IAutoMovieModelPart["geometry"] = terminals[limb].geometry;
      if (
        shape.type !== "primitive" ||
        (shape.shape.type !== "cylinder" && shape.shape.type !== "capsule")
      )
        throw new RangeError(`Rest requires an actual terminal ${limb} bar`);
      const length: number = footLengths.get(limb)!;
      // The ankle is the lower endpoint when the terminal turns sole-up.
      const clearance: number = shape.shape.radius *
        (shape.shape.type === "capsule" ? 1 : Math.abs(Math.sin(distal[1]))) +
        length * Math.max(0, -Math.cos(distal[1]));
      const progress: number = 1 - current;
      const lifted: number = shift === undefined ? 0 : shift.lift * transfer ** 2;
      const foot: IAutoMovieVector3 = {
        x: fifth.x,
        y: floorY + clearance + lifted,
        z: fifth.z + (shift === undefined ? 0 : progress * shift.distance),
      };
      return {
        foot,
        chain: solveQuadrupedRestLimb(
          points,
          limbRoot,
          foot,
          distal,
          end === "fore" ? -1 : 1,
        ),
        terminal: length,
      };
    }
    const goals: Readonly<Record<AutoMovieArchetypeQuadrupedBody.Limb, IQuadrupedRestGoal>> =
      {
        leftFore: goal("leftFore"),
        rightFore: goal("rightFore"),
        leftHind: goal("leftHind"),
        rightHind: goal("rightHind"),
      };
    const axial: QuadrupedPosePlanMutableGoals = { ...drape(placed) };
    for (const [blade, angle] of restBlades) {
      const rotation: IAutoMovieTransform["rotation"] = placed[QUADRUPED_SKELETON_INDEX[blade]]!.rotation;
      axial[blade] = {
        kind: "rotation",
        rotation: AutoMovieEngineQuaternion.multiply(tilt(angle * (1 - body)), rotation),
      };
    }
    const samplePose: IQuadrupedPosePlanSample<Id, Dimension> =
      prepared.sample(
        {
          leftFore: goals.leftFore.chain,
          rightFore: goals.rightFore.chain,
          leftHind: goals.leftHind.chain,
          rightHind: goals.rightHind.chain,
        },
        root,
        axial,
      );
    const joints: readonly (
      | AutoMovieArchetypeQuadrupedRestPlan.Rotation
      | undefined
    )[] = samplePose.joints;
    const posed: AutoMovieArchetype<Id, Dimension> = samplePose.animal;
    const currentFrames: readonly (IAutoMovieTransform | undefined)[] =
      samplePose.frames;
    for (const limb of AutoMovieArchetypeQuadrupedBody.LIMBS) {
      const frame: IAutoMovieTransform | undefined =
        currentFrames[
          QUADRUPED_SKELETON_INDEX[
            AutoMovieArchetypeQuadrupedBody.BONES[limb][3]
          ]
        ];
      if (frame === undefined)
        throw new RangeError(`Rest lost its posed terminal ${limb} bar`);
      const actual: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        frame.translation,
        AutoMovieEngineQuaternion.rotateVector(frame.rotation, {
          x: 0,
          y: goals[limb].terminal,
          z: 0,
        }),
      );
      const error: number = AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(actual, goals[limb].foot),
      );
      if (error > roundoff)
        throw new RangeError(
          `Rest ${limb} misses its terminal goal by ${error} m`,
        );
    }
    let lowest: number = Infinity;
    let belly: number = Infinity;
    for (const [place, part] of posed.parts.entries()) {
      const clearance: number = floor(place, part, part.transform) - floorY;
      lowest = Math.min(lowest, clearance);
      if (part.id === "trunk") belly = clearance;
      if (clearance < -roundoff)
        throw new RangeError(
          `Rest ${part.id} penetrates its floor by ${-clearance} m`,
        );
    }
    if (phase === "resting" && Math.abs(belly) > roundoff)
      throw new RangeError(
        `Rest trunk misses its belly support by ${belly} m`,
      );
    return {
      kind: "sternal",
      animal: posed,
      joints,
      root,
      feet: new Map(
        AutoMovieArchetypeQuadrupedBody.LIMBS.map(
          (limb: AutoMovieArchetypeQuadrupedBody.Limb) =>
            [limb, { ...goals[limb].foot }] as const,
        ),
      ),
      floorClearance: lowest,
      bellySupported: Math.abs(belly) <= roundoff,
      phase,
    };
  }

  /**
   * The tail's goals at the root's carried frames: each caudal bar keeps its
   * carriage, turned about the lateral axis where the floor reaches it; none
   * when the floor reaches no bar.
   */
  function drape(
    frames: readonly (IAutoMovieTransform | undefined)[],
  ): QuadrupedPosePlanGoals {
    if (caudal === undefined) return {};
    const carried: IAutoMovieTransform[] = AutoMovieArchetypeQuadrupedBody.TAIL.map(
      (bone: AutoMovieArchetypeQuadrupedBody.Bone): IAutoMovieTransform => {
        const frame: IAutoMovieTransform | undefined =
          frames[QUADRUPED_SKELETON_INDEX[bone]];
        if (frame === undefined)
          throw new RangeError(`Rest requires the placed ${bone} frame`);
        return frame;
      },
    );
    // The chain's joints: the dock, then each bar's far end along its own +Y.
    const points: IAutoMovieVector3[] = [
      carried[0]!.translation,
      ...carried.map(
        (frame: IAutoMovieTransform, k: number): IAutoMovieVector3 =>
          AutoMovieEngineVector3.add(
            frame.translation,
            AutoMovieEngineQuaternion.rotateVector(frame.rotation, {
              x: 0,
              y: caudalLengths[k]!,
              z: 0,
            }),
          ),
      ),
    ];
    const turns: number[] = drapeQuadrupedTail(
      points,
      caudalRadii,
      LATERAL,
      REARWARD,
      (): AutoMovieArchetypeQuadrupedFooting.ISurface => floorSurface,
    );
    if (turns.every((turn: number): boolean => turn === 0)) return {};
    // Each bar turns with every joint from the dock to its own.
    const goals: QuadrupedPosePlanMutableGoals = {};
    let turned: number = 0;
    AutoMovieArchetypeQuadrupedBody.TAIL.forEach(
      (bone: (typeof AutoMovieArchetypeQuadrupedBody.TAIL)[number], k: number): void => {
        turned += turns[k]!;
        goals[bone] = {
          kind: "rotation",
          rotation: AutoMovieEngineQuaternion.multiply(
            tilt((turned * 180) / Math.PI),
            carried[k]!.rotation,
          ),
        };
      },
    );
    return goals;
  }

  /**
   * Read a part's lowest floor height by its place in the source parts.
   */
  function floor(
    place: number,
    part: IAutoMovieModelPart,
    transform: IAutoMovieTransform | null,
  ): number {
    const read: QuadrupedRestFloorPartFloor | undefined = floors[place];
    if (read === undefined)
      throw new RangeError(`Rest has no floor reader for ${part.id}`);
    return read(part, transform);
  }

  /**
   * Require the source's bar rather than rebuilding a species profile: the
   * barrel its producer published, or a round bar.
   */
  function bar(bone: AutoMovieArchetypeQuadrupedBody.Bone): IQuadrupedRestPlacedPart {
    const part: IAutoMovieModelPart | undefined = parts.find(
      (each: IAutoMovieModelPart): boolean => each.id === bone,
    );
    if (
      part === undefined ||
      part.transform === null ||
      (bone !== "trunk" &&
        bone !== "hindquarters" &&
        (part.geometry.type !== "primitive" ||
          (part.geometry.shape.type !== "cylinder" &&
            part.geometry.shape.type !== "capsule")))
    )
      throw new RangeError(`Rest requires actual ${bone} bar geometry`);
    return { ...part, transform: part.transform };
  }
}

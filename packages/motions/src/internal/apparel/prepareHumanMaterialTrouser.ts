import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanReach,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanPerformanceSoftRims } from "../human-performance-reading/prepareHumanPerformanceSoftRims";
import { prepareHumanFootOffset } from "../jump/prepareHumanFootOffset";
import { prepareLayPreparedLimb } from "../prepared-track-sampling/prepareLayPreparedLimb";
import { preparePlacePreparedBone } from "../prepared-track-sampling/preparePlacePreparedBone";
import { preparePlacePreparedBones } from "../prepared-track-sampling/preparePlacePreparedBones";
import { prepareHumanLimbTrackResult } from "../prepared-tracks/prepareHumanLimbTrackResult";
import { ORIGIN } from "../reference-frames/ORIGIN";
import { measureHumanThreadOpening } from "./overhead/measureHumanThreadOpening";
import type { IObservedFace } from "./prepare-human-material-trouser/IObservedFace";
import type { ITrouserPlacement } from "./prepare-human-material-trouser/ITrouserPlacement";
import type { ITrouserProbe } from "./prepare-human-material-trouser/ITrouserProbe";
import type { ITrouserTimes } from "./prepare-human-material-trouser/ITrouserTimes";
import type { ITrouserTube } from "./prepare-human-material-trouser/ITrouserTube";
import type { IWallGap } from "./prepare-human-material-trouser/IWallGap";
import type { IWallMiss } from "./prepare-human-material-trouser/IWallMiss";
import type { ShapeContact } from "./prepare-human-material-trouser/ShapeContact";
import { clearance } from "./prepare-human-material-trouser/clearance";
import { placeProbe } from "./prepare-human-material-trouser/placeProbe";
import { prepareProjection } from "./prepare-human-material-trouser/prepareProjection";
import { prepareTube } from "./prepare-human-material-trouser/prepareTube";
import { readFaces } from "./prepare-human-material-trouser/readFaces";
import { refuse } from "./prepare-human-material-trouser/refuse";
import { vertex } from "./prepare-human-material-trouser/vertex";

/**
 * Thread one foot through successively aligned waist and cuff openings.
 *
 * Clegg et al., Animating Human Dressing (2015), §§5.1 and 6, align the
 * seated foot with the waistband and then with its own leg opening.
 * Prepare only the straight corridor admitted by the prior cloth solve.
 */
export function prepareHumanMaterialTrouser<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanReach.IThread<Instant>,
  material: IAutoMovieMotionHumanReach.IThreadTrouserMaterial<Instant>,
  times: ITrouserTimes,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { body, entry, offset } = context;
  const { trouser } = material;
  const { ready, opening, crossing, clear, end } = times;
  if (props.limb !== "leftLeg" && props.limb !== "rightLeg")
    return refuse("parameter", "limb", props.limb, "a trouser passage moves one leg");
  if (entry.base.kind !== "seated" || context.carrier !== undefined)
    return refuse("base", "base", entry.base.kind, "the trouser passage requires a stationary seated entry");
  if (props.direction === "off" || props.held !== undefined)
    return refuse("affordance", "opening", props.opening, "don the trousers with the grip already in the material solve");
  if (offset < 0 || offset + end > material.end)
    return refuse("parameter", "times", end, "place the whole course inside the prepared material span");

  const garment: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, props.garment);
  if (!garment.success) return garment;
  const domain: IAutoMovieMotionHumanProp.ISoftDomain | undefined = garment.value.prop.soft;
  if (domain === undefined || "lattice" in domain || props.opening === trouser.cuff ||
    domain.rims?.[props.opening] === undefined || domain.rims[trouser.cuff] === undefined)
    return refuse("affordance", "opening", props.opening, "name distinct waist and cuff rims on the indexed cloth");
  const waistMarker: number = domain.rims[props.opening]!;
  if (!domain.anchors.some(({ particle, binding }): boolean =>
    particle === waistMarker && binding?.kind === "actor-bone" &&
    (binding.bone === "leftHand" || binding.bone === "rightHand")))
    return refuse("affordance", "opening", props.opening, "bind the named waistband particle to the holding hand");

  const side: AutoMovieHumanSide = props.limb === "leftLeg" ? "left" : "right";
  const legBones: ReadonlySet<AutoMovieHumanoidBone> = new Set<AutoMovieHumanoidBone>(
    [`${side}UpperLeg`, `${side}LowerLeg`, `${side}Foot`, `${side}Toes`],
  );
  if (domain.anchors.some(({ binding }): boolean => binding?.kind === "actor-bone" &&
    binding.actor === context.subject && legBones.has(binding.bone)) ||
    domain.colliders.some((collider): boolean => collider.kind === "body-capsule" &&
      collider.actor === context.subject &&
      (legBones.has(collider.capsule.from) || legBones.has(collider.capsule.to))))
    return refuse("affordance", "opening", props.opening, "solve the trouser opening independently of the threading leg");

  const boundary: ReturnType<typeof prepareHumanPerformanceSoftRims> = prepareHumanPerformanceSoftRims(domain);
  if (!boundary.success) return { ...boundary, value: null };
  const rims: ReadonlyMap<string, readonly number[]> = boundary.value!;
  const waistIndices: readonly number[] = rims.get(props.opening)!;
  const cuffIndices: readonly number[] = rims.get(trouser.cuff)!;
  if (cuffIndices.includes(waistMarker))
    return refuse("affordance", "opening", trouser.cuff, "the cuff must be a different material boundary from the waistband");
  const waistAtOpening: readonly number[] = trouser.particles(offset + opening);
  const cuffAtCrossing: readonly number[] = trouser.particles(
    offset + crossing,
  );
  const waistReading = measureHumanThreadOpening(
    waistIndices.map((index) => vertex(waistAtOpening, index)),
  );
  if (!waistReading.success) return waistReading;
  const waist = waistReading.value;
  const cuffRim: readonly IAutoMovieVector3[] = cuffIndices.map((index) =>
    vertex(cuffAtCrossing, index),
  );
  const cuffReading = measureHumanThreadOpening(cuffRim);
  if (!cuffReading.success) return cuffReading;
  const cuff = cuffReading.value;
  const vector: typeof AutoMovieEngineVector3 = AutoMovieEngineVector3;
  const forwardFromWaist: IAutoMovieVector3 = vector.subtract(
    cuff.centre,
    waist.centre,
  );
  const axis: IAutoMovieVector3 =
    vector.dot(cuff.normal, forwardFromWaist) >= 0
      ? cuff.normal
      : vector.scale(cuff.normal, -1);
  const alignment: number = vector.dot(axis, waist.normal);
  const separation: number = vector.dot(
    vector.subtract(waist.centre, cuff.centre),
    waist.normal,
  );
  const inlet: number = separation / alignment;
  if (vector.dot(cuff.normal, waist.normal) >= 0 || inlet >= 0)
    return refuse("affordance", "opening", props.opening, "the waist must face outward before the selected cuff");

  const { ankle, rotation } = entry.feet[side];
  const toes: number | undefined = entry.posture.joints[`${side}Toes`]?.[0];
  const toe: IAutoMovieVector3 = prepareHumanFootOffset(body, side, "toe")(
    toes,
  );
  const heel: IAutoMovieVector3 = prepareHumanFootOffset(body, side, "heel")();
  const localForward: IAutoMovieVector3 = vector.subtract(toe, heel);
  const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    rotation,
    localForward,
  );
  if (vector.dot(axis, forward) <= 0)
    return refuse("affordance", "opening", trouser.cuff, "stage the cuff ahead of the seated foot");
  const localCentre: IAutoMovieVector3 = vector.mean([toe, heel]);
  const offsetFromAnkle: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    rotation,
    localCentre,
  );
  const depth: number = body.measure.footLength / 2 + AutoMovieEngineFilmTolerance.SITE;
  const through = (distance: number): IAutoMovieVector3 =>
    vector.subtract(
      vector.addScaled(cuff.centre, axis, distance),
      offsetFromAnkle,
    );
  const aligned: IAutoMovieVector3 = through(inlet - depth);
  const back: number = vector.dot(vector.subtract(aligned, ankle), axis);
  // A foot starting below the cloth first backs away from the waistband.
  // It then lifts on the entry side instead of cutting diagonally through it.
  const retreat: number | undefined = back < 0 ? ready / 2 : undefined;
  const project = prepareProjection(
    cuff.centre,
    axis,
    vector.subtract(cuffRim[1]!, cuffRim[0]!),
  );
  const sampleTimes: number[] = [
    0,
    ready,
    opening,
    crossing,
    clear,
    end,
    ...(retreat === undefined ? [] : [retreat]),
  ];
  const step: number = domain.solver.fixedStepDuration;
  for (let index: number = Math.floor(offset / step) + 1; index * step < offset + end; ++index) {
    const time: number = index * step - offset;
    if (time > 0 && time < end) sampleTimes.push(time);
  }
  const samples: number[] = [...new Set(sampleTimes)].sort(
    (a: number, b: number): number => a - b,
  );
  const clothKeys: Map<number, readonly number[]> = new Map(
    samples.map((time): readonly [number, readonly number[]] => [
      time,
      time === opening
        ? waistAtOpening
        : time === crossing
          ? cuffAtCrossing
          : trouser.particles(offset + time),
    ]),
  );
  const tubeFit: ReturnType<typeof prepareTube> = prepareTube(
    domain.indices,
    waistIndices,
    cuffIndices,
    project,
    offset,
    clothKeys,
  );
  if (!tubeFit.success) return tubeFit;
  const tube: ITrouserTube = tubeFit.value;

  const bend: IAutoMovieVector3 =
    preparePlacePreparedBone(body, `${side}LowerLeg`)(entry.posture).position;
  const keys: [number, IAutoMovieVector3][] = [[0, ankle]];
  if (retreat !== undefined)
    keys.push([retreat, vector.addScaled(ankle, axis, back)]);
  keys.push(
    [ready, aligned],
    [opening, through(inlet)],
    [crossing, through(0)],
    [clear, through(depth)],
  );
  const fitted: ReturnType<typeof prepareHumanLimbTrackResult> = prepareHumanLimbTrackResult({
    body,
    limb: props.limb,
    start: 0,
    end,
    command: "AutoMovieMotionHumanReach.thread",
    ...(context.work === undefined ? {} : { work: context.work }),
    keys: keys.map(([time, point], i) => ({
      type: i === 0 || time === retreat || i === keys.length - 1
        ? "stop"
        : "pass",
      time,
      pose: entry.pose,
      goal: { point, rotation, bend, contact: localCentre, reach: "exact" },
      retainFittedWrist: true,
    })),
  });
  if (!fitted.success) return fitted;
  const track: IAutoMovieMotionHumanPreparedLimb = fitted.value;
  const lay: ReturnType<typeof prepareLayPreparedLimb> = prepareLayPreparedLimb(body, track);
  // The shin, foot and toes take slots 0 to 2 of one placement per posture.
  const place: (posture: IAutoMovieMotionHumanPosture) => IAutoMovieRigidTransform[] =
    preparePlacePreparedBones(body, [
      `${side}LowerLeg`,
      `${side}Foot`,
      `${side}Toes`,
    ]);
  const probes: ITrouserProbe[] = body.colliders.segments
    .filter(({ bone }): boolean => bone === `${side}LowerLeg` || bone === `${side}Foot` || bone === `${side}Toes`)
    .flatMap(({ bone, offset, rotation, shapes }): ITrouserProbe[] => {
      const slot: number = bone === `${side}LowerLeg` ? 0 : bone === `${side}Foot` ? 1 : 2;
      const local: IAutoMovieRigidTransform = { position: offset, rotation };
      return shapes.map((shape): ITrouserProbe => {
        const prepared: ShapeContact = AutoMovieEnginePhysics.prepareShapeContact(shape);
        const { min, max } = prepared.bounds(ORIGIN);
        return {
          bone,
          id: shape.id,
          slot,
          local,
          prepared,
          segment: AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(shape),
          corners: [min.x, max.x].flatMap((x: number) =>
            [min.y, max.y].flatMap((y: number) =>
              [min.z, max.z].map((z: number): IAutoMovieVector3 => ({ x, y, z })))),
        };
      });
    });
  if (probes.length === 0)
    return withContactWarnings(refuse("affordance", "limb", props.limb, "the threading leg needs physical shapes for its clearance"), fitted);
  const checks: number[] = samples.flatMap((time, index) =>
    index === 0 ? [time] : [(samples[index - 1]! + time) / 2, time],
  );
  const keyPoints: ReadonlyMap<number, IAutoMovieVector3> = new Map(keys);
  const footMisses: { time: number; distance: number; heading: number }[] = [];
  const blocked: IWallMiss[] = [];
  for (const time of checks) {
    const posture: IAutoMovieMotionHumanPosture = lay(time, [], entry.posture);
    const frames: IAutoMovieRigidTransform[] = place(posture);
    const point: IAutoMovieVector3 | undefined = keyPoints.get(time);
    if (point !== undefined) {
      const foot: IAutoMovieRigidTransform = frames[1]!;
      const observed: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(foot)(
        localCentre,
      );
      const distance: number = vector.distance(
        observed,
        vector.add(point, offsetFromAnkle),
      );
      const heading: number = vector.dot(
        axis,
        AutoMovieEngineQuaternion.rotateVector(foot.rotation, localForward),
      );
      if (distance > AutoMovieEngineFilmTolerance.SITE || heading <= 0)
        footMisses.push({ time, distance, heading });
    }
    // Place every solid, then pose once each wall face some solid's box meets.
    const placed: ITrouserPlacement[] = probes.map((probe): ITrouserPlacement =>
      placeProbe(probe, frames[probe.slot]!, project, tube),
    );
    const met: boolean[] = tube.walls.map((): boolean => false);
    for (const { walls } of placed) for (const index of walls) met[index] = true;
    const faces: (IObservedFace | undefined)[] = met.includes(true)
      ? readFaces(
          tube.triangles,
          met,
          clothKeys.get(time) ?? trouser.particles(offset + time),
        )
      : [];
    for (const [index, probe] of probes.entries()) {
      const contact: IWallGap = clearance(probe, placed[index]!, faces);
      if (contact.gap < -AutoMovieEngineFilmTolerance.RIGID)
        blocked.push({ time: offset + time, bone: probe.bone, shape: probe.id, ...contact });
    }
  }
  const wallMisses = {
    first: blocked[0],
    last: blocked.at(-1),
    count: blocked.length,
  };
  if (footMisses.length !== 0)
    return withContactWarnings(refuse("reach", "times", { footMisses, wallMisses }, "the displayed foot cannot cross the trouser openings toe first"), fitted);
  if (blocked.length !== 0) {
    const first = blocked[0]!;
    const last = blocked.at(-1)!;
    return withContactWarnings(refuse(
      "affordance",
      "opening",
      wallMisses,
      `the displayed leg intersects the cloth at ${blocked.length} checks: ${first.bone}/${first.shape} at face ${first.face}, ${first.gap.toFixed(4)} m at ${first.time.toFixed(3)} s; last ${last.bone}/${last.shape} at face ${last.face}, ${last.gap.toFixed(4)} m at ${last.time.toFixed(3)} s`,
    ), fitted);
  }
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: [track],
    events: [
      { name: "opening", time: opening },
      { name: "cuff", time: crossing },
      { name: "clear", time: clear },
    ],
  });
  return { ...fitted, value };
}

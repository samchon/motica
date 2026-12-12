import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineSoftBody,
  type AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanReach,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { measureHumanThreadOpening } from "../apparel/overhead/measureHumanThreadOpening";
import type { IHumanGloveMaterialKey } from "../glove-fit/IHumanGloveMaterialKey";
import type { IHumanGloveProbe } from "../glove-fit/IHumanGloveProbe";
import { prepareHumanGloveStalls } from "../glove-fit/prepareHumanGloveStalls";
import { HumanHandShape } from "../hand-kinematics/presets/HumanHandShape";
import { DIGIT_SURFACES as HUMAN_HAND_DIGIT_SURFACES } from "../hand-placement/human-hand/DIGIT_SURFACES";
import { halfBreadth as humanHandHalfBreadth } from "../hand-placement/human-hand/halfBreadth";
import { prepareBone as humanHandPrepareBone } from "../hand-placement/human-hand/prepareBone";
import { prepareRotation } from "../hand-placement/human-hand/prepareRotation";
import { prepareLayPreparedLimb } from "../prepared-track-sampling/prepareLayPreparedLimb";
import { preparePlacePreparedBone } from "../prepared-track-sampling/preparePlacePreparedBone";
import { prepareWritePreparedJoint } from "../prepared-track-sampling/prepareWritePreparedJoint";
import { frameHumanSurface } from "../reference-frames/frameHumanSurface";
import { readSoftClothCuff } from "../soft-prop-boundary/readSoftClothCuff";
import type { IHumanLimbKey } from "./IHumanLimbKey";
import type { IGloveGap } from "./prepare-human-material-glove/IGloveGap";
import type { IGloveProbes } from "./prepare-human-material-glove/IGloveProbes";
import type { IGloveTarget } from "./prepare-human-material-glove/IGloveTarget";
import type { IGloveTimes } from "./prepare-human-material-glove/IGloveTimes";
import { asVector } from "./prepare-human-material-glove/asVector";
import { measureChamberGap } from "./prepare-human-material-glove/measureChamberGap";
import { measureHandEnvelope } from "./prepare-human-material-glove/measureHandEnvelope";
import { placeGloveProbe } from "./prepare-human-material-glove/placeGloveProbe";
import { prepareGloveFaces } from "./prepare-human-material-glove/prepareGloveFaces";
import { prepareGloveJoints } from "./prepare-human-material-glove/prepareGloveJoints";
import { prepareGloveProbes } from "./prepare-human-material-glove/prepareGloveProbes";
import { prepareGloveStallArm } from "./prepare-human-material-glove/prepareGloveStallArm";
import { refuse } from "./prepare-human-material-glove/refuse";
import { vector } from "./prepare-human-material-glove/vector";
import { prepareHumanJointTrack } from "./prepareHumanJointTrack";
import { prepareHumanLimbTrackResult } from "./prepareHumanLimbTrackResult";
import { isHumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * Insert one hand through a prior indexed glove solve into its common chamber.
 *
 * Align the hand to the observed opening as in Clegg et al., Animating Human
 * Dressing (2015), §5.1. A straight passage needs room for the posed hand and
 * forearm at the cuff and for the entire hand behind it. The fabric bounds
 * cover each linear material interval, including the faces between its edges.
 */
export function prepareHumanMaterialGlove<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanReach.IThread<Instant>,
  material: IAutoMovieMotionHumanReach.IThreadGloveMaterial<Instant>,
  { ready, opening, clear, end }: IGloveTimes,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { body, entry, offset } = context;
  const { limb } = props;
  if (limb !== "leftArm" && limb !== "rightArm")
    return refuse("limb", limb, "insert a free hand into the glove");
  const side: AutoMovieHumanSide = limb === "leftArm" ? "left" : "right";
  if (context.carrier !== undefined || entry.base.kind !== "standing" ||
      !entry.feet.left.planted || !entry.feet.right.planted)
    return refuseHumanMotion({
      kind: "base", axis: "base", value: entry.base.kind,
      reason: "glove insertion requires both feet planted on the floor",
      fix: "enter from a stationary standing base",
    });
  if (entry.holds[side] !== undefined || props.direction === "off" || props.held !== undefined)
    return refuse("limb", limb, "don the glove with a free hand and the holder already placed");
  if (offset < 0 || offset + end > material.end)
    return refuse("times", end, "place the entire glove insertion inside the prepared film span", offset + end);

  const domain: IAutoMovieMotionHumanProp.ISoftDomain | undefined =
    context.prop(props.garment).prop.soft;
  if (domain === undefined || "lattice" in domain || domain.rims?.[props.opening] === undefined)
    return refuse("opening", props.opening, "name a cuff on the glove's indexed cloth");
  const marker: number = domain.rims[props.opening]!;
  if (!domain.anchors.some(({ particle, binding }): boolean =>
    particle === marker && binding?.kind === "actor-bone" &&
    binding.actor !== context.subject &&
    (binding.bone === "leftHand" || binding.bone === "rightHand")))
    return refuse("opening", props.opening, "bind the named cuff particle to a separate holder's hand");
  if (domain.anchors.some(({ binding }): boolean =>
    binding?.kind === "actor-bone" && binding.actor === context.subject) ||
    domain.colliders.some((collider): boolean =>
      collider.kind === "body-capsule" && collider.actor === context.subject))
    return refuse("opening", props.opening, "solve the glove independently of the wearer");

  const cuff = readSoftClothCuff(AutoMovieEngineSoftBody.measureDomainPieces(domain), marker);
  if (cuff === undefined)
    return refuse("opening", marker, "the glove needs one connected fabric chamber with the cuff as its sole opening");
  const times: Set<number> = new Set([0, ready, opening, clear, end]);
  const step: number = domain.solver.fixedStepDuration;
  for (let k: number = Math.floor(offset / step) + 1; k * step < offset + end; ++k)
    if (k * step > offset) times.add(k * step - offset);
  const samples: IHumanGloveMaterialKey[] = [...times].sort((a, b) => a - b).map(
    (time: number): IHumanGloveMaterialKey => {
      const positions: readonly number[] = material.glove.particles(
        offset + time,
      );
      return {
        time,
        points: domain.mass.map(
          (_, i): IAutoMovieVector3 => ({
            x: positions[3 * i]!,
            y: positions[3 * i + 1]!,
            z: positions[3 * i + 2]!,
          }),
        ),
      };
    },
  );
  const cue: IHumanGloveMaterialKey = samples.find(
    ({ time }): boolean => time === opening,
  )!;
  const rim: IAutoMovieVector3[] = cuff.map(
    (index): IAutoMovieVector3 => cue.points[index]!,
  );
  const openingRead = measureHumanThreadOpening(rim);
  if (!openingRead.success) return {
    ...openingRead,
    errors: openingRead.errors.map((error) => ({
      ...error,
      location: { ...error.location, filmTime: offset + opening },
    })),
  };
  const measured = openingRead.value;
  const warnings: IAutoMovieMotionError[] = [...(openingRead.warnings ?? [])];
  const axis: IAutoMovieVector3 = vector.dot(
    vector.subtract(vector.mean(cue.points), measured.centre), measured.normal,
  ) < 0 ? vector.scale(measured.normal, -1) : measured.normal;
  const edge: IAutoMovieVector3 = vector.subtract(rim[1]!, rim[0]!);
  const x: IAutoMovieVector3 = vector.normalize(
    vector.addScaled(edge, axis, -vector.dot(edge, axis)),
  );
  const y: IAutoMovieVector3 = vector.cross(axis, x);
  const materialFrame: IAutoMovieRigidTransform = frameHumanSurface(
    measured.centre,
    y,
    axis,
  );
  const relative = AutoMovieEngineRigidTransform.prepareRelative(materialFrame);
  function project(point: IAutoMovieVector3): IAutoMovieVector3 {
    const q: IAutoMovieVector3 = vector.subtract(point, measured.centre);
    return { x: vector.dot(q, x), y: vector.dot(q, y), z: vector.dot(q, axis) };
  }

  const fingers: IAutoMovieMotionHumanPosture["joints"] = HumanHandShape(
    side,
    "flat",
  );
  const wrist = preparePlacePreparedBone(body, `${side}Hand`);
  const bend: IAutoMovieVector3 = preparePlacePreparedBone(body, `${side}LowerArm`)(
    entry.posture,
  ).position;
  const palm: IAutoMovieVector3 = body.surfaces.sockets[side === "left"
    ? "palmLeft"
    : "palmRight"].point;
  const home: IAutoMovieRigidTransform = wrist(entry.posture);
  const digitTracks: IAutoMovieMotionHumanPreparedJoint[] =
    (Object.keys(fingers) as AutoMovieHumanoidBone[]).map(
      (bone): IAutoMovieMotionHumanPreparedJoint => {
        const angles: AutoMovieEngineMotionKeyCurve.IVectorKey[] = [
          { type: "stop", time: 0, value: asVector(entry.posture.joints[bone]) },
          { type: "stop", time: ready, value: asVector(fingers[bone]) },
        ];
        return prepareHumanJointTrack({
          bone,
          start: 0,
          end,
          angles,
          blend: "replace",
        });
      },
    );
  const writeDigits = digitTracks.map((track) =>
    prepareWritePreparedJoint(body, track),
  );
  function withDigits(time: number): IAutoMovieMotionHumanPosture {
    const joints: IAutoMovieMotionHumanPosture["joints"] = {
      ...entry.posture.joints,
    };
    for (const write of writeDigits) write(time, joints);
    return { ...entry.posture, joints };
  }
  const flat: IAutoMovieMotionHumanPosture = withDigits(ready);
  const stalls = material.glove.stalls;
  const { probes, place: placeBones }: IGloveProbes = prepareGloveProbes(
    body,
    side,
    stalls !== undefined,
  );
  const ownBone = humanHandPrepareBone(side);
  const admitted: ReadonlySet<string> = new Set(
    probes.map(({ bone }): string => bone),
  );
  if (!admitted.has(ownBone("palm")) || !admitted.has(`${side}LowerArm`) ||
      HUMAN_HAND_DIGIT_SURFACES.some((surface): boolean => !admitted.has(ownBone(surface))))
    return finish(refuse("limb", limb, "supply collision geometry for the palm, every digit and the forearm"));
  const flatFrames: IAutoMovieRigidTransform[] = placeBones(flat);
  const facePoints: IAutoMovieVector3[] = probes
    .filter(({ digit }): boolean => digit)
    .flatMap((probe): IAutoMovieVector3[] =>
      probe.corners.map(AutoMovieEngineRigidTransform.preparePoint(placeGloveProbe(flatFrames, probe))));
  const natural: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    home.rotation,
    { x: side === "left" ? 1 : -1, y: 0, z: 0 },
  );
  const homePalm: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(home)(
    palm,
  );
  const lengths: number[] = facePoints.map((point): number =>
    vector.dot(vector.subtract(point, homePalm), natural),
  );
  const projected: IHumanGloveMaterialKey[] = samples.map(
    ({ time, points }): IHumanGloveMaterialKey => ({
      time,
      points: points.map(project),
    }),
  );
  let lastCuff: number = -Infinity;
  let firstCuff: number = Infinity;
  for (const { points } of projected) {
    for (const index of cuff) {
      firstCuff = Math.min(firstCuff, points[index]!.z);
      lastCuff = Math.max(lastCuff, points[index]!.z);
    }
  }
  if (firstCuff < -AutoMovieEngineFilmTolerance.SITE || lastCuff > AutoMovieEngineFilmTolerance.SITE)
    return finish(refuse("opening", lastCuff - firstCuff, "keep the flexing cuff within one passage plane", offset + opening, measured.centre));
  if (stalls !== undefined && (context.beneath?.some((part): boolean => part.tracks.length !== 0) ?? false))
    return finish(refuse("opening", props.opening, "keep the body under a named-stall passage stationary"));
  const assignedRead = stalls === undefined
    ? undefined
    : prepareHumanGloveStalls({
        stalls,
        side,
        body,
        indices: domain.indices,
        samples,
        probes,
        place: placeBones,
        clearance: samples.find(({ time }): boolean => time === clear)!.points,
        clear,
        palm: measured.centre,
        axis,
        offset,
      });
  if (assignedRead?.success === false) return finish(assignedRead);
  warnings.push(...(assignedRead?.warnings ?? []));
  const assigned = assignedRead?.value;
  const clothRead = assigned === undefined
    ? prepareGloveFaces(domain.indices, projected, firstCuff, offset)
    : undefined;
  if (clothRead?.success === false) return finish(clothRead);
  warnings.push(...(clothRead?.warnings ?? []));
  const rear: number = firstCuff - Math.max(...lengths) - 2 * AutoMovieEngineFilmTolerance.SITE;
  const inside: number = lastCuff - Math.min(...lengths) + 2 * AutoMovieEngineFilmTolerance.SITE;
  const outline: IAutoMovieVector3[] = rim.map(project);
  const widths: number[] = (["x", "y"] as const).map((coordinate): number => {
    const values: number[] = outline.map((point): number => point[coordinate]);
    return Math.max(...values) - Math.min(...values);
  });
  const halfBreadth: number | undefined = humanHandHalfBreadth(body, side);
  if (halfBreadth !== undefined) {
    const gap: number = Math.hypot(...widths) - 2 * halfBreadth;
    if (gap < 2 * AutoMovieEngineFilmTolerance.SITE)
      return finish(refuse("opening", gap, "the cuff diagonal leaves insufficient clearance for the palm", offset + opening, measured.centre));
  }
  const acrossPalm: IAutoMovieVector3 = widths[0]! <= widths[1]! ? x : y;
  const rotate = prepareRotation(side);
  const turn = AutoMovieEngineQuaternion.prepareAxisAngle(axis);
  const inHand = assigned === undefined
    ? undefined
    : AutoMovieEngineRigidTransform.prepareRelative(home);
  const initial: IHumanLimbKey = {
    type: "stop",
    time: 0,
    pose: entry.pose,
    goal: {
      point: home.position,
      rotation: home.rotation,
      bend,
      reach: "exact",
    },
    retainFittedWrist: true,
  };
  let nearest: IGloveGap | undefined;
  let unreachable: readonly IAutoMovieMotionError[] | undefined;
  let blockedStall: readonly IAutoMovieMotionError[] | undefined;
  let blockedPassage: readonly IAutoMovieMotionError[] | undefined;
  insertion: for (const angle of [0, 180, 45, -45, 90, -90, 135, -135]) {
    const rotation: IAutoMovieQuaternion = rotate({
      fingers: axis,
      palm: AutoMovieEngineQuaternion.rotateVector(turn(angle), acrossPalm),
    });
    const handOffset: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      rotation,
      palm,
    );
    let depth: number = inside;
    if (assigned !== undefined && inHand !== undefined) {
      const put = AutoMovieEngineRigidTransform.prepareCompose({
        position: vector.subtract(measured.centre, handOffset),
        rotation,
      });
      const fitted: number | undefined = assigned.depth(
        (probe): IAutoMovieRigidTransform =>
          relative(put(inHand(placeGloveProbe(flatFrames, probe)))),
        inside,
      );
      if (fitted === undefined) continue;
      depth = fitted;
    }
    const targets: readonly IGloveTarget[] = [
      { time: ready, depth: rear },
      { time: opening, depth: 0 },
      { time: clear, depth },
    ];
    const keys: IHumanLimbKey[] = [initial, ...targets.map(({ time, depth }): IHumanLimbKey => ({
      type: time === opening ? "pass" : "stop", time, pose: entry.pose,
      goal: {
        point: vector.subtract(vector.addScaled(measured.centre, axis, depth), handOffset),
        rotation, bend, contact: palm, reach: "exact",
      },
      retainFittedWrist: true,
    }))];
    try {
      const prepared: ReturnType<typeof prepareHumanLimbTrackResult> = prepareHumanLimbTrackResult({
        body,
        limb,
        start: 0,
        end,
        keys,
        command: "AutoMovieMotionHumanReach.thread",
        ...(context.work === undefined ? {} : { work: context.work }),
      });
      warnings.push(...(prepared.warnings ?? []));
      if (!prepared.success) {
        if (prepared.errors.some((error: IAutoMovieMotionError): boolean => error.kind !== "reach"))
          return { ...prepared, warnings };
        unreachable ??= prepared.errors;
        continue;
      }
      const track: typeof prepared.value = prepared.value;
      const lay: ReturnType<typeof prepareLayPreparedLimb> = prepareLayPreparedLimb(body, track);
      if (assigned !== undefined) {
        const direct = prepareGloveStallArm(
          body,
          track,
          (time) => lay(time, [], withDigits(time)),
          [0, ready, opening, clear],
          end,
        );
        const tracks: IAutoMovieMotionHumanPreparedJoint[] = [
          ...direct,
          ...digitTracks,
        ];
        const read = prepareGloveJoints(body, entry.posture, tracks);
        const point = AutoMovieEngineRigidTransform.preparePoint(wrist(read(opening)))(palm);
        const miss: number = vector.length(project(point));
        if (miss > AutoMovieEngineFilmTolerance.SITE) {
          blockedStall ??= refuse("opening", miss, "land the palm centre on the measured cuff at the opening cue", offset + opening, point).errors;
          continue;
        }
        const outside: IAutoMovieMotionHumanPosture = read(ready);
        const inside: IAutoMovieMotionHumanPosture = read(clear);
        const outsideFrames: IAutoMovieRigidTransform[] = placeBones(outside);
        const insideFrames: IAutoMovieRigidTransform[] = placeBones(inside);
        for (const probe of probes) {
          if (!probe.digit) continue;
          const before = placeGloveProbe(outsideFrames, probe);
          if (probe.bounds(relative(before)).max.z >= firstCuff) {
            blockedStall ??= refuse("opening", ready, "align the entire hand outside the material cuff before insertion", offset + ready, before.position).errors;
            continue insertion;
          }
          const after = placeGloveProbe(insideFrames, probe);
          if (probe.bounds(relative(after)).min.z <= lastCuff) {
            blockedStall ??= refuse("opening", clear, "place the entire displayed hand past the material cuff at clear", offset + clear, after.position).errors;
            continue insertion;
          }
        }
        const fit = assigned.admitClear(inside, clear);
        if (fit !== undefined) {
          blockedStall ??= fit;
          continue;
        }
        const passage = assigned.certifyPassage(tracks, read, clear);
        if (passage !== undefined) {
          blockedPassage ??= passage;
          continue;
        }
        return finish({ success: true, value: prepareHumanPart({
          tracks,
          events: [
            { name: "opening", time: opening },
            { name: "clear", time: clear },
          ],
        }) });
      }
      const limbBounds = measureHandEnvelope(
        probes,
        placeBones,
        project,
        relative,
        (time: number): IAutoMovieMotionHumanPosture =>
          lay(time, [], withDigits(time)),
        wrist,
        palm,
        projected,
        { ready, opening, clear, end },
        firstCuff,
        lastCuff,
        offset,
      );
      if (!limbBounds.success) {
        unreachable ??= limbBounds.errors;
        continue;
      }
      const blocked: IGloveGap | undefined = measureChamberGap(
        clothRead!.value,
        limbBounds.value,
        offset,
      );
      if (blocked === undefined)
        return finish({ success: true, value: prepareHumanPart({
          tracks: [track, ...digitTracks],
          events: [{ name: "opening", time: opening }, { name: "clear", time: clear }],
        }), ...(limbBounds.warnings === undefined ? {} : { warnings: limbBounds.warnings }) });
      if (nearest === undefined || blocked.gap > nearest.gap) nearest = blocked;
    } catch (error) {
      if (!isHumanMotionAbort(error) || error.structural ||
        (error.kind !== "reach" && (error.kind !== "affordance" || error.axis !== "opening")))
        throw error;
      const errors: readonly IAutoMovieMotionError[] = error.findings?.map(
        ({ refusal, time, point }) => toHumanMotionError(refusal, time, point),
      ) ?? [error];
      if (assigned !== undefined && error.kind === "affordance") blockedStall ??= errors;
      unreachable ??= errors;
    }
  }
  if (nearest !== undefined) {
    const { bone, shape }: IHumanGloveProbe = probes[nearest.shape]!;
    return finish(refuse(
      "opening",
      nearest.gap,
      `glove face ${nearest.face} leaves insufficient clearance for ${bone}/${shape} at film second ${nearest.time}`,
      nearest.time,
    ));
  }
  const errors = blockedPassage ?? blockedStall ?? unreachable;
  if (errors !== undefined) return finish({ success: false, value: null, errors });
  return finish(refuse(
    "opening",
    clear,
    "five named stalls have no common displayed insertion depth",
  ));

  function finish(
    result: IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null>,
  ): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
    return warnings.length === 0
      ? result
      : { ...result, warnings: [...warnings, ...(result.warnings ?? [])] };
  }
}

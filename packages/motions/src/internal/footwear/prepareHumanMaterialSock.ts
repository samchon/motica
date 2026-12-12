import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEnginePlanarGeometry,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineSoftBody,
  AutoMovieEngineVector3 as vector,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanReach,
  IAutoMoviePropBox,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { measureHumanThreadOpening } from "../apparel/overhead/measureHumanThreadOpening";
import { preparePlacePreparedBones } from "../prepared-track-sampling/preparePlacePreparedBones";
import { prepareHumanLimbTrackResult } from "../prepared-tracks/prepareHumanLimbTrackResult";
import { frameHumanSurface } from "../reference-frames/frameHumanSurface";
import { readSoftClothCuff } from "../soft-prop-boundary/readSoftClothCuff";
import type { ISockProbe } from "./prepare-human-material-sock/ISockProbe";
import type { ISockSample } from "./prepare-human-material-sock/ISockSample";
import type { ISockSight } from "./prepare-human-material-sock/ISockSight";
import type { ISockTarget } from "./prepare-human-material-sock/ISockTarget";
import type { ISockTimes } from "./prepare-human-material-sock/ISockTimes";
import { placeSolids } from "./prepare-human-material-sock/placeSolids";
import { prepareProbes } from "./prepare-human-material-sock/prepareProbes";
import { prepareSamples } from "./prepare-human-material-sock/prepareSamples";
import { refuse } from "./prepare-human-material-sock/refuse";
import { slotOf } from "./prepare-human-material-sock/slotOf";
import { slotsOf } from "./prepare-human-material-sock/slotsOf";
import { verifyPassage } from "./prepare-human-material-sock/verifyPassage";
import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Fit a seated foot along the sole entrance of a separately held cloth sock.
 * Align to the opening as in Clegg et al., Animating Human Dressing, §5.1.
 * The leg changes alone, and the independent cloth retains its grip.
 */
export function prepareHumanMaterialSock<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanReach.IThread<Instant>,
  material: IAutoMovieMotionHumanReach.IThreadSockMaterial<Instant>,
  { ready, opening, clear, end }: ISockTimes,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { body, entry, offset } = context;
  const { limb } = props;
  if (limb !== "leftLeg" && limb !== "rightLeg")
    return refuse("limb", limb, "a sock passage moves one leg");
  const side: AutoMovieHumanSide = limb === "leftLeg" ? "left" : "right";
  const opposite: AutoMovieHumanSide = side === "left" ? "right" : "left";
  if (entry.base.kind !== "seated" || context.carrier !== undefined ||
      !entry.feet[opposite].planted)
    return refuseHumanMotion({
      kind: "base", axis: "base", value: entry.base.kind,
      reason: "sock insertion needs a stationary seat and a planted opposite foot",
      fix: "enter seated with the opposite foot bearing on the floor",
    });
  if (props.direction === "off" || props.held !== undefined)
    return refuse("opening", props.opening, "use the prior material solve to hold the sock open for insertion");
  if (offset < 0 || offset + end > material.end)
    return refuse("times", offset + end, "the sock insertion must fit inside the prepared film span");

  const garment: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, props.garment);
  if (!garment.success) return garment;
  const domain: IAutoMovieMotionHumanProp.ISoftDomain | undefined = garment.value.prop.soft;
  if (domain === undefined || "lattice" in domain || domain.rims?.[props.opening] === undefined)
    return refuse("opening", props.opening, "name a cuff boundary on the indexed sock cloth");
  const marker: number = domain.rims[props.opening]!;
  if (!domain.anchors.some(({ particle, binding }): boolean =>
    particle === marker && binding?.kind === "actor-bone" && binding.actor !== context.subject &&
    (binding.bone === "leftHand" || binding.bone === "rightHand")))
    return refuse("opening", props.opening, "pin the named cuff particle to a separate holder's hand");
  if (domain.anchors.some(({ binding }): boolean =>
    binding?.kind === "actor-bone" && binding.actor === context.subject) ||
    domain.colliders.some((collider): boolean =>
      collider.kind === "body-capsule" && collider.actor === context.subject))
    return refuse("opening", props.opening, "solve the sock independently of the wearer");
  const cuff =
    readSoftClothCuff(AutoMovieEngineSoftBody.measureDomainPieces(domain), marker);
  if (cuff === undefined) return refuse("opening", marker, "the sock needs one connected chamber with the cuff as its sole opening");
  const samples: ISockSample[] = prepareSamples(
    domain,
    material.sock.particles,
    offset,
    [0, ready, opening, clear, end],
  );
  const atOpening: ISockSample = samples.find(
    ({ time }): boolean => time === opening,
  )!;
  const rim: IAutoMovieVector3[] = cuff.map(
    (index): IAutoMovieVector3 => atOpening.points[index]!,
  );
  const openingRead = measureHumanThreadOpening(rim);
  if (!openingRead.success) return openingRead;
  const measured = openingRead.value;
  const chamber: IAutoMovieVector3 = vector.subtract(
    vector.mean(atOpening.points),
    measured.centre,
  );
  const axis: IAutoMovieVector3 = vector.dot(chamber, measured.normal) < 0
    ? vector.scale(measured.normal, -1)
    : measured.normal;
  const edge: IAutoMovieVector3 = vector.subtract(rim[1]!, rim[0]!);
  const tangent: IAutoMovieVector3 = vector.normalize(
    vector.addScaled(edge, axis, -vector.dot(edge, axis)),
  );
  const frame: IAutoMovieRigidTransform = frameHumanSurface(
    measured.centre,
    vector.cross(axis, tangent),
    axis,
  );
  const relative: ReturnType<typeof AutoMovieEngineRigidTransform.prepareRelative> =
    AutoMovieEngineRigidTransform.prepareRelative(frame);
  const project: ReturnType<typeof AutoMovieEngineRigidTransform.preparePoint> =
    AutoMovieEngineRigidTransform.prepareLocalPoint(frame);
  for (const sample of samples) sample.points = sample.points.map(project);
  let first: number = Infinity;
  let last: number = -Infinity;
  for (const { time, points } of samples) {
    const outline: IAutoMovieVector3[] = cuff.map(
      (index): IAutoMovieVector3 => points[index]!,
    );
    const plane: number[] = outline.map(({ z }): number => z);
    first = Math.min(first, ...plane);
    last = Math.max(last, ...plane);
    if (first < -AutoMovieEngineFilmTolerance.SITE || last > AutoMovieEngineFilmTolerance.SITE ||
        !AutoMovieEnginePlanarGeometry.pointInPolygon({ x: 0, y: 0 }, outline) ||
        !AutoMovieEnginePlanarGeometry.polygonIsSimple(outline))
      return refuse("opening", offset + time, "the cuff must stay open across the straight toe passage");
    if (points.some(({ z }): boolean => z < -AutoMovieEngineFilmTolerance.SITE))
      return refuse("opening", offset + time, "the sock folds behind the cuff into the approach");
  }

  const suffix: "Left" | "Right" = side === "left" ? "Left" : "Right";
  const toeSite: IAutoMovieHumanoidSurfaces.IFrame = body.surfaces.sockets[`toe${suffix}`];
  const heelSite: IAutoMovieHumanoidSurfaces.IFrame = body.surfaces.sockets[`heel${suffix}`];
  // The shin, foot and toes take slots 0 to 2; a sole site on another bone
  // takes the next. One placement per posture serves every solid and site.
  const bones: AutoMovieHumanoidBone[] = [
    `${side}LowerLeg`,
    `${side}Foot`,
    `${side}Toes`,
  ];
  const toeSlot: number = slotOf(bones, toeSite.bone);
  const heelSlot: number = slotOf(bones, heelSite.bone);
  const place: (posture: IAutoMovieMotionHumanPosture) => IAutoMovieRigidTransform[] =
    preparePlacePreparedBones(body, bones);
  const entryFrames: IAutoMovieRigidTransform[] = place(entry.posture);
  const home: IAutoMovieRigidTransform = entryFrames[1]!;
  const { position: ankle, rotation } = home;
  const worldToe: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(
    entryFrames[toeSlot]!,
  )(toeSite.point);
  const worldHeel: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(
    entryFrames[heelSlot]!,
  )(heelSite.point);
  const toe: IAutoMovieVector3 = AutoMovieEngineRigidTransform.prepareLocalPoint(home)(
    worldToe,
  );
  const forward: IAutoMovieVector3 = vector.subtract(worldToe, worldHeel);
  if (vector.dot(axis, forward) <= AutoMovieEngineFilmTolerance.SITE)
    return refuse("opening", props.opening, "stage the sock ahead of the seated toe");
  const probes: ISockProbe[] = prepareProbes(body, side);
  const foot: ISockProbe[] = probes.filter(
    ({ part }): boolean => part !== "shin",
  );
  if (!["shin", "foot", "toe"].every((part): boolean => probes.some((probe): boolean => probe.part === part)))
    return refuse("limb", limb, "supply physical geometry for the foot, articulated toes and shin");
  const legSlots: number[] = slotsOf(probes);
  const initialFoot: IAutoMoviePropBox[] = placeSolids(relative, entryFrames, foot, slotsOf(foot)).map(
    ({ bounds }): IAutoMoviePropBox => bounds,
  );
  const toeOffset: IAutoMovieVector3 = vector.subtract(worldToe, ankle);
  const initialToe: IAutoMovieVector3 = project(worldToe);
  const rear: number = first - Math.max(...initialFoot.map(({ max }): number => max.z)) + initialToe.z - 2 * AutoMovieEngineFilmTolerance.SITE;
  const inside: number = last - Math.min(...initialFoot.map(({ min }): number => min.z)) + initialToe.z + 2 * AutoMovieEngineFilmTolerance.SITE;
  const approach: number = initialToe.z > rear ? ready / 2 : 0;
  const bend: IAutoMovieVector3 = entryFrames[0]!.position;
  const targets: ISockTarget[] = [{ cue: "entry", time: 0, point: ankle }];
  if (approach > 0) targets.push({
    cue: "retreat", time: approach, point: vector.addScaled(ankle, axis, rear - initialToe.z),
  });
  for (const [cue, time, depth] of [["ready", ready, rear], ["opening", opening, 0], ["clear", clear, inside]] as const)
    targets.push({ cue, time, point: vector.subtract(vector.addScaled(measured.centre, axis, depth), toeOffset) });
  const fitted: ReturnType<typeof prepareHumanLimbTrackResult> = prepareHumanLimbTrackResult({
      body, limb, start: 0, end, command: "AutoMovieMotionHumanReach.thread",
      ...(context.work === undefined ? {} : { work: context.work }),
      keys: targets.map(({ time, point }) => ({
        type: time === opening ? "pass" : "stop",
        time, pose: entry.pose,
        goal: { point, rotation, bend, contact: toe, reach: "exact" },
        retainFittedWrist: true,
      })),
    });
  if (!fitted.success) {
    return {
      ...fitted,
      errors: fitted.errors.map((error: IAutoMovieMotionError): IAutoMovieMotionError => {
        if (error.kind !== "reach") return error;
        const key: string | undefined = /^keys\[(\d+)\]/u.exec(error.axis)?.[1];
        const target: ISockTarget | undefined = key === undefined ? undefined : targets[Number(key)];
        if (target === undefined) return error;
        const filmTime: number = offset + target.time;
        return {
          ...error,
          value: target.point,
          reason: `${error.reason} at the sock ${target.cue} cue (film second ${filmTime})`,
          location: { ...error.location, filmTime, point: target.point },
        };
      }),
    };
  }
  const track: IAutoMovieMotionHumanPreparedLimb = fitted.value;
  const blocked: ReturnType<typeof verifyPassage> = verifyPassage(context, track, probes, samples, cuff, domain.indices, {
    ready,
    opening,
    clear,
    approach,
    first,
    last,
    sight: (posture: IAutoMovieMotionHumanPosture): ISockSight => {
      const frames: IAutoMovieRigidTransform[] = place(posture);
      return {
        front: project(
          AutoMovieEngineRigidTransform.preparePoint(frames[toeSlot]!)(
            toeSite.point,
          ),
        ),
        back: project(
          AutoMovieEngineRigidTransform.preparePoint(frames[heelSlot]!)(
            heelSite.point,
          ),
        ),
        solids: placeSolids(relative, frames, probes, legSlots),
      };
    },
  });
  if (blocked !== undefined) return withContactWarnings(blocked, fitted);
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: [track],
    events: [
      { name: "opening", time: opening },
      { name: "clear", time: clear },
    ],
  });
  return { ...fitted, value };
}

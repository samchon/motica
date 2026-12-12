import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieModelPart,
  IAutoMovieResult,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../core/AutoMovieArchetypeFrame";
import { createArchetypeError } from "../internal/seeded-parameters/createArchetypeError";
import type { AutoMovieArchetypeRide } from "../core/AutoMovieArchetypeRide";
import type { AutoMovieArchetypeTrajectory } from "../core/AutoMovieArchetypeTrajectory";
import { prepareEquineSwimPose } from "../internal/equine-body-placement/prepareEquineSwimPose";
import { EQUINE_FORD_CONSTANTS_STEP } from "../internal/equine-footing/EQUINE_FORD_CONSTANTS_STEP";
import { EQUINE_FORD_CONSTANTS_SWEEP } from "../internal/equine-footing/EQUINE_FORD_CONSTANTS_SWEEP";
import { partEquineFordBarReads } from "../internal/equine-footing/partEquineFordBarReads";
import { shapeEquineFordBarReads } from "../internal/equine-footing/shapeEquineFordBarReads";
import { topEquineFordBarReads } from "../internal/equine-footing/topEquineFordBarReads";
import { prepareQuadrupedFootingClearance } from "../internal/quadruped-footing/prepareQuadrupedFootingClearance";
import { prepareQuadrupedRestFloor } from "../internal/quadruped-footing/prepareQuadrupedRestFloor";
import type { IQuadrupedWorldPosePose } from "../internal/quadruped-placement/IQuadrupedWorldPosePose";
import type { IQuadrupedWorldPosePrepared } from "../internal/quadruped-placement/IQuadrupedWorldPosePrepared";
import { QuadrupedWorldPose } from "../internal/quadruped-placement/QuadrupedWorldPose";
import { admitQuadrupedCarriage } from "../internal/quadruped-placement/admitQuadrupedCarriage";
import { prepareBridgeQuadrupedWorldPose } from "../internal/quadruped-placement/prepareBridgeQuadrupedWorldPose";
import { refusedArchetypeConstruction } from "../internal/seeded-parameters/refusedArchetypeConstruction";
import { AutoMovieArchetypeEquineFordPlan } from "./AutoMovieArchetypeEquineFordPlan";
import { AutoMovieArchetypeQuadruped } from "./AutoMovieArchetypeQuadruped";
import { AutoMovieArchetypeQuadrupedBody } from "./AutoMovieArchetypeQuadrupedBody";
import { AutoMovieArchetypeQuadrupedDatumRide } from "./AutoMovieArchetypeQuadrupedDatumRide";
import { AutoMovieArchetypeQuadrupedFooting } from "./AutoMovieArchetypeQuadrupedFooting";
import { AutoMovieArchetypeQuadrupedSkeleton } from "./AutoMovieArchetypeQuadrupedSkeleton";

/** Operations for an equid crossing authored water and banks. */
export namespace AutoMovieArchetypeEquineFord {
  /**
   * Build the wading, swimming and climbing take on one film clock.
   *
   * @param animal The equid, in its neutral pose.
   * @param params The water, footing, three trajectories and authored swim.
   * @returns The crossing or findings about the water, banks, swim or grounded rides.
   */
  export function create<Id extends string, D extends string>(
    animal: AutoMovieArchetype<
      Id,
      D | AutoMovieArchetypeQuadrupedBody.Dimension
    >,
    params: AutoMovieArchetypeEquineFordPlan.IParams,
  ): AutoMovieArchetype.IAdmission<AutoMovieArchetypeEquineFordPlan.IClip<
    Id,
    D | AutoMovieArchetypeQuadrupedBody.Dimension
  >> {
    return equineFord(animal, params);
  }
}
/*
 * An equid crossing water on one film clock: it wades down a ford on its own
 * legs, floats free and swims with its measured fore and hind strokes, then
 * lands on the far bank and climbs out on its legs again.
 *
 * The water is a horizontal plane at `water`, and every bed and bank is an
 * authored world plane of `footing` (`AutoMovieArchetypeQuadrupedFooting`). The
 * wading and climbing are the grounded ride (`AutoMovieArchetypeQuadruped.ride`) on that footing,
 * the wading trajectory ending, and the climbing trajectory starting, at the swim's
 * speed. Between them the animal floats with its back `immersion` below the
 * water, its trunk level on the wading trajectory's final heading, travelling
 * straight at the swim speed, its neck raised by `neck` degrees, and each limb
 * paddling its end's measured stroke, the diagonal pairs half a cycle apart.
 * Each cut, from the last grounded second into the swim and from the swim into
 * the first grounded second, is inertialized over `transition` seconds, so
 * every displayed bar and its velocity are continuous there; within each cut
 * the whole body rises by the depth of any solid that would enter a bed, the
 * contact correction applied after an
 * inertialized blend. Each grounded ride runs with its trajectory datum at the
 * authored ground under its start, an exact vertical translation, so a graded
 * bed is followed by its trajectory legs' rise.
 *
 * Named contact changes: `float` when the hooves leave the ford's bed, `swim`
 * when the stroke is established, `<limb>Stroke` at each stroke's start, `land`
 * when the hooves meet the far bank and `climb` when the climbing gait's
 * footholds hold; the wading ride's instants come before `float` and the
 * climbing ride's after `climb`.
 *
 * The crossing is admitted only where the water floats the animal and the far
 * bank can be reached. The floating animal's standing sole level is the water's
 * surface less the immersion and the neutral back's height; the stroke's lowest
 * sole is read from the swim pose over one cycle, and each limb's straight
 * reach from its neutral attachment and bar lengths. At the last wading second
 * the authored bed under every hoof lies below the stroke's lowest sole, so the
 * swim leaves it; at the first climbing second the bank under every hoof lies
 * at or above the straight reach of the shortest-reaching limb and below the
 * stroke's lowest sole, so the hooves can stand on it yet the stroke never
 * strikes it. Every floating second is checked against the footing for any
 * solid entering a bed, and every second of the established stroke against the
 * water for the head; over the entry cut the head rises out of the grounded
 * ride's carriage.
 * @param animal The equid, in its neutral pose.
 * @param params The water, the footing, the three trajectories and the authored
 * swim.
 * @returns The crossing, sampled by film second.
 * For malformed swim or water values, water
 * too shallow to float at the end of the wading, a far bank beyond reach or
 * inside the stroke, a head below the water, a swim shorter than its
 * transition or a bed met while swimming; and as the grounded ride refuses
 * its trajectories and footing.
 */
function equineFord<Id extends string, D extends string>(
  animal: AutoMovieArchetype<Id, D | AutoMovieArchetypeQuadrupedBody.Dimension>,
  params: AutoMovieArchetypeEquineFordPlan.IParams,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeEquineFordPlan.IClip<
  Id,
  D | AutoMovieArchetypeQuadrupedBody.Dimension
>> {
  type Dimension = D | AutoMovieArchetypeQuadrupedBody.Dimension;
  type Sample = AutoMovieArchetypeEquineFordPlan.ISample<Id, Dimension>;
  const { water, transition, swim } = params;
  function finding(axis: string, value: unknown, reason: string): IAutoMovieArchetypeError {
    return createArchetypeError({
      kind: "parameter",
      archetype: animal.archetype,
      axis,
      value,
      feasible: null,
      reason,
      fix: "Author the water, banks and swim so the animal floats where it leaves the ford and can stand where it reaches the far bank.",
    });
  }
  const errors: IAutoMovieArchetypeError[] = [];
  if (transition <= 0)
    errors.push(finding(
      "transition",
      transition,
      "the cut's decay must be positive seconds",
    ));
  for (const key of ["length", "speed", "cycle"] as const)
    if (swim[key] <= 0) errors.push(finding(`swim.${key}`, swim[key], "must be positive"));
  if (errors.length !== 0) return refusedArchetypeConstruction(errors);
  if (swim.length / swim.speed < transition)
    return refusedArchetypeConstruction([finding(
      "swim.length",
      swim.length,
      "the swim is shorter than its entry transition",
    )]);

  const terrain = AutoMovieArchetypeQuadrupedFooting.prepare(
    animal.archetype,
    params.footing,
    false,
    animal,
  );
  if (!terrain.success) return terrain;
  const footing: AutoMovieArchetypeQuadrupedFooting.IPlan = terrain.value!;
  const clearance: ReturnType<typeof prepareQuadrupedFootingClearance> =
    prepareQuadrupedFootingClearance(params.footing, animal);

  // The grounded wading, ending at the swim's speed.
  const arrival = grounded(
    params.entry,
    params.start,
    params.entry.speed ?? 0,
    swim.speed,
  );
  if (!arrival.success) return arrival;
  const entry: AutoMovieArchetypeRide.IRide<Id, Dimension> = arrival.value;
  const float: number = entry.duration;
  const land: number = float + swim.length / swim.speed;
  // The event and its phase boundary share the same represented film second.
  const swimAt: number = float + transition;
  const climbAt: number = land + transition;
  const end: IAutoMovieTransform = entry.plan.at(float).placement;
  const ahead: IAutoMovieVector3 = AutoMovieArchetypeFrame.axis(end, "z");
  const forward: IAutoMovieVector3 = AutoMovieEngineVector3.normalize({
    x: ahead.x,
    y: 0,
    z: ahead.z,
  });
  const heading: number = (Math.atan2(forward.x, forward.z) * 180) / Math.PI;

  // The floating carriage: the neutral back `immersion` below the water.
  const level: number = water - swim.immersion - topEquineFordBarReads(animal);
  const yaw: IAutoMovieTransform["rotation"] =
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(heading);
  function carriage(t: number): IAutoMovieTransform {
    return {
      translation: AutoMovieEngineVector3.add(
        { x: end.translation.x, y: level, z: end.translation.z },
        AutoMovieEngineVector3.scale(forward, swim.speed * (t - float)),
      ),
      rotation: { ...yaw },
      scale: { ...AutoMovieArchetypeFrame.UNIT },
    };
  }
  const exit: IAutoMovieTransform = carriage(land);
  const left: IAutoMovieTransform = entry.at(float).placement;

  // The grounded climbing, starting at the swim's speed where the swim ends.
  const departure = grounded(
    params.recovery,
    { x: exit.translation.x, z: exit.translation.z, heading },
    swim.speed,
    params.recovery.speed ?? 0,
  );
  if (!departure.success) return departure;
  const recovery: AutoMovieArchetypeRide.IRide<Id, Dimension> = departure.value;

  const species: AutoMovieArchetypeQuadruped.ISpecies =
    AutoMovieArchetypeQuadruped.species(animal);
  const carriers = admitQuadrupedCarriage(animal, species);
  if (!carriers.success) return carriers;
  const world: IQuadrupedWorldPosePrepared<Id, Dimension> = QuadrupedWorldPose(
    animal,
    carriers.value,
  );
  const bridge: ReturnType<typeof prepareBridgeQuadrupedWorldPose> =
    prepareBridgeQuadrupedWorldPose();
  const swimPose: ReturnType<typeof prepareEquineSwimPose> =
    prepareEquineSwimPose(world.neutral);
  function swimming(t: number): IQuadrupedWorldPosePose {
    return swimPose(carriage(t), phases((t - float) / swim.cycle), swim.neck);
  }

  // Admission: the ford floats the animal, the stroke's lowest sole and the far bank's soles.
  const floating: AutoMovieArchetype<Id, Dimension> = world.emit(
    swimming(float),
    carriage(float),
  );
  // Each limb's terminal bar's floor reader, at the limb's place in LIMBS.
  const soleFloor: readonly ((transform: IAutoMovieTransform | null) => number)[] =
    AutoMovieArchetypeQuadrupedBody.LIMBS.map(
      (
        limb: AutoMovieArchetypeQuadrupedBody.Limb,
      ): ((transform: IAutoMovieTransform | null) => number) =>
        prepareQuadrupedRestFloor(
          partEquineFordBarReads(
            animal,
            AutoMovieArchetypeQuadrupedBody.BONES[limb][3],
          ),
        ),
    );
  const headFloor: (transform: IAutoMovieTransform | null) => number =
    prepareQuadrupedRestFloor(partEquineFordBarReads(animal, "head"));
  const sweep: number =
    level +
    Math.min(
      ...Array.from(
        { length: EQUINE_FORD_CONSTANTS_SWEEP },
        (_: unknown, k: number): number => {
          const model: AutoMovieArchetype<Id, Dimension> = world.emit(
            swimPose(
              AutoMovieArchetypeFrame.upright({ x: 0, y: 0, z: 0 }),
              phases(k / EQUINE_FORD_CONSTANTS_SWEEP),
              swim.neck,
            ),
            AutoMovieArchetypeFrame.upright({ x: 0, y: 0, z: 0 }),
          );
          return Math.min(
            ...AutoMovieArchetypeQuadrupedBody.LIMBS.map(
              (
                limb: AutoMovieArchetypeQuadrupedBody.Limb,
                place: number,
              ): number =>
                soleFloor[place]!(
                  partEquineFordBarReads(
                    model,
                    AutoMovieArchetypeQuadrupedBody.BONES[limb][3],
                  ).transform,
                ),
            ),
          );
        },
      ),
    );
  // The lowest sole each limb reaches hanging straight down from its neutral attachment; the shortest-reaching limb bounds a foothold.
  const reach: number =
    level +
    Math.max(
      ...AutoMovieArchetypeQuadrupedBody.LIMBS.map(
        (limb: AutoMovieArchetypeQuadrupedBody.Limb): number =>
          world.neutral[
            AutoMovieArchetypeQuadrupedSkeleton.INDEX[
              AutoMovieArchetypeQuadrupedBody.BONES[limb][0]
            ]
          ]!.translation.y -
          AutoMovieArchetypeQuadrupedBody.BONES[limb].reduce(
            (sum: number, bone: AutoMovieArchetypeQuadrupedBody.Bone): number =>
              sum +
              shapeEquineFordBarReads(partEquineFordBarReads(animal, bone))
                .height,
            0,
          ),
      ),
    );
  const departing = entry.at(float);
  const arriving = recovery.at(0);
  const entrySoles = soles(departing, float);
  const bankSoles = soles(arriving, land);
  const endpointWarnings: IAutoMovieArchetypeError[] = [
    ...(arrival.warnings ?? []), ...(departure.warnings ?? []), ...(terrain.warnings ?? []),
    ...(entrySoles.warnings ?? []), ...(bankSoles.warnings ?? []),
  ];
  if (!entrySoles.success || !bankSoles.success)
    return {
      success: false,
      value: null,
      errors: [...(entrySoles.success ? [] : entrySoles.errors), ...(bankSoles.success ? [] : bankSoles.errors)],
      warnings: endpointWarnings,
    };
  const wading: readonly number[] = entrySoles.value;
  if (Math.max(...wading) >= sweep)
    errors.push(finding(
      "entry",
      wading,
      `the ford's bed under the last wading hooves rises to the stroke's lowest sole at ${sweep} m, so the water does not float the animal there`,
    ));
  const banked: readonly number[] = bankSoles.value;
  if (Math.min(...banked) < reach)
    errors.push(finding(
      "bank",
      banked,
      `the far bank lies below ${reach} m, the lowest sole every floating limb reaches hanging straight down`,
    ));
  if (Math.max(...banked) >= sweep)
    errors.push(finding(
      "bank",
      banked,
      `the far bank rises to the stroke's lowest sole at ${sweep} m before the swim ends`,
    ));
  const submerged: IAutoMovieArchetypeError | undefined = head(floating, carriage(float));
  if (submerged !== undefined) errors.push(submerged);
  if (errors.length !== 0) return refusedArchetypeConstruction(errors);

  // Both cuts carry their one-sided difference for the same authored duration.
  function read(
    sample: AutoMovieArchetypeRide.ISample<Id, Dimension>,
  ): IQuadrupedWorldPosePose {
    return world.read(sample.archetype, sample.placement);
  }
  const into: ReturnType<typeof world.capture> = world.capture(
    read(departing),
    read(entry.at(float - EQUINE_FORD_CONSTANTS_STEP)),
    swimming(float),
    swimming(float + EQUINE_FORD_CONSTANTS_STEP),
    EQUINE_FORD_CONSTANTS_STEP,
    transition,
  );
  const out: ReturnType<typeof world.capture> = world.capture(
    swimming(land),
    swimming(land - EQUINE_FORD_CONSTANTS_STEP),
    read(arriving),
    read(recovery.at(EQUINE_FORD_CONSTANTS_STEP)),
    EQUINE_FORD_CONSTANTS_STEP,
    transition,
  );

  const instants: AutoMovieArchetypeEquineFordPlan.IInstant[] = [
    ...entry.instants.filter(
      (instant: AutoMovieArchetypeEquineFordPlan.IInstant): boolean =>
        instant.time < float,
    ),
    { time: float, label: "float" },
    { time: swimAt, label: "swim" },
    { time: land, label: "land" },
    { time: climbAt, label: "climb" },
    ...recovery.instants
      .map(
        (
          instant: AutoMovieArchetypeEquineFordPlan.IInstant,
        ): AutoMovieArchetypeEquineFordPlan.IInstant => ({
          time: instant.time + land,
          label: instant.label,
        }),
      )
      .filter(
        (instant: AutoMovieArchetypeEquineFordPlan.IInstant): boolean =>
          instant.time > climbAt,
      ),
  ];
  for (const limb of AutoMovieArchetypeQuadrupedBody.LIMBS)
    for (
      let k: number = Math.ceil(-AutoMovieArchetypeEquineFordPlan.PHASES[limb]);
      float + (k + AutoMovieArchetypeEquineFordPlan.PHASES[limb]) * swim.cycle <
      land;
      k++
    )
      instants.push({
        time:
          float +
          (k + AutoMovieArchetypeEquineFordPlan.PHASES[limb]) * swim.cycle,
        label: `${limb}Stroke`,
      });
  instants.sort(
    (
      p: AutoMovieArchetypeEquineFordPlan.IInstant,
      q: AutoMovieArchetypeEquineFordPlan.IInstant,
    ): number => p.time - q.time,
  );

  const value: AutoMovieArchetypeEquineFordPlan.IClip<Id, Dimension> = {
    duration: land + recovery.duration,
    events: { float, swim: swimAt, land, climb: climbAt },
    instants,
    sample,
  };
  return { success: true, value, warnings: endpointWarnings };

  /*
   * One stateless displayed second of the crossing.
   */
  function sample(t: number): IAutoMovieResult<Sample, IAutoMovieArchetypeError> {
    if (t < float) {
      const grounded: AutoMovieArchetypeRide.ISample<Id, Dimension> =
        entry.at(t);
      return displayed({
        archetype: grounded.archetype,
        placement: grounded.placement,
        phase: "wading",
      }, t, grounded.articulation);
    }
    if (t < land) {
      const elapsed: number = t - float;
      const placement: IAutoMovieTransform = carriage(t);
      if (t >= swimAt) {
        const archetype: AutoMovieArchetype<Id, Dimension> = world.emit(
          swimming(t),
          placement,
        );
        const submerged = head(archetype, placement);
        return displayed(
          { archetype, placement, phase: "swimming" },
          t,
          footing.verify(archetype, placement),
          submerged === undefined ? undefined : refusedArchetypeConstruction([submerged]),
        );
      }
      const bridged: IAutoMovieTransform = bridge(
        {
          ...left,
          translation: AutoMovieEngineVector3.add(
            left.translation,
            AutoMovieEngineVector3.scale(forward, swim.speed * elapsed),
          ),
        },
        placement,
        elapsed / transition,
      );
      const archetype = supported(into(elapsed, swimming(t)), bridged);
      return displayed({ archetype, placement: bridged, phase: "floating" }, t, footing.verify(archetype, bridged));
    }
    const grounded: AutoMovieArchetypeRide.ISample<Id, Dimension> = recovery.at(
      t - land,
    );
    const elapsed: number = t - land;
    if (t >= climbAt)
      return displayed({
        archetype: grounded.archetype,
        placement: grounded.placement,
        phase: "climbing",
      }, t, grounded.articulation);
    const bridged: IAutoMovieTransform = bridge(
      carriage(t),
      grounded.placement,
      elapsed / transition,
    );
    const archetype = supported(out(elapsed, read(grounded)), bridged);
    return displayed(
      { archetype, placement: bridged, phase: "landing" },
      t,
      grounded.articulation,
      footing.verify(archetype, bridged),
    );
  }

  function displayed(
    value: Sample,
    filmTime: number,
    ...findings: (IAutoMovieResult<unknown, IAutoMovieArchetypeError> | undefined)[]
  ): IAutoMovieResult<Sample, IAutoMovieArchetypeError> {
    const at = (error: IAutoMovieArchetypeError): IAutoMovieArchetypeError => ({
      ...error,
      location: { point: value.placement.translation, ...error.location, filmTime },
    });
    const errors = findings.flatMap((result) => result?.success === false ? result.errors.map(at) : []);
    const warnings = findings.flatMap((result) => result?.warnings?.map(at) ?? []);
    return errors.length === 0 ? { success: true, value, warnings } : { success: false, value, errors, warnings };
  }

  /*
   * Emit a blended cut pose, lifted by the depth of any solid in a bed.
   */
  function supported(
    pose: IQuadrupedWorldPosePose,
    placement: IAutoMovieTransform,
  ): AutoMovieArchetype<Id, Dimension> {
    const first: AutoMovieArchetype<Id, Dimension> = world.emit(
      pose,
      placement,
    );
    const lift: number = clearance(first, placement);
    return (
      lift === 0
        ? first
        : world.emit(
            {
              root: {
                ...pose.root,
                translation: AutoMovieEngineVector3.add(pose.root.translation, {
                  x: 0,
                  y: lift,
                  z: 0,
                }),
              },
              local: pose.local,
            },
            placement,
          ));
  }

  /*
   * A grounded segment at the ground's datum under its start
   * (`AutoMovieArchetypeQuadrupedDatumRide`).
   */
  function grounded(
    leg: AutoMovieArchetypeEquineFordPlan.IGrounded,
    start: AutoMovieArchetypeTrajectory.ITrajectory["start"],
    startSpeed: number,
    endSpeed: number,
  ): AutoMovieArchetype.IAdmission<AutoMovieArchetypeRide.IRide<Id, Dimension>> {
    return AutoMovieArchetypeQuadrupedDatumRide.ride(
      animal,
      {
        start,
        legs: leg.legs,
        cruise: leg.cruise,
        acceleration: leg.acceleration,
        deceleration: leg.deceleration,
        startSpeed,
        endSpeed,
        footing: params.footing,
      },
      leg.gait,
    );
  }

  /*
   * Each limb's stroke phase: the diagonal pairs half a cycle apart.
   */
  function phases(
    cycles: number,
  ): Record<AutoMovieArchetypeQuadrupedBody.Limb, number> {
    return {
      leftFore: cycles + AutoMovieArchetypeEquineFordPlan.PHASES.leftFore,
      rightFore: cycles + AutoMovieArchetypeEquineFordPlan.PHASES.rightFore,
      leftHind: cycles + AutoMovieArchetypeEquineFordPlan.PHASES.leftHind,
      rightHind: cycles + AutoMovieArchetypeEquineFordPlan.PHASES.rightHind,
    };
  }

  /*
   * The authored bed height under each hoof of a grounded sample, planted or
   * swinging.
   */
  function soles(
    grounded: AutoMovieArchetypeRide.ISample<Id, Dimension>,
    filmTime: number,
  ): AutoMovieArchetype.IAdmission<readonly number[]> {
    const errors: IAutoMovieArchetypeError[] = [];
    const warnings: IAutoMovieArchetypeError[] = [];
    const value: number[] = [];
    const articulation = grounded.articulation;
    if (articulation?.success === false)
      return {
        success: false,
        value: null,
        errors: articulation.errors.map((error) => ({ ...error, location: { ...error.location, filmTime } })),
        warnings: articulation.warnings,
      };
    warnings.push(...(articulation?.warnings ?? []));
    for (const limb of AutoMovieArchetypeQuadrupedBody.LIMBS) {
        const hoof: IAutoMovieModelPart = partEquineFordBarReads(
          grounded.archetype,
          AutoMovieArchetypeQuadrupedBody.BONES[limb][3],
        );
      const point: IAutoMovieVector3 = AutoMovieArchetypeFrame.compose(grounded.placement, hoof.transform!).translation;
      const landing = footing.landing(point, AutoMovieEngineQuaternion.identity());
      warnings.push(...(landing.warnings ?? []));
      if (landing.success) value.push(landing.value.point.y);
      else for (const error of landing.errors)
        errors.push({ ...error, location: { ...error.location, filmTime, point } });
    }
    return errors.length === 0 ? { success: true, value, warnings } : { success: false, value: null, errors, warnings };
  }

  /*
   * Refuse a head whose solid meets the water.
   */
  function head(
    model: AutoMovieArchetype<Id, Dimension>,
    placement: IAutoMovieTransform,
  ): IAutoMovieArchetypeError | undefined {
    const solid: IAutoMovieModelPart = partEquineFordBarReads(model, "head");
    const lowest: number = headFloor(
      AutoMovieArchetypeFrame.compose(placement, solid.transform!),
    );
    if (lowest <= water)
      return finding(
        "swim.neck",
        swim.neck,
        `the head's lowest surface at ${lowest} m does not clear the water at ${water} m`,
      );
    return undefined;
  }
}

import {
  AutoMovieEngineEntity,
  AutoMovieEngineMath,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineSoftBody,
  AutoMovieEngineVector3,
  AutoMovieEngineViolationCollector,
} from "@automovie/engine";
import type {
  IAutoMovieArticulatedRig,
  IAutoMovieEntity,
  IAutoMovieLinkBody,
  IAutoMovieConstraintError,
  IAutoMoviePhysicalShape,
  IAutoMovieRigidTransform,
  IAutoMovieSoftBodyBoundarySample,
  IAutoMovieSoftBodyObserver,
  IAutoMovieSoftBodyState,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieMotionCloth } from "../../entity/AutoMovieMotionCloth";
import type { IClothCapsuleAttitude } from "./IClothCapsuleAttitude";
import type { IClothCapsuleBounds } from "./IClothCapsuleBounds";
import { hasClothCapsuleClearance } from "./hasClothCapsuleClearance";
import { prepareClothCapsuleAxisClearance } from "./prepareClothCapsuleAxisClearance";
import { prepareClothCapsuleClearance } from "./prepareClothCapsuleClearance";
import type { IBoundsAt } from "./prepareClothCapsuleExchange-operations/IBoundsAt";
import type { IExchange } from "./prepareClothCapsuleExchange-operations/IExchange";
import type { IExchangeFrame } from "./prepareClothCapsuleExchange-operations/IExchangeFrame";
import { prepareClothCapsuleRotation } from "./prepareClothCapsuleRotation";
import { prefixPreparedDomainFinding } from "./prefixPreparedDomainFinding";
import { validateClothExchangePins } from "./validateClothExchangePins";

/** Integrate the admitted exchange once, retaining only its film-readable states. */
export function prepareClothCapsuleExchange<Link extends string>(
  props: AutoMovieMotionCloth.ICapsuleExchange<Link>,
): IAutoMovieResult.ISuccess<IExchange, IAutoMovieConstraintError> | IAutoMovieResult.IFailure<null, IAutoMovieConstraintError> {
  const { domain, from, pins, prop, start }: typeof props = props;
  const validation = AutoMovieEngineSoftBody.prepareIndexedSoftClothDomain(
    domain,
  );
  const warnings: readonly IAutoMovieConstraintError[] =
    validation.warnings?.map(prefixPreparedDomainFinding) ?? [];
  const advice: Pick<IAutoMovieResult.ISuccess<IExchange, IAutoMovieConstraintError>, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  if (!validation.success)
    return {
      success: false,
      value: null,
      errors: validation.errors.map(prefixPreparedDomainFinding),
      ...advice,
    };

  const findings: AutoMovieEngineViolationCollector =
    new AutoMovieEngineViolationCollector();

  function refused(): IAutoMovieResult.IFailure<null, IAutoMovieConstraintError> {
    const result: ReturnType<typeof findings.toValidation> = findings.toValidation();
    if (result.success) throw new Error("A refused cloth exchange needs a constraint error");
    const combined: readonly IAutoMovieConstraintError[] = [...warnings, ...(result.warnings ?? [])];
    return { success: false, value: null, errors: result.errors, ...(combined.length === 0 ? {} : { warnings: combined }) };
  }
  const clearTranslation: boolean = props.playback === "clear-translation";
  const clearRotation: boolean = props.playback === "clear-fixed-axis";
  if (clearTranslation && props.rotation !== undefined)
    findings.push(
      "physics",
      "$input.playback",
      "clear translation playback with a fixed capsule attitude",
      props.playback,
    );
  if (clearRotation && props.rotation === undefined)
    findings.push(
      "physics",
      "$input.playback",
      "clear fixed-axis playback with a prescribed world rotation axis",
      props.playback,
    );
  if (
    domain.anchors.length !== 0 ||
    domain.states.length !== 0 ||
    domain.colliders.length !== 0 ||
    (domain.contact !== undefined && domain.contact !== null)
  )
    findings.push(
      "physics",
      "$input.domain",
      "a frictionless indexed patch with pins and its only collider supplied by this exchange",
      domain.id,
    );

  const dt: number = domain.solver.fixedStepDuration;
  const times: number[] = validateClothExchangePins(
    { pins, start, dt, domain },
    findings,
  );
  const [root]: IAutoMovieArticulatedRig<Link>["bones"] = prop.rig.bones;
  const [body]: IAutoMovieLinkBody<Link>[] = prop.bodies;
  const shape: IAutoMoviePhysicalShape | undefined = body?.shapes[0];
  if (
    prop.rig.bones.length !== 1 ||
    root?.parent !== null ||
    root.joint.type !== "fixed" ||
    prop.bodies.length !== 1 ||
    body === undefined ||
    body.link !== root.bone ||
    body.shapes.length !== 1 ||
    shape?.kind !== "capsule"
  ) {
    findings.push(
      "physics",
      "$input.prop",
      "one fixed root link carrying one capsule body",
      prop.id,
    );
    return refused();
  }
  const mass: number = body.body.mass;
  if (!Number.isFinite(mass) || mass <= 0)
    findings.push(
      "range",
      "$input.prop.bodies[0].body.mass",
      "a positive finite mass in kilograms",
      mass,
    );
  if (
    !Number.isFinite(shape.radius) ||
    shape.radius <= 0 ||
    !Number.isFinite(shape.halfLength) ||
    shape.halfLength < 0
  )
    findings.push(
      "range",
      "$input.prop.bodies[0].shapes[0]",
      "a positive capsule radius and nonnegative cylinder half-length, both finite metres",
      shape,
    );
  findings.unitQuaternion(
    "$input.from.rotation",
    from.rotation,
    "prop root attitude",
  );
  findings.unitQuaternion(
    "$input.prop.bodies[0].shapes[0].transform.rotation",
    shape.transform.rotation,
    "capsule attitude",
  );
  if (findings.items.length > 0) return refused();

  let link: IAutoMovieRigidTransform;
  let translationBounds: ReturnType<typeof prepareClothCapsuleClearance> | undefined;
  try {
    const entity: IAutoMovieEntity.IPrepared<Link> =
      AutoMovieEngineEntity.prepare(prop);
    const linkAt = (
      placement: IAutoMovieRigidTransform,
    ): IAutoMovieRigidTransform =>
      entity.pose({ root: placement, links: {}, travels: {} }).links[root.bone];
    link = linkAt({ position: { x: 0, y: 0, z: 0 }, rotation: from.rotation });
    if (clearTranslation)
      translationBounds = prepareClothCapsuleClearance(shape, linkAt);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    findings.push("physics", "$input.prop", error.message, prop.id);
    return refused();
  }

  const capsule: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareCompose(link)(shape.transform);
  const place: (point: IAutoMovieVector3) => IAutoMovieVector3 =
    AutoMovieEngineRigidTransform.preparePoint(capsule);
  const a: IAutoMovieVector3 = place({ x: 0, y: -shape.halfLength, z: 0 });
  const b: IAutoMovieVector3 = place({ x: 0, y: shape.halfLength, z: 0 });
  const radius: number = shape.radius;
  let attitude: IClothCapsuleAttitude = {
    rotation: { ...from.rotation },
    a,
    b,
    distance: AutoMovieEngineMath.preparePointSegmentDistance(a, b),
  };
  const spin: ReturnType<typeof prepareClothCapsuleRotation> =
    props.rotation === undefined
      ? undefined
      : prepareClothCapsuleRotation(
          {
            option: props.rotation,
            dt,
            times,
            initial: attitude,
            midpoint: capsule.position,
            clearPlayback: clearRotation,
            center:
              body.body.centerOfMass === null
                ? null
                : AutoMovieEngineRigidTransform.preparePoint(link)(
                    body.body.centerOfMass,
                  ),
          },
          findings,
        );
  if (findings.items.length > 0) return refused();
  const clearAxis = spin?.clear;
  const axisBounds: ReturnType<typeof prepareClothCapsuleAxisClearance> | undefined =
    clearAxis === undefined
      ? undefined
      : prepareClothCapsuleAxisClearance(shape, {
          pivot: clearAxis.pivot,
          a,
          b,
          linkOffset: link.position,
        });
  const boundsAt: IBoundsAt | undefined =
    axisBounds === undefined
      ? translationBounds
      : (_root, positions, origin) => axisBounds(origin, positions);
  const checkClearance = (
    point: IAutoMovieVector3,
    position: IAutoMovieVector3,
    path: string,
    expected: string,
  ): void => {
    const reached: number = attitude.distance(
      AutoMovieEngineVector3.subtract(point, position),
    );
    if (reached < radius)
      findings.push("physics", path, expected, reached, radius - reached);
  };
  const makeBoundary = (
    step: number,
    position: IAutoMovieVector3,
  ): IAutoMovieSoftBodyBoundarySample => ({
    step,
    anchors: pins[step]!,
    capsules: [
      {
        id: shape.id,
        from: AutoMovieEngineVector3.add(position, attitude.a),
        to: AutoMovieEngineVector3.add(position, attitude.b),
        radius,
      },
    ],
  });
  const begin: ReturnType<typeof AutoMovieEngineSoftBody.prepareStepSoftBodyWithBoundaries> =
    validation.value.prepareStepWithBoundaries(null, [shape.id]);
  let position: IAutoMovieVector3 = { ...from.position };
  let rootPosition: IAutoMovieVector3 = position;
  let velocity: IAutoMovieVector3 = Object.freeze({ ...props.velocity });
  const first: IAutoMovieSoftBodyBoundarySample = makeBoundary(0, position);
  const run: AutoMovieEngineSoftBody.ISoftBodyBoundaryIntegration = begin(
    first,
  );
  const initial: IAutoMovieSoftBodyState = run.read();
  for (let particle: number = 0; particle < domain.mass.length; ++particle) {
    const offset: number = particle * 3;
    const particlePosition: IAutoMovieVector3 = {
      x: initial.positions[offset]!,
      y: initial.positions[offset + 1]!,
      z: initial.positions[offset + 2]!,
    };
    checkClearance(
      particlePosition,
      position,
      "$input.from.position",
      `initial cloth particle ${particle} must be on or outside the capsule`,
    );
  }
  if (findings.items.length > 0) return refused();

  const frames: IExchangeFrame[] = [];
  const save = (
    positions: readonly number[],
    velocities: readonly number[],
  ): void => {
    frames.push({
      root: { position: rootPosition, rotation: attitude.rotation },
      axis:
        clearAxis === undefined
          ? undefined
          : { origin: position, phase: clearAxis.angle() },
      cloth: Object.freeze({
        positions: Object.freeze(positions),
        velocities: Object.freeze(velocities),
        step: frames.length,
        propVelocity: velocity,
      }),
    });
  };
  save(initial.positions, initial.velocities);
  let previousBounds: IClothCapsuleBounds | undefined = boundsAt?.(
    frames[0]!.root,
    initial.positions,
    position,
  );
  let clothPositions: readonly number[] = initial.positions;
  let clothVelocities: readonly number[] = initial.velocities;
  let capsuleProjected: boolean = false;
  const observer: IAutoMovieSoftBodyObserver = {
    step: (_step, positions, velocities): void => {
      clothPositions = Array.from(positions);
      clothVelocities = Array.from(velocities);
    },
    capsuleImpulses: (step, impulses): void => {
      const reaction: IAutoMovieSoftBodyObserver.ICapsuleImpulse | undefined =
        impulses[0];
      capsuleProjected = reaction !== undefined;
      // Box2D's ApplyLinearImpulseToCenter changes the velocity by impulse over
      // mass. The resulting velocity moves the next fixed-step boundary.
      // https://github.com/erincatto/box2d/blob/8c661469c9507d3ad6fbd2fea3f1aa71669c2fe3/src/body.c#L912-L931
      if (reaction !== undefined) {
        const { x, y, z }: IAutoMovieVector3 = reaction.impulse;
        const next: IAutoMovieVector3 = AutoMovieEngineVector3.add(velocity, {
          x: x / mass,
          y: y / mass,
          z: z / mass,
        });
        if (
          AutoMovieEngineMath.overflowsBinary64(
            Math.max(Math.abs(next.x), Math.abs(next.y), Math.abs(next.z)),
          )
        )
          findings.push(
            "physics",
            "$input.prop.bodies[0].body.mass",
            `the capsule's velocity after the impulse at film second ${times[step]} must remain representable`,
            mass,
          );
        velocity = Object.freeze(next);
      }
    },
  };
  if (spin !== undefined) observer.capsuleSpatialImpulses = spin.react;
  for (let step: number = 1; step < times.length; ++step) {
    position = AutoMovieEngineVector3.addScaled(position, velocity, dt);
    rootPosition = position;
    if (spin !== undefined) {
      attitude = spin.advance();
      if (attitude.offset !== undefined)
        rootPosition = AutoMovieEngineVector3.add(position, attitude.offset);
    }
    const boundary: IAutoMovieSoftBodyBoundarySample = makeBoundary(
      step,
      rootPosition,
    );
    for (const [index, pin] of boundary.anchors.entries())
      checkClearance(
        pin.position,
        rootPosition,
        `$input.pins[${step}][${index}].position`,
        "a pin on or outside the capsule",
      );
    if (findings.items.length > 0) return refused();
    run.advance(boundary, observer);
    if (findings.items.length > 0) return refused();
    save(clothPositions, clothVelocities);
    if (boundsAt !== undefined) {
      const next: IClothCapsuleBounds | undefined = capsuleProjected
        ? undefined
        : boundsAt(frames[step]!.root, clothPositions, position);
      if (
        previousBounds === undefined || next === undefined ||
        !hasClothCapsuleClearance(previousBounds, next)
      ) {
        findings.push(
          "physics",
          "$input.playback",
          `strict capsule separation from the cloth and pins between film seconds ${times[step - 1]} and ${times[step]}`,
          capsuleProjected
            ? "capsule contact projection"
            : "separation unproven",
        );
        return refused();
      }
      previousBounds = next;
    }
  }

  const durations: readonly number[] | undefined =
    boundsAt === undefined
      ? undefined
      : times.slice(1).map((time, key): number => time - times[key]!);
  const readAxis = clearAxis?.pose;
  const rootAt = (key: number, t: number): IAutoMovieRigidTransform => {
    const { root, axis, cloth }: IExchangeFrame = frames[key]!;
    const duration: number | undefined = durations?.[key];
    const time: number = times[key]!;
    if (duration === undefined || t <= time)
      return { position: { ...root.position }, rotation: { ...root.rotation } };
    const fraction: number = (t - time) / duration;
    const origin: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
      axis?.origin ?? root.position,
      cloth.propVelocity,
      dt * fraction,
    );
    return axis === undefined
      ? { position: origin, rotation: { ...root.rotation } }
      : readAxis!(origin, axis.phase, fraction);
  };
  return { success: true, value: { times, frames, rootAt }, ...advice };
}

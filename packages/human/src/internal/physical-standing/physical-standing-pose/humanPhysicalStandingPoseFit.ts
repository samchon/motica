import {
  AutoMovieEngineKinematics,
  AutoMovieEngineMath,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieFitHumanPhysicalStandingPose,
  IAutoMoviePhysicalJoint,
  IAutoMoviePhysicalJointAxis,
  IAutoMoviePhysicalProfile,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalShape,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanResultFailure } from "../../result/humanResultFailure";
import { openHumanPhysicalArms } from "../physical-arms/openHumanPhysicalArms";
import type { IHumanPhysicalSoleVertex } from "../physical-sole/IHumanPhysicalSoleVertex";
import { findLowestHumanPhysicalSoleVertex } from "../physical-sole/findLowestHumanPhysicalSoleVertex";
import { plantHumanPhysicalSole } from "../physical-sole/plantHumanPhysicalSole";
import { readHumanPhysicalSoleLowering } from "../physical-sole/readHumanPhysicalSoleLowering";
import { swingHumanPhysicalShank } from "../physical-sole/swingHumanPhysicalShank";

/**
 * Fit authored standing targets to a horizontal floor in metres for native
 * physical initialization. Supply a canonical profile, its bone targets,
 * positive tolerance and 1 to 64 iterations. The fit preserves pelvis
 * orientation and horizontal position. Returns fitted rigid targets and
 * residual or an unresolved reason.
 *
 * Admit a supported Human pose to native joint coordinates once before a
 * simulation. Three actual points on each foot preserve all translational and
 * rotational degrees of freedom as the legs settle into native axes. The
 * ground plane, collider definitions, the pelvis's orientation and its
 * horizontal place are retained.
 *
 * The feet are planted at this handoff. The motion foot model stands a foot
 * on its sockets, which lie on the bounds of the foot's colliders at rest,
 * but the drawn heel hull does not reach that plane: in the quiet Stand its
 * lowest point is 33.8 mm above the floor (m-average; 37.9 mm m-tall) while
 * the forefoot hull touches it. A body handed over that way stands on its
 * forefoot alone and falls. So each foot is turned in the direction of the
 * ankle's flexion axis about its forefoot's bearing point, which keeps its
 * place on the floor, until the heel and forefoot hulls touch the floor
 * together: about 16 degrees of dorsiflexion, which leaves the ankle about 38
 * mm lower and 15 mm further back (m-average; 44 mm lower m-tall, 32 mm
 * f-small). A standing leg is within a few millimetres of full extension and
 * cannot reach that ankle from the authored pelvis, so the body above the
 * feet is set straight down by the drop the most demanding leg needs to stand
 * its knee a shank's length from its planted ankle, about 41 mm (m-average;
 * 46 mm m-tall, 34 mm f-small), and then further by what bends a straight
 * leg's knee 30 degrees (`KNEE`): a nearly straight leg is singular for
 * balance by contact force, which must shift load by joint torque. That leg
 * turns only its shank, by about 2 degrees, keeping its thigh; in a symmetric
 * stance both legs do. A leg the drop brings nearer its ankle than that, as
 * the unloaded leg of a weight shift, also bends its knee forward in the
 * plane of its own bend, turning its thigh, until it reaches. The joint
 * solver then gives each shank's turn to the knee's native axes, which turns
 * a thigh mostly about its own length once the shift is wide: after an 80 mm
 * shift by up to 0.8 degrees, its knee moving 0.3 degrees about the hip. The
 * pelvis keeps its orientation and horizontal place, and the trunk and head
 * keep their authored shape. Keeping the bearing point, not the ankle, keeps
 * the mass center where the authored stance holds it over the forefoot:
 * turned about the ankle instead, the planted contacts move 15 mm forward
 * under it and m-tall steps out of its stance within a quarter second.
 *
 * The arms are opened at this handoff too. The displayed arm hangs with its
 * forearm resting on the waist, which the motion audit admits as the skin's
 * give, 2 mm inside the spine's hull (m-average; 10 mm m-large). A rigid hull
 * has no give, and a pair the profile does not exclude would be pushed apart
 * on the first substep, so each arm keeps its own shape and turns outward
 * about its shoulder's abduction axis by the least angle that leaves it the
 * fit's tolerance clear of every collider outside it, 0.5 degrees (m-average;
 * 2.1 degrees m-large, under 0.01 degrees f-small and m-tall;
 * `openHumanPhysicalArms`).
 *
 * The physical pose therefore differs from the authored one by that turn at
 * the feet, those leg turns, that drop of the body and that opening of the
 * arms; the difference is this handoff's correction of the rigid colliders'
 * mismatch with the drawn feet and the soft body, not motion.
 */
export function humanPhysicalStandingPoseFit(
  input: IAutoMovieFitHumanPhysicalStandingPose.IInput,
): IAutoMovieFitHumanPhysicalStandingPose.IResult {
  const { profile, targets, floor, tolerance, iterations } = input;
  function refuse(
    reason: IAutoMovieFitHumanPhysicalStandingPose.Refusal,
    path: string,
    value: unknown,
    expected: string,
    residual?: number,
  ): IAutoMovieFitHumanPhysicalStandingPose.IResult {
    return {
      ...humanResultFailure(
        reason,
        path,
        value,
        expected,
      ),
      value: { targets: null, residual: residual ?? null },
    };
  }
  if (tolerance <= 0)
    return refuse("input", "$input.tolerance", tolerance, "a positive fit tolerance in metres");
  if (iterations < 1 || iterations > 64)
    return refuse("input", "$input.iterations", iterations, "1 to 64 articulation updates");
  if (profile.mass <= 0)
    return refuse("input", "$input.profile.mass", profile.mass, "a positive profile mass");
  const invalid: IAutoMoviePhysicalSegment | undefined = profile.segments.find(
    (segment: IAutoMoviePhysicalSegment): boolean => !valid(targets[segment.bone]),
  );
  if (invalid !== undefined)
    return refuse("input", `$input.targets[${JSON.stringify(invalid.bone)}]`, targets[invalid.bone], "a rigid segment target with a unit rotation");
  const anchors = prepareAnchors(profile);
  if (!anchors(targets)) return refuse("anchor", "$input.targets", targets, "coincident authored joint anchors");

  const bones: string[] = [];
  const seeded: Record<string, IAutoMovieRigidTransform> = { ...targets };
  const plans: IFitPlan[] = [];
  const vertices: IVertex[][] = [];
  const goals: (IVertex & { target: IAutoMovieVector3 })[] = [];
  for (const side of ["left", "right"] as const) {
    const leg: readonly string[] = [
      `${side}UpperLeg`,
      `${side}LowerLeg`,
      `${side}Foot`,
      `${side}Toes`,
    ];
    if (
      !leg.every((bone: string, index: number): boolean =>
        profile.joints.some(
          (joint: IAutoMoviePhysicalJoint): boolean =>
            joint.child === bone &&
            joint.parent === (leg[index - 1] ?? "hips"),
        ),
      )
    )
      return refuse("support-geometry", "$input.profile.joints", leg, "a connected pelvis-to-toes chain");
    bones.push(...leg.slice(0, -1));

    const foot: string = `${side}Foot`;
    const points: IVertex[] = [];
    for (const bone of [foot, `${side}Toes`]) {
      const segment: IAutoMoviePhysicalSegment | undefined =
        profile.segments.find(
          (candidate: IAutoMoviePhysicalSegment): boolean =>
            candidate.bone === bone,
        );
      if (!segment || segment.shapes.length === 0)
        return refuse("support-geometry", "$input.profile.segments", bone, "a foot or toe segment with support colliders");
      for (const shape of segment.shapes) {
        if (shape.kind !== "hull")
          return refuse("support-geometry", "$input.profile.segments", { bone, shape: shape.kind }, "hull geometry for the foot support");
        const region: IVertex["region"] =
          bone !== foot
            ? undefined
            : shape.id === `${side}Subtalar` ||
                shape.id.startsWith(`${side}Subtalar.`)
              ? "heel"
              : shape.id === `${side}Midfoot` ||
                  shape.id.startsWith(`${side}Midfoot.`)
                ? "forefoot"
                : undefined;
        for (const point of shape.points) {
          const local: IAutoMovieVector3 =
            AutoMovieEnginePhysics.preparePhysicalSupportPoint(point)(
              shape.transform,
            );
          points.push({
            bone,
            region,
            local,
            world: AutoMovieEnginePhysics.preparePhysicalSupportPoint(local),
          });
        }
      }
    }

    const own: IVertex[] = points.filter(
      (point: IVertex): boolean => point.bone === foot,
    );
    if (
      !own.some((point: IVertex): boolean => point.region === "heel") ||
      !own.some((point: IVertex): boolean => point.region === "forefoot")
    )
      return refuse("support-geometry", "$input.profile.segments", foot, "a sole with heel and forefoot regions");

    // The authored sole bears on the floor as the motion foot model reads
    // it: its lowest hull point within the model's bearing allowance and
    // none below the floor. The hulls are then planted on it.
    const bearing: number =
      Math.min(
        ...own.map(
          (point: IVertex): number =>
            point.world(targets[foot]!).y,
        ),
      ) - floor;
    if (bearing < -tolerance || bearing > BEARING)
      return refuse("support-plane", "$input.floor", { foot, floor, bearing }, "an authored foot bearing on the supplied floor");
    // The foot turns on the ankle's own flexion axis, so the native ankle
    // takes the whole turn and no leg twists to supply a sideways part.
    const flexion: IAutoMoviePhysicalJointAxis | undefined = profile.joints
      .find((joint: IAutoMoviePhysicalJoint): boolean => joint.child === foot)
      ?.axes.find(
        (axis: IAutoMoviePhysicalJointAxis): boolean =>
          axis.channel === `${foot}.flexion`,
      );
    if (flexion === undefined)
      return refuse("support-geometry", "$input.profile.joints", foot, "an authored ankle flexion axis");
    const placed: IAutoMovieRigidTransform | undefined =
      plantHumanPhysicalSole(
        targets[foot]!,
        own,
        floor,
        AutoMovieEngineQuaternion.rotateVector(
          targets[`${side}LowerLeg`]!.rotation,
          {
            x: flexion.axis === "x" ? 1 : 0,
            y: flexion.axis === "y" ? 1 : 0,
            z: flexion.axis === "z" ? 1 : 0,
          },
        ),
      );

    if (placed === undefined)
      return refuse("support-geometry", "$input.targets", { foot, target: targets[foot] }, "a foot target that can plant on the floor");
    const planted: Poses = { ...targets, [foot]: placed };
    plans.push({ side, foot: placed });
    const heel: IVertex | undefined = findLowestHumanPhysicalSoleVertex(
      own,
      planted,
      "heel",
    );
    const forefoot: IVertex | undefined = findLowestHumanPhysicalSoleVertex(
      own,
      planted,
      "forefoot",
    );
    if (!heel || !forefoot || forefoot.local.z - heel.local.z <= tolerance)
      return refuse("support-geometry", "$input.profile.segments", { foot, heel: heel?.local, forefoot: forefoot?.local }, "distinct heel and forefoot contact points");
    const line: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.subtract(forefoot.local, heel.local),
    );
    let lateral: IVertex = heel;
    let span: number = 0;
    for (const vertex of own) {
      const width: number = AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.cross(
          AutoMovieEngineVector3.subtract(vertex.local, heel.local),
          line,
        ),
      );
      if (width > span) {
        lateral = vertex;
        span = width;
      }
    }
    if (span <= tolerance)
      return refuse("support-geometry", "$input.profile.segments", { foot, span }, "a sole with a lateral support span");

    vertices.push(points);
    for (const vertex of [heel, forefoot, lateral])
      goals.push({
        ...vertex,
        target: vertex.world(placed),
      });
  }

  // A planted ankle lies lower than the authored one, beyond the reach of a
  // standing leg from the authored pelvis. The body above the feet is set
  // straight down by the drop the most demanding leg needs to stand its knee
  // a shank's length from its planted ankle. That leg turns only its shank,
  // keeping its thigh against the hanging hand; a leg the drop brings nearer
  // its ankle bends its knee and turns its thigh to reach
  // (`swingHumanPhysicalShank`). A nearly straight standing knee gives a
  // joint solver no first-order way along the leg, so this seed is built here
  // and the solver refines it in native axes.
  // The body then goes down further, by what bends a straight leg's knee to
  // `KNEE`; each leg bends forward in its own plane to reach its ankle.
  const lowerings: (number | null)[] = plans.map(
    (plan: (typeof plans)[number]): number | null =>
      readHumanPhysicalSoleLowering(profile, targets, plan.side, plan.foot),
  );
  // A planted ankle no drop reaches leaves the fit unresolved.
  if (lowerings.some((value: number | null): boolean => value === null))
    return refuse("fit", "$input.targets", lowerings, "native leg targets that reach both planted ankles");
  const drop: number =
    Math.max(0, ...(lowerings as number[])) + flexion(profile, targets);
  if (Math.abs(drop) === Infinity) return refuse("fit", "$input.targets", drop, "a representable pelvis lowering");
  for (const bone of Object.keys(seeded))
    seeded[bone] = {
      position: {
        ...seeded[bone]!.position,
        y: seeded[bone]!.position.y - drop,
      },
      rotation: seeded[bone]!.rotation,
    };
  for (const plan of plans)
    if (!swingHumanPhysicalShank(profile, seeded, plan.side, plan.foot))
      return refuse("fit", "$input.targets", plan.side, "a shank target that reaches its planted ankle");

  const solve = AutoMovieEnginePhysics.prepareSolvePhysicalArticulationTargets({
    profile,
    bones,
  });
  const fit = solve({
    targets: seeded,
    tolerance,
    iterations,
    measure: (poses: Poses): number[] =>
      goals.flatMap((goal: (typeof goals)[number]): number[] => {
        const error: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
          goal.world(poses[goal.bone]!),
          goal.target,
        );
        return [error.x, error.y, error.z];
      }),
  });
  if (!fit.success)
    return { ...fit, value: { targets: null, residual: fit.value?.residual ?? null } };
  const residual: number = fit.value.residual;
  if (residual > tolerance) return refuse("fit", "$input.tolerance", residual, "a geometric fit residual at or below the admitted tolerance", residual);
  // A forearm resting on the waist is admitted as the skin's give in the
  // display but would start inside a rigid hull: each arm opens at the
  // shoulder by the least abduction that clears it. It opens after the
  // solve, which still turns the thighs the hands hang beside, and turns
  // only the whole arm about its shoulder anchor, so every anchor stays
  // closed; the checks below read the result.
  const posed: Record<string, IAutoMovieRigidTransform> = { ...fit.value.targets };
  if (!openHumanPhysicalArms(profile, posed, tolerance))
    return refuse("fit", "$input.targets", posed, "a standing arm pose clear of rigid body colliders", residual);
  if (!anchors(posed)) return refuse("anchor", "$input.targets", posed, "coincident fitted joint anchors", residual);
  if (
    profile.joints.some((joint: IAutoMoviePhysicalJoint): boolean =>
      AutoMovieEnginePhysics.prepareMeasurePhysicalJointLimits(joint)(
        posed[joint.parent]!,
        posed[joint.child]!,
      ).some(
        (coordinate): boolean => coordinate.violation > ANGLE_ROUNDOFF,
      ),
    )
  )
    return refuse("joint-limit", "$input.targets", posed, "a fitted pose within native joint travel", residual);

  const base: IAutoMovieVector3[] | undefined = support(
    vertices,
    posed,
    floor,
    tolerance,
  );
  if (
    !base ||
    profile.segments.some((segment: IAutoMoviePhysicalSegment): boolean =>
      segment.shapes.some(
        (shape: IAutoMoviePhysicalShape): boolean =>
          AutoMovieEnginePhysics.preparePhysicalShapeBoundsLowest(shape)(
            posed[segment.bone]!,
          ) <
          floor - tolerance,
      ),
    )
  )
    return refuse("support-plane", "$input.floor", { floor, base }, "an admitted support polygon above the floor", residual);

  const center: IAutoMovieVector3 = profile.segments.reduce(
    (
      sum: IAutoMovieVector3,
      segment: IAutoMoviePhysicalSegment,
    ): IAutoMovieVector3 =>
      AutoMovieEngineVector3.add(
        sum,
        AutoMovieEngineVector3.scale(
          AutoMovieEnginePhysics.preparePhysicalSupportPoint(
            segment.centerOfMass,
          )(
            posed[segment.bone]!,
          ),
          segment.mass / profile.mass,
        ),
      ),
    { x: 0, y: 0, z: 0 },
  );
  if (
    AutoMovieEngineMath.prepareConvexHull2D()(base).length < 3 ||
    AutoMovieEngineKinematics.prepareResolveAutoMovieCenterOfMassMargin(
      base,
    )(center) < 0
  )
    return refuse("balance", "$input.targets", center, "a centre of mass within the support polygon", residual);
  return { success: true, value: { targets: posed, residual } };
}

interface IFitPlan {
  side: "left" | "right";
  foot: IAutoMovieRigidTransform;
}

/**
 * Arithmetic allowance for coincident double-precision anchors, metres.
 */
const ANCHOR_ROUNDOFF: number = 1e-9;

/**
 * Arithmetic allowance for double-precision native angle comparisons, radians.
 */
const ANGLE_ROUNDOFF: number = 1e-9;

/**
 * The height above the floor within which an authored sole bears on it, metres:
 * the motion foot model's own allowance (`HumanFoot.BEARING`, under half the
 * 12.9 mm mean minimum toe clearance of normal walking, Winter 1992).
 */
const BEARING: number = 0.006;

/**
 * The stance knee flexion the body is lowered to at this handoff, radians. A
 * standing leg within a few millimetres of full extension is singular: its
 * joint torques cannot shift vertical load, and balance control by contact
 * force needs that, so balancing legs stand with bent knees. 30 degrees keeps
 * each leg's two-link Jacobian conditioned (condition number about 9 for equal
 * thigh and shank) and is the most the ankle allows: the shank leans half the
 * knee's flexion, on top of the sole plant's 16 degrees of dorsiflexion, within
 * the loaded ankle's 39 degrees (`AutoMovieEngineAnkleDorsiflexion`) with 8 degrees to
 * spare.
 */
const KNEE: number = Math.PI / 6;

/**
 * Segment frames borrowed for one standing transfer.
 */
type Poses = Readonly<Record<string, IAutoMovieRigidTransform>>;

/**
 * One actual collider vertex in its carrier frame.
 */
type IVertex = IHumanPhysicalSoleVertex;

/**
 * Admit one present world transform with a unit rotation before solving.
 */
function valid(pose: IAutoMovieRigidTransform | undefined): boolean {
  return (
    pose !== undefined &&
    Math.abs(
      Math.hypot(
        pose.rotation.x,
        pose.rotation.y,
        pose.rotation.z,
        pose.rotation.w,
      ) - 1,
    ) <= ANGLE_ROUNDOFF
  );
}

/**
 * Check the exact positional anchors before adapting orientation and after
 * fitting.
 */
function prepareAnchors(
  profile: IAutoMoviePhysicalProfile,
): (poses: Poses) => boolean {
  const joints = profile.joints.map((joint: IAutoMoviePhysicalJoint) => ({
    joint,
    parentPoint: AutoMovieEnginePhysics.preparePhysicalSupportPoint(
      joint.parentFrame.position,
    ),
    childPoint: AutoMovieEnginePhysics.preparePhysicalSupportPoint(
      joint.childFrame.position,
    ),
  }));
  return (poses: Poses): boolean =>
    joints.every(({ joint, parentPoint, childPoint }): boolean => {
      const parent: IAutoMovieRigidTransform | undefined = poses[joint.parent];
      const child: IAutoMovieRigidTransform | undefined = poses[joint.child];
      return (
        parent !== undefined &&
        child !== undefined &&
        AutoMovieEngineVector3.length(
          AutoMovieEngineVector3.subtract(
            parentPoint(parent),
            childPoint(child),
          ),
        ) <= ANCHOR_ROUNDOFF
      );
    });
}

/**
 * Measure flat true heel and forefoot support and reject any sole penetration.
 */
function support(
  feet: readonly IVertex[][],
  poses: Poses,
  floor: number,
  tolerance: number,
): IAutoMovieVector3[] | undefined {
  const base: IAutoMovieVector3[] = [];
  for (const patch of feet) {
    let heel: boolean = false;
    let front: boolean = false;
    for (const point of patch) {
      const world: IAutoMovieVector3 = point.world(poses[point.bone]!);
      const gap: number = world.y - floor;
      if (gap < -tolerance) return undefined;
      if (gap > tolerance) continue;
      base.push(world);
      heel ||= point.region === "heel";
      front ||= point.region === "forefoot";
    }
    if (!heel || !front) return undefined;
  }
  return base;
}

/**
 * How far a straight leg's hip must come down for its knee to bend by `KNEE`:
 * L1 + L2 - sqrt(L1^2 + L2^2 + 2 L1 L2 cos KNEE), with the thigh and shank
 * lengths read between the hip, knee and ankle anchors of the left leg.
 */
function flexion(profile: IAutoMoviePhysicalProfile, targets: Poses): number {
  function anchor(child: string): IAutoMovieVector3 | undefined {
    const joint: IAutoMoviePhysicalJoint | undefined = profile.joints.find(
      (candidate: IAutoMoviePhysicalJoint): boolean =>
        candidate.child === child,
    );
    return joint && targets[joint.parent]
      ? AutoMovieEnginePhysics.preparePhysicalSupportPoint(
          joint.parentFrame.position,
        )(targets[joint.parent]!)
      : undefined;
  }
  const hip: IAutoMovieVector3 | undefined = anchor("leftUpperLeg");
  const knee: IAutoMovieVector3 | undefined = anchor("leftLowerLeg");
  const ankle: IAutoMovieVector3 | undefined = anchor("leftFoot");
  if (!hip || !knee || !ankle) return 0;
  const thigh: number = AutoMovieEngineVector3.length(
    AutoMovieEngineVector3.subtract(knee, hip),
  );
  const shank: number = AutoMovieEngineVector3.length(
    AutoMovieEngineVector3.subtract(ankle, knee),
  );
  return (
    thigh +
    shank -
    Math.sqrt(
      thigh * thigh + shank * shank + 2 * thigh * shank * Math.cos(KNEE),
    )
  );
}

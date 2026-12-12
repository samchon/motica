import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineGravity,
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMotionChain,
  AutoMovieEngineMotionGroundFit,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineMotionSecondary,
  AutoMovieEngineMotionStride,
  AutoMovieEngineMotionVehicle,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieArticulatedRig,
  IAutoMovieEffector,
  IAutoMovieEntity,
  IAutoMovieGaitTable,
  IAutoMovieLinkBody,
  IAutoMovieMotionChain,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionLegged,
  IAutoMovieMotionPose,
  IAutoMovieMotionStride,
  IAutoMovieMotionTrajectory,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieSecondaryChain,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import type { ILeggedRefusal } from "../ILeggedRefusal";

import { ORIGIN } from "../../reference-frames/ORIGIN";
import { type ILeggedArticulationKey } from "../leggedArticulation-operations/ILeggedArticulationKey";
import { type LeggedArticulationGuide } from "../leggedArticulation-operations/LeggedArticulationGuide";
import { STRAIGHT } from "../leggedArticulation-operations/STRAIGHT";
import { prepareAdvance } from "../leggedArticulation-operations/prepareAdvance";
import { prepareLeggedArticulation } from "../leggedArticulation-operations/prepareLeggedArticulation";
import { prepareLeggedArticulationClosure } from "../leggedArticulation-operations/prepareLeggedArticulationClosure";
import { prepareLeggedArticulationProjection } from "../leggedArticulation-operations/prepareLeggedArticulationProjection";
import { prepareLeggedReachAdjustment } from "../leggedArticulation-operations/prepareLeggedReachAdjustment";
import { readLeggedArticulationSide } from "../leggedArticulation-operations/readLeggedArticulationSide";
import { leggedRange } from "../leggedRange";
import { type ILeggedSwingFoldBound } from "../leggedSwingFold-operations/ILeggedSwingFoldBound";
import { bindLeggedSwingFold } from "../leggedSwingFold-operations/bindLeggedSwingFold";
import { prepareLeggedFoldedSwing } from "../leggedSwingFold-operations/prepareLeggedFoldedSwing";
import { readLeggedTableGait } from "../leggedTable-operations/readLeggedTableGait";
import { readLeggedTableLead } from "../leggedTable-operations/readLeggedTableLead";
import { readLeggedTableRange } from "../leggedTable-operations/readLeggedTableRange";
import { wrapLeggedTablePhase } from "../leggedTable-operations/wrapLeggedTablePhase";
import type { ILeggedFittedArticulationGoal } from "../leggedFittedArticulation-operations/ILeggedFittedArticulationGoal";
import { prepareLeggedFittedArticulation } from "../prepareLeggedFittedArticulation";
import { readLeggedAttitudeDegrees } from "../leggedFittedArticulation-operations/readLeggedAttitudeDegrees";
import { prepareLeggedGround } from "../prepareLeggedGround";
import { refuseLeggedPosture } from "../refuseLeggedPosture";
import type { ILeggedPoseArticulationKey } from "./ILeggedPoseArticulationKey";
import type { ILeggedPoseArticulationPlan } from "./ILeggedPoseArticulationPlan";
import type { ILeggedPoseCarried } from "./ILeggedPoseCarried";
import type { ILeggedPoseCarriedBody } from "./ILeggedPoseCarriedBody";
import type { ILeggedPoseGait } from "./ILeggedPoseGait";
import type { ILeggedPoseGoal } from "./ILeggedPoseGoal";
import type { ILeggedPoseLimb } from "./ILeggedPoseLimb";
import type { ILeggedPoseProps } from "./ILeggedPoseProps";
import type { ILeggedPoseSwingKey } from "./ILeggedPoseSwingKey";
import type { ILeggedPoseSwingKeys } from "./ILeggedPoseSwingKeys";
import type { ILeggedPoseTail } from "./ILeggedPoseTail";
import { LEGGED_POSE_SOFTEN } from "./LEGGED_POSE_SOFTEN";
import { LEGGED_POSE_SOLVER } from "./LEGGED_POSE_SOLVER";
import { LEGGED_POSE_SWING_KEYS } from "./LEGGED_POSE_SWING_KEYS";
import { LEGGED_POSE_TAIL_DAMPING } from "./LEGGED_POSE_TAIL_DAMPING";

/**
 * Plans an entity's pose along its footfall plan and trajectory.
 *
 * Refuses an entity the engine does not admit, a limb without an effector or
 * stance, and a foot path the leg cannot reach.
 */
export function planLeggedPose<
  Gait extends string,
  Effector extends string,
  Link extends string,
>(
  props: ILeggedPoseProps<Gait, Effector, Link>,
): IAutoMovieMotionEntityPlan<Link> | ILeggedRefusal {
  const { reading, footfalls, trajectory, entity, prepared, neck, ground } = props;
  function boneOf(
    link: Link,
  ): IAutoMovieArticulatedRig.IBone<Link> | undefined {
    return entity.rig.bones.find(
      (bone: IAutoMovieArticulatedRig.IBone<Link>): boolean =>
        bone.bone === link,
    );
  }
  if (neck !== undefined && boneOf(neck)?.joint.type !== "spherical")
    return refuseLeggedPosture(
      "neck",
      neck,
      "name a spherical neck link of the rig",
      "the rig has no such spherical joint",
    );
  const rest: IAutoMovieEntity.IPosed<Link, string> = prepared.pose({
    root: ORIGIN,
    links: {},
    travels: {},
  });
  const from: number = trajectory.knots[0]!;
  const ending: number = trajectory.knots[trajectory.knots.length - 1]!;
  const moving: boolean = trajectory.at(ending).speed > 0;
  // The plan runs until the last foot in the air lands after a trajectory that
  // stops; a trajectory that ends moving ends the plan with it, its feet in the
  // air swinging toward the landings past it (`leggedStances`).
  let last: number = ending;
  for (const stance of footfalls.stances) {
    if (!moving) last = Math.max(last, stance.start);
  }

  // The feet's carrier: the trajectory, run on past the end of a trajectory that
  // ends moving at its end velocity along its end heading, where a foot in
  // the air at the end is planted (Cheetah-Software c71c5a1,
  // ConvexMPCLocomotion.cpp, MIT, places a foothold by the body's velocity
  // over the remaining swing).
  const closing: IAutoMovieMotionTrajectory.IState = trajectory.at(ending);
  function carrier(t: number): IAutoMovieTransform {
    if (!moving || t <= ending) return trajectory.at(t).placement;
    const ahead: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      closing.placement.rotation,
      {
        x: 0,
        y: 0,
        z: (closing.reverse ? -1 : 1) * closing.speed * (t - ending),
      },
    );
    return {
      ...closing.placement,
      translation: AutoMovieEngineVector3.add(
        closing.placement.translation,
        ahead,
      ),
    };
  }

  const limbs: ILeggedPoseLimb<Link>[] = [];
  for (const limb of reading.table.limbs) {
    const effector: IAutoMovieEffector<Link> | undefined =
      entity.effectors.find(
        (candidate: IAutoMovieEffector<Link>): boolean =>
          candidate.id === limb.effector,
      );
    if (effector === undefined)
      return refuseLeggedPosture(
        "entity.effectors",
        limb.effector,
        "give the entity an effector of each limb's id",
        "the entity has no effector for this limb of the table",
      );
    const chain: IAutoMovieMotionChain.ILink[] = [];
    for (const link of effector.chain) {
      const bone: IAutoMovieArticulatedRig.IBone<Link> = boneOf(link)!;
      if (bone.joint.type !== "spherical")
        return refuseLeggedPosture(
          "entity.rig",
          link,
          "give each link of a limb's chain a spherical joint",
          `the ${limb.effector} chain's ${link} turns on a ${bone.joint.type} joint`,
        );
      chain.push({
        link,
        rest: {
          position: bone.rest.translation,
          rotation: bone.rest.rotation,
        },
        axes: bone.joint.axes,
        limit: bone.joint.limit,
      });
    }
    const parent: Link | null = boneOf(effector.chain[0]!)?.parent ?? null;
    if (parent === null)
      return refuseLeggedPosture(
        "entity.rig",
        effector.chain[0],
        "hang each limb's chain from a link of the body",
        `the ${limb.effector} chain has no parent link to hang from`,
      );
    const sole: IAutoMovieVector3 = rest.effectors[effector.id]!.position;
    const own: IAutoMovieMotionLegged.IStance<Effector>[] =
      footfalls.stances.filter(
        (stance: IAutoMovieMotionLegged.IStance<Effector>): boolean =>
          stance.effector === limb.effector,
      );
    const n: number = effector.chain.length;
    // The leg's straight reach from its first joint to its tip's joint:
    // the offsets of every link after the first.
    const length: number = chain
      .slice(1)
      .reduce(
        (sum: number, link: IAutoMovieMotionChain.ILink): number =>
          sum + AutoMovieEngineVector3.length(link.rest.position),
        0,
      );
    const range: IAutoMovieMotionStride.IRange | undefined = leggedRange({
      joint: rest.links[effector.chain[0]!].position,
      tip: rest.links[effector.chain[n - 1]!].position,
      sole,
      reach: LEGGED_POSE_SOFTEN * length,
    });
    const placed: IAutoMovieMotionStride.IResult = AutoMovieEngineMotionStride.preparePlace({
      carrier,
      mount: { x: sole.x, y: 0, z: sole.z },
      stances: own.map(
        (
          stance: IAutoMovieMotionLegged.IStance<Effector>,
        ): IAutoMovieMotionStride.IWindow => ({
          start: stance.start,
          end: stance.end,
        }),
      ),
      lift: 0,
      ...(ground === undefined ? {} : { ground }),
      ...(range === undefined ? {} : { range }),
      start: from,
      end: last,
    });
    if (!placed.success)
      return refuseLeggedPosture(
        "trajectory",
        limb.effector,
        "plan a trajectory the feet can be planted along",
        placed.errors[0]!.reason,
        null,
        placed.errors,
      );
    const stride = placed.value;
    let orientation: ILeggedPoseLimb<Link>["orientation"];
    try {
      orientation = prepareLeggedGround(
        ground,
        stride.stances,
        rest.links[effector.link].rotation,
        effector.contact.rotation,
      );
    } catch (error) {
      return refuseLeggedPosture(
        "ground.normal",
        limb.effector,
        "give finite upward normals at the hoof's plants",
        error instanceof Error ? error.message : String(error),
      );
    }
    let fold: ILeggedSwingFoldBound | null = null;
    if (effector.swingFold !== undefined) {
      fold = bindLeggedSwingFold(chain, effector.swingFold);
      if (
        fold === null ||
        effector.chain.some((link: Link): boolean => {
          const joint = boneOf(link)!.joint;
          return (
            joint.type === "spherical" && (joint.locked?.length ?? 0) > 0
          );
        })
      )
        return refuseLeggedPosture(
          "entity.effectors.swingFold",
          effector.id,
          "name a fold on such a chain, or leave it to the sole's path",
          "the fold needs the next-to-last link, with a flexion axis whose declared range holds the rest, of a chain of four or five unlocked spherical joints",
        );
    }
    // The two-link closure turns each link about all three axes, as an
    // unlocked spherical joint does whatever range it declares.
    const exact: boolean =
      chain.length >= 3 &&
      effector.chain.every((link: Link): boolean => {
        const joint = boneOf(link)!.joint;
        return joint.type === "spherical" && (joint.locked?.length ?? 0) === 0;
      });
    limbs.push({
      length,
      reach: LEGGED_POSE_SOFTEN * length,
      exact,
      // The rest bend also disambiguates the two branches of a three-link
      // leg with a locked axis. Its projected tip still needs verification.
      side: exact || chain.length === 3 ? readLeggedArticulationSide(chain) : null,
      effector,
      pair: limb.pair,
      chain,
      advances: chain.map(
        (link: IAutoMovieMotionChain.ILink): ReturnType<typeof prepareAdvance> =>
          prepareAdvance(link.rest),
      ),
      parent,
      point: effector.contact.position,
      reacher: AutoMovieEngineMotionChain.prepareReach({
        chain,
        point: effector.contact.position,
        solver: LEGGED_POSE_SOLVER,
      }),
      orientation,
      fold,
      sole: { x: sole.x, y: sole.y, z: sole.z },
      stride,
      strides: own.map(
        (stance: IAutoMovieMotionLegged.IStance<Effector>): number =>
          Math.max(0, stance.stride),
      ),
      // The fetlock's and the carpus's or hock's heights at rest: the
      // origins of the tip link and the one before it.
      fetlock: rest.links[effector.chain[n - 1]!].position.y,
      carpus:
        n >= 2
          ? rest.links[effector.chain[n - 2]!].position.y
          : rest.links[effector.chain[n - 1]!].position.y,
    });
  }
  // The links the limbs' chains drive; a link two chains share is listed
  // twice, which no membership read below tells from once.
  const limbLinks: readonly Link[] = limbs.flatMap(
    (limb: ILeggedPoseLimb<Link>): readonly Link[] => limb.effector.chain,
  );
  if (neck !== undefined && limbLinks.includes(neck))
    return refuseLeggedPosture(
      "neck",
      neck,
      "name a spherical link outside the limb chains",
      "the neck joint is already driven by a planted limb",
    );
  function sharesAncestor(
    link: Link,
    candidates: readonly Link[],
  ): boolean {
    for (
      let ancestor: Link | null = link;
      ancestor !== null;
      ancestor = boneOf(ancestor)!.parent
    )
      if (candidates.includes(ancestor)) return true;
    return false;
  }

  // The tail: the named link and the links that hang from it one after
  // another, each a segment from its joint to the next joint, the last to
  // its far end, twice its centre of mass out for a uniform rod. Each joint
  // swings at the pendulum frequency `sqrt(3 g / 2 L)` of the uniform rod it
  // carries, its own segment and every segment beyond it, so a one-link tail
  // swings as the whole rod and a chain curls toward its tip.
  let tailed: ILeggedPoseTail<Link> | null = null;
  if (props.tail !== undefined) {
    const bones: IAutoMovieArticulatedRig.IBone<Link>[] = [];
    const project: ((rotation: IAutoMovieQuaternion) => IAutoMovieQuaternion)[] = [];
    let link: Link | null = props.tail;
    while (link !== null) {
      const bone: IAutoMovieArticulatedRig.IBone<Link> | undefined =
        boneOf(link);
      if (
        bone?.joint.type !== "spherical" ||
        bone.parent === null ||
        (bone.joint.locked?.length ?? 0) > 0
      )
        return refuseLeggedPosture(
          "tail",
          props.tail,
          "name an unlocked spherical link that hangs from the body, with unlocked spherical links below it",
          `the rig has no unlocked spherical link ${link} hanging from another`,
        );
      bones.push(bone);
      project.push(AutoMovieEngineMotionChain.prepareProjectRotation(bone.joint.limit, bone.joint.axes));
      const children: readonly IAutoMovieArticulatedRig.IBone<Link>[] =
        entity.rig.bones.filter(
          (child: IAutoMovieArticulatedRig.IBone<Link>): boolean =>
            child.parent === bone.bone,
        );
      if (children.length > 1)
        return refuseLeggedPosture(
          "tail",
          props.tail,
          "name a tail whose links hang one from another without a fork",
          `the tail link ${bone.bone} carries ${children.length} links`,
        );
      link = children[0]?.bone ?? null;
    }
    const selected: readonly Link[] = bones.map(
      (bone: IAutoMovieArticulatedRig.IBone<Link>): Link => bone.bone,
    );
    if (
      (neck !== undefined && selected.includes(neck)) ||
      sharesAncestor(props.tail, limbLinks) ||
      limbs.some((limb: ILeggedPoseLimb<Link>): boolean =>
        sharesAncestor(limb.parent, selected),
      )
    )
      return refuseLeggedPosture(
        "tail",
        props.tail,
        "name a separate spherical tail branch",
        "the tail also moves a planted limb, hangs from one, or is the neck",
      );
    const last: IAutoMovieArticulatedRig.IBone<Link> = bones[bones.length - 1]!;
    const centre: IAutoMovieVector3 | null =
      entity.bodies.find(
        (body: IAutoMovieLinkBody<Link>): boolean => body.link === last.bone,
      )?.body.centerOfMass ?? null;
    const end: IAutoMovieVector3 | null =
      centre === null ? null : AutoMovieEngineVector3.scale(centre, 2);
    if (end === null || AutoMovieEngineVector3.length(end) === 0)
      return refuseLeggedPosture(
        "tail",
        props.tail,
        `give the tail's last link ${last.bone} a body whose centre of mass lies along it`,
        "the tail's last link has no body centre away from its joint to measure its length by",
      );
    // Each segment's far end in its own link's frame: the next joint, or the
    // last link's far end.
    const reaches: readonly IAutoMovieVector3[] = bones.map(
      (_bone: IAutoMovieArticulatedRig.IBone<Link>, i: number): IAutoMovieVector3 =>
        i + 1 < bones.length ? bones[i + 1]!.rest.translation : end,
    );
    if (
      reaches.some(
        (reach: IAutoMovieVector3): boolean =>
          AutoMovieEngineVector3.length(reach) === 0,
      )
    )
      return refuseLeggedPosture(
        "tail",
        props.tail,
        "put each tail link's joint away from the next",
        "a tail link's joint lies on the next, a segment of no length",
      );
    const rests: IAutoMovieQuaternion[] = [];
    const tips: IAutoMovieVector3[] = [];
    let joint: IAutoMovieVector3 = bones[0]!.rest.translation;
    let turn: IAutoMovieQuaternion = bones[0]!.rest.rotation;
    let rested: IAutoMovieQuaternion = AutoMovieEngineQuaternion.identity();
    bones.forEach(
      (bone: IAutoMovieArticulatedRig.IBone<Link>, i: number): void => {
        if (i !== 0) {
          turn = AutoMovieEngineQuaternion.multiply(turn, bone.rest.rotation);
          rested = AutoMovieEngineQuaternion.multiply(
            rested,
            bone.rest.rotation,
          );
        }
        rests.push(rested);
        joint = AutoMovieEngineVector3.add(
          joint,
          AutoMovieEngineQuaternion.rotateVector(turn, reaches[i]!),
        );
        tips.push(joint);
      },
    );
    // The rod each joint carries, from it to the tail's far end.
    const carries: number[] = new Array<number>(bones.length);
    for (let i = bones.length - 1, beyond = 0; i >= 0; --i) {
      beyond += AutoMovieEngineVector3.length(reaches[i]!);
      carries[i] = beyond;
    }
    tailed = {
      links: selected,
      parent: bones[0]!.parent!,
      root: bones[0]!.rest.translation,
      rests,
      tips,
      project,
      frequencies: carries.map(
        (length: number): number =>
          Math.sqrt((3 * AutoMovieEngineGravity.STANDARD) / (2 * length)) /
          (2 * Math.PI),
      ),
    };
  }
  const tail: ILeggedPoseTail<Link> | null = tailed;
  const contacts: IAutoMovieVector3[] = limbs.map(
    (limb: ILeggedPoseLimb<Link>): IAutoMovieVector3 => limb.sole,
  );
  // The nod's axis, the model's lateral axis in the neck link's own frame.
  const nodAxis: IAutoMovieVector3 | null =
    neck === undefined
      ? null
      : AutoMovieEngineQuaternion.rotateVector(
          AutoMovieEngineQuaternion.inverse(rest.links[neck].rotation),
          { x: 1, y: 0, z: 0 },
        );
  const nodded: ReturnType<
    typeof AutoMovieEngineQuaternion.prepareAxisAngle
  > | null =
    nodAxis === null
      ? null
      : AutoMovieEngineQuaternion.prepareAxisAngle(nodAxis);
  // Into a turn the body rolls about its long axis on the ground toward the
  // inside, by the steady-turn balance of its speed and curvature.
  const leaned: {
    angle: ReturnType<typeof AutoMovieEngineMotionVehicle.prepareLean>;
    roll: ReturnType<typeof AutoMovieEngineQuaternion.prepareAxisAngle>;
  } | null = props.lean
    ? {
        angle: AutoMovieEngineMotionVehicle.prepareLean(undefined),
        roll: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 }),
      }
    : null;
  // The body fitted to the ground over its feet.
  const fitted: ReturnType<
    typeof AutoMovieEngineMotionGroundFit.preparePlacement
  > | null =
    ground === undefined
      ? null
      : AutoMovieEngineMotionGroundFit.preparePlacement({ contacts, ground });
  const { share: jerk }: ReturnType<
    typeof AutoMovieEngineMotionSampling.prepareMinimumJerk
  > = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const base: IAutoMovieQuaternion[][] = limbs.map(
    (limb: ILeggedPoseLimb<Link>): IAutoMovieQuaternion[] =>
      limb.chain.map((): IAutoMovieQuaternion =>
        AutoMovieEngineQuaternion.identity(),
      ),
  );
  // Include explicitly cued gaits that lie outside the table's speed order.
  // Each stride's gait, the strides of one gait sharing it.
  const gaits: ILeggedPoseGait[] = [];
  for (const [place, stride] of footfalls.strides.entries()) {
    const first: number = footfalls.strides.findIndex(
      (other: IAutoMovieMotionLegged.IStride<Gait, Effector>): boolean =>
        other.gait === stride.gait,
    );
    if (first < place) {
      gaits[place] = gaits[first]!;
      continue;
    }
    const gait: IAutoMovieGaitTable.IGait<Effector, string> = readLeggedTableGait(
      reading,
      stride.gait,
    );
    const beats: number = readLeggedTableLead(reading, stride.gait) ? 1 : 2;
    gaits[place] = {
      minimum: readLeggedTableRange(reading, stride.gait).minimum ?? 0,
      bob: gait.bob,
      bobRate: 2 * Math.PI * beats,
      nodHalf: gait.nod.range / 2,
      nodTiming: gait.nod.timing,
      rises: limbs.map((limb: ILeggedPoseLimb<Link>): number => rise(limb, gait)),
      fold: gait.fold,
    };
  }
  const fore: Record<IAutoMovieMotionLegged.Lead, number> | null =
    reading.quadruped
      ? {
          left: reading.table.limbs.findIndex(
            (limb: IAutoMovieGaitTable.ILimb<Effector, string>): boolean =>
              limb.pair === "fore" && limb.side === "left",
          ),
          right: reading.table.limbs.findIndex(
            (limb: IAutoMovieGaitTable.ILimb<Effector, string>): boolean =>
              limb.pair === "fore" && limb.side === "right",
          ),
        }
      : null;

  // Each stride's head pitch by the phase of its clock, read against that
  // stride's published footfalls.
  const nods: ((phase: number) => number)[] | null =
    nodded === null
      ? null
      : footfalls.strides.map(
          (
            stride: IAutoMovieMotionLegged.IStride<Gait, Effector>,
            place: number,
          ): ((phase: number) => number) => {
            const gait: ILeggedPoseGait = gaits[place]!;
            let reference: number = 0;
            if (gait.nodTiming === "support")
              reference = stride.footfalls[0]!.duty;
            else if (gait.nodTiming !== "bob")
              reference =
                stride.footfalls[fore?.[stride.lead] ?? 0]!.touchdown;
            return AutoMovieEngineMotionStride.prepareHeadPitch(
              gait.nodTiming,
              gait.nodHalf,
              reference,
            );
          },
        );

  // The index of the stride in progress at a time: the last that has
  // started, the first before any has.
  const strideBy: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      footfalls.strides.length,
      (index: number): number => footfalls.strides[index]!.start,
    );
  function during(t: number): number {
    return Math.max(0, strideBy(t) - 1);
  }
  // The share of a gait's motion the speed calls for: 1 at its slowest.
  function going(minimum: number, speed: number): number {
    return minimum > 0 ? Math.min(1, speed / minimum) : 1;
  }
  // A swing's apex above the line between its plants, metres.
  function rise(
    limb: ILeggedPoseLimb<Link>,
    gait: IAutoMovieGaitTable.IGait<Effector, string>,
  ): number {
    const elevation: number | undefined = gait.elevation?.[limb.pair];
    return elevation === undefined
      ? gait.lift[limb.pair] * props.withers
      : limb.fetlock + elevation * (limb.carpus - limb.fetlock) - limb.sole.y;
  }

  // A swing keeps the gait of the stance the foot left.
  function swingOf(limb: ILeggedPoseLimb<Link>, stance: number): ILeggedPoseGait {
    const left: number = limb.stride.stances[stance]?.index ?? 0;
    const index: number = Math.min(
      limb.strides[left] ?? 0,
      footfalls.strides.length - 1,
    );
    return gaits[index]!;
  }

  // The links a carriage is read at: each limb's first joint (the height
  // cap) and the link it hangs from (its reach), and the tail's parent (its
  // anchor) and its root link (the carriage of the whole chain, whose links
  // keep their rests below it). Only these and their
  // ancestors are posed (`IAutoMovieEntity.IPrepared.links`), each to the
  // frame the whole pose gives it, as ozz's local-to-model job converts
  // only the joints asked for.
  const verifyPath: boolean[] = limbs.map(
    (limb: ILeggedPoseLimb<Link>): boolean => limb.chain.length > 1 &&
      (!limb.exact || limb.side === null || limb.chain.some(({ limit }) => limit.type !== "free")),
  );
  const carriedLinks: readonly Link[] = [...new Set<Link>([
    ...limbs.flatMap((limb: ILeggedPoseLimb<Link>): Link[] => [
      limb.chain[0]!.link as Link,
      limb.parent,
    ]),
    ...(tail === null ? [] : [tail.parent, tail.links[0]!]),
  ])];
  const carriedAt:
    | ((
        pose: IAutoMovieMotionPose<Link>,
      ) => Readonly<Partial<Record<Link, IAutoMovieRigidTransform>>>)
    | undefined = prepared.links?.(carriedLinks);
  function carriedFrames(
    pose: IAutoMovieMotionPose<Link>,
  ): Readonly<Partial<Record<Link, IAutoMovieRigidTransform>>> {
    return carriedAt === undefined
      ? prepared.pose(pose).links
      : carriedAt(pose);
  }

  // The body at a second without its limbs and tail posed: its root, its
  // neck's nod and the feet's goals, the height capped by the legs.
  function carried(t: number): ILeggedPoseCarried<Link> {
    const state: IAutoMovieMotionTrajectory.IState = trajectory.at(t);
    const index: number = during(t);
    const gait: ILeggedPoseGait = gaits[index]!;
    const share: number = going(gait.minimum, state.speed);
    const phase: number = wrapLeggedTablePhase(footfalls.cycle.turns(t));
    const sink: number =
      ((share * gait.bob * props.withers) / 2) *
      (1 - Math.cos(gait.bobRate * phase));

    let placement: IAutoMovieTransform = state.placement;
    if (fitted !== null) {
      const fit: ReturnType<typeof fitted> = fitted(placement);
      if (fit.success) placement = fit.value.placement;
    }
    if (leaned !== null)
      placement = {
        ...placement,
        rotation: AutoMovieEngineQuaternion.normalize(
          AutoMovieEngineQuaternion.multiply(
            placement.rotation,
            leaned.roll(
              -leaned.angle({
                speed: state.speed,
                curvature: state.curvature,
              }),
            ),
          ),
        ),
      };
    const root: IAutoMovieRigidTransform = {
      position: {
        x: placement.translation.x,
        y: placement.translation.y - sink,
        z: placement.translation.z,
      },
      rotation: placement.rotation,
    };
    const links: Partial<Record<Link, IAutoMovieQuaternion>> = {};
    if (neck !== undefined && nodded !== null && nods !== null)
      links[neck] = nodded(share * nods[index]!(phase));
    // Each foot's target and its sole's attitude.
    const goals: ILeggedPoseGoal[] = limbs.map(
      (limb: ILeggedPoseLimb<Link>, k: number): ILeggedPoseGoal => {
        const foot: IAutoMovieMotionStride.IFoot = limb.stride.sample(t);
        let target: IAutoMovieVector3 = foot.position;
        if (!foot.planted) {
          const swing: ILeggedPoseGait = swingOf(limb, foot.stance);
          target = {
            x: target.x,
            y:
              target.y +
              going(swing.minimum, state.speed) *
                swing.rises[k]! *
                Math.sin(Math.PI * foot.swing),
            z: target.z,
          };
        }
        const rotation: IAutoMovieQuaternion = limb.orientation(foot);
        return {
          foot,
          target,
          rotation,
          // The tip's joint, where the sole held at its attitude puts it.
          tip: AutoMovieEngineVector3.subtract(
            target,
            AutoMovieEngineQuaternion.rotateVector(rotation, limb.point),
          ),
        };
      },
    );
    const body: ILeggedPoseCarriedBody<Link> = {
      links: carriedFrames({ root, links: { ...links }, travels: {} }),
      translated: false,
    };
    // The legs cap the body's height: it sinks as far as the farthest tip
    // needs to lie within its leg's soft reach of the leg's first joint, so
    // no leg is laid flat and every reach keeps its sole's attitude.
    let drop: number = 0;
    limbs.forEach((limb: ILeggedPoseLimb<Link>, k: number): void => {
      const joint: IAutoMovieVector3 =
        body.links[limb.chain[0]!.link as Link]!.position;
      const tip: IAutoMovieVector3 = goals[k]!.tip;
      const across: number = Math.hypot(joint.x - tip.x, joint.z - tip.z);
      const above: number = joint.y - tip.y;
      const needed: number =
        across >= limb.reach
          ? above
          : above - Math.sqrt(limb.reach * limb.reach - across * across);
      if (needed > drop) drop = needed;
    });
    if (drop > 0) {
      const y: number = root.position.y - drop;
      const shift: number = y - root.position.y;
      root.position = { ...root.position, y };
      // A world Y translation moves every freshly read frame by the same amount.
      for (const link of carriedLinks) {
        const frame: IAutoMovieRigidTransform = body.links[link]!;
        frame.position = { ...frame.position, y: frame.position.y + shift };
      }
      body.translated = true;
    }
    return { root, links, body, goals, speed: state.speed };
  }

  function reach(
    context: ILeggedPoseCarried<Link>,
    k: number,
  ): readonly IAutoMovieQuaternion[] {
    const limb: ILeggedPoseLimb<Link> = limbs[k]!;
    const goal: ILeggedPoseGoal = context.goals[k]!;
    const parent: IAutoMovieRigidTransform = context.body.links[limb.parent]!;
    const reached: IAutoMovieMotionChain.IReachResult = limb.reacher({
      base: base[k]!,
      parent,
      target: goal.target,
      rotation: goal.rotation,
    });
    return finish(limb, parent, reached, goal);
  }

  // Each contact key inherits the chord on its stance side.
  function stanceRates(
    stances: readonly IAutoMovieMotionStride.IStance[],
  ): ReadonlyMap<number, ILeggedPoseArticulationKey["rate"]> {
    const rates: Map<number, ILeggedPoseArticulationKey["rate"]> = new Map();
    for (const stance of stances) {
      rates.set(stance.end, "before");
      rates.set(stance.start, "after");
    }
    return rates;
  }

  // FABRIK stops within its tolerance of the foot. On an unlocked chain of three
  // links or more, close that miss by the two-link closed form (Ozz
  // Animation's IKTwoBoneJob), bent toward the joint FABRIK placed between
  // the two links, then turn the tip back onto the sole's attitude. The pair
  // is the hip and stifle or the shoulder and elbow, carrying FABRIK's hock
  // or carpus rigidly, else the two links before the tip. A pair with no bend
  // plane, or a target beyond its span, leaves FABRIK's posture.
  function finish(
    limb: ILeggedPoseLimb<Link>,
    parent: IAutoMovieRigidTransform,
    reached: IAutoMovieMotionChain.IReachResult,
    goal: ILeggedPoseGoal,
  ): readonly IAutoMovieQuaternion[] {
    // A three-link key can try the same analytic pair even with a locked
    // axis. It remains on the verified path below, where the actual rig
    // projects the key and measures the resulting sole before admission.
    if (!limb.exact && limb.chain.length !== 3) return reached.rotations;
    const chain: readonly IAutoMovieMotionChain.ILink[] = limb.chain;
    const turned: readonly IAutoMovieQuaternion[] = reached.rotations;
    const n: number = chain.length;
    // Each link's world frame up to the one before the tip.
    const frames: IAutoMovieRigidTransform[] = [];
    let frame: IAutoMovieRigidTransform = parent;
    for (let j: number = 0; j < n - 1; ++j) {
      frame = limb.advances[j]!(frame, turned[j]!);
      frames.push(frame);
    }
    for (const i of n >= 4 ? [n - 4, n - 3] : [n - 3]) {
      const root: IAutoMovieVector3 = frames[i]!.position;
      const middle: IAutoMovieVector3 = frames[i + 1]!.position;
      const line: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        goal.tip,
        root,
      );
      const side: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        middle,
        root,
      );
      const squared: number = AutoMovieEngineVector3.dot(line, line);
      if (
        squared === 0 ||
        AutoMovieEngineVector3.length(
          AutoMovieEngineVector3.subtract(
            side,
            AutoMovieEngineVector3.scale(
              line,
              AutoMovieEngineVector3.dot(side, line) / squared,
            ),
          ),
        ) <=
          STRAIGHT * AutoMovieEngineVector3.length(side)
      )
        continue;
      // The tip's joint in the second link's frame, carried by the links
      // after it as FABRIK turned them.
      let point: IAutoMovieVector3 = chain[n - 1]!.rest.position;
      for (let j: number = n - 2; j > i + 1; --j)
        point = AutoMovieEngineVector3.add(
          chain[j]!.rest.position,
          AutoMovieEngineQuaternion.rotateVector(
            AutoMovieEngineQuaternion.multiply(
              chain[j]!.rest.rotation,
              turned[j]!,
            ),
            point,
          ),
        );
      const base: IAutoMovieRigidTransform =
        i === 0 ? parent : frames[i - 1]!;
      // The pair's point is the tip's joint as FABRIK turned the links after
      // it, a value of this read.
      const pair: IAutoMovieMotionChain.IReachResult =
        AutoMovieEngineMotionChain.prepareReach({
          chain: [chain[i]!, chain[i + 1]!],
          point,
          solver: { type: "twoBone" },
        })({
          base: [turned[i]!, turned[i + 1]!],
          parent: base,
          target: goal.tip,
          pole: middle,
        });
      // Out of the pair's span the closed form leaves the posture as it was.
      const distance: number = Math.sqrt(squared);
      if (
        pair.span === undefined ||
        distance > pair.span.far ||
        distance < pair.span.near
      )
        continue;
      const rotations: IAutoMovieQuaternion[] = [...turned];
      rotations[i] = pair.rotations[0]!;
      rotations[i + 1] = pair.rotations[1]!;
      let bent: IAutoMovieRigidTransform = base;
      for (let j: number = i; j < n - 1; ++j)
        bent = limb.advances[j]!(bent, rotations[j]!);
      rotations[n - 1] = AutoMovieEngineQuaternion.normalize(
        AutoMovieEngineQuaternion.multiply(
          AutoMovieEngineQuaternion.inverse(
            AutoMovieEngineQuaternion.multiply(
              bent.rotation,
              chain[n - 1]!.rest.rotation,
            ),
          ),
          goal.rotation,
        ),
      );
      return rotations;
    }
    return turned;
  }

  // Each leg's articulation by key time, after towr's phase nodes: the reach
  // solves the leg only at its touchdowns, lift-offs and swing quarters, and a
  // sample reads the prepared polynomials between them and closes the foot
  // in closed form (`leggedArticulation`). Shared times carry the body once;
  // on supplied ground each key time fits the body there, as a sample at
  // that second does. Other multi-link chains are fitted separately below.
  function prepareArticulations(): (LeggedArticulationGuide | null)[] {
    const plans: (ILeggedPoseArticulationPlan | null)[] = limbs.map(
      (limb: ILeggedPoseLimb<Link>): ILeggedPoseArticulationPlan | null => {
        if (limb.side === null) return null;
        const stances: readonly IAutoMovieMotionStride.IStance[] =
          limb.stride.stances;
        // Each swing's interior keys, at its eighths, with the share of the
        // gait's fold each carries: a minimum-jerk rise to the apex and back.
        const swings: ILeggedPoseSwingKeys[] = [];
        for (const [index, stance] of stances.entries()) {
          const land: number = stances[index + 1]?.start ?? Infinity;
          if (
            stance.end === Infinity ||
            land === Infinity ||
            land <= stance.end ||
            stance.end >= last ||
            land <= from
          )
            continue;
          const duration: number = land - stance.end;
          const instants: number[] = LEGGED_POSE_SWING_KEYS.map(
            (ratio: number): number => stance.end + duration * ratio,
          ).filter((time: number): boolean => time > from && time < last);
          // Each truncated end is itself a swing key, at its true phase.
          if (from > stance.end) instants.unshift(from);
          if (last < land && last !== from) instants.push(last);
          swings.push({
            stance: index,
            peak: Math.max(from, Math.min(last, stance.end + duration / 2)),
            keys: instants.map((time: number): ILeggedPoseSwingKey => {
              const u: number = (time - stance.end) / duration;
              return { time, ratio: jerk(2 * Math.min(u, 1 - u)) };
            }),
          });
        }
        const rates: ReadonlyMap<number, ILeggedPoseArticulationKey["rate"]> =
          stanceRates(stances);
        const times: Set<number> = new Set([from, last]);
        for (const swing of swings)
          for (const key of swing.keys) times.add(key.time);
        for (const time of rates.keys())
          if (time >= from && time <= last) times.add(time);
        const keys: ILeggedPoseArticulationKey[] = [...times]
          .sort((a: number, b: number): number => a - b)
          .map(
            (time: number): ILeggedPoseArticulationKey => ({
              time,
              rate: rates.get(time) ?? "both",
            }),
          );
        return { keys, swings };
      },
    );
    return plans.map(
      (plan: ILeggedPoseArticulationPlan | null, k: number): LeggedArticulationGuide | null => {
        if (plan === null) return null;
        const limb: ILeggedPoseLimb<Link> = limbs[k]!;
        const side: IAutoMovieVector3 = limb.side!;
        const { keys, swings }: ILeggedPoseArticulationPlan = plan;
        const solved: (readonly IAutoMovieQuaternion[])[] = keys.map(
          ({ time }: ILeggedPoseArticulationKey): readonly IAutoMovieQuaternion[] =>
            reach(carriedKey(time), k),
        );
        // The fold shapes each swing key, so a stance's keys and rates never
        // see it.
        const fold: ILeggedSwingFoldBound | null = limb.fold;
        if (fold !== null) {
          const folded: ReturnType<typeof prepareLeggedFoldedSwing> =
            prepareLeggedFoldedSwing(fold, limb.chain);
          const keyAt: (t: number) => number =
            AutoMovieEngineKeyframeSearch.prepareFirstAtOrAfter(
              keys.length,
              (index: number): number => keys[index]!.time,
            );
          swings.forEach(
            (swing: ILeggedPoseSwingKeys): void => {
              const gait: ILeggedPoseGait = swingOf(limb, swing.stance);
              const peak: number =
                going(gait.minimum, carriedKey(swing.peak).speed) *
                gait.fold[limb.pair];
              if (peak === 0) return;
              for (const key of swing.keys) {
                const at: number = keyAt(key.time);
                if (keys[at]!.rate !== "both") continue;
                const context: ILeggedPoseCarried<Link> = carriedKey(key.time);
                const goal: ILeggedPoseGoal = context.goals[k]!;
                solved[at] = folded(
                  context.body.links[limb.parent]!,
                  solved[at]!,
                  goal.tip,
                  goal.rotation,
                  peak * key.ratio,
                  side,
                );
              }
            },
          );
        }
        return prepareLeggedArticulation(
          keys.map(
            (key: ILeggedPoseArticulationKey, at: number): ILeggedArticulationKey => ({
              time: key.time,
              rotations: solved[at]!,
              rate: key.rate,
            }),
          ),
        );
      },
    );
  }
  // A key or a preparation witness shared by different limbs carries the
  // body once. The pose reader does not keep this table.
  const rows: Map<number, ILeggedPoseCarried<Link>> = new Map();
  function carriedKey(t: number): ILeggedPoseCarried<Link> {
    let row: ILeggedPoseCarried<Link> | undefined = rows.get(t);
    if (row === undefined) {
      row = carried(t);
      rows.set(t, row);
    }
    return row;
  }
  const articulations: (LeggedArticulationGuide | null)[] =
    prepareArticulations();
  const closers: (ReturnType<typeof prepareLeggedArticulationClosure> | null)[] =
    limbs.map((limb: ILeggedPoseLimb<Link>, k: number) =>
      articulations[k] === null || limb.side === null
        ? null
        : prepareLeggedArticulationClosure(limb.chain, limb.side),
    );

  if (verifyPath.some(Boolean)) {
    const times: number[] = [...new Set([
      from,
      last,
      ...trajectory.knots,
      ...footfalls.strides.map((stride) => stride.start),
      ...limbs.flatMap((limb) =>
        limb.stride.stances.flatMap(({ start, end }, index, stances) => {
          const land: number = stances[index + 1]?.start ?? Infinity;
          return end < land && land !== Infinity
            ? [start, end, Math.max(from, Math.min(last, end + (land - end) / 2))]
            : [start, end];
        }),
      ),
    ])].filter((time) => time >= from && time <= last).sort((a, b) => a - b);
    for (const [k, limb] of limbs.entries()) {
      if (!verifyPath[k]) continue;
      const guide: LeggedArticulationGuide | null = articulations[k]!;
      const close: ReturnType<typeof prepareLeggedArticulationClosure> | null = closers[k]!;
      const project: ReturnType<typeof prepareLeggedArticulationProjection> =
        prepareLeggedArticulationProjection(limb.chain);
      const adjust: ReturnType<typeof prepareLeggedReachAdjustment> =
        prepareLeggedReachAdjustment(limb.chain, limb.point);
      function hold(turns: readonly IAutoMovieQuaternion[]): IAutoMovieQuaternion[] {
        return turns.map((turn: IAutoMovieQuaternion, j: number): IAutoMovieQuaternion => project[j]!(turn));
      }
      const tipLink: Link = limb.effector.link;
      // The tip from its parent's frame for an exact carriage, and the full read
      // of the tip for a capped one, both bound once for the limb.
      const fromParent: ReturnType<NonNullable<typeof prepared.prepareSphericalPath>> | undefined =
        prepared.prepareSphericalPath?.(limb.parent, limb.effector.chain);
      const display: (pose: IAutoMovieMotionPose<Link>) => Readonly<Partial<Record<Link, IAutoMovieRigidTransform>>> =
        prepared.links?.([tipLink]) ??
        ((pose: IAutoMovieMotionPose<Link>) => prepared.pose(pose).links);
      function readSole(
        t: number,
        rotations: readonly IAutoMovieQuaternion[],
      ): IAutoMovieRigidTransform {
        const { root, links, body }: ILeggedPoseCarried<Link> = carriedKey(t);
        const held: readonly IAutoMovieQuaternion[] = close === null ? hold(rotations) : rotations;
        let tip: IAutoMovieRigidTransform | undefined;
        // A capped carriage approximates the recomposed world positions.
        // Only a frame from the ordinary read is exact enough to lend here.
        if (!body.translated)
          tip = fromParent?.(body.links[limb.parent]!, held);
        if (tip === undefined) {
          const driven: Partial<Record<Link, IAutoMovieQuaternion>> = { ...links };
          for (const [j, link] of limb.effector.chain.entries())
            driven[link] = held[j]!;
          tip = display({ root, links: driven, travels: {} })[tipLink]!;
        }
        return {
          position: AutoMovieEngineVector3.add(
            tip.position,
            AutoMovieEngineQuaternion.rotateVector(tip.rotation, limb.point),
          ),
          rotation: tip.rotation,
        };
      }
      const fitted: ReturnType<typeof prepareLeggedFittedArticulation> = prepareLeggedFittedArticulation({
        times,
        rates: stanceRates(limb.stride.stances),
        fit: (t: number): readonly IAutoMovieQuaternion[] => {
          const row: ILeggedPoseCarried<Link> = carriedKey(t);
          // Test the closed form against the admitted FK. A binding limit
          // can make that shape infeasible without making the contact itself
          // unreachable. Only key preparation then asks for another fit.
          const goal: ILeggedPoseGoal = row.goals[k]!;
          const parent: IAutoMovieRigidTransform = row.body.links[limb.parent]!;
          const seed: readonly IAutoMovieQuaternion[] = guide === null || close === null ? reach(row, k) : guide(t);
          const candidate: readonly IAutoMovieQuaternion[] = close === null ? seed : close(parent, seed, goal.tip, goal.rotation);
          const shown: IAutoMovieRigidTransform = readSole(t, candidate);
          const { RIGID, SITE_ATTITUDE }: typeof AutoMovieEngineFilmTolerance = AutoMovieEngineFilmTolerance;
          if (AutoMovieEngineVector3.distance(shown.position, goal.target) <= RIGID &&
              readLeggedAttitudeDegrees(shown.rotation, goal.rotation) <= SITE_ATTITUDE)
            return seed;
          return adjust(parent, { position: goal.target, rotation: goal.rotation }, candidate);
        },
        goal: (t: number): ILeggedFittedArticulationGoal => {
          const goal: ILeggedPoseGoal = carriedKey(t).goals[k]!;
          return { ...goal, planted: goal.foot.planted };
        },
        // Reapply the same two-link closure that playback uses. A curve
        // through solved joint rotations alone does not pin a planted sole.
        sample(t: number, rotations: readonly IAutoMovieQuaternion[]): IAutoMovieRigidTransform {
          if (close === null) return readSole(t, rotations);
          const row: ILeggedPoseCarried<Link> = carriedKey(t);
          const goal: ILeggedPoseGoal = row.goals[k]!;
          return readSole(t, close(row.body.links[limb.parent]!, rotations, goal.tip, goal.rotation));
        },
      });
      if (!fitted.success)
        return refuseLeggedPosture(
          "entity.effectors",
          limb.effector.id,
          "Give a reachable foot path and compatible joint limits.",
          fitted.errors[0]!.reason,
          null,
          fitted.errors,
        );
      articulations[k] = close === null
        ? (time: number): readonly IAutoMovieQuaternion[] => hold(fitted.value(time))
        : fitted.value;
    }
  }

  // Prepare the tail's whole response before a caller samples the plan.
  // The same carriage supplies its knot frames and the frame at a sample.
  function prepareTail(): IAutoMovieSecondaryChain.IResult | null {
    if (tail === null) return null;
    const chained: IAutoMovieSecondaryChain.IResult =
      AutoMovieEngineMotionSecondary.prepare({
        root: tail.root,
        joints: tail.tips.map(
          (tip: IAutoMovieVector3, i: number): IAutoMovieSecondaryChain.IJoint => ({
            tip,
            frequency: tail.frequencies[i]!,
            damping: LEGGED_POSE_TAIL_DAMPING,
            gravity: 0,
            radius: 0,
          }),
        ),
        anchor: (t: number): IAutoMovieTransform =>
          tailAnchor(carried(t).body.links[tail.parent]!),
        start: from,
        end: last,
      });
    return chained;
  }
  const response: IAutoMovieSecondaryChain.IResult | null = prepareTail();
  if (response?.success === false)
    return refuseLeggedPosture(
      "tail", props.tail, response.errors[0]!.fix, response.errors[0]!.reason, null, response.errors,
    );
  const secondary: IAutoMovieSecondaryChain.IPrepared | null = response?.value ?? null;

  function tailAnchor(frame: IAutoMovieRigidTransform): IAutoMovieTransform {
    return {
      translation: frame.position,
      rotation: frame.rotation,
      scale: { x: 1, y: 1, z: 1 },
    };
  }

  function pose(requested: number): IAutoMovieMotionPose<Link> {
    const t: number = Math.min(last, Math.max(from, requested));
    const context: ILeggedPoseCarried<Link> = carried(t);
    const { root, links, body, goals }: ILeggedPoseCarried<Link> = context;
    limbs.forEach((limb: ILeggedPoseLimb<Link>, k: number): void => {
      const articulated: LeggedArticulationGuide | null =
        articulations[k]!;
      const closed: ReturnType<
        typeof prepareLeggedArticulationClosure
      > | null = closers[k]!;
      const goal: ILeggedPoseGoal = goals[k]!;
      const rotations: readonly IAutoMovieQuaternion[] =
        articulated === null
          ? reach(context, k)
          : closed === null
            ? articulated(t)
            : closed(
                body.links[limb.parent]!,
                articulated(t),
                goal.tip,
                goal.rotation,
              );
      limb.chain.forEach(
        (link: IAutoMovieMotionChain.ILink, j: number): void => {
          links[link.link as Link] = rotations[j]!;
        },
      );
    });
    if (tail !== null && secondary !== null) {
      // Each segment's swing is a world turn of its rigid carriage, applied
      // after the swing the segment before it already shows; as the link's
      // own joint it is the turn between the two swings seen in the link's
      // carried frame.
      const root: IAutoMovieQuaternion = body.links[tail.links[0]!]!.rotation;
      const segments: readonly IAutoMovieSecondaryChain.ISegment[] =
        secondary.sample(t, tailAnchor(body.links[tail.parent]!)).segments;
      let shown: IAutoMovieQuaternion = AutoMovieEngineQuaternion.identity();
      tail.links.forEach((link: Link, i: number): void => {
        const carriage: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
          root,
          tail.rests[i]!,
        );
        const swing: IAutoMovieQuaternion = segments[i]!.swing;
        const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(carriage);
        const requested: IAutoMovieQuaternion = AutoMovieEngineQuaternion.normalize(
          AutoMovieEngineQuaternion.multiply(
            inverse,
            AutoMovieEngineQuaternion.multiply(
              AutoMovieEngineQuaternion.multiply(
                AutoMovieEngineQuaternion.inverse(shown),
                swing,
              ),
              carriage,
            ),
          ),
        );
        const admitted: IAutoMovieQuaternion = tail.project[i]!(requested);
        links[link] = admitted;
        // The next joint starts from the turn its parent actually reached.
        shown = admitted === requested
          ? swing
          : AutoMovieEngineQuaternion.multiply(
              shown,
              AutoMovieEngineQuaternion.multiply(
                AutoMovieEngineQuaternion.multiply(carriage, admitted),
                inverse,
              ),
            );
      });
    }
    return { root, links, travels: {} };
  }

  return {
    entity,
    start: from,
    end: last,
    pose,
    rate: (): null => null,
    cycles: [footfalls.cycle],
    instants: [
      ...trajectory.instants.map(
        (
          instant: IAutoMovieMotionTrajectory.IPlanInstant,
        ): IAutoMovieMotionEntityPlan.IInstant => ({
          name: instant.label,
          time: instant.time,
        }),
      ),
      ...footfalls.instants,
    ].sort(
      (
        a: IAutoMovieMotionEntityPlan.IInstant,
        b: IAutoMovieMotionEntityPlan.IInstant,
      ): number => a.time - b.time,
    ),
  };
}

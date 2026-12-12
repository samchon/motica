import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineRomTolerance,
} from "@automovie/engine";
import type {
  AutoMovieGripKind,
  AutoMovieHumanoidBone,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGrasp,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import { prepareHumanBendSearchStrainOf } from "../bend-search/prepareHumanBendSearchStrainOf";
import { HUMAN_BEND_STRAIN_UNMADE } from "../bend-strain/HUMAN_BEND_STRAIN_UNMADE";
import { HUMAN_ARM_TRAJECTORY_TOLERANCE } from "../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import type { IHumanPoseBones } from "../body-kinematics/IHumanPoseBones";
import { prepareHumanGraspSearch } from "../body-kinematics/prepareHumanGraspSearch";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { humanContactFreedom } from "../contact-freedom/humanContactFreedom";
import { prepareHumanGraspTargetModel } from "../grasp-target/HumanGraspTarget";
import { STRIKING_ROLL_LIMITS } from "../striking-held/STRIKING_ROLL_LIMITS";
import { GRASP_USE_TILTS } from "./GRASP_USE_TILTS";
import { GRASP_USE_TURNS } from "./GRASP_USE_TURNS";
import type { IHumanGraspFrame } from "./IHumanGraspFrame";
import type { IHumanGripCandidatesFamily } from "./IHumanGripCandidatesFamily";
import type { IHumanGripChoiceChosen } from "./IHumanGripChoiceChosen";
import type { IHumanGripChoiceProps } from "./IHumanGripChoiceProps";
import { prepareGraspUse } from "./prepareGraspUse";
import { prepareGraspUseGeometry } from "./prepareGraspUseGeometry";
import { prepareHumanGraspHandTurns } from "./prepareHumanGraspHandTurns";
import { prepareHumanGraspReachAround } from "./prepareHumanGraspReachAround";
import { prepareHumanGripCandidatesOf } from "./prepareHumanGripCandidatesOf";
import { prepareHumanGripPalmClear } from "./prepareHumanGripPalmClear";
import { selectGripClosingWrist } from "./selectGripClosingWrist";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The grasp a grip takes an affordance by: among the grasps its shape admits,
 * the one the arm reaches best from the posture the act enters with
 * (`humanGraspReachable`: the arm's fit error over the grasp and its keys,
 * the grasps ranked by reachability as Miller et al. 2003 rank a part's
 * symmetric grasps), each admitted only where its closure ends clear of the
 * part (Miller and Allen 2004). The keys are the later fixed placements the
 * prop rides to in the hand (`rides`) and any use's presentation.
 *
 * The grasps tried: without a use, the turns about the wrapped axis its
 * symmetry allows and, for a round part in a power grip, the tilts to the
 * palm's diagonal (`AutoMovieMotionHumanGripCandidates`); with a use, every
 * turn and the oblique tilts a use may need (`HumanGraspUse.AROUND`,
 * `OBLIQUE`), each also judged holding the tool presented on its use's line
 * (`HumanGraspUse.prepare`); a straight bar (a declared `length`) from its
 * declared end, and end for end only where none of that end's grasps is
 * admitted or, carried on to later placements, where the carry leaves the
 * hand's turn unmade (Li and Sastry 1988). A grasp the arm holds only
 * nearly is taken by the hand the arm shows for it.
 *
 * @returns The grasp or an `affordance` finding on `use` when no grasp holds it.
 */
export function prepareHumanGripChoice(
  context: IAutoMovieMotionHumanActionContext,
  props: IHumanGripChoiceProps,
): IAutoMovieResult<IHumanGripChoiceChosen, IAutoMovieMotionError, null> {
  const { body } = context;
  const { side } = props;
  const closure: number = context.offset + props.time;
  const bound: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, props.prop, props.time);
  if (!bound.success) return bound;
  const reader: ReturnType<typeof context.prop> = bound.value;
  const affordances: typeof reader.prop.affordances = reader.prop.affordances;
  const affordance: IAutoMovieAffordance | undefined = affordances?.find(
    (a: IAutoMovieAffordance): boolean => a.id === props.site,
  );
  const admitted: ReturnType<typeof prepareHumanGraspTargetModel> = prepareHumanGraspTargetModel(reader.prop, affordance ?? props.site, closure);
  if (!admitted.success) return admitted;
  const frame: IAutoMovieRigidTransform = reader.frame(closure);
  const target: IAutoMovieMotionHumanGrasp.ITarget = admitted.value.at(frame);
  const grip: AutoMovieGripKind = props.grip ?? target.grip;
  const family: IHumanGripCandidatesFamily = prepareHumanGripCandidatesOf(
    body,
    {
      target,
      side,
      grip,
      symmetry: affordance?.symmetry ?? "none",
      // A straight bar is taken from its declared end, the other end searched
      // only where none of the first is admitted.
      ...(affordance?.length === undefined
        ? {}
        : { length: affordance.length }),
    },
  );
  const turns: readonly number[] =
    props.use === undefined ? family.turns : GRASP_USE_TURNS;
  const tilts: readonly number[] =
    props.use === undefined ? family.tilts : GRASP_USE_TILTS;
  const around: (turn: number) => IHumanGraspFrame =
    prepareHumanGraspReachAround(target);
  const wristAt: (
    turn: number,
    tilt: number,
  ) => IAutoMovieMotionHumanHand.IWrist = prepareHumanGraspHandTurns(
    body,
    side,
    target,
  );
  // A footwear heel-counter pinch whose palm enters the wall it pinches is
  // taken with its palm moved onto the wall's surface
  // (`prepareHumanGripPalmClear`) and its wrist fixed: the footwear reach lays
  // that grasp from its prepared opening posture, whereas ranking an unbraced
  // entry would pick an approach unrelated to the pinch. Other precision grips
  // remain in the reachability search below so an unreachable declared wrist is
  // not forced fixed on a standing base.
  if (
    props.use === undefined &&
    grip === "precision" &&
    target.grip === "precision" &&
    (affordance?.symmetry ?? "none") === "none" &&
    (props.site === "heelLeft" || props.site === "heelRight") &&
    affordances?.some(({ id, kind }) => id === "wear" && kind === "socket")
  ) {
    const declaredWrist: IAutoMovieMotionHumanHand.IWrist = wristAt(0, 0);
    const peek: ReturnType<ReturnType<typeof prepareHumanGripPalmClear>> = prepareHumanGripPalmClear(body, side, target)(declaredWrist, closure);
    if (!peek.success) return peek;
    const clearWrist: IAutoMovieMotionHumanHand.IWrist = peek.value;
    if (clearWrist !== declaredWrist)
      return { ...admitted, value: { ...chosen(clearWrist, target), fixedWrist: true } };
  }
  const posture: IAutoMovieMotionHumanPosture = props.posture ?? context.entry.posture;
  const bend: IAutoMovieVector3 = AutoMovieMotionHumanBend.prepareHang(
    body,
    side,
  )(posture);
  const use: typeof props.use = props.use;
  const request: Parameters<typeof prepareGraspUse>[0] | undefined = use === undefined
    ? undefined : { context, prop: props.prop, handle: props.site, side, use };
  const geometry: ReturnType<typeof prepareGraspUseGeometry> | undefined = request === undefined
    ? undefined : prepareGraspUseGeometry(request, frame);
  if (geometry?.success === false) return admitted.warnings === undefined ? geometry
    : { ...geometry, warnings: [...admitted.warnings, ...(geometry.warnings ?? [])] };
  const material: NonNullable<NonNullable<typeof geometry>["value"]> | undefined = geometry?.value;
  const prepareUse: (() => ReturnType<typeof prepareGraspUse>) | undefined =
    request === undefined || material === undefined
      ? undefined
      : () => prepareGraspUse(request, material);
  const required: IAutoMovieMotionHumanGrasp.IReachableRequired | undefined =
    prepareUse === undefined
      ? undefined
      : {
          bound: 1,
          measure: (
            keys: readonly IAutoMovieMotionHumanGrasp.IKeyReading[],
          ): number =>
            keys.reduce(
              (
                worst: number,
                { judged, bound }: IAutoMovieMotionHumanGrasp.IKeyReading,
              ): number =>
                Number.isNaN(judged)
                  ? worst
                  : Math.max(
                      worst,
                      judged /
                        (bound === Infinity ? STRIKING_ROLL_LIMITS.MISS : bound),
                    ),
              0,
            ),
        };
  const search: ReturnType<ReturnType<typeof prepareHumanGraspSearch>> =
    prepareHumanGraspSearch(body, side, true)(posture, bend);
  const rides: readonly IAutoMovieRigidTransform[] = props.rides ?? [];
  // Each later placement the prop rides to, as the frame its wrist is placed in.
  const riders: readonly ((
    local: IAutoMovieRigidTransform,
  ) => IAutoMovieRigidTransform)[] = rides.map(
    AutoMovieEngineRigidTransform.prepareCompose,
  );
  const stroke:
    | ((
        wrist: IAutoMovieMotionHumanHand.IWrist,
        shown: IAutoMovieMotionHumanHand.IWrist,
      ) => Generator<IAutoMovieMotionHumanGrasp.IKey>)
    | undefined =
    rides.length === 0
      ? undefined
      : function* (
          wrist: IAutoMovieMotionHumanHand.IWrist,
          _shown: IAutoMovieMotionHumanHand.IWrist,
        ): Generator<IAutoMovieMotionHumanGrasp.IKey> {
          // The prop rides the asked wrist rigidly to each later placement,
          // as an attached body rides its link (MoveIt `AttachedBody`): the
          // same grasp must hold the hand there too.
          for (const ride of riders) {
            const carried: IAutoMovieRigidTransform = ride({
              position: wrist.point,
              rotation: wrist.rotation,
            });
            yield {
              posture,
              wrist: { point: carried.position, rotation: carried.rotation },
              bend,
            };
          }
        };
  const closes: (wrist: IAutoMovieMotionHumanHand.IWrist) => boolean = (
    wrist: IAutoMovieMotionHumanHand.IWrist,
  ): boolean => family.closed(wrist) !== null;
  const rank: (
    tried: readonly number[],
    turned: readonly number[],
  ) => IAutoMovieMotionHumanGrasp.IReach = (
    tried: readonly number[],
    turned: readonly number[],
  ): IAutoMovieMotionHumanGrasp.IReach => {
    if (prepareUse === undefined)
      return search(wristAt, tried, stroke, turned, required, closes);
    const { use: _ready, ...reach } = search(
      wristAt,
      tried,
      undefined,
      turned,
      required,
      closes,
      {
        ...(stroke === undefined ? {} : { before: stroke }),
        use: { read: undefined, prepare: prepareUse },
      },
    );
    return reach;
  };
  // Without a use, the grasp as declared is taken where the arm holds it, and
  // every later placement it rides to, to the planner's own tolerances (a
  // millimetre, and the angle a joint is resolved to), and the family is
  // searched only where it does not: the declared grip first, as a pick-up
  // takes it, every turn and tilt fitted only for a grip the wrist cannot
  // hold as declared.
  const tolerance: number =
    HUMAN_ARM_TRAJECTORY_TOLERANCE + AutoMovieEngineRomTolerance;
  const declared: IAutoMovieMotionHumanGrasp.IReach | undefined =
    prepareUse === undefined ? rank([0], [0]) : undefined;
  const held: boolean =
    declared !== undefined &&
    declared.miss <= tolerance &&
    closes(declared.wrist);
  const reached: IAutoMovieMotionHumanGrasp.IReach =
    prepareUse === undefined && rides.length > 0 && family.other.length > 0
      ? carried()
      : own().reach;
  // The grasp chosen without a carry.
  function own(): IFound {
    return (held ? { reach: declared!, other: false } : nearest()) ?? widened();
  }
  // A straight bar carried on to later placements is judged by the task it
  // must serve, not by its approach alone (Li and Sastry 1988, "Task-oriented
  // optimal grasping by multifingered robot hands", IEEE J. Robot. Autom.
  // 4(1):32): the grasp chosen as without a carry is kept unless its carry
  // leaves the hand's turn unmade at a placement, the forearm and the wrist
  // unable to turn the hand there inside their ranges' reserve (the strain an
  // elbow is placed by, `AutoMovieMotionHumanBend.strainOf`, at least
  // `HUMAN_BEND_STRAIN_UNMADE`). Only then is the other end searched, as
  // GraspIt widens its search only when the ranked grasps fail, and taken
  // where its grasp holds and its carry strains the arm less.
  function carried(): IAutoMovieMotionHumanGrasp.IReach {
    const { reach, other }: IFound = own();
    if (other) return reach;
    const strained: (reach: IAutoMovieMotionHumanGrasp.IReach) => number =
      prepareStrained();
    const strain: number = strained(reach);
    if (strain < HUMAN_BEND_STRAIN_UNMADE) return reach;
    // One ranked search of the other end, its best taken only where it holds.
    const far: IAutoMovieMotionHumanGrasp.IReach = rank(family.other, turns);
    return far.miss <= tolerance && closes(far.wrist) && strained(far) < strain
      ? far
      : reach;
  }
  // The arm's strain over a grasp's carry: at each placement the prop rides
  // to, the arm fitted to the wrist it carries there, its elbow left to the
  // body, and the strain of its upper and lower arm.
  function prepareStrained(): (
    reach: IAutoMovieMotionHumanGrasp.IReach,
  ) => number {
    const left: boolean = side === "left";
    const requested: readonly AutoMovieHumanoidBone[] = left
      ? ["leftUpperArm", "leftLowerArm"]
      : ["rightUpperArm", "rightLowerArm"];
    const readArm: IHumanPoseBones = preparePoseBones(body, requested);
    const resolve: ReturnType<typeof prepareResolveHumanPosture> =
      prepareResolveHumanPosture(body, requested);
    const strainOf: ReturnType<typeof prepareHumanBendSearchStrainOf> =
      prepareHumanBendSearchStrainOf(body, side);
    const upper: number = left
      ? AutoMovieEngineBoneIndex.leftUpperArm
      : AutoMovieEngineBoneIndex.rightUpperArm;
    const lower: number = left
      ? AutoMovieEngineBoneIndex.leftLowerArm
      : AutoMovieEngineBoneIndex.rightLowerArm;
    return (reach: IAutoMovieMotionHumanGrasp.IReach): number => {
      let sum: number = 0;
      for (const ride of riders) {
        const placed: IAutoMovieRigidTransform = ride({
          position: reach.wrist.point,
          rotation: reach.wrist.rotation,
        });
        const strain:
          | ((
              upper: IAutoMovieQuaternion,
              lower: IAutoMovieQuaternion,
              lowerWorld: IAutoMovieQuaternion,
            ) => number)
          | null = strainOf === null ? null : strainOf(placed.rotation);
        if (strain === null) return 0;
        const goal: IAutoMovieMotionHumanPosture["limbs"]["leftArm"] = {
          point: placed.position,
          rotation: placed.rotation,
          bend,
          elbow: "strain",
        };
        const bones: IAutoMovieResolvedBones = readArm(
          resolve({
            ...posture,
            limbs: left
              ? { ...posture.limbs, leftArm: goal }
              : { ...posture.limbs, rightArm: goal },
          }).pose,
        );
        const below: IAutoMovieResolvedBone = bones[lower]!;
        sum += strain(
          bones[upper]!.localRotation,
          below.localRotation,
          below.worldRotation,
        );
      }
      return sum;
    };
  }
  // The family ranked by cost: a straight bar's declared end, and its other
  // end only where the first ranking's grasp is not admissible (its closure
  // ends inside the object, or the arm does not hold it to the tolerances the
  // declared grasp is held to), as GraspIt's planner widens its search only
  // when the ranked grasps fail (`src/EGPlanner/onLineGraspInterface.cpp`,
  // 83a6d4c). Then the grasp the arm holds is taken, else one whose closure
  // ends clear, else the one the arm misses least.
  function widened(): IFound {
    const first: IAutoMovieMotionHumanGrasp.IReach = rank(tilts, turns);
    if (props.use !== undefined || family.other.length === 0)
      return { reach: first, other: false };
    const firstClosed: boolean = closes(first.wrist);
    if (firstClosed && first.miss <= tolerance)
      return { reach: first, other: false };
    const second: IAutoMovieMotionHumanGrasp.IReach = rank(family.other, turns);
    const secondClosed: boolean = closes(second.wrist);
    return (secondClosed && second.miss <= tolerance) ||
      (secondClosed && !firstClosed) ||
      (secondClosed === firstClosed && second.miss < first.miss)
      ? { reach: second, other: true }
      : { reach: first, other: false };
  }
  // A grasp the later placements turn away from its declared one: the
  // candidates nearest the declared grasp first, the first whose closure ends
  // clear and whose arm holds the grasp and every placement to the same
  // tolerances taken, as GraspIt takes the first reachable grasp of its
  // ranked list (`src/EGPlanner/onLineGraspInterface.cpp`, 83a6d4c); a
  // straight bar's other end only after none of the declared end's holds.
  // The whole family is ranked by cost only when none holds.
  function nearest(): IFound | undefined {
    if (prepareUse !== undefined || rides.length === 0) return undefined;
    const near: IAutoMovieMotionHumanGrasp.IReach | undefined =
      nearestOf(tilts);
    if (near !== undefined) return { reach: near, other: false };
    const far: IAutoMovieMotionHumanGrasp.IReach | undefined = nearestOf(
      family.other,
    );
    return far === undefined ? undefined : { reach: far, other: true };
  }
  function nearestOf(
    tried: readonly number[],
  ): IAutoMovieMotionHumanGrasp.IReach | undefined {
    const order: ITurned[] = turns
      .flatMap((turn: number): ITurned[] =>
        tried.map((tilt: number): ITurned => ({ turn, tilt })),
      )
      .filter(({ turn, tilt }: ITurned): boolean => turn !== 0 || tilt !== 0)
      .sort(
        (a: ITurned, b: ITurned): number =>
          Math.abs(a.turn) +
          Math.abs(a.tilt) -
          (Math.abs(b.turn) + Math.abs(b.tilt)),
      );
    for (const { turn, tilt } of order) {
      if (!closes(wristAt(turn, tilt))) continue;
      const reach: IAutoMovieMotionHumanGrasp.IReach = search(
        wristAt,
        [tilt],
        stroke,
        [turn],
      );
      if (reach.miss <= tolerance) return reach;
    }
    return undefined;
  }
  if (
    required !== undefined &&
    props.use !== undefined &&
    required.measure(reached.keys) > required.bound
  )
    return { ...refuseHumanMotion({
      kind: "affordance",
      axis: "use",
      value: props.use.line,
      reason: `no grasp of ${props.prop}'s ${props.site} the arm reaches also holds it presented for its use`,
      fix: "grip another affordance, name another use line, or grip without use",
    }, closure), ...(admitted.warnings === undefined ? {} : { warnings: admitted.warnings }) };

  const wrist: IAutoMovieMotionHumanHand.IWrist = selectGripClosingWrist(
    reached.wrist,
    reached.shown,
    reached.keys[0]!.miss,
    tolerance,
    closes,
  );
  const selected: IHumanGripChoiceChosen = chosen(wrist, around(reached.turn));
  return geometry?.warnings === undefined ? { ...admitted, value: selected }
    : { ...admitted, value: selected, warnings: [...(admitted.warnings ?? []), ...geometry.warnings] };

  function chosen(
    wrist: IAutoMovieMotionHumanHand.IWrist,
    turned: IHumanGraspFrame,
  ): IHumanGripChoiceChosen {
    return {
      wrist,
      approach: turned.approach,
      grip,
      colliders: target.colliders,
      aperture: target.width,
      ...(affordance === undefined
        ? {}
        : {
            freedom: humanContactFreedom({
              body,
              side,
              affordance,
              grip,
              axis: turned.axis,
              hand: wrist.rotation,
            }),
          }),
    };
  }
}

/**
 * A grasp found, and whether it takes a straight bar by its other end.
 */
interface IFound {
  /**
   * The grasp.
   */
  reach: IAutoMovieMotionHumanGrasp.IReach;

  /**
   * Whether it is one of the other end's.
   */
  other: boolean;
}

/**
 * A candidate's turn and tilt, degrees.
 */
interface ITurned {
  /**
   * Its turn about the wrapped axis.
   */
  turn: number;

  /**
   * Its tilt about the approach.
   */
  tilt: number;
}

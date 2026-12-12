import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanGrasp,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPickUp,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import { prepareHumanGraspSearch } from "../body-kinematics/prepareHumanGraspSearch";
import { prepareCloseHumanGrip } from "../grasp-target/prepareCloseHumanGrip";
import { prepareHumanGraspHand } from "../grasp-target/prepareHumanGraspHand";
import { GRASP_USE_TILTS } from "../grasp/GRASP_USE_TILTS";
import { GRASP_USE_TURNS } from "../grasp/GRASP_USE_TURNS";
import { HUMAN_GRIP_PAD } from "../grasp/HUMAN_GRIP_PAD";
import { humanGripCandidatesTilts } from "../grasp/humanGripCandidatesTilts";
import { prepareGraspDemandGrip } from "../grasp/prepareGraspDemandGrip";
import { prepareGraspDemandKey } from "../grasp/prepareGraspDemandKey";
import { prepareGraspUse } from "../grasp/prepareGraspUse";
import { prepareGraspUseGeometry } from "../grasp/prepareGraspUseGeometry";
import {
  prepareHumanGraspPlacements,
} from "../grasp/prepareHumanGraspPlacements";
import { prepareHumanGraspReachAround } from "../grasp/prepareHumanGraspReachAround";
import { prepareOffset as humanHandPrepareOffset } from "../hand-placement/human-hand/prepareOffset";
import { STRIKING_ROLL_LIMITS } from "../striking-held/STRIKING_ROLL_LIMITS";
import type { IStance as IPickUpPostureStance } from "./pick-up-posture/IStance";
import { prepareReaches as pickUpPosturePrepareReaches } from "./pick-up-posture/prepareReaches";
import { TIPS as PICK_UP_SEARCH_DATA_TIPS } from "./pick-up-search-data/TIPS";
import type { ISearched as IPickUpSearchSearched } from "./pick-up-search/ISearched";
import { TURNS as PICK_UP_SEARCH_TURNS } from "./pick-up-search/TURNS";

/**
 * The grasp the arm reaches best from a stance's posture, the lifted pose and
 * any use's pose its keys (`humanGraspReachable`).
 * Parameter context: The pick up's context.
 * Parameter side: The reaching hand.
 * Parameter lift: How far the prop is lifted, metres.
 * Parameter authored: The grip as the prop declares it.
 * Parameter carried: World displacement accumulated before lifting a moving prop,
 * metres.
 * Parameter closure: The prop's world frame at moving grasp closure, or omitted for
 * ordinary pickup.
 * Returns: For the body the arm reaches from, the chosen grasp, the elbow hint
 * and the stance.
 */
export function preparePickUpSearch(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPickUp.IParams>,
  side: AutoMovieHumanSide,
  lift: number,
  authored: IAutoMovieMotionHumanGrasp.ITarget,
  carried?: IAutoMovieVector3,
  closure?: IAutoMovieRigidTransform,
): IAutoMovieResult<(
  stance: IPickUpPostureStance,
  previous?: IPickUpSearchSearched,
) => IPickUpSearchSearched, IAutoMovieMotionError, null> {
  const body: IAutoMovieMotionHumanBody = context.body;

  // Without a use, the hand takes the grip as the archetype declares it:
  // turned about the wrapped axis only as far as the grip is the same turned
  // (`IAutoMovieAffordance.symmetry`), and tilted only where a round handle
  // is taken in a power grip, whose handle lies diagonally across the palm
  // (`humanGripCandidatesTilts`).
  const handAt: ReturnType<typeof prepareHumanGraspHand> =
    prepareHumanGraspHand(body, side);
  const around: ReturnType<typeof prepareHumanGraspReachAround> =
    prepareHumanGraspReachAround(authored);
  function goal(turn: number): (tilt: number) => IAutoMovieMotionHumanHand.IWrist {
    const target = around(turn);
    return (tilt) => handAt(target, tilt);
  }
  const symmetry: NonNullable<IAutoMovieAffordance["symmetry"]> =
    context
      .prop(context.params.prop)
      .prop.affordances?.find(
        (a: IAutoMovieAffordance): boolean => a.id === context.params.handle,
      )?.symmetry ?? "none";
  const declared: readonly number[] = PICK_UP_SEARCH_TURNS[symmetry];
  const tilted: readonly number[] =
    symmetry === "round" && authored.grip === "power"
      ? humanGripCandidatesTilts(body, side)
      : [0];

  // The keys a grip must hold besides the grasp: the lifted pose, any
  // use's pose, and every pose the performer's next action on the prop
  // demands of it (`HumanGraspDemand`), asked from the body the pick up
  // ends in, its stance straightened back up.
  const demands: IAutoMovieMotionHumanActionContext.Demands | undefined =
    context.prepareDemands?.(context.params.prop, side);

  // What a grip must hold: every judged key within its own bound (the
  // demanding action's, or the held tool's for a use), measured as the
  // worst judgement's share of its bound; the grasp's and the lift's are
  // unjudged.
  const required: Parameters<
    ReturnType<ReturnType<typeof prepareHumanGraspSearch>>
  >[4] =
    context.params.use === undefined && demands === undefined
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
                Math.max(
                  worst,
                  judged / (bound === Infinity ? STRIKING_ROLL_LIMITS.MISS : bound),
                ),
              0,
            ),
        };

  // A use's presentation shares what no candidate wrist changes across every
  // candidate of this search (`HumanGraspUse.prepare`).
  const use: typeof context.params.use = context.params.use;
  const request: Parameters<typeof prepareGraspUse>[0] | undefined = use === undefined
    ? undefined : { context, prop: context.params.prop, handle: context.params.handle, side, use };
  const geometry: ReturnType<typeof prepareGraspUseGeometry> | undefined = request === undefined
    ? undefined : prepareGraspUseGeometry(request, closure);
  if (geometry?.success === false) return geometry;
  const material: NonNullable<NonNullable<typeof geometry>["value"]> | undefined = geometry?.value;
  const prepareUse: (() => ReturnType<typeof prepareGraspUse>) | undefined =
    request === undefined || material === undefined
      ? undefined
      : () => prepareGraspUse(request, material);
  const demanded: ReturnType<typeof prepareGraspDemandKey> =
    prepareGraspDemandKey(body, side);
  const reachesFrom: ReturnType<typeof pickUpPosturePrepareReaches> =
    pickUpPosturePrepareReaches(context, side);

  // A grip whose fingertips, open as the hand arrives, would pass under the
  // floor the feet stand on is no grip of a prop resting there: a grasp
  // planner rejects the grasps that collide with the object's support
  // (Miller and Allen 2004, IEEE Robot Autom Mag 11(4):110). A
  // ball on the floor is taken from above or the side, never under it.
  const floors: readonly number[] = context.entry.supports
    .filter(
      (s: IAutoMovieMotionHumanEntryState.ISupport): boolean =>
        (s.part === "leftFoot" || s.part === "rightFoot") &&
        s.support.kind === "ground",
    )
    .map((s: IAutoMovieMotionHumanEntryState.ISupport): number =>
      s.support.kind === "ground" ? (s.support.height ?? 0) : 0,
    );
  const tips: readonly IAutoMovieVector3[] = PICK_UP_SEARCH_DATA_TIPS.map(
    (surface: IAutoMovieMotionHumanHand.DigitSurface): IAutoMovieVector3 =>
      humanHandPrepareOffset(body, side, surface)().point,
  );
  const floor: number | undefined =
    floors.length === 0 ? undefined : Math.min(...floors);
  // A round handle's power grip, taken at any of its turns and tilts, must
  // close on the handle without its fingers passing into the object: a turn
  // that lays the hand's fingers into the box behind a carton's rail is no
  // grip of that rail (Miller and Allen 2004, the grasps that collide with
  // the object rejected). Read on the closure itself (`closeHumanGrip`),
  // every closing digit ending within the contact tolerance of the object.
  const wraps: boolean = tilted.length > 1;
  const close: ReturnType<typeof prepareCloseHumanGrip> | undefined = wraps
    ? prepareCloseHumanGrip(body, side, authored.grip)
    : undefined;
  function closes(wrist: IAutoMovieMotionHumanHand.IWrist): boolean {
    const gaps: ReturnType<ReturnType<typeof prepareCloseHumanGrip>>["gaps"] =
      close!(wrist, authored.colliders).gaps;
    return [
      gaps.Index,
      gaps.Middle,
      gaps.Ring,
      gaps.Little,
      gaps.Thumb,
    ].every(
      (gap: number | undefined): boolean =>
        gap === undefined || gap >= -HUMAN_GRIP_PAD,
    );
  }
  const hang: ReturnType<typeof AutoMovieMotionHumanBend.prepareHang> =
    AutoMovieMotionHumanBend.prepareHang(body, side);
  const searchFrom: ReturnType<typeof prepareHumanGraspSearch> =
    prepareHumanGraspSearch(body, side, true);
  function prepareExpanded(): ReturnType<typeof prepareHumanGraspPlacements> {
    return prepareHumanGraspPlacements(GRASP_USE_TURNS, GRASP_USE_TILTS, goal);
  }
  const entryPlacements: ReturnType<typeof prepareHumanGraspPlacements> =
    use === undefined
      ? prepareHumanGraspPlacements(declared, tilted, goal)
      : prepareExpanded();
  function value(stance: IPickUpPostureStance, previous?: IPickUpSearchSearched): IPickUpSearchSearched {
    const held: IAutoMovieMotionHumanPosture = stance.posture;

    // The same grip must still hold at the top of the lift, so the lifted
    // pose is a key of the choice.
    const bend: IAutoMovieVector3 = hang(held);
    const after: IAutoMovieMotionHumanPosture = stance.at(0);
    const gripOf: ReturnType<typeof prepareGraspDemandGrip> | undefined =
      demands === undefined
        ? undefined
        : prepareGraspDemandGrip(
            context,
            context.params.prop,
            side,
            after,
            closure,
          );

    // The keys of a candidate, built only as the search reaches them: the
    // lifted pose, any use's pose, then the next action's demands, whose
    // grip is read for this candidate alone.
    function* lifting(
      wrist: IAutoMovieMotionHumanHand.IWrist,
      shown: IAutoMovieMotionHumanHand.IWrist,
    ): Generator<IAutoMovieMotionHumanGrasp.IKey> {
      if (lift > 0)
        yield {
          posture: held,

          // Lifted, the complete position/rotation goal asks the hand to
          // keep the rotation it shows at the grasp, as the plan does.
          wrist: {
            point: {
              x: wrist.point.x + (carried?.x ?? 0),
              y: wrist.point.y + lift,
              z: wrist.point.z + (carried?.z ?? 0),
            },
            rotation: shown.rotation,
          },
          bend,
        };
    }
    function* demandedStroke(
      _wrist: IAutoMovieMotionHumanHand.IWrist,
      shown: IAutoMovieMotionHumanHand.IWrist,
    ): Generator<IAutoMovieMotionHumanGrasp.IKey> {
      if (demands !== undefined && gripOf !== undefined)
        for (const demand of demands(gripOf(shown))) yield demanded(demand);
    }

    // A grasp whose wrist lies beyond the straight arm is tried only when
    // every one does: the choice and the refusal below read the same reach,
    // so a grip a millimetre beyond it is never chosen over one within it for
    // a cheaper fit. Each turn and tilt is judged on its own; a turn kept
    // only while all its tilts were within reach fell back to every turn when
    // none kept all seven, and a glass across the body was refused a grip
    // 9 mm beyond the arm while others lay within it.
    const reachable: ReturnType<ReturnType<typeof prepareHumanGraspSearch>> =
      searchFrom(held, bend);
    const reaches: (wrist: IAutoMovieMotionHumanHand.IWrist) => boolean =
      reachesFrom(held);
    const admits: (wrist: IAutoMovieMotionHumanHand.IWrist) => boolean = (
      wrist: IAutoMovieMotionHumanHand.IWrist,
    ): boolean =>
      reaches(wrist) &&
      (floor === undefined ||
        tips.every(
          (tip: IAutoMovieVector3): boolean =>
            wrist.point.y +
              AutoMovieEngineQuaternion.rotateVector(wrist.rotation, tip).y >=
            floor,
        )) &&
      (!wraps || closes(wrist));
    function search(
      placements: ReturnType<typeof prepareHumanGraspPlacements>,
    ): ReturnType<typeof reachable> {
      return reachable(
        placements,
        [],
        demandedStroke,
        [],
        // A grasp that holds every judged key comes before any that does
        // not, whatever else each costs.
        required,
        admits,
        {
          before: lifting,
          ...(prepareUse === undefined
            ? {}
            : { use: { read: previous?.readUse, prepare: prepareUse } }),
        },
      );
    }

    // A use may need the far side of the handle, so it searches every turn
    // and tilt. A next action's demands are asked of the grip as declared
    // first, and the search widens only when no declared grip holds them.
    let expanded = previous?.expanded;
    let chosen: ReturnType<typeof reachable> = search(entryPlacements);
    if (
      use === undefined &&
      required !== undefined &&
      !(required.measure(chosen.keys) <= required.bound)
    ) {
      expanded ??= prepareExpanded();
      chosen = search(expanded);
    }
    const { use: readUse, ...reach } = chosen;
    return { chosen: reach, bend, stance, readUse, expanded };
  }
  return geometry?.warnings === undefined ? { success: true, value } : { success: true, value, warnings: geometry.warnings };
}

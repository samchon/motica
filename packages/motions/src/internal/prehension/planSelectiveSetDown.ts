import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMath,
  AutoMovieEngineMotionSampling,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanDigit,
  AutoMovieHumanLimb,
  AutoMovieHumanoidBone,
  IAutoMovieAffordance,
  IAutoMovieCurlChainUntilContact,
  IAutoMovieGeometryError,
  IAutoMovieHumanEffectorPointLimit,
  IAutoMovieHumanLimbGoal,
  IAutoMovieHumanLimbGoalAxisRange,
  IAutoMovieHumanLimbGoalAxisValues,
  IAutoMovieHumanLimbReference,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanResolveHumanPosture,
  IAutoMovieMotionHumanSelectiveSetDown,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalShapeBox,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { readPreparedHumanPlan } from "../action-preparation/readPreparedHumanPlan";
import { trajectoryArmGoal } from "../arm-placement/trajectoryArmGoal";
import { prepareHumanTimingAimed } from "../authored-motion-timing/prepareHumanTimingAimed";
import { HUMAN_ARM_TRAJECTORY_TOLERANCE } from "../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import { prepareHumanGripClearance } from "../body-kinematics/prepareHumanGripClearance";
import { prepareHumanGripPhalanges } from "../body-kinematics/prepareHumanGripPhalanges";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { readMotionHumanHeld } from "../compose/motionHumanHeld";
import { HUMAN_GRIP_PAD } from "../grasp/HUMAN_GRIP_PAD";
import type { IHumanGripPressed } from "../grasp/IHumanGripPressed";
import type { ISelectiveSetDownGrip } from "../grasp/ISelectiveSetDownGrip";
import type { ISelectiveSetDownGripMeasure } from "../grasp/ISelectiveSetDownGripMeasure";
import { SELECTIVE_SET_DOWN_CONTACT } from "../grasp/SELECTIVE_SET_DOWN_CONTACT";
import { mapHumanGripGeometryFinding } from "../grasp/mapHumanGripGeometryFinding";
import { prepareOpenHandPreshape } from "../grasp/prepareOpenHandPreshape";
import { prepareSelectiveSetDownGrip } from "../grasp/prepareSelectiveSetDownGrip";
import { prepareSelectiveSetDownGripMeasure } from "../grasp/prepareSelectiveSetDownGripMeasure";
import { HumanHandShape } from "../hand-kinematics/presets/HumanHandShape";
import { humanHeldGrip } from "../held-prop/humanHeldGrip";
import { humanHeldHold } from "../held-prop/humanHeldHold";
import { prepareHumanLegGoal } from "../limb-chain-placement/prepareHumanLegGoal";
import { HUMAN_MATERIAL_CONTACT_NORMAL } from "../material-contact/geometry/HUMAN_MATERIAL_CONTACT_NORMAL";
import type { IHumanMaterialContactFace } from "../material-contact/geometry/IHumanMaterialContactFace";
import { prepareHumanMaterialContactLocal } from "../material-contact/geometry/prepareHumanMaterialContactLocal";
import { prepareHumanMaterialContactPoint } from "../material-contact/geometry/prepareHumanMaterialContactPoint";
import { prepareHumanMaterialContactWorld } from "../material-contact/geometry/prepareHumanMaterialContactWorld";
import {
  prepareHumanMaterialContact,
} from "../material-contact/site/prepareHumanMaterialContact";
import { prepareHumanLimbReference } from "../mobility-aids/crutches/prepareHumanLimbReference";
import { prepareHumanWristAttachment } from "../object-grips/prepareHumanWristAttachment";
import { prepareHumanGripFingers } from "../partner-exchange/prepareHumanGripFingers";
import { turned as pickUpAdjustTurned } from "../pickup/pick-up-adjust/turned";
import type { IRaise as IPickUpLiftRaise } from "../pickup/pick-up-lift/IRaise";
import { prepare as pickUpLiftPrepare } from "../pickup/pick-up-lift/prepare";
import { raise as pickUpLiftRaise } from "../pickup/pick-up-lift/raise";
import type { IStance as IPickUpPostureStance } from "../pickup/pick-up-posture/IStance";
import { prepareHumanGripBones } from "../pickup/prepareHumanGripBones";
import { prepareHumanShapeBlend } from "../pose-shape-blend/prepareHumanShapeBlend";
import { SET_DOWN_HAND_OPEN_SECONDS } from "../put-down/SET_DOWN_HAND_OPEN_SECONDS";
import { PREHENSION_APPROACH } from "./PREHENSION_APPROACH";
import { preparePrehensionShape } from "./preparePrehensionShape";
import { preparePrehensionTransport } from "./preparePrehensionTransport";
import { readPrehensionAperture } from "./readPrehensionAperture";
import { readPrehensionCarryDuration } from "./readPrehensionCarryDuration";
import { readPrehensionDuration } from "./readPrehensionDuration";
import { readPrehensionPeak } from "./readPrehensionPeak";
import type { IHumanMotionFinding } from "../human-refusal-diagnostics/IHumanMotionFinding";
import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * Plan one hand's selective set-down: pinch the retained item, lift it and
 * move it from the fingertips into the palm, pinch the selected item with the
 * retained one stored there, land the selected item flush on the table mark
 * and open only the pinch (Exner 1992, "In-hand manipulation skills": finger-
 * to-palm translation, then translation with stabilization, the ulnar digits
 * keeping the stored item while the thumb and index work the other). Each
 * pinch is a reach to grasp and the placement a loaded transport, each laid
 * as the arm planner's own trajectory with the table an obstacle of every goal;
 * the pinches and the landing are taken only where their key poses clear the
 * table and the arm holds them. Each item keeps its own offset in the wrist,
 * carried by its own grip window, the retained item's moving in the hand
 * along the translation, and the displayed hand and items are checked against
 * every unowned solid along the played legs.
 */
export function planSelectiveSetDown(
  context: IAutoMovieMotionHumanActionContext,
  stage: IAutoMovieMotionHumanCustody.ISelectivePlacement,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> {
  const { body, entry, offset: start } = context;
  const warnings: IAutoMovieMotionError[] = [];
  function geometry(source: IAutoMovieGeometryError | IAutoMovieMotionError, at: number = start): IAutoMovieMotionError {
    if (source.domain === "motion") return source.location?.filmTime === undefined
      ? { ...source, location: { ...source.location, filmTime: at } }
      : source;
    return mapHumanGripGeometryFinding(source, at, context.subject);
  }
  function decline(axis: string, reason: string): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    const refused: ReturnType<typeof refuseHumanMotion> = refuseHumanMotion(selectiveFinding(axis, reason), start);
    return warnings.length === 0 ? refused : { ...refused, warnings };
  }
  // The load phase between contact and lift-off (Johansson and Westling 1984).
  const loading: number = AutoMovieMotionHumanDefaults.number(context, {
    key: "grip.load",
  }).value;
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const hand: typeof stage.hand = stage.hand;
  const otherHand: typeof hand = hand === "left" ? "right" : "left";
  if (entry.holds[hand] !== undefined)
    return decline(
      "hand",
      "start with the assigned performer and a free working hand",
    );
  if (
    stage.selected.prop === stage.retained.prop ||
    stage.selected.prop === stage.table.prop ||
    stage.retained.prop === stage.table.prop
  )
    return decline("items", "use two loose subjects and a separate fixed table");

  const selected: ReturnType<typeof item> = item(context, stage.selected);
  const retained: ReturnType<typeof item> = item(context, stage.retained);
  const surface: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, stage.table.prop);
  warnings.push(...(selected.warnings ?? []), ...(retained.warnings ?? []), ...(surface.warnings ?? []));
  if (!selected.success || !retained.success || !surface.success)
    return {
      success: false, value: null, warnings,
      errors: [
        ...(selected.success ? [] : selected.errors),
        ...(retained.success ? [] : retained.errors),
        ...(surface.success ? [] : surface.errors),
      ],
    };
  const chosen: ILoose = selected.value;
  const keeper: ILoose = retained.value;
  const table: IAutoMovieMotionHumanPropReader = surface.value;
  const opening: IAutoMovieResult<IHumanMaterialContactFace, IAutoMovieMotionError, IHumanMaterialContactFace | null> | undefined =
    table.prop.fixed === true &&
    table.prop.motion === undefined &&
    !articulated(table.prop)
      ? prepareHumanMaterialContact(table, stage.table.face)(start)?.opening()
      : undefined;
  warnings.push(...(opening?.warnings ?? []));
  if (opening?.success === false) return { ...opening, value: null, warnings };
  const face: IHumanMaterialContactFace | undefined = opening?.value;
  const tableShapes: readonly IAutoMoviePhysicalShape[] =
    table.snapshot?.(start).posed.shapes ?? table.prop.shapes ?? [];
  const tableFrame: IAutoMovieRigidTransform = table.frame(start);
  const mark: IAutoMovieVector3 = stage.table.mark;
  if (face === undefined || tableShapes.length === 0 || mark.y !== 0)
    return decline(
      "table",
      "name a fixed tabletop and a mark in its face plane",
    );
  // The checked face, bound before any reader: the hoisted functions below
  // see no narrowing, and the pinch screen lands items before the landing's
  // own section is reached.
  const tabletop: IHumanMaterialContactFace = face;
  const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    tabletop.frame.rotation,
    HUMAN_MATERIAL_CONTACT_NORMAL,
  );
  const level: number = AutoMovieEngineVector3.dot(
    tabletop.frame.position,
    normal,
  );
  const keeperGap: ReturnType<typeof preparePlaneGap> = preparePlaneGap(
    keeper.shape,
    normal,
    level,
  );
  const chosenGap: ReturnType<typeof preparePlaneGap> = preparePlaneGap(
    chosen.shape,
    normal,
    level,
  );
  if (
    !supported(chosen.shape, chosen.frame, face, chosenGap) ||
    !supported(keeper.shape, keeper.frame, face, keeperGap)
  )
    return decline(
      "table",
      "start each item on its own exposed face on the named table",
    );
  const itemDistance = AutoMovieEnginePhysics.preparePhysicalShapePairDistance(
    chosen.shape,
    keeper.shape,
  );
  if (
    itemDistance(chosen.frame, keeper.frame) <= SELECTIVE_SET_DOWN_CONTACT
  )
    return decline(
      "items",
      "leave independent material clearance between the loose items",
    );

  // The two-item grip: the selected item pinched by thumb and index while the
  // retained one is stored in the palm by the ulnar digits (`grip`), and the
  // retained item's own pinch before it is stored (`storing`, the same fit with
  // the items' roles swapped: its `selected` is the retained item's pinch).
  const both: ReturnType<typeof prepareSelectiveSetDownGrip> =
    prepareSelectiveSetDownGrip(body, hand, chosen.shape, keeper.shape);
  warnings.push(...(both.warnings ?? []).map((source) => geometry(source)));
  if (!both.success)
    return { success: false, value: null, errors: both.errors.map((source) => geometry(source)), warnings };
  if (both.value === undefined)
    return decline(
      "grip",
      "use items that fit an opposed pinch and a separate palm grip on this hand",
    );
  const swapped: ReturnType<typeof prepareSelectiveSetDownGrip> =
    prepareSelectiveSetDownGrip(body, hand, keeper.shape, chosen.shape);
  warnings.push(...(swapped.warnings ?? []).map((source) => geometry(source)));
  if (!swapped.success)
    return { success: false, value: null, errors: swapped.errors.map((source) => geometry(source)), warnings };
  if (swapped.value === undefined)
    return decline(
      "retained.grip",
      "use a retained item that fits an opposed pinch on this hand",
    );
  const grip: ISelectiveSetDownGrip = both.value;
  const storing: ISelectiveSetDownGrip = swapped.value;

  const wristName: "leftHand" | "rightHand" = `${hand}Hand`;
  const socket = body.surfaces.sockets[hand === "left"
    ? "gripLeft"
    : "gripRight"];
  const wristAt: ReturnType<typeof preparePoseBones> = preparePoseBones(body, [
    wristName,
    socket.bone,
  ]);
  const entryBones: ReturnType<typeof wristAt> = wristAt(entry.pose);
  const { wrist: home, displacement }: IAutoMovieMotionHumanCustody.IWristAttachment =
    prepareHumanWristAttachment(body, hand)(entryBones);
  const lift: number =
    2 *
      Math.max(
        chosen.shape.halfExtents.x,
        chosen.shape.halfExtents.y,
        chosen.shape.halfExtents.z,
        keeper.shape.halfExtents.x,
        keeper.shape.halfExtents.y,
        keeper.shape.halfExtents.z,
      ) +
    SELECTIVE_SET_DOWN_CONTACT;
  function raised(frame: IAutoMovieRigidTransform): IAutoMovieRigidTransform {
    return {
      position: AutoMovieEngineVector3.addScaled(frame.position, normal, lift),
      rotation: frame.rotation,
    };
  }

  const entryDigits: IAutoMovieMotionHumanPosture["joints"] =
    prepareHumanGripFingers(hand)(entry.pose);
  const flat: IAutoMovieMotionHumanPosture["joints"] = HumanHandShape(
    hand,
    "flat",
  );
  const bonesOf: ReturnType<typeof prepareHumanGripBones> =
    prepareHumanGripBones(hand);
  const pinch: readonly AutoMovieHumanoidBone[] = [
    ...bonesOf("Thumb"),
    ...bonesOf("Index"),
  ];
  const pocket: readonly AutoMovieHumanoidBone[] = [
    ...bonesOf("Ring"),
    ...bonesOf("Little"),
  ];
  // The idle middle finger stays tucked throughout, clear of the table the
  // pinch works over (`prepareSelectiveSetDownGrip`).
  const tucked: readonly AutoMovieHumanoidBone[] = bonesOf("Middle");
  // The hand's three shapes: the retained item pinched alone, the middle,
  // ring and little fingers tucked into the fist out of the pinch's way, as a
  // tip pinch keeps them (`retainedDigits`); the retained item stored in the
  // palm, the thumb and index free (`storedDigits`, also the hand once the
  // selected item is let go); both items held (`bothDigits`).
  const retainedDigits: IAutoMovieMotionHumanPosture["joints"] = { ...flat };
  for (const bone of pinch) retainedDigits[bone] = storing.joints[bone]!;
  for (const bone of [...tucked, ...pocket])
    retainedDigits[bone] = storing.tucked[bone]!;
  const storedDigits: IAutoMovieMotionHumanPosture["joints"] = { ...flat };
  for (const bone of [...pocket, ...tucked])
    storedDigits[bone] = grip.joints[bone]!;
  const bothDigits: IAutoMovieMotionHumanPosture["joints"] = {
    ...flat,
    ...grip.joints,
  };
  const limb: AutoMovieHumanLimb = hand === "left" ? "leftArm" : "rightArm";
  const reference: IAutoMovieHumanLimbReference =
    prepareHumanLimbReference(limb)(entry.pose);
  const bend: IAutoMovieVector3 = AutoMovieMotionHumanBend.prepareHang(
    body,
    hand,
  )(entry.posture);
  // A closed entry can show both feet without carrying open leg goals. The
  // lowering stage needs both ankles to keep the stance under the trunk.
  const base: IAutoMovieMotionHumanPosture = {
    ...entry.posture,
    limbs: {
      ...entry.posture.limbs,
      leftLeg:
        entry.posture.limbs.leftLeg ??
        prepareHumanLegGoal(
          body,
          "left",
          entry.feet.left,
          entry.feet.left.planted,
        )(entry.posture),
      rightLeg:
        entry.posture.limbs.rightLeg ??
        prepareHumanLegGoal(
          body,
          "right",
          entry.feet.right,
          entry.feet.right.planted,
        )(entry.posture),
    },
  };
  if (base.digits !== undefined) {
    base.digits = { ...base.digits };
    for (const name of Object.keys(base.digits) as AutoMovieHumanDigit[])
      if (name.startsWith(hand)) delete base.digits[name];
  }

  // The pinch's pads, the thumb's and index's distal phalanges, bear on the
  // table under the item they take: their pulp may sink into it by its own
  // yield (`HUMAN_GRIP_PAD`, Serina, Mote and Rempel 1997). The other
  // phalanges may touch it as closely, within what a rigid surface shows of a
  // finger pressed on it (about 2 mm); the palm and the arm clear it.
  // No bone twice: `humanGripBones` names a digit's three bones by that
  // digit's own name.
  const touching: readonly AutoMovieHumanoidBone[] = (
    ["Thumb", "Index", "Middle", "Ring", "Little"] as const
  ).flatMap((digit): readonly AutoMovieHumanoidBone[] => bonesOf(digit));

  // The table is an obstacle every goal of the hand keeps clear of
  // (`clearExternal`), its solids as it stands, so the arm's fit at each
  // instant and its planned trajectory both keep the hand and arm off it, the
  // fingers alone touching it to the pads' yield.
  const tableSolids: readonly IAutoMovieMotionHumanColliders.IExternal[] =
    tableShapes.map(
      (
        shape: IAutoMoviePhysicalShape,
      ): IAutoMovieMotionHumanColliders.IExternal => ({
        subject: stage.table.prop,
        part: shape.id,
        pose: tableFrame,
        shapes: [shape],
        rigid: true,
      }),
    );
  const tableExternals: readonly IAutoMovieMotionHumanColliders.IExternal[] =
    tableSolids.map((solid) => ({
      ...solid,
      pressed: { bones: [...touching], depth: HUMAN_GRIP_PAD },
    }));
  // The hand holds its items rigidly, so every goal binds the hand's whole
  // frame, not its point alone: the working pinch's centre is the contact it
  // turns about, and that centre and each held item's are hard limits within
  // the contact tolerance of where the goal puts them
  // (`IAutoMovieHumanLimbGoal.limits`), as a carried handle's are; the wrist
  // joint within the skin give (`SKIN`), which turns the hand about its
  // contacts by less than an item's corner shows. The phase names what the
  // hand holds: the retained item pinched, the retained item stored, or both.
  const retainedPinchCentre: IAutoMovieVector3 =
    AutoMovieEngineRigidTransform.prepareCompose(storing.selected)(
      keeper.shape.transform,
    ).position;
  const storedCentre: IAutoMovieVector3 =
    AutoMovieEngineRigidTransform.prepareCompose(grip.retained)(
      keeper.shape.transform,
    ).position;
  const pinchCentre: IAutoMovieVector3 =
    AutoMovieEngineRigidTransform.prepareCompose(grip.selected)(
      chosen.shape.transform,
    ).position;
  type Phase = "retained" | "stored" | "both";
  const CENTRES: Record<Phase, readonly IAutoMovieVector3[]> = {
    retained: [retainedPinchCentre],
    stored: [storedCentre],
    both: [pinchCentre, storedCentre],
  };
  function limitsOf(phase: Phase): readonly IAutoMovieHumanEffectorPointLimit[] {
    return [
      ...CENTRES[phase].map(
        (contact: IAutoMovieVector3): IAutoMovieHumanEffectorPointLimit => ({
          contact,
          bound: SELECTIVE_SET_DOWN_CONTACT,
        }),
      ),
      { contact: WRIST, bound: AutoMovieEngineFilmTolerance.SELF },
    ];
  }
  const limits: Record<Phase, readonly IAutoMovieHumanEffectorPointLimit[]> = {
    retained: limitsOf("retained"),
    stored: limitsOf("stored"),
    both: limitsOf("both"),
  };
  function goal(
    wrist: IAutoMovieRigidTransform,
    phase: Phase,
  ): IAutoMovieHumanLimbGoal {
    return {
      point: wrist.position,
      rotation: wrist.rotation,
      contact: CENTRES[phase][0]!,
      limits: limits[phase],
      bend,
      reference,
      clearExternal: tableExternals,
    };
  }
  function fingered(
    posture: IAutoMovieMotionHumanPosture,
    joints: IAutoMovieMotionHumanPosture["joints"],
  ): IAutoMovieMotionHumanPosture {
    return { ...posture, joints: { ...posture.joints, ...joints } };
  }

  // A box's faces are interchangeable under the turns that map it onto
  // itself, so each grip may take its item under any of them whose grip axis
  // (across the pinch or out of the palm) lies along the
  // table, not on the face the item rests on, nearest the wrist's turn before
  // it first: the discrete values the planner chooses among
  // (`IAutoMovieHumanLimbGoalAxisValues`).
  const retainedTurns: readonly IBoxTurn[] = turnsOnto(keeper.shape);
  const selectedTurns: readonly IBoxTurn[] = turnsOnto(chosen.shape);
  function ways(
    item: ILoose,
    turns: readonly IBoxTurn[],
    offset: IAutoMovieRigidTransform,
    from: IAutoMovieQuaternion,
  ): IWay[] {
    const box: IAutoMovieQuaternion =
      AutoMovieEngineRigidTransform.prepareCompose(item.frame)(
        item.shape.transform,
      ).rotation;
    const upright: number = Math.max(
      ...AXES.map((axis: IAxisEntry): number =>
        Math.abs(
          AutoMovieEngineVector3.dot(
            AutoMovieEngineQuaternion.rotateVector(box, axis.unit),
            normal,
          ),
        ),
      ),
    );
    const onto: ReturnType<typeof AutoMovieEngineRigidTransform.prepareCompose> =
      AutoMovieEngineRigidTransform.prepareCompose(offset);
    return turns
      .filter(
        ({ axis }): boolean =>
          Math.abs(
            AutoMovieEngineVector3.dot(
              AutoMovieEngineQuaternion.rotateVector(box, axis.unit),
              normal,
            ),
          ) < upright,
      )
      .map(({ frame, axis }): IWay => {
        const turned: IAutoMovieRigidTransform = onto(frame);
        return {
          offset: turned,
          axis,
          wrist: AutoMovieEngineRigidTransform.prepareParent(turned)(
            item.frame,
          ),
        };
      })
      .sort(
        (a: IWay, b: IWay): number =>
          AutoMovieEngineQuaternion.angle(from, a.wrist.rotation) -
          AutoMovieEngineQuaternion.angle(from, b.wrist.rotation),
      );
  }
  // The retained item is taken first and stored in the palm, then the
  // selected item is pinched with it stabilized there: Exner 1992's
  // translation with stabilization, the ulnar digits keeping the stored item
  // in the palm while the thumb and index work the other. Each pinch takes its
  // item under any of its box's turns (`ways`).
  const retainedTurned: IWay[] = ways(
    keeper,
    retainedTurns,
    storing.selected,
    home.rotation,
  );
  if (retainedTurned.length === 0)
    return decline(
      "retained.grip",
      "rest the retained item on a face that leaves two opposed faces for the pinch",
    );

  // The continuous turns the planner chooses within, each read by its one
  // admission of the trajectory: a pinch's spin about its own axis through the
  // item's centre, which keeps both pads on their faces, and the landing's
  // heading about the table's normal, which keeps the item flush on its mark
  // and every height, the retained item's too, as it is. Each is a whole turn
  // either way, its ends one turn, told apart to the turn that moves the
  // item's farthest point from the wrist by the skin give (`SKIN`): a finer
  // turn moves nothing the camera sees, and each value the planner reads is a
  // whole trajectory.
  function prepareSpun(
    shape: IAutoMoviePhysicalShapeBox,
  ): (axis: IAxisEntry, degrees: number) => IAutoMovieRigidTransform {
    const back: IAutoMovieRigidTransform =
      AutoMovieEngineRigidTransform.prepareRelative(shape.transform)({
        position: { x: 0, y: 0, z: 0 },
        rotation: AutoMovieEngineQuaternion.identity(),
      });
    const turnShape: ReturnType<
      typeof AutoMovieEngineRigidTransform.prepareCompose
    > = AutoMovieEngineRigidTransform.prepareCompose(shape.transform);
    return (axis: IAxisEntry, degrees: number): IAutoMovieRigidTransform =>
      AutoMovieEngineRigidTransform.prepareCompose(
        turnShape({
          position: { x: 0, y: 0, z: 0 },
          rotation: axis.turn(degrees),
        }),
      )(back);
  }
  const retainedSpun = prepareSpun(keeper.shape);
  const chosenSpun = prepareSpun(chosen.shape);
  function spinOf(
    item: ILoose,
    offset: IAutoMovieRigidTransform,
  ): IAutoMovieHumanLimbGoalAxisRange {
    const far: number =
      AutoMovieEngineVector3.length(
        AutoMovieEngineRigidTransform.prepareCompose(offset)(
          item.shape.transform,
        ).position,
      ) + AutoMovieEngineVector3.length(item.shape.halfExtents);
    return {
      from: 0,
      to: 180,
      resolution: ((AutoMovieEngineFilmTolerance.SELF / far) * 180) / Math.PI,
      unit: "deg",
      symmetric: true,
      periodic: true,
    };
  }
  const retainedTurn: IAutoMovieHumanLimbGoalAxisRange = spinOf(
    keeper,
    storing.selected,
  );
  const turn: IAutoMovieHumanLimbGoalAxisRange = spinOf(chosen, grip.selected);

  // A pinch takes an item resting on the table, so a turn and spin whose
  // digits pass into the table is no grip of it, whatever trajectory leads there:
  // each turn is screened once at its key pose, the pinch's digits as the
  // grip poses them against the table's solids at every spin the planner
  // resolves, clear of them by the contact tolerance, as a grasp planner
  // rejects the grasps that collide with the object's support (Miller and
  // Allen 2004, IEEE Robot. Autom. Mag. 11(4):110), and with what else the
  // hand holds clear too (`admits`); the palm is the arm's fit's and trajectory's
  // to keep clear, as their goals keep the table (`clearExternal`). Of a
  // turn's clear spins, nearest its own first, the first the arm holds at its
  // key pose (`missOn`) is kept and the turn re-based on it, so the planner's
  // search starts from a grip that can be held; a pinch held at no turn is
  // refused here, before any trajectory is laid, naming the nearest miss.
  // The fingers touch the table to the pads' yield (`touching`): in the screen
  // they count it beyond the contact tolerance (`bearing`); in the display
  // checks, beyond touching (`pressing`).
  const bearing: IHumanGripPressed = {
    bones: touching,
    by: SELECTIVE_SET_DOWN_CONTACT + HUMAN_GRIP_PAD,
  };
  const pressing: IHumanGripPressed = { bones: touching, by: HUMAN_GRIP_PAD };
  const solids: IAutoMovieCurlChainUntilContact.ICollider[] = tableShapes.map(
    (
      shape: IAutoMoviePhysicalShape,
    ): IAutoMovieCurlChainUntilContact.ICollider => ({
      shape,
      frame: tableFrame,
    }),
  );
  // The hand's clearance from the table, each phalanx's distance to each of its
  // shapes prepared once.
  const clearance: ReturnType<ReturnType<typeof prepareHumanGripClearance>> =
    prepareHumanGripClearance(body, hand, bearing)(solids);
  // A turn the screen reads fits at clear spins at least this far apart, the
  // coarsest levels the planner's own choice reads a range at first, the far
  // end and the points halving and quartering the half-turn
  // (`motionHumanArmPlannedChoice`); its trajectory's search refines from the one
  // kept.
  const FIT_SPACING: number = 180 / 8;
  function screened(
    list: readonly IWay[],
    item: ILoose,
    range: IAutoMovieHumanLimbGoalAxisRange,
    spin: ReturnType<typeof prepareSpun>,
    digits: IAutoMovieMotionHumanPosture["joints"],
    admits: (way: IWay) => boolean,
    miss: (way: IWay) => number,
    axis: string,
    what: string,
  ): IAutoMovieResult<readonly IWay[], IAutoMovieMotionError, null> {
    const steps: number = Math.ceil(180 / range.resolution);
    // The spins nearest the turn's own first, both ways at each distance.
    const spins: number[] = [0];
    for (let i: number = 1; i <= steps; ++i)
      spins.push((i * 180) / steps, (-i * 180) / steps);
    const kept: IWay[] = [];
    let clearTurns: number = 0;
    let nearest: number = Infinity;
    for (const way of list) {
      const fitted: number[] = [];
      for (const degrees of spins) {
        if (
          fitted.some(
            (at: number): boolean => Math.abs(at - degrees) < FIT_SPACING,
          )
        )
          continue;
        const offset: IAutoMovieRigidTransform =
          AutoMovieEngineRigidTransform.prepareCompose(way.offset)(
            spin(way.axis, degrees),
          );
        const candidate: IWay = {
          offset,
          axis: way.axis,
          wrist: AutoMovieEngineRigidTransform.prepareParent(offset)(
            item.frame,
          ),
        };
        if (
          !admits(candidate) ||
          clearance(
            digits,
            {
              point: candidate.wrist.position,
              rotation: candidate.wrist.rotation,
            },
            SELECTIVE_SET_DOWN_CONTACT,
          ) < SELECTIVE_SET_DOWN_CONTACT
        )
          continue;
        fitted.push(degrees);
        const missed: number = miss(candidate);
        nearest = Math.min(nearest, missed);
        if (missed <= tolerance) {
          kept.push(candidate);
          break;
        }
      }
      if (fitted.length > 0) clearTurns++;
    }
    if (kept.length === 0)
      return decline(
        axis,
        clearTurns === 0
          ? `no ${what} clears the table beside the item with the hand and what it holds`
          : `no ${what} clear of the table is a hand frame the arm holds there, with the trunk turned and inclined toward it: the nearest of ${clearTurns} clear turns holds the hand ${nearest.toFixed(1)} mm past its limits (the pinch and each held centre within ${(1000 * SELECTIVE_SET_DOWN_CONTACT).toFixed(1)} mm, the wrist within ${(1000 * AutoMovieEngineFilmTolerance.SELF).toFixed(1)} mm), beyond the planner's ${tolerance.toFixed(1)} mm`,
      );
    return { success: true, value: kept };
  }
  // The body a key the arm misses from the upright stance is reached on: the
  // trunk turns toward it first, the least turn that brings the shoulder
  // within the arm of the wrist's place (`pickUpAdjust.turned`; a person whose
  // hand cannot reach a grip turns toward it first, Tomita et al. 2024), then
  // inclines by the bend law's stoop as far as the arm still needs
  // (`pickUpLift.raise`; whole-body reaching apportions the hand's movement
  // among the arm and the trunk, Sha and Thomas 2011). The arm alone, then
  // the trunk, then the stance follow the order people change reach modes in
  // as a target recedes (Choi and Mark 2004, Hum. Mov. Sci. 23:785).
  const upright: IPickUpPostureStance = {
    posture: base,
    at: (): IAutoMovieMotionHumanPosture => base,
    lower: (
      posture: IAutoMovieMotionHumanPosture,
    ): IAutoMovieMotionHumanPosture => posture,
  };
  function reachedOn(wrist: IAutoMovieVector3): {
    stance: IPickUpPostureStance;
    raise: IPickUpLiftRaise | null;
  } {
    const stance: IPickUpPostureStance = pickUpAdjustTurned(
      context,
      hand,
      wrist,
      upright,
    );
    return {
      stance,
      raise: pickUpLiftRaise(context, hand, wrist, 0, null, stance.posture),
    };
  }
  // A clear pinch is taken only where the arm holds the hand at its key pose
  // on the body it is reached on, within the goal's own hard limits (the
  // pinch's and each held item's centre within `GAP`, the wrist joint within
  // `SKIN`) and the planner's own tolerance past them (a millimetre): one fit
  // of the arm per turn to the hand's own goal at that key instant (its pinch
  // contact, its hard limits and the table it keeps clear of), the still
  // problem the planner admits a knot by, not a trajectory. The miss is the
  // farthest any limit point of the fitted hand lies past its bound. A pinch
  // the arm holds at no turn is refused here, naming the nearest.
  const tolerance: number = HUMAN_ARM_TRAJECTORY_TOLERANCE;
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(body);
  const placeWrist: ReturnType<typeof preparePoseBones> = preparePoseBones(
    body,
    [wristName],
  );
  function missOn(
    posture: IAutoMovieMotionHumanPosture,
    wrist: IAutoMovieRigidTransform,
    phase: Phase,
    digits: IAutoMovieMotionHumanPosture["joints"],
  ): number {
    const asked: IAutoMovieHumanLimbGoal = goal(wrist, phase);
    const resolved: IAutoMovieMotionHumanResolveHumanPosture.ISeeded = resolve({
      ...fingered(posture, digits),
      limbs:
        hand === "left"
          ? { ...posture.limbs, leftArm: asked }
          : { ...posture.limbs, rightArm: asked },
    });
    const shown: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.bone(
      placeWrist(resolved.pose)[AutoMovieEngineBoneIndex[wristName]]!,
    );
    const atShown: ReturnType<typeof AutoMovieEngineRigidTransform.prepareCompose> =
      AutoMovieEngineRigidTransform.prepareCompose(shown);
    const atWrist: ReturnType<typeof AutoMovieEngineRigidTransform.prepareCompose> =
      AutoMovieEngineRigidTransform.prepareCompose(wrist);
    return Math.max(
      ...(asked.limits ?? []).map(
        (limit: IAutoMovieHumanEffectorPointLimit): number =>
          1000 *
          (AutoMovieEngineVector3.distance(
            atShown({
              position: limit.contact,
              rotation: AutoMovieEngineQuaternion.identity(),
            }).position,
            atWrist({
              position: limit.contact,
              rotation: AutoMovieEngineQuaternion.identity(),
            }).position,
          ) -
            limit.bound),
      ),
    );
  }

  // The retained item's pinch: clear of the table with the digits posed as
  // they pinch the item alone, and held on the body turned and inclined
  // toward each turn's own key.
  const retainedScreen: ReturnType<typeof screened> = screened(
    retainedTurned,
    keeper,
    retainedTurn,
    retainedSpun,
    retainedDigits,
    (): boolean => true,
    (way: IWay): number => {
      const reached: ReturnType<typeof reachedOn> = reachedOn(
        way.wrist.position,
      );
      if (reached.raise === null) return Infinity;
      return missOn(
        pickUpLiftPrepare(body, reached.raise, reached.stance.at)(1, 1),
        way.wrist,
        "retained",
        retainedDigits,
      );
    },
    "retained.grip",
    "pinch of the retained item",
  );
  if (!retainedScreen.success) return retainedScreen;
  const retainedWays: readonly IWay[] = retainedScreen.value;
  // The act turns toward its first grip, the retained item's, as it reaches
  // for it, and keeps the turn.
  const turnedTo: ReturnType<typeof reachedOn> = reachedOn(
    retainedWays[0]!.wrist.position,
  );

  // The selected item's pinch, the retained one stored in the palm: clear of
  // the table with the digits posed as they hold both items, the stored item
  // clear of the table too at the pinch and as the selected one lands, and
  // held on the act's turned body inclined toward each turn's own key.
  const downward: IAutoMovieVector3 = AutoMovieEngineVector3.scale(normal, -1);
  const landing: ReturnType<typeof prepareLanding> = prepareLanding();
  const selectedTurned: IWay[] = ways(
    chosen,
    selectedTurns,
    grip.selected,
    retainedWays[0]!.wrist.rotation,
  );
  if (selectedTurned.length === 0)
    return decline(
      "selected.grip",
      "rest the selected item on a face that leaves two opposed faces for the pinch",
    );
  const selectedScreen: ReturnType<typeof screened> = screened(
    selectedTurned,
    chosen,
    turn,
    chosenSpun,
    bothDigits,
    (way: IWay): boolean =>
      keeperGap(
        AutoMovieEngineRigidTransform.prepareCompose(way.wrist)(grip.retained),
      ) > SELECTIVE_SET_DOWN_CONTACT &&
      keeperGap(
        AutoMovieEngineRigidTransform.prepareCompose(
          landing(way.offset, way.axis, way.wrist, 0, grip.retained),
        )(grip.retained),
      ) > SELECTIVE_SET_DOWN_CONTACT,
    (way: IWay): number => {
      const raised: IPickUpLiftRaise | null = pickUpLiftRaise(
        context,
        hand,
        way.wrist.position,
        0,
        null,
        turnedTo.stance.posture,
      );
      if (raised === null) return Infinity;
      return missOn(
        pickUpLiftPrepare(body, raised, turnedTo.stance.at)(1, 1),
        way.wrist,
        "both",
        bothDigits,
      );
    },
    "selected.grip",
    "pinch of the selected item",
  );
  if (!selectedScreen.success) return selectedScreen;
  const pinches: readonly IWay[] = selectedScreen.value;
  function indices(list: readonly IWay[]): IAutoMovieHumanLimbGoalAxisValues {
    return {
      values: list.map((_: IWay, i: number): number => i),
      unit: "turn",
    };
  }
  const retainedAxes = [indices(retainedWays), retainedTurn];
  const pinchAxes = [indices(pinches), turn];
  const landingAxes = [turn];

  // Each pinch at a choice: its turn and spin.
  function retainedAt(choice: IChoice): IAutoMovieRigidTransform {
    const way: IWay = retainedWays[choice.retained]!;
    return AutoMovieEngineRigidTransform.prepareCompose(
      way.offset,
    )(retainedSpun(way.axis, choice.retainedSpin));
  }
  function pinchAt(choice: IChoice): IAutoMovieRigidTransform {
    const way: IWay = pinches[choice.pinch]!;
    return AutoMovieEngineRigidTransform.prepareCompose(
      way.offset,
    )(chosenSpun(way.axis, choice.spin));
  }

  // The wrist that lands the selected item: of its faces as the pinch holds
  // it, those the pads leave free, each swung by the
  // least turn flat onto the table (`AutoMovieEngineMath.rotationBetween`),
  // the least of those turns first; the first whose landing keeps the
  // retained item (`kept`, its frame in the hand) clear of the table, else
  // the least. Turned by the heading about the face's normal, which moves no
  // height, and centred on the mark.
  function prepareLanding(): (
    offset: IAutoMovieRigidTransform,
    pinched: IAxisEntry,
    holding: IAutoMovieRigidTransform,
    degrees: number,
    kept?: IAutoMovieRigidTransform,
  ) => IAutoMovieRigidTransform {
    // The mark's place on the table and the turn about the face's normal are
    // the same for every landing.
    const markAt: IAutoMovieVector3 =
      prepareHumanMaterialContactWorld(tabletop)(mark);
    const aboutNormal: ReturnType<
      typeof AutoMovieEngineQuaternion.prepareAxisAngle
    > = AutoMovieEngineQuaternion.prepareAxisAngle(normal);
    const inShape: ReturnType<typeof AutoMovieEngineRigidTransform.prepareParent> =
      AutoMovieEngineRigidTransform.prepareParent(chosen.shape.transform);
    return (
      offset: IAutoMovieRigidTransform,
      pinched: IAxisEntry,
      holding: IAutoMovieRigidTransform,
      degrees: number,
      kept?: IAutoMovieRigidTransform,
    ): IAutoMovieRigidTransform => {
      const box: IAutoMovieRigidTransform =
        AutoMovieEngineRigidTransform.prepareCompose(
          AutoMovieEngineRigidTransform.prepareCompose(holding)(offset),
        )(chosen.shape.transform);
      const faces: { axis: IAutoMovieVector3; extent: number }[] = AXES
        .filter(({ extent }): boolean => extent !== pinched.extent)
        .map((candidate: IAxisEntry) => ({
          axis: AutoMovieEngineQuaternion.rotateVector(
            box.rotation,
            candidate.unit,
          ),
          extent: chosen.shape.halfExtents[candidate.extent],
        }))
        .sort(
          (a, b): number =>
            AutoMovieEngineVector3.dot(b.axis, downward) -
            AutoMovieEngineVector3.dot(a.axis, downward),
        );
      const heading: IAutoMovieQuaternion = aboutNormal(degrees);
      function wrist(laid: {
        axis: IAutoMovieVector3;
        extent: number;
      }): IAutoMovieRigidTransform {
        const placed: IAutoMovieRigidTransform = inShape({
          position: AutoMovieEngineVector3.addScaled(
            markAt,
            normal,
            laid.extent,
          ),
          rotation: AutoMovieEngineQuaternion.multiply(
            heading,
            AutoMovieEngineQuaternion.multiply(
              AutoMovieEngineMath.rotationBetween(laid.axis, downward),
              box.rotation,
            ),
          ),
        });
        return AutoMovieEngineRigidTransform.prepareParent(offset)(placed);
      }
      if (kept !== undefined)
        for (const laid of faces) {
          const at: IAutoMovieRigidTransform = wrist(laid);
          if (
            keeperGap(AutoMovieEngineRigidTransform.prepareCompose(at)(kept)) >
            SELECTIVE_SET_DOWN_CONTACT
          )
            return at;
        }
      return wrist(faces[0]!);
    };
  }

  // The keys at a choice of the turns: the retained item's pinch, the
  // selected item's pinch with the retained one stored, and the landing; the
  // planner's combined choice, or the preferred values before it has chosen.
  function keysAt(choice: IChoice): IKeys {
    const offset: IAutoMovieRigidTransform = pinchAt(choice);
    const selectedAxis: IAxisEntry = pinches[choice.pinch]!.axis;
    const second: IAutoMovieRigidTransform =
      AutoMovieEngineRigidTransform.prepareParent(offset)(chosen.frame);
    const retainedOffset: IAutoMovieRigidTransform = retainedAt(choice);
    return {
      retainedOffset,
      retainedAxis: retainedWays[choice.retained]!.axis,
      selectedAxis,
      first: AutoMovieEngineRigidTransform.prepareParent(retainedOffset)(
        keeper.frame,
      ),
      second,
      destination: landing(
        offset,
        selectedAxis,
        second,
        choice.heading,
        grip.retained,
      ),
    };
  }
  const preferredChoice: IChoice = {
    retained: 0,
    retainedSpin: 0,
    pinch: 0,
    spin: 0,
    heading: 0,
  };
  const preferred: IKeys = keysAt(preferredChoice);

  // Each key past the arm's reach takes the body too (`reachedOn`): the trunk
  // turns toward the first grip as it reaches for it, and inclines on that
  // turn toward each preferred key the arm misses, the two pinches and the
  // landing. A key no inclination brings in is refused here, before any
  // trajectory is laid for it.
  const retainedRaise: IPickUpLiftRaise | null = turnedTo.raise;
  if (retainedRaise === null)
    return decline(
      "retained.grip",
      "rest the retained item within the arm's and trunk's reach",
    );
  const selectedRaise: IPickUpLiftRaise | null = pickUpLiftRaise(
    context,
    hand,
    preferred.second.position,
    0,
    null,
    turnedTo.stance.posture,
  );
  if (selectedRaise === null)
    return decline(
      "selected.grip",
      "rest the selected item within the arm's and trunk's reach",
    );
  const landRaise: IPickUpLiftRaise | null = pickUpLiftRaise(
    context,
    hand,
    preferred.destination.position,
    0,
    null,
    turnedTo.stance.posture,
  );
  if (landRaise === null)
    return decline(
      "selected.release",
      "bring the selected item down flush on the named mark within the arm's and trunk's reach",
    );
  // One inclination, its deepest key's, is solved for the act, and each key
  // takes its own share of it at its own reach: the retained pinch's over the
  // reach to it, the selected pinch's over the reach to the second item, the
  // landing's while the hand carries the selected item to the mark, each kept
  // until the next; so each grip is taken on the body its key was screened on.
  const pitch: (r: IPickUpLiftRaise) => number = (
    r: IPickUpLiftRaise,
  ): number => r.trunk?.pitch ?? 0;
  const raise: IPickUpLiftRaise = [
    retainedRaise,
    selectedRaise,
    landRaise,
  ].reduce(
    (a: IPickUpLiftRaise, b: IPickUpLiftRaise): IPickUpLiftRaise =>
      pitch(b) > pitch(a) ? b : a,
  );
  const shareOf: (r: IPickUpLiftRaise) => number = (
    r: IPickUpLiftRaise,
  ): number => (pitch(raise) === 0 ? 0 : pitch(r) / pitch(raise));
  const retainedShare: number = shareOf(retainedRaise);
  const selectedShare: number = shareOf(selectedRaise);
  const landShare: number = shareOf(landRaise);
  const lowered: ReturnType<typeof pickUpLiftPrepare> = pickUpLiftPrepare(
    body,
    raise,
    turnedTo.stance.at,
  );

  // The hand's legs, as a pick up's (`planPickUpGrasp`): each pinch is a reach
  // to grasp (`HumanPrehension.prepareTransport`), the hand coming in the last
  // stretch along the approach into the face, and its digits closing on the
  // item as the transport ends (`HumanPrehension.prepareShape`); the closed grip
  // holds over the load phase (`loading`) and lifts the item clear of the
  // table. The retained item is reached from the arm as entered, pinched,
  // lifted and moved into the palm; the selected item is then reached, loaded,
  // from over the first item's place with the thumb and index opened for it
  // (`HumanPreshape`), and the placement is a loaded transport onto the
  // landing along the same approach. Each leg reads its keys at the turns the
  // planner chose; its time is the preferred keys' travel's.
  // A leg from the second the one before it ends, lasting `duration`.
  function leg(
    start: number,
    duration: number,
    wrist: ILeg["wrist"],
    joints: ILeg["joints"],
  ): ILeg {
    return { start, end: start + duration, wrist, joints };
  }
  const down: IAutoMovieVector3 = AutoMovieEngineVector3.scale(normal, -1);
  function prepareLegTransport(
    from: (keys: IKeys) => IAutoMovieRigidTransform,
    to: (keys: IKeys) => IAutoMovieRigidTransform,
    setback: number,
    duration: number,
  ): ILeg["wrist"] {
    return (keys: IKeys): ((t: number) => IAutoMovieRigidTransform) => {
      const start: IAutoMovieRigidTransform = from(keys);
      const end: IAutoMovieRigidTransform = to(keys);
      const planned: ReturnType<typeof preparePrehensionTransport> =
        preparePrehensionTransport(
          start.position,
          end.position,
          down,
          setback,
          { from: start.rotation, to: end.rotation },
          duration,
        );
      return (t: number): IAutoMovieRigidTransform => ({
        position: planned.wrist(t),
        rotation: planned.turn(t),
      });
    };
  }
  // A lift straight off a key along the face's normal to the lift's height.
  function straight(
    from: (keys: IKeys) => IAutoMovieRigidTransform,
    duration: number,
  ): ILeg["wrist"] {
    return (keys: IKeys): ((t: number) => IAutoMovieRigidTransform) => {
      const at: IAutoMovieRigidTransform = from(keys);
      return (t: number): IAutoMovieRigidTransform => ({
        position: AutoMovieEngineVector3.addScaled(
          at.position,
          normal,
          lift * share(t / duration),
        ),
        rotation: at.rotation,
      });
    };
  }
  function still(at: (keys: IKeys) => IAutoMovieRigidTransform): ILeg["wrist"] {
    return (keys: IKeys): ((t: number) => IAutoMovieRigidTransform) => {
      const place: IAutoMovieRigidTransform = at(keys);
      return (): IAutoMovieRigidTransform => place;
    };
  }
  function held(
    joints: IAutoMovieMotionHumanPosture["joints"],
  ): ILeg["joints"] {
    return (): IAutoMovieMotionHumanPosture["joints"] => joints;
  }
  function blended(
    from: IAutoMovieMotionHumanPosture["joints"],
    to: IAutoMovieMotionHumanPosture["joints"],
    duration: number,
  ): ILeg["joints"] {
    const blend: ReturnType<typeof prepareHumanShapeBlend> =
      prepareHumanShapeBlend(from, to);
    return (t: number): IAutoMovieMotionHumanPosture["joints"] =>
      blend(share(Math.min(1, Math.max(0, t / duration))));
  }
  const atFirst = (keys: IKeys): IAutoMovieRigidTransform => keys.first;
  const atSecond = (keys: IKeys): IAutoMovieRigidTransform => keys.second;
  const atDestination = (keys: IKeys): IAutoMovieRigidTransform =>
    keys.destination;
  const overFirst = (keys: IKeys): IAutoMovieRigidTransform =>
    raised(keys.first);
  const overSecond = (keys: IKeys): IAutoMovieRigidTransform =>
    raised(keys.second);
  const peak: number = readPrehensionPeak(context.random("peak"));
  const timingOf: ReturnType<typeof prepareHumanTimingAimed> =
    prepareHumanTimingAimed(0);
  const rise: number = timingOf(lift);
  const preshape: ReturnType<typeof prepareOpenHandPreshape> =
    prepareOpenHandPreshape(body, hand);

  // The retained item: reached, pinched, loaded and lifted clear.
  const retainedWidth: number = 2 * keeper.shape.halfExtents.x;
  const reaching: number = readPrehensionDuration(
    context.skill,
    context.random("reach"),
    AutoMovieEngineVector3.distance(home.position, preferred.first.position),
    retainedWidth,
  );
  const pinchingRetained: ReturnType<typeof preparePrehensionShape> =
    preparePrehensionShape(
      {
        entry: entryDigits,
        open: preshape(retainedDigits, retainedWidth).joints,
        closed: retainedDigits,
      },
      peak,
    );
  // Finish turning above the material plane before bringing the open pads
  // in over the lip. The posed phalanges set that approach key's height.
  const approachShare: number = PREHENSION_APPROACH.start;
  const retainedApproach: number = reaching * approachShare;
  const restWrist: IAutoMovieResolvedBone = wristAt({
    skeleton: body.skeleton.id,
    root: null,
    joints: [],
  })[AutoMovieEngineBoneIndex[wristName]]!;
  const relativeToWrist: ReturnType<typeof AutoMovieEngineRigidTransform.prepareRelative> =
    AutoMovieEngineRigidTransform.prepareRelative(
      AutoMovieEngineRigidTransform.bone(restWrist),
    );
  const approachFingers = prepareHumanGripPhalanges(body, touching)(
    pinchingRetained(approachShare),
  ).map(({ shape, frame }) => ({
    gap: preparePlaneGap(shape, normal, level),
    frame: relativeToWrist(frame),
  }));
  const prepareRetainedReach: ILeg["wrist"] = prepareLegTransport(
    (): IAutoMovieRigidTransform => home,
    atFirst,
    readPrehensionAperture(retainedWidth),
    reaching,
  );
  const retainedReach: ILeg = leg(
    0,
    reaching,
    (keys: IKeys): ReturnType<ILeg["wrist"]> => {
      const wrist: ReturnType<ILeg["wrist"]> = prepareRetainedReach(keys);
      const place: ReturnType<typeof AutoMovieEngineRigidTransform.prepareCompose> =
        AutoMovieEngineRigidTransform.prepareCompose(wrist(retainedApproach));
      const gap: number = Math.min(
        ...approachFingers.map((finger): number =>
          finger.gap(place(finger.frame)),
        ),
      );
      const height: number = Math.max(0, HUMAN_GRIP_PAD - gap);
      if (height === 0) return wrist;
      return (t: number): IAutoMovieRigidTransform => {
        const raw: IAutoMovieRigidTransform = wrist(t);
        const progress: number =
          t < retainedApproach
            ? t / retainedApproach
            : (reaching - t) / (reaching - retainedApproach);
        return {
          position: AutoMovieEngineVector3.addScaled(
            raw.position,
            normal,
            height * share(progress),
          ),
          rotation: raw.rotation,
        };
      };
    },
    (t: number): IAutoMovieMotionHumanPosture["joints"] =>
      pinchingRetained(t / reaching),
  );
  const retainedClosed: number = retainedReach.end;
  const retainedLoad: ILeg = leg(
    retainedClosed,
    loading,
    still(atFirst),
    held(retainedDigits),
  );
  const retainedLift: ILeg = leg(
    retainedLoad.end,
    rise,
    straight(atFirst, rise),
    held(retainedDigits),
  );
  const retainedLifted: number = retainedLift.end;

  // Finger-to-palm translation (Exner 1992): the retained item moves in the
  // still hand from the pinch to the palm pocket, its origin on a straight
  // line in the hand and its rotation along the shortest arc, both on one
  // minimum-jerk profile, as a regrip moves a held object (`regrasp`); the
  // thumb and index let it go into the palm as the ring and little fingers
  // close on it. Of the box's turns that fill the pocket alike, the one
  // nearest the pinch's is stored, so the item turns least in the hand. The
  // move lasts as a straight transport over its distance does, the lift's own
  // law (`humanTimingAimed`).
  const inPocket: ReturnType<
    typeof AutoMovieEngineRigidTransform.prepareCompose
  > = AutoMovieEngineRigidTransform.prepareCompose(grip.retained);
  const pockets: IBoxTurn[] = retainedTurns.map(
    ({ frame, axis }): IBoxTurn => ({ frame: inPocket(frame), axis }),
  );
  function pocketFor(pinched: IAutoMovieRigidTransform): IBoxTurn {
    return pockets.reduce(
      (a: IBoxTurn, b: IBoxTurn): IBoxTurn =>
        AutoMovieEngineQuaternion.angle(b.frame.rotation, pinched.rotation) <
        AutoMovieEngineQuaternion.angle(a.frame.rotation, pinched.rotation)
          ? b
          : a,
    );
  }
  const preferredPocket: IBoxTurn = pocketFor(preferred.retainedOffset);
  const translating: number = timingOf(
    AutoMovieEngineVector3.distance(
      preferred.retainedOffset.position,
      preferredPocket.frame.position,
    ),
  );
  const storedLeg: ILeg = leg(
    retainedLifted,
    translating,
    still(overFirst),
    blended(retainedDigits, storedDigits, translating),
  );
  const stored: number = storedLeg.end;
  // The retained item's displacement in the hand at a second of the plan,
  // composed before the offset its grip stored at closure (`inHand`): none
  // until it is lifted, the translation into the palm, then none further.
  const lasting: number = stored - retainedLifted;
  function prepareMoved(
    pinched: IAutoMovieRigidTransform,
    pocket: IAutoMovieRigidTransform,
  ): (t: number) => IAutoMovieMotionHumanContactWindow.IInHandResult {
    const turn = AutoMovieEngineQuaternion.prepareSlerp(
      AutoMovieEngineQuaternion.identity(),
      AutoMovieEngineQuaternion.multiply(
        pocket.rotation,
        AutoMovieEngineQuaternion.inverse(pinched.rotation),
      ),
    );
    const travel = AutoMovieEngineVector3.prepareLerp(
      pinched.position,
      pocket.position,
    );
    return (t) => {
      const ratio: number = share(
        Math.min(1, Math.max(0, (t - retainedLifted) / lasting)),
      );
      const rotation: IAutoMovieQuaternion = turn(ratio);
      return {
        position: AutoMovieEngineVector3.subtract(
          travel(ratio),
          AutoMovieEngineQuaternion.rotateVector(rotation, pinched.position),
        ),
        rotation,
      };
    };
  }

  // The selected item, the retained one stabilized in the palm: reached with
  // the thumb and index opened for it, pinched, loaded and lifted clear.
  const width: number = 2 * chosen.shape.halfExtents.x;
  const carrying: number = readPrehensionCarryDuration(
    AutoMovieEngineVector3.distance(
      raised(preferred.first).position,
      preferred.second.position,
    ),
  );
  const opened: IAutoMovieMotionHumanPosture["joints"] = preshape(
    bothDigits,
    width,
  ).joints;
  // The stored item held, the thumb and index opened to the peak aperture for
  // the selected item (`HumanPreshape`).
  const openPinch: IAutoMovieMotionHumanPosture["joints"] = {
    ...storedDigits,
  };
  for (const bone of pinch) openPinch[bone] = opened[bone]!;
  const pinchingSelected: ReturnType<typeof preparePrehensionShape> =
    preparePrehensionShape(
      {
        entry: storedDigits,
        open: openPinch,
        closed: bothDigits,
      },
      peak,
    );
  const selectedReach: ILeg = leg(
    stored,
    carrying,
    prepareLegTransport(overFirst, atSecond, lift, carrying),
    (t: number): IAutoMovieMotionHumanPosture["joints"] =>
      pinchingSelected(t / carrying),
  );
  const selectedClosed: number = selectedReach.end;
  const selectedLoad: ILeg = leg(
    selectedClosed,
    loading,
    still(atSecond),
    held(bothDigits),
  );
  const selectedLift: ILeg = leg(
    selectedLoad.end,
    rise,
    straight(atSecond, rise),
    held(bothDigits),
  );
  const selectedLifted: number = selectedLift.end;

  // The selected item carried onto its mark and let go; the retained item
  // stays stored.
  const placing: number = readPrehensionCarryDuration(
    AutoMovieEngineVector3.distance(
      raised(preferred.second).position,
      preferred.destination.position,
    ),
  );
  const placed: ILeg = leg(
    selectedLifted,
    placing,
    prepareLegTransport(overSecond, atDestination, lift, placing),
    held(bothDigits),
  );
  const settled: number = placed.end;
  const releasing: ILeg = leg(
    settled,
    SET_DOWN_HAND_OPEN_SECONDS,
    still(atDestination),
    blended(bothDigits, storedDigits, SET_DOWN_HAND_OPEN_SECONDS),
  );
  const released: number = releasing.end;
  const withdrawing: ILeg = leg(
    released,
    rise,
    straight(atDestination, rise),
    held(storedDigits),
  );
  const duration: number = withdrawing.end;
  // The legs in order, as the clock reads them.
  const legs: ILeg[] = [
    retainedReach,
    retainedLoad,
    retainedLift,
    storedLeg,
    selectedReach,
    selectedLoad,
    selectedLift,
    placed,
    releasing,
    withdrawing,
  ];
  const supports: IAutoMovieMotionHumanContactWindow[] = entry.supports
    .filter(
      (support: IAutoMovieMotionHumanEntryState.ISupport): boolean =>
        support.part === "leftFoot" || support.part === "rightFoot",
    )
    .map(
      (
        support: IAutoMovieMotionHumanEntryState.ISupport,
      ): IAutoMovieMotionHumanContactWindow => ({
        part: support.part,
        kind: "plant",
        start: 0,
        end: 1,
        support: support.support,
      }),
    );

  // What the hand holds at a second: the retained item pinched (moving into
  // the palm once lifted), stored, or both items.
  function phaseAt(t: number): Phase {
    return t < stored
      ? "retained"
      : t < selectedClosed || t > settled
        ? "stored"
        : "both";
  }
  // The hand's goal at a second for a choice of the turns. On each trajectory the
  // goal carries the family of goals the planner chooses that trajectory's turns
  // within (`IAutoMovieHumanLimbGoal.family`): the retained pinch's turn and
  // spin, the selected pinch's, and the landing's heading; the turns chosen
  // before it as chosen. Each family names its own trajectory, until the
  // plan-level choice reads the three as one.
  // The leg a second falls in: every leg holds its start and not its end, so
  // the leg that ends at a second gives it to the next; the last leg holds the
  // plan's last second, which the clamp reads, and past its end.
  const legEndAt: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      legs.length,
      (index: number): number => legs[index]!.end,
    );
  function legIndex(t: number): number {
    return Math.min(legEndAt(t), legs.length - 1);
  }
  const retainedKey: string = "selectivePlacement/retained";
  const pinchKey: string = "selectivePlacement/pinch";
  const landingKey: string = "selectivePlacement/landing";

  // The selected keys fix every leg's transport for the entire trial.
  function prepareAimedAt(
    choice: IChoice,
    keys: IKeys,
  ): (t: number) => IAutoMovieHumanLimbGoal {
    const wrists = legs.map((leg) => leg.wrist(keys));
    return (t: number): IAutoMovieHumanLimbGoal => {
      const index: number = legIndex(t);
      const current: ILeg = legs[index]!;
      const second: number = t - current.start;
      const phase: Phase = phaseAt(t);
      const nominal: IAutoMovieHumanLimbGoal = goal(
        wrists[index]!(second),
        phase,
      );
      const key = t <= stored
        ? retainedKey
        : t <= selectedLifted
          ? pinchKey
          : landingKey;
      const axes = t <= stored
        ? retainedAxes
        : t <= selectedLifted
          ? pinchAxes
          : landingAxes;
      return {
        ...nominal,
        family: {
          key,
          axes,
          // The owner binds the three values together before it reads this plan.
          choose: () => {},
          at: (values: readonly number[]): IAutoMovieHumanLimbGoal => {
            if (key === retainedKey) {
              if (values[0] === choice.retained && values[1] === choice.retainedSpin)
                return nominal;
              return alternative({ ...choice, retained: values[0]!, retainedSpin: values[1]! });
            }
            if (key === pinchKey) {
              if (values[0] === choice.pinch && values[1] === choice.spin)
                return nominal;
              return alternative({ ...choice, pinch: values[0]!, spin: values[1]! });
            }
            return values[0] === choice.heading
              ? nominal
              : alternative({ ...choice, heading: values[0]! });
          },
        },
      };

      function alternative(over: IChoice): IAutoMovieHumanLimbGoal {
        return goal(current.wrist(keysAt(over))(second), phase);
      }
    };
  }
  // The trunk's inclination moves between the keys' shares on minimum-jerk
  // shares over the reaches that need them: to the retained pinch's over the
  // reach to it, to the selected pinch's over the reach to the second item,
  // to the landing's over the carry to the mark, kept to the end, where the
  // next action takes the body over.
  const selectedStep: number = selectedShare - retainedShare;
  const landStep: number = landShare - selectedShare;
  function prepareInclinedRatio(
    start: number,
    end: number,
  ): (t: number) => number {
    const span: number = end - start;
    return (t: number): number =>
      share(Math.min(1, Math.max(0, (t - start) / span)));
  }
  const towardRetained: (t: number) => number = prepareInclinedRatio(
    0,
    retainedClosed,
  );
  const towardSelected: (t: number) => number = prepareInclinedRatio(
    stored,
    selectedClosed,
  );
  const towardLanding: (t: number) => number = prepareInclinedRatio(
    selectedLifted,
    settled,
  );
  function inclined(t: number): number {
    return (
      retainedShare * towardRetained(t) +
      selectedStep * towardSelected(t) +
      landStep * towardLanding(t)
    );
  }
  function readBody(t: number): IAutoMovieMotionHumanPosture {
    // The trunk's turn toward the first grip comes in over the reach to it.
    const turning: number = share(Math.min(1, Math.max(0, t / retainedClosed)));
    return lowered(turning, inclined(t));
  }

  // The working arm's trunk turn also moves a passively carried arm. Keep an
  // occupied opposite wrist at its displayed entry frame, so its existing grip
  // stays clear of the table while the trunk reaches for the two loose items.
  const otherSubject: string | undefined = entry.holds[otherHand];
  const holding: ReturnType<typeof readMotionHumanHeld> | undefined = otherSubject === undefined
    ? undefined
    : readMotionHumanHeld(context, otherHand, otherSubject);
  warnings.push(...(holding?.warnings ?? []));
  if (holding?.success === false) return { ...holding, warnings };
  const carried: NonNullable<ReturnType<typeof readMotionHumanHeld>["value"]> | undefined = holding?.value;
  const carryGrip = carried === undefined ? undefined : humanHeldGrip(carried);
  const carryHold = carried === undefined
    ? undefined
    : humanHeldHold(context, carried);
  const otherCarry: ReturnType<typeof readPreparedHumanPlan> | undefined =
    carried === undefined ? undefined : prepareOtherCarry();
  warnings.push(...(otherCarry?.warnings ?? []));
  if (otherCarry?.success === false) return { ...otherCarry, value: null, warnings };
  const bodyWithCarry: IAutoMovieMotionHumanActionPlan.Read = otherCarry?.value.posture ?? readBody;
  function prepareOtherCarry(): ReturnType<typeof readPreparedHumanPlan> {
    const otherLimb: AutoMovieHumanLimb = otherHand === "left"
      ? "leftArm"
      : "rightArm";
    const wrist = `${otherHand}Hand` as const;
    const elbow = `${otherHand}LowerArm` as const;
    const bones = preparePoseBones(body, [wrist, elbow])(entry.pose);
    const held: IAutoMovieResolvedBone = bones[AutoMovieEngineBoneIndex[wrist]]!;
    const target: IAutoMovieHumanLimbGoal = {
      point: held.worldPosition,
      rotation: held.worldRotation,
      bend: bones[AutoMovieEngineBoneIndex[elbow]]!.worldPosition,
      reference: prepareHumanLimbReference(otherLimb)(entry.pose),
      clearExternal: tableSolids,
    };
    const carry: IAutoMovieMotionHumanActionPlan = trajectoryArmGoal({
      context,
      plan: {
        end: duration,
        events: [],
        contacts: [],
        posture(t): IAutoMovieMotionHumanPosture {
          const shown: IAutoMovieMotionHumanPosture = readBody(t);
          return { ...shown, limbs: { ...shown.limbs, [otherLimb]: target } };
        },
      },
      side: otherHand,
      span: { start: 0, ready: 0, relax: duration, end: duration },
      after: "angles",
    });
    return readPreparedHumanPlan(carry);
  }

  function preparePosture(
    aimed?: (t: number) => IAutoMovieHumanLimbGoal,
  ): IAutoMovieMotionHumanActionPlan.Read {
    return (t: number): IAutoMovieMotionHumanPosture => {
      const clamped: number = Math.min(duration, Math.max(0, t));
      const current: ILeg = legs[legIndex(clamped)]!;
      const shown: IAutoMovieMotionHumanPosture = fingered(
        bodyWithCarry(clamped),
        current.joints(clamped - current.start),
      );
      if (aimed === undefined) return shown;
      return {
        ...shown,
        limbs:
          hand === "left"
            ? { ...shown.limbs, leftArm: aimed(clamped) }
            : { ...shown.limbs, rightArm: aimed(clamped) },
      };
    };
  }
  const localOnFace: ReturnType<typeof prepareHumanMaterialContactLocal> =
    prepareHumanMaterialContactLocal(tabletop);
  const measure: ReturnType<typeof prepareSelectiveSetDownGripMeasure> =
    prepareSelectiveSetDownGripMeasure(body, hand);
  const metadata: Pick<IAutoMovieMotionHumanActionPlan, "end" | "events" | "holds" | "mounts"> = {
    end: duration,
    events: [
      { name: "retainedGrip", time: retainedClosed },
      { name: "selectedGrip", time: selectedClosed },
      { name: "settled", time: settled },
      { name: "release", time: released },
    ],
    holds: [
      {
        side: hand,
        prop: keeper.id,
        start: retainedClosed / duration,
        fingers: storedDigits,
      },
      ...(carryHold === undefined ? [] : [carryHold]),
    ],
    // The hand places the prop against its real surface before releasing it.
    // An unseated mount retains that displayed offset throughout the handoff.
    mounts: [
      {
        prop: chosen.id,
        onto: stage.table.prop,
        point: stage.table.face,
        start: settled / duration,
      },
    ],
  };
  const selectedContact: IAutoMovieMotionHumanContactWindow = {
    part: wristName,
    kind: "grip",
    start: selectedClosed / duration,
    end: settled / duration,
    support: { kind: "prop", subject: chosen.id, point: stage.selected.grip },
  };
  const retainedContact: IAutoMovieMotionHumanContactWindow = {
    part: wristName,
    kind: "grip",
    start: retainedClosed / duration,
    end: 1,
    support: { kind: "prop", subject: keeper.id, point: stage.retained.grip },
  };
  const retainedSpan: number = duration - retainedClosed;
  const readWithoutAim: IAutoMovieMotionHumanActionPlan.Read = preparePosture();
  const preparePlan = (
    posture: IAutoMovieMotionHumanActionPlan.Read,
    moved: ReturnType<typeof prepareMoved>,
    keys: IKeys,
    pocketAxis: IAxisEntry,
  ): IAutoMovieMotionHumanActionPlan => ({
    ...metadata,
    contacts: [
      ...supports,
      ...(carryGrip === undefined ? [] : [carryGrip]),
      selectedContact,
      {
        ...retainedContact,
        // Playback applies the displacement at the grip socket. The fitted
        // trajectory measures it at the wrist, whose origin is different.
        inHand: (share: number): IAutoMovieRigidTransform =>
          displacement(moved(retainedClosed + share * retainedSpan)),
      },
    ],
    posture,
    // The arm trajectory requests the base without its goal once fitted.
    preparePosture: (channels) =>
      channels.includes(limb) ? posture : readWithoutAim,
    verifyDisplayed: (prepareBones, span): readonly IAutoMovieMotionError[] => {
      if (
        span !== undefined &&
        (span.start > start + retainedClosed || span.end < start + released)
      )
        return [displayFinding(
          "clock",
          "keep both closed grips, settlement and selective release in the played span",
          retainedClosed,
        )];
      const findings: IAutoMovieMotionError[] = [];
      function displayFinding(axis: string, reason: string, time: number): IAutoMovieMotionError {
        return toHumanMotionError(selectiveFinding(axis, reason), start + time);
      }
      const sample = prepareBones();
      const wristIndex: number = AutoMovieEngineBoneIndex[wristName];
      function wristOf(
        bones: ReturnType<typeof sample>,
      ): IAutoMovieRigidTransform {
        return AutoMovieEngineRigidTransform.bone(bones[wristIndex]!);
      }
      const selectedBones: ReturnType<typeof sample> = sample(start + selectedClosed);
      const retainedBones: ReturnType<typeof sample> = sample(start + retainedClosed);
      // Each item's offset in the wrist from the instant its grip closes, the
      // retained item's carried along its in-hand path from there.
      function offset(
        object: ILoose,
        bones: ReturnType<typeof sample>,
      ): IAutoMovieRigidTransform {
        return AutoMovieEngineRigidTransform.prepareRelative(
          wristOf(bones),
        )(object.frame);
      }
      const firstOffset: IAutoMovieRigidTransform = offset(
        chosen,
        selectedBones,
      );
      const closedOffset: IAutoMovieRigidTransform = offset(
        keeper,
        retainedBones,
      );
      function secondOffset(t: number): IAutoMovieRigidTransform {
        const d: IAutoMovieMotionHumanContactWindow.IInHandResult = moved(t);
        return {
          position: AutoMovieEngineVector3.add(
            AutoMovieEngineQuaternion.rotateVector(
              d.rotation,
              closedOffset.position,
            ),
            d.position,
          ),
          rotation: AutoMovieEngineQuaternion.multiply(
            d.rotation,
            closedOffset.rotation,
          ),
        };
      }
      const settledBones: ReturnType<typeof sample> = sample(start + settled);
      const landed: IAutoMovieRigidTransform =
        AutoMovieEngineRigidTransform.prepareCompose(
          wristOf(settledBones),
        )(firstOffset);
      const landedCentre: IAutoMovieVector3 = localOnFace(
        AutoMovieEngineRigidTransform.prepareCompose(landed)(
          chosen.shape.transform,
        ).position,
      );
      if (
        !supported(chosen.shape, landed, face, chosenGap) ||
        Math.hypot(landedCentre.x - mark.x, landedCentre.z - mark.z) >
          AutoMovieEngineFilmTolerance.SELF
      )
        findings.push(displayFinding(
          "selected.release",
          "fit the displayed set-down to the named tabletop mark",
          settled,
        ));
      // The displayed hand and items are read at the act's key instants, each
      // grip's closure, each item's lift, the store, the landing and the
      // release; between them the planner's admitted trajectory holds the hand.
      // The fingers touch the items and the table to the pads' yield
      // (`pressing`), as two rigid solids show touching.
      for (const t of [
        retainedClosed,
        retainedLifted,
        stored,
        selectedClosed,
        selectedLifted,
        settled,
        released,
      ]) {
        const bones: ReturnType<typeof sample> =
          t === selectedClosed
            ? selectedBones
            : t === retainedClosed
              ? retainedBones
              : t === settled
                ? settledBones
                : sample(start + t);
        const wrist: IAutoMovieRigidTransform = wristOf(bones);
        const primary: IAutoMovieRigidTransform =
          t < selectedClosed
            ? chosen.frame
            : t <= settled
              ? AutoMovieEngineRigidTransform.prepareCompose(wrist)(firstOffset)
              : landed;
        const secondary: IAutoMovieRigidTransform =
          t < retainedClosed
            ? keeper.frame
            : AutoMovieEngineRigidTransform.prepareCompose(wrist)(
                secondOffset(t),
              );
        const actual: ISelectiveSetDownGripMeasure = measure(bones);
        if (
          !actual.clear(chosen.shape, primary, pressing) ||
          !actual.clear(keeper.shape, secondary, pressing) ||
          tableShapes.some(
            (shape: IAutoMoviePhysicalShape): boolean =>
              !actual.clear(shape, tableFrame, pressing),
          ) ||
          itemDistance(primary, secondary) <= SELECTIVE_SET_DOWN_CONTACT
        ) {
          const conflicts: string[] = [];
          function describe(
            subject: string,
            shape: IAutoMoviePhysicalShape,
            frame: IAutoMovieRigidTransform,
          ): void {
            const failure: string | undefined = actual.clearanceFailure(
              shape,
              frame,
              pressing,
            );
            if (failure !== undefined) conflicts.push(`${subject}: ${failure}`);
          }
          describe(chosen.id, chosen.shape, primary);
          describe(keeper.id, keeper.shape, secondary);
          for (const shape of tableShapes)
            describe(stage.table.prop, shape, tableFrame);
          const separation: number = itemDistance(primary, secondary);
          if (separation <= SELECTIVE_SET_DOWN_CONTACT)
            conflicts.push(
              `the items are ${(1000 * separation).toFixed(3)} mm apart, requiring more than ${(1000 * SELECTIVE_SET_DOWN_CONTACT).toFixed(3)} mm`,
            );
          findings.push(displayFinding(
            "clearance",
            `keep the displayed hand and both objects clear of unowned material at ${t.toFixed(6)} s (film ${(start + t).toFixed(6)} s): ${conflicts.join(", ")}`,
            t,
          ));
        }
        if (t >= retainedClosed && t <= retainedLifted) {
          const pinch: ReturnType<ISelectiveSetDownGripMeasure["selected"]> = actual.selected(keeper.shape, secondary, keys.retainedAxis.unit);
          if (observed(pinch, t) === false) {
            const gaps: ReturnType<ISelectiveSetDownGripMeasure["pinchGaps"]> = actual.pinchGaps(keeper.shape, secondary, keys.retainedAxis.unit);
            const description: string | undefined = observed(gaps, t);
            if (description !== undefined)
              findings.push(displayFinding(
                "retained.grip",
                `the retained pinch at ${t.toFixed(3)} s must keep both pads on opposed faces through the lift: ${description}`,
                t,
              ));
          }
        }
        if (t >= stored) {
          const pocket: ReturnType<ISelectiveSetDownGripMeasure["retained"]> = actual.retained(keeper.shape, secondary, pocketAxis.unit);
          if (observed(pocket, t) === false)
            findings.push(displayFinding(
              "retained.grip",
              "keep the displayed palm and ring finger on the stored item",
              t,
            ));
        }
        if (t >= selectedClosed && t <= settled) {
          const pinch: ReturnType<ISelectiveSetDownGripMeasure["selected"]> = actual.selected(chosen.shape, primary, keys.selectedAxis.unit);
          if (observed(pinch, t) === false)
            findings.push(displayFinding(
              "selected.grip",
              "keep opposed displayed thumb and index contacts until settlement",
              t,
            ));
        }
        if (
          chosenGap(primary) < -SELECTIVE_SET_DOWN_CONTACT ||
          keeperGap(secondary) < -SELECTIVE_SET_DOWN_CONTACT ||
          (t >= settled &&
            keeperGap(secondary) <= SELECTIVE_SET_DOWN_CONTACT)
        )
          findings.push(displayFinding(
            "table",
            "keep the retained item clear while the selected item takes support",
            t,
          ));
      }
      return findings;

      function observed<T>(result: IAutoMovieResult<T, IAutoMovieGeometryError, null>, time: number): T | undefined {
        findings.push(...(result.warnings ?? []).map((source) => geometry(source, start + time)));
        if (result.success) return result.value;
        findings.push(...result.errors.map((source) => geometry(source, start + time)));
        return undefined;
      }
    },
  });
  const plan: IAutoMovieMotionHumanActionPlan = preparePlan(
    preparePosture(prepareAimedAt(preferredChoice, preferred)),
    prepareMoved(preferred.retainedOffset, preferredPocket.frame),
    preferred,
    preferredPocket.axis,
  );
  // Each transport is the arm planner's own admitted trajectory, as a pick up's
  // reach is (`trajectoryArmGoal`): the reach from the arm as entered to the
  // retained approach key, the loaded transport from over it onto the selected
  // pinch, and the one from over that pinch onto the landing, each leaving
  // from the arm the one before left, so the hand's turn between two keys is
  // planned within the arm's range; each grip's load and lift, the
  // translation into the palm, and the release and the lift off the landing,
  // follow the goal on the branch and swivel the instant before chose.
  const value: IAutoMovieMotionHumanActionPlan = trajectoryArmGoal({
    context,
    plan,
    // The next transport leaves from the raised wrist of the preceding one.
    // Its changed grip or landing enters the plan only after that shared seam.
    firstSpanForFamily: (family): number => {
      if (family.key === landingKey) return 2;
      return family.key === pinchKey ? 1 : 0;
    },
    prepareSelection: (families, values): IAutoMovieMotionHumanActionPlan => {
      const selected: IChoice = { ...preferredChoice };
      for (const [index, family] of families.entries()) {
        const angles = values[index]!;
        if (family.key === retainedKey) {
          selected.retained = angles[0]!;
          selected.retainedSpin = angles[1]!;
        } else if (family.key === pinchKey) {
          selected.pinch = angles[0]!;
          selected.spin = angles[1]!;
        } else if (family.key === landingKey) selected.heading = angles[0]!;
      }
      const keys: IKeys = keysAt(selected);
      const pocket: IBoxTurn = pocketFor(keys.retainedOffset);
      return preparePlan(
        preparePosture(prepareAimedAt(selected, keys)),
        prepareMoved(keys.retainedOffset, pocket.frame),
        keys,
        pocket.axis,
      );
    },
    side: hand,
    span: {
      start: 0,
      // Track the raised approach through closure. The grip still begins at
      // retainedClosed, when the fingers finish closing.
      ready: retainedApproach,
      relax: stored,
      end: stored,
    },
    transports: [
      {
        start: stored,
        ready: selectedClosed,
        relax: selectedLifted,
        end: selectedLifted,
      },
      { start: selectedLifted, ready: settled, relax: duration, end: duration },
    ],
    after: "angles",
  });
  return warnings.length === 0 ? { success: true, value } : { success: true, value, warnings };
}

interface ILoose {
  id: string;
  shape: IAutoMoviePhysicalShapeBox;
  frame: IAutoMovieRigidTransform;
}

/**
 * One leg of the hand's plan: its seconds since the plan's start, and the
 * wrist and the hand's digits at a second since the leg's start.
 */
interface ILeg {
  start: number;
  end: number;
  wrist: (keys: IKeys) => (t: number) => IAutoMovieRigidTransform;
  joints: (t: number) => IAutoMovieMotionHumanPosture["joints"];
}

/*
 * How far the displayed hand may miss its planned frame where the camera sees
 * no difference, metres: the skin's give (`AutoMovieEngineFilmTolerance.SELF`),
 * the depth within which the motion audit reads two parts as resting against
 * each other. The wrist joint, a pinch's spin and the landed item's place on
 * its mark are held to it; contacts keep `GAP`.
 */

/** The wrist joint in its own frame, the hand's limit point there. */
const WRIST: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };

/** One way to take an item: its offset, true grip axis and the wrist it asks. */
interface IWay {
  offset: IAutoMovieRigidTransform;
  axis: IAxisEntry;
  wrist: IAutoMovieRigidTransform;
}

/** A box frame and the material face axis that maps to the fitted grip's X. */
interface IBoxTurn {
  frame: IAutoMovieRigidTransform;
  axis: IAxisEntry;
}

/**
 * The turns of an item about its box's centre that map the box onto itself,
 * in the item's frame: of the 24 turns of a cube, those that take each axis
 * to one of equal half extent. Identity comes first.
 */
function turnsOnto(shape: IAutoMoviePhysicalShapeBox): IBoxTurn[] {
  const extents: readonly number[] = [
    shape.halfExtents.x,
    shape.halfExtents.y,
    shape.halfExtents.z,
  ];
  const back: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareRelative(shape.transform)({
      position: { x: 0, y: 0, z: 0 },
      rotation: AutoMovieEngineQuaternion.identity(),
    });
  const onShape: ReturnType<typeof AutoMovieEngineRigidTransform.prepareCompose> =
    AutoMovieEngineRigidTransform.prepareCompose(shape.transform);
  const aboutUp: ReturnType<typeof AutoMovieEngineQuaternion.prepareAxisAngle> =
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });
  const out: IBoxTurn[] = [];
  for (const pitch of CUBE_PITCHES)
    for (const yaw of [0, 90, 180, 270]) {
      const turn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
        aboutUp(yaw),
        pitch,
      );
      const image: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        turn,
        shape.halfExtents,
      );
      const mapped: readonly number[] = [image.x, image.y, image.z].map(
        Math.abs,
      );
      if (
        mapped.every(
          (value: number, axis: number): boolean =>
            Math.abs(value - extents[axis]!) <= EXTENT,
        )
      ) {
        // The box's symmetry moves the fitted grip face to a different
        // material face. Bind its axis before spinning or checking the grip.
        const direction: IAutoMovieVector3 =
          AutoMovieEngineQuaternion.rotateVector(
            AutoMovieEngineQuaternion.inverse(turn),
            AXES[0]!.unit,
          );
        // All turns are exact quarter-turn permutations. The matching axis
        // has a dot product of one; the others are perpendicular or opposite.
        const axis: IAxisEntry = AXES.find(
          (face): boolean =>
            AutoMovieEngineVector3.dot(face.unit, direction) > 0.5,
        )!;
        out.push({
          axis,
          frame: AutoMovieEngineRigidTransform.prepareCompose(
            onShape({
              position: { x: 0, y: 0, z: 0 },
              rotation: turn,
            }),
          )(back),
        });
      }
    }
  return out;
}

/** The six turns that put each face of a cube up, with the four headings. */
const CUBE_PITCHES: readonly IAutoMovieQuaternion[] = [
  AutoMovieEngineQuaternion.identity(),
  ...[90, -90, 180].map(
    (degrees: number): IAutoMovieQuaternion =>
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(degrees),
  ),
  ...[90, -90].map(
    (degrees: number): IAutoMovieQuaternion =>
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(degrees),
  ),
];

/** Half extents closer than this, metres, count as equal under a turn. */
const EXTENT: number = 1e-9;

function item(
  context: IAutoMovieMotionHumanActionContext,
  requested: IAutoMovieMotionHumanSelectiveSetDown.IItem,
): IAutoMovieResult<ILoose, IAutoMovieMotionError, null> {
  const bound: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, requested.prop);
  if (!bound.success) return bound;
  const reader: IAutoMovieMotionHumanPropReader = bound.value;
  const shape: IAutoMoviePhysicalShapeBox | undefined =
    reader.prop.shapes?.length === 1 && reader.prop.shapes[0]?.kind === "box"
      ? reader.prop.shapes[0]
      : undefined;
  if (
    shape === undefined ||
    reader.prop.fixed === true ||
    reader.prop.mounted !== undefined ||
    reader.prop.worn !== undefined ||
    reader.prop.motion !== undefined ||
    articulated(reader.prop) ||
    reader.holderAt?.(context.offset) !== undefined ||
    reader.mountAt?.(context.offset) !== undefined ||
    !reader.prop.affordances?.some(
      (affordance: IAutoMovieAffordance): boolean =>
        affordance.id === requested.grip &&
        affordance.kind === "handle" &&
        affordance.grip === "precision",
    )
  )
    return refuseHumanMotion(selectiveFinding(
      requested.prop,
      "supply one loose rigid box with a named precision grip",
    ), context.offset);
  return { success: true, value: { id: requested.prop, shape, frame: reader.frame(context.offset) } };
}

function articulated(prop: IAutoMovieMotionHumanProp): boolean {
  return (
    prop.hasArticulations ??
    (prop.articulate !== undefined || prop.articulateSite !== undefined)
  );
}

function preparePlaneGap(
  shape: IAutoMoviePhysicalShape,
  normal: IAutoMovieVector3,
  level: number,
): (frame: IAutoMovieRigidTransform) => number {
  const span: ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeSpan> =
    AutoMovieEnginePhysics.preparePhysicalShapeSpan(shape);
  return (frame: IAutoMovieRigidTransform): number =>
    span(frame, normal)[0] - level;
}

function supported(
  shape: IAutoMoviePhysicalShapeBox,
  frame: IAutoMovieRigidTransform,
  face: IHumanMaterialContactFace,
  gap: ReturnType<typeof preparePlaneGap>,
): boolean {
  const box: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareCompose(frame)(shape.transform);
  const atBox: ReturnType<typeof AutoMovieEngineRigidTransform.prepareCompose> =
    AutoMovieEngineRigidTransform.prepareCompose(box);
  const points: IAutoMovieVector3[] = [];
  for (const x of [-shape.halfExtents.x, shape.halfExtents.x])
    for (const y of [-shape.halfExtents.y, shape.halfExtents.y])
      for (const z of [-shape.halfExtents.z, shape.halfExtents.z])
        points.push(
          atBox({
            position: { x, y, z },
            rotation: AutoMovieEngineQuaternion.identity(),
          }).position,
        );
  if (gap(frame) < -SELECTIVE_SET_DOWN_CONTACT) return false;
  const onFace: ReturnType<typeof prepareHumanMaterialContactPoint> =
    prepareHumanMaterialContactPoint(face);
  return (
    points.filter((point: IAutoMovieVector3): boolean => {
      const hit: ReturnType<ReturnType<typeof prepareHumanMaterialContactPoint>> =
        onFace(point);
      return (
        hit !== undefined &&
        Math.abs(hit.clearance) <= SELECTIVE_SET_DOWN_CONTACT
      );
    }).length >= 4
  );
}

/**
 * The six directions of a box's faces in its own frame, each with the half
 * extent it lies at.
 */
const AXES: readonly IAxisEntry[] = ([
  { unit: { x: 1, y: 0, z: 0 }, extent: "x" },
  { unit: { x: -1, y: 0, z: 0 }, extent: "x" },
  { unit: { x: 0, y: 1, z: 0 }, extent: "y" },
  { unit: { x: 0, y: -1, z: 0 }, extent: "y" },
  { unit: { x: 0, y: 0, z: 1 }, extent: "z" },
  { unit: { x: 0, y: 0, z: -1 }, extent: "z" },
] as const).map((axis): IAxisEntry => ({
  ...axis,
  turn: AutoMovieEngineQuaternion.prepareAxisAngle(axis.unit),
}));

/** One face direction of a box (`AXES`). */
interface IAxisEntry {
  unit: IAutoMovieVector3;
  extent: "x" | "y" | "z";
  turn: ReturnType<typeof AutoMovieEngineQuaternion.prepareAxisAngle>;
}

/** The turns of a plan the planner chooses: by family, its discrete and continuous axes. */
interface IChoice {
  retained: number;
  retainedSpin: number;
  pinch: number;
  spin: number;
  heading: number;
}

/** The hand's keys: the retained item's pinch, the selected item's pinch and the landing wrists. */
interface IKeys {
  retainedOffset: IAutoMovieRigidTransform;
  retainedAxis: IAxisEntry;
  selectedAxis: IAxisEntry;
  first: IAutoMovieRigidTransform;
  second: IAutoMovieRigidTransform;
  destination: IAutoMovieRigidTransform;
}
function selectiveFinding(axis: string, reason: string): IHumanMotionFinding {
  return {
    kind: "affordance",
    axis: `selectiveSetDown.${axis}`,
    value: "unadmitted",
    reason,
    fix: "adjust the loose item geometry, the working hand's reach or the named tabletop mark",
  };
}

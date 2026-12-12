import { readHumanPropBinding } from "../../human-performance-reading/readHumanPropBinding";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import {
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanWardrobe,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { WARDROBE_GRIP_MISS } from "../../apparel/hands/WARDROBE_GRIP_MISS";
import { wardrobeFinding } from "../../apparel/hands/wardrobeFinding";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { prepareVerifyWardrobeGrip } from "../../apparel/hands/prepareVerifyWardrobeGrip";
import { prepareWardrobeArmGrip } from "../../apparel/hands/prepareWardrobeArmGrip";
import { prepareWardrobeGrip } from "../../apparel/hands/prepareWardrobeGrip";
import { prepareWardrobeHandPath } from "../../apparel/hands/prepareWardrobeHandPath";
import { readWardrobeAffordance } from "../../apparel/hands/readWardrobeAffordance";
import { requireWardrobeSleeveMount } from "../../apparel/hands/requireWardrobeSleeveMount";
import { wardrobeAffordanceFrame } from "../../apparel/hands/wardrobeAffordanceFrame";
import { wardrobeTransferDuration } from "../../apparel/hands/wardrobeTransferDuration";
import { prepareHumanArmAnglesAngles } from "../../arm-placement/prepareHumanArmAnglesAngles";
import { trajectoryArmGoal } from "../../arm-placement/trajectoryArmGoal";
import { humanBaseUnder } from "../../partner-contact/humanBaseUnder";
import { wardrobeCollar } from "../wardrobeCollar";
import { wardrobeSleeve } from "../wardrobeSleeve";
import type { Path } from "./Path";
import { heldIn } from "./heldIn";
import { prepareCrossing } from "./prepareCrossing";

/**
 * Pass a free hand through a sleeve on the staged jacket in either direction.
 */
export function thread(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanWardrobe>,
  side: AutoMovieHumanSide,
  reverse: boolean,
  held: boolean,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> {
  const { body, entry, params }: typeof context = context;
  if (heldIn(entry, side) !== undefined)
    return refuseHumanMotion(wardrobeFinding(
      "side",
      side,
      "clear the selected hand before threading the sleeve",
    ));
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, params.prop);
  if (!binding.success) return binding;
  const reader: typeof binding.value = binding.value;
  const wear = readWardrobeAffordance(
    reader.prop,
    "wear",
    "socket",
  );
  if (!wear.success) return wear;
  // A jacket another performer holds open at this performer's collar is
  // where that hold puts it, its wear socket on the collar, so the wearer
  // threads without reading the holder, who reads the wearer (`coatPartner`).
  const collarAt: ReturnType<typeof wardrobeCollar> = wardrobeCollar(context);
  if (!collarAt.success) return withContactWarnings(collarAt, wear);
  const socket: IAutoMovieRigidTransform = wardrobeAffordanceFrame(wear.value);
  const model: IAutoMovieRigidTransform = held
    ? AutoMovieEngineRigidTransform.prepareParent(socket)(
        collarAt.value,
      )
    : reader.frame(context.offset - 1e-6);
  const mounted: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareCompose(model)(socket);
  if (!held) {
    const mountedSleeve = requireWardrobeSleeveMount(
      params.prop,
      AutoMovieEngineVector3.distance(
        mounted.position,
        collarAt.value.position,
      ),
    );
    if (!mountedSleeve.success) return withContactWarnings(mountedSleeve, wear, collarAt);
  }
  const fitted = wardrobeSleeve(
    context,
    reader,
    model,
    side,
  );
  if (!fitted.success) return withContactWarnings(fitted, wear, collarAt);
  const { before, after, passage } = fitted.value;
  const first: IAutoMovieRigidTransform = reverse ? after : before;
  const last: IAutoMovieRigidTransform = reverse ? before : after;
  const home: IAutoMovieRigidTransform = prepareWardrobeGrip(
    body,
    side,
  )(entry.posture);
  const prepare: number = wardrobeTransferDuration(home, first);
  const across: number = wardrobeTransferDuration(first, last);
  const finish: number = prepare + across;
  const total: number = finish + 0.18;
  // Through a jacket a partner holds open, the threaded arm has no further
  // part in the dressing (the partner's release puts the jacket on), so it
  // returns to the arm it entered with: a free-space transfer as long as the
  // reach (the retraction that closes a reach, McNeill 1992), on the same
  // planned trajectory, so it comes down clear of the body instead of being
  // blended back in joint space by the next action. A wearer dressing alone
  // keeps the threaded arm where it is for the next garment act (a zip, a
  // sleeve pulled out), which reaches on from there.
  const back: number = held ? wardrobeTransferDuration(last, home) : 0;
  const end: number = total + back;
  // A demand that leaves the arm out (`trajectoryArmGoal`, the arm on its
  // trajectory) takes no goal of it (`prepareWardrobeArmGrip`). The
  // hold's last second is the hold's own; after it the plan's goal is the
  // entry grip, the trajectory's return's end.
  const crossing: Path = prepareCrossing(
    prepareWardrobeHandPath(home, first),
    prepare,
    prepareWardrobeHandPath(first, last),
    across,
  );
  const place: ReturnType<typeof prepareWardrobeArmGrip> =
    prepareWardrobeArmGrip(body, side);
  const limb: "leftArm" | "rightArm" = side === "left" ? "leftArm" : "rightArm";
  function preparePosture(
    channels?: readonly AutoMovieMotionHumanChannel[],
  ): IAutoMovieMotionHumanActionPlan.Read {
    return channels !== undefined && !channels.includes(limb)
      ? (): IAutoMovieMotionHumanPosture => entry.posture
      : (t: number): IAutoMovieMotionHumanPosture =>
          place(entry.posture, t > total ? home : crossing(t));
  }
  const posture: IAutoMovieMotionHumanActionPlan.Read = preparePosture();
  const verify: ReturnType<typeof prepareVerifyWardrobeGrip> =
    prepareVerifyWardrobeGrip(context, side, WARDROBE_GRIP_MISS);
  const failure = verify(posture(prepare), first, context.offset + prepare) ??
    verify(posture(finish), last, context.offset + finish);
  if (failure !== undefined) return withContactWarnings(failure, wear, collarAt, fitted);
  // The threading arm is laid as one trajectory over the hand's goal
  // (`trajectoryArmGoal`): the planner's reach to the sleeve's near end, then
  // the passage read at every second with branch and swivel continuity, in
  // place of a fresh fit at each second, where two nearly tied solutions
  // let one frame turn the hand over. The checks above read the goal.
  const value = trajectoryArmGoal({
    context,
    side,
    rest: prepareHumanArmAnglesAngles(side)(entry.pose),
    span: { start: 0, ready: prepare, relax: total, end },
    plan: {
      ...humanBaseUnder(context, end),
      events: [
        { name: "sleeveReady", time: prepare },
        {
          name: "sleeveOpening",
          time: (prepare + across * (reverse ? 1 - passage : passage)),
        },
        { name: "sleeveClear", time: finish },
        { name: "relax", time: total },
      ],
      hands: [side],
      posture,
      preparePosture,
    },
  });
  return withContactWarnings({ ...fitted, value }, wear, collarAt);
}

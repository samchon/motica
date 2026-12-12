import { readHumanPropBinding } from "../../human-performance-reading/readHumanPropBinding";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanHeld,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanWardrobe,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { WARDROBE_GRIP_MISS } from "../../apparel/hands/WARDROBE_GRIP_MISS";
import { wardrobeFinding } from "../../apparel/hands/wardrobeFinding";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { prepareVerifyWardrobeGrip } from "../../apparel/hands/prepareVerifyWardrobeGrip";
import { prepareWardrobeArm } from "../../apparel/hands/prepareWardrobeArm";
import { prepareWardrobeGrip } from "../../apparel/hands/prepareWardrobeGrip";
import { prepareWardrobeGripRoll } from "../../apparel/hands/prepareWardrobeGripRoll";
import { prepareWardrobeHandPath } from "../../apparel/hands/prepareWardrobeHandPath";
import { readWardrobeAffordance } from "../../apparel/hands/readWardrobeAffordance";
import { wardrobeAffordanceFrame } from "../../apparel/hands/wardrobeAffordanceFrame";
import { wardrobeContact } from "../../apparel/hands/wardrobeContact";
import { wardrobeTransferDuration } from "../../apparel/hands/wardrobeTransferDuration";
import { readMotionHumanHeld } from "../../compose/motionHumanHeld";
import { humanBaseUnder } from "../../partner-contact/humanBaseUnder";
import { wardrobeCollar } from "../wardrobeCollar";
import { wardrobeSleeve } from "../wardrobeSleeve";
import type { Path } from "./Path";
import { heldIn } from "./heldIn";
import { opposite } from "./opposite";
import { prepareCrossing } from "./prepareCrossing";
import { prepareHolding } from "./prepareHolding";

/**
 * Transport the held jacket and thread the free hand before attaching it.
 */
export function jacket(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanWardrobe>,
  hand: AutoMovieHumanSide,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> {
  const { body, entry, params }: typeof context = context;
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, params.prop);
  if (!binding.success) return binding;
  const reader: typeof binding.value = binding.value;
  const custody: ReturnType<typeof readMotionHumanHeld> = readMotionHumanHeld(
    context,
    hand,
    params.prop,
  );
  if (!custody.success) return custody;
  const held: IAutoMovieMotionHumanHeld.IHeld = custody.value;
  const side: AutoMovieHumanSide = opposite(hand);
  if (heldIn(entry, side) !== undefined)
    return withContactWarnings(refuseHumanMotion(wardrobeFinding(
      "side",
      side,
      "the hand entering the sleeve must be free",
    )), custody);
  const wear = readWardrobeAffordance(
    reader.prop,
    "wear",
    "socket",
  );
  if (!wear.success) return withContactWarnings(wear, custody);
  const collarAt: ReturnType<typeof wardrobeCollar> = wardrobeCollar(context);
  if (!collarAt.success) return withContactWarnings(collarAt, custody, wear);
  const target: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareParent(wardrobeAffordanceFrame(wear.value))(
      collarAt.value,
    );
  const fitted = wardrobeSleeve(context, reader, target, side);
  if (!fitted.success) return withContactWarnings(fitted, custody, wear, collarAt);
  const reach = fitted.value;
  const kept: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareParent(held.frame)(target);
  const carrying: IAutoMovieRigidTransform = prepareWardrobeGrip(
    body,
    hand,
  )(entry.posture);
  const free: IAutoMovieRigidTransform = prepareWardrobeGrip(
    body,
    side,
  )(entry.posture);
  const arrival: number = wardrobeTransferDuration(carrying, kept);
  const across: number = wardrobeTransferDuration(reach.before, reach.after);
  const over: number = arrival + across;
  const finish: number = over + 0.28;
  const end: number = finish + wardrobeTransferDuration(kept, carrying);

  const holding: Path = prepareHolding(
    prepareWardrobeHandPath(carrying, kept),
    arrival,
    prepareWardrobeHandPath(kept, carrying),
    { start: finish, end },
  );

  // The free hand waits above the opening before the axial sleeve crossing.
  const inSleeve: Path = prepareCrossing(
    prepareWardrobeHandPath(free, reach.before),
    arrival,
    prepareWardrobeHandPath(reach.before, reach.after),
    across,
  );
  function baseAt(): IAutoMovieMotionHumanPosture {
    return entry.posture;
  }
  const knots: readonly number[] = [
    arrival,
    arrival + across * reach.passage,
    over,
    finish,
  ];
  const carry: ReturnType<typeof prepareWardrobeArm> =
    prepareWardrobeArm(body, baseAt, hand, holding, end, knots);
  const sleeve: ReturnType<typeof prepareWardrobeArm> =
    prepareWardrobeArm(body, baseAt, side, inSleeve, end, knots);
  function posture(t: number): IAutoMovieMotionHumanPosture {
    return sleeve(carry(entry.posture, t), t);
  }
  const carries: ReturnType<typeof prepareVerifyWardrobeGrip> =
    prepareVerifyWardrobeGrip(context, hand, WARDROBE_GRIP_MISS);
  const threads: ReturnType<typeof prepareVerifyWardrobeGrip> =
    prepareVerifyWardrobeGrip(context, side, WARDROBE_GRIP_MISS);
  const arrived = posture(arrival);
  const failure = carries(arrived, kept, context.offset + arrival) ??
    threads(arrived, reach.before, context.offset + arrival) ??
    threads(posture(over), reach.after, context.offset + over) ??
    carries(posture(finish), kept, context.offset + finish);
  if (failure !== undefined) return withContactWarnings(failure, custody, wear, collarAt, fitted);
  const roll: ReturnType<typeof prepareWardrobeGripRoll> =
    prepareWardrobeGripRoll(body, hand);
  const worn: number = finish / end;
  const base: IAutoMovieMotionHumanActionPlan = humanBaseUnder(context, end);
  const value: IAutoMovieMotionHumanActionPlan = {
    ...base,
    events: [
      { name: "sleeveReady", time: arrival },
      {
        name: "sleeveOpening",
        time: (arrival + across * reach.passage),
      },
      { name: "sleeveClear", time: over },
      { name: "jacketWorn", time: finish },
      { name: "relax", time: end },
    ],
    hands: [hand, side],
    contacts: [
      ...base.contacts,
      {
        ...wardrobeContact(params.prop, hand, 0, worn),
        inHand: (
          ratio: number,
          grip?: IAutoMovieRigidTransform,
        ): IAutoMovieRigidTransform => {
          const t: number = ratio * finish;
          return roll(
            grip === undefined ? posture(t) : entry.posture,
            holding(t),
            t / arrival,
            grip,
          );
        },
      },
    ],
    wears: [{ prop: params.prop, bone: "chest", start: worn }],
    posture,
  };
  return withContactWarnings({ ...fitted, value }, custody, wear, collarAt);
}

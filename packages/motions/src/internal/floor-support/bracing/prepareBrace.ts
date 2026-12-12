import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanArmTarget,
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanVariation,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanVariation } from "../../../authoring/AutoMovieMotionHumanVariation";
import type { IHumanPlan } from "../../action-preparation/IHumanPlan";
import { prepareHumanArmTargetGoal } from "../../arm-targeting/prepareHumanArmTargetGoal";
import { prepareGroundedBalance } from "../../balance-reading/prepareGroundedBalance";
import { prepareHumanBalanceSupport } from "../../balance-reading/prepareHumanBalanceSupport";
import { HUMAN_POSTURE_KNEE } from "../../body-kinematics/HUMAN_POSTURE_KNEE";
import { prepareBraceHandTargets } from "../../body-kinematics/prepareBraceHandTargets";
import { prepareLowerHumanPosture } from "../../body-kinematics/prepareLowerHumanPosture";
import { contact as humanSupportFrameContact } from "../../carrier-support/human-support-frame/contact";
import { prepareStandFeet } from "../../foot-support/prepareStandFeet";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { prepareStandingLegs } from "../../foot-support/prepareStandingLegs";
import { STAND_DROP } from "../../locomotion/STAND_DROP";
import { prepareHumanFramePoint } from "../../reference-frames/prepareHumanFramePoint";
import { prepareHumanTrunkPoseIncline } from "../../trunk-pose/prepareHumanTrunkPoseIncline";
import { AHEAD } from "./AHEAD";
import { ELBOW_OUT } from "./ELBOW_OUT";
import type { FootPart } from "./FootPart";
import type { IBrace } from "./IBrace";
import type { IPlanFootAt } from "./IPlanFootAt";
import { KNEE } from "./KNEE";
import { LEAN } from "./LEAN";
import { LIFT } from "./LIFT";
import { RECEIVE } from "./RECEIVE";
import { SPREAD } from "./SPREAD";
import { STAGGER } from "./STAGGER";
import { SWING_SHARE } from "./SWING_SHARE";
import type { BodyAt as BraceBodyBodyAt } from "./brace-body/BodyAt";
import type { IScope as IBraceBodyScope } from "./brace-body/IScope";
import { braceSupportShift } from "./braceSupportShift";
import { prepareBraceArms } from "./prepareBraceArms";
import { prepareBraceBody } from "./prepareBraceBody";

/**
 * Bracing for an expected impact, push or a falling body: the stance widens and
 * staggers along the line of the coming force, the body lowers and leans into
 * it, and the hands come up in front, all set before the force arrives.
 *
 * People preparing for a predictable perturbation adjust their posture in
 * advance, anticipatory postural adjustments (Massion 1992, Prog Neurobiol
 * 38:35): they enlarge the base of support along the expected force, lower the
 * centre of mass and lean against the force, keeping the feet in place once set
 * (Horak and Nashner 1986, J Neurophysiol 55:1369; Maki and McIlroy 1997, Phys
 * Ther 77:488, on changing the base of support). The goals: the foot on the
 * side away from the force steps back along the force's line by `STAGGER` leg
 * lengths and out until the feet stand a shoulder width apart (a staggered,
 * wider base); the pelvis drops until the knees flex `KNEE` degrees over the
 * middle of the new base, then shifts over the soles to preserve directional
 * support margins. A requested hip or lumbar correction uses the actual
 * bearing sole or soles. The trunk inclines 10 degrees toward the force; and
 * both palms come up ahead of the chest's front surface (its sternum region)
 * along the force, facing it for an `impact` or a `push`, turned up and lower
 * to receive a `catchBody`. The arms rise from the entry's and hold the palms
 * there as one trajectory planned clear of the body
 * (`AutoMovieMotionHumanArmPlanned`, through `gestureHands.planned`), so no
 * forearm passes through the trunk on the way. Step size, drop and lean have no
 * measured source (Massion describes the adjustments, not these magnitudes);
 * each is a skill range read with the performer's style and the take's
 * scatter (`AutoMovieMotionHumanVariation.quantity`), so no two braces stand
 * alike and a novice's vary more than a practised performer's.
 * The rear foot swings with a 3 cm lift and lands flat at the authored set
 * instant. An unweighted hold reuses that prepared body.
 *
 * The force comes from `toward` (a person, prop or point the force comes from)
 * or from straight ahead when absent.
 *
 * Parameter context: The occurrence's context.
 * Parameter props: The authored clock, force source and balance window.
 * Returns: The prepared posture and its contacts.
 */
export function prepareBrace(
  context: IAutoMovieMotionHumanActionContext,
  props: IBrace,
): IAutoMovieResult<IHumanPlan, IAutoMovieMotionError, null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const m: IAutoMovieMotionHumanBody["measure"] = body.measure;
  const { end, set, balanceWindow }: IBrace = props;
  const window: IAutoMovieMotionHumanBalance.Window = balanceWindow ?? null;
  const stagger: IAutoMovieMotionHumanVariation.IQuantified =
    AutoMovieMotionHumanVariation.quantity(context, { range: STAGGER });
  const knee: IAutoMovieMotionHumanVariation.IQuantified =
    AutoMovieMotionHumanVariation.quantity(context, { range: KNEE });
  const leaning: IAutoMovieMotionHumanVariation.IQuantified =
    AutoMovieMotionHumanVariation.quantity(context, { range: LEAN });
  const yaw: number = context.entry.posture.yaw;
  const feet: Record<AutoMovieHumanSide, IAutoMovieVector3> = prepareStandFeet(
    body,
  )(context.entry, yaw).flat;
  const turned: ReturnType<typeof prepareHumanFramePoint> =
    prepareHumanFramePoint({ origin: { x: 0, y: 0, z: 0 }, yaw });
  const middle: IAutoMovieVector3 = {
    x: (feet.left.x + feet.right.x) / 2,
    y: 0,
    z: (feet.left.z + feet.right.z) / 2,
  };

  // The force's line: toward the source, on the floor.
  const aimed: ReturnType<ReturnType<typeof context.prepareAim>> | undefined =
    props.toward === undefined ? undefined : context.prepareAim(props.toward)(context.offset);
  if (aimed?.success === false) return aimed;
  const source: IAutoMovieVector3 =
    aimed === undefined
      ? prepareHumanFramePoint({ origin: middle, yaw })({ x: 0, y: 0, z: 1 })
      : aimed.value.point;
  const toward: IAutoMovieVector3 = AutoMovieEngineVector3.normalize({
    x: source.x - middle.x,
    y: 0,
    z: source.z - middle.z,
  });
  const left: IAutoMovieVector3 = turned({ x: 1, y: 0, z: 0 });

  // The foot farther from the source steps back along the line and out.
  const back: AutoMovieHumanSide =
    AutoMovieEngineVector3.dot(
      AutoMovieEngineVector3.subtract(feet.left, feet.right),
      toward,
    ) < 0
      ? "left"
      : "right";
  const out: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    left,
    back === "left" ? 1 : -1,
  );
  const leg: number = m.thigh + m.shank;
  const across: number = Math.abs(
    AutoMovieEngineVector3.dot(
      AutoMovieEngineVector3.subtract(feet.left, feet.right),
      out,
    ),
  );
  const widen: number = Math.max(0, 2 * m.shoulderHalfWidth - across);
  const placed: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    feet[back],
    AutoMovieEngineVector3.add(
      AutoMovieEngineVector3.scale(toward, -stagger.value * leg),
      AutoMovieEngineVector3.scale(out, widen),
    ),
  );
  const swing: IBraceBodyScope["swing"] = {
    start: set - SWING_SHARE * set,
    end: set,
  };
  const {
    share,
  }: ReturnType<typeof AutoMovieEngineMotionSampling.prepareMinimumJerk> =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  function prepareFootAt(side: AutoMovieHumanSide): (t: number) => IPlanFootAt {
    const standing: IAutoMovieVector3 = feet[side];
    const landing: ReturnType<typeof AutoMovieEngineVector3.prepareLerp> =
      AutoMovieEngineVector3.prepareLerp(standing, placed);
    const stepping: boolean = side === back;
    return (t: number): IPlanFootAt => {
      if (!stepping || t < swing.start)
        return { ankle: standing, planted: true };
      if (swing.end <= t) return { ankle: placed, planted: true };
      const u: number = (t - swing.start) / (swing.end - swing.start);
      const ankle: IAutoMovieVector3 = landing(share(u));
      return {
        ankle: { ...ankle, y: ankle.y + LIFT * Math.sin(Math.PI * u) },
        planted: false,
      };
    };
  }
  const footAt: IBraceBodyScope["footAt"] = {
    left: prepareFootAt("left"),
    right: prepareFootAt("right"),
  };

  // The pelvis settles over the new base, lowered; the trunk leans into the force.
  const centre: IAutoMovieVector3 = turned({
    x:
      (body.rest[AutoMovieEngineBoneIndex.leftFoot]!.x +
        body.rest[AutoMovieEngineBoneIndex.rightFoot]!.x) /
      2,
    y: 0,
    z:
      (body.rest[AutoMovieEngineBoneIndex.leftFoot]!.z +
        body.rest[AutoMovieEngineBoneIndex.rightFoot]!.z) /
      2,
  });
  const settled: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
    feet[back === "left" ? "right" : "left"],
    placed,
  )(0.5);
  const start: IAutoMovieVector3 = context.entry.posture.root;
  const bent: number = Math.sqrt(
    m.thigh * m.thigh +
      m.shank * m.shank +
      2 * m.thigh * m.shank * Math.cos((knee.value * Math.PI) / 180),
  );
  const lean: number = leaning.value;
  const forward: number =
    (Math.atan2(toward.x, toward.z) * 180) / Math.PI - yaw;
  const upright: IAutoMovieMotionHumanPosture["joints"] = body.upright.joints;
  const relaxed: IAutoMovieMotionHumanPosture["joints"] = {
    ...body.relaxed,
    ...upright,
  };
  const legsAt: ReturnType<ReturnType<typeof prepareStandingLegs>> =
    prepareStandingLegs(body)(yaw);
  const bearing: number = Math.cos((forward * Math.PI) / 180);

  const requests: ReturnType<typeof prepareBraceHandTargets> =
    prepareBraceHandTargets({
      body,
      m,
      kind: props.kind,
      toward,
      left,
      AHEAD,
      SPREAD,
      RECEIVE,
      ELBOW_OUT,
    });

  // Fit the set key against the sole outline and the mass of the raised arms.
  const goal: IAutoMovieVector3 = ((): IAutoMovieVector3 => {
    const tilt: ReturnType<ReturnType<typeof prepareHumanTrunkPoseIncline>> =
      prepareHumanTrunkPoseIncline()(relaxed, lean * bearing);
    const lowerOnto: ReturnType<ReturnType<typeof prepareLowerHumanPosture>> =
      prepareLowerHumanPosture(body)(HUMAN_POSTURE_KNEE);
    function setAt(root: IAutoMovieVector3): IAutoMovieMotionHumanPosture {
      return lowerOnto({
        root,
        yaw,
        pitch: tilt.pitch,
        roll: 0,
        joints: tilt.joints,
        limbs: legsAt(root, {
          left: back === "left" ? placed : feet.left,
          right: back === "right" ? placed : feet.right,
        }),
      });
    }
    const at: IAutoMovieVector3 = {
      x: settled.x - centre.x,
      y: settled.y - m.ankleHeight - STAND_DROP - (leg - bent),
      z: settled.z - centre.z,
    };
    const initial: IAutoMovieMotionHumanPosture = setAt(at);
    const [leftTarget, rightTarget]: IAutoMovieMotionHumanArmTarget.ISided[] =
      requests(initial);
    const leftArm: ReturnType<ReturnType<typeof prepareHumanArmTargetGoal>> =
      prepareHumanArmTargetGoal(body, "left")(leftTarget!);
    const rightArm: ReturnType<ReturnType<typeof prepareHumanArmTargetGoal>> =
      prepareHumanArmTargetGoal(body, "right")(rightTarget!);
    const supportOf: ReturnType<typeof prepareHumanBalanceSupport> =
      prepareHumanBalanceSupport(body);
    const support: IAutoMovieMotionHumanBalance.ISupport = supportOf({
      ...initial,
      limbs: { ...initial.limbs, leftArm, rightArm },
    });
    const shift: IAutoMovieVector3 = braceSupportShift(
      supportOf(context.entry.posture),
      support,
      left,
      AutoMovieEngineVector3.scale(toward, -1),
      leg,
    );
    return setAt(AutoMovieEngineVector3.add(at, shift)).root;
  })();

  const adjust: ReturnType<typeof prepareGroundedBalance> =
    prepareGroundedBalance(body, window, (t: number) =>
      t > swing.start && t < swing.end
        ? [back === "left" ? "right" : "left"]
        : ["left", "right"],
    );

  if (!adjust.success) return withContactWarnings(adjust, aimed);
  const bodyAt: BraceBodyBodyAt = prepareBraceBody({
    body,
    end,
    yaw,
    start,
    goal,
    relaxed,
    lean,
    bearing,
    footAt,
    legsAt,
    adjust: adjust.value,
    window,
    swing,
    back,
  });
  const written: ReturnType<typeof prepareBraceArms> = prepareBraceArms({
    context,
    body,
    end,
    bodyAt,
    set,
    requests,
  });
  if (!written.success) return withContactWarnings(written, aimed, adjust);
  const arms: typeof written.value = written.value;
  const rear: FootPart = back === "left" ? "leftFoot" : "rightFoot";
  const front: FootPart = back === "left" ? "rightFoot" : "leftFoot";
  const rearSupport: IAutoMovieMotionHumanContactWindow.ISupport =
    humanSupportFrameContact(context, rear);
  const contacts: readonly IAutoMovieMotionHumanContactWindow[] = [
    {
      part: front,
      kind: "plant",
      start: 0,
      end: 1,
      support: humanSupportFrameContact(context, front),
    },
    {
      part: rear,
      kind: "plant",
      start: 0,
      end: swing.start / end,
      support: rearSupport,
    },
    {
      part: rear,
      kind: "plant",
      start: set / end,
      end: 1,
      support: rearSupport,
    },
  ];
  // Reuse the settled stance unless an explicit balance window owns it.
  const held: IAutoMovieMotionHumanPosture | undefined =
    window === null ? bodyAt(set) : undefined;
  const value: IHumanPlan = {
    end,
    events: [],
    contacts,
    hands: ["left", "right"],
    variations: [stagger.use, knee.use, leaning.use],
    ...(balanceWindow === undefined ? {} : { balanceWindow }),
    posture: (t: number): IAutoMovieMotionHumanPosture =>
      arms(held !== undefined && t >= set ? held : bodyAt(t), t),
  };
  return withContactWarnings({ ...written, value }, aimed, adjust);
}

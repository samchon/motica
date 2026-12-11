import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionClock,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanMartialArt,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieMotionHumanVariation,
  IAutoMovieMotionManner,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDominance } from "../../authoring/AutoMovieMotionHumanDominance";
import { HUMAN_POSTURE_KNEE } from "../body-kinematics/HUMAN_POSTURE_KNEE";
import { oppositeHumanSide } from "../body-kinematics/oppositeHumanSide";
import { prepareLowerHumanPosture } from "../body-kinematics/prepareLowerHumanPosture";
import { prepareHumanFrame } from "../floor-support/crawl/prepareHumanFrame";
import { prepareMotionClock } from "../floor-support/kneeling/prepareMotionClock";
import { HumanFootRotation } from "../foot-support/HumanFootRotation";
import { humanFootPitch } from "../foot-support/humanFootPitch";
import { prepareHumanFootOffset } from "../jump/prepareHumanFootOffset";
import { prepareHumanLegArc } from "../limb-chain-placement/prepareHumanLegArc";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { composeMotionHumanAction } from "../phase-clock/composeMotionHumanAction";
import type { IHumanFramePrepared } from "../stair-contact/IHumanFramePrepared";
import { humanBaseStill } from "../stance-preparation/humanBaseStill";
import { handEffectorFrame } from "../striking-body/handEffectorFrame";
import {
  prepareStrikingFootPoint,
} from "../striking-guard/prepareStrikingFootPoint";
import { prepareStrikingStanceSink } from "../striking-guard/prepareStrikingStanceSink";
import { readStrikingStanceFacing } from "../striking-guard/readStrikingStanceFacing";
import { prepareStrikingLegGoal } from "../striking-legs/prepareStrikingLegGoal";
import { readStrikingLegBend } from "../striking-legs/readStrikingLegBend";
import { readStrikingEntryFeet } from "../striking-target/readStrikingEntryFeet";
import type { IMartialArtArmKey } from "./IMartialArtArmKey";
import type { IMartialArtPlan } from "./IMartialArtPlan";
import { FORM } from "./martial-art-stance-forms/FORM";
import { GUARDS } from "./martial-art-stance-forms/GUARDS";
import type { IForm } from "./martial-art-stance-forms/IForm";
import type { IGuard } from "./martial-art-stance-forms/IGuard";
import type { Kind } from "./martial-art-stance-forms/Kind";
import { martialArtGuardSite } from "./martialArtGuardSite";
import { martialArtStanceClock } from "./martialArtStanceClock";
import { prepareMartialArtShoulderFrame } from "./prepareMartialArtShoulderFrame";
import { prepareMartialArtStanceTurn } from "./prepareMartialArtStanceTurn";
import { readMartialArtQuantity } from "./readMartialArtQuantity";

/**
 * A lead step into two linked planted weight shifts and a return to entry. The
 * karate form links a front and back stance with a chambered fist and a
 * switching arm path. Tai chi links a forward shift and a rollback with open
 * palms and comparatively quiet torso carriage. The Shotokan stepping study and
 * the tai chi push case study distinguish the movement families. The taekwondo
 * reset turns a bladed, upright stance under a low sparring guard; the Muay
 * Thai reset keeps a square, lower stance under a high guard. The capoeira
 * ginga steps the lead foot back behind the middle of the stance, the third
 * corner of its triangle, and returns; the sumo shiko lifts the foot high to
 * the side and stamps it down wide; the wing chun stance takes a short step
 * under the centreline guard. A guard rises with the lead step, holds through
 * both transfers and lowers on the return. All blocking values are provisional
 * choices for the take.
 * Parameter context: The martial-art law's actual entering pose and body.
 * Parameter kind: Which form phrase to author.
 * Parameter hold: Seconds to hold the second stance before the return.
 * Parameter manner: Timing and extent modifiers from the action's shared manner.
 * Returns: The support phrase and the places its arms reach on the same
 * timeline, each read in its shoulder's frame where the stance stands it at
 * the key.
 * ://pubmed.ncbi.nlm.nih.gov/34269821/
 * ://pmc.ncbi.nlm.nih.gov/articles/PMC1724683/
 * @see https://pubmed.ncbi.nlm.nih.gov/34269821/
 * @see https://pmc.ncbi.nlm.nih.gov/articles/PMC1724683/
 */
export function MartialArtStancePhrase(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanMartialArt.IParams>,
  kind: Kind,
  hold: number,
  manner: IAutoMovieMotionManner.IModifiers,
): IAutoMovieResult<IMartialArtPlan, IAutoMovieMotionError, IMartialArtPlan | null> {
  const { body, entry, params } = context;
  const m: typeof body.measure = body.measure;
  // The form's blocking, as deep and as quick as this practitioner takes it
  // in this take.
  const blocked: IForm = FORM[kind];
  const depthQ: IAutoMovieMotionHumanVariation.IQuantified =
    readMartialArtQuantity(context, "depth");
  const tempoQ: IAutoMovieMotionHumanVariation.IQuantified =
    readMartialArtQuantity(context, "tempo");
  const depth: number = depthQ.value;
  const tempo: number = tempoQ.value;
  const form: IForm = {
    ...blocked,
    stride: blocked.stride * depth,
    knee: blocked.knee * depth,
    step: blocked.step * tempo,
    shift: [blocked.shift[0] * tempo, blocked.shift[1] * tempo],
  };
  const karate: boolean = form.arms === "karate";
  // Absent, the lead is the foot opposite the dominant hand.
  const lead: AutoMovieHumanSide =
    params.lead ??
    AutoMovieMotionHumanDominance.other(AutoMovieMotionHumanDominance.hand(context));
  const rear: AutoMovieHumanSide = oppositeHumanSide(lead);
  const feet: ReturnType<typeof readStrikingEntryFeet> =
    readStrikingEntryFeet(entry);
  const sole: Record<AutoMovieHumanSide, IAutoMovieVector3> = {
    left: prepareHumanFootOffset(body, "left", "ball")(),
    right: prepareHumanFootOffset(body, "right", "ball")(),
  };
  const start: IAutoMovieMotionHumanPosture = entry.posture;
  const axis: ReturnType<typeof prepareHumanFrame> = prepareHumanFrame({
    origin: feet[rear].ankle,
    yaw: start.yaw,
  });
  const oldLead: IAutoMovieVector3 = axis.local(feet[lead].ankle);
  // The ginga steps back to its triangle's third corner; the shiko widens.
  const reach: number = form.stride * m.stature * manner.extent;
  const finish: IAutoMovieMotionHumanFoot.IPlacement = {
    ankle: axis.point({
      ...oldLead,
      x: form.lateral
        ? oldLead.x + (lead === "left" ? reach : -reach)
        : oldLead.x / (form.stride < 0 ? 2 : 1),
      z:
        form.stride < 0
          ? reach
          : form.lateral
            ? oldLead.z
            : Math.max(oldLead.z, reach),
    }),
    rotation: HumanFootRotation(start.yaw, humanFootPitch(feet[lead].rotation)),
  };
  const advanceFoot: ReturnType<typeof prepareHumanLegArc> = prepareHumanLegArc(
    feet[lead],
    finish,
    (form.lift ?? 0.025) * m.stature,
  );
  const pointFoot: ReturnType<typeof prepareStrikingFootPoint> =
    prepareStrikingFootPoint(body, lead);
  const centreAt: ReturnType<typeof AutoMovieEngineVector3.prepareLerp> =
    AutoMovieEngineVector3.prepareLerp(feet[rear].ankle, finish.ankle);
  const turn: ReturnType<typeof prepareMartialArtStanceTurn> =
    prepareMartialArtStanceTurn(form, lead);
  const sinkAt: ReturnType<typeof prepareStrikingStanceSink> =
    prepareStrikingStanceSink(body, form.knee);
  const planted: Record<AutoMovieHumanSide, IAutoMovieVector3> =
    lead === "left"
      ? { left: finish.ankle, right: feet.right.ankle }
      : { left: feet.left.ankle, right: finish.ankle };
  const bearing: IAutoMovieHumanLimbGoal = prepareStrikingLegGoal(
    feet[rear].ankle,
    readStrikingLegBend(body, feet[rear]),
    feet[rear].rotation,
    true,
    sole[rear],
  );
  const phrase: ReturnType<typeof martialArtStanceClock> = martialArtStanceClock(
    form,
    hold,
    manner,
    context.offset,
  );
  if (!phrase.success) return phrase;
  const clock: IAutoMovieMotionClock = phrase.value;

  const open: (t: number) => number = clock.envelope(
    ["start", "ready"],
    ["relax", "end"],
  );
  const fore: ReturnType<typeof prepareMotionClock> = prepareMotionClock(
    clock,
    "strokeStart",
    "stroke",
  );
  const back: ReturnType<typeof prepareMotionClock> = prepareMotionClock(
    clock,
    "stroke",
    "strokeEnd",
  );
  const span: Record<"start" | "ready" | "relax" | "end", number> = {
    start: clock.time("start"),
    ready: clock.time("ready"),
    relax: clock.time("relax"),
    end: clock.time("end"),
  };
  const lower = prepareLowerHumanPosture(body);
  const contact: IAutoMovieMotionHumanContactWindow[] = [
    {
      part: `${rear}Foot`,
      kind: "plant",
      start: 0,
      end: 1,
      support: { kind: "ground" },
    },
    {
      part: `${lead}Foot`,
      kind: "plant",
      start: span.ready / clock.end,
      end: span.relax / clock.end,
      support: { kind: "ground" },
    },
  ];
  const legs: IAutoMovieMotionHumanPrimitive = {
    channels: ["root", "trunk", "leftLeg", "rightLeg"],
    start: 0,
    end: clock.end,
    write: (
      posture: IAutoMovieMotionHumanPosture,
      t: number,
      _before?: IAutoMovieMotionHumanPrimitive.Reader,
    ): IAutoMovieMotionHumanPosture => {
      const shown: number = open(t);
      const advance: number = fore.progress(t);
      const recover: number = back.progress(t);
      const transfer: number =
        form.weight[0] + form.weight[1] * advance - form.weight[2] * recover;
      // The moving foot points its toes in the air (`StrikingFootPoint`).
      const moving: IAutoMovieMotionHumanFoot.IPlacement = pointFoot(
        advanceFoot(shown),
        Math.sin(Math.PI * shown),
      );
      const centre: IAutoMovieVector3 = centreAt(transfer);
      const yaw: number = start.yaw + turn(shown, recover);

      const horizontal: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
        posture.root,
        { ...centre, y: posture.root.y },
      )(shown);
      const sink: number = sinkAt(centre, yaw, planted);
      const joints: IAutoMovieMotionHumanPosture["joints"] =
        readStrikingStanceFacing(posture.joints, yaw - start.yaw);
      // These forms bear on the visible sole. The generic striking goals
      // lock the MTP joint above it, so an ankle rotated by the range fit
      // can leave that joint fixed while shifting the ball on the floor.
      const stepping: IAutoMovieHumanLimbGoal = prepareStrikingLegGoal(
        moving.ankle,
        readStrikingLegBend(body, moving),
        moving.rotation,
        shown === 0 || shown === 1,
        sole[lead],
      );
      const goals: IAutoMovieMotionHumanPosture["limbs"] =
        lead === "left"
          ? { leftLeg: stepping, rightLeg: { ...bearing } }
          : { leftLeg: { ...bearing }, rightLeg: stepping };
      const minimumKnee: number =
        HUMAN_POSTURE_KNEE + shown * (form.knee - HUMAN_POSTURE_KNEE);
      return lower(minimumKnee)({
        ...posture,
        root: {
          ...horizontal,
          y: horizontal.y + Math.min(0, sink - start.root.y) * shown,
        },
        yaw,
        joints,
        limbs: { ...posture.limbs, ...goals },
      });
    },
  };
  const composition: ReturnType<typeof composeMotionHumanAction> =
    withContactWarnings(composeMotionHumanAction({
      base: humanBaseStill(clock.end, start, contact),
      clock,
      primitives: [legs],
    }), phrase);
  const variations: readonly IAutoMovieMotionHumanVariation.IUse[] = [
    depthQ.use,
    tempoQ.use,
  ];
  if (!composition.success)
    return {
      ...composition,
      value: composition.value === null ? null : { plan: { ...composition.value, variations } },
    };
  const composed: IAutoMovieMotionHumanActionPlan = {
    ...composition.value,
    variations,
  };
  const guard: IGuard | undefined =
    form.arms === "highGuard" ||
    form.arms === "lowGuard" ||
    form.arms === "centreline"
      ? GUARDS[form.arms]
      : undefined;
  const fist: boolean = karate || guard !== undefined;
  // Hand sites ride the lowering torso: each is read in its shoulder's frame
  // where the stance stands it at the key. The shared grid's standing heights
  // would lift the hands relative to the shoulders as the stance sinks.
  const shoulder: ReturnType<typeof prepareMartialArtShoulderFrame> =
    prepareMartialArtShoulderFrame(body, composed);
  const ahead: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };
  const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
  const arm: number = m.upperArm + m.forearm;
  const ready: number = clock.time("ready");
  const stroke: number = clock.time("stroke");
  const strokeStart: number = clock.time("strokeStart");
  const strokeEnd: number = clock.time("strokeEnd");
  const relax: number = clock.time("relax");
  function keys(side: AutoMovieHumanSide): IMartialArtArmKey[] {
    const outward: number = side === "left" ? 1 : -1;
    const near: IAutoMovieVector3 = {
      x: (karate ? 0.75 : -0.5) * outward * m.forearmRadius,
      y: (karate ? -0.72 : -0.34) * m.upperArm,
      z: (karate ? 0.25 : 0.32) * arm,
    };
    const far: IAutoMovieVector3 = {
      x: (karate ? -0.5 : 0) * outward * m.forearmRadius,
      y: -0.22 * m.upperArm,
      z: (karate ? 0.62 : 0.65) * arm,
    };
    // A guard's fist stands knuckles ahead, its palm to the midline; a karate
    // fist lies palm up at its chamber and palm down out ahead; an open tai
    // chi palm faces ahead with its fingers up.
    const placed = (
      site: IAutoMovieVector3,
      at: number,
      end: number | undefined,
      palm: (frame: IHumanFramePrepared) => IAutoMovieVector3,
      fingers: (frame: IHumanFramePrepared) => IAutoMovieVector3,
    ): IMartialArtArmKey => {
      const { frame } = shoulder(side, at);
      return {
        start: at,
        ...(end === undefined ? {} : { end }),
        transform: handEffectorFrame(
          frame.point(site),
          palm(frame),
          fingers(frame),
        ),
        extended: false,
      };
    };
    const forward = (frame: IHumanFramePrepared): IAutoMovieVector3 =>
      frame.direction(ahead);
    // A guard holds one site from the lead step to the return
    // (`martialArtGuardSite`).
    if (guard !== undefined)
      return [
        placed(
          martialArtGuardSite(side === lead ? guard.lead : guard.rear, side, m),
          ready,
          relax,
          (frame: IHumanFramePrepared): IAutoMovieVector3 =>
            frame.direction({ x: -outward, y: 0, z: 0 }),
          forward,
        ),
      ];
    if (karate) {
      // The lead fist strikes out with the lead step and draws back over the
      // recovery as the rear fist strikes out.
      const chamber = (at: number, end: number): IMartialArtArmKey =>
        placed(near, at, end, () => up, forward);
      const struck = (at: number, end: number): IMartialArtArmKey =>
        placed(far, at, end, () => AutoMovieEngineVector3.scale(up, -1), forward);
      return side === lead
        ? [struck(ready, stroke), chamber(strokeEnd, relax)]
        : [chamber(ready, stroke), struck(strokeEnd, relax)];
    }
    // The tai chi palms push out over the forward shift and draw back over
    // the rollback.
    const palm = (
      site: IAutoMovieVector3,
      at: number,
      end: number | undefined,
    ): IMartialArtArmKey => placed(site, at, end, forward, () => up);
    return [
      palm(near, ready, strokeStart),
      palm(far, stroke, undefined),
      palm(near, strokeEnd, relax),
    ];
  }
  return {
    ...composition,
    value: {
      plan: composed,
      arms: {
        keys: { left: keys("left"), right: keys("right") },
        shape: fist ? "fist" : "flat",
        elbow: fist ? "tucked" : "front",
      },
    },
  };
}

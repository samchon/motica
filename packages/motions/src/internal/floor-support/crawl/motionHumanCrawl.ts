import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionClock,
  IAutoMovieMotionClockInstant,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanCrawl,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieMotionManner,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanPlan } from "../../action-preparation/IHumanPlan";
import { placeHumanActionResult } from "../../action-preparation/placeHumanActionResult";
import { contact as humanSupportFrameContact } from "../../carrier-support/human-support-frame/contact";
import { prepareHumanFootOffset } from "../../jump/prepareHumanFootOffset";
import { declared as humanPhysicsDeclared } from "../../law/human-physics/declared";
import { fromClock as humanPhysicsFromClock } from "../../law/human-physics/fromClock";
import { prepareDuring as humanPhysicsPrepareDuring } from "../../law/human-physics/prepareDuring";
import { composeMotionHumanAction } from "../../phase-clock/composeMotionHumanAction";
import { motionClock } from "../../phase-clock/motionClock";
import { readMotionManner } from "../../phase-clock/readMotionManner";
import { prepareHumanFrameLocal } from "../../reference-frames/prepareHumanFrameLocal";
import { humanBaseStill } from "../../stance-preparation/humanBaseStill";
import type { IFloorEntryStart } from "../IFloorEntryStart";
import { prepareBearingTrunkBalance } from "../bracing/prepareBearingTrunkBalance";
import { prepareDryKneeSupport } from "../kneeling/prepareDryKneeSupport";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { prepareFloorEntryReference } from "../prepareFloorEntryReference";
import { CRAWL_ARM } from "./CRAWL_ARM";
import { CRAWL_CYCLE } from "./CRAWL_CYCLE";
import { CRAWL_DOWN } from "./CRAWL_DOWN";
import { CRAWL_DUTY } from "./CRAWL_DUTY";
import { CRAWL_HOVER } from "./CRAWL_HOVER";
import { CRAWL_KNEE_LIFT } from "./CRAWL_KNEE_LIFT";
import { CRAWL_LIFT } from "./CRAWL_LIFT";
import { CRAWL_PHASES } from "./CRAWL_PHASES";
import { CRAWL_STRIDE } from "./CRAWL_STRIDE";
import type { ICrawlDescentInput } from "./ICrawlDescentInput";
import type { ICrawlSwing } from "./ICrawlSwing";
import { crawlContacts } from "./crawlContacts";
import { crawlCorrected } from "./crawlCorrected";
import { crawlCrawling } from "./crawlCrawling";
import { crawlFootPlacing } from "./crawlFootPlacing";
import { crawlKneeling } from "./crawlKneeling";
import { crawlLanded } from "./crawlLanded";
import { crawlNominal } from "./crawlNominal";
import { crawlPitch } from "./crawlPitch";
import { crawlPosed } from "./crawlPosed";
import { crawlPrint } from "./crawlPrint";
import { crawlSolvedPitch } from "./crawlSolvedPitch";
import { crawlTrajectory } from "./crawlTrajectory";
import { crawlUnder } from "./crawlUnder";
import { crawlWayDown } from "./crawlWayDown";
import { crawlWhole } from "./crawlWhole";
import { findCrawlWristOffsets } from "./findCrawlWristOffsets";
import { humanFrameForward } from "./humanFrameForward";
import { prepareCrawlLaidPalms } from "./prepareCrawlLaidPalms";
import { prepareCrawlRootForHips } from "./prepareCrawlRootForHips";
import type { prepareHumanFootAt } from "./prepareHumanFootAt";
import { resolvePlantedCrawlFoot } from "./resolvePlantedCrawlFoot";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";

/**
 * Prepare a prone crawl from standing or an existing floor base. Knees and
 * bear share the diagonal contact and travel trajectory.
 */
export function motionHumanCrawl(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCrawl.IParams>,
): IAutoMovieResult<IHumanPlan, IAutoMovieMotionError, IHumanPlan | null> {
  const bear: boolean = context.params.kind === "bear";
  const body: IAutoMovieMotionHumanBody = context.body;
  const m: IAutoMovieMotionHumanBody["measure"] = body.measure;
  const count = admitHumanNumericRange(
    "count",
    context.params.count ?? 3,
    { kind: "range", minimum: 1, maximum: null, whole: true, unit: "" },
  );
  if (!count.success) return count;
  const cycles = count.value;
  const timingManner: ReturnType<typeof readMotionManner> = readMotionManner(context, context.params.manner);
  if (!timingManner.success) return timingManner;
  const modifiers: IAutoMovieMotionManner.IModifiers = timingManner.value;

  // Entered on the knees or crouched over the hands, the crawl measures
  // from a stance over the entry's hips and gets down from the entry.
  const opening: ReturnType<typeof prepareFloorEntryReference> = prepareFloorEntryReference(context, "crawl", "hips");
  if (!opening.success) return opening;
  const { standing, entered }: IFloorEntryStart = opening.value;
  const yaw: number = standing.yaw;
  const measured: IAutoMovieMotionHumanFrame = {
    origin: { ...standing.root, y: 0 },
    yaw,
  };
  const forward: IAutoMovieVector3 = humanFrameForward(yaw);

  // Each wrist over its flat palm on the floor, floor frame from the palm;
  // the body tilted by a pitch, and the root under its hip joints.
  const wrists: Record<AutoMovieHumanSide, IAutoMovieVector3> =
    findCrawlWristOffsets(body, standing, forward);
  const laid: ReturnType<typeof prepareCrawlLaidPalms> =
    prepareCrawlLaidPalms(body, forward);
  const posed: (
    degrees: number,
  ) => (ratio: number, hike?: number) => IAutoMovieMotionHumanPosture =
    crawlPosed({ body, yaw });
  const rootFor: ReturnType<typeof prepareCrawlRootForHips> =
    prepareCrawlRootForHips(body);

  // The trunk's pitch: the one that puts the posed shoulders an arm at
  // `CrawlData.ARM` of its length over the wrists, the hip joints a thigh over the
  // knees, which a bear crawl holds `CrawlData.HOVER` off the floor.
  const knee: number = m.shankRadius + (bear ? CRAWL_HOVER : 0);
  const hipY: number = knee + m.thigh;
  const shoulderY: number =
    (wrists.left.y + wrists.right.y) / 2 +
    CRAWL_ARM * (m.upperArm + m.forearm);
  const solved: ReturnType<typeof crawlPitch> = crawlSolvedPitch({
    body,
    measured,
    hipY,
    shoulderY,
    posed,
  });
  const pitch: number = solved.pitch;
  const bones: ReturnType<typeof crawlPitch>["bones"] = solved.bones;
  const localOf: ReturnType<typeof prepareHumanFrameLocal> =
    prepareHumanFrameLocal(measured);
  function local(bone: AutoMovieHumanoidBone): IAutoMovieVector3 {
    return localOf(bones[AutoMovieEngineBoneIndex[bone]]!.worldPosition);
  }

  // Nominal limb places relative to the hips' travel, floor frame: each
  // palm where its wrist stands under the shoulder, each knee under its
  // hip joint.
  const under: (side: AutoMovieHumanSide) => IAutoMovieVector3 = crawlUnder({
    local,
    wrists,
  });
  const nominal: Record<IAutoMovieMotionHumanCrawl.Limb, IAutoMovieVector3> =
    crawlNominal({ under, local, knee });

  // The gait: the cycle, the stride, the swing.
  const period: number =
    CRAWL_CYCLE * Math.sqrt(m.hipHeight / 0.93) * modifiers.tempo;
  const stride: number = CRAWL_STRIDE * m.thigh;
  const speed: number = stride / period;
  const swing: number = (1 - CRAWL_DUTY) * period;

  // A limb's floor point: footprint j sits a stride ahead of j - 1, centred
  // on its stance, the first ones side by side where the limbs land. A
  // stance runs from the swing's end, `CrawlData.PHASES + 1 - CrawlData.DUTY`, for `CrawlData.DUTY` of
  // the cycle, so its middle is `CrawlData.DUTY / 2` before the next swing's start.
  function prepareCentred(phase: number): (j: number) => number {
    return (j: number): number => j + phase - CRAWL_DUTY / 2;
  }
  const leftHandPhase: number = CRAWL_PHASES.leftHand;
  const rightHandPhase: number = CRAWL_PHASES.rightHand;
  const leftKneePhase: number = CRAWL_PHASES.leftKnee;
  const rightKneePhase: number = CRAWL_PHASES.rightKnee;
  const leftHandCentre = prepareCentred(leftHandPhase);
  const rightHandCentre = prepareCentred(rightHandPhase);
  const leftKneeCentre = prepareCentred(leftKneePhase);
  const rightKneeCentre = prepareCentred(rightKneePhase);
  const landed: number = crawlLanded([
    leftHandCentre,
    rightHandCentre,
    leftKneeCentre,
    rightKneeCentre,
  ]);

  // Each foot tucked on its toes behind its knee, solved once and carried
  // with the knee, the crawl standing where the tucked balls are the
  // standing ones, so the feet stay where they stood as the body gets down.
  const { frame, tucks }: ReturnType<typeof resolvePlantedCrawlFoot> =
    resolvePlantedCrawlFoot(
      body,
      standing,
      measured,
      { left: nominal.leftKnee, right: nominal.rightKnee },
      stride * landed,
    );

  // Only the contact point changes as each tucked foot follows its knee.
  const placing: (
    side: AutoMovieHumanSide,
  ) => ReturnType<ReturnType<typeof prepareHumanFootAt>> = crawlFootPlacing({
    body,
    tucks,
  });
  const placements: Record<AutoMovieHumanSide, ReturnType<typeof placing>> = {
    left: placing("left"),
    right: placing("right"),
  };
  const footContacts: Record<AutoMovieHumanSide, IAutoMovieVector3> = {
    left: prepareHumanFootOffset(body, "left", "mtp")(),
    right: prepareHumanFootOffset(body, "right", "mtp")(),
  };
  const print = crawlPrint({ frame, stride, landed });
  const prints = {
    leftHand: print(nominal.leftHand, leftHandCentre),
    rightHand: print(nominal.rightHand, rightHandCentre),
    leftKnee: print(nominal.leftKnee, leftKneeCentre),
    rightKnee: print(nominal.rightKnee, rightKneeCentre),
  };
  const first = {
    leftHand: prints.leftHand(0),
    rightHand: prints.rightHand(0),
    leftKnee: prints.leftKnee(0),
    rightKnee: prints.rightKnee(0),
  };

  // The posture on hands and knees with each limb at a place and the hips'
  // middle `level` metres along, each hip joint a thigh from its knee
  // (`crawlFrame.over`); on the way down the hips sit `back` behind and
  // the trunk leans by `lean` of its pitch.
  const separation: number = AutoMovieEngineVector3.length(
    AutoMovieEngineVector3.subtract(
      local("leftUpperLeg"),
      local("rightUpperLeg"),
    ),
  );
  const kneeling: (
    posture: IAutoMovieMotionHumanPosture,
    at: Readonly<Record<IAutoMovieMotionHumanCrawl.Limb, IAutoMovieVector3>>,
    level: number,
    back: number,
    lean: number,
    palms?: boolean,
  ) => IAutoMovieMotionHumanPosture = crawlKneeling({
    m,
    frame,
    forward,
    nominal,
    separation,
    pitch,
    posed,
    rootFor,
    tucks,
    placements,
    footContacts,
    laid,
  });

  // From standing the supports take the body in turn, each foot rolling
  // onto its tucked place; the sit lowers the hips onto the knees and back
  // over the heels, the kneel's lowering and sitting back.
  const down: ICrawlDescentInput | null = crawlWayDown({
    entered,
    body,
    standing,
    context,
    period,
    kneeling,
    first,
    pitch,
    tucks,
    bear,
  });
  const downAt: number = down?.end ?? CRAWL_DOWN;
  const handsDown: number = down?.handsTime ?? CRAWL_DOWN;

  // The clock: getting down, the cycles, a settle.
  const instants: IAutoMovieMotionClockInstant[] = [
    { name: "down", time: downAt },
  ];
  function prepareSwings(
    limb: IAutoMovieMotionHumanCrawl.Limb,
    phase: number,
  ): ICrawlSwing[] {
    return Array.from({ length: cycles }, (_, index): ICrawlSwing => {
      const start: number = downAt + (index + phase) * period;
      const end: number = start + swing;
      instants.push(
        { name: `${limb}Liftoff${index + 1}`, time: start },
        { name: `${limb}Touchdown${index + 1}`, time: end },
      );
      return { start, end };
    });
  }
  const swings = {
    leftHand: prepareSwings("leftHand", leftHandPhase),
    rightHand: prepareSwings("rightHand", rightHandPhase),
    leftKnee: prepareSwings("leftKnee", leftKneePhase),
    rightKnee: prepareSwings("rightKnee", rightKneePhase),
  };
  const end: number = downAt + cycles * period + 0.3;
  const clock: IAutoMovieMotionClock = motionClock(end, instants);
  const requested: IAutoMovieMotionHumanBalance.Window = humanPhysicsFromClock(
    context.params,
    {},
    context.offset,
    clock,
    context.time,
    context.notice,
  );
  const window: IAutoMovieMotionHumanBalance.Window =
    requested?.by === "hips"
      ? down === null
        ? null
        : humanPhysicsPrepareDuring(requested)(0, down.end)
      : requested;
  const places = {
    leftHand: crawlTrajectory({
      first: first.leftHand,
      print: prints.leftHand,
      swings: swings.leftHand,
      swing,
      height: CRAWL_LIFT,
    }),
    rightHand: crawlTrajectory({
      first: first.rightHand,
      print: prints.rightHand,
      swings: swings.rightHand,
      swing,
      height: CRAWL_LIFT,
    }),
    leftKnee: crawlTrajectory({
      first: first.leftKnee,
      print: prints.leftKnee,
      swings: swings.leftKnee,
      swing,
      height: CRAWL_KNEE_LIFT,
    }),
    rightKnee: crawlTrajectory({
      first: first.rightKnee,
      print: prints.rightKnee,
      swings: swings.rightKnee,
      swing,
      height: CRAWL_KNEE_LIFT,
    }),
  };
  // The hips travel at a constant speed once down.
  const crawling: (
    posture: IAutoMovieMotionHumanPosture,
    t: number,
  ) => IAutoMovieMotionHumanPosture = crawlCrawling({
    kneeling,
    places,
    speed,
    cycles,
    period,
    downAt,
  });

  const whole: IAutoMovieMotionHumanPrimitive = crawlWhole({
    duration: end,
    down,
    downAt,
    window,
    crawling,
    body,
    entered,
    clock,
    standing,
  });
  const kneesDown: number =
    down?.kneesTime ??
    (context.entry.base.kind === "kneeling" ? 0 : CRAWL_DOWN);
  const contacts: IAutoMovieMotionHumanContactWindow[] = crawlContacts({
    handsDown,
    swings,
    duration: end,
    kneesDown,
    bear,
    support: {
      left: humanSupportFrameContact(context, "leftFoot"),
      right: humanSupportFrameContact(context, "rightFoot"),
    },
  });

  const adjust: ReturnType<typeof prepareBearingTrunkBalance> | undefined =
    window?.by === "trunk" ? prepareBearingTrunkBalance(body, window, end, contacts) : undefined;
  if (adjust?.success === false) return adjust;
  // A crawl ends on the hands and the knees, or crouched over the hands
  // and the feet, and the next act is entered on that base.
  const composed: ReturnType<typeof composeMotionHumanAction> = withContactWarnings(composeMotionHumanAction({
      base: humanBaseStill(end, standing, contacts),
      clock,
      contact: "down",
      primitives: [
        window === null || adjust === undefined
          ? whole
          : crawlCorrected(window, whole, adjust.value, standing),
      ],
  }), adjust);
  if (!composed.success)
    return placeHumanActionResult(composed, context);
  const crawl: ReturnType<typeof prepareDryKneeSupport> = prepareDryKneeSupport(context, {
    ...composed.value,
    ...humanPhysicsDeclared(context.params, window),
    base: { kind: bear ? "crouched" : "kneeling" },
  });
  if (!crawl.success) return withContactWarnings(crawl, composed);
  return withContactWarnings(placeHumanActionResult(crawl, context), composed);
}

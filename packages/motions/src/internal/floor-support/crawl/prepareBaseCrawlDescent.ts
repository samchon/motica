import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanCrawl,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { placeHumanActionResult } from "../../action-preparation/placeHumanActionResult";
import { prepareBasePhasePlan } from "../../action-preparation/prepareBasePhasePlan";
import { admitExpectedHumanBase } from "../../entry-support/expectHumanBase";
import { prepareStandKeys } from "../../foot-support/prepareStandKeys";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";
import { prepareHumanFootOffset } from "../../jump/prepareHumanFootOffset";
import { STAND_SETTLE } from "../../locomotion/STAND_SETTLE";
import { prepareBasePhaseSupport } from "../../phase-clock/prepareBasePhaseSupport";
import { prepareHumanFrameLocal } from "../../reference-frames/prepareHumanFrameLocal";
import { prepareHumanFramePoint } from "../../reference-frames/prepareHumanFramePoint";
import { KNEEL_PHASE_SECONDS } from "../kneeling/KNEEL_PHASE_SECONDS";
import { prepareDryKneeSupport } from "../kneeling/prepareDryKneeSupport";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { CRAWL_ARM } from "./CRAWL_ARM";
import type {
  ICrawlDescentInput,
} from "./ICrawlDescentInput";
import { crawlContacts } from "./crawlContacts";
import { crawlDown } from "./crawlDown";
import { crawlFootPlacing } from "./crawlFootPlacing";
import { crawlKneeling } from "./crawlKneeling";
import { crawlNominal } from "./crawlNominal";
import { crawlPosed } from "./crawlPosed";
import { crawlSolvedPitch } from "./crawlSolvedPitch";
import { crawlUnder } from "./crawlUnder";
import {
  findCrawlWristOffsets,
} from "./findCrawlWristOffsets";
import { humanFrameForward } from "./humanFrameForward";
import {
  prepareCrawlLaidPalms,
} from "./prepareCrawlLaidPalms";
import {
  prepareCrawlRootForHips,
} from "./prepareCrawlRootForHips";
import {
  resolvePlantedCrawlFoot,
} from "./resolvePlantedCrawlFoot";

/** Prepare the crawl kernel's descent without preparing a gait cycle. */
export function prepareBaseCrawlDescent<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.ICrawlDown<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const admitted: ReturnType<typeof admitExpectedHumanBase> = admitExpectedHumanBase(context, "standing");
  if (!admitted.success) return admitted;
  const opening: ReturnType<typeof prepareStandKeys> = prepareStandKeys(context, STAND_SETTLE);
  if (!opening.success) return opening;
  const standing: IAutoMovieMotionHumanPosture = opening.value.entry();
  const { body, entry } = context;
  const { phases } = props;
  const start: number = phases.time(props.start);
  const palms: number = phases.time(props.palms);
  const end: number = phases.time(props.end);
  if (start < 0 || palms <= start || end <= palms || phases.end < end)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "palms",
      value: palms,
      reason: "the palm landing must be between the start and end of the descent",
      fix: "order start, palms and end within the phases",
    }], start);
  const supported: ReturnType<typeof prepareBasePhaseSupport> = prepareBasePhaseSupport(context, phases.end);
  if (!supported.success) return supported;
  const support: typeof supported.value = supported.value;
  if (
    props.posture === "prone" ||
    support.left.kind !== "ground" ||
    support.right.kind !== "ground" ||
    (support.left.height ?? 0) !== 0 ||
    (support.right.height ?? 0) !== 0
  )
    return humanValidationFailure(context, [{
      kind: "affordance",
      axis: props.posture === "prone" ? "posture" : "support",
      value: props.posture === "prone" ? props.posture : support,
      reason: "this descent transfers onto both knees and palms on the ground plane",
      fix: "use quadruped on the ground or a separate lying transition",
    }], start, standing.root);

  const m = body.measure;
  const yaw: number = standing.yaw;
  const measured: IAutoMovieMotionHumanFrame = {
    origin: { ...standing.root, y: 0 },
    yaw,
  };
  const forward: IAutoMovieVector3 = humanFrameForward(yaw);
  const wrists = findCrawlWristOffsets(body, standing, forward);
  const posed = crawlPosed({ body, yaw });
  const knee: number = m.shankRadius;
  const { pitch, bones } = crawlSolvedPitch({
    body,
    measured,
    hipY: knee + m.thigh,
    shoulderY: (wrists.left.y + wrists.right.y) / 2 +
      CRAWL_ARM * (m.upperArm + m.forearm),
    posed,
  });
  const localOf = prepareHumanFrameLocal(measured);
  const local = (bone: AutoMovieHumanoidBone): IAutoMovieVector3 =>
    localOf(bones[AutoMovieEngineBoneIndex[bone]]!.worldPosition);
  const nominal = crawlNominal({
    under: crawlUnder({ local, wrists }),
    local,
    knee,
  });
  const { frame, tucks } = resolvePlantedCrawlFoot(
    body,
    standing,
    measured,
    { left: nominal.leftKnee, right: nominal.rightKnee },
    0,
  );
  const point = prepareHumanFramePoint(frame);
  const first: Record<IAutoMovieMotionHumanCrawl.Limb, IAutoMovieVector3> = {
    leftHand: point(nominal.leftHand),
    rightHand: point(nominal.rightHand),
    leftKnee: point(nominal.leftKnee),
    rightKnee: point(nominal.rightKnee),
  };
  const place = crawlFootPlacing({ body, tucks });
  const kneeling = crawlKneeling({
    m,
    frame,
    forward,
    nominal,
    separation: AutoMovieEngineVector3.length(
      AutoMovieEngineVector3.subtract(
        local("leftUpperLeg"),
        local("rightUpperLeg"),
      ),
    ),
    pitch,
    posed,
    rootFor: prepareCrawlRootForHips(body),
    tucks,
    placements: { left: place("left"), right: place("right") },
    footContacts: {
      left: prepareHumanFootOffset(body, "left", "mtp")(),
      right: prepareHumanFootOffset(body, "right", "mtp")(),
    },
    laid: prepareCrawlLaidPalms(body, forward),
  });
  const descent: ICrawlDescentInput = crawlDown({
    body,
    standing,
    entry: entry.pose,
    sit: KNEEL_PHASE_SECONDS.lower + KNEEL_PHASE_SECONDS.sit,
    kneeling: (posture, back, lean, hands) =>
      kneeling(posture, first, 0, back, lean, hands),
    pitch,
    tucks,
    hover: false,
    balanced: false,
  });
  const contacts: IAutoMovieMotionHumanContactWindow[] = crawlContacts({
    handsDown: descent.handsTime,
    kneesDown: descent.kneesTime,
    duration: descent.end,
    bear: false,
    support,
    swings: { leftHand: [], rightHand: [], leftKnee: [], rightKnee: [] },
  });
  const settled: IAutoMovieMotionHumanPosture =
    descent.write(standing, descent.end);
  const plan: ReturnType<typeof prepareDryKneeSupport> = prepareDryKneeSupport(context, {
    end: descent.end,
    posture: (time) =>
      time <= 0
        ? standing
        : time >= descent.end
          ? settled
          : descent.write(standing, time),
    contacts,
    events: [],
    base: { kind: "crouched" },
  });
  if (!plan.success) return withContactWarnings(plan, opening);
  const placed: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(plan, context);
  if (!placed.success) return withContactWarnings({ ...placed, value: null }, opening);
  const retimed: ReturnType<typeof prepareBasePhasePlan> = prepareBasePhasePlan(
    placed.value,
    [
      { time: start, source: 0 },
      { time: palms, source: descent.handsTime },
      { time: end, source: descent.end },
    ],
    phases.end,
    [
      { name: "palms", time: palms },
      { name: "down", time: end },
    ],
    context,
  );
  return withContactWarnings(retimed, opening, placed);
}

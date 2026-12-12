import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedPosture,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanDominance } from "../../../authoring/AutoMovieMotionHumanDominance";
import {
  AutoMovieMotionHumanEvaluator,
} from "../../../perform/AutoMovieMotionHumanEvaluator";
import {
  AutoMovieMotionHumanPosture,
} from "../../../posture/AutoMovieMotionHumanPosture";
import { prepareHumanPlan } from "../../action-preparation/prepareHumanPlan";
import { readFloorEntryPosture } from "../readFloorEntryPosture";
import { ENTRY_BONES } from "./ENTRY_BONES";
import { HALF_KNEEL_DESCENT_TRACK } from "./HALF_KNEEL_DESCENT_TRACK";
import { findSupport } from "./findSupport";
import { prepareEnteredDescent } from "./prepareEnteredDescent";
import { unavailable } from "./unavailable";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Reverse the fitted half-kneel phases from the displayed entry. */
export function prepareBaseKneelRise<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IKneelDown<Instant>,
  contact: number,
  settled: number,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const end: number = props.phases.end;
  if (contact <= 0 || settled <= contact || end <= settled)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "times",
      value: { contact, settled },
      reason: "the rise needs a knee release followed by time to reach standing",
      fix: "put contact before settled and both inside the phases",
    }, context.offset + contact, context.entry.posture.root);
  if (
    props.knees !== "one" ||
    (props.hands ?? "free") !== "free" ||
    props.on !== undefined ||
    context.carrier !== undefined
  )
    return unavailable(context, "the prepared rise needs a free-handed half kneel on fixed ground at its entered site");

  const { entry, body }: IAutoMovieMotionHumanActionContext = context;
  const from: IAutoMovieMotionHumanEntryState["from"] = entry.from;
  const preceding: IAutoMovieMotionHumanPrepared | undefined = from?.motion;
  const first: IAutoMovieMotionHumanPreparedTrack | undefined = preceding?.tracks[0];
  const reusable: IAutoMovieMotionHumanEntryState["from"] =
    preceding !== undefined &&
    preceding.ends?.kind === "kneeling" &&
    preceding.overlay !== true &&
    preceding.physical !== true &&
    preceding.balance === undefined &&
    (preceding.balanceWindow === undefined ||
      preceding.balanceWindow === null) &&
    preceding.inputs.length === 0 &&
    preceding.tracks.length === 2 &&
    first?.type === "posture" &&
    first.name === HALF_KNEEL_DESCENT_TRACK
      ? from
      : undefined;
  const lead: AutoMovieHumanSide = AutoMovieMotionHumanDominance.foot(
    context,
    props.lead,
  );
  const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
    AutoMovieMotionHumanPosture.prepareDisplay(body);
  const descent = reusable === undefined
    ? prepareEnteredDescent(context, lead, contact, end, display)
    : { success: true as const, value: reusable.motion };
  if (!descent.success) return descent;
  const motion: IAutoMovieMotionHumanPrepared = descent.value;
  const track: IAutoMovieMotionHumanPreparedTrack | undefined = motion.tracks[0];
  if (track?.type !== "posture")
    return unavailable(context, "the half-kneel has no prepared posture to reverse");

  const knee: IAutoMovieMotionHumanPreparedContact["part"] =
    `${lead}LowerLeg`;
  const bearing: IAutoMovieMotionHumanPreparedContact | undefined =
    motion.contacts.find(
      (window): boolean => window.part === knee && window.kind === "bear" &&
        window.end === 1 && window.material !== undefined,
    );
  const enteredAt: number = reusable?.share ?? 1;
  if (bearing === undefined || bearing.start <= 0 || enteredAt < bearing.start)
    return unavailable(context, "the requested leading knee has no prepared bearing at entry");

  const landingShare: number = bearing.start;
  const landed: number = landingShare * motion.end;
  const retained: readonly IAutoMovieMotionHumanPreparedContact[] =
    motion.contacts.filter(({ end }): boolean => end === 1);
  const supports = new Map(retained.map((window) =>
    [window, findSupport(window, entry.supports)] as const,
  ));
  if (
    motion.contacts.some(({ support }): boolean => support.kind !== "ground") ||
    retained.length !== 3 ||
    entry.supports.length !== retained.length ||
    [...supports.values()].includes(undefined)
  )
    return unavailable(context, "the entered knee and feet must still bear on the descent's original ground");

  const entered: IAutoMovieMotionHumanPosture | undefined =
    reusable === undefined ? readFloorEntryPosture(context) : undefined;
  const opening: IAutoMovieMotionHumanPosture = entered ?? track.read(landed);
  const observed: readonly AutoMovieHumanoidBone[] =
    entered === undefined ? ENTRY_BONES : body.colliders.bones;
  const bones = body.poseResolution.prepareBones(observed);
  const drawn: IAutoMovieResolvedBones = bones.map(entry.pose);
  // The posture track leaves ankle goals for the descent's evaluator to close.
  const readDescent = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
  const expected: IAutoMovieResolvedBones = bones.map(
    display(readDescent(landed, [])),
  );
  const position: number = entered === undefined
    ? AutoMovieEngineFilmTolerance.SITE
    : AutoMovieEngineFilmTolerance.REFINEMENT;
  const attitude: number = entered === undefined
    ? AutoMovieEngineFilmTolerance.SITE_ATTITUDE
    : AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE;
  if (observed.some((bone): boolean => {
    const index: number = AutoMovieEngineBoneIndex[bone];
    return (
      AutoMovieEngineVector3.distance(drawn[index]!.worldPosition, expected[index]!.worldPosition) >
        position ||
      AutoMovieEngineQuaternion.angle(drawn[index]!.worldRotation, expected[index]!.worldRotation) >
        (attitude * Math.PI) / 180
    );
  }))
    return unavailable(context, "the displayed entry has moved away from the fitted half kneel");

  const duration: number = settled - contact;
  const rate: number = landed / duration;
  const contactShare: number = contact / end;
  const remapped: IAutoMovieMotionHumanPreparedContact[] = motion.contacts.map(
    (window): IAutoMovieMotionHumanPreparedContact => ({
      ...window,
      ...(entered === undefined ? undefined : supports.get(window)),
      // The fitted landing is still during the new opening hold.
      start: window.end === 1 ? 0 : riseShare(window.end),
      end: window.start === 0 ? 1 : riseShare(window.start),
    }),
  );
  // A foot that moves as soon as the descent starts has no opening plant
  // window to reverse. It still plants on its original ground when standing.
  for (const part of ["leftFoot", "rightFoot"] as const) {
    if (remapped.some((window) =>
      window.part === part && window.kind === "plant" && window.end === 1,
    )) continue;
    const foot = retained.find(
      (window) => window.part === part && window.kind === "plant",
    );
    if (foot === undefined)
      return unavailable(context, "the descent did not prepare both foot supports");
    remapped.push({
      part,
      kind: "plant",
      support: foot.support,
      start: settled / end,
      end: 1,
    });
  }
  const prepareRead: IAutoMovieMotionHumanPreparedPosture["prepareRead"] =
    track.prepareRead;
  return { ...descent, value: prepareHumanPlan({
    base: { kind: "standing" },
    end,
    events: [
      { name: "kneeOff", time: contact },
      { name: "settled", time: settled },
    ],
    contacts: remapped,
    posture: reverse(track.read, opening),
    ...(prepareRead === undefined
      ? {}
      : {
          preparePosture: (channels) => {
            const read: IAutoMovieMotionHumanActionPlan.Read = prepareRead(channels);
            return reverse(read, entered ?? read(landed));
          },
        }),
  }) };

  function riseShare(share: number): number {
    if (share >= landingShare) return contactShare;
    return (contact + (1 - share / landingShare) * duration) / end;
  }

  function reverse(
    read: IAutoMovieMotionHumanActionPlan.Read,
    opening: IAutoMovieMotionHumanPosture,
  ): IAutoMovieMotionHumanActionPlan.Read {
    const standing: IAutoMovieMotionHumanPosture = read(0);
    return (t, projection, evaluation) =>
      t <= contact
        ? opening
        : t >= settled
          ? standing
          : read((settled - t) * rate, projection, evaluation);
  }
}

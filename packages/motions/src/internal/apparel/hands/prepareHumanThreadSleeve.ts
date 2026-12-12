import { readHumanPropBinding } from "../../human-performance-reading/readHumanPropBinding";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanHeld,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanWardrobeSide,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { prepareHumanArmAnglesAngles } from "../../arm-placement/prepareHumanArmAnglesAngles";
import { trajectoryArmGoal } from "../../arm-placement/trajectoryArmGoal";
import { readMotionHumanHeld } from "../../compose/motionHumanHeld";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { humanBaseUnder } from "../../partner-contact/humanBaseUnder";
import { wardrobeCollar } from "../../wardrobe/wardrobeCollar";
import { wardrobeSleeve } from "../../wardrobe/wardrobeSleeve";
import type { HumanThreadInput } from "../overhead/HumanThreadInput";
import type { IHumanThreadMeasure } from "../overhead/IHumanThreadMeasure";
import { refuseHumanThreadTimes as threadTimes } from "../overhead/refuseHumanThreadTimes";
import type { IThreadPlan } from "./prepare-human-thread-sleeve/IThreadPlan";
import { prepareHumanThreadRoll } from "./prepareHumanThreadRoll";
import { prepareVerifyWardrobeGrip } from "./prepareVerifyWardrobeGrip";
import { prepareWardrobeArm } from "./prepareWardrobeArm";
import { prepareWardrobeGrip } from "./prepareWardrobeGrip";
import { prepareWardrobeHandPath } from "./prepareWardrobeHandPath";
import { readWardrobeAffordance } from "./readWardrobeAffordance";
import { requireWardrobeSleeveMount } from "./requireWardrobeSleeveMount";
import { wardrobeAffordanceFrame } from "./wardrobeAffordanceFrame";
import { wardrobeContact } from "./wardrobeContact";
import { wardrobeFinding } from "./wardrobeFinding";
import { wardrobeTransferDuration } from "./wardrobeTransferDuration";

/**
 * Reuse wardrobe's fitted sleeve path and collar placement.
 *
 * Source: packages/motions/src/dressing/internal/wardrobe.ts and
 * wardrobeSleeve.ts at eb9a001caed3a263b994c92a27c0cd49d8ac988f.
 * The inverse minimum-jerk share pins the axial plane crossing to the clock.
 */
function prepareSleeve(
  context: IAutoMovieMotionHumanActionContext,
  props: HumanThreadInput,
): IAutoMovieResult<IThreadPlan, IAutoMovieMotionError, null> {
  if (props.limb !== "leftArm" && props.limb !== "rightArm")
    return refuseHumanMotion(wardrobeFinding(
      "opening",
      props.opening,
      "a collar needs its own head passage geometry",
    ));
  const side: AutoMovieHumanSide = props.limb === "leftArm" ? "left" : "right";
  const reverse: boolean = props.direction === "off";
  const { body, entry }: IAutoMovieMotionHumanActionContext = context;
  const holder: AutoMovieHumanSide | undefined = props.held?.hand;
  if (entry.holds[side] !== undefined || holder === side)
    return refuseHumanMotion(wardrobeFinding("side", side, "free the hand that threads the sleeve"));
  if (props.opening !== `${side}SleeveOpening`)
    return refuseHumanMotion(wardrobeFinding(
      "opening", props.opening, `use the staged garment's ${side}SleeveOpening aperture`,
    ));
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, props.garment);
  if (!binding.success) return binding;
  const reader: typeof binding.value = binding.value;
  if (reader.prop.soft !== undefined)
    return refuseHumanMotion(wardrobeFinding(
      "opening",
      props.opening,
      "sleeve threading requires a rigid staged aperture",
    ));
  const worn = readWardrobeAffordance(reader.prop, "wear", "socket");
  if (!worn.success) return worn;
  const socket: IAutoMovieRigidTransform = wardrobeAffordanceFrame(worn.value);
  const collarAt: ReturnType<typeof wardrobeCollar> = wardrobeCollar(context);
  if (!collarAt.success) return withContactWarnings(collarAt, worn);
  const collar: IAutoMovieRigidTransform = collarAt.value;
  const custody: ReturnType<typeof readMotionHumanHeld> | undefined =
    holder === undefined
      ? undefined
      : readMotionHumanHeld(context, holder, props.garment);
  if (custody?.success === false) return withContactWarnings(custody, worn, collarAt);
  const held: IAutoMovieMotionHumanHeld.IHeld | undefined = custody?.value;
  if (props.held !== undefined) {
    const handle = readWardrobeAffordance(
      reader.prop,
      props.held.site,
      "handle",
    );
    if (!handle.success) return withContactWarnings(handle, worn, collarAt, custody);
    const gripInProp: IAutoMovieRigidTransform =
      AutoMovieEngineRigidTransform.prepareParent(held!.frame)({
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      });
    if (AutoMovieEngineVector3.distance(gripInProp.position, handle.value.frame.translation) >
      AutoMovieEngineFilmTolerance.SITE)
      return withContactWarnings(refuseHumanMotion(wardrobeFinding("opening", props.held.site, "the named grip site must be held at entry"), context.entry.time), worn, collarAt, custody, handle);
  }
  const model: IAutoMovieRigidTransform = held === undefined
    ? reader.frame(context.entry.time)
    : AutoMovieEngineRigidTransform.prepareParent(socket)(collar);
  if (held === undefined) {
    const mounted = requireWardrobeSleeveMount(
      props.garment,
      AutoMovieEngineVector3.distance(
        AutoMovieEngineRigidTransform.prepareCompose(model)(socket).position,
        collar.position,
      ),
    );
    if (!mounted.success) return withContactWarnings(mounted, worn, collarAt, custody);
  }
  const row: IAutoMovieMotionHumanWardrobeSide = {
    kind: reverse ? "sleeveOut" : "sleeveIn",
    prop: props.garment,
    side,
  };
  const fitted = wardrobeSleeve(
    { ...context, params: row },
    reader,
    model,
    side,
    prepareHumanThreadRoll(context, side),
  );
  if (!fitted.success) return withContactWarnings(fitted, worn, collarAt, custody);
  const sleeve = fitted.value;
  const first: IAutoMovieRigidTransform = reverse
    ? sleeve.after
    : sleeve.before;
  const last: IAutoMovieRigidTransform = reverse ? sleeve.before : sleeve.after;
  const crossing: number = reverse ? 1 - sleeve.passage : sleeve.passage;
  const pass: number = wardrobeTransferDuration(first, last);
  const home: IAutoMovieRigidTransform = prepareWardrobeGrip(body, side)(
    entry.posture,
  );
  const keeper: IAutoMovieRigidTransform | undefined =
    held === undefined
      ? undefined
      : AutoMovieEngineRigidTransform.prepareParent(held.frame)(model);
  const approach: number = Math.max(
    wardrobeTransferDuration(home, first),
    keeper === undefined
      ? 0
      : wardrobeTransferDuration(
          prepareWardrobeGrip(body, holder!)(entry.posture),
          keeper,
        ),
  );
  const measure: IHumanThreadMeasure = {
    opening: approach + pass * crossing,
    clear: approach + pass,
    end: approach + pass + 0.18,
  };
  const value: IThreadPlan = {
    measure,
    plan: ({ opening, clear, end }: IHumanThreadMeasure) => {
      const duration: number = (clear - opening) / (1 - crossing);
      const ready: number = clear - duration;
      if (ready <= 0) return threadTimes(opening);
      const approach = prepareWardrobeHandPath(home, first);
      const passage = prepareWardrobeHandPath(first, last);
      const path = (t: number): IAutoMovieRigidTransform =>
        t < ready ? approach(t / ready) : passage((t - ready) / duration);
      const base: IAutoMovieMotionHumanActionPlan = humanBaseUnder(context, end, []);
      const arm = prepareWardrobeArm(
        body, base.posture, side, path, end, [ready, opening, clear],
      );
      const keep = holder === undefined ? undefined : (() => {
        const hand = prepareWardrobeGrip(body, holder)(entry.posture);
        const move = prepareWardrobeHandPath(hand, keeper!);
        return prepareWardrobeArm(
          body, base.posture, holder, (t) => move(t / ready), end, [ready],
        );
      })();
      const span = { start: 0, ready, relax: end, end };
      function preparePosture(
        channels?: readonly AutoMovieMotionHumanChannel[],
      ): IAutoMovieMotionHumanActionPlan.Read {
        const threading: boolean = channels === undefined || channels.includes(`${side}Arm`);
        const holding: boolean = holder !== undefined &&
          (channels === undefined || channels.includes(`${holder}Arm`));
        return (t: number): IAutoMovieMotionHumanPosture => {
          const current: IAutoMovieMotionHumanPosture = base.posture(t);
          const posed: IAutoMovieMotionHumanPosture = threading ? arm(current, t) : current;
          return holding ? keep!(posed, t) : posed;
        };
      }
      const posture: IAutoMovieMotionHumanActionPlan.Read = preparePosture();
      const verify = prepareVerifyWardrobeGrip(context, side, AutoMovieEngineFilmTolerance.SITE);
      const readyPose = posture(ready);
      const failed = verify(readyPose, first, context.offset + ready) ??
        verify(posture(opening), passage(crossing), context.offset + opening) ??
        verify(posture(clear), last, context.offset + clear);
      if (failed !== undefined) return failed;
      if (holder !== undefined) {
        const lost = prepareVerifyWardrobeGrip(context, holder, AutoMovieEngineFilmTolerance.SITE)(readyPose, keeper!, context.offset + ready);
        if (lost !== undefined) return lost;
      }
      const events: IAutoMovieMotionEvent[] = [
        { name: "opening", time: opening },
        { name: "clear", time: clear },
      ];
      const value = trajectoryArmGoal({
        context, side, span, rest: prepareHumanArmAnglesAngles(side)(entry.pose),
        ...(holder === undefined ? {} : {
          with: [{ side: holder, span, rest: prepareHumanArmAnglesAngles(holder)(entry.pose) }],
        }),
        plan: {
          ...base, events,
          hands: holder === undefined ? [side] : [side, holder],
          contacts: holder === undefined
            ? []
            : [{ ...wardrobeContact(props.garment, holder, 0, 1),
                support: { kind: "prop", subject: props.garment, point: props.held!.site },
              }],
          ...(holder === undefined ? {} : {
            holds: [{ side: holder, prop: props.garment, start: 0 }],
          }),
          posture, preparePosture,
        },
      });
      return { success: true, value };
    },
  };
  return withContactWarnings({ ...fitted, value }, worn, collarAt, custody);
}

export { prepareSleeve as prepareHumanThreadSleeve };

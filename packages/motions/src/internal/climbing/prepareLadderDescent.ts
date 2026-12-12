import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanLadder,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanEntry } from "../../authoring/AutoMovieMotionHumanEntry";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { prepareHumanFootPoint } from "../dance-choreography/prepareHumanFootPoint";
import { prepareHumanFrame } from "../floor-support/crawl/prepareHumanFrame";
import { prepareOffset } from "../hand-placement/human-hand/prepareOffset";
import type { HangBracedLimb } from "../locomotion/HangBracedLimb";
import type { IHangBracedHold } from "../locomotion/IHangBracedHold";
import type { IHangBracedStance } from "../locomotion/IHangBracedStance";
import { planHangBraced } from "../locomotion/planHangBraced";
import { prepareStandPosture } from "../locomotion/prepareStandPosture";
import type { IPair } from "./ladder-access-rails/IPair";
import type { IRail } from "./ladder-access-rails/IRail";
import { prepareRead } from "./ladder-access-rails/prepareRead";
import { BEAT } from "./plan-ladder-access-bounds/BEAT";
import { FLOOR_STANCE } from "./plan-ladder-access-bounds/FLOOR_STANCE";
import { RELEASE } from "./plan-ladder-access-bounds/RELEASE";
import type { IEnteredHold } from "./prepare-ladder-descent/IEnteredHold";
import { ORDER } from "./prepare-ladder-descent/ORDER";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { refuse } from "./prepare-ladder-descent/refuse";

/** Reverse a fixed ladder course. */
export function prepareLadderDescent(
  context: IAutoMovieMotionHumanActionContext,
  subject: string,
  ladder: IAutoMovieMotionHumanLadder.ILadder,
  count: number,
  grips: "rungs" | "rails",
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, IAutoMovieMotionHumanActionPlan | null> {
  const base: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["hanging"]);
  if (!base.success) return base;
  const { body, entry }: IAutoMovieMotionHumanActionContext = context;
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, subject);
  if (!binding.success) return binding;
  const prop: IAutoMovieMotionHumanPropReader = binding.value;
  const { motion, point, poseAt, hasArticulations, mounted, worn, held }: typeof prop.prop = prop.prop;
  if (
    motion !== undefined || point !== undefined || poseAt !== undefined ||
    hasArticulations === true || mounted !== undefined || worn !== undefined ||
    held !== undefined
  )
    return refuse("ladder", subject, "the entered ladder must stay fixed during descent", context.offset);
  const frame: ReturnType<typeof prepareHumanFrame> = prepareHumanFrame(
    ladder.frame,
  );
  const rails: IPair | undefined = grips === "rails"
    ? prepareRead(prop, frame)(context.offset)
    : undefined;
  if (grips === "rails" && rails === undefined)
    return refuse("route.grips", grips, "both side rails must be present on the ladder", context.offset);
  const rungs: readonly IAutoMovieMotionHumanLadder.IRung[] = ladder.rungs!;
  const shown: IAutoMovieResolvedBones = body.poseResolution.resolveMap(entry.pose);
  const leftHand: ReturnType<typeof read> = read("left", "leftHand", rails?.left);
  if (!leftHand.success) return leftHand;
  const rightHand: ReturnType<typeof read> = read("right", "rightHand", rails?.right);
  if (!rightHand.success) return rightHand;
  const leftFoot: ReturnType<typeof read> = read("left", "leftFoot");
  if (!leftFoot.success) return leftFoot;
  const rightFoot: ReturnType<typeof read> = read("right", "rightFoot");
  if (!rightFoot.success) return rightFoot;
  const incoming: Record<HangBracedLimb, IEnteredHold> = {
    leftHand: leftHand.value, rightHand: rightHand.value,
    leftFoot: leftFoot.value, rightFoot: rightFoot.value,
  };
  const top: number = incoming.leftFoot.level;
  if (top !== incoming.rightFoot.level)
    return refuse("base", top, "both feet must enter on the same rung", context.offset);
  const surface: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(context, {
    target: {
      type: "surface",
      under: frame.point({ x: 0, y: 0, z: -FLOOR_STANCE }),
    },
  })(0);
  if (!surface.success) return surface;
  const warnings: IAutoMovieMotionError[] = [...(surface.warnings ?? [])];
  const floor: IAutoMovieMotionHumanPosture = prepareStandPosture(body)(
    surface.value.position,
    ladder.frame.yaw,
  );
  const resolve: ReturnType<typeof prepareResolveHumanPosture> = prepareResolveHumanPosture(
    body,
  );
  const floorPose: IAutoMovieMotionHumanEntryState["pose"] = resolve(floor).pose;
  const floorEntry: IAutoMovieMotionHumanEntryState = {
    ...entry,
    posture: { ...floor, joints: entry.posture.joints },
    pose: floorPose,
    feet: { left: groundFoot("left"), right: groundFoot("right") },
  };
  const setup: number = RELEASE;
  const beat: number = BEAT;
  const firstLeftHand: ReturnType<typeof hold> = hold("leftHand", 0);
  if (!firstLeftHand.success) return withContactWarnings(firstLeftHand, { warnings });
  const firstRightHand: ReturnType<typeof hold> = hold("rightHand", 0);
  if (!firstRightHand.success) return withContactWarnings(firstRightHand, { warnings });
  const firstLeftFoot: ReturnType<typeof hold> = hold("leftFoot", 0);
  if (!firstLeftFoot.success) return withContactWarnings(firstLeftFoot, { warnings });
  const firstRightFoot: ReturnType<typeof hold> = hold("rightFoot", 0);
  if (!firstRightFoot.success) return withContactWarnings(firstRightFoot, { warnings });
  let holds: IHangBracedStance["holds"] = {
    leftHand: firstLeftHand.value, rightHand: firstRightHand.value,
    leftFoot: firstLeftFoot.value, rightFoot: firstRightFoot.value,
  };
  // Admit transfers in playback order. Only reverse the displayed stances
  // when passing them to the ascending braced-hang solver.
  const descent: IHangBracedStance["holds"][] = [holds];
  const events: IAutoMovieMotionEvent[] = [];
  const order: readonly HangBracedLimb[] = [...ORDER].reverse();
  let failure: IAutoMovieResult.IFailure<null, IAutoMovieMotionError> | undefined;
  course: for (let step: number = 1; step <= count; ++step) {
    if (step > top || step >= incoming.leftHand.level || step >= incoming.rightHand.level) {
      failure = refuse("route.rungs", -count, "the descent runs beyond the entered footholds or grippable material", context.offset + (descent.length - 1) * beat);
      break;
    }
    for (const limb of order) {
      const release: number = (descent.length - 1) * beat;
      const next: ReturnType<typeof hold> = hold(limb, step, release + beat);
      if (!next.success) {
        failure = next;
        break course;
      }
      holds = { ...holds, [limb]: next.value };
      descent.push(holds);
      events.push(
        { name: `${limb}Release${step}`, time: release },
        { name: `${limb}Contact${step}`, time: release + beat },
      );
    }
  }
  if (failure !== undefined && descent.length === 1) return withContactWarnings(failure, { warnings });
  const ground: boolean = failure === undefined && count === top;
  const stances: IHangBracedStance[] = descent.reverse().map(
    (stance: IHangBracedStance["holds"], index: number): IHangBracedStance => ({
      time: setup + index * beat, holds: stance,
    }),
  );
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"course">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "course", length: stances.at(-1)!.time, fixed: true }],
    });
  if (!clock.success)
    return withContactWarnings(failure === undefined ? clock : { ...clock, errors: [...failure.errors, ...clock.errors] }, { warnings }, failure);
  const source: IAutoMovieMotionHumanActionPlan = planHangBraced(
    { ...context, entry: floorEntry },
    clock.value.clock,
    stances,
  );
  const end: number = ground ? source.end : source.end - setup;
  const opening: IAutoMovieMotionHumanPosture = source.posture(source.end);
  const opened: IAutoMovieResolvedBones = body.poseResolution.resolveMap(resolve(opening).pose);
  for (const limb of ORDER) {
    const index: number = AutoMovieEngineBoneIndex[limb];
    if (AutoMovieEngineVector3.distance(shown[index]!.worldPosition, opened[index]!.worldPosition) > AutoMovieEngineFilmTolerance.JUMP) {
      const mismatch: ReturnType<typeof refuse> = refuse("base", limb, "the displayed limb cannot continue onto the fitted descending course", context.offset);
      return withContactWarnings({ ...clock, success: false, value: null, errors: [...(failure?.errors ?? []), ...mismatch.errors] }, { warnings }, failure);
    }
  }
  if (ground)
    events.push(
      { name: "handsOff", time: source.end - setup },
      { name: "ground", time: source.end - setup - beat },
    );
  const { still: _still, base: _base, ...moving }: IAutoMovieMotionHumanActionPlan = source;
  const value: IAutoMovieMotionHumanActionPlan = {
    ...moving,
    end,
    ...(failure === undefined ? { base: { kind: ground ? "standing" : "hanging" } } : {}),
    events: events.sort((a: IAutoMovieMotionEvent, b: IAutoMovieMotionEvent): number => a.time - b.time),
    // The first release is instantaneous. Keep its inherited opening
    // contact, excluding only holds beyond the admitted descending course.
    contacts: source.contacts.filter(
      (window: IAutoMovieMotionHumanContactWindow): boolean =>
        window.end >= 1 - end / source.end,
    ).map(
      (window: IAutoMovieMotionHumanContactWindow): IAutoMovieMotionHumanContactWindow => ({
        ...window,
        start: Math.min(1, (1 - window.end) * source.end / end),
        end: Math.min(1, (1 - window.start) * source.end / end),
      }),
    ),
    posture: (t: number): IAutoMovieMotionHumanPosture => source.posture(source.end - t),
  };

  return withContactWarnings(failure === undefined ? { ...clock, value } : { ...failure, value }, { warnings }, failure === undefined ? undefined : clock);

  function groundFoot(side: AutoMovieHumanSide): IAutoMovieMotionHumanEntryState.IFoot {
    const leg: IAutoMovieHumanLimbGoal = floor.limbs[`${side}Leg`]!;
    return {
      ...entry.feet[side],
      ankle: leg.point,
      rotation: leg.rotation!,
      planted: true,
    };
  }

  function read(
    side: AutoMovieHumanSide,
    limb: HangBracedLimb,
    rail?: IRail,
  ): IAutoMovieResult<IEnteredHold, IAutoMovieMotionError, null> {
    const hand: boolean = limb.endsWith("Hand");
    const from: IAutoMovieMotionHumanEntryState.IFrom | undefined = entry.from;
    // Fixed grips are carried on the preceding motion's contact windows.
    const contact: IAutoMovieMotionHumanEntryState.ISupport | null | undefined =
      AutoMovieMotionHumanEntry.support(context, limb) ?? (hand && from !== undefined
        ? from.motion.contacts.find((hold: IAutoMovieMotionHumanPreparedContact): boolean => hold.part === limb && hold.kind === "grip" &&
          hold.start <= from.share && (hold.end === 1 || from.share < hold.end))
        : undefined);
    const support: IAutoMovieMotionHumanContactWindow.ISupport | undefined = contact?.support;
    if (support?.kind !== "prop" || support.subject !== subject ||
      contact?.kind !== (hand ? "grip" : "plant"))
      return refuse("base", limb, "the displayed limb must already bear on the selected ladder", context.offset);
    const site: string | undefined = support.affordance ?? support.point?.split("@")[0];
    const datum: IAutoMovieVector3 = hand
      ? AutoMovieEngineVector3.add(
          shown[AutoMovieEngineBoneIndex[limb]]!.worldPosition,
          AutoMovieEngineQuaternion.rotateVector(
            shown[AutoMovieEngineBoneIndex[limb]]!.worldRotation,
            prepareOffset(body, side, "grip", "relaxed")().point,
          ),
        )
      : prepareHumanFootPoint(body, side, "ball")()(entry.feet[side]);
    const level: number = rail === undefined
      ? rungs.findIndex((rung: IAutoMovieMotionHumanLadder.IRung): boolean => rung.id === site) + 1
      : rungs.reduce(
          (best: number, rung: IAutoMovieMotionHumanLadder.IRung, i: number): number =>
            Math.abs(rung.center.y - datum.y) < Math.abs(rungs[best - 1]!.center.y - datum.y)
              ? i + 1
              : best,
          1,
        );
    if (level === 0 || (rail !== undefined && site !== rail.id))
      return refuse(hand ? "route.grips" : "base", site, "the entered support does not name the requested bar", context.offset);
    const rung: IAutoMovieMotionHumanLadder.IRung = rungs[level - 1]!;
    const origin: IAutoMovieVector3 = rail?.center ?? (hand
      ? rung.center
      : AutoMovieEngineVector3.add(rung.center, rung.crown));
    const axis: IAutoMovieVector3 = rail?.axis ?? rung.axis;
    const along: number = AutoMovieEngineVector3.dot(
      AutoMovieEngineVector3.subtract(datum, origin),
      axis,
    );
    const on: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
      origin,
      axis,
      along,
    );
    const radius: number = rail === undefined ? rung.radius :
      (prop.prop.affordances?.find((item: IAutoMovieAffordance): boolean => item.id === rail.id)?.aperture ?? 2 * rung.radius) / 2;
    if (Math.abs(along) > (rail?.half ?? rung.width / 2) ||
      AutoMovieEngineVector3.distance(datum, on) > radius + AutoMovieEngineFilmTolerance.SITE)
      return refuse("base", limb, "the displayed contact does not meet the entered bar material", context.offset);
    return { success: true, value: { level, point: on, support } };
  }

  function hold(limb: HangBracedLimb, down: number, time: number = 0): IAutoMovieResult<IHangBracedHold, IAutoMovieMotionError, null> {
    const entered: IEnteredHold = incoming[limb];
    const side: AutoMovieHumanSide = limb.startsWith("left") ? "left" : "right";
    const hand: boolean = limb.endsWith("Hand");
    const level: number = entered.level - down;
    if (level === 0)
      return { success: true, value: {
        point: prepareHumanFootPoint(body, side, "ball")()(floorEntry.feet[side]),
        normal: { x: 0, y: 1, z: 0 }, along: { x: 1, y: 0, z: 0 },
        floor: true, kind: "bear", step: false, support: { kind: "ground" },
      } };
    const rung: IAutoMovieMotionHumanLadder.IRung = rungs[level - 1]!;
    const rail: IRail | undefined = hand ? rails?.[side] : undefined;
    const site: string = rail?.id ?? rung.id;
    const checked: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(context, {
      target: { type: "site", entity: subject, site },
    })(time);
    if (!checked.success) return checked;
    warnings.push(...(checked.warnings ?? []));
    const material: IAutoMovieRigidTransform = checked.value;
    const upper: IAutoMovieMotionHumanLadder.IRung = rungs[entered.level - 1]!;
    const lane: number = AutoMovieEngineVector3.dot(
      AutoMovieEngineVector3.subtract(entered.point, upper.center),
      upper.axis,
    );
    const next: IAutoMovieVector3 = rail === undefined
      ? AutoMovieEngineVector3.addScaled(
          hand
            ? rung.center
            : AutoMovieEngineVector3.add(rung.center, rung.crown),
          rung.axis,
          lane,
        )
      : AutoMovieEngineVector3.addScaled(
          entered.point,
          rail.axis,
          (rung.center.y - upper.center.y) / rail.axis.y,
        );
    if (rail === undefined ? Math.abs(lane) > rung.width / 2
      : Math.abs(AutoMovieEngineVector3.dot(AutoMovieEngineVector3.subtract(next, rail.center), rail.axis)) > rail.half)
      return refuse("route.rungs", rung.id, "a lower rung or rail has no material at the entered grip lane", context.offset + time);
    return { success: true, value: {
      point: down === 0 ? entered.point : next,
      normal: AutoMovieEngineQuaternion.rotateVector(material.rotation, {
        x: 0,
        y: 1,
        z: 0,
      }),
      along: AutoMovieEngineQuaternion.rotateVector(material.rotation, {
        x: 1,
        y: 0,
        z: 0,
      }),
      floor: false,
      kind: hand ? "grip" : "bear",
      step: false,
      support: down === 0
        ? entered.support
        : { kind: "prop", subject, point: site, carries: false },
    } };
  }
}

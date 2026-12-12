import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionInterval,
  IAutoMovieRigidTransform,
  IAutoMovieSoftAnchor,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readHumanPerformanceInstant } from "../performance-layers/readHumanPerformanceInstant";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { prepareHumanDisplaySpeed } from "./display/prepareHumanDisplaySpeed";
import { prepareStationaryHumanDisplay } from "./display/prepareStationaryHumanDisplay";
import type { CuffHand } from "./prepare-human-performance-cuff-handoff/CuffHand";
import type { CuffPointReader } from "./prepare-human-performance-cuff-handoff/CuffPointReader";
import type { ICuffHandoff } from "./prepare-human-performance-cuff-handoff/ICuffHandoff";
import type { ICuffPin } from "./prepare-human-performance-cuff-handoff/ICuffPin";
import type { IHandFrames } from "./prepare-human-performance-cuff-handoff/IHandFrames";
import { prepareHumanPerformanceBones } from "./prepareHumanPerformanceBones";
import { readHumanPerformancePerson } from "./readHumanPerformancePerson";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Resolve named cuff pins against the displayed holder and receiving foot. */
export function prepareHumanPerformanceCuffHandoff(
  state: IHumanPerformanceState,
  subject: string,
  domain: IAutoMovieMotionHumanProp.IIndexedSoftCloth,
  request: IAutoMovieMotionHumanProp.ICuffHandoff,
  rims: ReadonlyMap<string, readonly number[]> | undefined,
  grips: readonly IAutoMovieMotionHumanPerformanceState.IGrip[],
): IAutoMovieResult<ICuffHandoff, IAutoMovieMotionError, null> {
  const { at, rim, anchors, wearer, side, motion } = request;
  const instant = readHumanPerformanceInstant(state, at);
  if (!instant.success) return instant;
  const time: number = instant.value;
  const dt: number = domain.solver.fixedStepDuration;
  if (time <= 0 || time >= state.end)
    return refused("at", time, "the cuff needs an incoming boundary and a held interval");
  const nearest: number = Math.round(time / dt);
  const nativeTime: number = nearest * dt;
  const step: number = nativeTime < time ? nearest + 1 : nearest;
  if (motion === "constant-velocity" && nativeTime !== time)
    return refused("at", time, "a translating cuff needs its seam on a native cloth step");
  if (grips.length !== 0)
    return refused("anchors", rim, "cuff handoff requires authored hand anchors without separate grip windows");

  const cycle: readonly number[] | undefined = rims?.get(rim);
  if (cycle === undefined) return refused("rim", rim, "the indexed cloth does not name this boundary");
  const selected: Set<string> = new Set(anchors);
  const named: IAutoMovieSoftAnchor[] = domain.anchors.filter(
    ({ id }): boolean => selected.has(id),
  );
  if (selected.size !== anchors.length || named.length !== selected.size ||
      !named.some(({ particle }): boolean => particle === cycle[0]))
    return refused("anchors", rim, "select distinct authored anchors including the named rim marker");

  const foot: AutoMovieHumanoidBone = side === "left"
    ? "leftFoot"
    : "rightFoot";
  const person: IAutoMovieMotionHumanSegment.IPerson = readHumanPerformancePerson(
    state,
    wearer,
  );
  const window: IAutoMovieMotionInterval = { start: time, end: state.end };
  let velocity: IAutoMovieVector3 | undefined;
  if (motion === "constant-velocity") {
    const segment: IAutoMovieMotionHumanSegment | undefined = person.entered?.(
      time,
    );
    velocity = segment === undefined || person.entered?.(window.end) !== segment ||
      window.end > segment.offset + segment.motion.end ||
      segment.motion.contacts.length !== 0 ||
      segment.composed.motion.tracks.some((track): boolean =>
        track.type !== "prop" && track.end <= window.end,
      )
      ? undefined
      : prepareHumanDisplaySpeed(person, segment, window, true);
    if (velocity === undefined)
      return refused("wearer", wearer, "the receiving foot needs one direct constant-velocity display with fixed joints and rotation through film end");
    const read: ReturnType<typeof prepareHumanPerformanceBones> =
      prepareHumanPerformanceBones(state, wearer, [foot]);
    const index: number = AutoMovieEngineBoneIndex[foot];
    const from: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.bone(
      read(AutoMovieEngineMath.adjacentFloat64(time, false))[index]!,
    );
    const to: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.bone(
      read(time)[index]!,
    );
    if (
      AutoMovieEngineVector3.distance(from.position, to.position) > AutoMovieEngineFilmTolerance.REFINEMENT ||
      AutoMovieEngineQuaternion.angle(from.rotation, to.rotation) * 180 >
        AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE * Math.PI
    )
      return refused("at", time, "the translating ankle frame must meet the incoming ankle at the seam");
  } else if (prepareStationaryHumanDisplay(person, [foot])(window) === undefined)
    return refused("wearer", wearer, "the receiving foot needs a settled display through film end");

  const earlier: number = (step - 1) * dt;
  // Admit every pin's binding in declaration order before any frame is read.
  const pins: ICuffPin[] = [];
  const errors: IAutoMovieMotionError[] = [];
  for (const { id, particle, binding } of named) {
    if (!cycle.includes(particle) || binding?.kind !== "actor-bone" ||
        binding.actor === wearer ||
        (binding.bone !== "leftHand" && binding.bone !== "rightHand")) {
      errors.push(finding("anchors", id, "each transferred cuff pin needs a separate holder's hand binding"));
      continue;
    }
    pins.push({ id, particle, actor: binding.actor, hand: binding.bone, offset: binding.offset });
  }
  if (errors.length !== 0) return { success: false, value: null, errors };

  // Bind each holder's named hand once and read it at the two seam seconds.
  const hands: Map<string, Partial<Record<CuffHand, IHandFrames>>> = new Map();
  for (const { actor, hand } of pins) {
    const frames: Partial<Record<CuffHand, IHandFrames>> = hands.get(actor) ?? {};
    frames[hand] ??= prepareHandFrames(actor, hand);
    hands.set(actor, frames);
  }
  const targets: Map<number, IAutoMovieVector3> = new Map();
  for (const { id, particle, actor, hand, offset } of pins) {
    const frames: IHandFrames = hands.get(actor)![hand]!;
    const incoming: IAutoMovieVector3 = frames.incoming(offset);
    if (AutoMovieEngineVector3.distance(incoming, frames.preceding(offset)) > AutoMovieEngineFilmTolerance.REFINEMENT)
      errors.push(finding("anchors", id, "the holder must keep the cuff pin settled at the transfer seam"));
    targets.set(particle, incoming);
  }
  return errors.length === 0
    ? { success: true, value: { step, targets, velocity } }
    : { success: false, value: null, errors };

  function prepareHandFrames(actor: string, hand: CuffHand): IHandFrames {
    const bone: number = AutoMovieEngineBoneIndex[hand];
    const read = prepareHumanPerformanceBones(state, actor, [hand]);
    // A reader may reuse its frames, so each kept transform owns its values.
    function pointAt(t: number): CuffPointReader {
      const frame: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.bone(
        read(t)[bone]!,
      );
      return AutoMovieEngineRigidTransform.preparePoint({
        position: { ...frame.position },
        rotation: { ...frame.rotation },
      });
    }
    return { incoming: pointAt(time), preceding: pointAt(earlier) };
  }

  function refused(
    axis: string,
    value: string | number,
    reason: string,
  ): IAutoMovieResult<never, IAutoMovieMotionError, null> {
    return { success: false, value: null, errors: [finding(axis, value, reason)] };
  }

  function finding(axis: string, value: string | number, reason: string): IAutoMovieMotionError {
    return toHumanMotionError({
      kind: "affordance",
      axis: `${subject}.soft.cuffHandoff.${axis}`,
      value,
      reason,
      fix: "transfer to the settled foot or begin a continuous direct translation on the native cloth clock after insertion",
    }, time);
  }
}

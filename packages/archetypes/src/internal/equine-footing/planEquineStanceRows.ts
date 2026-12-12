import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeEquineLibertyCue } from "../../animals/AutoMovieArchetypeEquineLibertyCue";
import type { AutoMovieArchetypeEquineStanceCue } from "../../animals/AutoMovieArchetypeEquineStanceCue";
import type { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { IEquineBodyPoseGoal } from "../equine-body-placement/IEquineBodyPoseGoal";
import type { IEquineBodyPosePrepared } from "../equine-body-placement/IEquineBodyPosePrepared";
import type { EquineHobbleCueRow } from "../equine-equipment/EquineHobbleCueRow";
import { caprioleEquineAirs } from "../equine-flight/caprioleEquineAirs";
import { heldEquineAirs } from "../equine-flight/heldEquineAirs";
import { EQUINE_STANCE_BAULK } from "./EQUINE_STANCE_BAULK";
import { EQUINE_STANCE_FOLDS } from "./EQUINE_STANCE_FOLDS";
import { EQUINE_STANCE_LOAD } from "./EQUINE_STANCE_LOAD";
import { EQUINE_STANCE_STARTLE } from "./EQUINE_STANCE_STARTLE";
import type { IEquineStanceRowsPlan } from "./IEquineStanceRowsPlan";
import type { IEquineStanceRowsState } from "./IEquineStanceRowsState";
import { alongEquineStanceSupport } from "./alongEquineStanceSupport";
import { crowHopsEquineStanceMoves } from "./crowHopsEquineStanceMoves";
import { foldedEquineStanceSupport } from "./foldedEquineStanceSupport";
import { movedEquineStanceSupport } from "./movedEquineStanceSupport";
import { ownsEquineStanceExtras } from "./ownsEquineStanceExtras";
import { pitchEquineStanceRows } from "./pitchEquineStanceRows";
import { placedEquineStanceSupport } from "./placedEquineStanceSupport";
import { planEquineStanceExtras } from "./planEquineStanceExtras";
import { prepareBlendEquineStanceSupport } from "./prepareBlendEquineStanceSupport";
import { setBackEquineStanceMoves } from "./setBackEquineStanceMoves";
import { spinEquineStanceMoves } from "./spinEquineStanceMoves";
import { stepAsideEquineStanceRows } from "./stepAsideEquineStanceRows";
import { transferEquineStanceSupport } from "./transferEquineStanceSupport";

/**
 * Plan one response from a state.
 * @param body The prepared solver.
 * @param start The state it starts from.
 * @param cue The response.
 * @returns Its plan.
 */
export function planEquineStanceRows<Id extends string, D extends string>(
  body: IEquineBodyPosePrepared<Id, D>,
  start: IEquineStanceRowsState,
  cue: Exclude<AutoMovieArchetypeEquineStanceCue.Cue, EquineHobbleCueRow | AutoMovieArchetypeEquineLibertyCue.Row>,
): IEquineStanceRowsPlan {
  const base: Pick<IEquineStanceRowsPlan, "cue" | "start" | "end"> = {
    cue,
    start,
    end: start,
  };
  if (
    cue.kind === "shift" ||
    cue.kind === "startle" ||
    cue.kind === "baulk"
  ) {
    const shift: IAutoMovieVector3 =
      cue.kind === "shift"
        ? { x: cue.x, y: cue.y, z: cue.z }
        : cue.kind === "startle"
          ? EQUINE_STANCE_STARTLE
          : EQUINE_STANCE_BAULK;
    return {
      ...base,
      keys: [1],
      events: [],
      goal: (share: number): IEquineBodyPoseGoal => ({
        trunk: movedEquineStanceSupport(
          start.trunk,
          alongEquineStanceSupport(
            start.trunk,
            AutoMovieEngineVector3.scale(shift, share),
          ),
        ),
        limbs: placedEquineStanceSupport(start.anchors),
      }),
    };
  }
  if (cue.kind === "hoof") {
    const loaded: AutoMovieArchetypeFrame.IMotion = movedEquineStanceSupport(
      start.trunk,
      transferEquineStanceSupport(body, start, cue.limb),
    );
    const chain: readonly IAutoMovieVector3[] = body.chain(cue.limb, loaded, {
      kind: "placed",
      anchor: start.anchors[cue.limb],
      fold: 0,
    });
    const turns: readonly [number, number, number, number] =
      cue.limb.endsWith("Fore")
        ? EQUINE_STANCE_FOLDS.foreLift
        : EQUINE_STANCE_FOLDS.hindLift;
    const load: ReturnType<typeof prepareBlendEquineStanceSupport> =
      prepareBlendEquineStanceSupport(start.trunk, loaded);
    const time: number =
      AutoMovieEngineMotionSampling.prepareMinimumJerkTime()(
        EQUINE_STANCE_LOAD,
      );
    return {
      ...base,
      keys: [EQUINE_STANCE_LOAD, 1],
      events: [
        { label: `${cue.limb}Off`, entry: true, time },
        { label: `${cue.limb}On`, entry: false, time },
      ],
      goal: (share: number): IEquineBodyPoseGoal =>
        share <= EQUINE_STANCE_LOAD
          ? {
              trunk: load(share / EQUINE_STANCE_LOAD),
              limbs: placedEquineStanceSupport(start.anchors),
            }
          : {
              trunk: loaded,
              limbs: {
                ...placedEquineStanceSupport(start.anchors),
                [cue.limb]: foldedEquineStanceSupport(
                  chain,
                  turns,
                  (share - EQUINE_STANCE_LOAD) / (1 - EQUINE_STANCE_LOAD),
                ),
              },
            },
    };
  }
  if (cue.kind === "stepAside")
    return stepAsideEquineStanceRows(body, start, cue);
  if (cue.kind === "spin") return spinEquineStanceMoves(body, start, cue);
  if (cue.kind === "crowHops")
    return crowHopsEquineStanceMoves(body, start, cue, planEquineStanceRows);
  if (cue.kind === "setBack") return setBackEquineStanceMoves(body, start, cue);
  if (cue.kind === "capriole") return caprioleEquineAirs(body, start, cue);
  if (cue.kind === "air" || cue.kind === "courbette")
    return heldEquineAirs(
      body,
      cue,
      (rear: AutoMovieArchetypeEquineStanceCue.IRear): IEquineStanceRowsPlan =>
        pitchEquineStanceRows(body, start, rear),
    );
  if (ownsEquineStanceExtras(cue))
    return planEquineStanceExtras(body, start, cue);
  return pitchEquineStanceRows(body, start, cue);
}

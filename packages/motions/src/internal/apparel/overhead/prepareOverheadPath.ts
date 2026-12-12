import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidRegion,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanStrikingBody,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  prepareAlignHumanHandSurface,
} from "../../hand-kinematics/prepareAlignHumanHandSurface";
import { prepareStrikingRegion } from "../../striking-body/prepareStrikingRegion";
import type { AdmitOverheadSpan } from "./AdmitOverheadSpan";
import type { IOverheadHandGap } from "./IOverheadHandGap";
import type { IOverheadPath } from "./IOverheadPath";
import type { IOverheadPathProps } from "./IOverheadPathProps";
import type { IOverheadPlacement } from "./IOverheadPlacement";
import type { IOverheadStops } from "./IOverheadStops";
import { CLEAR } from "./prepare-overhead-path/CLEAR";
import { FORWARD } from "./prepare-overhead-path/FORWARD";
import type { ICourse } from "./prepare-overhead-path/ICourse";
import type { IKey } from "./prepare-overhead-path/IKey";
import { NORMAL } from "./prepare-overhead-path/NORMAL";
import { REST } from "./prepare-overhead-path/REST";
import { STEP } from "./prepare-overhead-path/STEP";
import { admittedFall } from "./prepare-overhead-path/admittedFall";
import { clearsBetween } from "./prepare-overhead-path/clearsBetween";
import { prepareAligned } from "./prepare-overhead-path/prepareAligned";
import { prepareBetween } from "./prepare-overhead-path/prepareBetween";
import { prepareFallArc } from "./prepare-overhead-path/prepareFallArc";
import { preparePivot } from "./prepare-overhead-path/preparePivot";
import { settledFall } from "./prepare-overhead-path/settledFall";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Bind the loop to the partner's fixed receiving frames before adding the
 * presentation and the hand clearances. As in Godot's skeleton binding,
 * the reference geometry is resolved before the varying transforms.
 */
export function prepareOverheadPath(props: IOverheadPathProps): IAutoMovieResult<IOverheadPlacement, IAutoMovieMotionError, null> {
  function region(
    name: AutoMovieHumanoidRegion,
  ): IAutoMovieMotionHumanStrikingBody.IRegionResult {
    return prepareStrikingRegion(props.body, name)(props.bones);
  }
  const crown: IAutoMovieVector3 = region("crown").point;
  const nape: IAutoMovieVector3 = region("nape").point;
  const throat: IAutoMovieVector3 = region("throat").point;
  const chest: IAutoMovieMotionHumanStrikingBody.IRegionResult =
    region("sternum");
  const neck: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
    nape,
    throat,
  )(0.5);
  const up: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineVector3.subtract(crown, neck),
  );
  const across: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    throat,
    nape,
  );
  const forward: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineVector3.subtract(
      across,
      AutoMovieEngineVector3.scale(up, AutoMovieEngineVector3.dot(across, up)),
    ),
  );
  const level: IAutoMovieQuaternion = prepareAlignHumanHandSurface({
    normal: NORMAL,
    forward: FORWARD,
  })({ normal: up, forward });
  // The front's fall about the nape's side-to-side axis.
  const side: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    level,
    {
      x: 1,
      y: 0,
      z: 0,
    },
  );
  const tilt: (degrees: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle(side);
  const worn: ReturnType<typeof prepareAligned> = prepareAligned(props.wear);
  const centred: ReturnType<typeof prepareAligned> = prepareAligned(
    props.centre,
  );
  const arcAt: (degrees: number) => number = prepareFallArc(
    props.front,
    props.wear,
  );
  const chestClearance: number = REST + props.clearance;
  function tilted(degrees: number): IAutoMovieQuaternion {
    return AutoMovieEngineQuaternion.normalize(
      AutoMovieEngineQuaternion.multiply(tilt(degrees), level),
    );
  }
  function atFall(degrees: number): IAutoMovieRigidTransform {
    return worn(tilted(degrees), nape);
  }
  function gap(degrees: number): number {
    const frame: IAutoMovieRigidTransform = atFall(degrees);
    const front: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      frame.position,
      AutoMovieEngineQuaternion.rotateVector(frame.rotation, props.front),
    );
    return (
      AutoMovieEngineVector3.dot(
        AutoMovieEngineVector3.subtract(front, chest.point),
        chest.normal,
      ) -
      REST -
      props.clearance
    );
  }
  // The hands hold the front until the loop is worn, so its front comes no
  // nearer the chest than they can: a loop whose front is already within
  // that clearance when level cannot be lowered onto the chest by hand.
  const levelGap: number = gap(0);
  if (levelGap <= 0)
    return refuseHumanMotion({
      kind: "reach",
      axis: "prop",
      value: levelGap + REST + props.clearance,
      feasible: {
        kind: "range",
        minimum: chestClearance,
        maximum: null,
        unit: "m",
      },
      reason: `the loop's front, held level at the nape, lies within the holding hands' clearance of ${(1000 * chestClearance).toFixed(0)} mm off the partner's chest`,
      fix: "use a loop whose front hangs farther from the nape",
    });
  let limit: number = 90;
  for (let d: number = STEP; d <= 90; d += STEP)
    if (gap(d) <= 0) {
      let lo: number = Math.max(0, d - STEP);
      let hi: number = d;
      for (let i: number = 0; i < 40; ++i) {
        const mid: number = (lo + hi) / 2;
        if (gap(mid) > 0) lo = mid;
        else hi = mid;
      }
      limit = lo;
      break;
    }
  const apex: IKey = {
    frame: centred(
      level,
      AutoMovieEngineVector3.add(
        crown,
        AutoMovieEngineVector3.scale(up, CLEAR),
      ),
    ),
    pivot: props.centre,
  };
  const neckLevel: IKey = {
    frame: centred(level, neck),
    pivot: props.wear,
  };

  const value: IOverheadPlacement = {
    apex: apex.frame,
    path,
    stops(start, handGap, admit): IAutoMovieResult<IOverheadStops, IAutoMovieMotionError, null> {
      const selected = choose(
        start,
        handGap,
        admit,
      );
      if (!selected.success) return selected;
      const { keys, lengths, released } = selected.value;
      return { ...selected, value: {
        frames: keys.map(({ frame }: IKey): IAutoMovieRigidTransform => frame),
        lengths,
        released,
      } };
    },
  };
  return { success: true, value };

  function path(start: IAutoMovieRigidTransform, handGap?: IOverheadHandGap): IAutoMovieResult<IOverheadPath, IAutoMovieMotionError, null> {
    const selected = choose(start, handGap);
    if (!selected.success) return selected;
    const { keys, lengths, released } = selected.value;
    const moves: readonly ReturnType<typeof prepareBetween>[] = keys
      .slice(0, -1)
      .map((key: IKey, i: number) => prepareBetween(key, keys[i + 1]!));
    const eased: (u: number) => number =
      AutoMovieEngineMotionSampling.prepareMinimumJerk().share;
    const total: number = lengths.reduce(
      (a: number, b: number): number => a + b,
      0,
    );
    return { ...selected, value: {
      apex: keys[1]!.frame,
      worn: keys.at(-1)!.frame,
      length: total,
      ...(released ? { assistUntil: 1 - lengths.at(-1)! / total } : {}),
      at: (ratio: number): IAutoMovieRigidTransform => {
        let left: number = Math.min(1, Math.max(0, ratio)) * total;
        let i: number = 0;
        for (; i < lengths.length - 1 && left > lengths[i]!; ++i)
          left -= lengths[i]!;
        return moves[i]!(eased(Math.min(1, left / lengths[i]!)));
      },
    } };
  }

  function choose(
    start: IAutoMovieRigidTransform,
    handGap?: IOverheadHandGap,
    admit?: AdmitOverheadSpan,
  ): IAutoMovieResult<ICourse, IAutoMovieMotionError, null> {
    const lowered: IAutoMovieRigidTransform = atFall(0);
    const liftFailure: { result?: ReturnType<typeof refuseHumanMotion> } = {};
    const lifted: boolean | undefined = admit?.("lift", start, apex.frame,
      (surface: string, ratio: number, gap: number, minimum: number): void => {
        liftFailure.result ??= refuseHumanMotion({
          kind: "reach",
          axis: "prop",
          value: { phase: "lift", surface, ratio, gap },
          reason: `the loop's lift to the crown cannot be certified at ${(ratio * 100).toFixed(1)}% with ${surface} at a ${(gap * 1000).toFixed(2)} mm gap against a ${(minimum * 1000).toFixed(2)} mm minimum`,
          fix: "present the loop clear of both bodies before lifting",
        }, undefined, AutoMovieEngineVector3.prepareLerp(start.position, apex.frame.position)(ratio));
      });
    if (lifted === false)
      return liftFailure.result ?? refuseHumanMotion({
        kind: "reach",
        axis: "prop",
        value: "lift",
        reason: "the loop or a carrying hand meets an upper body on the lift to the crown",
        fix: "present the loop clear of both bodies before lifting",
      });
    let fall: number = limit;
    let neckKey: IKey = neckLevel;
    let released: boolean = false;
    if (handGap !== undefined) {
      const candidate: number | undefined = settledFall(
        fall,
        (degrees: number): number => handGap.shoulders(atFall(degrees)),
      );
      const settled: number | undefined =
        admit === undefined || candidate === undefined
          ? candidate
          : admit("lower", apex.frame, neckLevel.frame) &&
              admit("assistedSeat", neckLevel.frame, lowered)
            ? admittedFall(lowered, candidate, atFall, (from, to) =>
                admit("assistedSeat", from, to),
              )
            : undefined;
      if (settled !== undefined) fall = settled;
      else {
        // Use half the opening's spare radial clearance to pass behind the
        // head. Check the complete passage before letting the assistant go.
        const spare: number =
          props.halfBreadth - props.body.measure.headRadius;
        const behind: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
          neck,
          AutoMovieEngineVector3.scale(forward, spare / 2),
        );
        neckKey = {
          frame: centred(level, behind),
          pivot: props.wear,
        };
        const sweeps: IOverheadHandGap["sweeps"] = handGap.sweeps;
        const carrierFall: number | undefined =
          admit === undefined
            ? sweeps !== undefined && clearsBetween(apex, neckKey, sweeps.assisted)
              ? admittedFall(neckKey.frame, fall, atFall, (from, to) =>
                  clearsBetween(
                    { frame: from, pivot: neckKey.pivot },
                    { frame: to, pivot: neckKey.pivot },
                    sweeps.carried,
                  ),
                )
              : undefined
            : admit("lower", apex.frame, neckKey.frame)
              ? admittedFall(neckKey.frame, fall, atFall, (from, to) =>
                  admit("carriedSeat", from, to),
                )
              : undefined;
        if (carrierFall === undefined)
          return refuseHumanMotion({
            kind: "reach",
            axis: "prop",
            value: handGap.shoulders(atFall(0)),
            reason:
              "the loop cannot clear the partner during handover at the nape",
            fix: "use a loop whose grips reach farther from the partner or adjust their entry pose",
          });
        fall = carrierFall;
        released = true;
      }
    }
    const final: IAutoMovieRigidTransform = atFall(fall);
    const keys: IKey[] = [{ frame: start, pivot: props.centre }, apex, neckKey];
    if (!released) keys.push({ frame: lowered, pivot: props.wear });
    keys.push({ frame: final, pivot: props.wear });

    // The last segment includes the front's travel about the nape as well
    // as any translation of the pivot.
    const turnLength: number = arcAt(fall);
    const lengths: number[] = keys
      .slice(0, -1)
      .map((key: IKey, i: number): number => {
        const last: boolean = i + 2 === keys.length;
        if (last && !released) return Math.max(1e-6, turnLength);
        const pivotOf: ReturnType<typeof preparePivot> = preparePivot(
          key.pivot,
        );
        const travel: number = AutoMovieEngineVector3.distance(
          pivotOf(key.frame),
          pivotOf(keys[i + 1]!.frame),
        );
        return Math.max(1e-6, travel + (last ? turnLength : 0));
      });
    return { success: true, value: { keys, lengths, released } };
  }
}

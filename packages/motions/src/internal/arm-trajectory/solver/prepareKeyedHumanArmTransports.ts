import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanArmGeometry,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareResolveHumanArmChain } from "../../arm-placement/prepareResolveHumanArmChain";
import { HUMAN_ARM_TRAJECTORY_TOLERANCE } from "../../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import { ZERO } from "../../reference-frames/ZERO";
import type { IContext as IHumanArmTrajectoryModelContext } from "../human-arm-trajectory-model/IContext";
import type { IEvaluation as IHumanArmTrajectoryModelEvaluation } from "../human-arm-trajectory-model/IEvaluation";
import type { ISite as IHumanArmTrajectoryModelSite } from "../human-arm-trajectory-model/ISite";
import type { IHumanArmSwivelKey } from "../kinematics/IHumanArmSwivelKey";
import type { IHumanArmSwivelKeyFrame } from "../kinematics/IHumanArmSwivelKeyFrame";
import { prepareHumanArmSwivelKey } from "../kinematics/prepareHumanArmSwivelKey";
import { prepareHumanArmTrajectoryContactCircle } from "../prepareHumanArmTrajectoryContactCircle";
import type { IHumanArmLaidTrajectoryRead } from "./IHumanArmLaidTrajectoryRead";

/**
 * Fit a refused trajectory's transports again in closed form, keyed. A
 * transport is a run of frames no hold prescribes, between the fixed first
 * frame, the holds and the fixed last frame. Its keys are its two ends, as the
 * holds were tracked, and every frame a key is added at. Between two keys each
 * frame keeps the laid trajectory's own wrist path, hand attitude, swivel and
 * flexion, moved by the keys' differences from the laid poses blended by the
 * minimum-jerk polynomial, and is placed by the two-bone fit
 * (`prepareHumanArmSwivelKey`). The model reads the whole trajectory again,
 * its sweeps included, as the trajectory's admission does. Where it still
 * fails inside a transport, a key is added at the middle of the first failing
 * run: the clear swivel nearest the frame before on the hand's place there
 * (`prepareHumanArmTrajectoryContactCircle`), as MoveIt's Cartesian
 * interpolator adds an IK state where an interval fails its check
 * (`cartesian_interpolator.cpp`, `validateAndImproveInterval`).
 * Parameter c: The action's geometry on the trajectory's frame grid.
 * Parameter prescribed: Whether every arm's site at a frame prescribes the
 *   hand's pose.
 * Returns: The reader of a trajectory whose holds were tracked: its reading
 *   with the transports keyed, admitted; none where a key frame has no clear
 *   swivel, a key would repeat, or the model refuses frames no transport
 *   holds.
 */
export function prepareKeyedHumanArmTransports(
  c: IHumanArmTrajectoryModelContext,
  prescribed: (g: number) => boolean,
): (
  laid: readonly (readonly (readonly number[])[])[],
  read: IHumanArmLaidTrajectoryRead,
  verdict: IHumanArmTrajectoryModelEvaluation,
) => IHumanArmLaidTrajectoryRead | undefined {
  // The transports. The first frame is fixed, and so is the last unless the
  // action is open.
  const runs: IRun[] = [];
  const fixed = (g: number): boolean =>
    prescribed(g) || (g === c.n - 1 && !c.open);
  for (let g: number = 1; g < c.n; ) {
    if (fixed(g)) {
      ++g;
      continue;
    }
    const from: number = g;
    while (g < c.n && !fixed(g)) ++g;
    runs.push({ from, to: g - 1 });
  }
  const keyOf: ((k: number) => IHumanArmSwivelKeyFrame)[] = c.setups.map(
    (_: IAutoMovieMotionHumanArmGeometry.ISetup, a: number) =>
      prepareHumanArmSwivelKey(c, a),
  );
  const resolveOf: ReturnType<typeof prepareResolveHumanArmChain>[] =
    c.setups.map((setup: IAutoMovieMotionHumanArmGeometry.ISetup) =>
      prepareResolveHumanArmChain(setup),
    );
  return (
    laid: readonly (readonly (readonly number[])[])[],
    read: IHumanArmLaidTrajectoryRead,
    verdict: IHumanArmTrajectoryModelEvaluation,
  ): IHumanArmLaidTrajectoryRead | undefined => {
    if (c.still) return undefined;
    // A transport's last frame, or the fixed frame after it, whose step from
    // the transport the sweep reads.
    const last = (run: IRun): number => Math.min(run.to + 1, c.n - 1);
    const failingIn = (
      evaluation: IHumanArmTrajectoryModelEvaluation,
      run: IRun,
    ): number | undefined => {
      for (let g: number = run.from; g <= last(run); ++g)
        if (evaluation.placementFailing[g]) return g;
      return undefined;
    };
    const open: IRun[] = runs.filter(
      (run: IRun): boolean => failingIn(verdict, run) !== undefined,
    );
    if (open.length === 0) return undefined;
    const base: readonly (readonly number[][])[] = read.x;
    const x: number[][][] = base.map((arm: readonly number[][]): number[][] => [
      ...arm,
    ]);
    // Each frame's own key, read once where a transport needs it.
    const own: (IHumanArmSwivelKey | undefined)[][] = base.map(
      (): (IHumanArmSwivelKey | undefined)[] => new Array(c.n),
    );
    function ownAt(a: number, k: number): IHumanArmSwivelKey | undefined {
      return (own[a]![k] ??= keyOf[a]!(k).read(base[a]![k]!));
    }
    // A key's difference from the frame's own pose, from two poses there.
    function shift(
      a: number,
      k: number,
      from: readonly number[],
      to: readonly number[],
    ): IShift | undefined {
      if (same(from, to)) return NONE;
      const was: IHumanArmSwivelKey | undefined =
        from === base[a]![k] ? ownAt(a, k) : keyOf[a]!(k).read(from);
      const now: IHumanArmSwivelKey | undefined = keyOf[a]!(k).read(to);
      if (was === undefined || now === undefined) return undefined;
      return {
        none: false,
        wrist: AutoMovieEngineVector3.subtract(now.wrist, was.wrist),
        hand: AutoMovieEngineQuaternion.multiply(
          now.hand,
          AutoMovieEngineQuaternion.inverse(was.hand),
        ),
        swivel: ((((now.swivel - was.swivel) % 360) + 540) % 360) - 180,
        flexion: now.flexion - was.flexion,
      };
    }
    // Each transport's keys in ascending frames, with each arm's difference.
    const keys: IKey[][] = [];
    for (const run of open) {
      const ends: IKey[] = [];
      for (const k of run.to + 1 < c.n
        ? [run.from - 1, run.to + 1]
        : [run.from - 1]) {
        const shifts: (IShift | undefined)[] = x.map(
          (_: number[][], a: number): IShift | undefined =>
            shift(a, k, laid[a]![k]!, base[a]![k]!),
        );
        if (shifts.some((s: IShift | undefined): boolean => s === undefined))
          return undefined;
        ends.push({ at: k, shifts: shifts as IShift[] });
      }
      keys.push(ends);
    }
    // Lay each transport's frames between its keys. An open action's frames
    // past its last key keep that key's difference.
    function lay(run: IRun, list: readonly IKey[]): boolean {
      for (let i: number = 0; i < list.length; ++i) {
        const left: IKey = list[i]!;
        const right: IKey | undefined = list[i + 1];
        const end: number = right?.at ?? run.to + 1;
        for (let k: number = Math.max(left.at + 1, run.from); k < end && k <= run.to; ++k)
          for (let a: number = 0; a < x.length; ++a) {
            const l: IShift = left.shifts[a]!;
            const r: IShift = right?.shifts[a] ?? l;
            if (l.none && r.none) {
              x[a]![k] = base[a]![k]!;
              continue;
            }
            const mine: IHumanArmSwivelKey | undefined = ownAt(a, k);
            if (mine === undefined) return false;
            const u: number =
              right === undefined
                ? 0
                : (c.times[k]! - c.times[left.at]!) /
                  (c.times[right.at]! - c.times[left.at]!);
            const s: number = u * u * u * (10 - 15 * u + 6 * u * u);
            const q: number[] | undefined = keyOf[a]!(k).place(
              {
                wrist: AutoMovieEngineVector3.add(
                  mine.wrist,
                  AutoMovieEngineVector3.prepareLerp(l.wrist, r.wrist)(s),
                ),
                hand: AutoMovieEngineQuaternion.multiply(
                  AutoMovieEngineQuaternion.prepareSlerp(l.hand, r.hand)(s),
                  mine.hand,
                ),
                swivel: mine.swivel + l.swivel + s * (r.swivel - l.swivel),
                flexion: mine.flexion + l.flexion + s * (r.flexion - l.flexion),
              },
              base[a]![k]!,
            );
            if (q === undefined) return false;
            x[a]![k] = q;
          }
      }
      return true;
    }
    let reading: IHumanArmTrajectoryModelEvaluation = verdict;
    let before: readonly (readonly (readonly number[])[])[] = base;
    for (;;) {
      for (let r: number = 0; r < open.length; ++r)
        if (!lay(open[r]!, keys[r]!)) return undefined;
      const changed: boolean[] = Array.from(
        { length: c.n },
        (_: unknown, k: number): boolean =>
          x.some(
            (arm: number[][], a: number): boolean =>
              !same(arm[k]!, before[a]![k]!),
          ),
      );
      const evaluation: IHumanArmTrajectoryModelEvaluation = read.evaluate(x, {
        reading,
        laid: changed,
      });
      if (evaluation.worst.value <= HUMAN_ARM_TRAJECTORY_TOLERANCE)
        return { ...read, x, evaluation };
      reading = evaluation;
      before = x.map((arm: number[][]): number[][] => [...arm]);
      // A key at the middle of each transport's first failing run.
      let added: boolean = false;
      for (let r: number = 0; r < open.length; ++r) {
        const run: IRun = open[r]!;
        const first: number | undefined = failingIn(evaluation, run);
        if (first === undefined) continue;
        let end: number = first;
        while (end + 1 <= last(run) && evaluation.placementFailing[end + 1]) ++end;
        const m: number = Math.min(
          run.to,
          Math.max(run.from, Math.floor((first + end) / 2)),
        );
        const list: IKey[] = keys[r]!;
        if (list.some((key: IKey): boolean => key.at === m)) return undefined;
        const shifts: IShift[] = [];
        const clears: number[][] = [];
        for (let a: number = 0; a < x.length; ++a) {
          const placed: ReturnType<ReturnType<(typeof resolveOf)[number]>> =
            resolveOf[a]!(c.frames[a]![m]!)(x[a]![m]!);
          const site: IHumanArmTrajectoryModelSite = {
            point: placed.wrist,
            contact: ZERO,
            rotation: placed.hand,
            disc: 0,
          };
          const clear: number[] | undefined = prepareHumanArmTrajectoryContactCircle(
            {
              ...c,
              sites: c.sites.map(
                (
                  sites: readonly (IHumanArmTrajectoryModelSite | undefined)[],
                  i: number,
                ): (IHumanArmTrajectoryModelSite | undefined)[] =>
                  i === a
                    ? sites.map(
                        (
                          asked: IHumanArmTrajectoryModelSite | undefined,
                          g: number,
                        ): IHumanArmTrajectoryModelSite | undefined =>
                          g === m ? site : asked,
                      )
                    : [...sites],
              ),
            },
            a,
            m,
            m - 1,
          )(x[a]![m - 1]!)[0];
          // No swivel clears the hand's place: the transport's admissible set
          // is empty there, and the optimiser has it.
          if (clear === undefined) return undefined;
          const moved: IShift | undefined = shift(a, m, base[a]![m]!, clear);
          if (moved === undefined) return undefined;
          shifts.push(moved);
          clears.push(clear);
        }
        // The key frame holds its clear pose exactly; the frames about it are
        // laid again between their keys.
        for (let a: number = 0; a < x.length; ++a) x[a]![m] = clears[a]!;
        const after: number = list.findIndex(
          (key: IKey): boolean => key.at > m,
        );
        if (after === -1) list.push({ at: m, shifts });
        else list.splice(after, 0, { at: m, shifts });
        added = true;
      }
      // The model refuses frames no transport holds.
      if (!added) return undefined;
    }
  };
}

/**
 * A transport: a run of frames no hold prescribes.
 */
interface IRun {
  /**
   * The run's first frame.
   */
  from: number;
  /**
   * The run's last frame.
   */
  to: number;
}

/**
 * A transport's key: a frame and each arm's difference there.
 */
interface IKey {
  /**
   * The key's frame.
   */
  at: number;
  /**
   * Each arm's difference from its own pose at the frame.
   */
  shifts: IShift[];
}

/**
 * A key's difference from a frame's own pose.
 */
interface IShift {
  /**
   * Whether the key is the frame's own pose.
   */
  none: boolean;
  /**
   * The wrist's displacement in the parent frame, metres.
   */
  wrist: IAutoMovieVector3;
  /**
   * The hand's turn in the parent frame, applied on the left.
   */
  hand: IAutoMovieQuaternion;
  /**
   * The swivel's change, degrees, the shorter way.
   */
  swivel: number;
  /**
   * The flexion's change, degrees.
   */
  flexion: number;
}

/**
 * No difference.
 */
const NONE: IShift = {
  none: true,
  wrist: ZERO,
  hand: { x: 0, y: 0, z: 0, w: 1 },
  swivel: 0,
  flexion: 0,
};

/**
 * Whether two coordinate vectors are equal.
 */
function same(a: readonly number[], b: readonly number[]): boolean {
  if (a === b) return true;
  for (let i: number = 0; i < a.length; ++i) if (a[i] !== b[i]) return false;
  return a.length === b.length;
}

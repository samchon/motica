import { AutoMovieEngineRandom } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieRandom,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import { MathUtils, Quaternion, Vector3 } from "three";

import { AutoMovieRenderHumanCartoon } from "../../scene/AutoMovieRenderHumanCartoon";
import type { ICartoonFaceChannels } from "./ICartoonFaceChannels";
import { cartoonCueFinding } from "./cartoonCueFinding";
import { prepareCartoonFaceChannels } from "./prepareCartoonFaceChannels";

/**
 * Prepare independent cue and blink sampling in film seconds.
 *
 * Blink frequency follows the task means in Bentivoglio et al., Movement
 * Disorders 12(6), 1997, DOI 10.1002/mds.870120629. One seeded onset per mean interval preserves the
 * preset cadence. Closure and opening take 0.08 and 0.16 seconds. Forward
 * gaze follows VRM 1.0's world-to-head projection on Polygon Man's axes.
 * {@link https://github.com/vrm-c/vrm-specification/blob/master/specification/VRMC_vrm-1.0/lookAt.md#yaw-and-pitch-in-lookat-space}
 */
export function prepareCartoonFaceDriver(
  props: AutoMovieRenderHumanCartoon.IFaceDriverProps,
): IAutoMovieResult<AutoMovieRenderHumanCartoon.FaceDriver, IAutoMovieMotionError, AutoMovieRenderHumanCartoon.FaceDriver | null> {
  const mode: NonNullable<AutoMovieRenderHumanCartoon.IFaceDriverProps["blink"]> = props.blink ?? "none";
  const gazeAt: AutoMovieRenderHumanCartoon.IFaceDriverProps["gazeAt"] = props.gazeAt;
  const authored: readonly AutoMovieRenderHumanCartoon.IFaceCue[] = props.cues ?? [];
  const cues: Required<Pick<AutoMovieRenderHumanCartoon.IFaceCue, "at" | "ease">>[] = [];
  const channels: ICartoonFaceChannels[] = [];
  const errors: IAutoMovieMotionError[] = [];
  for (const [index, cue] of authored.entries()) {
    const path: string = `$input.cues[${index}]`;
    for (const axis of ["at", "ease", "hold"] as const) {
      const seconds: number = cue[axis] ?? 0;
      if (!(seconds >= 0)) errors.push(cartoonCueFinding({
        kind: "parameter", axis, path: `${path}.${axis}`, value: seconds,
        expected: "A nonnegative time in film seconds.",
        reason: `Cartoon cue ${axis} must be nonnegative`,
        fix: "Use a nonnegative number of seconds.",
        feasible: { kind: "range", minimum: 0, maximum: null, unit: "s" },
      }, cue.at));
    }
    const prior: AutoMovieRenderHumanCartoon.IFaceCue | undefined = authored[index - 1];
    if (prior !== undefined && cue.at >= 0 &&
        (cue.at <= prior.at || cue.at < prior.at + (prior.ease ?? 0) + (prior.hold ?? 0)))
      errors.push(cartoonCueFinding({
        kind: "cut", axis: "at", path: `${path}.at`, value: cue.at,
        expected: "An increasing cue time after the preceding hold and transition.",
        reason: "Cartoon cues require ordered non-overlapping film intervals",
        fix: "Move this cue after the previous transition and hold.", feasible: null,
      }, cue.at));
    const prepared: ReturnType<typeof prepareCartoonFaceChannels> = prepareCartoonFaceChannels(cue, path);
    if (!prepared.success) errors.push(...prepared.errors);
    else if (errors.length === 0) {
      cues.push({ at: cue.at, ease: cue.ease ?? 0 });
      channels.push(prepared.value);
    }
  }
  if (errors.length !== 0 && cues.length === 0 && mode === "none" && gazeAt === undefined)
    return { success: false, value: null, errors };

  const period: number = mode === "none" ? Infinity : 60 / (
    mode === "focused" ? 4.5 : mode === "rest" ? 17 : 26
  );
  const random: IAutoMovieRandom = AutoMovieEngineRandom.createRandom(
    AutoMovieEngineRandom.deriveSeed(props.seed, "cartoon-blink"),
  );
  const neutral: ICartoonFaceChannels = {
    units: new Map(),
    jaw: { opening: 0, protrusion: 0, lateralExcursion: 0 },
  };
  function sample(filmTime: number, head: IAutoMovieRigidTransform): AutoMovieRenderHumanCartoon.IFaceSample {
    let first: number = 0;
    let last: number = cues.length;
    while (first < last) {
      const middle: number = Math.floor((first + last) / 2);
      if (cues[middle]!.at <= filmTime) first = middle + 1;
      else last = middle;
    }
    const cue: (typeof cues)[number] | undefined = cues[first - 1];
    const blend: number = cue === undefined || cue.ease === 0
      ? 1
      : MathUtils.smoothstep(filmTime - cue.at, 0, cue.ease);
    const before: ICartoonFaceChannels = channels[first - 2] ?? neutral;
    const after: ICartoonFaceChannels = channels[first - 1] ?? neutral;

    let blink: number = 0;
    if (mode !== "none" && filmTime >= 0) {
      const interval: number = Math.floor(filmTime / period);
      const onset: number = interval * period + random.float(interval) * (period - 0.24);
      const elapsed: number = filmTime - onset;
      blink = elapsed < 0.08
        ? MathUtils.smoothstep(elapsed, 0, 0.08)
        : 1 - MathUtils.smoothstep(elapsed, 0.08, 0.24);
    }
    const units: AutoMovieRenderHumanCartoon.IUnitIntensity[] = [];
    for (const unit of AutoMovieRenderHumanCartoon.SUPPORTED_UNITS) {
      const previous: AutoMovieRenderHumanCartoon.IBilateralMouthIntensity | undefined = before.units.get(unit);
      const current: AutoMovieRenderHumanCartoon.IBilateralMouthIntensity | undefined = after.units.get(unit);
      for (const side of ["left", "right"] as const) {
        const authored: number = MathUtils.lerp(previous?.[side] ?? 0, current?.[side] ?? 0, blend);
        const intensity: number = unit === "eyesClosed" ? Math.max(authored, blink) : authored;
        if (intensity > 0) units.push({ unit, side, intensity });
      }
    }
    const target: IAutoMovieVector3 | undefined = gazeAt?.(filmTime);
    const headPose: AutoMovieRenderHumanCartoon.IHeadPose = {
      jaw: {
        opening: MathUtils.lerp(before.jaw.opening, after.jaw.opening, blend),
        protrusion: MathUtils.lerp(before.jaw.protrusion, after.jaw.protrusion, blend),
        lateralExcursion: MathUtils.lerp(before.jaw.lateralExcursion, after.jaw.lateralExcursion, blend),
      },
    };
    if (target !== undefined) {
      const offset: Vector3 = new Vector3(target.x - head.position.x, target.y - head.position.y, target.z - head.position.z)
        .applyQuaternion(new Quaternion(head.rotation.x, head.rotation.y, head.rotation.z, head.rotation.w).invert());
      if (offset.x >= 0) {
        const gaze: AutoMovieRenderHumanCartoon.IEyeGaze = {
          horizontal: Math.round(MathUtils.clamp(MathUtils.radToDeg(Math.atan2(offset.z, offset.x)), -30, 30) * 2) / 2,
          vertical: Math.round(MathUtils.clamp(MathUtils.radToDeg(Math.atan2(offset.y, Math.hypot(offset.x, offset.z))), -20, 20) * 2) / 2,
        };
        headPose.eyes = { left: gaze, right: gaze };
      }
    }
    return { head: headPose, expression: { units } };
  }
  return errors.length === 0
    ? { success: true, value: sample }
    : { success: false, value: sample, errors };
}

import type {
  IAutoMovieResult,
  IAutoMovieRetainedRootError,
  IAutoMovieRetainedWorldRootComparison,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { WorldRootAdmission } from "./WorldRootAdmission";
import { admitWorldRootSide } from "./admitWorldRootSide";
import { worldRootPhaseOf } from "./worldRootPhaseOf";

/**
 * Compare admitted world-root witnesses without drawing.
 *
 * Verify manifests, records, source inputs and stills. Match native time,
 * played cues or phases of corresponding intervals. Report displacement in
 * world metres or identify the first failed input.
 */
export async function compareWorldRoots(
  props: IAutoMovieRetainedWorldRootComparison.IProps,
): Promise<IAutoMovieResult<IAutoMovieRetainedWorldRootComparison.ICompared, IAutoMovieRetainedRootError, null>> {
  const matched: IAutoMovieRetainedWorldRootComparison.IMatch = props.match;
  const earlier: WorldRootAdmission = await admitWorldRootSide(
    props.earlier,
    "earlier",
    matched.type === "played-cue" ? matched.earlier : undefined,
  );
  if (!earlier.success) {
    const { success: _, ...detail } = earlier;
    return refuse(detail);
  }
  const current: WorldRootAdmission = await admitWorldRootSide(
    props.current,
    "current",
    matched.type === "played-cue" ? matched.current : undefined,
  );
  if (!current.success) {
    const { success: _, ...detail } = current;
    return refuse(detail);
  }

  const left: IAutoMovieRetainedWorldRootComparison.IWitness = earlier.witness;
  const right: IAutoMovieRetainedWorldRootComparison.IWitness = current.witness;
  if (left.source.role !== right.source.role)
    return refuse({ type: "incomparable", reason: "role" });
  if (left.source.worldFrameSha256 !== right.source.worldFrameSha256)
    return refuse({ type: "incomparable", reason: "world-frame" });
  if (
    matched.type === "native-time" &&
    left.time.seconds !== right.time.seconds
  )
    return refuse({ type: "incomparable", reason: "clock" });
  if (
    matched.type === "played-cue" &&
    (left.cue?.kind !== right.cue?.kind ||
      left.cue?.source !== right.cue?.source)
  )
    return refuse({ type: "incomparable", reason: "cue" });
  let phase: IAutoMovieRetainedWorldRootComparison.IComparedPhase | undefined;
  if (matched.type === "phase") {
    // A phase runs forward across a nonempty interval on each side.
    const span: number = matched.current.to - matched.current.from;
    if (matched.earlier.to <= matched.earlier.from || span <= 0)
      return refuse({ type: "incomparable", reason: "phase" });
    phase = {
      earlier: worldRootPhaseOf(matched.earlier, left.time.seconds),
      current: worldRootPhaseOf(matched.current, right.time.seconds),
    };
    // Native cells can meet a phase only to within half a frame of the later
    // interval, so a wider difference names two different moments.
    if (
      [phase.earlier, phase.current].some(
        (value: number): boolean => value < 0 || value > 1,
      ) ||
      Math.abs(phase.earlier - phase.current) > 0.5 / (current.fps * span)
    )
      return refuse({ type: "incomparable", reason: "phase" });
  }

  const displacement: IAutoMovieVector3 = {
    x: right.root.x - left.root.x,
    y: right.root.y - left.root.y,
    z: right.root.z - left.root.z,
  };
  return {
    success: true,
    value: {
      match: matched.type,
      basis: "world-metres",
      displacement,
      distance: Math.hypot(displacement.x, displacement.y, displacement.z),
      ...(phase === undefined ? {} : { phase }),
      projection:
        earlier.projection === null || current.projection === null
          ? "unavailable"
          : earlier.projection === current.projection
            ? "same"
            : "different",
      earlier: left,
      current: right,
    },
  };

  function refuse(
    detail: IAutoMovieRetainedWorldRootComparison.IRefusal,
  ): IAutoMovieResult.IFailure<null, IAutoMovieRetainedRootError> {
    const { side, reason, type } = detail;
    return {
      success: false,
      value: null,
      errors: [{
        domain: "inspection",
        kind: "retained-root",
        severity: "error",
        detail,
        path: side === undefined ? "$input.match" : `$input.${side}`,
        value: reason,
        expected: "Two sealed root samples in the same world frame at corresponding times",
        reason: `The retained root comparison cannot use the ${reason}: ${type}.`,
        fix: side === undefined
          ? "Select retained samples with matching roles, world frames and times."
          : "Provide the intact record, sealed source and still for the affected sample.",
      }],
    };
  }
}

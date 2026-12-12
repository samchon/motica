import type { IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieEnginePlanarSupport } from "../../kinematics/AutoMovieEnginePlanarSupport";
import { FILM_REFINEMENT } from "../film-tolerance/FILM_REFINEMENT";
import { FILM_REFINEMENT_ANGLE } from "../film-tolerance/FILM_REFINEMENT_ANGLE";
import { createBinaryMinHeap } from "../priority-queue/createBinaryMinHeap";
import { DEG2RAD } from "../rotation/quaternion/DEG2RAD";
import type { IPlanarSupportCoordinates } from "./IPlanarSupportCoordinates";
import type { IPlanarSupportSearchEntry } from "./IPlanarSupportSearchEntry";
import { PLANAR_SUPPORT_BOX_BUDGET } from "./PLANAR_SUPPORT_BOX_BUDGET";
import { PLANAR_SUPPORT_LINKS } from "./PLANAR_SUPPORT_LINKS";
import type { PlanarSupportBox } from "./PlanarSupportBox";
import { closePlanarSupportBoundary, PLANAR_SUPPORT_BOUNDARY_TRIALS } from "./closePlanarSupportBoundary";
import { liftPlanarSupportAngle } from "./liftPlanarSupportAngle";
import { preparePlanarSupportBounds } from "./preparePlanarSupportBounds";
import { preparePlanarSupportCandidate } from "./preparePlanarSupportCandidate";
import { readLockedPlanarSupport } from "./readLockedPlanarSupport";

/**
 * Solve contact and proximal closure analytically inside each trial. Exclude
 * distal intervals by planar triangle and coordinate bounds, then bisect the
 * remaining ones as in Celaya, Creemers and Ros, Exact interval propagation
 * for the efficient solution of planar linkages (2007), §II and §VI.
 */
export function projectPlanarSupport(
  props: AutoMovieEnginePlanarSupport.IProps,
  search: boolean = true,
): IAutoMovieResult<AutoMovieEnginePlanarSupport.IPose, AutoMovieEnginePlanarSupport.IError, null> {
  const { root, links, joints, terminal } = props;
  const tau: number = 2 * Math.PI;
  const jointOrder: AutoMovieEnginePlanarSupport.IBounds[] = PLANAR_SUPPORT_LINKS.map((name) => joints[name]);
  const angleRoundoff: number = 64 * Number.EPSILON * Math.max(
    1,
    ...jointOrder.flatMap((joint) => [Math.abs(joint.minimum), Math.abs(joint.maximum)]),
  );
  const errors: AutoMovieEnginePlanarSupport.IError[] = [];
  for (const name of PLANAR_SUPPORT_LINKS) {
    const { length, radius } = links[name];
    if (length <= 0) invalid(`links.${name}.length`, length, "A positive axial length.");
    if (radius < 0) invalid(`links.${name}.radius`, radius, "A nonnegative cross-section radius.");
  }
  for (const name of PLANAR_SUPPORT_LINKS) {
    const bounds: AutoMovieEnginePlanarSupport.IBounds = joints[name];
    if (bounds.maximum < bounds.minimum || bounds.maximum - bounds.minimum > tau + angleRoundoff)
      invalid(`joints.${name}`, bounds, "An ordered joint interval at most one turn wide.");
  }
  if (terminal.maximum < terminal.minimum)
    invalid("terminal", terminal, "An ordered longitudinal interval.");
  if (terminal.lift !== undefined && terminal.lift < 0)
    invalid("terminal.lift", terminal.lift, "A terminal lift at or above the floor.");
  if (errors.length !== 0) return { success: false, value: null, errors };

  const reach: number = PLANAR_SUPPORT_LINKS.reduce((total, name) => total + links[name].length, 0);
  const roundoff: number = 64 * Number.EPSILON * Math.max(
    1,
    reach,
    Math.abs(props.floor - root.y),
    terminal.lift ?? 0,
    ...PLANAR_SUPPORT_LINKS.map((name) => links[name].radius),
  );
  const z: AutoMovieEnginePlanarSupport.IBounds = {
    minimum: Math.max(-reach - roundoff, terminal.minimum - root.z),
    maximum: Math.min(reach + roundoff, terminal.maximum - root.z),
  };
  if (z.maximum < z.minimum)
    return refuse("infeasible", "The permitted terminal positions are beyond the chain's total reach.");
  if (props.floor - root.y > roundoff)
    return refuse("infeasible", "The root is below the support plane.");

  const nominalHeading: number = props.preferred.fourth;
  const nominalZ: number = terminal.preferred - root.z;
  const nominalTurn: number = nominalHeading - props.preferred.third;
  if (search && jointOrder.every((joint) => joint.minimum === joint.maximum)) {
    const pose: AutoMovieEnginePlanarSupport.IPose | undefined = readLockedPlanarSupport(props, roundoff, angleRoundoff);
    return pose === undefined
      ? refuse("infeasible", "The locked joint angles do not place the terminal on the requested support.")
      : { success: true, value: pose };
  }
  const candidate: ReturnType<typeof preparePlanarSupportCandidate> = preparePlanarSupportCandidate(props, roundoff, angleRoundoff);
  if (!search) {
    const turn: number | undefined = liftPlanarSupportAngle(nominalTurn, joints.fourth, angleRoundoff);
    if (turn === undefined || nominalZ < z.minimum - roundoff || nominalZ > z.maximum + roundoff)
      return refuse("infeasible", "The nominal position or final joint lies outside its admitted interval.");
    const pose: AutoMovieEnginePlanarSupport.IPose | undefined = candidate(clamp(nominalZ, z), nominalHeading, turn);
    return pose === undefined
      ? refuse("infeasible", "The nominal position and distal headings do not close the requested branch above the floor.")
      : { success: true, value: pose };
  }

  const heading: AutoMovieEnginePlanarSupport.IBounds = {
    minimum: jointOrder.reduce((total, joint) => total + joint.minimum, 0) - angleRoundoff,
    maximum: jointOrder.reduce((total, joint) => total + joint.maximum, 0) + angleRoundoff,
  };
  const directions: AutoMovieEnginePlanarSupport.IBounds = heading.maximum - heading.minimum < tau
    ? heading
    : { minimum: nominalHeading - Math.PI, maximum: nominalHeading + Math.PI };
  const nominal: IPlanarSupportCoordinates<number> = {
    z: clamp(nominalZ, z),
    heading: projectAngle(nominalHeading, directions),
    turn: projectAngle(nominalTurn, joints.fourth),
  };
  const exact: AutoMovieEnginePlanarSupport.IPose | undefined = candidate(nominal.z, nominal.heading, nominal.turn);
  if (exact !== undefined) return { success: true, value: exact };

  const fits: ReturnType<typeof preparePlanarSupportBounds> = preparePlanarSupportBounds(props, roundoff, angleRoundoff);
  const queue = createBinaryMinHeap<IPlanarSupportSearchEntry>((a, b) => a.rank < b.rank || (a.rank === b.rank && a.visit < b.visit));
  const angleStep: number = FILM_REFINEMENT_ANGLE * DEG2RAD;
  let visit: number = 0;
  let stoppedAtResolution: boolean = false;
  enqueue({ z, heading: directions, turn: joints.fourth });
  const midpointBudget: number = PLANAR_SUPPORT_BOX_BUDGET - PLANAR_SUPPORT_BOUNDARY_TRIALS;
  for (let checked: number = 0; queue.size() !== 0 && checked < midpointBudget; ++checked) {
    const { box }: IPlanarSupportSearchEntry = queue.pop();
    const center: IPlanarSupportCoordinates<number> = {
      z: middle(box.z),
      heading: middle(box.heading),
      turn: middle(box.turn),
    };
    const pose: AutoMovieEnginePlanarSupport.IPose | undefined = candidate(center.z, center.heading, center.turn);
    if (pose !== undefined) return { success: true, value: pose };

    const forwardWidth: number = (box.z.maximum - box.z.minimum) / FILM_REFINEMENT;
    const headingWidth: number = (box.heading.maximum - box.heading.minimum) / angleStep;
    const turnWidth: number = (box.turn.maximum - box.turn.minimum) / angleStep;
    const widest: number = Math.max(forwardWidth, headingWidth, turnWidth);
    if (widest <= 1) {
      stoppedAtResolution = true;
      continue;
    }
    if (forwardWidth === widest) {
      enqueue({ ...box, z: { minimum: box.z.minimum, maximum: center.z } });
      enqueue({ ...box, z: { minimum: center.z, maximum: box.z.maximum } });
    } else if (headingWidth === widest) {
      enqueue({ ...box, heading: { minimum: box.heading.minimum, maximum: center.heading } });
      enqueue({ ...box, heading: { minimum: center.heading, maximum: box.heading.maximum } });
    } else {
      enqueue({ ...box, turn: { minimum: box.turn.minimum, maximum: center.turn } });
      enqueue({ ...box, turn: { minimum: center.turn, maximum: box.turn.maximum } });
    }
  }

  if (queue.size() === 0 && !stoppedAtResolution)
    return refuse("infeasible", "The bounded terminal positions and angles cannot close the proximal links above the floor.");
  const boundary: AutoMovieEnginePlanarSupport.IPose | undefined = closePlanarSupportBoundary(props, z, roundoff, angleRoundoff, candidate);
  return boundary === undefined
    ? refuse("resolution", "The remaining support region reached the preparation resolution or work budget.")
    : { success: true, value: boundary };

  function enqueue(box: PlanarSupportBox): void {
    if (!fits(box)) return;
    const rank: number = Math.hypot(
      (clamp(nominal.z, box.z) - nominal.z) / FILM_REFINEMENT,
      (clamp(nominal.heading, box.heading) - nominal.heading) / angleStep,
      (clamp(nominal.turn, box.turn) - nominal.turn) / angleStep,
    );
    queue.push({ box, rank, visit: visit++ });
  }

  function clamp(value: number, bounds: AutoMovieEnginePlanarSupport.IBounds): number {
    return Math.max(bounds.minimum, Math.min(bounds.maximum, value));
  }

  function middle(bounds: AutoMovieEnginePlanarSupport.IBounds): number {
    return bounds.minimum + (bounds.maximum - bounds.minimum) / 2;
  }

  function projectAngle(value: number, bounds: AutoMovieEnginePlanarSupport.IBounds): number {
    const shifted: number = value + tau * Math.round((middle(bounds) - value) / tau);
    return liftPlanarSupportAngle(shifted, bounds, angleRoundoff) ?? clamp(shifted, bounds);
  }

  function invalid(path: string, value: unknown, expected: string): void {
    errors.push({
      domain: "constraint",
      kind: "range",
      severity: "error",
      cause: "input",
      path: `$input.${path}`,
      value,
      expected,
      reason: "This input cannot define the planar support search.",
      fix: expected,
    });
  }

  function refuse(
    cause: "infeasible" | "resolution",
    reason: string,
  ): IAutoMovieResult.IFailure<null, AutoMovieEnginePlanarSupport.IError> {
    return {
      success: false,
      value: null,
      errors: [{
        domain: "constraint",
        kind: "physics",
        severity: "error",
        cause,
        path: "$input.terminal",
        value: terminal,
        expected: "A rigid, joint-limited chain clearing the floor with its terminal surface on support.",
        reason,
        fix: "Adjust the root, terminal position range or nominal fold within the native joint limits.",
        location: { point: root },
      }],
    };
  }
}

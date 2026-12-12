import type { AutoMovieEnginePlanarSupport } from "../../kinematics/AutoMovieEnginePlanarSupport";

import { liftPlanarSupportAngle } from "./liftPlanarSupportAngle";
import type { preparePlanarSupportCandidate } from "./preparePlanarSupportCandidate";
import { readPlanarSupportRadialExtent } from "./readPlanarSupportRadialExtent";

/** Four proximal joint corners, five terminal headings and two middle-link directions. */
export const PLANAR_SUPPORT_BOUNDARY_TRIALS: number = 4 * 5 * 2;

/** Try exact contact on proximal angular bounds when midpoint trials cannot find a pose. */
export function closePlanarSupportBoundary(
  props: AutoMovieEnginePlanarSupport.IProps,
  z: AutoMovieEnginePlanarSupport.IBounds,
  roundoff: number,
  angleRoundoff: number,
  candidate: ReturnType<typeof preparePlanarSupportCandidate>,
): AutoMovieEnginePlanarSupport.IPose | undefined {
  const { first, second, third, fourth } = props.links;
  const contact: number = props.floor - props.root.y + (props.terminal.lift ?? 0);
  const proximal: { y: number; z: number }[] = [];
  for (const firstHeading of new Set([props.joints.first.minimum, props.joints.first.maximum])) {
    const y1: number = -first.length * Math.cos(firstHeading);
    const z1: number = first.length * Math.sin(firstHeading);
    for (const turn of new Set([props.joints.second.minimum, props.joints.second.maximum])) {
      const secondHeading: number = firstHeading + turn;
      proximal.push({
        y: y1 - second.length * Math.cos(secondHeading),
        z: z1 + second.length * Math.sin(secondHeading),
      });
    }
  }

  for (const heading of new Set([props.preferred.fourth, -Math.PI / 2, Math.PI / 2, 0, Math.PI])) {
    const terminalSine: number = Math.sin(heading);
    const y3: number = contact
      + readPlanarSupportRadialExtent(fourth, terminalSine)
      + fourth.length * Math.max(0, Math.cos(heading));
    const terminalAdvance: number = fourth.length * terminalSine;
    for (const { y: y2, z: z2 } of proximal) {
      const rise: number = y2 - y3;
      if (Math.abs(rise) > third.length + roundoff) continue;
      const middleMagnitude: number = Math.acos(Math.max(-1, Math.min(1, rise / third.length)));
      for (const middle of [-middleMagnitude, middleMagnitude]) {
        const finalTurn: number | undefined = liftPlanarSupportAngle(heading - middle, props.joints.fourth, angleRoundoff);
        if (finalTurn === undefined) continue;
        const tip: number = z2 + third.length * Math.sin(middle) + terminalAdvance;
        if (tip < z.minimum - roundoff || tip > z.maximum + roundoff) continue;
        const pose: AutoMovieEnginePlanarSupport.IPose | undefined = candidate(
          Math.max(z.minimum, Math.min(z.maximum, tip)), heading, finalTurn,
        );
        if (pose !== undefined) return pose;
      }
    }
  }
  return undefined;
}

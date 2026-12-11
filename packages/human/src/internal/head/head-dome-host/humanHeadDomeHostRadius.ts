import { humanCalibratedSection } from "../../result/humanCalibratedSection";
import {
  AutoMovieEngineLoftSectionNative,
  AutoMovieEngineLoftViewRead,
} from "@automovie/engine";
import type {
  IAutoMovieLoftSectionPhase,
  IAutoMovieHumanHeadDomeHost,
  IAutoMovieLoftSectionFrame,
} from "@automovie/interface";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Original transverse curvature in the supplied query point's radial
 * direction.
 *
 * @param host Actual parent source, original station, plane and supplied
 *   query point.
 * @returns Native transverse radius in calibration mm.
 * @evidence contracts/common.md#principled-implementation Prepares the actual parent's four signed original supports, effective fullness and cap laws, then reads native phase derivatives in its actual section frame.
 * @evidence contracts/common.md#clear-and-simple-design The complete parent datum owns station and frame; no child-base coordinate selects them.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts No output mesh, size proxy, reflected positive quarter or fabricated derivative supplies this radius; a broken native source throws.
 * @evidence contracts/common.md#meaningful-documentation A local transverse radius is not a whole-footprint containment or principal-curvature certificate.
 * @evidence contracts/performance.md#efficient-algorithms Fixed-count extent/fullness queries retain each already-prepared scalar owner's knot-search cost, followed by fixed-size native-quarter preparation and one phase/curvature reading; no scalar admission occurs here.
 * @evidence contracts/performance.md#reuse-equivalent-work One prepared complete source supplies the selected native section and its phase derivatives.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Native query geometry and local vectors are transient; only the radius escapes while the source/frame remain borrowed from IHost.
 */
export function humanHeadDomeHostRadius(host: IAutoMovieHumanHeadDomeHost.IHost): number {
  const inputsResult = AutoMovieEngineLoftViewRead.values(
    host.source,
    host.station,
  );
  if (!inputsResult.success)
    throw new Error(`Dome parent ${host.part.name}: ${humanResultReason(inputsResult)}`);
  const inputs = inputsResult.value;
  const frame: IAutoMovieLoftSectionFrame = host.frame;
  const local: [number, number] = [frame.u, frame.v].map(
    (direction: [number, number, number]): number =>
      direction.reduce(
        (sum: number, value: number, i: number): number =>
          sum + value * (host.point[i]! - frame.origin[i]!),
        0,
      ),
  ) as [number, number];
  const read: IAutoMovieLoftSectionPhase = humanCalibratedSection(AutoMovieEngineLoftSectionNative.phase(inputs))(
    Math.atan2(local[1], local[0]),
  );
  const speed: number = Math.hypot(...read.t);
  const turn: number = Math.abs(
    read.t[0] * read.tt[1] - read.t[1] * read.tt[0],
  );
  const radius: number = speed ** 3 / turn;
  if (radius <= 0 || Math.abs(radius) === Infinity)
    throw new Error(
      `Dome parent ${host.part.name} has no positive transverse curvature`,
    );
  return radius;
}

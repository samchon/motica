import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

/**
 * The upper arm's elevation from hanging, degrees, when a hand meets
 * `contact` from `shoulder`: the two-link arm (`upper`, and the forearm with
 * half the hand, `lower`) with its elbow dropped below the shoulder-to-contact
 * line in their vertical plane, as a relaxed arm carries it. The upper arm
 * then turns from that line toward hanging by the shoulder's angle of the
 * arm's triangle, the law of cosines on the line's length, none past the
 * arm's reach. Upper-arm elevation is the posture the Rapid Upper Limb
 * Assessment bands (McAtamney and Corlett 1993, Applied Ergonomics 24(2):91).
 */
export function humanMeetingKindElevation(
  shoulder: IAutoMovieVector3,
  upper: number,
  lower: number,
  contact: IAutoMovieVector3,
): number {
  const line: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    contact,
    shoulder,
  );
  const length: number = AutoMovieEngineVector3.length(line);
  const fromHanging: number = Math.acos(
    Math.min(1, Math.max(-1, -line.y / length)),
  );
  const bend: number =
    length >= upper + lower
      ? 0
      : Math.acos(
          Math.min(
            1,
            Math.max(
              -1,
              (upper * upper + length * length - lower * lower) /
                (2 * upper * length),
            ),
          ),
        );
  return (Math.abs(fromHanging - bend) * 180) / Math.PI;
}

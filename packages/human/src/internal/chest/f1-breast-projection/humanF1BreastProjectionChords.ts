import type { AutoMovieHumanF1BreastProjection } from "../../../generation/AutoMovieHumanF1BreastProjection";
import { readHumanBreastChords } from "../../trunk-connections/breast-projection/readHumanBreastChords";

/** Delegate F1 breast chord reading to `readHumanBreastChords`. */
export function humanF1BreastProjectionChords(
  attachment: AutoMovieHumanF1BreastProjection.IAttachment,
  count: number,
): ReturnType<typeof readHumanBreastChords> {
  return readHumanBreastChords(attachment, count);
}

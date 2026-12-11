import { humanCalibratedSection } from "../../result/humanCalibratedSection";
import { humanCalibratedValue } from "../../result/humanCalibratedValue";
import {
  AutoMovieEngineConstructionPortCurve,
  AutoMovieEngineLoftViewFullSource,
  AutoMovieEngineSolidVector,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieLoftViewFullSource,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import type { IHumanBreastAttachmentInput } from "./IHumanBreastAttachmentInput";

/**
 * Read angular-correspondence port chords connecting the trunk port loop to
 * the breast mound's receiving rail (`Derived` angular port correspondence).
 */
export function readHumanBreastChords(
  attachment: IHumanBreastAttachmentInput,
  count: number,
): AutoMovieVector3Tuple[] | null {
  const chest: IAutoMovieLoftViewFullSource.IReader =
    humanCalibratedValue(AutoMovieEngineLoftViewFullSource.create(attachment.trunk));
  const mound: IAutoMovieLoftViewFullSource.IReader =
    humanCalibratedValue(AutoMovieEngineLoftViewFullSource.create(attachment.breast));
  const station: number = mound.domain[0] + attachment.rail;
  const ring: (phase: number) => AutoMovieVector3Tuple = humanCalibratedSection(mound.pointAt(station));
  const skin: AutoMovieVector3Tuple[] =
    AutoMovieEngineConstructionPortCurve.chart(
      attachment.loop,
      count,
    ).addresses.map(
      ([s, t]: [number, number]): AutoMovieVector3Tuple => humanCalibratedValue(chest.point(s, t)),
    );
  const surface: IAutoMovieSolidSurface = {
    name: attachment.breast.name,
    orientation: 1,
    point: (s: number, t: number): AutoMovieVector3Tuple =>
      s === station ? ring(t) : humanCalibratedValue(mound.point(s, t)),
    jet: mound.jet,
  };
  const phases: ReturnType<
    typeof AutoMovieEngineConstructionPortCurve.correspondence
  > = AutoMovieEngineConstructionPortCurve.correspondence(
    { surface, station, into: 1 },
    skin,
    "angle",
  );
  return phases.success
    ? skin.map((p: AutoMovieVector3Tuple, k: number): AutoMovieVector3Tuple =>
        AutoMovieEngineSolidVector.sub(ring(phases.value[k]!), p),
      )
    : null;
}

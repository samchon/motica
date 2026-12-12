import {
  AutoMovieEngineConstructionPortCurve,
  AutoMovieEngineLoftViewFullSource,
  AutoMovieEngineSolidVector,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieResult,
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
): IAutoMovieResult<AutoMovieVector3Tuple[], IAutoMovieGeometryError, null> {
  const host: ReturnType<typeof AutoMovieEngineLoftViewFullSource.create> =
    AutoMovieEngineLoftViewFullSource.create(attachment.trunk);
  if (!host.success) return host;
  const source: ReturnType<typeof AutoMovieEngineLoftViewFullSource.create> =
    AutoMovieEngineLoftViewFullSource.create(attachment.breast);
  const warnings: IAutoMovieGeometryError[] = [
    ...(host.warnings ?? []),
    ...(source.warnings ?? []),
  ];
  if (!source.success) return { ...source, warnings };
  const mound: typeof source.value = source.value;
  const station: number = mound.domain[0] + attachment.rail;
  const section: ReturnType<typeof mound.pointAt> = mound.pointAt(station);
  if (section.warnings !== undefined) warnings.push(...section.warnings);
  if (!section.success) return { ...section, warnings };
  const ring: typeof section.value = section.value;
  const skin: AutoMovieVector3Tuple[] = [];
  const loop: ReturnType<typeof AutoMovieEngineConstructionPortCurve.chart> =
    AutoMovieEngineConstructionPortCurve.chart(attachment.loop, count);
  for (const [s, t] of loop.addresses) {
    const sample: ReturnType<typeof host.value.point> = host.value.point(s, t);
    if (sample.warnings !== undefined) warnings.push(...sample.warnings);
    if (!sample.success) return { ...sample, warnings };
    skin.push(sample.value);
  }
  const surface: IAutoMovieSolidSurface = {
    name: attachment.breast.name,
    orientation: 1,
    point: (s: number, t: number): ReturnType<typeof mound.point> =>
      s === station ? ring(t) : mound.point(s, t),
    jet: mound.jet,
  };
  const phases: ReturnType<
    typeof AutoMovieEngineConstructionPortCurve.correspondence
  > = AutoMovieEngineConstructionPortCurve.correspondence(
    { surface, station, into: 1 },
    skin,
    "angle",
  );
  if (phases.warnings !== undefined) warnings.push(...phases.warnings);
  if (!phases.success) return { ...phases, warnings };
  const chords: AutoMovieVector3Tuple[] = [];
  for (const [k, p] of skin.entries()) {
    const sample: ReturnType<typeof ring> = ring(phases.value[k]!);
    if (sample.warnings !== undefined) warnings.push(...sample.warnings);
    if (!sample.success) return { ...sample, warnings };
    chords.push(AutoMovieEngineSolidVector.sub(sample.value, p));
  }
  return { success: true, value: chords, warnings };
}

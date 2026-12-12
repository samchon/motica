import type { IAutoMovieDeliveryContentAudit } from "@automovie/interface";

/**
 * Checks the decoded audio's measured loudness against the targets: integrated
 * loudness outside the tolerance blocks, and so does a true peak over the
 * maximum. A stream without a measurement, or whose blocks all fall under the
 * absolute gate, has no loudness to accept and blocks as a loudness finding.
 */
export function deliveryLoudnessFindings(
  stream: IAutoMovieDeliveryContentAudit.IDecodedStream,
  targets: NonNullable<
    IAutoMovieDeliveryContentAudit.IProps["expected"]["loudness"]
  >,
): IAutoMovieDeliveryContentAudit.IFinding[] {
  const findings: IAutoMovieDeliveryContentAudit.IFinding[] = [];
  const measuredLufs: number | null = stream.loudness?.integratedLufs ?? null;
  if (
    measuredLufs === null ||
    Math.abs(measuredLufs - targets.integratedLufs) > targets.toleranceLu
  )
    findings.push({
      kind: "loudness",
      blocking: true,
      media: "audio",
      streamIndex: stream.index,
      measuredLufs,
      targetLufs: targets.integratedLufs,
      toleranceLu: targets.toleranceLu,
      reason:
        measuredLufs === null
          ? `The decoded audio has no integrated loudness to compare with the ${targets.integratedLufs} LUFS target`
          : `Integrated loudness ${measuredLufs.toFixed(2)} LUFS misses the ${targets.integratedLufs} LUFS target by ${Math.abs(measuredLufs - targets.integratedLufs).toFixed(2)} LU, beyond ${targets.toleranceLu} LU`,
    });
  const measuredDbtp: number | null = stream.loudness?.truePeakDbtp ?? null;
  if (measuredDbtp !== null && measuredDbtp > targets.maximumTruePeakDbtp)
    findings.push({
      kind: "true-peak",
      blocking: true,
      media: "audio",
      streamIndex: stream.index,
      measuredDbtp,
      maximumDbtp: targets.maximumTruePeakDbtp,
      reason: `True peak ${measuredDbtp.toFixed(2)} dBTP exceeds the ${targets.maximumTruePeakDbtp} dBTP maximum`,
    });
  return findings;
}

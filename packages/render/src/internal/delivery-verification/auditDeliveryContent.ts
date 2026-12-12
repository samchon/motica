import type { IAutoMovieDeliveryContentAudit } from "@automovie/interface";

import { DELIVERY_MEDIA } from "./DELIVERY_MEDIA";
import { classifyDeliveryInterval } from "./classifyDeliveryInterval";
import { compareDeliveryTimestamps } from "./compareDeliveryTimestamps";
import { deliveryCoversFilm } from "./deliveryCoversFilm";
import { deliveryDurationAtLeast } from "./deliveryDurationAtLeast";
import { deliveryLoudnessFindings } from "./deliveryLoudnessFindings";
import { deliveryOutputFrame } from "./deliveryOutputFrame";
import { deliveryReferenceWindows } from "./deliveryReferenceWindows";
import { mergeDeliveryAllowances } from "./mergeDeliveryAllowances";
import { validDeliveryRatio } from "./validDeliveryRatio";
import { validDeliveryTimestamp } from "./validDeliveryTimestamp";

/**
 * Checks the decoded presentation's black, frozen and silent intervals.
 *
 * Each interval is classified: inside an authored allowance it is intentional;
 * where the encoder's own input (the drawn frames or the padded soundtrack,
 * measured the same way) shows the same condition it was drawn; elsewhere
 * encoding introduced it, or, without complete reference evidence, it stays
 * unclassified. Unexpected and unclassified intervals always block; drawn ones
 * block unless the production waives authored approval. When the commission
 * carries loudness targets, the decoded audio's measured integrated loudness
 * must lie within the tolerance of the target and its true peak at or under
 * the maximum; each miss blocks with the measured value. The audit reads the
 * decoded delivery, because lossy encoding can raise true peak above the value
 * before encoding. Findings retain the effective thresholds and the source
 * evidence needed to reproduce the audit.
 *
 * @param props The hashed artifact, commissioned clock, decoded stream evidence
 *   and the reference measurement of the encoder's input.
 * @returns The coverage and content findings and whether they permit delivering
 *   the artifact.
 */
export function auditDeliveryContent(
  props: IAutoMovieDeliveryContentAudit.IProps,
): IAutoMovieDeliveryContentAudit.IResult {
  const { source, expected, thresholds, streams } = props;
  if (
    source.file.length === 0 ||
    expected.frameCount < 1 ||
    !validDeliveryRatio(expected.frameRate)
  )
    throw new Error("Invalid delivery artifact identity or commissioned clock");

  for (const threshold of [
    thresholds.black.minimumDuration,
    thresholds.frozen.minimumDuration,
    thresholds.silence.minimumDuration,
  ])
    if (!validDeliveryTimestamp(threshold) || threshold.ticks < 0)
      throw new Error("Invalid delivery detector duration");

  for (const threshold of [
    thresholds.black.minimumPictureRatio,
    thresholds.black.maximumPixelThreshold,
    thresholds.frozen.maximumMeanDifference,
    thresholds.silence.maximumAmplitude,
  ])
    if (threshold < 0 || threshold > 1)
      throw new Error("Invalid delivery detector threshold");

  if (expected.loudness !== undefined && expected.loudness.toleranceLu < 0)
    throw new Error("Invalid delivery loudness targets");

  const [frames, seconds] = expected.frameRate;
  const filmEnd: IAutoMovieDeliveryContentAudit.ITimestamp = {
    ticks: expected.frameCount,
    timeBase: [seconds, frames],
  };
  const allowances = mergeDeliveryAllowances(
    expected.allowances ?? [],
    filmEnd,
  );
  const strict = expected.contentRequired !== false;
  const findings: IAutoMovieDeliveryContentAudit.IFinding[] = [];
  for (const media of DELIVERY_MEDIA) {
    const stream = streams[media];
    const drawn = deliveryReferenceWindows(
      media,
      props.reference?.[media],
      filmEnd,
    );
    const required = media === "video" || expected.audioRequired;
    if (!stream.success && stream.type === "missing") {
      if (required)
        findings.push({
          kind: "missing-stream",
          blocking: true,
          media,
          reason: "The commissioned stream is absent",
        });
      continue;
    }
    if (!stream.success && stream.type === "uncovered") {
      findings.push({
        kind: "uncovered",
        blocking: required,
        media,
        reason: stream.reason,
      });
      continue;
    }
    if (!deliveryCoversFilm(media, stream, filmEnd)) {
      findings.push({
        kind: "timing-mismatch",
        blocking: true,
        media,
        streamIndex: stream.index,
        reason:
          "The decoded stream does not cover the commissioned presentation",
      });
      continue;
    }

    for (const observation of stream.observations) {
      const { detector, start } = observation;
      const end = observation.end ?? stream.end;
      if (
        (detector === "silence") !== (media === "audio") ||
        !validDeliveryTimestamp(start) ||
        !validDeliveryTimestamp(end) ||
        start.ticks < 0 ||
        compareDeliveryTimestamps(start, end) >= 0 ||
        compareDeliveryTimestamps(end, stream.end) > 0
      ) {
        findings.push({
          kind: "invalid-observation",
          blocking: true,
          media,
          streamIndex: stream.index,
          reason: "The detector interval does not belong to the decoded stream",
        });
        continue;
      }
      const usableEnd =
        compareDeliveryTimestamps(end, filmEnd) > 0 ? filmEnd : end;
      const minimum = thresholds[detector].minimumDuration;
      if (
        compareDeliveryTimestamps(start, usableEnd) >= 0 ||
        !deliveryDurationAtLeast(start, usableEnd, minimum)
      )
        continue;

      for (const piece of classifyDeliveryInterval(
        { start, end: usableEnd },
        allowances[detector],
        drawn?.[detector] ?? null,
      )) {
        if (
          piece.outcome !== "intentional" &&
          !deliveryDurationAtLeast(piece.start, piece.end, minimum)
        )
          continue;
        findings.push({
          kind: "content",
          outcome: piece.outcome,
          blocking:
            piece.outcome === "drawn"
              ? strict
              : piece.outcome !== "intentional",
          media,
          streamIndex: stream.index,
          detector,
          start: piece.start,
          end: piece.end,
          ...(media === "video"
            ? {
                firstOutputFrame: deliveryOutputFrame(
                  piece.start,
                  expected.frameRate,
                ),
              }
            : {}),
        });
      }
    }
    if (media === "audio" && expected.loudness !== undefined)
      findings.push(...deliveryLoudnessFindings(stream, expected.loudness));
  }
  return {
    source,
    expected,
    thresholds,
    streams,
    ...(props.reference === undefined ? {} : { reference: props.reference }),
    findings,
    passed: findings.every((finding) => !finding.blocking),
  };
}

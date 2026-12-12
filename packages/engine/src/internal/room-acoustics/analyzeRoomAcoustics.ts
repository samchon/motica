import {
  IAutoMovieAnalysisMetric,
  IAutoMovieAnalysisMetricGap,
  IAutoMovieAnalysisRun,
  IAutoMovieAnalysisSample,
  IAutoMovieAnalysisWarning,
  type IAutoMovieAcousticPartition,
  type IAutoMovieAcousticReceiver,
  type IAutoMovieAcousticRequest,
  type IAutoMovieAcousticSource,
  type IAutoMovieAcousticSurface,
  type IAutoMovieAnalyzeAcoustics,
  type IAutoMovieConstraintError,
  type IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieEngineSabineConstant } from "../../analysis/AutoMovieEngineSabineConstant";
import { analysisMetric } from "../analysis-run/analysisMetric";
import { sealAnalysisRun } from "../analysis-run/sealAnalysisRun";
import { warnAnalysisTargetKeys } from "../analysis-run/warnAnalysisTargetKeys";
import type { IAnalyzeAcousticsMetricEntry } from "./IAnalyzeAcousticsMetricEntry";
import { acousticSettings } from "./acousticSettings";
import { directField } from "./directField";
import { validateAcousticRequest } from "./validateAcousticRequest";

export function analyzeRoomAcoustics(
  props: IAutoMovieAnalyzeAcoustics.IProps,
): IAutoMovieResult<IAutoMovieAnalysisRun, IAutoMovieConstraintError, IAutoMovieAnalysisRun | null> {
  const request: IAutoMovieAcousticRequest = props.request;
  const errors: IAutoMovieConstraintError[] = validateAcousticRequest(request);
  if (errors.length !== 0) return { success: false, value: null, errors };
  const powers: number[] = request.sources.map(
    (source: IAutoMovieAcousticSource): number =>
      Math.pow(10, source.soundPower / 10),
  );
  // Computed for every receiver even when no level will be reported, because
  // the same pass refuses a receiver standing on a source.
  const direct: number[] = [];
  for (const [index, receiver] of request.receivers.entries()) {
    const measured: ReturnType<typeof directField> =
      directField(request.sources, powers, receiver, index);
    if (measured.success) direct.push(measured.value);
    else errors.push(...measured.errors);
  }
  const warnings: IAutoMovieAnalysisWarning[] = [];
  const area: number = request.surfaces.reduce(
    (sum: number, surface: IAutoMovieAcousticSurface): number =>
      sum + surface.area,
    0,
  );
  const absorption: number = request.surfaces.reduce(
    (sum: number, surface: IAutoMovieAcousticSurface): number =>
      sum + surface.area * surface.absorption,
    0,
  );
  const meanAbsorption: number = absorption / area;
  // A room that absorbs nothing and a room that absorbs everything both leave
  // the diffuse field without a value: one is unbounded, the other does not
  // exist. Either way the honest answer is a gap and not a number.
  const roomConstant: number | null =
    absorption === 0 || meanAbsorption === 1
      ? null
      : absorption / (1 - meanAbsorption);
  const deadRoom: IAutoMovieAnalysisMetricGap = {
    reason:
      "every surface of the room absorbs completely, so it has no diffuse field and no reverberation to measure",
    remedy:
      "declare the reflective surfaces the room actually has, or treat the space as a free field",
  };
  const liveRoom: IAutoMovieAnalysisMetricGap = {
    reason:
      "no surface of the room absorbs anything, so the reverberation time and the diffuse-field room constant are both unbounded rather than large",
    remedy:
      "declare the absorption of at least one surface, or read the room as perfectly reflective by intent",
  };
  const noDiffuseField: IAutoMovieAnalysisMetricGap =
    absorption === 0 ? liveRoom : deadRoom;

  const diffuse: number | null =
    roomConstant === null
      ? null
      : (powers.reduce((sum: number, power: number): number => sum + power, 0) *
          4) /
        roomConstant;
  const levels: number[] | null =
    diffuse === null || request.sources.length === 0 || errors.length !== 0
      ? null
      : direct.map((field: number): number => 10 * Math.log10(field + diffuse));
  const noField: IAutoMovieAnalysisMetricGap =
    errors.length !== 0
      ? { reason: errors[0]!.reason, remedy: errors[0]!.fix }
      : request.sources.length === 0
      ? {
          reason:
            "the room declares no noise source, so there is no equipment sound pressure level to report",
          remedy:
            "declare the sound power of the plant serving this space, or stop requesting an equipment noise metric",
        }
      : noDiffuseField;
  const noReceiver: IAutoMovieAnalysisMetricGap = {
    reason:
      "the room declares no receiver, so no sound pressure level was evaluated anywhere",
    remedy: "declare at least one listening position inside the space",
  };
  // A decibel is a ratio, and the ratio of nothing has no logarithm. A source
  // whose declared power underflows to zero energy leaves a receiver with no
  // level at all, which is a gap and not the very large negative number the
  // arithmetic would otherwise hand back; a power that overflows is the same
  // fault at the other end of the range.
  const silent: boolean =
    levels !== null &&
    levels.some((level: number): boolean => level === -Infinity);
  const deafening: boolean =
    levels !== null &&
    levels.some((level: number): boolean => level === Infinity);
  const audible: number[] | null =
    levels === null || levels.length === 0 || silent || deafening
      ? null
      : levels;
  const levelGap: IAutoMovieAnalysisMetricGap | undefined =
    levels === null
      ? noField
      : levels.length === 0
        ? noReceiver
        : silent
          ? {
              reason:
                "a receiver reads no acoustic energy at all, so its sound pressure level is not a number; every declared source is silent to the limits of double precision",
              remedy:
                "declare the sound power the plant serving this space actually radiates",
            }
          : deafening
            ? {
                reason:
                  "a receiver's acoustic energy exceeds the range of double precision, so its sound pressure level is not a number",
                remedy:
                  "declare the sound power the plant serving this space actually radiates",
              }
            : undefined;

  const transmissionArea: number = request.partitions.reduce(
    (sum: number, partition: IAutoMovieAcousticPartition): number =>
      sum + partition.area,
    0,
  );
  const transmittance: number | null =
    request.partitions.length === 0
      ? null
      : request.partitions.reduce(
          (sum: number, partition: IAutoMovieAcousticPartition): number =>
            sum +
            partition.area * Math.pow(10, -partition.transmissionLoss / 10),
          0,
        ) / transmissionArea;

  function metric(
    entry: IAnalyzeAcousticsMetricEntry,
  ): IAutoMovieAnalysisMetric {
    return analysisMetric({
      key: entry.key,
      unit: entry.unit,
      value: entry.value,
      targets: request.targets,
      warnings,
      gap: entry.gap,
      status: entry.status,
    });
  }

  const metrics: IAutoMovieAnalysisMetric[] = [
    metric({ key: "room.absorptionArea", unit: "m2sab", value: absorption }),
    metric({
      key: "room.reverberationTime",
      unit: "s",
      // Sabine's decay is a statement about a diffuse field, so it is reported
      // exactly where one exists and nowhere else. A room that absorbs nothing
      // never stops ringing; a room that absorbs everything never rings at all,
      // and there the equation still hands back 0.161*V/A, a positive decay
      // time for an anechoic chamber. That number is an artefact of the model
      // rather than a property of the room, and reporting it beside a gap that
      // says the room has no reverberation would make one run answer its own
      // question twice.
      value:
        roomConstant === null
          ? null
          : (AutoMovieEngineSabineConstant * request.volume) / absorption,
      gap: roomConstant === null ? noDiffuseField : undefined,
    }),
    metric({
      key: "room.constant",
      unit: "m2",
      value: roomConstant,
      gap: roomConstant === null ? noDiffuseField : undefined,
    }),
    metric({
      key: "room.soundPressureLevel",
      unit: "dB",
      value:
        audible === null
          ? null
          : 10 *
            Math.log10(
              audible.reduce(
                (sum: number, level: number): number =>
                  sum + Math.pow(10, level / 10),
                0,
              ) / audible.length,
            ),
      gap: levelGap,
    }),
    metric({
      key: "room.soundPressureLevel.max",
      unit: "dB",
      value: audible === null ? null : Math.max(...audible),
      gap: levelGap,
    }),
    metric({
      key: "partition.compositeTransmissionLoss",
      unit: "dB",
      value:
        transmittance === null || transmittance === 0
          ? null
          : -10 * Math.log10(transmittance),
      gap:
        transmittance === null
          ? {
              reason:
                "the study declares no partition, so there is no composite transmission loss to compute",
              remedy:
                "declare the partitions enclosing the space and the sound reduction index of each",
            }
          : transmittance === 0
            ? {
                reason:
                  "every declared partition transmits nothing at all, so the composite loss is unbounded rather than large",
                remedy:
                  "declare the bounded sound reduction index each partition actually achieves",
              }
            : undefined,
    }),
    metric({
      key: "room.speechTransmissionIndex",
      unit: "ratio",
      value: null,
      gap: {
        reason:
          "a speech transmission index needs a modulation transfer function over an impulse response, and this host computes a broadband Sabine estimate only",
        remedy:
          "bind a room impulse-response adapter and record its result as its own run",
      },
      status: "unsupported",
    }),
  ];
  warnAnalysisTargetKeys({
    targets: request.targets,
    keys: metrics.map((entry: IAutoMovieAnalysisMetric): string => entry.key),
    warnings,
  });
  const samples: IAutoMovieAnalysisSample[] =
    audible === null
      ? []
      : request.receivers.map(
          (
            receiver: IAutoMovieAcousticReceiver,
            index: number,
          ): IAutoMovieAnalysisSample => ({
            id: receiver.id,
            key: "room.soundPressureLevel",
            position: receiver.position,
            value: audible[index]!,
          }),
        );

  const value: IAutoMovieAnalysisRun = sealAnalysisRun({
    id: request.id,
    domain: "acoustic",
    subject: request.subject,
    inputRevision: request.inputRevision,
    solver: {
      id: "automovie.acoustic.sabine-diffuse-field",
      version: "1",
      model:
        "Sabine A=sum(S*alpha), T60=0.161V/A, room constant R=A/(1-alpha_mean), Lp=10log10(sum 10^(Lw/10)*(Q/(4 pi r^2)+4/R)), composite tau-weighted transmission loss; no impulse response, so speech intelligibility is unsupported",
    },
    settings: acousticSettings(request),
    outcome: { success: true, metrics, samples, warnings },
  });
  return errors.length === 0
    ? { success: true, value }
    : { success: false, value, errors };
}

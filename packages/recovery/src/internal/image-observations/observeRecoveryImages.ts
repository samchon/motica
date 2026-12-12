import type {
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryImageChartPreparation,
  IAutoMovieRecoveryImageInput,
  IAutoMovieRecoveryImageObservation,
  IAutoMovieRecoveryOptions,
  IAutoMovieRecoveryResult,
} from "@automovie/interface";

import { completeRecovery } from "../operation-results/completeRecovery";
import { recoveryFinding } from "../operation-results/recoveryFinding";
import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";
import type { IRecoveryCancellation } from "../cancellation/IRecoveryCancellation";
import { pollRecoveryCancellation } from "../cancellation/pollRecoveryCancellation";
import { prepareRecoveryImageChart } from "./prepareRecoveryImageChart";

/**
 * Measure opaque row supports using a supplied fixed RGB background and
 * cameras. This deterministic threshold is suitable for controlled-background
 * captures; shadows, reflections and foreground colours close to the background
 * remain acquisition limitations. No morphology, hole filling or component
 * deletion changes the measured mask. Quantization reports assume correctly
 * classified binary pixels and do not certify segmentation, rigidity or
 * calibration.
 */
export function observeRecoveryImages(
  input: IAutoMovieRecoveryImageInput,
  options: IAutoMovieRecoveryOptions = {},
): IAutoMovieRecoveryResult<IAutoMovieRecoveryImageObservation> {
  const operator: IAutoMovieRecoveryResult<unknown>["operator"] =
    "orthographic-images-v1";
  const cancellation: IRecoveryCancellation = {
    probe: options.cancelled,
    requested: false,
    callback: false,
  };
  const errors: IAutoMovieRecoveryError[] = [];
  const views: IAutoMovieRecoveryImageObservation["views"] = [];
  function observation(): IAutoMovieRecoveryImageObservation {
    return {
      objectId: input.objectId,
      frame: input.frame,
      cohort: input.cohort,
      method: "fixed-background-channel-distance-v1",
      views,
    };
  }
  function stop(type: "cancelled" | "failed", reason: string): IAutoMovieRecoveryResult<IAutoMovieRecoveryImageObservation> {
    return {
      success: false, operator, type,
      value: views.length === 0 ? null : observation(),
      errors: [...errors, recoveryFinding(operator, type, reason)],
    };
  }
  function record(path: string, value: unknown, reason: string): void {
    errors.push(...refuseRecoveryAdmission(
      path, value,
      "A registered unclipped image view within the supplied observation budgets.",
      reason,
      "Correct the named capture property or supply a view that satisfies the observation policy.",
    ).errors);
  }
  function refuse(path: string, value: unknown, reason: string): IAutoMovieRecoveryResult<never> {
    record(path, value, reason);
    return { success: false, value: null, operator, type: "refused", errors };
  }
  let callback: boolean = false;
  try {
    if (pollRecoveryCancellation(cancellation))
      return stop("cancelled", "Cancelled before image admission");

    if (!input.objectId.trim() || !input.frame.trim())
      return refuse(
        !input.objectId.trim() ? "$input.objectId" : "$input.frame",
        !input.objectId.trim() ? input.objectId : input.frame,
        "invalid-capture: named object and metric frame required",
      );
    const { rgb, threshold }: IAutoMovieRecoveryImageInput["background"] =
      input.background;
    if (
      !rgb.every((value: number): boolean => value >= 0 && value <= 255) ||
      threshold <= 0 ||
      threshold > 255
    )
      return refuse(
        "$input.background", input.background,
        "invalid-capture: fixed RGB background requires byte channels and a threshold in (0, 255]",
      );
    if (
      input.budget.maxViews < 1 ||
      input.budget.maxPixels < 1 ||
      input.budget.maxRows < 1
    )
      return refuse(
        "$input.budget", input.budget,
        "invalid-capture: positive view, pixel and row budgets required",
      );
    if (input.views.length === 0 || input.views.length > input.budget.maxViews)
      return refuse("$input.views", input.views.length, "invalid-capture: view count is outside the view budget");
    const names: Map<string, number> = new Map();
    for (const view of input.views) names.set(view.id, (names.get(view.id) ?? 0) + 1);
    const charts: (IAutoMovieRecoveryImageChartPreparation.IResult | undefined)[] = [];
    let pixels: number = 0;
    for (const [index, view] of input.views.entries()) {
      const path: string = `$input.views[${index}]`;
      if (view.width < 1 || view.height < 1) {
        record(path, { width: view.width, height: view.height }, "invalid-capture: positive image dimensions required");
        continue;
      }
      const count: number = view.width * view.height;
      pixels += count;
      if (pixels > input.budget.maxPixels)
        return refuse(
          "$input.budget.maxPixels", { pixels, limit: input.budget.maxPixels },
          "budget-exhausted: total image pixels exceed maxPixels",
        );
      if (!view.id.trim() || names.get(view.id)! > 1 || !view.pixelProvenance.trim()) {
        record(path, { id: view.id, pixelProvenance: view.pixelProvenance }, "invalid-capture: distinct view identities and declared byte provenance required");
        continue;
      }
      if (view.rgb8.length !== 3 * count) {
        record(
          `${path}.rgb8`, { length: view.rgb8.length, expected: 3 * count },
          "invalid-capture: RGB8 length must equal three bytes per pixel",
        );
        continue;
      }
      const chart: ReturnType<typeof prepareRecoveryImageChart> = prepareRecoveryImageChart(view, path);
      if (chart.success) charts[index] = chart.value;
      else errors.push(...chart.errors);
    }

    const [red, green, blue]: typeof rgb = rgb;
    const redForeground: Uint8Array = new Uint8Array(256),
      greenForeground: Uint8Array = new Uint8Array(256),
      blueForeground: Uint8Array = new Uint8Array(256);
    for (let value: number = 0; value < 256; value++) {
      redForeground[value] = Math.abs(value - red) >= threshold ? 1 : 0;
      greenForeground[value] = Math.abs(value - green) >= threshold ? 1 : 0;
      blueForeground[value] = Math.abs(value - blue) >= threshold ? 1 : 0;
    }
    let retained: number = 0;
    scan: for (const [index, view] of input.views.entries()) {
      const chart: IAutoMovieRecoveryImageChartPreparation.IResult | undefined = charts[index];
      if (chart === undefined) continue;
      if (pollRecoveryCancellation(cancellation))
        return stop("cancelled", "Cancelled between image scans");
      const rows: IAutoMovieRecoveryImageObservation["views"][number]["rows"] =
        [];
      const path: string = `$input.views[${index}]`;
      let previousRow: number | undefined;
      for (let row: number = 0; row < view.height; row++) {
        let first: number = view.width,
          last: number = -1,
          count: number = 0;
        for (let column: number = 0; column < view.width; column++) {
          const at: number = 3 * (row * view.width + column);
          if (
            !redForeground[view.rgb8[at]] &&
            !greenForeground[view.rgb8[at + 1]] &&
            !blueForeground[view.rgb8[at + 2]]
          )
            continue;
          if (count === 0) first = column;
          last = column;
          count++;
        }
        if (count === 0) continue;
        if (
          row === 0 ||
          row + 1 === view.height ||
          first === 0 ||
          last + 1 === view.width
        ) {
          record(
            `${path}.rows[${row}]`, { first, last, row },
            `clipped-foreground: ${view.id} touches an image border`,
          );
          continue scan;
        }
        if (
          last - first + 1 !== count ||
          (previousRow !== undefined && previousRow + 1 !== row)
        ) {
          record(
            `${path}.rows[${row}]`, { first, last, count, previousRow },
            `unsupported-support: ${view.id} has holes or disconnected foreground`,
          );
          continue scan;
        }
        if (retained + rows.length >= input.budget.maxRows) {
          record(
            "$input.budget.maxRows", { view: index, limit: input.budget.maxRows },
            "budget-exhausted: occupied support rows exceed maxRows",
          );
          continue scan;
        }
        const camera: typeof view.camera = view.camera;
        const pitch: number = camera.pixelPitchMm;
        const yMm: number = (camera.principalPointPx[1] - row - 0.5) * pitch;
        const lowerMm: number = (first - camera.principalPointPx[0]) * pitch;
        const upperMm: number = (last + 1 - camera.principalPointPx[0]) * pitch;
        const measured: (typeof rows)[number] = { yMm, lowerMm, upperMm };
        const refused: ReturnType<typeof chart.checkRow> = chart.checkRow(measured, rows.at(-1), row);
        if (refused !== null) {
          errors.push(...refused.errors);
          continue scan;
        }
        rows.push(measured);
        previousRow = row;
      }
      if (rows.length < 4) {
        record(
          `${path}.rows`, rows.length,
          `insufficient-support: ${view.id} needs at least four occupied rows`,
        );
        continue;
      }
      retained += rows.length;
      rows.reverse();
      views.push({
        id: view.id,
        sourceSha256: view.sourceSha256,
        pixelProvenance: view.pixelProvenance,
        width: view.width,
        height: view.height,
        camera: {
          ...view.camera,
          principalPointPx: [...view.camera.principalPointPx],
        },
        rows,
        quantizationMm: view.camera.pixelPitchMm / 2,
      });
      callback = true;
      options.onProgress?.("image-support", views.length, input.views.length);
      callback = false;
    }
    if (pollRecoveryCancellation(cancellation))
      return stop("cancelled", "Cancelled before observation transfer");
    if (errors.length === 0) return completeRecovery(operator, "complete", observation(), []);
    return views.length === 0
      ? { success: false, value: null, operator, type: "refused", errors }
      : { success: false, value: observation(), operator, type: "partial", errors };
  } catch (failure: unknown) {
    if (!cancellation.callback && !cancellation.requested && !callback) throw failure;
    return stop(
      cancellation.requested ? "cancelled" : "failed",
      failure instanceof Error ? failure.message : String(failure),
    );
  }
}

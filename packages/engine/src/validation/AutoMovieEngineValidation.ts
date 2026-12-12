import {
  IAutoMovieSkeleton,
  IAutoMovieConstraintValidation,
  type IAutoMovieColor,
  type IAutoMovieConstraintViolation,
  type IAutoMovieExpression,
  type IAutoMoviePose,
  type IAutoMovieValidateTransformScalars,
  type IAutoMovieValidateUniqueBy,
  type IAutoMovieViolationAppendRangeItemsSink,
  type IAutoMovieViolationAppendSink,
} from "@automovie/interface";

import { validateDeclaredReferences as validateDeclaredReferencesImplementation } from "../internal/model-validation/validateDeclaredReferences";
import { validateTransformScalars as validateTransformScalarsImplementation } from "../internal/model-validation/validateTransformScalars";
import { validateUniqueValues as validateUniqueValuesImplementation } from "../internal/model-validation/validateUniqueValues";
import { validatePose } from "../internal/pose-admission/validatePose";
import { validateColor as internalValidateColor } from "../internal/validation-diagnostics/validateColor";
import { validateRange as internalValidateRange } from "../internal/validation-diagnostics/validateRange";
import { validateUniqueBy as internalValidateUniqueBy } from "../internal/validation-diagnostics/validateUniqueBy";
import { validateExpression } from "../internal/validation-shared/validateExpression";

/** Validate scalar ranges, unique values, colours, declared references and transform scalars. */
export namespace AutoMovieEngineValidation {
  /**
   * Check a scalar against independently open or closed bounds.
   *
   * Either endpoint defaults to included. Use -Infinity for an unbounded lower
   * end and Infinity for an unbounded upper end. Rejection appends one range
   * finding to the supplied collector with the original path and value.
   */
  export function validateRange(
    value: number,
    path: string,
    min: number,
    max: number,
    label: string,
    violations: IAutoMovieConstraintViolation[],
    inclusiveMin: boolean = true,
    inclusiveMax: boolean = true,
  ): void {
    internalValidateRange(
      value,
      path,
      min,
      max,
      label,
      violations,
      inclusiveMin,
      inclusiveMax,
    );
  }

  /** Scan ids with a seen set, reporting later occurrences at supplied paths. */
  export function validateUniqueBy(
    entries: IAutoMovieValidateUniqueBy.IEntries,
    label: string,
    violations: IAutoMovieConstraintViolation[],
  ): void {
    internalValidateUniqueBy(entries, label, violations);
  }

  /**
   * Append duplicate faults while scanning typed value/path pairs with one
   * local set.
   */
  export function validateUniqueValues(
    entries: ReadonlyArray<readonly [string, string]>,
    label: string,
    collector: IAutoMovieViolationAppendSink,
  ): void {
    validateUniqueValuesImplementation(entries, label, collector);
  }

  /**
   * Append every out-of-range linear RGBA field and contradictory display
   * label. RGB and non-null alpha must be within [0,1]. Hex is null or #RRGGBB
   * and, when present, must equal the quantized sRGB encoding of the linear RGB
   * values, ignoring letter case. Alpha does not enter that display swatch.
   *
   * It reports individual fields below `path`, without mutating or decoding the
   * label into the authoritative numeric channels. An out-of-range RGB triple
   * skips only the dependent label-consistency check.
   *
   * @param color The color record.
   * @param path Prefix used for every field finding.
   * @param collector Caller-owned sink receiving findings in RGB, alpha, hex
   *   order.
   */
  export function validateColor(
    color: IAutoMovieColor,
    path: string,
    collector: IAutoMovieViolationAppendRangeItemsSink,
  ): void {
    internalValidateColor(color, path, collector);
  }

  /**
   * Report each reference in a list that resolves to no declared id or repeats
   * an earlier one.
   *
   * Reference `i` is checked at `<path>[i]`: one that is not in `targets` gets
   * a `type` violation `<label> "<id>" does not resolve`, and one equal to an
   * earlier entry gets a `type` violation `<label> "<id>" is duplicated`. A
   * reference that is both gets both.
   *
   * @param references Referenced ids, in authored order.
   * @param targets Ids the references may name, usually from
   *   {@link collectDeclaredIds}.
   * @param path Violation path of the reference list itself.
   * @param label Name of the referenced record in the messages.
   * @param collector Sink that receives the violations.
   */
  export function validateDeclaredReferences(
    references: readonly string[],
    targets: ReadonlySet<string>,
    path: string,
    label: string,
    collector: IAutoMovieViolationAppendSink,
  ): void {
    validateDeclaredReferencesImplementation(
      references,
      targets,
      path,
      label,
      collector,
    );
  }

  /**
   * Append scalar findings for a translation/rotation/scale record: each
   * scale axis must be strictly positive and the rotation quaternion's norm
   * within 1e-6 of one. No value is normalized.
   *
   * @param props.transform The TRS record.
   * @param props.path Prefix of every scalar finding.
   * @param props.label Subject named in the correction text.
   * @param props.collector Caller-owned append-only finding sink.
   */
  export function validateTransformScalars(
    props: IAutoMovieValidateTransformScalars.IProps,
  ): void {
    validateTransformScalarsImplementation(props);
  }

  /**
   * Convert validateExpression's collected violations into the canonical
   * validation result.
   */
  export function validateExpressionResult(
    expression: IAutoMovieExpression,
  ): IAutoMovieConstraintValidation {
    return validateExpression({ expression }).toValidation();
  }

  /**
   * Expose validatePose's collector as a finished success/failure report for
   * the supplied rig.
   */
  export function validatePoseResult(
    pose: IAutoMoviePose,
    skeleton: IAutoMovieSkeleton,
  ): IAutoMovieConstraintValidation {
    return validatePose({ pose, skeleton }).toValidation();
  }
}

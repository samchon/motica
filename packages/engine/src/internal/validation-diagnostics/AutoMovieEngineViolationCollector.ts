import type {
  AutoMovieViolationKind,
  IAutoMovieConstraintViolation,
  IAutoMovieQuaternion,
  IAutoMovieConstraintValidation,
  IAutoMovieVector3,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { DIRECTION_MINIMUM } from "../direction-admission/DIRECTION_MINIMUM";
import { directionLength } from "../direction-admission/directionLength";
import { toValidation } from "../validation-shared/toValidation";
import { UNIT_QUATERNION_EPSILON } from "./UNIT_QUATERNION_EPSILON";
import { describeInvalidValue } from "./describeInvalidValue";
import { violation } from "./violation";

/**
 * Mutable insertion-ordered finding storage shared by validation predicates.
 *
 * Push findings in traversal order with {@link push}, {@link warn} or the
 * range, direction, positivity and unit-quaternion checks, then read
 * {@link items} or fold them with {@link toValidation}.
 *
 * This is the one collector class: the public `validation` topic re-exports it
 * under the same name, so every collector internal code creates is an instance
 * of the public class.
 */
export class AutoMovieEngineViolationCollector
  implements IAutoMovieViolationCollector
{
  /** Violations accumulated in insertion order. */
  public readonly items: IAutoMovieConstraintViolation[] = [];

  /** Append one canonical violation in the caller's traversal order. */
  public push(
    kind: AutoMovieViolationKind,
    path: string,
    expected: string,
    value: unknown,
    overshoot?: number,
    severity: "error" | "warning" = "error",
  ): void {
    this.items.push(
      violation(kind, path, expected, value, overshoot, severity),
    );
  }

  /**
   * Push a `"warning"`-severity violation, physical-plausibility advice that
   * does not fail validation (see
   * {@link IAutoMovieConstraintViolation.severity}).
   */
  public warn(
    kind: AutoMovieViolationKind,
    path: string,
    expected: string,
    value: unknown,
    overshoot?: number,
  ): void {
    this.push(kind, path, expected, value, overshoot, "warning");
  }

  /**
   * Range check `[min, max]`; pushes a `range` violation unless `value` lies
   * inside it.
   */
  public range(
    path: string,
    value: number,
    min: number,
    max: number,
    label: string = "value",
  ): void {
    if (!(value < min || value > max)) return;

    const interval: string = `[${min}, ${max}]`;
    const actual: string = describeInvalidValue(value);
    this.items.push({
      ...violation("range", path, `${label} must be within ${interval}, but was ${actual}`, value),
      reason: `${label} was ${actual}, outside ${interval}`,
      fix: `Set ${path} to a value in ${interval}`,
    });
  }

  /**
   * Pushes a `type` violation when `value` is empty or only whitespace; the
   * message is `<label> must be non-empty`.
   *
   * @param path Violation path of the checked string.
   * @param value String that must carry a non-whitespace character.
   * @param label Name of the field in the message.
   */
  public nonEmpty(path: string, value: string, label: string): void {
    if (value.trim().length === 0)
      this.push("type", path, `${label} must be non-empty`, value);
  }

  /**
   * Report one range violation if the direction has no representable norm above
   * the minimum.
   *
   * @param path Violation path of the checked vector.
   * @param value Direction to check. A representable norm above 1e-12 passes.
   * @param label Name of the direction in the messages.
   */
  public direction(
    path: string,
    value: IAutoMovieVector3,
    label: string,
  ): void {
    if (directionLength(value) === null)
      this.push(
        "range",
        path,
        `${label} must have a normalizable length greater than ${DIRECTION_MINIMUM}`,
        value,
      );
  }

  /**
   * Pushes a `range` violation at `path` unless a value is a finite number
   * strictly above zero; a missing value fails and is reported as `null`.
   *
   * @param path Violation path of the checked number.
   * @param value Number that must be positive, or undefined.
   * @param label Name of the number in the message.
   */
  public positive(
    path: string,
    value: number | undefined,
    label: string,
  ): void {
    if (value === undefined || value <= 0)
      this.push(
        "range",
        path,
        `${label} must be > 0, but was ${value}`,
        value ?? null,
      );
  }

  /**
   * Pushes a `range` violation at `path` when a quaternion's norm differs from
   * 1 by more than `1e-6`, reporting the norm.
   *
   * @param path Violation path of the checked rotation.
   * @param value Quaternion that must be a unit rotation.
   * @param label Name of the rotation in the message.
   */
  public unitQuaternion(
    path: string,
    value: IAutoMovieQuaternion,
    label: string,
  ): void {
    const norm: number = Math.hypot(value.x, value.y, value.z, value.w);
    if (Math.abs(norm - 1) > UNIT_QUATERNION_EPSILON)
      this.push(
        "range",
        path,
        `${label} must be a unit quaternion, but its norm was ${norm}`,
        value,
      );
  }

  /**
   * Return separate errors and warnings in their collection order.
   */
  public toValidation(): IAutoMovieConstraintValidation {
    return toValidation(this.items, (): null => null);
  }
}

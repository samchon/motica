import type {
  IAutoMovieDetectFreeFall,
  IAutoMovieDetectSupportToppling,
  IAutoMovieFreeFallResult,
  IAutoMovieSupportResult,
  IAutoMovieValidateBalanceSupport,
  IAutoMovieValidateFootSkate,
  IAutoMovieValidateGroundContact,
  IAutoMovieConstraintValidation,
} from "@automovie/interface";

import { detectFreeFall as internalDetectFreeFall } from "../internal/support-validation/detectFreeFall";
import { detectSupportToppling as internalDetectSupportToppling } from "../internal/support-validation/detectSupportToppling";
import { validateBalanceSupport as internalValidateBalanceSupport } from "../internal/support-validation/validateBalanceSupport";
import { validateFootSkate as internalValidateFootSkate } from "../internal/support-validation/validateFootSkate";
import { validateGroundContact as internalValidateGroundContact } from "../internal/support-validation/validateGroundContact";

/** Validate support, balance, ground contact and foot skate. */
export namespace AutoMovieEngineSupportValidation {
  /**
   * Advise free fall for an unsupported, unattached body that is not already
   * falling.
   */
  export function detectFreeFall(
    props: IAutoMovieDetectFreeFall.IProps,
  ): IAutoMovieFreeFallResult {
    return internalDetectFreeFall(props);
  }

  /** Advise a topple when an XZ center lies beyond a support hull and margin. */
  export function detectSupportToppling(
    props: IAutoMovieDetectSupportToppling.IProps,
  ): IAutoMovieSupportResult {
    return internalDetectSupportToppling(props);
  }

  /**
   * Sample FK within valid support windows, project a single-bone or weighted
   * joint-position center onto XZ, and warn beyond the support hull plus a
   * finite nonnegative margin in metres. Invalid rates and margins give range
   * findings.
   */
  export function validateBalanceSupport(
    props: IAutoMovieValidateBalanceSupport.IProps,
  ): IAutoMovieConstraintValidation {
    return internalValidateBalanceSupport(props);
  }

  /**
   * Sample FK and compare configured foot points and valid capsule endpoints to
   * scalar/height-source ground minus tolerance. A nonpositive rate yields a
   * range finding before the pose sweep.
   */
  export function validateGroundContact(
    props: IAutoMovieValidateGroundContact.IProps,
  ): IAutoMovieConstraintValidation {
    return internalValidateGroundContact(props);
  }

  /**
   * Sample admitted contact windows, resolve FK and warn when adjacent foot XZ
   * displacement divided by elapsed seconds exceeds the declared speed. Rates
   * must be positive and contact speed limits nonnegative.
   */
  export function validateFootSkate(
    props: IAutoMovieValidateFootSkate.IProps,
  ): IAutoMovieConstraintValidation {
    return internalValidateFootSkate(props);
  }
}

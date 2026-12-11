import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanSecondary,
  IAutoMovieMotionInfluence,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanDefaults,
} from "../../authoring/AutoMovieMotionHumanDefaults";
import { prepareHumanFollow } from "../action-preparation/prepareHumanFollow";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { humanInfluenceKeys } from "../motion-influence/humanInfluenceKeys";
import { requireHumanSecondaryChain } from "./requireHumanSecondaryChain";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import type { IHumanMotionFinding } from "../human-refusal-diagnostics/IHumanMotionFinding";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/** Admit the swinging chain and prepare its driven joint tracks. */
export function prepareHumanSecondaryFollow<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanSecondary.IFollow<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const chain: ReturnType<typeof requireHumanSecondaryChain> =
    requireHumanSecondaryChain(context, props.driver, props.chain);
  const findings: IHumanMotionFinding[] = [];
  const frequency: IAutoMovieMotionHumanDefault.INumbered | undefined =
    props.frequency === undefined
      ? AutoMovieMotionHumanDefaults.number(context, {
          key: "secondary.frequency",
        })
      : undefined;
  const damping: IAutoMovieMotionHumanDefault.INumbered | undefined =
    props.damping === undefined
      ? AutoMovieMotionHumanDefaults.number(context, {
          key: "secondary.damping",
        })
      : undefined;
  const hertz: number = props.frequency ?? frequency!.value;
  const ratio: number = props.damping ?? damping!.value;
  if (hertz <= 0)
    findings.push({
      kind: "parameter",
      axis: "frequency",
      value: hertz,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: null,
        unit: "Hz",
        open: "minimum",
      },
      reason: `a chain cannot follow at a natural frequency of ${hertz} Hz`,
      fix: "give a positive natural frequency",
    });
  if (ratio < 0)
    findings.push({
      kind: "parameter",
      axis: "damping",
      value: ratio,
      feasible: { kind: "range", minimum: 0, maximum: null, unit: "" },
      reason: `a damping ratio of ${ratio} feeds the swing instead of damping it`,
      fix: "give a damping ratio of 0 or more: 1 settles without overshoot",
    });
  const influence: IAutoMovieResult<IAutoMovieMotionInfluence, IAutoMovieMotionError, null> =
    readHumanValidation(context, (): IAutoMovieMotionInfluence =>
      props.phases.influence({ start: props.start, end: props.end }),
    );
  if (!chain.success || findings.length > 0 || !influence.success)
    return withContactWarnings({
      success: false,
      value: null,
      errors: [
        ...(chain.success ? [] : chain.errors),
        ...(findings.length === 0 ? [] : humanValidationFailure(context, findings).errors),
        ...(influence.success ? [] : influence.errors),
      ],
    }, chain, influence);
  const tracks: ReturnType<typeof prepareHumanFollow> = prepareHumanFollow(context, {
    driver: props.driver,
    chain: props.chain,
    frequency: hertz,
    damping: ratio,
    window: humanInfluenceKeys(influence.value),
  });
  if (!tracks.success) return withContactWarnings(tracks, chain, influence);
  return withContactWarnings({
    success: true,
    value: prepareHumanPart({
      tracks: tracks.value,
      defaults: [
        ...(frequency === undefined ? [] : [frequency.use]),
        ...(damping === undefined ? [] : [damping.use]),
      ],
    }),
  }, chain, influence, tracks);
}

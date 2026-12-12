import type {
  IAutoMovieConstraintViolation,
  IAutoMovieDesignIssue,
  IAutoMovieDesignPoint,
  IAutoMovieDesignPromotion,
  IAutoMovieDesignReference,
  IAutoMovieDesignSourceFrame,
  IAutoMovieDesignWithholding,
  IAutoMovieObservedPrimitive,
  IAutoMoviePromoteDesignObservations,
  IAutoMovieConstraintValidation,
  IAutoMovieVector3,
} from "@automovie/interface";

import { GEOMETRIC_PRIMITIVES } from "./GEOMETRIC_PRIMITIVES";
import { designFrameScale } from "./designFrameScale";
import { designReferenceWorldPoint } from "./designReferenceWorldPoint";
import { validateDesignReference } from "./validateDesignReference";

export function promoteDesignObservations(
  props: IAutoMoviePromoteDesignObservations.IProps,
): IAutoMovieDesignPromotion {
  const validated: IAutoMovieConstraintValidation = validateDesignReference({
    reference: props.reference,
  });
  if (validated.success === false) {
    const first: IAutoMovieConstraintViolation = validated.errors[0]!;
    throw new Error(
      `design reference "${props.reference.id}" is invalid at ${first.path}: ${first.expected}`,
    );
  }
  const floor: number = props.minimumConfidence ?? 1;
  if (floor < 0 || floor > 1)
    throw new Error(
      `design reference "${props.reference.id}" cannot be promoted at confidence floor ${floor}: a floor is within [0, 1].`,
    );

  const reference: IAutoMovieDesignReference = props.reference;
  const frames: Map<string, IAutoMovieDesignSourceFrame> = new Map(
    reference.frames.map(
      (
        frame: IAutoMovieDesignSourceFrame,
      ): [string, IAutoMovieDesignSourceFrame] => [frame.id, frame],
    ),
  );
  const scaled: Set<string> = new Set(
    reference.frames
      .filter(
        (frame: IAutoMovieDesignSourceFrame): boolean =>
          designFrameScale(frame) !== null,
      )
      .map((frame: IAutoMovieDesignSourceFrame): string => frame.id),
  );
  const primitives: Map<string, IAutoMovieObservedPrimitive> = new Map(
    reference.primitives.map(
      (
        primitive: IAutoMovieObservedPrimitive,
      ): [string, IAutoMovieObservedPrimitive] => [primitive.id, primitive],
    ),
  );
  const openIssues: Set<string> = new Set(
    reference.issues
      .filter((issue: IAutoMovieDesignIssue): boolean => issue.open)
      .map((issue: IAutoMovieDesignIssue): string => issue.id),
  );
  const produced: Set<string> = new Set();
  const promotion: IAutoMovieDesignPromotion = {
    promoted: [],
    withheld: [],
    skipped: [],
  };
  for (const analysis of reference.analyses) {
    if (analysis.outcome.success)
      for (const candidate of analysis.outcome.candidates)
        produced.add(candidate);
    else
      promotion.skipped.push({
        analysis: analysis.id,
        status: analysis.outcome.type,
        reason: analysis.outcome.reason,
      });
  }

  for (const candidate of reference.candidates) {
    function withhold(
      reason: IAutoMovieDesignWithholding["reason"],
      detail: string,
    ): void {
      promotion.withheld.push({ candidate: candidate.id, reason, detail });
    }
    if (!produced.has(candidate.id)) {
      withhold(
        "unobserved",
        `Candidate "${candidate.id}" is produced by no analysis whose outcome is "observed".`,
      );
      continue;
    }
    if (candidate.alternatives.length > 0) {
      withhold(
        "ambiguous-candidate",
        `Candidate "${candidate.id}" competes with ${candidate.alternatives.join(", ")}; settle the reading in the building source instead of promoting one arbitrarily.`,
      );
      continue;
    }
    const blocking: string[] = candidate.issues.filter(
      (issue: string): boolean => openIssues.has(issue),
    );
    if (blocking.length > 0) {
      withhold(
        "open-issue",
        `Candidate "${candidate.id}" is blocked by open issue ${blocking.join(", ")}.`,
      );
      continue;
    }
    if (candidate.confidence < floor) {
      withhold(
        "low-confidence",
        `Candidate "${candidate.id}" reads at confidence ${candidate.confidence}, below the required ${floor}.`,
      );
      continue;
    }
    const marks: IAutoMovieObservedPrimitive[] = candidate.primitives.map(
      (id: string): IAutoMovieObservedPrimitive => primitives.get(id)!,
    );
    const ungeometric: IAutoMovieObservedPrimitive | undefined = marks.find(
      (primitive: IAutoMovieObservedPrimitive): boolean =>
        !GEOMETRIC_PRIMITIVES.has(primitive.type),
    );
    if (ungeometric !== undefined) {
      withhold(
        "unsupported-geometry",
        `Candidate "${candidate.id}" reads "${ungeometric.type}" primitive "${ungeometric.id}", which carries no metric outline.`,
      );
      continue;
    }
    const unscaled: IAutoMovieObservedPrimitive | undefined = marks.find(
      (primitive: IAutoMovieObservedPrimitive): boolean =>
        !scaled.has(primitive.frame),
    );
    if (unscaled !== undefined) {
      withhold(
        "unknown-scale",
        `Frame "${unscaled.frame}" has no settled scale, so candidate "${candidate.id}" cannot become metres.`,
      );
      continue;
    }
    promotion.promoted.push({
      candidate: candidate.id,
      semantic: candidate.semantic,
      outlines: marks.map(
        (primitive: IAutoMovieObservedPrimitive): IAutoMovieVector3[] => {
          const frame: IAutoMovieDesignSourceFrame = frames.get(
            primitive.frame,
          )!;
          return primitive.points.map(
            (point: IAutoMovieDesignPoint): IAutoMovieVector3 =>
              designReferenceWorldPoint(frame, point),
          );
        },
      ),
    });
  }
  return promotion;
}

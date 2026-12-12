import type {
  IAutoMovieConstraintViolation,
  IAutoMovieDesignLineage,
  IAutoMovieConstraintValidation,
} from "@automovie/interface";

import { validateDesignLineage } from "./validateDesignLineage";

export function requireValidDesignLineage(
  lineage: IAutoMovieDesignLineage,
): void {
  const validated: IAutoMovieConstraintValidation = validateDesignLineage({ lineage });
  if (validated.success === false) {
    const first: IAutoMovieConstraintViolation = validated.errors[0]!;
    throw new Error(
      `design lineage "${lineage.id}" is invalid at ${first.path}: ${first.expected}`,
    );
  }
}

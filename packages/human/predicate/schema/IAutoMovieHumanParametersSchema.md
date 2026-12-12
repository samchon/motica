# src/schema/IAutoMovieHumanParametersSchema.ts#IAutoMovieHumanParametersSchema

## @evidence contracts/development/common.md#meaningful-documentation

The input requires body and head measurements. The optional pose carries clinical angles, jaw distances and tongue weights. The linked region schemas describe each field and its unit.

## @evidence contracts/development/design.md#principled-representation

The schema extends the ordinary Human parameters. Its nested fields retain their required or optional status and specialize the measurement metadata. The head pose owns the tongue. Expression weights belong to the posed instance.

## @evidence contracts/development/design.md#minimal-and-owned-surface

The Human package exports the validation view through its schema barrel. The interface package owns the underlying parameters. The schema reuses the body, head, extremity, appearance, pigmentation and pose declarations.

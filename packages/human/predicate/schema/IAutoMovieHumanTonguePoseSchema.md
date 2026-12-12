# src/schema/IAutoMovieHumanTonguePoseSchema.ts#IAutoMovieHumanTonguePoseSchema

## @evidence contracts/development/common.md#meaningful-documentation

The declaration identifies the anatomical direction of each endpoint. The first eight controls run from −1 to 1 and pressure runs from 0 to 1. The numeric JSDoc bounds record those intervals for schema consumers.

## @evidence contracts/development/design.md#principled-representation

All nine weights are optional. Signed values pair opposite movements. Press has only one direction from rest. The head pose schema uses this same control set for tongue movement.

## @evidence contracts/development/design.md#minimal-and-owned-surface

The schema adds validation metadata to the shared tongue pose. It introduces no runtime dependency. The pose reader and the skin retain responsibility for interpreting and applying the weights.

# src/human/IAutoMovieHumanSkinInstancePatch.ts#IAutoMovieHumanSkinInstancePatch

## @evidence contracts/development/common.md#meaningful-documentation

An omitted field keeps its previous value. A null root restores identity. Joint and helper updates merge by bone and expression weights merge by name. The instance accepts an entire edit or preserves its previous pose and revision. A bone gaze channel turns the eye without applying the same movement to a carried shape. Silence leaves unrelated expression weights unchanged.

## @evidence contracts/development/design.md#principled-representation

The patch reuses the pose's joint, helper and transform types. Expression names can be either ARKit channels or undriven target names specific to the prepared body. The instance checks the latter against its own target index and refuses nonfinite values and overrides of driven shapes.

## @evidence contracts/development/design.md#minimal-and-owned-surface

The instance accepts source controls. It computes resolved joints, gaze and morph weights when the resulting revision is first read. The patch carries no evaluated geometry or intermediate weights.

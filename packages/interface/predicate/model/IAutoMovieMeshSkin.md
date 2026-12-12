# src/model/IAutoMovieMeshSkin.ts#IAutoMovieMeshSkin

## @evidence contracts/development/common.md#meaningful-documentation

The contract describes the group of four joint slots per vertex, weight tolerance, optional roll helpers and default linear method. It identifies the frame and pivot of helper stretch, when the stretch enters each blend, and the uniform part scale restriction for dual quaternions.

## @evidence contracts/development/design.md#principled-representation

The palette admits humanoid and helper names from AutoMovieSkinJoint. A skeleton owns its articulated helpers while a mesh can add derived roll joints. Mesh validation checks palette references, indices and normalized weight sums. Stretch belongs to the helper pose and is applied to that joint's skin without propagating scale to its children.

## @evidence contracts/development/design.md#minimal-and-owned-surface

The engine and renderer share the same four packed indices, weights and blend choice. The binding needs only names to associate helper articulations with a mesh. Their parent frames, drivers and pose values remain on the skeleton and pose.

# src/model/IAutoMovieMeshSkin.ts#IAutoMovieMeshSkin.IStrain

## @evidence contracts/development/common.md#meaningful-documentation

The optional strain projection describes when the solver runs, the dimensionless principal stretch target and the length unit of the radius array. It identifies the anchors that can prevent the target from being reached.

## @evidence contracts/development/design.md#principled-representation

The sequence follows the skin joint palette. The weighted mean of squared radii sets the material scale across a blend. Only a zero mean or an unblended vertex fixes the corresponding skin. The engine checks the length, nonnegative radii and minimum stretch ratio.

## @evidence contracts/development/design.md#minimal-and-owned-surface

The skin owns its stretch target and screening lengths. The engine derives the discrete surface operator from the existing topology and binding. The renderer consumes its displacements through the same projection as the Human instance.

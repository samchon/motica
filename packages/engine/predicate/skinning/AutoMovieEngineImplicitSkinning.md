# src/skinning/AutoMovieEngineImplicitSkinning.ts#AutoMovieEngineImplicitSkinning.fitRegion

## @evidence contracts/development/common.md#meaningful-documentation

The fitter reads rest positions in metres, unit normals in the same frame and the vertices assigned to one carrier. A segment identifies its axis and joined endpoints. A closed part can omit it. A degenerate fit yields null.

## @evidence contracts/development/implementation.md#principled-implementation

Vaillant et al. (2013), section 4.1, supplies the joined-end removal distance and outward closures. Deterministic farthest-point samples spread the remaining centres. The Hermite fit uses the cubic radial basis and the samples’ value and gradient constraints.

## @evidence contracts/development/implementation.md#efficient-algorithms

Farthest-point sampling updates one nearest distance per retained vertex and centre. The dense solve grows cubically with centre count. The field keeps the coefficients, support radius and rest bounds for reuse.

# src/skinning/AutoMovieEngineImplicitSkinning.ts#AutoMovieEngineImplicitSkinning.prepareContact

## @evidence contracts/development/common.md#meaningful-documentation

This reader accepts bones in rest order and positions already skinned in their frame. It returns posed shifts in metres indexed by original vertex. Invalid pairs or negative clearance fail during preparation.

## @evidence contracts/development/implementation.md#principled-implementation

The paired fields move with their carriers. Newton steps reduce the difference between the largest invading field and the vertex’s own field. The rest excess prevents motion solely from fitted overlap at rest. The clearance separates the two sampled surfaces around the crease.

## @evidence contracts/development/implementation.md#efficient-algorithms

Preparation computes membership and rest excess once. Each participating field and its gradient are sampled on a 32 × 32 × 32 grid (Vaillant et al. 2013, section 6). All instances read the same trilinear samples in carrier coordinates, with zero value and gradient outside the support box. The reader owns its transforms, boxes and gradients. Each pose tests the boxes and visits vertices of overlapping pairs. Field evaluation runs inside the partner bounds and stops on convergence or the iteration limit.

# src/skinning/AutoMovieEngineImplicitSkinning.ts#AutoMovieEngineImplicitSkinning.prepareMeshContact

## @evidence contracts/development/common.md#meaningful-documentation

The mesh needs a skin and either a strain policy or contact fields whose carriers exist in the rest list. The result creates independent workspaces. Call each with posed bones, the mesh’s driven weights and the current helper articulation.

## @evidence contracts/development/implementation.md#principled-implementation

The same skinning evaluator places the participating regions before expression morphs. Strain correction fits the driven surface to the local skinning Jacobians and limits principal stretch before contact. For fixed weights and rotations the vertex transform is affine. Solving the three by three linear system maps each posed shift back to a rest displacement. A singular transform has no unique inverse and throws.

## @evidence contracts/development/implementation.md#efficient-algorithms

The model shares field membership, rest excess and the rest surface operator. Contact alone partitions driven deltas by source vertex and skips skinning for disjoint boxes. Strain correction needs the driven surface before contact. It stores a sparse cotangent stencil and uses linear storage in corners and vertices. Each instance owns its solver buffers.

# src/skinning/AutoMovieEngineImplicitSkinning.ts#AutoMovieEngineImplicitSkinning.bakeInBetweens

## @evidence contracts/development/common.md#meaningful-documentation

The caller supplies an increasing angle interval, displacement sampler, tolerance in metres and sample budget. The returned sparse samples include the endpoints in angle order.

## @evidence contracts/development/implementation.md#principled-implementation

Each interval compares its piecewise linear prediction with direct samples at one quarter, one half and three quarters. A missing entry contributes zero displacement. The budget bounds subdivision, so it can terminate before the measured tolerance is met.

## @evidence contracts/development/implementation.md#efficient-algorithms

Breadth-first subdivision passes each quarter sample to its child interval as the new midpoint. Only pending intervals and retained samples keep the bounded set of sparse displacements.

# src/skinning/AutoMovieEngineImplicitSkinning.ts#AutoMovieEngineImplicitSkinning.IContactInput

## @evidence contracts/development/common.md#meaningful-documentation

Fields and carrier indices share region order. Positions are flat metre triples in the rest frame. Membership uses the original vertex order and minus one for an excluded point.

## @evidence contracts/development/design.md#principled-representation

The model builder supplies parallel arrays for the fitted fields. Projection rejects a negative clearance, a self pair and a region outside the field list.

## @evidence contracts/development/design.md#minimal-and-owned-surface

Mesh preparation resolves carrier names once. The lower-level reader accepts indices directly so a caller that already skins the surface can use the same field equations.

# src/skinning/AutoMovieEngineImplicitSkinning.ts#AutoMovieEngineImplicitSkinning.IProjectContact

## @evidence contracts/development/common.md#meaningful-documentation

A projection reads a complete pose in rest order and the posed positions belonging to that surface.

## @evidence contracts/development/design.md#principled-representation

Its closure carries and bounds the fields before querying positions. Both arguments describe one pose, eliminating dependence on prior sample order.

## @evidence contracts/development/design.md#minimal-and-owned-surface

The reader of an already posed surface needs only the current bones and positions. The closure keeps the rest data and all field arithmetic private.

# src/skinning/AutoMovieEngineImplicitSkinning.ts#AutoMovieEngineImplicitSkinning.IProjection

## @evidence contracts/development/common.md#meaningful-documentation

Each increasing vertex index corresponds to a posed displacement triple in metres.

## @evidence contracts/development/design.md#principled-representation

The projector gathers each invaded vertex once, sorts by original mesh index and reorders the three components together. Empty arrays express an untouched surface.

## @evidence contracts/development/design.md#minimal-and-owned-surface

The sparse lists allow the caller to add only the moved entries. The mesh reader also uses the same order when requesting Jacobians.

# src/skinning/AutoMovieEngineImplicitSkinning.ts#AutoMovieEngineImplicitSkinning.IMeshContact

## @evidence contracts/development/common.md#meaningful-documentation

A model-level preparation produces one callable projection per independently posed instance. Omitted axes use the table given at preparation.

## @evidence contracts/development/design.md#principled-representation

The factory keeps the rest inputs and region subsets together. Instantiation binds skinning and Jacobian readers to the same clinical axes.

## @evidence contracts/development/design.md#minimal-and-owned-surface

The Human instance uses the prepared default. Render can supply an instance’s axes when it binds the same source model to another rig.

# src/skinning/AutoMovieEngineImplicitSkinning.ts#AutoMovieEngineImplicitSkinning.IProjectMeshContact

## @evidence contracts/development/common.md#meaningful-documentation

The reader consumes posed bones, optional driven weights in target order and optional helper poses. Its output uses the source mesh’s vertex numbers. For a strain mesh with authored normals, Render supplies a source-sized buffer. Only triples at the normal indices are valid. These include fixed corners of changed faces, which are absent from the displacement list. Their normals include every incident triangle on both sides of the boundary. The engine accumulates oriented incident areas on the reconstructed surface, then undoes the shader’s direction transform and any driven normal deltas. Position-only readers skip this work.

## @evidence contracts/development/design.md#principled-representation

The preparer restricts each driven target to the same members as the weights and skin positions. It preserves target slots, excluding expression contributions from contact.

## @evidence contracts/development/design.md#minimal-and-owned-surface

The Human instance adds posed shifts. The renderer applies the corresponding rest offsets before drawing the relative morphs. Neither needs access to projection scratch storage.

# src/skinning/AutoMovieEngineImplicitSkinning.ts#AutoMovieEngineImplicitSkinning.IDisplacement

## @evidence contracts/development/common.md#meaningful-documentation

The result pairs each moved vertex with two metre triples. When a renderer requests normals, `normalVertices` lists the source indices whose normals changed. Its fixed neighbours do not enter the displacement count. Positions are offsets in the rest frame and shifts are offsets in the posed frame. Regions counts the participating regions.

## @evidence contracts/development/design.md#principled-representation

Solving a Jacobian per moved vertex preserves the shared vertex ordering. Empty shifts can mean disjoint boxes or an overlapping pair requiring no correction. The region count separates those outcomes.

## @evidence contracts/development/design.md#minimal-and-owned-surface

The two representations let the CPU and vertex shader reach the same location without skinning the full surface twice. Capture uses the count to identify active frames.

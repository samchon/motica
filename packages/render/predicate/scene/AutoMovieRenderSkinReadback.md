# src/scene/AutoMovieRenderSkinReadback.ts#AutoMovieRenderSkinReadback.prepare

## @evidence contracts/development/common.md#meaningful-documentation

The factory names the borrowed data, rebuild boundary and lifetime. Its returned reader documents the float attachment requirement, allowed draw timing, output order, units and failures.

## @evidence contracts/development/implementation.md#principled-implementation

The reader submits each live skin's geometry with the same bind transforms, skeleton, morph influences and linear or dual quaternion shader chunks as the material. WebGL2 supplies the dereferenced vertex index as gl_VertexID. Integer division and remainder address the centre of one pixel per index. Repeated corners write the same local position with blending and depth disabled. Each point writes alpha one over a clear alpha of zero, so a missed vertex fails the read. The target and clear settings return to the caller in a finally block even if the visitor throws.

## @evidence contracts/development/implementation.md#efficient-algorithms

Preparation visits the part table and its immediate region children once, borrows shared buffers and stores three floats per vertex. A single float target and its staging array each use four channels per pixel in the smallest square covering the largest piece. A read draws the submitted indices and reads only occupied rows per piece. The reader releases its target and materials on disposal. The model retains its geometry, skeletons and morph textures.

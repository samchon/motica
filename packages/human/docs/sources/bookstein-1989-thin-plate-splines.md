# Bookstein 1989, thin-plate splines

Bookstein FL. "Principal warps: thin-plate splines and the decomposition of deformations." IEEE Transactions on Pattern Analysis and Machine Intelligence 11(6), 567-585, June 1989. Read from the scan at https://user.engineering.uiowa.edu/~aip/papers/bookstein-89.pdf (pages 567-571: section I.A to I.E; pages 581-585: sections IV, V and V.E).

## Licence

Copyright 1989 IEEE; read for reference only, nothing copied.

## What it says

- In the plane the spline's basis is `U(r) = r^2 log r^2`, the fundamental solution of the biharmonic equation, "the natural generalization to two dimensions of the function |x|^3 that underlies the familiar one-dimensional cubic spline" (section I.A, page 567).
- For n landmarks `P_i`, with `K` the n x n matrix of `U(r_ij)` and `P` the n x 3 matrix of rows `(1, x_i, y_i)`, the matrix `L = [K P; P^T O]` is solved against `Y = (V | 0 0 0)^T` for the kernel weights `W` and the affine coefficients `a_1, a_x, a_y`; the map is `f(x, y) = a_1 + a_x x + a_y y + sum w_i U(|P_i - (x, y)|)` (section I.D, page 570).
- The last three rows of `L` make the weights sum to zero and their cross-products with the landmarks' coordinates vanish. Then `f` passes through every landmark exactly, minimises the integral bending norm over all such interpolants, and its bending energy is proportional to `W K W^T`, zero only when every weight is zero, which is the purely affine case (section I.D, page 570).
- Each coordinate of the image is its own spline with the same `L^-1`: the first column of `V^T` gives the x-coordinate's coefficients, the second the y-coordinate's (section I.D, page 570).
- The method is invariant under translation and rotation of either landmark set (section I.D, page 570).
- In three dimensions "the formalism of the thin-plate spline copies over ... without any major changes"; the fundamental solution "is now `U(r) = |r|`. Even though this is not differentiable at the landmarks, the superposition of several of these together with affine terms continues to minimize the integral over all space of the sum of all squared second derivatives" (section V.E, page 584).

## Used for

`src/internal/thin-plate-spline/prepareHumanThinPlateSpline.ts` maps HM08's face landmarks onto a person's face (#5089) by the three-dimensional spline: kernel `|r|`, an affine part with rows `(1, x, y, z)`, one solve for all three coordinates. The face's shifts are turned by the affine part's matrix alone: `|r|` has no derivative at a landmark, and on F1 the full derivative jumps by up to 1.6 (Frobenius norm) across the stomion and the labrale inferius, which would kink every lip shift beside them.

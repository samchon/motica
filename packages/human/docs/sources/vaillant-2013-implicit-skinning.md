# Vaillant et al. 2013, implicit skinning

Vaillant R, Barthe L, Guennebaud G, Cani M-P, Rohmer D, Wyvill B, Gourmel O, Paulin M. "Implicit Skinning: Real-Time Skin Deformation with Contact Modeling." ACM Transactions on Graphics 32(4), Article 125 (SIGGRAPH 2013). Read from the co-author's copy at https://imagine.inrialpes.fr/people/Damien.Rohmer/documents/publications/13_siggraph_implicit_skinning/pdf/VBGCRWGP_SIGGRAPH_2013.pdf (sections 3 to 5).

## Licence

Paper copyright ACM, posted by the authors for personal use. The authors' reference code is GPL-3; it is not read, and nothing here is ported from it.

## What it says

- Overview (section 3): the mesh is partitioned by skeleton bone. Each part is approximated by the 0.5-isosurface of a smooth field `f_i`, and each vertex stores its field value at rest. The fields ride their bones rigidly and combine into one field `f`; after geometric skinning, the vertices march along the gradient of `f` until they regain their stored value or cross a gradient discontinuity, which marks a contact surface.
- Field convention (section 4.1): `f_i` ranges over `[0, 1]`, compactly supported, with `f_i > 0.5` inside and `< 0.5` outside.
- Hermite RBF (equation 1): `d_i(x) = sum_k ( lambda_k phi(||x - v_k||) + beta_k^T grad phi(||x - v_k||) )`, with `phi(x) = x^3`. The `4m` unknowns of `m` centres solve `d_i(v_k) = 0` and `grad d_i(v_k) = n_k`. The centres are about 50 points per part from Poisson disk sampling of the part's surface.
- Closure: one extra centre at each bone extremity, on the bone's line at the distance `s_j` from joint `j` to the part's nearest vertex, with its normal along the bone, outward. Centres too close to a joint are removed: a sample `v_k` is kept only if `h < (v_k - b0)^T (b1 - b0) / ||b1 - b0||^2 < 1 - h` (equation 2), with `h = 0.05`.
- Reparameterization: `f_i(x) = t_r(d_i(x))`, with `t_r(x) = 1` for `x < -r`, `0` for `x > r`, and `-3/16 (x/r)^5 + 5/8 (x/r)^3 - 15/16 (x/r) + 1/2` otherwise; `r` is the distance from the bone to the farthest sample point.
- Composition (section 4.2, equation 3): each pair of neighbouring bones' fields is combined by a binary operator `g_k(f_i, f_j)`, and `f = max_k g_k`, Ricci's union. Union `g_k = max(f_i, f_j)` produces a fold at a bent joint without the elbow collapse; gradient-based blending and bulge-in-contact operators (Gourmel et al. 2013) add blends and bulges.
- Vertex projection (section 5, equation 4): each frame starts from dual-quaternion skinning, then `v_i <- v_i + sigma (f(v_i) - iso_i) grad f(v_i) / ||grad f(v_i)||^2` with `iso_i = f(v_i)` at rest and `sigma = 0.35`. A vertex stops when the angle between the gradients of two consecutive iterations exceeds 55 degrees, taken as reaching the contact surface.
- Tangential relaxation (equations 5 and 6): `v_i <- (1 - mu) v_i + mu sum_j Phi_ij q_ij`, with `q_ij` the one-ring neighbours projected onto the tangent plane, `Phi_ij` mean value coordinates computed at rest (Hormann and Floater 2006) and `mu = max(0, 1 - (|f(v_i) - iso_i| - 1)^4)`, applied after each pair of projection steps.
- Laplacian smoothing (equation 7): after projection, `v_i <- (1 - beta_i) v_i + beta_i vbar_i`, `vbar_i` the one-ring centroid, `beta_i = 1` for vertices stopped at a gradient discontinuity and 0 otherwise, smoothed over the mesh by diffusion first.
- In section 6 the authors sample each compact field on a 32 × 32 × 32 grid and interpolate it trilinearly. Their 128 × 128 × 128 tables describe composition operators. The max operator can be evaluated directly.

## Use in AutoMovie

- Union composition only; the gradient-based operators are not used.
- The bisector of two compact fields can pass through empty space. After the field boxes overlap, test intervals of the skinned members along the rest axes transported by each carrier, following [FCL's k-DOP overlap test](https://github.com/flexible-collision-library/fcl/blob/be0f1b9b7ef219cecf5f5611c5a79e8577580e13/include/fcl/math/bv/kDOP-inl.h). A gap wider than both clearances on any axis rules out contact. A field with no skinned members still acts as an obstacle.
- Both regions project toward the same crease of the max union. Each side stops one clearance short of the crease. A joint already overlapping at rest keeps its rest field difference. A rigid field's surface can diverge from blended skin, so stopping one side on the partner's rigid surface can leave crossings. These vertex constraints give no guarantee about the chords of adjacent triangles. Per-vertex surface tracking, tangential relaxation and smoothing remain unimplemented.
- Only a segment end that is a joint with a neighbouring region is culled and closed; a free end keeps its vertices.
- Each frame is projected from the geometric skinning of the same pose, so the result depends on the pose alone.
- A part bending within itself, or touching itself, is outside the method: its field is rigid with one bone.

Grade: peer-reviewed method.

# Differential reconstruction of driven skin

## Observations

The registered transfer can vary too quickly even where the source passes the distance and normal checks. A joint's share changes again when the segment splits among its helpers and four influences survive. A rotation can then turn a small change in weights into an edge several times its rest length. Treating the posed surface as a collection of edge lengths alone leaves the directions of adjacent triangles unconstrained. The result can wrinkle even when it satisfies the length checks.

## Local frames and the surface solve

Sorkine and Alexa, [As-Rigid-As-Possible Surface Modeling](https://igl.ethz.ch/projects/ARAP/arap_web.pdf), sections 2 and 3. Compare libigl at fef4d6da6a192c91eed6b269c3e9c420c495907a, [`arap_solve`](https://github.com/libigl/libigl/blob/fef4d6da6a192c91eed6b269c3e9c420c495907a/include/igl/arap.cpp) and [`cotmatrix`](https://github.com/libigl/libigl/blob/fef4d6da6a192c91eed6b269c3e9c420c495907a/include/igl/cotmatrix.cpp). The algorithm uses a local rotation per vertex and fits edge differences to the average of the two rotations applied to the rest edge. The global step solves a cotangent Laplacian system with fixed boundary data.

Derived for driven skin. The local linear maps are available from skinning. Keep the skeleton's maps, including helper stretches. For rest points q, driven positions p and skin Jacobians J, the desired change on edge ij is

    b_ij = (J_i + J_j) (q_i - q_j) / 2 - (p_i - p_j).

With positive cotangent stiffness K, vertex area A and local screening length r, the displacement d solves

    (K + diag(A / r²)) d = sum_j w_ij b_ij.

The mass term keeps the result near the driven surface. Uniform rescaling multiplies area and squared length by the same factor. A rigid motion of the entire patch gives zero residual. Fixed rows have zero displacement.

## Body length scale

Measure each family's RMS distance R from its bone line. Each corner contributes one third of its triangle area times the sum of the family's normalized skin shares. Aggregate a bone and its helpers before measuring the moment. The distance at a vertex is the same for every member of a family.

The screening length r sets a spatial frequency. Compare [Petersen, section on the Helmholtz filter](https://arxiv.org/pdf/physics/0703196#page=8) for the Fourier response of this operator. On a planar region with a common local frame, a sinusoidal translation of wave number k retains the fraction

    1 / (1 + (k r)²).

Taking r = R retains only 9.2% of a wave one diameter long. On an overhead flexion frame the driven arm occupied 35 pixels at row 260. Reconstruction reduced the span to 17 before stretch limiting, against 28 on the reference. The following projection changed it by only one more pixel.

Use one local diameter as the half-amplitude wavelength. For k = 2π / (2R) that gives r = R / π. This geometric prior has no population validation. Blend squared lengths by normalized joint share at each vertex. A rigidly weighted vertex or one with zero blended length supplies fixed boundary data. This lets the neck approach the fixed face continuously as the head takes a larger share of the skin.

## Global reconstruction

The cotangent stiffness is positive semidefinite as the sum of the squared piecewise-linear gradients integrated over rest triangles. Every free row has a positive mass penalty. The resulting system is positive definite, so conjugate gradients can solve it. Local relaxation alone left sharply different displacements across neighbouring small triangles in an elevated arm. Correcting the longest stretches one triangle at a time then moved this error between faces.

Notay (2010), [An aggregation-based algebraic multigrid method](https://etna.ricam.oeaw.ac.at/vol.37.2010/pp123-146.dir/pp123-146.pdf). Compare PyAMG d2afa8f210edbff4aa50e8c05929a89d65fe03ad, [pairwise aggregation](https://github.com/pyamg/pyamg/blob/d2afa8f210edbff4aa50e8c05929a89d65fe03ad/pyamg/aggregation/aggregate.py), [the V cycle](https://github.com/pyamg/pyamg/blob/d2afa8f210edbff4aa50e8c05929a89d65fe03ad/pyamg/multilevel.py) and [preconditioned conjugate gradients](https://github.com/pyamg/pyamg/blob/d2afa8f210edbff4aa50e8c05929a89d65fe03ad/pyamg/krylov/_cg.py).

Derived here. Pair free vertices greedily by their strongest remaining attractive edge divided by the geometric mean of the endpoint diagonals. Piecewise constant prolongation P copies a correction to a pair. Its transpose sums residuals on the pair. Assemble each coarse operator as P-transpose K P, including the screening term in K. Start the correction at zero. A forward Gauss-Seidel sweep, recursive coarse correction and backward sweep give a symmetric preconditioner. Treat the three coordinates as one block-diagonal system for the step lengths and residual test. For K = D − L − U the forward sweep yields (D − L)y = b, hence the residual is U y. If z is the coarse correction, the backward sweep solves (D − U)x = D y + L P z. This removes the zero initialization and a full residual evaluation at every level.

Stop at a relative residual norm of 0.001. The same scalar operator acts on every coordinate. With n active vertices there are at most n distinct eigenvalues. Use the finite precision allowance of PyAMG's cg, floor(1.3 n) + 2 steps, and report nonconvergence. A fixed cap of 16 returned a relative residual of 0.05552 for a 512-row strip with a central load.

## Principal stretch

Wang et al., [Multi-Resolution Isotropic Strain Limiting](https://graphics.berkeley.edu/papers/Wang-MRI-2010-12/Wang-MRI-2010-12.pdf), section 3, measure deformation in a triangle's isometric rest coordinates. Compare InteractiveComputerGraphics PositionBasedDynamics at 10a70bc146a97873dc3c8fef372f5217e010542e, [`solve_StrainTriangleConstraint`](https://github.com/InteractiveComputerGraphics/PositionBasedDynamics/blob/10a70bc146a97873dc3c8fef372f5217e010542e/PositionBasedDynamics/PositionBasedDynamics.cpp#L548-L647) for the gradient and successive position corrections.

Derived for a static pose. The largest singular value of the 3 by 2 deformation gradient F is the longest image of any unit rest direction. If v attains it, Fv is a linear combination of the triangle's corners with coefficients a, b and c summing to zero. The gradient of the largest singular value at each corner is its coefficient times the unit vector along Fv. Repeated singular values admit either maximizing direction.

Minimize half the integrated squared distance to the spectral norm ball. Its projection clips both singular values above the target. See Parikh and Boyd, [Proximal Algorithms](https://web.stanford.edu/~boyd/papers/pdf/prox_algs.pdf#page=75), section 6.7, equation 6.11. At a repeated singular value the two orthogonal directions contribute equally, so their combined correction is independent of the selected basis.

The gradient of half the squared distance to a closed convex set is the projection residual and is 1-Lipschitz. A diagonal bound gives a poor step on anisotropic meshes. On a strip 100 mm long and 0.01 mm wide the diagonal is dominated by the derivative across the width. Both ends move almost imperceptibly along the strip even when the two vertices across its width translate together.

Use [PyAMG's block Jacobi](https://github.com/pyamg/pyamg/blob/d2afa8f210edbff4aa50e8c05929a89d65fe03ad/pyamg/relaxation/relaxation.py) on the pairs already selected by the first aggregation. Let M be the corresponding block diagonal of the screened operator. Each positive definite 2 by 2 principal block couples the endpoints of a stiff edge without spreading the correction across the entire limb. A singleton uses its existing diagonal inverse.

Each triangle draws on at most three blocks. Cauchy–Schwarz on their sum bounds the squared norm of its differential by three times the sum of squared contributions of the blocks. After integration over rest triangles this bounds the objective curvature by 3 M. The screening term is nonnegative. Take one third of the gradient in this metric.

Use [Su, Boyd and Candès](https://arxiv.org/pdf/1503.01243#page=2) for the extrapolation between successive gradient steps. Compare the [accelerated forward-backward iteration](https://github.com/epfl-lts2/pyunlocbox/blob/a3ecec3a0d36d5ed80ff95361008a8099dcd9339/pyunlocbox/acceleration.py) in PyUNLocBoX a3ecec3a0d36d5ed80ff95361008a8099dcd9339, BSD-3-Clause. Only triangles incident on blocks reached by the gradient can change after the first scan. Use the fixed restart period of [Fercoq and Qu](https://arxiv.org/pdf/1709.02300#page=5), Algorithm 3. Check progress only at the end of the period. Use the decrease factor in [Roulet and d'Aspremont, Sharpness, Restart and Acceleration](https://vroulet.github.io/files/vroulet_restart.pdf#page=12), Algorithm 3, with γ = 1. Continue with a fresh stage if the integrated squared excess fell below 1/e of its value at the previous restart. Zero momentum lets the new stage retain only blocks carrying the current gradient and their incident triangles.

Restarting at every e-fold of improvement left 18,620 violating triangles after 2,000 steps on F1 overhead abduction. Keeping momentum for the whole period left 503. The next period started with 1,785 active vertices and reached the target after 134 more steps. These counts describe the linear skin before contact on the v20 F1 sample.

Momentum can carry the skin beyond the nearest feasible point on its path. If the step reaches a feasible surface, shorten the correction along the segment back to the start of the stage. The spectral norm is convex on this segment, so the feasible portion is an interval. Bisect from the two ends and keep the feasible end to within the square root of machine epsilon in the interpolation parameter. Compare [Liang et al., Bisection Projection](https://raw.githubusercontent.com/mlresearch/v267/main/assets/liang25b/liang25b.pdf#page=15).

Exit when the target holds or the correction is stationary. Fixed anchors can make the target infeasible. The accelerated objective bound decays as the inverse square of the step count. Set the stage length to 2 / √(10⁻⁶) iterations using the squared tolerance of the global reconstruction. Stop if a stage misses its decrease target. This budget gives no guarantee on the worst individual triangle. Remeasure the assembled surface.

The Human target of two follows the existing [ramp law](../generalization.md) and its [failure-strain source](ni-annaidh-2012-skin-failure.md). Pose projection has no integration step or state carried from another frame.

## Expressions and contact

Reconstruct the joint-driven surface first. Speech residuals already account for this reconstruction. With fixed joint weights the skin map S(x) = A x + b is affine. For driven point x, reconstructed point X and residual e, contact acts on X + A e. Compute the returned correction against S(x) + A e, so the same expression enters the final surface only once. Use the expressed neighbours when reconstructing affected normals, even if no pair touches.

[glTF 2.0](https://github.com/KhronosGroup/glTF/blob/f6925ecaa292418b810369de31949e898e81a467/specification/2.0/Specification.adoc#L2005) applies the weighted morph deltas before skinning. The [Three.js shader](https://github.com/mrdoob/three.js/blob/7817146e973c0c02deb8f854665f920e9d36a277/src/renderers/shaders/ShaderLib/meshphysical.glsl.js) follows that order for both positions and normals. Subtract the weighted normal deltas from the corrected base direction before the shader adds them back.

## Directional controls

An upper bound on singular values permits reflection. On the 100 mm test triangle a carrier translates 250 mm in the direction opposed to a rest edge. Its influence grows from 0.1 to 0.9 along that edge. The edge reverses with its original length, and the distance to the spectral norm ball is zero. On the F1 overhead twist the upper bound alone reduced excess stretch while introducing new crossings in the upper arms. A separate lower bound of 1/M on the symmetric part of the transported differential prevented local reversal but left the normal component free to change abruptly. Two adjacent flat triangles with opposite slopes of ±1.3 perpendicular to their shared edge pass both bounds. Their normals make an obtuse angle. In the v28 paired survey the upper arms had no same-region crossings in the twisted pose but deep radial folds remained visible.

Kovalsky et al., [Controlling Singular Values with Semidefinite Programming](https://noamaig.github.io/html/projects/cont/cont_sing_lowres.pdf#page=3), section 3, use a positive lower bound on a matrix's symmetric part as a convex sufficient condition for the same lower bound on its smallest singular value. Compare [Lipman's implementation notes](https://www.wisdom.weizmann.ac.il/~ylipman/BoundedDistortion/comment_confdist_aug_2012.pdf), equation 1.1, on choosing the oriented frame of an affine triangle. [libigl's symmetric Dirichlet energy](https://github.com/libigl/libigl/blob/fef4d6da6a192c91eed6b269c3e9c420c495907a/include/igl/slim.cpp#L371-L375) penalizes stretch and inverse stretch symmetrically. [CVXPY 1.7.3](https://github.com/cvxpy/cvxpy/blob/v1.7.3/cvxpy/expressions/leaf.py) projects a symmetric matrix onto the positive semidefinite cone by clipping negative eigenvalues.

For a rest triangle, transport its orthonormal tangent basis through the average of the three skin maps. Let R be the two orthonormal columns of the polar factor of this transported basis. The frame is fixed for the pose. A rank-deficient transport has no unique orientation. Where it loses rank we can test only the stretch.

Compare the rectangular polar factor in [SciPy 1.15.3](https://github.com/scipy/scipy/blob/v1.15.3/scipy/linalg/_decomp_polar.py#L93-L101). It multiplies the two singular vector factors of A = [a b]. For two independent columns the [Cayley–Hamilton formula](https://amslaurea.unibo.it/id/eprint/37644/1/Tesi_ChiaraBiguzzi.pdf#page=40) gives the square root of G = Aᵀ A as (G + s I) / √(tr G + 2s), with s = √det G = ‖a × b‖. Writing u = (a × b) / s, this gives the following equivalent polar factor after applying the vector triple product.

    R = A G^(−1/2) = [a + b × u, b + u × a] / √(tr G + 2s).

[Behrmann et al., Invertible Residual Networks](https://proceedings.mlr.press/v97/behrmann19a/behrmann19a.pdf#page=2), Lemma 2, bound the distortion of an identity map plus a contraction. For a rectangular isometry R the same triangle inequalities apply on its source plane. In the two-column material frame let M be the extension limit, m = 1/M, c = (M + m)/2 and b = (M − m)/2. Treat the reciprocal compression limit as a modelling choice. Require the full three-dimensional residual F − c R to have operator norm at most b. On every unit tangent v this gives

    m = c − b ≤ ‖F v‖ ≤ c + b = M.

When M = 2 the reciprocal is 1/2, c = 1.25 and b = 0.75. The largest half-angle in this case has sine b/c = 0.6. Two normals differing by twice this angle have cosine 1 − 2(0.6)² = 0.28.

The image stays in the radius-b ball around c R v, so it rotates away from R v by at most arcsin(b / c). The transported normal has positive dot product with the new normal. This convex condition is sufficient and can exclude some valid configurations. It applies to each local frame and cannot prevent distant triangles from intersecting.

The full residual trial used the same squared distance and projection as above, translated by c R with radius b. The derivative of F − c R with respect to the free coordinates is unchanged because R is fixed for the pose. This preserves the block Jacobi bound and restart rule. At a rank-deficient transport only the original spectral norm bound was applied. This trial also penalizes a rigid 45° turn within a flat patch. For M = 2 the residual of that turn is √(1 + 1.25² − 2.5 cos 45°) ≈ 0.892, greater than the radius 0.75.

## Incompatible anchors

For the two triangles in the anchor test the bottom edge doubles. Its midpoint and the common apex must then have the same X coordinate, otherwise the horizontal direction couples to a shear and the largest stretch exceeds two. The top edge shortens to 70 percent of its rest length. At the required X coordinate the shear in the top triangle is 1.3. This exceeds the material ball's radius of 0.75 for every allowed apex height. The two triangles admit the stretch limit but no position in both material balls.

Treat the material frame as a preference and the principal stretch as the acceptance test. Follow the strain limiting step after deformation in [Bridson, section 1.3](https://www.cs.ubc.ca/~rbridson/docs/rbridson_phd.pdf#page=19), using the isotropic triangle differential above. Apply the same convex projection solver to the preferred fields first, then to the extension limit. A feasible material result certifies the extension bound directly by the triangle inequality, so it needs no second pass. If fixed anchors also preclude the extension limit, the stationary residual remains explicit in the posed measurements. The final projection can change the angles. Check the resulting normals and intersections on the same mesh.

For a triangle with a single free corner, use the fixed edge as the first tangent. Write the two columns of the residual as u and v, and call the radius L. As in the [MOSEK Modeling Cookbook](https://docs.mosek.com/modeling-cookbook/sdo.html#semidefinite-modeling), require the following matrix to be positive semidefinite.

    [ L² − uᵀu    −uᵀv   ]
    [   −uᵀv    L² − vᵀv ]

For ‖u‖ < L decompose v = p + q into components parallel and perpendicular to u. For u = 0 take p = 0. The determinant condition becomes an ellipsoid with squared semiaxes a = L² − ‖u‖² and b = L².

    ‖p‖²/a + ‖q‖²/b ≤ 1

Follow [Eberly, section 4](https://www.geometrictools.com/Documentation/DistancePointEllipseEllipsoid.pdf#page=21) for an exterior point. The closest feasible column is a p/(a + λ) + b q/(b + λ). Find λ by bisection on the decreasing left side of

    a ‖p‖²/(a + λ)² + b ‖q‖²/(b + λ)² = 1.

The interval from zero to √(a ‖p‖² + b ‖q‖²) brackets the root. The barycentric gradient of the movable vertex points perpendicular to the fixed edge in the rest plane. Its length converts a change of free vertex position into the change of the free column along the same spatial direction.

When u attains the limit, the determinant is −(uᵀv)². The feasible v therefore lie in the disk of radius L perpendicular to u. Remove the axial component and project the remainder onto the disk. Compare [ProximalOperators.jl's Euclidean ball projection](https://github.com/JuliaFirstOrder/ProximalOperators.jl/blob/master/src/functions/indBallL2.jl). With u fixed this is the projection onto the feasible set in the free column. Its squared distance has the same gradient bound. The unconstrained two-column projection can spend almost all of its correction on the immovable column as the edge approaches saturation.

If ‖u‖ > L, the fixed edge already violates the limit. Orthogonality and ‖v‖ ≤ L minimize the squared excess of both singular values because the largest singular value cannot fall below ‖u‖. Use the same disk projection. Keep the uncorrectable stretch in the reported measurement and omit its constant contribution from the optimization.

## Rejected multilevel material correction

Broad directional errors can reach across a limb. The first block Jacobi pass leaves a slow mode across many neighbouring triangles. A 2,000-step period on the v20 twisted overhead pose left 144,147 triangles outside the material ball. Over two periods its integrated squared excess fell from 0.04958 to 0.000489. A second length solve restored the extension ceiling but introduced 27 pairs of adjacent faces with opposing normals.

Follow the [preconditioned iteration in CIL](https://github.com/TomographicImaging/CIL/blob/master/Wrappers/Python/cil/optimisation/algorithms/FISTA.py) and [PyAMG's use of one V-cycle as a preconditioner](https://github.com/pyamg/pyamg/blob/d2afa8f210edbff4aa50e8c05929a89d65fe03ad/pyamg/multilevel.py#L330). Use the existing screened stiffness A, since adding the nonnegative screen to the integrated squared differential bounds the curvature of the material energy from above. Call the zero-start symmetric cycle B. A forward sweep is a product of orthogonal coordinate error projections in the A metric. The backward sweep applies its adjoint. The intervening coarse error is a positive contraction by induction over the Galerkin hierarchy, with identity on the complement of the coarse space. This makes I − B A a positive contraction and B at most A⁻¹. A material step can therefore subtract B times the gradient with unit step size.

Use the [PETSc TAO reduction test](https://petsc.org/release/manualpages/Tao/TaoSetTolerances/) for the material stage, applied to the dual norm √(gᵀ B g). Use the relative tolerance 0.001 of the screened fit. This only measures stationarity of the preference. Test the extension limit independently and retain the sparse block correction for local excess.

On the v33 linear overhead twist, the correction removed the same-region crossings but increased crossings between regions to 17,103. The arm still intersected the head and the shoulder still had a ledge. The deep squat retained 3,170 crossings and an opposed pair of hip faces. These results disqualified the full residual constraint even though all principal stretches were below two.

## Orientation and inclination

Consider separately a bound on the angle between the actual normal and the predicted normal. Let N be the oriented unit normal of the columns of R. Write S = sym(Rᵀ F), n = Nᵀ F, m = 1/M and b = (M − m)/2. A sufficient convex constraint uses a common scalar t,

    S ≥ t I,   ‖n‖ ≤ b t,   t ≥ m.

The symmetric part guarantees ‖Rᵀ F v‖ ≥ t for every unit vector v, so the tangential map preserves orientation and its inverse has norm at most 1/t. The slope of the graph over the predicted tangent plane is n (Rᵀ F)⁻¹. Its norm is therefore at most b. Since c² − b² = 1, this gives the previous inclination limit atan b = asin(b/c). In-plane skew remains free. The rigid 45° turn is admissible because S = I cos 45° and n vanishes. As with the full residual, incompatible transported frames can still make adjacent normals disagree.

For a fixed t, the closest feasible differential raises the two eigenvalues λ₁ ≤ λ₂ of S below t to t and clips the length ρ of n to b t. Compare Parikh and Boyd's [semidefinite cone projection](https://github.com/cvxgrp/proximal/blob/736f2c48bdb1d8ac4fc325d529ea85be2a3d7f8b/matlab/project_sdc.m) and [second-order cone projection](https://github.com/cvxgrp/proximal/blob/736f2c48bdb1d8ac4fc325d529ea85be2a3d7f8b/matlab/project_soc.m). The squared distance is

    max(0, t − λ₁)² + max(0, t − λ₂)² + max(0, ρ − b t)².

When b is zero, t = m is optimal. If ρ ≤ b λ₁, choose max(m, λ₁). Otherwise the unconstrained minimizer is where the derivative first vanishes, with one or both eigenvalues active. The smaller of (λ₁ + b ρ)/(1 + b²) and (λ₁ + λ₂ + b ρ)/(2 + b²) satisfies the active-set condition. Raise it to m if needed. This tests inclination and lower stretch only. The upper stretch check is still necessary.

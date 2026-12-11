# Multivariable Calculus Reference

## Vectors
- |**v**| = √(v₁² + v₂² + v₃²), unit vector **u** = **v** / |**v**|
- Dot: **a**·**b** = a₁b₁ + a₂b₂ + a₃b₃ = |**a**||**b**| cos θ (zero ⇔ perpendicular)
- Projection of **b** onto **a**: (**a**·**b** / |**a**|²) **a**
- Cross: **a**×**b** = ⟨a₂b₃ − a₃b₂, a₃b₁ − a₁b₃, a₁b₂ − a₂b₁⟩, |**a**×**b**| = |**a**||**b**| sin θ = area of parallelogram
- Triple product: **a**·(**b**×**c**) = volume of parallelepiped

## Lines & Planes
- Line: **r**(t) = **r₀** + t**v**  (x = x₀ + at, y = y₀ + bt, z = z₀ + ct)
- Plane through (x₀, y₀, z₀) with normal ⟨a, b, c⟩: a(x − x₀) + b(y − y₀) + c(z − z₀) = 0
- Distance from point to plane ax + by + cz = d: |ax₁ + by₁ + cz₁ − d| / √(a² + b² + c²)

## Curves
- Velocity **r**′(t), speed |**r**′(t)|, arc length L = ∫ |**r**′(t)| dt
- Unit tangent **T** = **r**′/|**r**′|, curvature κ = |**r**′ × **r**″| / |**r**′|³

## Partial Derivatives
- Gradient ∇f = ⟨f_x, f_y, f_z⟩ points uphill; max rate of increase = |∇f|
- Directional derivative D_**u** f = ∇f · **u** (**u** a unit vector)
- Tangent plane: z − z₀ = f_x(x₀, y₀)(x − x₀) + f_y(x₀, y₀)(y − y₀)
- Chain rule: dz/dt = f_x dx/dt + f_y dy/dt
- Implicit: dy/dx = −F_x / F_y
- Clairaut: f_xy = f_yx when continuous

## Optimization
- Critical points: ∇f = **0**. Second derivative test with D = f_xx f_yy − (f_xy)²:
  D > 0, f_xx > 0 → min; D > 0, f_xx < 0 → max; D < 0 → saddle; D = 0 → inconclusive
- Lagrange multipliers: ∇f = λ∇g, g(x, y, z) = k (check every solution)

## Multiple Integrals
- Polar: x = r cos θ, y = r sin θ, dA = r dr dθ
- Cylindrical: dV = r dz dr dθ
- Spherical: x = ρ sin φ cos θ, y = ρ sin φ sin θ, z = ρ cos φ, dV = ρ² sin φ dρ dφ dθ
- Change of variables: dA = |∂(x, y)/∂(u, v)| du dv
- Mass m = ∬ ρ dA, center of mass x̄ = (1/m) ∬ xρ dA

## Vector Calculus
- Line integral: ∫_C f ds = ∫ f(**r**(t)) |**r**′(t)| dt;  ∫_C **F**·d**r** = ∫ **F**(**r**(t))·**r**′(t) dt
- Conservative: **F** = ∇f ⇔ curl **F** = **0** (simply connected); then ∫_C **F**·d**r** = f(end) − f(start)
- div **F** = ∇·**F** = P_x + Q_y + R_z;  curl **F** = ∇×**F**
- Green: ∮_C P dx + Q dy = ∬_D (Q_x − P_y) dA (C counterclockwise)
- Stokes: ∮_C **F**·d**r** = ∬_S (curl **F**)·d**S**
- Divergence: ∬_S **F**·d**S** = ∭_E div **F** dV (outward normal)
- Surface integral: ∬_S f dS = ∬_D f(**r**(u, v)) |**r**_u × **r**_v| du dv

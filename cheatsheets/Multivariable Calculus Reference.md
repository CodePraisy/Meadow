# Multivariable Calculus Reference

## Vectors
| | Formula |
|---|---|
| Length | $\lVert\mathbf{v}\rVert = \sqrt{v_1^2 + v_2^2 + v_3^2}$ |
| Unit vector | $\mathbf{u} = \dfrac{\mathbf{v}}{\lVert\mathbf{v}\rVert}$ |
| Dot product | $\mathbf{a}\cdot\mathbf{b} = a_1b_1 + a_2b_2 + a_3b_3 = \lVert\mathbf{a}\rVert\lVert\mathbf{b}\rVert\cos\theta$ |
| Angle | $\cos\theta = \dfrac{\mathbf{a}\cdot\mathbf{b}}{\lVert\mathbf{a}\rVert\lVert\mathbf{b}\rVert}$ |
| Projection of $\mathbf{b}$ onto $\mathbf{a}$ | $\operatorname{proj}_{\mathbf{a}}\mathbf{b} = \dfrac{\mathbf{a}\cdot\mathbf{b}}{\lVert\mathbf{a}\rVert^2}\,\mathbf{a}$ |
| Cross product | $\mathbf{a}\times\mathbf{b} = \begin{vmatrix}\mathbf{i} & \mathbf{j} & \mathbf{k}\\ a_1 & a_2 & a_3\\ b_1 & b_2 & b_3\end{vmatrix}$ |
| Parallelogram area | $\lVert\mathbf{a}\times\mathbf{b}\rVert = \lVert\mathbf{a}\rVert\lVert\mathbf{b}\rVert\sin\theta$ |
| Parallelepiped volume | $\lvert\mathbf{a}\cdot(\mathbf{b}\times\mathbf{c})\rvert$ |

- $\mathbf{a}\cdot\mathbf{b} = 0 \iff$ perpendicular; $\mathbf{a}\times\mathbf{b} = \mathbf{0} \iff$ parallel.

## Lines & Planes
| | Equation |
|---|---|
| Line through $P_0$ in direction $\mathbf{v}$ | $\mathbf{r}(t) = \mathbf{r}_0 + t\,\mathbf{v}$ |
| Symmetric form | $\dfrac{x - x_0}{a} = \dfrac{y - y_0}{b} = \dfrac{z - z_0}{c}$ |
| Plane with normal $\mathbf{n} = \langle a, b, c\rangle$ | $a(x - x_0) + b(y - y_0) + c(z - z_0) = 0$ |
| Point to plane $ax + by + cz = d$ | $D = \dfrac{\lvert ax_1 + by_1 + cz_1 - d\rvert}{\sqrt{a^2 + b^2 + c^2}}$ |

- Normal to the plane through $P, Q, R$: $\;\mathbf{n} = \overrightarrow{PQ}\times\overrightarrow{PR}$

## Curves
| | Formula |
|---|---|
| Velocity, speed | $\mathbf{v} = \mathbf{r}'(t)$, $\;\lVert\mathbf{r}'(t)\rVert$ |
| Arc length | $L = \displaystyle\int_a^b \lVert\mathbf{r}'(t)\rVert\,dt$ |
| Unit tangent | $\mathbf{T} = \dfrac{\mathbf{r}'}{\lVert\mathbf{r}'\rVert}$ |
| Curvature | $\kappa = \dfrac{\lVert\mathbf{r}'\times\mathbf{r}''\rVert}{\lVert\mathbf{r}'\rVert^3}$ |

## Partial Derivatives
| | Formula |
|---|---|
| Gradient | $\nabla f = \langle f_x, f_y, f_z\rangle$ (points uphill, $\perp$ level curves) |
| Directional derivative | $D_{\mathbf{u}}f = \nabla f\cdot\mathbf{u}$, $\;\lVert\mathbf{u}\rVert = 1$ |
| Max rate of change | $\lVert\nabla f\rVert$, in the direction of $\nabla f$ |
| Tangent plane | $z - z_0 = f_x(x_0, y_0)(x - x_0) + f_y(x_0, y_0)(y - y_0)$ |
| Tangent plane to $F = k$ | $\nabla F(P_0)\cdot\langle x - x_0, y - y_0, z - z_0\rangle = 0$ |
| Chain rule | $\dfrac{dz}{dt} = f_x\dfrac{dx}{dt} + f_y\dfrac{dy}{dt}$ |
| Implicit | $\dfrac{dy}{dx} = -\dfrac{F_x}{F_y}$ |
| Linear approximation | $f(x, y) \approx f(a, b) + f_x\,\Delta x + f_y\,\Delta y$ |

- Clairaut: $f_{xy} = f_{yx}$ when both are continuous.

## Optimization
**Critical points:** solve $\nabla f = \mathbf{0}$, then use $D = f_{xx}f_{yy} - f_{xy}^2$:

| $D$ | $f_{xx}$ | Result |
|---|---|---|
| $> 0$ | $> 0$ | local minimum |
| $> 0$ | $< 0$ | local maximum |
| $< 0$ | | saddle point |
| $= 0$ | | test fails |

**Lagrange multipliers** (extrema of $f$ on $g = k$): solve $\nabla f = \lambda\nabla g$ with $g(x, y, z) = k$, then compare $f$ at every solution.

**Closed, bounded region:** check critical points inside and the maximum/minimum on the boundary.

## Multiple Integrals
| Coordinates | Substitution | Area / volume element |
|---|---|---|
| Polar | $x = r\cos\theta,\; y = r\sin\theta$ | $dA = r\,dr\,d\theta$ |
| Cylindrical | $x = r\cos\theta,\; y = r\sin\theta,\; z = z$ | $dV = r\,dz\,dr\,d\theta$ |
| Spherical | $x = \rho\sin\varphi\cos\theta,\; y = \rho\sin\varphi\sin\theta,\; z = \rho\cos\varphi$ | $dV = \rho^2\sin\varphi\,d\rho\,d\varphi\,d\theta$ |
| Change of variables | $x = x(u, v),\; y = y(u, v)$ | $dA = \left\lvert\dfrac{\partial(x, y)}{\partial(u, v)}\right\rvert du\,dv$ |

- Useful: $x^2 + y^2 = r^2$, $\;x^2 + y^2 + z^2 = \rho^2$.
- Mass $m = \iint_D \rho\,dA$; center of mass $\bar{x} = \dfrac{1}{m}\iint_D x\rho\,dA$, $\;\bar{y} = \dfrac{1}{m}\iint_D y\rho\,dA$.
- Surface area: $A = \iint_D \sqrt{1 + f_x^2 + f_y^2}\,dA$.

## Vector Fields
| | Formula |
|---|---|
| Divergence | $\nabla\cdot\mathbf{F} = P_x + Q_y + R_z$ |
| Curl | $\nabla\times\mathbf{F} = \langle R_y - Q_z,\; P_z - R_x,\; Q_x - P_y\rangle$ |
| Line integral (scalar) | $\displaystyle\int_C f\,ds = \int_a^b f(\mathbf{r}(t))\,\lVert\mathbf{r}'(t)\rVert\,dt$ |
| Work | $\displaystyle\int_C \mathbf{F}\cdot d\mathbf{r} = \int_a^b \mathbf{F}(\mathbf{r}(t))\cdot\mathbf{r}'(t)\,dt$ |
| Surface integral | $\displaystyle\iint_S f\,dS = \iint_D f(\mathbf{r}(u, v))\,\lVert\mathbf{r}_u\times\mathbf{r}_v\rVert\,dA$ |
| Flux | $\displaystyle\iint_S \mathbf{F}\cdot d\mathbf{S} = \iint_D \mathbf{F}\cdot(\mathbf{r}_u\times\mathbf{r}_v)\,dA$ |

**Conservative fields:** $\mathbf{F} = \nabla f \iff \nabla\times\mathbf{F} = \mathbf{0}$ (on a simply connected region). Then
$\displaystyle\int_C \mathbf{F}\cdot d\mathbf{r} = f(B) - f(A)$, and the integral around any closed loop is $0$.

## Big Theorems
| Theorem | Statement |
|---|---|
| Green | $\displaystyle\oint_C P\,dx + Q\,dy = \iint_D \left(Q_x - P_y\right) dA$ ($C$ counterclockwise) |
| Stokes | $\displaystyle\oint_C \mathbf{F}\cdot d\mathbf{r} = \iint_S (\nabla\times\mathbf{F})\cdot d\mathbf{S}$ |
| Divergence | $\displaystyle\iint_S \mathbf{F}\cdot d\mathbf{S} = \iiint_E \nabla\cdot\mathbf{F}\,dV$ (outward normal) |
| Fundamental theorem | $\displaystyle\int_C \nabla f\cdot d\mathbf{r} = f(\mathbf{r}(b)) - f(\mathbf{r}(a))$ |

- Area by Green: $A = \dfrac{1}{2}\displaystyle\oint_C x\,dy - y\,dx$.

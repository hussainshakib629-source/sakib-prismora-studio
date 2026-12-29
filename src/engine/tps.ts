// Thin-Plate Spline (TPS / RBF r^2 log r) 2D solver for silky OKLab mesh gradients

function tpsKernel(dx: number, dy: number): number {
  const r2 = dx * dx + dy * dy;
  return r2 < 1e-12 ? 0 : 0.5 * r2 * Math.log(r2);
}

function solveLinear(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let piv = col;
    let maxV = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(M[r][col]);
      if (v > maxV) { maxV = v; piv = r; }
    }
    if (maxV < 1e-12) continue;
    if (piv !== col) {
      const tmp = M[col]; M[col] = M[piv]; M[piv] = tmp;
    }
    const d = M[col][col];
    for (let c = col; c <= n; c++) M[col][c] /= d;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = M[r][col];
      for (let c = col; c <= n; c++) M[r][c] -= f * M[col][c];
    }
  }
  return M.map((row) => row[n]);
}

export interface TPSUniforms {
  coef: Float32Array;   // MAX 16 * 3
  affine: Float32Array; // 3 * 3 (const, dx, dy)
}

/**
 * Solves Thin-Plate Spline interpolation weights in OKLab space for WebGL2 uniforms.
 */
export function solveMeshTPS(
  pts: Array<[number, number]>,
  labs: Array<[number, number, number]>,
  smooth = 0.04
): TPSUniforms {
  const n = Math.min(pts.length, 16);
  const coef = new Float32Array(16 * 3);
  const affine = new Float32Array(9);
  if (n === 0) return { coef, affine };

  const sz = n + 3;
  const A: number[][] = Array.from({ length: sz }, () => new Array(sz).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      A[i][j] = i === j ? smooth : tpsKernel(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
    }
    A[i][n] = 1;
    A[i][n + 1] = pts[i][0];
    A[i][n + 2] = pts[i][1];
    A[n][i] = 1;
    A[n + 1][i] = pts[i][0];
    A[n + 2][i] = pts[i][1];
  }

  for (let ch = 0; ch < 3; ch++) {
    const rhs = new Array(sz).fill(0);
    for (let i = 0; i < n; i++) rhs[i] = labs[i][ch];
    const w = solveLinear(A, rhs);
    for (let i = 0; i < n; i++) coef[i * 3 + ch] = w[i];
    affine[0 * 3 + ch] = w[n];
    affine[1 * 3 + ch] = w[n + 1];
    affine[2 * 3 + ch] = w[n + 2];
  }
  return { coef, affine };
}

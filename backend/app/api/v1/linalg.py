from __future__ import annotations
from fastapi import Request
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, field_validator
import sympy as sp

router = APIRouter(prefix="/linalg", tags=["University Linear Algebra"])


class MatrixAnalyzeRequest(BaseModel, extra="forbid", allow_inf_nan=False):
    rows: list[list[float]] = Field(
        min_length=2, max_length=3,
        description="2x2 or 3x3 numeric matrix rows",
        examples=[[[2, 1, 0], [0, 1, -1], [0, 0, 3]]],
    )


    @field_validator("rows")
    @classmethod
    def validate_rows(cls, rows):
        if any(len(row) != len(rows) or any(abs(v) > 1e6 for v in row) for row in rows):
            raise ValueError("Expected a bounded square matrix")
        return rows


class EigenItem(BaseModel):
    value_latex: str
    multiplicity: int
    is_real: bool
    value_float: float | None = None
    geometric_multiplicity: int = 1
    eigenvector_float: list[float] | None = None


class MatrixAnalyzeResponse(BaseModel):
    size: int
    matrix_latex: str
    determinant_latex: str
    determinant_float: float
    trace_latex: str
    rank: int
    is_invertible: bool
    inverse_latex: str | None = None
    rref_latex: str
    charpoly_latex: str
    eigenvalues: list[EigenItem]


@router.post("/analyze", response_model=MatrixAnalyzeResponse)
async def analyze_matrix(payload: MatrixAnalyzeRequest, request: Request) -> MatrixAnalyzeResponse:
    return await request.app.state.workers.run("matrix", payload, request)


def _analyze_matrix(payload: MatrixAnalyzeRequest) -> MatrixAnalyzeResponse:
    """Compute exact symbolic matrix invariants, RREF, inverse, and eigen-decomposition."""
    n = len(payload.rows)
    if n not in (2, 3) or any(len(r) != n for r in payload.rows):
        raise HTTPException(status_code=400, detail="Matrix must be square of dimension 2x2 or 3x3.")

    exact_rows = [[sp.nsimplify(val, rational=True) for val in row] for row in payload.rows]
    mat = sp.Matrix(exact_rows)

    det_sym = sp.simplify(mat.det())
    trace_sym = sp.simplify(mat.trace())
    rank_val = int(mat.rank())
    is_inv = bool(det_sym != 0)

    inverse_ltx: str | None = None
    if is_inv:
        inverse_ltx = sp.latex(sp.simplify(mat.inv()))

    rref_mat, _ = mat.rref()
    lam = sp.Symbol("lambda")
    charpoly_expr = sp.expand(mat.charpoly(lam).as_expr())

    eigen_items: list[EigenItem] = []
    for eig_val, mult, vec_list in mat.eigenvects():
        eig_simp = sp.simplify(eig_val)
        is_real = bool(eig_simp.is_real)
        val_flt = float(eig_simp.evalf()) if is_real else None

        vec_flt: list[float] | None = None
        if is_real and vec_list:
            v_num = [float(comp.evalf()) for comp in vec_list[0]]
            norm = sum(c * c for c in v_num) ** 0.5
            if norm > 1e-9:
                vec_flt = [round(c / norm, 5) for c in v_num]

        eigen_items.append(
            EigenItem(
                value_latex=sp.latex(eig_simp),
                multiplicity=int(mult),
                is_real=is_real,
                value_float=val_flt,
                eigenvector_float=vec_flt,
                geometric_multiplicity=len(vec_list),
            )
        )

    return MatrixAnalyzeResponse(
        size=n,
        matrix_latex=sp.latex(mat),
        determinant_latex=sp.latex(det_sym),
        determinant_float=float(det_sym.evalf()),
        trace_latex=sp.latex(trace_sym),
        rank=rank_val,
        is_invertible=is_inv,
        inverse_latex=inverse_ltx,
        rref_latex=sp.latex(rref_mat),
        charpoly_latex=sp.latex(charpoly_expr),
        eigenvalues=eigen_items,
    )

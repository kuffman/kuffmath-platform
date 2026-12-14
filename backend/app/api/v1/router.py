from __future__ import annotations
from fastapi import APIRouter
from app.api.v1.verify import router as verify_router
from app.api.v1.generate import router as generate_router
from app.api.v1.linalg import router as linalg_router
from app.api.v1.multivar import router as multivar_router
from app.api.v1.ode import router as ode_router
from app.api.v1.fourier import router as fourier_router
from app.api.v1.complex_analysis import router as complex_router
from app.api.v1.mechanics import router as mechanics_router
from app.api.v1.solve import router as solve_router

api_router = APIRouter()
api_router.include_router(verify_router)
api_router.include_router(generate_router)
api_router.include_router(linalg_router)
api_router.include_router(multivar_router)
api_router.include_router(ode_router)
api_router.include_router(fourier_router, prefix="/fourier", tags=["fourier"])
api_router.include_router(complex_router, prefix="/complex", tags=["complex"])
api_router.include_router(mechanics_router)
api_router.include_router(solve_router)

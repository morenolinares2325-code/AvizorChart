from fastapi import APIRouter

router = APIRouter(prefix="/api/indicators", tags=["Indicadores"])

GROUPS = [
    {"id": "trend", "label": "Tendencia"},
    {"id": "osc", "label": "Osciladores e Impulso"},
    {"id": "vol", "label": "Volatilidad y Estadísticos"},
    {"id": "flow", "label": "Volumen y Flujo de Dinero"},
    {"id": "sr", "label": "Soporte / Resistencia y Patrones"},
    {"id": "builder", "label": "Custom / Builder de Pine"},
]


@router.get("/catalog")
def indicator_catalog():
    """El cálculo vive en el cliente (lightweight-charts). El menú no bloquea: solo se dibujan los IDs activos."""
    return {
        "engine": "lightweight-charts",
        "compute": "client",
        "groups": GROUPS,
    }

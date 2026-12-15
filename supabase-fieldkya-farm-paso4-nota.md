# FieldKYA Farm — Paso 4

Corre en Supabase SQL Editor:

`supabase-fieldkya-farm-paso4-insumos-cantidad.sql`

Agrega:
- `fieldkya_farm_supplies.price_package_qty` — cantidad del empaque (ej. 25 kg)
- `fieldkya_farm_activity_costs.quantity` — cantidad usada (para prorratear: precio ÷ empaque × usada)

La UI de Inteligencia (gráficas, CSV, PDF) no requiere SQL extra; usa Pasos 1–3 + este Paso 4 para costos de insumos correctos.

Requisitos: Pasos 1–3 ya corridos.

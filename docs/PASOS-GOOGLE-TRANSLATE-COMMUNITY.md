# Traducir en Community PRO (bajo demanda)

Botón **Traducir** en posts/comentarios. No autotraduce el muro.

## Netlify saturado → sin llave nueva

El paquete de env de Netlify ya está cerca del tope (~4 KB).  
**No hace falta** añadir `GOOGLE_TRANSLATE_API_KEY`.

La función `/api/community-translate` usa **`OPENAI_API_KEY`**, que **ya está** en Netlify (Chat / admin / OCR).

### Qué tienes que hacer tú

1. **Deploy** del sitio (para subir la función nueva).
2. Nada más de variables, si `OPENAI_API_KEY` ya existe en Production.
3. Probar: abrir un post → **Traducir**.

## Opcional (si algún día cabe otra variable)

- `GOOGLE_TRANSLATE_API_KEY` — solo si hay espacio y quieres Google NMT.
- La función prioriza **OpenAI**; Google queda de respaldo si OpenAI no está.

## Maps ≠ Translate

La llave de **Google Maps** del front **no** se mete en Netlify para esto (y no hace falta): evitaríamos otra variable y no conviene mezclar Maps con Translate en el servidor.

## Coste

- Se cobra solo lo que el usuario pide traducir (llamada a OpenAI `gpt-4o-mini`).
- Muy barato frente a traducir todo el muro en automático.

## Contador en Admin

1. Ejecuta en Supabase SQL Editor: `supabase-community-translate-usage.sql`
2. En el panel admin verás el recuadro **Community PRO · traducciones**:
   - **Este mes** (calendario)
   - **Últimos 30 días**
   - **Acumulado**
3. Solo cuentan llamadas reales a la API (no la caché del botón).

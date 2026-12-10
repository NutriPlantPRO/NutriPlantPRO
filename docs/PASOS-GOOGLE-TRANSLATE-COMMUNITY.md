# Pasos: Google Translate (Community PRO)

Traducción **bajo demanda**: el usuario pulsa «Traducir» en un post o comentario.  
No se autotraduce el muro. No pegues la llave en el chat ni en el repo.

## 1) Google Cloud

1. Entra a [Google Cloud Console](https://console.cloud.google.com/).
2. Elige el proyecto donde ya tienes facturación (puede ser el de Maps).
3. **APIs y servicios → Biblioteca** → busca **Cloud Translation API** → **Habilitar**.
4. **APIs y servicios → Credenciales** → **Crear credenciales → Clave de API**.
5. (Recomendado) Edita la clave → **Restringir clave**:
   - Restricción de API: solo **Cloud Translation API**.
   - No hace falta restricción HTTP referrer (la llama Netlify Functions, no el navegador).
6. Copia la clave. **No la compartas en WhatsApp/chat del agente.**

## 2) Netlify (variable de entorno)

1. Netlify → tu sitio → **Site configuration → Environment variables**.
2. Añade:
   - **Key:** `GOOGLE_TRANSLATE_API_KEY`
   - **Value:** la clave que copiaste
3. Scope: Production (y Preview si pruebas deploys de rama).
4. **Trigger deploy** (o redeploy) para que la función la vea.

## 3) Comprobar

1. Abre Community PRO (overlay o `/community/p/…`).
2. Pulsa **Traducir** en un post o comentario.
3. Debe aparecer el texto en el idioma de la app (`es` / `en`).
4. Si sale “Traducción no configurada”, falta la variable o el redeploy.

## Coste (orden de magnitud)

- ~500 000 caracteres/mes gratis; luego ~US$20 / millón (NMT).
- Solo se cobra lo que el usuario pide traducir (y lo que Google procesa en esa llamada).

## Nota Maps vs Translate

La API key de **Maps** no sirve sola: hay que **habilitar Cloud Translation API** (y preferible una clave restringida solo a Translate).

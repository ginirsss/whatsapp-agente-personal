# Agente WhatsApp — Fase 0-1

Webhook que recibe mensajes de WhatsApp y responde usando Claude. Todavía sin
memoria, calendario ni tareas (eso es la Fase 2 en adelante del plan técnico).

Ya probado localmente en modo simulado (sin credenciales reales): la
verificación del webhook, la recepción de un mensaje y la respuesta funcionan
correctamente.

## Hosting recomendado: Render (gratis)

Para esta etapa de desarrollo, **Render** es la mejor opción gratuita:

- Tier gratuito real, sin pedir tarjeta de crédito.
- Deploy directo desde GitHub, con HTTPS automático (obligatorio para el
  webhook de Meta).
- Limitación: el servicio gratuito "duerme" tras 15 min sin uso y tarda
  ~1 min en despertar. Para probar el bot a mano esto no es problema; para
  que los recordatorios disparen aunque nadie esté chateando, más adelante
  conviene una de estas dos rutas:
  - Pagar el plan de Render que no duerme (~USD 7/mes), o
  - Migrar a una VM **Oracle Cloud Always Free** (siempre gratis, siempre
    encendida, pero hay que configurar el servidor a mano).

Alternativas descartadas por ahora: Railway y Fly.io ya no ofrecen un tier
gratis real en 2026 (pasaron a crédito de prueba / uso pagado).

## Cómo probarlo en tu máquina

```bash
npm install
cp .env.example .env
# completa .env con tus credenciales (ver abajo)
npm start
```

Sin ninguna credencial configurada, el servidor igual levanta en modo
prueba: te dice por consola qué le respondería Claude y qué mensaje de
WhatsApp habría mandado, sin llamar a ninguna API real. Así puedes probar
la lógica antes de tener las cuentas listas.

Para simular un mensaje entrante sin usar WhatsApp real:

```bash
curl -X POST http://localhost:3000/webhook \
  -H "Content-Type: application/json" \
  -d '{"entry":[{"changes":[{"value":{"messages":[{"from":"56912345678","type":"text","text":{"body":"hola"}}]}}]}]}'
```

## Credenciales que necesitas conseguir (fuera de este proyecto)

1. **Cuenta Meta Business + WhatsApp Cloud API**: en
   [developers.facebook.com](https://developers.facebook.com), crear una app
   tipo "Business", agregar el producto WhatsApp, y ahí sacas
   `WHATSAPP_TOKEN` y `WHATSAPP_PHONE_NUMBER_ID`.
2. **ANTHROPIC_API_KEY**: se genera en la consola de Claude
   ([console.anthropic.com](https://console.anthropic.com)).
3. **WEBHOOK_VERIFY_TOKEN**: te lo inventas tú (cualquier palabra), y la
   pones igual en el panel de Meta cuando configures la URL del webhook.

## Probar con WhatsApp real antes de desplegar

Mientras no tengas el server en Render, podés exponer tu máquina local con
un túnel (por ejemplo `ngrok http 3000` o `cloudflared tunnel --url
http://localhost:3000`) y usar esa URL pública como webhook en el panel de
Meta. Así probás con tu WhatsApp real sin desplegar todavía.

## Desplegar en Render

1. Subir esta carpeta a un repo de GitHub (el `.gitignore` ya excluye
   `node_modules` y `.env`).
2. En Render: "New Web Service" → conectar el repo → build command
   `npm install`, start command `npm start`.
3. Cargar las variables de entorno (`WHATSAPP_TOKEN`,
   `WHATSAPP_PHONE_NUMBER_ID`, `WEBHOOK_VERIFY_TOKEN`, `ANTHROPIC_API_KEY`)
   en la sección "Environment" de Render.
4. Usar la URL que te da Render (`https://tu-app.onrender.com/webhook`) como
   webhook en el panel de Meta.

## Próximo paso

Una vez que esto responda por WhatsApp real, seguimos con la Fase 1
completa (memoria básica en Postgres) y después Fase 2 (calendario y
tareas), según el plan técnico.

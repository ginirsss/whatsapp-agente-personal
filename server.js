// Fase 0-1 del plan: recibe mensajes de WhatsApp, le pregunta a Claude, responde.
// Todavia SIN memoria, calendario ni tareas -- eso viene en las siguientes fases.

require("dotenv").config();
const express = require("express");
const Anthropic = require("@anthropic-ai/sdk");

const app = express();
app.use(express.json());

const {
  WHATSAPP_TOKEN,
  WHATSAPP_PHONE_NUMBER_ID,
  WEBHOOK_VERIFY_TOKEN,
  ANTHROPIC_API_KEY,
  PORT = 3000,
} = process.env;

// Modo desarrollo: si falta alguna credencial de WhatsApp o de Claude, el server
// igual levanta y responde, pero avisa por consola en vez de fallar. Asi se puede
// probar el flujo completo antes de tener todas las cuentas creadas.
const WHATSAPP_READY = Boolean(WHATSAPP_TOKEN && WHATSAPP_PHONE_NUMBER_ID);
const CLAUDE_READY = Boolean(ANTHROPIC_API_KEY);

const anthropic = CLAUDE_READY ? new Anthropic({ apiKey: ANTHROPIC_API_KEY }) : null;

// ---------- 1. Verificacion del webhook (Meta la llama una vez al configurar) ----------
app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === WEBHOOK_VERIFY_TOKEN) {
    console.log("[webhook] verificacion OK");
    return res.status(200).send(challenge);
  }
  console.warn("[webhook] verificacion RECHAZADA (revisa WEBHOOK_VERIFY_TOKEN)");
  return res.sendStatus(403);
});

// ---------- 2. Recepcion de mensajes entrantes ----------
app.post("/webhook", async (req, res) => {
  // Respondemos 200 de inmediato: Meta reintenta si no contesta rapido.
  res.sendStatus(200);

  const message = extractMessage(req.body);
  if (!message) {
    console.log("[webhook] evento sin mensaje de texto (ignorado)", JSON.stringify(req.body));
    return;
  }

  const { from, text } = message;
  console.log(`[in] ${from}: ${text}`);

  try {
    const reply = await askClaude(text);
    console.log(`[out] -> ${from}: ${reply}`);
    await sendWhatsAppMessage(from, reply);
  } catch (err) {
    console.error("[error] procesando mensaje:", err.message);
  }
});

// Saca el numero y el texto del payload (bastante anidado) que manda Meta.
function extractMessage(body) {
  try {
    const value = body.entry?.[0]?.changes?.[0]?.value;
    const msg = value?.messages?.[0];
    if (!msg || msg.type !== "text") return null;
    return { from: msg.from, text: msg.text.body };
  } catch {
    return null;
  }
}

async function askClaude(userText) {
  if (!CLAUDE_READY) {
    return `[modo prueba, sin ANTHROPIC_API_KEY] recibi: "${userText}"`;
  }
  const response = await anthropic.messages.create({
    model: "claude-sonnet-5",
    max_tokens: 300,
    system:
      "Sos un asistente personal por WhatsApp. Respondes corto, directo y en español. " +
      "Por ahora todavia no tenes memoria, calendario ni tareas conectadas -- eso llega en la siguiente fase.",
    messages: [{ role: "user", content: userText }],
  });
  return response.content[0].text.trim();
}

async function sendWhatsAppMessage(to, text) {
  if (!WHATSAPP_READY) {
    console.log(`[modo prueba, sin credenciales de WhatsApp] no se envio, solo se simula: "${text}"`);
    return;
  }
  const url = `https://graph.facebook.com/v20.0/${WHATSAPP_PHONE_NUMBER_ID}/messages`;
  const resp = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${WHATSAPP_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      text: { body: text },
    }),
  });
  if (!resp.ok) {
    const errBody = await resp.text();
    throw new Error(`WhatsApp API respondio ${resp.status}: ${errBody}`);
  }
}

app.get("/health", (req, res) => {
  res.json({ ok: true, whatsapp_ready: WHATSAPP_READY, claude_ready: CLAUDE_READY });
});

app.listen(PORT, () => {
  console.log(`Servidor escuchando en puerto ${PORT}`);
  console.log(`WhatsApp listo: ${WHATSAPP_READY} | Claude listo: ${CLAUDE_READY}`);
});

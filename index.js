
const Groq = require("groq-sdk");
const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason
} = require("@whiskeysockets/baileys");
const pino = require("pino");
const http = require("http");

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY
});

const PORT = process.env.PORT || 3000;

http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("Baban AI is running!");
}).listen(PORT, "0.0.0.0", () => {
  console.log("Baban AI server running on port " + PORT);
});

async function startBot() {
  const { state, saveCreds } =
    await useMultiFileAuthState("auth_info");

  const sock = makeWASocket({
    auth: state,
    logger: pino({ level: "silent" }),
    browser: ["Baban AI", "Chrome", "1.0.0"]
  });

  sock.ev.on("creds.update", saveCreds);

  if (!state.creds.registered) {
    const phoneNumber = process.env.PHONE_NUMBER?.replace(/\D/g, "");

    if (!phoneNumber) {
      console.log("PHONE_NUMBER variable is missing.");
      return;
    }

    try {
      const code = await sock.requestPairingCode(phoneNumber);
      console.log("WHATSAPP PAIRING CODE:", code);
    } catch (error) {
      console.error("Pairing error:", error.message);
    }
  }

  sock.ev.on("connection.update", ({ connection, lastDisconnect }) => {
    if (connection === "open") {
      console.log("Baban AI WhatsApp Connected!");
    }

    if (connection === "close") {
      const statusCode =
        lastDisconnect?.error?.output?.statusCode;

      if (statusCode !== DisconnectReason.loggedOut) {
        console.log("Connection closed. Restarting...");
        setTimeout(() => startBot().catch(console.error), 5000);
      } else {
        console.log("WhatsApp logged out. Reconnect required.");
      }
    }
  });

  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return;

    for (const msg of messages) {
      if (!msg.message || msg.key.fromMe) continue;

      const jid = msg.key.remoteJid;
      if (!jid || jid.endsWith("@g.us")) continue;

      const text =
        msg.message.conversation ||
        msg.message.extendedTextMessage?.text;

      if (!text) continue;

      try {
        const response = await groq.chat.completions.create({
          model: "openai/gpt-oss-120b",
          messages: [
            {
              role: "system",
              content: "তোমার নাম Baban AI। তুমি বন্ধুসুলভভাবে বাংলায় উত্তর দেবে।"
            },
            { role: "user", content: text }
          ]
        });

        const answer =
          response.choices[0].message.content ||
          "দুঃখিত, উত্তর তৈরি করতে পারলাম না।";

        await sock.sendMessage(jid, { text: answer });
      } catch (error) {
        console.error("AI Error:", error.message);
        await sock.sendMessage(jid, {
          text: "দুঃখিত, একটু সমস্যা হচ্ছে। পরে চেষ্টা করো।"
        });
      }
    }
  });
}

startBot().catch(console.error);

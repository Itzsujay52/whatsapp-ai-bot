
const Groq = require("groq-sdk");

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY
});

const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const API = `https://api.telegram.org/bot${TOKEN}`;
let offset = 0;

const memories = new Map();

async function sendMessage(chatId, text) {
  await fetch(`${API}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: String(text).slice(0, 4000)
    })
  });
}

async function getVoiceText(fileId) {
  const response = await fetch(
    `${API}/getFile?file_id=${fileId}`
  );
  const data = await response.json();

  if (!data.ok) throw new Error("Telegram file error");

  const fileUrl =
    `https://api.telegram.org/file/bot${TOKEN}/${data.result.file_path}`;

  const audioResponse = await fetch(fileUrl);
  if (!audioResponse.ok) throw new Error("Audio download failed");

  const audioBuffer = await audioResponse.arrayBuffer();

  const form = new FormData();
  form.append(
    "file",
    new Blob([audioBuffer], { type: "audio/ogg" }),
    "voice.ogg"
  );
  form.append("model", "whisper-large-v3-turbo");
  form.append("language", "bn");

  const result = await fetch(
    "https://api.groq.com/openai/v1/audio/transcriptions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`
      },
      body: form
    }
  );

  if (!result.ok) throw new Error("Voice transcription failed");

  const transcription = await result.json();
  return transcription.text;
}

async function startBot() {
  console.log("Baban AI Voice Support Started!");

  while (true) {
    try {
      const response = await fetch(
        `${API}/getUpdates?timeout=30&offset=${offset}`
      );
      const data = await response.json();

      if (!data.ok) {
        await new Promise(r => setTimeout(r, 5000));
        continue;
      }

      for (const update of data.result) {
        offset = update.update_id + 1;

        const msg = update.message;
        if (!msg) continue;

        const chatId = msg.chat.id;

        if (msg.text === "/start") {
          await sendMessage(
            chatId,
            "হ্যালো! 🤖 আমি Baban AI।\nআমাকে লেখা বা Voice Message পাঠাতে পারো!"
          );
          continue;
        }

        if (msg.text === "/clear") {
          memories.delete(chatId);
          await sendMessage(chatId, "এই চ্যাটের Memory পরিষ্কার করা হয়েছে।");
          continue;
        }

        if (msg.text === "/help") {
          await sendMessage(
            chatId,
            "লেখা বা Voice Message পাঠাও।\n/clear - Memory পরিষ্কার করবে।"
          );
          continue;
        }

        let userText = msg.text || "";

        if (msg.voice) {
          await sendMessage(chatId, "🎧 তোমার Voice Message শুনছি...");
          try {
            userText = await getVoiceText(msg.voice.file_id);
          } catch (error) {
            console.error("Voice Error:", error.message);
            await sendMessage(chatId, "Voice বুঝতে সমস্যা হয়েছে। আবার পাঠাও।");
            continue;
          }
        }

        if (!userText.trim()) continue;

        if (!memories.has(chatId)) {
          memories.set(chatId, []);
        }

        const history = memories.get(chatId);

        try {
          const result = await groq.chat.completions.create({
            model: "openai/gpt-oss-120b",
            messages: [
              {
                role: "system",
                content: "তোমার নাম Baban AI। তুমি বন্ধুত্বপূর্ণ ও সহায়ক AI। সহজ সুন্দর বাংলায় উত্তর দেবে। আগের কথার প্রসঙ্গ মনে রাখবে।"
              },
              ...history,
              { role: "user", content: userText }
            ]
          });

          const answer =
            result.choices[0].message.content ||
            "দুঃখিত, উত্তর দিতে পারলাম না।";

          history.push(
            { role: "user", content: userText },
            { role: "assistant", content: answer }
          );

          if (history.length > 10) {
            history.splice(0, history.length - 10);
          }

          await sendMessage(chatId, answer);

        } catch (error) {
          console.error("AI Error:", error.message);
          await sendMessage(chatId, "একটু সমস্যা হচ্ছে, আবার চেষ্টা করো।");
        }
      }
    } catch (error) {
      console.error("Telegram Error:", error.message);
      await new Promise(r => setTimeout(r, 5000));
    }
  }
}

if (!TOKEN || !process.env.GROQ_API_KEY) {
  console.error("Required environment variable missing!");
  process.exit(1);
}

startBot();

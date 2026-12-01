const Groq = require("groq-sdk");

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY
});

const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const API = `https://api.telegram.org/bot${TOKEN}`;

let offset = 0;

async function sendMessage(chatId, text) {
  await fetch(`${API}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: text.slice(0, 4000)
    })
  });
}

async function startBot() {
  console.log("Baban AI Telegram Bot Started!");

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
        if (!msg || !msg.text) continue;

        const chatId = msg.chat.id;
        const text = msg.text;

        if (text === "/start") {
          await sendMessage(
            chatId,
            "হ্যালো! আমি Baban AI 🤖\nআমাকে যেকোনো প্রশ্ন করতে পারো।"
          );
          continue;
        }

        try {
          const result = await groq.chat.completions.create({
            model: "openai/gpt-oss-120b",
            messages: [
              {
                role: "system",
                content: "তোমার নাম Baban AI। তুমি বন্ধুত্বপূর্ণ, সহায়ক AI। সহজ ও সুন্দর বাংলায় উত্তর দেবে।"
              },
              {
                role: "user",
                content: text
              }
            ]
          });

          const answer =
            result.choices[0].message.content ||
            "দুঃখিত, উত্তর দিতে পারলাম না।";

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

if (!TOKEN) {
  console.error("TELEGRAM_BOT_TOKEN missing!");
  process.exit(1);
}

startBot();

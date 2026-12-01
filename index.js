const Groq = require("groq-sdk");

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY
});

const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const API = `https://api.telegram.org/bot${TOKEN}`;

let offset = 0;

// প্রতিটি চ্যাটের আলাদা Memory
const memories = new Map();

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
  console.log("Baban AI with Chat Memory Started!");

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
        const text = msg.text.trim();

        if (text === "/start") {
          await sendMessage(
            chatId,
            "হ্যালো! 🤖 আমি Baban AI।\nএখন থেকে আমাদের আগের কথার প্রসঙ্গও মনে রাখতে পারব।"
          );
          continue;
        }

        if (text === "/clear") {
          memories.delete(chatId);
          await sendMessage(chatId, "তোমার এই চ্যাটের Memory পরিষ্কার করা হয়েছে।");
          continue;
        }

        if (text === "/help") {
          await sendMessage(
            chatId,
            "আমাকে যেকোনো প্রশ্ন করতে পারো।\n\n/clear - আগের কথার Memory পরিষ্কার করবে।\n/help - সাহায্য"
          );
          continue;
        }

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
                content: "তোমার নাম Baban AI। তুমি বন্ধুত্বপূর্ণ, সহায়ক AI। সহজ ও সুন্দর বাংলায় উত্তর দেবে। আগের কথার প্রসঙ্গ মনে রেখে উত্তর দেবে।"
              },
              ...history,
              {
                role: "user",
                content: text
              }
            ]
          });

          const answer =
            result.choices[0].message.content ||
            "দুঃখিত, উত্তর দিতে পারলাম না।";

          history.push(
            { role: "user", content: text },
            { role: "assistant", content: answer }
          );

          // সর্বশেষ ১০টি মেসেজ রাখা হবে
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


const OpenAI = require("openai");

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

async function main() {
  try {
    const response = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "user",
          content: "Hello Baban AI!"
        }
      ]
    });

    console.log(response.choices[0].message.content);
  } catch (error) {
    console.error("Baban AI Error:", error.message);
  }
}

main();


const Groq = require("groq-sdk");

const client = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

async function main() {
  try {
    const response = await client.chat.completions.create({
      model: "openai/gpt-oss-120b",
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

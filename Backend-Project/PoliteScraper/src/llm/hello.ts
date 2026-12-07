import OPENAI from "openai"

const apiKey =process.env.OPENROUTER_API_KEY
const baseURL = process.env.LLM_BASE_URL
const model = process.env.LLM_MODEL

if(!apiKey || !baseURL ||!model ){
    throw new Error("Missing LLM Environment variable")
}
const client = new OPENAI({
    apiKey: apiKey,
    baseURL:baseURL
})

const response = await client.chat.completions.create({
    model:model,
    messages:[
        {
            role: "system",
            content:"Respond with exactly the word ready"
        },
        {
            role: "user",
            content: "Are you ready?"
        }
    ],
    temperature: 0
})


console.log(response.choices[0]?.message.content)

// console.log(JSON.stringify(response, null, 2));
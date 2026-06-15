import { GoogleGenerativeAI } from "@google/generative-ai";

const apiKey = process.env.GEMINI_API_KEY || '';
export const genAI = new GoogleGenerativeAI(apiKey);

const groqApiKey = process.env.GROG_API_KEY || process.env.GROQ_API_KEY || '';

// Ordered list of models to try (primary → fallbacks)
const MODEL_PRIORITY = [
  "gemini-2.5-flash",
  "gemini-2.0-flash",
];

/**
 * Helper for strict JSON response as per AGENTS.md mandates.
 * Includes automatic retry with exponential backoff and model fallback.
 */
export const getJsonModel = () => {
  return genAI.getGenerativeModel({
    model: MODEL_PRIORITY[0],
    generationConfig: {
      responseMimeType: "application/json",
    },
  });
};

async function generateWithGroq(prompt: string): Promise<string> {
  console.log("[AI Client] Using Groq API with llama-3.3-70b-versatile");
  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${groqApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
      response_format: {
        type: "json_object",
      },
      temperature: 0.1,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Groq API Error (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("No content returned from Groq model.");
  }
  return content;
}

/**
 * Generates content with automatic retry (exponential backoff) and
 * model fallback when the primary model is unavailable (503/429).
 * If a Groq API key is present in environment, it prioritizes Groq.
 */
export async function generateWithRetry(
  prompt: string,
  maxRetries = 2,
): Promise<string> {
  // If Groq key is present, try Groq first
  if (groqApiKey) {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await generateWithGroq(prompt);
      } catch (err: any) {
        console.warn(
          `[Groq] Attempt ${attempt + 1}/${maxRetries + 1} failed: ${err.message?.slice(0, 120)}`
        );
        if (attempt < maxRetries) {
          const delay = Math.pow(2, attempt) * 1000 + Math.random() * 500;
          console.log(`[Groq] Retrying in ${Math.round(delay)}ms...`);
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }
      }
    }
    console.warn("[AI Client] Groq failed. Falling back to Gemini...");
  }

  // Gemini Fallback / Primary
  for (const modelName of MODEL_PRIORITY) {
    const model = genAI.getGenerativeModel({
      model: modelName,
      generationConfig: {
        responseMimeType: "application/json",
      },
    });

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const result = await model.generateContent(prompt);
        return result.response.text();
      } catch (err: any) {
        const status = err?.status ?? err?.message?.match(/\[(\d{3})/)?.[1];
        const isRetryable = status == 503 || status == 429;

        console.warn(
          `[Gemini] Model ${modelName} attempt ${attempt + 1}/${maxRetries + 1} failed: ${err.message?.slice(0, 120)}`
        );

        if (isRetryable && attempt < maxRetries) {
          const delay = Math.pow(2, attempt) * 1005 + Math.random() * 500;
          console.log(`[Gemini] Retrying in ${Math.round(delay)}ms...`);
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }

        // If last attempt on this model and retryable, try next model
        if (isRetryable) {
          console.warn(`[Gemini] Exhausted retries for ${modelName}, trying next model...`);
          break;
        }

        // Non-retryable error (400, 404, etc.) — throw immediately
        throw err;
      }
    }
  }

  throw new Error(
    "[AI Client] All models (Groq and Gemini) and retries exhausted. The AI service is temporarily unavailable."
  );
}

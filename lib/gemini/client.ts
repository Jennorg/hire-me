import { GoogleGenerativeAI } from "@google/generative-ai";

const apiKey = process.env.GEMINI_API_KEY || '';

if (!apiKey) {
  console.warn('GEMINI_API_KEY is missing. Check your environment variables.');
}

export const genAI = new GoogleGenerativeAI(apiKey);

// Helper for strict JSON response as per mandates
export const getJsonModel = () => {
  return genAI.getGenerativeModel({
    model: "gemini-1.5-flash", // or preferred model
    generationConfig: {
      responseMimeType: "application/json",
    },
  });
};

import { genAI } from "@/lib/gemini/client";

export const embeddingService = {
  /**
   * Generates a 768-dimension vector embedding for the given text
   * using Google's text-embedding-004 model.
   */
  async generate(text: string): Promise<number[]> {
    try {
      if (!text || text.trim().length === 0) {
        throw new Error("Cannot generate embedding for empty text.");
      }

      // Max characters text-embedding-004 can take is roughly 10k tokens (around 30-40k chars).
      // Let's chunk or slice to protect against excessively large files.
      const slicedText = text.slice(0, 35000);

      const model = genAI.getGenerativeModel({ model: "gemini-embedding-2" });
      const result = await model.embedContent({
        content: { role: "user", parts: [{ text: slicedText }] },
        outputDimensionality: 768
      } as any);
      
      if (!result.embedding || !result.embedding.values) {
        throw new Error("Failed to retrieve embedding values from Gemini.");
      }

      return result.embedding.values;
    } catch (error) {
      console.error("Error in embeddingService.generate:", error);
      throw error;
    }
  }
};

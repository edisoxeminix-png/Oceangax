
import { GoogleGenAI, Type } from "@google/genai";

// Always use process.env.API_KEY directly for initialization
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export async function getOceanFact(score: number): Promise<{ fact: string; message: string }> {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `The player just finished a game of 'Eco-Diver' and collected ${score} pieces of trash for #TeamSeas. 
      Generate a short, encouraging message and one surprising ocean conservation fact.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            fact: { type: Type.STRING, description: 'A surprising fact about ocean pollution or #TeamSeas' },
            message: { type: Type.STRING, description: 'A short encouraging message for the player' }
          },
          required: ['fact', 'message']
        }
      }
    });

    const data = JSON.parse(response.text || '{}');
    return {
      fact: data.fact || "Every piece of trash removed helps save our oceans!",
      message: data.message || "Great job, Sea Guardian!"
    };
  } catch (error) {
    console.error("Gemini Error:", error);
    return {
      fact: "The ocean is home to millions of species that depend on clean water.",
      message: "Keep diving and keeping our seas clean!"
    };
  }
}

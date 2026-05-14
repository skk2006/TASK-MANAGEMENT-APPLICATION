import { GoogleGenAI } from "@google/genai";
import { Task } from "../types";

const apiKey = typeof process !== 'undefined' ? process.env.GEMINI_API_KEY : undefined;
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

export async function getTaskInsights(tasks: Task[]) {
  if (!ai) return "Stay focused and keep moving forward!";
  if (tasks.length === 0) return "You're all caught up! No tasks yet.";

  const taskData = tasks.map(t => ({
    title: t.title,
    status: t.status,
    priority: t.priority,
    description: t.description
  }));

  const prompt = `
    Based on the following list of tasks, provide a very concise (max 2 sentences) 
    and motivating summary or focus suggestion for the user. 
    Tasks: ${JSON.stringify(taskData)}
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
    });

    return response.text;
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Stay focused and keep moving forward!";
  }
}

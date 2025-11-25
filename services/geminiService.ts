import { GoogleGenAI } from "@google/genai";
import { LogEntry, Plant } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const analyzePlantHealth = async (plant: Plant, latestLog: LogEntry, imageBase64?: string) => {
  try {
    const prompt = `
      Você é um especialista botânico focado em cultivo indoor de cannabis medicinal.
      Analise os dados atuais desta planta e forneça um feedback curto e acionável.
      
      Dados da Planta:
      - Nome: ${plant.name}
      - Genética: ${plant.strain}
      - Idade: ${calculateDays(plant.startDate)} dias
      - Estágio Atual: ${latestLog.stage}
      
      Condições Ambientais Recentes:
      - Temperatura: ${latestLog.environment.temperature}°C
      - Umidade: ${latestLog.environment.humidity}%
      - pH (se disponível): ${latestLog.environment.ph || 'N/A'}
      - EC (se disponível): ${latestLog.environment.ec || 'N/A'}
      
      Notas do Cultivador: "${latestLog.notes}"

      ${imageBase64 ? "Uma imagem da planta foi fornecida. Analise-a visualmente em busca de sinais de deficiência, pragas ou estresse." : ""}

      Responda em formato JSON com a seguinte estrutura:
      {
        "status": "Saudável" | "Atenção" | "Crítico",
        "analysis": "Breve análise do estado (max 2 frases)",
        "recommendations": ["Recomendação 1", "Recomendação 2"]
      }
    `;

    const parts: any[] = [{ text: prompt }];

    if (imageBase64) {
      // Clean base64 string if it contains metadata header
      const base64Data = imageBase64.split(',')[1] || imageBase64;
      parts.push({
        inlineData: {
          mimeType: 'image/jpeg',
          data: base64Data
        }
      });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: { parts },
      config: {
        responseMimeType: 'application/json'
      }
    });

    return JSON.parse(response.text || '{}');
  } catch (error) {
    console.error("Erro ao consultar Gemini:", error);
    throw error;
  }
};

const calculateDays = (dateString: string) => {
  const start = new Date(dateString);
  const now = new Date();
  const diff = now.getTime() - start.getTime();
  return Math.floor(diff / (1000 * 3600 * 24));
};
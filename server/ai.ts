import { GoogleGenAI } from '@google/genai';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add your Gemini API key in Settings > Secrets to use live AI tools.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function runAiTask(params: {
  task:
    | 'assistant'
    | 'explain'
    | 'bugs'
    | 'refactor'
    | 'docs'
    | 'sql'
    | 'regex'
    | 'prompt'
    | 'compare';
  input: string;
  context?: string;
  systemInstruction?: string;
}): Promise<{ text: string; model: string; usageTokens?: number }> {
  const ai = getAiClient();
  const model = 'gemini-4-hydrogen';

  const systemPrompts: Record<string, string> = {
    assistant:
      'You are an expert senior software engineer inside Devlopers Library. Give concise, production-quality TypeScript/Python/system engineering solutions with clean code blocks.',
    explain:
      'Explain the provided code clearly: purpose, time/space complexity, key control flow, and potential edge cases.',
    bugs:
      'Audit the provided code for security issues, logic bugs, race conditions, and unhandled edge cases. Provide exact fixes.',
    refactor:
      'Refactor the provided code for readability, modularity, type safety, and performance while preserving behavior.',
    docs:
      'Generate clear, concise technical documentation (Markdown API reference / JSDoc / usage examples) for the provided code.',
    sql:
      'Convert the natural language request into clean, parameterized, production-grade SQL (PostgreSQL / SQLite compatible) with brief index recommendations.',
    regex:
      'Generate an accurate regular expression for the requirement, explain every token, and provide 3 matching and 2 non-matching test strings.',
    prompt:
      params.systemInstruction || 'You are a helpful, precise software engineering assistant.',
    compare:
      'Provide a structured engineering answer suitable for side-by-side prompt evaluation.',
  };

  const fullPrompt = params.context
    ? `${params.input}\n\nContext / Code:\n${params.context}`
    : params.input;

  const response = await ai.models.generateContent({
    model,
    contents: fullPrompt,
    config: {
      systemInstruction: systemPrompts[params.task] || systemPrompts.assistant,
    },
  });

  return {
    text: response.text ?? '',
    model,
    usageTokens: response.usageMetadata?.totalTokenCount,
  };
}

export async function countTokensServer(text: string): Promise<{ totalTokens: number; model: string }> {
  const ai = getAiClient();
  const model = 'gemini-4-hydrogen';
  const result = await ai.models.countTokens({
    model,
    contents: text,
  });
  return {
    totalTokens: result.totalTokens ?? 0,
    model,
  };
}

export async function generateEmbeddingServer(text: string): Promise<{ values: number[]; dimensions: number; model: string }> {
  const ai = getAiClient();
  const model = 'gemini-embedding-2';
  const result = await ai.models.embedContent({
    model,
    contents: text,
  });
  const values = result.embeddings?.[0]?.values ?? [];
  return {
    values,
    dimensions: values.length,
    model,
  };
}

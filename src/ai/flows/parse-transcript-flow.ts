'use server';

/**
 * @fileOverview Fluxo para processar texto extraído de PDFs de Histórico Escolar.
 * 
 * - parseTranscriptPdf: Converte texto bruto em objeto estruturado de Histórico.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { googleAI } from '@genkit-ai/google-genai';

const TranscriptTrajectorySchema = z.object({
  anoSerie: z.string(),
  anoCivil: z.string(),
  estabelecimento: z.string(),
  municipioUF: z.string(),
  resultado: z.string()
});

const TranscriptGradeSchema = z.object({
  disciplina: z.string(),
  notas: z.record(z.string().nullable()).describe("Objeto onde chaves são as séries (ex: '1º ANO') e valores são as médias (ex: '8,5')")
});

const ParsedTranscriptSchema = z.object({
  nome: z.string(),
  rm: z.string().optional(),
  data_nascimento: z.string(),
  cpf_aluno: z.string().optional(),
  filiacao_1: z.string().optional(),
  filiacao_2: z.string().optional(),
  trajectoryData: z.array(TranscriptTrajectorySchema),
  grades: z.array(TranscriptGradeSchema)
});

export type ParsedTranscript = z.infer<typeof ParsedTranscriptSchema>;

const prompt = ai.definePrompt({
  name: 'parseTranscriptPdf',
  input: { schema: z.object({ text: z.string() }) },
  output: { schema: ParsedTranscriptSchema },
  prompt: `Você é um assistente especializado em extrair dados estruturados de documentos escolares (Históricos Escolares).
  
Abaixo está o texto extraído de um PDF de Histórico Escolar. O documento contém:
1. Dados de identificação (Nome, RM, Data de Nascimento, CPF, Filiação).
2. Tabela de Trajetória (Unidade Escolar) com colunas: Ano/Série, Ano Civil, Estabelecimento, Município/UF, Resultado.
3. Matriz de Notas por Componente Curricular (Arte, Ciências, etc) para cada série (1º ao 9º ANO).

INSTRUÇÕES IMPORTANTES:
- Se o campo "RM" ou "Registro Acadêmico" não estiver explícito, deixe em branco.
- Extraia a trajetória escolar completa presente na tabela correspondente.
- Na matriz de notas, mapeie as médias finais de cada disciplina para a série correta.
- Unifique "Arte" e "Arte/Literatura" como apenas "Arte". Se houver notas separadas, use a de Arte.
- Retorne os dados em JSON seguindo rigorosamente o schema.

TEXTO EXTRAÍDO:
{{{text}}}
`,
});

export async function parseTranscriptPdf(input: { text: string }): Promise<ParsedTranscript> {
    const { output } = await prompt(input, { model: googleAI.model('gemini-2.5-flash') });
    return output!;
}

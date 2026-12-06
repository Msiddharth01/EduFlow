import { Response } from 'express';
import { prisma } from '../config/db.js';
import { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { queryOllama, getOllamaEmbedding, checkOllamaStatus, OLLAMA_BASE_URL } from '../services/ollamaService.js';
import { queryGeminiTutor } from '../services/geminiService.js';
import {
  AI_TUTOR_SYSTEM_PROMPT,
  buildTutorPrompt,
  synthesizePedagogicalAnswer,
  expandSearchTerms,
  TutorPassage,
} from '../services/tutorSynthesizer.js';

export { AI_TUTOR_SYSTEM_PROMPT };

const STOP_WORDS = new Set([
  'a', 'about', 'above', 'after', 'again', 'all', 'am', 'an', 'and', 'any', 'are', 'as', 'at',
  'be', 'been', 'being', 'below', 'both', 'by', 'can', 'could', 'did', 'do', 'does', 'doing',
  'down', 'during', 'each', 'explain', 'few', 'for', 'from', 'further', 'give', 'had', 'has',
  'have', 'having', 'he', 'her', 'here', 'hers', 'herself', 'him', 'himself', 'his', 'how',
  'i', 'if', 'in', 'into', 'is', 'it', 'its', 'itself', 'just', 'me', 'more', 'most', 'my',
  'myself', 'no', 'nor', 'not', 'of', 'off', 'on', 'once', 'only', 'or', 'other', 'ought',
  'our', 'ours', 'ourselves', 'out', 'over', 'own', 'pdf', 'document', 'file', 'material',
  'materials', 'notes', 'please', 'same', 'she', 'should', 'so', 'some', 'such', 'summary',
  'summarize', 'tell', 'than', 'that', 'the', 'their', 'theirs', 'them', 'themselves', 'then',
  'there', 'these', 'they', 'this', 'those', 'through', 'to', 'too', 'under', 'until', 'up',
  'very', 'was', 'we', 'were', 'what', 'when', 'where', 'which', 'while', 'who', 'whom',
  'why', 'will', 'with', 'would', 'you', 'your', 'yours', 'yourself', 'yourselves'
]);

export async function askTutor(req: AuthenticatedRequest, res: Response) {
  try {
    const courseId = req.params.courseId as string;
    const { question, materialId } = req.body;

    if (!question || !question.trim()) {
      return res.status(400).json({ error: 'Question is required.' });
    }

    // Verify course access
    const enrollment = await prisma.enrollment.findUnique({
      where: {
        userId_courseId: {
          userId: req.user!.id,
          courseId,
        },
      },
    });

    if (!enrollment && req.user!.role !== 'ADMIN') {
      console.warn(`[AITutor] Unauthorized query attempt by user ${req.user!.email} on course ${courseId}.`);
      return res.status(403).json({ error: 'You are not enrolled in this course.' });
    }

    console.log(`[AITutor] User ${req.user!.email} asked: "${question}" in course ${courseId}${materialId ? ` (material: ${materialId})` : ''}`);

    // Check if course has any materials
    const totalMaterials = await prisma.material.count({
      where: {
        courseId,
        ...(materialId ? { id: materialId } : {}),
      },
    });

    if (totalMaterials === 0) {
      console.warn(`[AITutor] No materials found for course ${courseId}.`);
      return res.json({
        answer: 'No materials have been uploaded to this course yet. Please ask your course professor to upload lecture notes or PDFs.',
        citations: [],
        ollamaActive: false,
      });
    }

    // Check total chunks available
    const totalChunks = await prisma.documentChunk.count({
      where: {
        material: {
          courseId,
          ...(materialId ? { id: materialId } : {}),
        },
      },
    });

    if (totalChunks === 0) {
      console.warn(`[AITutor] Materials exist but 0 document chunks are indexed for course ${courseId}.`);
      return res.json({
        answer: 'The uploaded course materials are still being processed or contain no extractable text. Please check the Materials tab.',
        citations: [],
        ollamaActive: false,
      });
    }

    // Extract tokens and meaningful keywords for retrieval and intent analysis
    const rawTokens = question.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
    const meaningfulKeywords = rawTokens.filter((token: string) => !STOP_WORDS.has(token) && token.length > 1);

    // 1. Try semantic pgvector search if embedding model is active
    let topPassages: TutorPassage[] = [];

    const queryVec = await getOllamaEmbedding(question.trim());
    if (queryVec && Array.isArray(queryVec) && queryVec.length === 768) {
      try {
        const vecStr = `[${queryVec.join(',')}]`;
        const vectorResults: any[] = await prisma.$queryRawUnsafe(
          `SELECT c.id, c."pageNumber", c.content, m.title as "materialTitle", m."fileName"
           FROM "DocumentChunk" c
           JOIN "Material" m ON c."materialId" = m.id
           WHERE m."courseId" = $1 ${materialId ? 'AND m.id = $3' : ''}
             AND c.embedding IS NOT NULL
           ORDER BY c.embedding <=> $2::vector ASC
           LIMIT 4`,
          courseId,
          vecStr,
          ...(materialId ? [materialId] : [])
        );

        if (vectorResults && vectorResults.length > 0) {
          topPassages = vectorResults.map((r) => ({
            materialTitle: r.materialTitle,
            fileName: r.fileName,
            pageNumber: r.pageNumber,
            content: r.content,
          }));
          console.log(`[AITutor] pgvector semantic search retrieved ${topPassages.length} passages.`);
        }
      } catch (vecErr: any) {
        console.warn(`[AITutor] pgvector query error: ${vecErr.message}. Falling back to lexical retrieval.`);
      }
    }

    // 2. Lexical / Keyword retrieval fallback (top-k = 4 for comprehensive multi-slide coverage)
    if (topPassages.length === 0) {
      const chunks = await prisma.documentChunk.findMany({
        where: {
          material: {
            courseId,
            ...(materialId ? { id: materialId } : {}),
          },
        },
        include: {
          material: {
            select: { id: true, title: true, fileName: true },
          },
        },
        orderBy: [
          { materialId: 'asc' },
          { chunkIndex: 'asc' },
        ],
        take: 60,
      });

      const searchTerms = expandSearchTerms(meaningfulKeywords);
      console.log(`[AITutor] Lexical query tokens: [${rawTokens.join(', ')}]. Expanded terms: [${searchTerms.join(', ')}]`);

      let scoredPassages: Array<TutorPassage & { score: number }> = [];

      if (searchTerms.length > 0) {
        scoredPassages = chunks.map((chunk) => {
          const lower = chunk.content.toLowerCase();
          const titleLower = chunk.material.title.toLowerCase();
          let score = 0;
          let matchedTerms = 0;

          searchTerms.forEach((term: string) => {
            if (lower.includes(term)) {
              matchedTerms++;
              const count = lower.split(term).length - 1;
              score += count * (term.length > 3 ? 5 : 3);
            }
            if (titleLower.includes(term)) {
              score += 4;
            }
          });

          // Significant boost for calculation / formula density
          if (
            lower.includes('formula') ||
            lower.includes('fpa=') ||
            lower.includes('fpa =') ||
            lower.includes('caf') ||
            lower.includes('ufp') ||
            lower.includes('calculation') ||
            lower.includes('calculate')
          ) {
            score += 20;
          }

          if (matchedTerms >= 2) {
            score *= (1 + matchedTerms * 0.45);
          }

          return {
            materialTitle: chunk.material.title,
            fileName: chunk.material.fileName,
            pageNumber: chunk.pageNumber,
            chunkIndex: chunk.chunkIndex,
            content: chunk.content,
            score: Math.round(score),
          };
        });

        scoredPassages.sort((a, b) => b.score - a.score);
        const topScored = scoredPassages.filter((s) => s.score > 0).slice(0, 4);

        if (topScored.length > 0) {
          topPassages = topScored;
          console.log(`[AITutor] Lexical search matched ${topPassages.length} passages (top score: ${topScored[0].score}).`);
        }
      }

      // If no keyword matches found, or question was an exploratory / overview query
      if (topPassages.length === 0) {
        console.log(`[AITutor] Overview or exploratory query. Returning primary introductory document chunks.`);
        const overviewChunks = chunks.slice(0, 4);
        topPassages = overviewChunks.map((c) => ({
          materialTitle: c.material.title,
          fileName: c.material.fileName,
          pageNumber: c.pageNumber,
          chunkIndex: c.chunkIndex,
          content: c.content,
          score: 1,
        }));
      }
    }

    // Prepare verified citations cleanly formatted as single-line references
    const citations = topPassages.map((p) => ({
      documentTitle: p.materialTitle,
      fileName: p.fileName,
      pageNumber: p.pageNumber,
      snippet: p.content.slice(0, 180).replace(/[\r\n]+/g, ' ').trim() + '...',
    }));

    // 3. Generate tutor answer via Google Gemini API (@google/genai)
    let aiAnswer: string | null = null;
    let isGeminiActive = false;
    let isOllamaActive = false;

    if (topPassages.length > 0) {
      try {
        aiAnswer = await queryGeminiTutor(question, topPassages);
        if (aiAnswer) {
          isGeminiActive = true;
          console.log(`[AITutor] Generated synthesis answer via Google Gemini API.`);
        }
      } catch (geminiErr: any) {
        console.warn(`[AITutor] Gemini generation failed: ${geminiErr?.message || geminiErr}`);
      }

      // Fallback to Ollama if Gemini is unavailable or unconfigured
      if (!aiAnswer) {
        const { prompt, systemPrompt } = buildTutorPrompt(question, topPassages);
        try {
          aiAnswer = await queryOllama(prompt, systemPrompt);
          if (aiAnswer) {
            isOllamaActive = true;
            console.log(`[AITutor] Generated synthesis answer via Ollama model.`);
          }
        } catch (ollamaErr: any) {
          console.warn(`[AITutor] Ollama query failed: ${ollamaErr.message}`);
        }
      }
    }

    // 4. Structured pedagogical synthesis when both external LLMs are offline or unconfigured
    if (!aiAnswer) {
      aiAnswer = synthesizePedagogicalAnswer(question, topPassages);
    }

    res.json({
      answer: aiAnswer,
      citations,
      geminiActive: isGeminiActive,
      ollamaActive: isOllamaActive,
    });
  } catch (error: any) {
    console.error('[AITutor] Tutor error:', error);
    res.status(500).json({ error: 'Failed to process AI Tutor query.' });
  }
}

import { generateDocumentSummary } from '../services/summarizerService.js';

export async function generateSummary(req: AuthenticatedRequest, res: Response) {
  try {
    const courseId = req.params.courseId as string;
    const { materialId, summaryType = 'detailed' } = req.body;

    // Verify access
    const enrollment = await prisma.enrollment.findUnique({
      where: {
        userId_courseId: {
          userId: req.user!.id,
          courseId,
        },
      },
    });

    if (!enrollment && req.user!.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Not enrolled in this course.' });
    }

    if (!materialId) {
      return res.status(400).json({ error: 'materialId is required.' });
    }

    const result = await generateDocumentSummary(materialId, summaryType);

    res.json({
      summary: result.summaryText,
      materialTitle: result.materialTitle,
      summaryType: result.summaryType,
      sourcePages: result.sourcePages,
      isCached: result.isCached,
      generatedAt: result.generatedAt,
    });
  } catch (error: any) {
    console.error('[Summarizer] Generate summary error:', error.message || error);
    res.status(400).json({ error: error.message || 'Failed to generate summary.' });
  }
}

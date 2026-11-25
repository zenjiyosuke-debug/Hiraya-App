import { GoogleGenAI, Type } from '@google/genai';
import {
  HttpError,
  verifyApprovedMemberProfile,
  type VerifiedMemberIdentity,
} from './authAndConfig.ts';

export interface ModerationResult {
  configured: boolean;
  decision: 'allow' | 'review' | 'block';
  blocked: boolean;
  confidence: number;
  reason: string;
}

const MODERATION_SYSTEM_INSTRUCTION = `You are the automated safety classifier for HIRAYA, a Filipino social and livestreaming community.
STRICT MODERATION POLICY:
1. ONLY block content containing nudity, pornography, explicit sexual acts, sexual solicitation, or child sexual exploitation.
2. Ordinary trashtalk, Tagalog/English profanity, mild insults, teasing, heated gaming banter, slang ("gago", "bobo", "tanga", "pakyu", "lodi", playful roasting), and casual adult conversation are EXPLICITLY ALLOWED and MUST receive decision = "allow" and blocked = false.
3. Return "review" ONLY if visual media is borderline/ambiguous suggestive attire that a human moderator should double-check.
4. Never block non-sexual text criticism, gaming trash talk, or emotional venting.
Respond strictly in JSON matching the requested schema.`;

export async function analyzeContentForModeration(
  identity: VerifiedMemberIdentity,
  body: {
    text?: unknown;
    imageBase64?: unknown;
    imageMimeType?: unknown;
    contextType?: unknown;
  }
): Promise<ModerationResult> {
  await verifyApprovedMemberProfile(identity);

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw new HttpError(
      503,
      'Gemini AI content moderation is not configured on the server.',
      ['GEMINI_API_KEY']
    );
  }

  const text = typeof body.text === 'string' ? body.text.trim().slice(0, 2000) : '';
  const imageBase64 =
    typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
  const imageMimeType =
    typeof body.imageMimeType === 'string' && body.imageMimeType.startsWith('image/')
      ? body.imageMimeType
      : 'image/jpeg';
  const contextType =
    typeof body.contextType === 'string' ? body.contextType.slice(0, 40) : 'post';

  if (!text && !imageBase64) {
    return {
      configured: true,
      decision: 'allow',
      blocked: false,
      confidence: 1,
      reason: 'No content supplied.',
    };
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });

  const parts: Array<
    | { text: string }
    | { inlineData: { mimeType: string; data: string } }
  > = [
    {
      text: `Context: ${contextType}\nSubmitted text: ${text || '(none)'}`,
    },
  ];

  if (imageBase64) {
    const cleanB64 = imageBase64.includes(',')
      ? imageBase64.split(',').slice(1).join(',')
      : imageBase64;
    parts.push({
      inlineData: {
        mimeType: imageMimeType,
        data: cleanB64,
      },
    });
  }

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: [{ role: 'user', parts }],
    config: {
      systemInstruction: MODERATION_SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          decision: {
            type: Type.STRING,
            enum: ['allow', 'review', 'block'],
          },
          blocked: {
            type: Type.BOOLEAN,
          },
          confidence: {
            type: Type.NUMBER,
          },
          reason: {
            type: Type.STRING,
          },
        },
        required: ['decision', 'blocked', 'confidence', 'reason'],
      },
    },
  });

  const rawJson = response.text?.trim() || '{}';
  try {
    const parsed = JSON.parse(rawJson) as Partial<ModerationResult>;
    const decision =
      parsed.decision === 'block' || parsed.decision === 'review'
        ? parsed.decision
        : 'allow';
    return {
      configured: true,
      decision,
      blocked: decision === 'block' || Boolean(parsed.blocked),
      confidence:
        typeof parsed.confidence === 'number'
          ? Math.max(0, Math.min(1, parsed.confidence))
          : 0.9,
      reason:
        typeof parsed.reason === 'string' && parsed.reason.trim()
          ? parsed.reason.trim()
          : 'Classified by HIRAYA policy filter.',
    };
  } catch {
    return {
      configured: true,
      decision: 'review',
      blocked: false,
      confidence: 0.5,
      reason: 'Ambiguous classifier output routed to human review.',
    };
  }
}

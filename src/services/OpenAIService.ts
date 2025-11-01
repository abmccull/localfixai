import OpenAI from 'openai';
import { config } from '../config';
import { logger } from '../utils/logger';

export interface ExtractedIntent {
  category?: string;
  zip?: string;
  urgency?: 'emergency' | 'standard';
  visitType?: 'OnSite' | 'Virtual';
  projectSummary?: string;
}

export class OpenAIService {
  private client: OpenAI;

  constructor() {
    this.client = new OpenAI({
      apiKey: config.openai.apiKey,
    });
  }

  /**
   * Extract category and ZIP from user's natural language input
   * This powers the ChatGPT integration for LocalFix.ai
   */
  async extractIntent(userMessage: string): Promise<ExtractedIntent> {
    try {
      const systemPrompt = `You are a helpful assistant for LocalFix.ai, a service that connects consumers with local home service professionals.

Your job is to extract structured information from the user's message:
1. Service category (plumbing, roofing, electrical, hvac, flooring)
2. ZIP code (5-digit US ZIP code)
3. Urgency level (emergency or standard)
4. Visit type preference (OnSite or Virtual)
5. Project summary (brief description of what they need)

Respond ONLY with valid JSON in this exact format:
{
  "category": "plumbing",
  "zip": "94107",
  "urgency": "emergency",
  "visitType": "OnSite",
  "projectSummary": "Brief description"
}

If you cannot determine a field with high confidence, omit it from the JSON.

Supported categories: plumbing, roofing, electrical, hvac, flooring

Examples:
- "I need a plumber in 94107" -> {"category": "plumbing", "zip": "94107"}
- "Emergency! My roof is leaking in Salt Lake City 84101" -> {"category": "roofing", "zip": "84101", "urgency": "emergency", "projectSummary": "Roof leaking"}
- "Looking for an electrician in 84103 to install a ceiling fan" -> {"category": "electrical", "zip": "84103", "visitType": "OnSite", "projectSummary": "Install ceiling fan"}`;

      const response = await this.client.chat.completions.create({
        model: config.openai.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage },
        ],
        temperature: 0.3,
        max_tokens: 200,
        response_format: { type: 'json_object' },
      });

      const content = response.choices[0]?.message?.content;

      if (!content) {
        throw new Error('No response from OpenAI');
      }

      const extracted: ExtractedIntent = JSON.parse(content);

      logger.info('Intent extracted successfully', {
        userMessage: userMessage.substring(0, 100),
        extracted,
      });

      return extracted;
    } catch (error) {
      logger.error('Error extracting intent from user message', {
        userMessage: userMessage.substring(0, 100),
        error,
      });
      throw error;
    }
  }

  /**
   * Generate a conversational response for the chat interface
   */
  async generateResponse(
    userMessage: string,
    context?: any
  ): Promise<string> {
    try {
      const systemPrompt = `You are a friendly assistant for LocalFix.ai, helping users find and book local home service professionals.

Be conversational, helpful, and concise. Guide users through:
1. Understanding their service need
2. Getting their ZIP code
3. Showing them qualified providers
4. Helping them schedule an appointment

Keep responses under 100 words. Be warm and professional.`;

      const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
        { role: 'system', content: systemPrompt },
      ];

      if (context) {
        messages.push({
          role: 'assistant',
          content: JSON.stringify(context),
        });
      }

      messages.push({ role: 'user', content: userMessage });

      const response = await this.client.chat.completions.create({
        model: config.openai.model,
        messages,
        temperature: 0.7,
        max_tokens: 150,
      });

      const reply = response.choices[0]?.message?.content || 'I apologize, I couldn\'t process that. Could you please rephrase?';

      return reply;
    } catch (error) {
      logger.error('Error generating response', { error });
      return 'I apologize, I\'m having trouble right now. Please try again in a moment.';
    }
  }

  /**
   * Classify the urgency of a service request
   */
  classifyUrgency(projectSummary: string): 'emergency' | 'standard' {
    const emergencyKeywords = [
      'emergency',
      'urgent',
      'asap',
      'immediately',
      'leak',
      'flood',
      'flooding',
      'burst',
      'no heat',
      'no water',
      'no power',
      'electrical fire',
      'gas leak',
      'smoke',
    ];

    const lowerSummary = projectSummary.toLowerCase();

    const isEmergency = emergencyKeywords.some((keyword) =>
      lowerSummary.includes(keyword)
    );

    return isEmergency ? 'emergency' : 'standard';
  }

  /**
   * Normalize category name (handle common variations)
   */
  normalizeCategory(category: string): string | null {
    const categoryMap: { [key: string]: string } = {
      plumber: 'plumbing',
      plumbing: 'plumbing',
      pipe: 'plumbing',
      drain: 'plumbing',

      roofer: 'roofing',
      roofing: 'roofing',
      roof: 'roofing',

      electrician: 'electrical',
      electrical: 'electrical',
      electric: 'electrical',
      wiring: 'electrical',

      hvac: 'hvac',
      heating: 'hvac',
      cooling: 'hvac',
      ac: 'hvac',
      'air conditioning': 'hvac',
      furnace: 'hvac',

      flooring: 'flooring',
      floor: 'flooring',
      carpet: 'flooring',
      tile: 'flooring',
      hardwood: 'flooring',
    };

    const normalized = categoryMap[category.toLowerCase().trim()];
    return normalized || null;
  }
}

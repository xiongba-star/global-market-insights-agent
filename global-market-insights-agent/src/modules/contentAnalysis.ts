import natural from 'natural';

/**
 * Analyze text content for business insights
 */
export const analyzeTextContent = async (text: string): Promise<any> => {
  try {
    // Sentiment analysis via keyword scoring
    const sentimentResult = analyzeSentiment(text);

    // Tokenization
    const tokenizer = new natural.WordTokenizer();
    const tokens = tokenizer.tokenize(text.toLowerCase()) || [];
    const stopWords = natural.stopwords;
    const filteredTokens = tokens.filter(token => stopWords ? !stopWords.includes(token) : true);

    // Frequency analysis
    const frequency: Record<string, number> = {};
    filteredTokens.forEach(token => {
      frequency[token] = (frequency[token] || 0) + 1;
    });

    // Topic detection
    const topics = detectTopics(text);

    // Readability score
    const readability = calculateReadability(text);

    // Entity extraction
    const entities = extractEntities(text);

    return {
      sentiment: {
        score: sentimentResult.score,
        comparative: sentimentResult.comparative,
        positive: sentimentResult.positive,
        negative: sentimentResult.negative
      },
      keywords: Object.entries(frequency)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 10)
        .map(([word, count]) => ({ word, count })),
      topics,
      readability,
      entities
    };
  } catch (error) {
    console.error('Text analysis failed:', error);
    return { sentiment: { score: 0, comparative: 0, positive: [], negative: [] }, keywords: [], topics: [], readability: 0, entities: [] };
  }
};

/**
 * Keyword-based sentiment analysis
 */
const analyzeSentiment = (text: string): { score: number; comparative: number; positive: string[]; negative: string[] } => {
  const positiveWords = ['good', 'great', 'excellent', 'amazing', 'wonderful', 'fantastic', 'positive', 'successful',
    'innovative', 'growth', 'profit', 'strong', 'leading', 'best', 'quality', 'value', 'efficient', 'reliable'];
  const negativeWords = ['bad', 'poor', 'terrible', 'awful', 'horrible', 'negative', 'failed', 'failure',
    'decline', 'loss', 'weak', 'worst', 'quality', 'delay', 'expensive', 'broken', 'issue', 'problem'];

  const lowerText = text.toLowerCase();
  const tokens = lowerText.split(/\s+/);

  const positive = tokens.filter(t => positiveWords.includes(t));
  const negative = tokens.filter(t => negativeWords.includes(t));

  const score = positive.length - negative.length;
  const comparative = tokens.length > 0 ? score / tokens.length : 0;

  return { score, comparative, positive, negative };
};

/**
 * Detect topics in text
 */
const detectTopics = (text: string): string[] => {
  const topicKeywords: Record<string, string[]> = {
    technology: ['tech', 'software', 'digital', 'ai', 'data', 'cloud', 'computer', 'algorithm'],
    business: ['business', 'market', 'company', 'enterprise', 'corporate', 'b2b', 'b2c'],
    finance: ['finance', 'financial', 'investment', 'revenue', 'profit', 'funding', 'capital'],
    health: ['health', 'medical', 'healthcare', 'wellness', 'pharma'],
    education: ['education', 'learning', 'training', 'school', 'university']
  };

  const lowerText = text.toLowerCase();
  return Object.entries(topicKeywords)
    .filter(([, keywords]) => keywords.some(kw => lowerText.includes(kw)))
    .map(([topic]) => topic);
};

/**
 * Calculate readability score (Flesch Reading Ease)
 */
const calculateReadability = (text: string): number => {
  const words = text.split(/\s+/).filter(w => w.length > 0).length;
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0).length;
  const syllables = text.split(/[aeiouy]+/i).length - 1;

  if (sentences === 0 || words === 0) return 0;

  const score = 206.835 - 1.015 * (words / sentences) - 84.6 * (syllables / Math.max(words, 1));
  return Math.min(100, Math.max(0, score));
};

/**
 * Extract named entities
 */
const extractEntities = (text: string): string[] => {
  const entities: string[] = [];
  const knownBrands = ['apple', 'google', 'microsoft', 'amazon', 'meta', 'nike', 'samsung', 'sony', 'tesla'];
  const lowerText = text.toLowerCase();

  knownBrands.forEach(brand => {
    if (lowerText.includes(brand)) {
      entities.push(brand);
    }
  });

  return entities;
};

export const analyzeImageContent = async (_buffer: Buffer): Promise<any> => ({
  visualFeatures: { mood: 'neutral', complexity: 'moderate' },
  metadata: { format: 'unknown' }
});

export const analyzeVideoContent = async (_buffer: Buffer): Promise<any> => ({
  visualFeatures: { duration: 0 },
  audioFeatures: { speechPresence: false },
  metadata: { format: 'unknown' }
});

export const analyzeAudioContent = async (_buffer: Buffer): Promise<any> => ({
  audioFeatures: { duration: 0, speechRate: 'unknown', tone: 'neutral' },
  transcription: '',
  sentiment: { score: 0 }
});

export default {
  analyzeTextContent,
  analyzeImageContent,
  analyzeVideoContent,
  analyzeAudioContent
};
import natural from 'natural';
import { translateText, detectLanguage, detectLanguageWithConfidence } from './languageProcessing';
import { analyzeTextContent } from './contentAnalysis';

/**
 * Advanced Language Processing Engine
 */
export class AdvancedLanguageProcessor {
  private readonly languageModels: Map<string, any>;

  constructor() {
    this.languageModels = new Map();
  }

  /**
   * Initialize language models for specific languages
   */
  async initializeLanguageModels(languages: string[] = ['en', 'es', 'fr', 'de', 'zh', 'ja', 'ko', 'ru', 'pt']): Promise<void> {
    for (const lang of languages) {
      try {
        const tokenizer = new natural.WordTokenizer();
        const stopWords = natural.stopwords || [];
        this.languageModels.set(lang, { tokenizer, stopWords });
      } catch (error) {
        console.warn(`Failed to load models for language ${lang}:`, error);
      }
    }
  }

  /**
   * Cross-lingual sentiment analysis
   */
  async crossLingualSentimentAnalysis(texts: string[], targetLanguage: string = 'en'): Promise<any[]> {
    const results = [];

    for (const text of texts) {
      const originalLanguage = await detectLanguage(text);
      const translatedText = await translateText(text, targetLanguage);
      const targetAnalysis = await analyzeTextContent(translatedText);

      let originalAnalysis = {};
      if (originalLanguage !== targetLanguage) {
        originalAnalysis = await analyzeTextContent(text);
      }

      results.push({
        original_text: text,
        original_language: originalLanguage,
        translated_text: translatedText,
        target_language: targetLanguage,
        sentiment: {
          target: targetAnalysis.sentiment,
          original: (originalAnalysis as any).sentiment || {}
        },
        confidence: this.calculateTranslationConfidence(text, translatedText)
      });
    }

    return results;
  }

  /**
   * Language-specific business entity extraction
   */
  async extractBusinessEntities(text: string, language: string): Promise<any> {
    const model = this.languageModels.get(language);
    const tokenizer = model?.tokenizer || new natural.WordTokenizer();
    const stopWords = model?.stopWords || [];

    const tokens = tokenizer.tokenize(text.toLowerCase());
    const filteredTokens = tokens.filter(token => !stopWords.includes(token));

    return {
      brands: this.extractBrands(filteredTokens),
      products: this.extractProducts(filteredTokens),
      locations: this.extractLocations(filteredTokens),
      organizations: this.extractOrganizations(filteredTokens),
      dates: this.extractDates(filteredTokens)
    };
  }

  /**
   * Extract brands from tokens
   */
  private extractBrands(tokens: string[]): string[] {
    const brandKeywords = ['apple', 'google', 'microsoft', 'amazon', 'meta', 'nike', 'samsung', 'sony'];
    return [...new Set(tokens.filter(t => brandKeywords.includes(t)))];
  }

  /**
   * Extract product mentions from tokens
   */
  private extractProducts(tokens: string[]): string[] {
    const productKeywords = ['phone', 'laptop', 'tablet', 'camera', 'headphones', 'watch', 'software'];
    return [...new Set(tokens.filter(t => productKeywords.includes(t)))];
  }

  /**
   * Extract location mentions from tokens
   */
  private extractLocations(tokens: string[]): string[] {
    const locationKeywords = ['china', 'usa', 'japan', 'germany', 'uk', 'france', 'korea', 'india', 'brazil'];
    return [...new Set(tokens.filter(t => locationKeywords.includes(t)))];
  }

  /**
   * Extract organization mentions from tokens
   */
  private extractOrganizations(tokens: string[]): string[] {
    const orgKeywords = ['inc', 'ltd', 'corp', 'llc', 'gmbh', 'co'];
    return [...new Set(tokens.filter(t => orgKeywords.includes(t)))];
  }

  /**
   * Extract date patterns from tokens
   */
  private extractDates(tokens: string[]): string[] {
    const datePatterns = [/^\d{4}$/, /^\d{4}-\d{2}-\d{2}$/];
    return tokens.filter(t => datePatterns.some(p => p.test(t)));
  }

  /**
   * Detect business language with context
   */
  async detectBusinessLanguage(text: string): Promise<any> {
    const language = await detectLanguage(text);
    const confidence = await detectLanguageWithConfidence(text);
    const businessContext = this.getBusinessContext(language);

    return {
      language,
      confidence: confidence.confidence,
      businessContext,
      isBusinessRelevant: this.isBusinessRelevant(text, language)
    };
  }

  /**
   * Get business context for a language/region
   */
  private getBusinessContext(language: string): string {
    const contexts: Record<string, string> = {
      en: 'global_business',
      es: 'latin_american_business',
      fr: 'european_business',
      de: 'european_business',
      zh: 'asian_business',
      ja: 'asian_business',
      ko: 'asian_business',
      ru: 'european_business',
      pt: 'latin_american_business'
    };
    return contexts[language] || 'unknown_business';
  }

  /**
   * Check if text is business-relevant
   */
  private isBusinessRelevant(text: string, _language: string): boolean {
    const businessKeywords = [
      'market', 'business', 'company', 'product', 'sales', 'revenue', 'profit',
      'investment', 'finance', 'economy', 'strategy', 'customer', 'brand'
    ];
    const lowerText = text.toLowerCase();
    return businessKeywords.some(keyword => lowerText.includes(keyword));
  }

  /**
   * Calculate translation confidence heuristically
   */
  private calculateTranslationConfidence(original: string, translated: string): number {
    if (original === translated) return 0.5;
    const lengthRatio = translated.length / Math.max(original.length, 1);
    const ratioScore = Math.min(1, Math.max(0, 1 - Math.abs(1 - lengthRatio) / 1.5));
    return Math.min(1, ratioScore);
  }

  /**
   * Classify text across multiple languages
   */
  async classifyText(text: string, languages: string[]): Promise<any[]> {
    const results = [];
    for (const lang of languages) {
      const translatedText = await translateText(text, lang);
      const analysis = await analyzeTextContent(translatedText);
      results.push({
        language: lang,
        translated_text: translatedText,
        classification: {
          sentiment: analysis.sentiment?.score || 0,
          topics: analysis.topics || []
        },
        confidence: this.calculateTranslationConfidence(text, translatedText)
      });
    }
    return results.sort((a, b) => b.confidence - a.confidence);
  }

  /**
   * Calibrate sentiment for language-specific bias
   */
  async calibrateSentiment(text: string, language: string): Promise<number> {
    const baseAnalysis = await analyzeTextContent(text);
    const bias = this.getLanguageSentimentBias(language);
    return (baseAnalysis.sentiment?.score || 0) * bias;
  }

  private getLanguageSentimentBias(language: string): number {
    const biases: Record<string, number> = {
      en: 1.0, es: 1.1, fr: 0.9, de: 0.95,
      zh: 1.05, ja: 0.98, ko: 1.02, ru: 0.97, pt: 1.08
    };
    return biases[language] || 1.0;
  }
}

export default AdvancedLanguageProcessor;
import LanguageDetect from 'languagedetect';
import { translate } from '@vitalets/google-translate-api';

const lngDetector = new LanguageDetect();

/**
 * Detect language of text content
 */
export const detectLanguage = async (text: string): Promise<string> => {
  try {
    const languages = lngDetector.detect(text);
    return (languages[0] && languages[0][0]) || 'english';
  } catch (error) {
    console.error('Language detection failed:', error);
    return 'english';
  }
};

/**
 * Normalize language code
 */
const normalizeLanguageCode = (langName: string): string => {
  const codeMap: Record<string, string> = {
    'english': 'en',
    'chinese': 'zh',
    'japanese': 'ja',
    'korean': 'ko',
    'spanish': 'es',
    'french': 'fr',
    'german': 'de',
    'russian': 'ru',
    'portuguese': 'pt',
    'italian': 'it',
    'arabic': 'ar',
    'hindi': 'hi'
  };
  return codeMap[langName.toLowerCase()] || langName.slice(0, 2);
};

/**
 * Translate text to target language
 */
export const translateText = async (text: string, targetLanguage: string = 'en'): Promise<string> => {
  try {
    const result = await translate(text, { to: targetLanguage });
    return result.text;
  } catch (error) {
    console.error('Translation failed:', error);
    return text;
  }
};

/**
 * Batch translate multiple texts
 */
export const batchTranslate = async (texts: string[], targetLanguage: string = 'en'): Promise<string[]> => {
  return Promise.all(texts.map(text => translateText(text, targetLanguage)));
};

/**
 * Language detection with confidence score (approximation)
 */
export const detectLanguageWithConfidence = async (text: string): Promise<{ language: string; confidence: number }> => {
  try {
    const result = lngDetector.detect(text);
    if (result.length > 0) {
      return {
        language: normalizeLanguageCode(result[0][0]),
        confidence: Math.min(1, result[0][1] || 0.5)
      };
    }
    return { language: 'en', confidence: 0.5 };
  } catch (error) {
    console.error('Language detection with confidence failed:', error);
    return { language: 'en', confidence: 0.5 };
  }
};

/**
 * Check if text is in supported languages
 */
export const isSupportedLanguage = (text: string, supportedLanguages: string[] = ['en', 'es', 'fr', 'de', 'zh', 'ja', 'ko', 'ru', 'pt']): Promise<boolean> => {
  return detectLanguage(text)
    .then(lang => supportedLanguages.includes(normalizeLanguageCode(lang)));
};

export default {
  detectLanguage,
  translateText,
  batchTranslate,
  detectLanguageWithConfidence,
  isSupportedLanguage
};
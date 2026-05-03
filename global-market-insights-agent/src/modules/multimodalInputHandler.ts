import { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { analyzeTextContent, analyzeImageContent, analyzeVideoContent, analyzeAudioContent } from './contentAnalysis';
import { translateText } from './languageProcessing';

// Configure multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024, files: 5 }
});

/**
 * Handle multimodal input processing
 */
export const multimodalInputHandler = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    if (req.body?.text || req.body?.content) {
      const textContent = req.body.text || req.body.content;
      const translatedContent = await translateText(textContent, 'en');
      const analysis = await analyzeTextContent(translatedContent);
      req.body.processedContent = { type: 'text', original: textContent, analysis };
    }

    if (req.files) {
      const filesMap = req.files as { [fieldname: string]: Express.Multer.File[] };
      const processed: any[] = [];

      for (const field of Object.keys(filesMap)) {
        const fileArray = filesMap[field];
        for (const file of fileArray) {
          const fileType = file.mimetype?.split('/')[0] || 'unknown';
          let analysisResult: any = null;

          switch (fileType) {
            case 'image':
              analysisResult = await analyzeImageContent(file.buffer);
              break;
            case 'video':
              analysisResult = await analyzeVideoContent(file.buffer);
              break;
            case 'audio':
              analysisResult = await analyzeAudioContent(file.buffer);
              break;
            default:
              continue;
          }

          processed.push({
            type: fileType,
            original: file.originalname,
            size: file.size,
            analysis: analysisResult
          });
        }
      }

      if (!req.body.processedContent) {
        req.body.processedContent = [];
      }
      if (Array.isArray(req.body.processedContent)) {
        req.body.processedContent.push(...processed);
      }
    }

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * File upload middleware
 */
export const uploadMiddleware = (fields: multer.Field[]) => upload.fields(fields);

export default {
  multimodalInputHandler,
  uploadMiddleware
};
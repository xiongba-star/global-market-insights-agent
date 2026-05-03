import { Router, Request, Response } from 'express';
import { multimodalInputHandler, uploadMiddleware } from '../modules/multimodalInputHandler';
import { MarketAnalysisEngine } from '../modules/marketAnalysisEngine';
import { BrandMonitor, generateBrandReport } from '../modules/brandMonitoring';
import { EcommerceAnalyzer, analyzeCompetitorProducts } from '../modules/ecommerceAnalysis';
import { ComplianceChecker } from '../modules/complianceChecker';

const router = Router();
const engine = new MarketAnalysisEngine();
const brandMonitor = new BrandMonitor();
const ecommerceAnalyzer = new EcommerceAnalyzer();
const complianceChecker = new ComplianceChecker();

/** Middleware: validate input compliance */
router.use((req: any, res: any, next: any) => {
  if (req.body?.text && !complianceChecker.validateInput(req.body.text, 'text')) {
    res.status(400).json({ error: 'Input validation failed' });
    return;
  }
  next();
});

/** POST /market-trends */
router.post('/market-trends', uploadMiddleware([{ name: 'text', maxCount: 1 }, { name: 'files', maxCount: 5 }]), multimodalInputHandler as any, async (req: Request, res: Response) => {
  try {
    const analysis = await engine.analyzeMarketTrends(req.body.query || '', req.body.regions);
    res.json({ success: true, data: analysis, timestamp: new Date().toISOString() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: 'Market trend analysis failed', details: err.message });
  }
});

/** POST /brand-monitor */
router.post('/brand-monitor', async (req: Request, res: Response) => {
  try {
    const { brandName, regions } = req.body;
    if (!brandName) { res.status(400).json({ success: false, error: 'brandName is required' }); return; }
    if (!brandMonitor.getMonitoringStatus(brandName)) brandMonitor.startMonitoring(brandName, regions);
    const report = await generateBrandReport(brandName, brandMonitor);
    res.json({ success: true, data: report, timestamp: new Date().toISOString() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: 'Brand monitoring failed', details: err.message });
  }
});

/** POST /ecommerce-analysis */
router.post('/ecommerce-analysis', async (req: Request, res: Response) => {
  try {
    const { productId, platforms } = req.body;
    if (!productId) { res.status(400).json({ success: false, error: 'productId is required' }); return; }
    const analysis = await ecommerceAnalyzer.analyzeProductReviews(productId, platforms);
    res.json({ success: true, data: analysis, timestamp: new Date().toISOString() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: 'E-commerce analysis failed', details: err.message });
  }
});

/** POST /competitor-analysis */
router.post('/competitor-analysis', async (req: Request, res: Response) => {
  try {
    const { productId, competitorIds } = req.body;
    if (!productId || !competitorIds) { res.status(400).json({ success: false, error: 'productId and competitorIds are required' }); return; }
    const analysis = await analyzeCompetitorProducts(productId, competitorIds);
    res.json({ success: true, data: analysis, timestamp: new Date().toISOString() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: 'Competitor analysis failed', details: err.message });
  }
});

/** POST /compliance-check */
router.post('/compliance-check', async (req: Request, res: Response) => {
  try {
    const { data, dataType } = req.body;
    const isValid = complianceChecker.validateInput(data, dataType);
    res.json({ success: true, isValid, complianceReport: complianceChecker.generateComplianceReport() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: 'Compliance check failed', details: err.message });
  }
});

/** POST /batch-analysis */
router.post('/batch-analysis', async (req: Request, res: Response) => {
  try {
    const { analyses } = req.body;
    if (!Array.isArray(analyses)) { res.status(400).json({ success: false, error: 'analyses array is required' }); return; }
    const results = [];
    for (const a of analyses) {
      try {
        let result;
        switch (a.type) {
          case 'market_trends': result = await engine.analyzeMarketTrends(a.query, a.regions); break;
          case 'brand_monitor': {
            if (!brandMonitor.getMonitoringStatus(a.brandName)) brandMonitor.startMonitoring(a.brandName, a.regions);
            result = await generateBrandReport(a.brandName, brandMonitor);
            break;
          }
          case 'ecommerce_analysis': result = await ecommerceAnalyzer.analyzeProductReviews(a.productId, a.platforms); break;
          default: throw new Error(`Unsupported type: ${a.type}`);
        }
        results.push({ type: a.type, result, success: true });
      } catch (err: any) {
        results.push({ type: a.type, error: err.message, success: false });
      }
    }
    res.json({ success: true, data: results, timestamp: new Date().toISOString() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: 'Batch analysis failed', details: err.message });
  }
});

export default router;
import { EcommerceAnalyzer, analyzeCompetitorProducts } from '../src/modules/ecommerceAnalysis';

describe('E-commerce Analysis', () => {
  let analyzer: EcommerceAnalyzer;

  beforeEach(() => {
    analyzer = new EcommerceAnalyzer();
  });

  describe('Product Review Analysis', () => {
    it('should analyze product reviews across platforms', async () => {
      const result = await analyzer.analyzeProductReviews('test-product-001', ['amazon']);
      expect(result).toBeDefined();
      expect(result.overall).toBeDefined();
      expect(result.byPlatform).toBeDefined();
      expect(result.insights).toBeDefined();
      expect(result.recommendations).toBeDefined();
    });

    it('should handle multiple platforms', async () => {
      const result = await analyzer.analyzeProductReviews('test-product-002', ['amazon', 'ebay']);
      expect(result.byPlatform).toHaveProperty('amazon');
      expect(result.byPlatform).toHaveProperty('ebay');
    });

    it('should generate insights from analysis', async () => {
      const result = await analyzer.analyzeProductReviews('test-product-003', ['amazon']);
      expect(result.insights).toBeInstanceOf(Array);
    });

    it('should generate recommendations', async () => {
      const result = await analyzer.analyzeProductReviews('test-product-004', ['amazon']);
      expect(result.recommendations).toBeInstanceOf(Array);
      result.recommendations.forEach((rec: any) => {
        expect(rec.type).toBeDefined();
        expect(rec.message).toBeDefined();
        expect(rec.priority).toBeDefined();
        expect(rec.actions).toBeInstanceOf(Array);
      });
    });
  });

  describe('Product Comparison', () => {
    it('should compare products across platforms', async () => {
      const result = await analyzer.compareProducts(['product-001', 'product-002']);
      expect(result).toBeDefined();
      expect(result.products).toBeInstanceOf(Array);
      expect(result.overallRanking).toBeInstanceOf(Array);
      expect(result.bestPlatform).toBeDefined();
    });
  });

  describe('Competitor Analysis', () => {
    it('should analyze competitor products', async () => {
      const result = await analyzeCompetitorProducts('target-product', ['competitor-001', 'competitor-002']);
      expect(result).toBeDefined();
      expect(result.targetProduct).toBeDefined();
      expect(result.competitors).toBeDefined();
    });
  });
});

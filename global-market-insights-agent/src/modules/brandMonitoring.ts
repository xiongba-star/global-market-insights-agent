import axios from 'axios';
import { analyzeTextContent } from './contentAnalysis';
import { translateText } from './languageProcessing';
import { analyzeMarketSentiment } from './marketAnalysisEngine';

/**
 * Brand Monitoring System
 */
export class BrandMonitor {
  private readonly apiKeys: any;
  private readonly monitoredBrands: Map<string, any>;

  constructor() {
    this.apiKeys = {
      social: process.env.SOCIAL_MEDIA_API_KEY,
      news: process.env.NEWS_API_KEY
    };
    this.monitoredBrands = new Map();
  }

  /**
   * Start monitoring a brand
   */
  startMonitoring(brandName: string, regions: string[] = ['global']): void {
    this.monitoredBrands.set(brandName, {
      name: brandName,
      regions,
      lastUpdate: new Date(),
      sentimentHistory: [],
      mentions: [],
      alerts: []
    });
    this.monitorBrand(brandName);
  }

  /**
   * Stop monitoring a brand
   */
  stopMonitoring(brandName: string): void {
    this.monitoredBrands.delete(brandName);
  }

  /**
   * Get brand monitoring status
   */
  getMonitoringStatus(brandName: string): any {
    return this.monitoredBrands.get(brandName);
  }

  /**
   * Monitor brand across multiple platforms
   */
  private async monitorBrand(brandName: string): Promise<void> {
    const brandData = this.monitoredBrands.get(brandName);
    if (!brandData) return;

    try {
      const [socialMentions, newsMentions] = await Promise.all([
        this.fetchSocialMentions(brandName, brandData.regions),
        this.fetchNewsMentions(brandName, brandData.regions)
      ]);

      await Promise.all([
        this.analyzeSocialMentions(brandName, socialMentions),
        this.analyzeNewsMentions(brandName, newsMentions)
      ]);

      brandData.lastUpdate = new Date();
    } catch (error) {
      console.error(`Brand monitoring failed for ${brandName}:`, error);
    }

    setTimeout(() => this.monitorBrand(brandName), 3600000);
  }

  /**
   * Fetch social media mentions
   */
  private async fetchSocialMentions(brandName: string, regions: string[]): Promise<any[]> {
    try {
      const response = await axios.get('https://api.socialmedia.com/mentions', {
        params: { query: brandName, regions: regions.join(',') },
        timeout: 5000
      });
      return response.data?.posts || [];
    } catch {
      return [];
    }
  }

  /**
   * Fetch news mentions
   */
  private async fetchNewsMentions(brandName: string, regions: string[]): Promise<any[]> {
    try {
      const response = await axios.get('https://newsapi.org/v2/everything', {
        params: { q: brandName, language: 'en', sortBy: 'publishedAt' },
        timeout: 5000
      });
      return response.data?.articles || [];
    } catch {
      return [];
    }
  }

  /**
   * Analyze social media mentions
   */
  private async analyzeSocialMentions(brandName: string, mentions: any[]): Promise<void> {
    const brandData = this.monitoredBrands.get(brandName);
    if (!brandData) return;

    for (const mention of mentions) {
      const content = [mention.text, mention.caption].filter(Boolean).join(' ');
      const translatedContent = await translateText(content, 'en');
      const analysisResult = await analyzeTextContent(translatedContent);

      const mentionData = {
        id: mention.id || `${Date.now()}_${Math.random()}`,
        platform: mention.platform || 'unknown',
        content: mention.text || '',
        translatedContent,
        sentiment: analysisResult.sentiment?.score || 0,
        engagement: mention.engagement || 0,
        timestamp: mention.timestamp || new Date().toISOString(),
        analysis: analysisResult
      };

      brandData.mentions.push(mentionData);

      if ((analysisResult.sentiment?.score || 0) < -0.5) {
        brandData.alerts.push({
          type: 'negative_sentiment',
          severity: 'high',
          message: `Negative sentiment detected on ${mentionData.platform}`,
          details: mentionData
        });
      }
      if (mentionData.engagement > 1000) {
        brandData.alerts.push({
          type: 'high_engagement',
          severity: 'medium',
          message: `High engagement on ${mentionData.platform}`,
          details: mentionData
        });
      }
    }

    const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    brandData.mentions = brandData.mentions.filter((m: any) => new Date(m.timestamp) > cutoff);
  }

  /**
   * Analyze news mentions
   */
  private async analyzeNewsMentions(brandName: string, mentions: any[]): Promise<void> {
    const brandData = this.monitoredBrands.get(brandName);
    if (!brandData) return;

    for (const mention of mentions) {
      const content = [mention.title, mention.description].filter(Boolean).join(' ');
      const translatedContent = await translateText(content, 'en');
      const analysisResult = await analyzeTextContent(translatedContent);

      const mentionData = {
        id: `${Date.now()}_${Math.random()}`,
        source: mention.source?.name || 'unknown',
        title: mention.title || '',
        content: mention.description || '',
        translatedContent,
        sentiment: analysisResult.sentiment?.score || 0,
        publishedAt: mention.publishedAt || new Date().toISOString(),
        analysis: analysisResult
      };

      brandData.mentions.push(mentionData);

      if ((analysisResult.sentiment?.score || 0) < -0.7) {
        brandData.alerts.push({
          type: 'negative_news',
          severity: 'high',
          message: `Negative news from ${mentionData.source}`,
          details: mentionData
        });
      }
    }
  }

  /**
   * Get brand sentiment summary (last 24h)
   */
  async getBrandSentiment(brandName: string): Promise<any> {
    const brandData = this.monitoredBrands.get(brandName);
    if (!brandData) return null;

    const recentMentions = brandData.mentions.filter((m: any) =>
      new Date(m.timestamp) > new Date(Date.now() - 24 * 60 * 60 * 1000)
    );
    return analyzeMarketSentiment(recentMentions);
  }

  /**
   * Get brand alerts
   */
  getBrandAlerts(brandName: string): any[] {
    return this.monitoredBrands.get(brandName)?.alerts || [];
  }

  /**
   * Get brand mentions over time
   */
  getBrandMentionsOverTime(brandName: string, days: number = 7): any[] {
    const brandData = this.monitoredBrands.get(brandName);
    if (!brandData) return [];

    const result = [];
    const now = new Date();
    const dayMs = 24 * 60 * 60 * 1000;

    for (let i = days - 1; i >= 0; i--) {
      const dayStart = new Date(now.getTime() - i * dayMs);
      const dayEnd = new Date(now.getTime() - (i - 1) * dayMs);

      const dayMentions = brandData.mentions.filter((m: any) => {
        const d = new Date(m.timestamp);
        return d >= dayStart && d < dayEnd;
      });

      result.push({
        date: dayStart.toISOString().split('T')[0],
        count: dayMentions.length,
        averageSentiment: dayMentions.length > 0
          ? dayMentions.reduce((sum: number, m: any) => sum + m.sentiment, 0) / dayMentions.length
          : 0
      });
    }
    return result;
  }
}

/**
 * Generate brand report
 */
export const generateBrandReport = async (brandName: string, monitor: BrandMonitor): Promise<any> => {
  const brandData = monitor.getMonitoringStatus(brandName);
  if (!brandData) return null;

  const sentiment = await monitor.getBrandSentiment(brandName);
  const alerts = monitor.getBrandAlerts(brandName);
  const mentionsOverTime = monitor.getBrandMentionsOverTime(brandName);

  return {
    brand: brandName,
    monitoringSince: brandData.lastUpdate,
    sentiment,
    alerts,
    mentionsTrend: mentionsOverTime,
    summary: {
      totalMentions: brandData.mentions.length,
      positiveMentions: brandData.mentions.filter((m: any) => m.sentiment > 0).length,
      negativeMentions: brandData.mentions.filter((m: any) => m.sentiment < 0).length,
      neutralMentions: brandData.mentions.filter((m: any) => m.sentiment === 0).length
    }
  };
};

export default BrandMonitor;
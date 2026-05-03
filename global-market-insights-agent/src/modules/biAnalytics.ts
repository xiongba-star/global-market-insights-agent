/**
 * Business Intelligence Analytics Module
 * Provides data aggregation, visualization, and strategic insights
 */

export class BIAnalyticsEngine {
  private dataCache: Map<string, any>;
  private analysisHistory: any[];

  constructor() {
    this.dataCache = new Map();
    this.analysisHistory = [];
  }

  /**
   * Aggregate market data from multiple sources
   */
  async aggregateMarketData(sources: MarketDataSource[]): Promise<AggregatedData> {
    const aggregated: AggregatedData = {
      timestamp: new Date().toISOString(),
      sources: sources.map(s => s.name),
      metrics: {
        totalMentions: 0,
        averageSentiment: 0,
        positiveRatio: 0,
        negativeRatio: 0,
        neutralRatio: 0
      },
      trends: [],
      topKeywords: [],
      regionalBreakdown: {}
    };

    let totalSentiment = 0;
    let totalItems = 0;
    const keywordFreq: Record<string, number> = {};
    const regionalData: Record<string, any> = {};

    for (const source of sources) {
      const data = await this.fetchSourceData(source);

      for (const item of data.items) {
        totalItems++;
        totalSentiment += item.sentiment || 0;

        // Track keywords
        if (item.keywords) {
          for (const kw of item.keywords) {
            const key = typeof kw === 'string' ? kw : kw.word;
            keywordFreq[key] = (keywordFreq[key] || 0) + 1;
          }
        }

        // Regional breakdown
        const region = item.region || 'global';
        if (!regionalData[region]) {
          regionalData[region] = { mentions: 0, sentiment: 0, topKeywords: {} };
        }
        regionalData[region].mentions++;
        regionalData[region].sentiment += item.sentiment || 0;

        // Track trends
        if (item.trendDirection) {
          aggregated.trends.push({
            keyword: item.keyword || item.title,
            direction: item.trendDirection,
            volume: item.searchVolume || 0,
            source: source.name
          });
        }
      }
    }

    // Calculate metrics
    aggregated.metrics.totalMentions = totalItems;
    aggregated.metrics.averageSentiment = totalItems > 0 ? totalSentiment / totalItems : 0;

    // Top keywords
    aggregated.topKeywords = Object.entries(keywordFreq)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 20)
      .map(([word, count]) => ({ word, count }));

    // Regional breakdown
    for (const [region, data] of Object.entries(regionalData)) {
      aggregated.regionalBreakdown[region] = {
        mentions: data.mentions,
        averageSentiment: data.mentions > 0 ? data.sentiment / data.mentions : 0,
        share: totalItems > 0 ? data.mentions / totalItems : 0
      };
    }

    return aggregated;
  }

  /**
   * Generate strategic insights from analysis data
   */
  async generateStrategicInsights(data: AggregatedData): Promise<StrategicInsight[]> {
    const insights: StrategicInsight[] = [];

    // Sentiment-based insights
    if (data.metrics.averageSentiment > 0.5) {
      insights.push({
        type: 'opportunity',
        title: 'Strong Positive Market Sentiment',
        description: `Market sentiment is strongly positive (${(data.metrics.averageSentiment * 100).toFixed(1)}%), indicating favorable conditions`,
        confidence: Math.min(0.9, 0.5 + data.metrics.averageSentiment),
        impact: 'high',
        actionable: true,
        recommendedActions: [
          'Increase marketing investment',
          'Expand to new regions',
          'Launch new products'
        ]
      });
    } else if (data.metrics.averageSentiment < -0.3) {
      insights.push({
        type: 'risk',
        title: 'Negative Market Sentiment Detected',
        description: `Market sentiment is negative (${(data.metrics.averageSentiment * 100).toFixed(1)}%), requiring attention`,
        confidence: Math.min(0.9, 0.5 - data.metrics.averageSentiment),
        impact: 'high',
        actionable: true,
        recommendedActions: [
          'Conduct root cause analysis',
          'Improve product quality',
          'Enhance customer support'
        ]
      });
    }

    // Trend-based insights
    const risingTrends = data.trends.filter(t => t.direction === 'up');
    if (risingTrends.length > 0) {
      insights.push({
        type: 'trend',
        title: 'Rising Market Trends',
        description: `${risingTrends.length} topics showing upward trend: ${risingTrends.slice(0, 3).map(t => t.keyword).join(', ')}`,
        confidence: 0.75,
        impact: 'medium',
        actionable: true,
        recommendedActions: [
          'Align product strategy with rising trends',
          'Create content around trending topics',
          'Monitor trend sustainability'
        ]
      });
    }

    // Regional insights
    const regions = Object.entries(data.regionalBreakdown);
    const topRegion = regions.sort(([, a], [, b]) => b.mentions - a.mentions)[0];
    if (topRegion) {
      insights.push({
        type: 'regional',
        title: 'Key Regional Market',
        description: `${topRegion[0]} represents ${(topRegion[1].share * 100).toFixed(1)}% of market activity`,
        confidence: 0.85,
        impact: 'medium',
        actionable: true,
        recommendedActions: [
          `Strengthen presence in ${topRegion[0]}`,
          'Adapt marketing to local preferences',
          'Consider regional partnerships'
        ]
      });
    }

    return insights;
  }

  /**
   * Create data visualization specifications
   */
  generateVisualizationSpecs(data: AggregatedData): VisualizationSpec[] {
    return [
      {
        type: 'sentiment_gauge',
        title: 'Overall Market Sentiment',
        data: { value: data.metrics.averageSentiment, min: -1, max: 1 },
        config: { colors: ['#ff4444', '#ffaa00', '#44ff44'], thresholds: [-0.3, 0.3] }
      },
      {
        type: 'bar_chart',
        title: 'Sentiment Distribution',
        data: {
          labels: ['Positive', 'Neutral', 'Negative'],
          values: [data.metrics.positiveRatio, data.metrics.neutralRatio, data.metrics.negativeRatio]
        },
        config: { colors: ['#44ff44', '#ffaa00', '#ff4444'] }
      },
      {
        type: 'word_cloud',
        title: 'Top Keywords',
        data: data.topKeywords.map(k => ({ text: k.word, weight: k.count })),
        config: { maxWords: 50 }
      },
      {
        type: 'pie_chart',
        title: 'Regional Distribution',
        data: {
          labels: Object.keys(data.regionalBreakdown),
          values: Object.values(data.regionalBreakdown).map((r: any) => r.share)
        },
        config: { donut: true }
      },
      {
        type: 'line_chart',
        title: 'Trend Direction',
        data: data.trends.map(t => ({ x: t.keyword, y: t.volume, category: t.direction })),
        config: { xAxis: 'Topic', yAxis: 'Volume' }
      }
    ];
  }

  /**
   * Export analysis to dashboard format
   */
  exportToDashboard(analysis: AggregatedData, insights: StrategicInsight[]): DashboardData {
    return {
      lastUpdated: new Date().toISOString(),
      summary: {
        totalMentions: analysis.metrics.totalMentions,
        sentimentScore: analysis.metrics.averageSentiment,
        trendingTopics: analysis.trends.filter(t => t.direction === 'up').length,
        regionsCovered: Object.keys(analysis.regionalBreakdown).length
      },
      visualizations: this.generateVisualizationSpecs(analysis),
      insights: insights,
      kpiCards: [
        {
          title: 'Brand Health',
          value: ((analysis.metrics.averageSentiment + 1) / 2 * 100).toFixed(1) + '%',
          trend: analysis.metrics.averageSentiment > 0 ? 'up' : 'down',
          change: '±' + (Math.abs(analysis.metrics.averageSentiment) * 100).toFixed(1) + '%'
        },
        {
          title: 'Market Reach',
          value: Object.keys(analysis.regionalBreakdown).length.toString(),
          trend: 'up',
          change: '+' + Object.keys(analysis.regionalBreakdown).length + ' regions'
        },
        {
          title: 'Engagement Rate',
          value: (analysis.metrics.totalMentions / 1000).toFixed(1) + 'K',
          trend: 'stable',
          change: '±2%'
        }
      ]
    };
  }

  private async fetchSourceData(source: MarketDataSource): Promise<any> {
    const cacheKey = `source_${source.name}_${source.query}`;
    if (this.dataCache.has(cacheKey)) {
      return this.dataCache.get(cacheKey);
    }

    // In production, this would fetch from actual APIs
    const data = { items: [] };
    this.dataCache.set(cacheKey, data);
    return data;
  }
}

// Supporting types
interface MarketDataSource {
  name: string;
  type: 'news' | 'social' | 'ecommerce' | 'search';
  query: string;
  region?: string;
}

interface AggregatedData {
  timestamp: string;
  sources: string[];
  metrics: {
    totalMentions: number;
    averageSentiment: number;
    positiveRatio: number;
    negativeRatio: number;
    neutralRatio: number;
  };
  trends: Array<{ keyword: string; direction: string; volume: number; source: string }>;
  topKeywords: Array<{ word: string; count: number }>;
  regionalBreakdown: Record<string, any>;
}

interface StrategicInsight {
  type: 'opportunity' | 'risk' | 'trend' | 'regional';
  title: string;
  description: string;
  confidence: number;
  impact: 'low' | 'medium' | 'high';
  actionable: boolean;
  recommendedActions: string[];
}

interface VisualizationSpec {
  type: string;
  title: string;
  data: any;
  config: any;
}

interface DashboardData {
  lastUpdated: string;
  summary: {
    totalMentions: number;
    sentimentScore: number;
    trendingTopics: number;
    regionsCovered: number;
  };
  visualizations: VisualizationSpec[];
  insights: StrategicInsight[];
  kpiCards: Array<{
    title: string;
    value: string;
    trend: string;
    change: string;
  }>;
}

export default BIAnalyticsEngine;

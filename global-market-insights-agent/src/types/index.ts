// Market Analysis Types
export interface MarketTrend {
  source: string;
  title: string;
  sentiment: number;
  keywords: Array<{ word: string; count: number }>;
  publishedAt: string;
}

export interface MarketSentiment {
  average: number;
  positive: number;
  negative: number;
  neutral: number;
  distribution: { [key: string]: number };
}

export interface MarketOpportunity {
  source: string;
  reason: string;
  score: number;
  type: string;
}

export interface MarketRisk {
  source: string;
  reason: string;
  severity: 'low' | 'medium' | 'high';
  type: string;
}

// Brand Monitoring Types
export interface BrandMention {
  id: string;
  platform: string;
  content: string;
  translatedContent: string;
  sentiment: number;
  engagement?: number;
  timestamp: string;
  analysis: any;
}

export interface BrandAlert {
  type: string;
  severity: 'low' | 'medium' | 'high';
  message: string;
  details: any;
}

export interface BrandSentiment {
  average: number;
  positive: number;
  negative: number;
  neutral: number;
  distribution: { [key: string]: number };
}

// E-commerce Analysis Types
export interface EcommerceReview {
  id: string;
  platform: string;
  rating: number;
  content: string;
  translatedContent: string;
  sentiment: number;
  helpfulVotes?: number;
  timestamp: string;
  analysis: any;
}

export interface PlatformAnalysis {
  sentiment: number;
  rating: number;
  reviewCount: number;
  sentimentDistribution: {
    positive: number;
    negative: number;
    neutral: number;
  };
  commonIssues: string[];
  strengths: string[];
  recentTrends: Array<{
    period: string;
    sentiment: number;
    reviewCount: number;
  }>;
}

export interface EcommerceInsight {
  type: string;
  message: string;
  score?: number;
  impact: 'low' | 'medium' | 'high';
  issues?: string[];
}

export interface EcommerceRecommendation {
  type: string;
  message: string;
  priority: 'low' | 'medium' | 'high';
  actions: string[];
  platform?: string;
}

// Compliance Types
export interface ComplianceRule {
  enabled: boolean;
  requirements: string[];
}

export interface SecurityPolicy {
  input_validation: boolean;
  rate_limiting: boolean;
  data_encryption: boolean;
  audit_logging: boolean;
  access_control: boolean;
  vulnerability_scanning: boolean;
}

export interface ComplianceReport {
  timestamp: string;
  compliance_status: {
    gdpr: boolean;
    ccpa: boolean;
    hipaa: boolean;
  };
  security_policies: SecurityPolicy;
  data_retention: {
    enabled: boolean;
    retention_days: number;
  };
  audit_log: {
    enabled: boolean;
    recent_events: any[];
  };
}

// Report Types
export interface ReportMetadata {
  analysis_duration: number;
  data_sources: string[];
  regions_analyzed: string[];
  confidence_score: number;
}

export interface AnalysisReport {
  report_id: string;
  type: string;
  generated_at: string;
  data: any;
  metadata: ReportMetadata;
}

// API Request Types
export interface MarketTrendsRequest {
  query: string;
  regions?: string[];
}

export interface BrandMonitorRequest {
  brandName: string;
  regions?: string[];
}

export interface EcommerceAnalysisRequest {
  productId: string;
  platforms?: string[];
}

export interface CompetitorAnalysisRequest {
  productId: string;
  competitorIds: string[];
}

export interface ComplianceCheckRequest {
  data: string;
  dataType: 'text' | 'image' | 'video' | 'audio';
}

export interface BatchAnalysisRequest {
  analyses: Array<{
    type: 'market_trends' | 'brand_monitor' | 'ecommerce_analysis';
    [key: string]: any;
  }>;
}

// Analysis Results
export interface MarketAnalysisResult {
  trends: MarketTrend[];
  sentiment: MarketSentiment;
  competitors: any[];
  opportunities: MarketOpportunity[];
  risks: MarketRisk[];
}

export interface BrandAnalysisResult {
  brand: string;
  monitoringSince: string;
  sentiment: BrandSentiment;
  alerts: BrandAlert[];
  mentionsTrend: Array<{
    date: string;
    count: number;
    averageSentiment: number;
  }>;
  summary: {
    totalMentions: number;
    positiveMentions: number;
    negativeMentions: number;
    neutralMentions: number;
  };
}

export interface EcommerceAnalysisResult {
  overall: {
    sentiment: number;
    rating: number;
    reviewCount: number;
  };
  byPlatform: { [platform: string]: PlatformAnalysis };
  insights: EcommerceInsight[];
  recommendations: EcommerceRecommendation[];
}

export interface CompetitorAnalysisResult {
  targetProduct: EcommerceAnalysisResult;
  competitors: { [productId: string]: EcommerceAnalysisResult };
}

export interface ValidationResult {
  isValid: boolean;
  errors?: string[];
  warnings?: string[];
}

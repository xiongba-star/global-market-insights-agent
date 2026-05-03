import { BrandMonitor, generateBrandReport } from '../src/modules/brandMonitoring';

describe('Brand Monitoring', () => {
  let monitor: BrandMonitor;

  beforeEach(() => {
    monitor = new BrandMonitor();
  });

  describe('Brand Monitoring Lifecycle', () => {
    it('should start monitoring a brand', () => {
      monitor.startMonitoring('TestBrand', ['global']);
      const status = monitor.getMonitoringStatus('TestBrand');
      expect(status).toBeDefined();
      expect(status.name).toBe('TestBrand');
      expect(status.regions).toContain('global');
    });

    it('should stop monitoring a brand', () => {
      monitor.startMonitoring('TestBrand', ['global']);
      monitor.stopMonitoring('TestBrand');
      const status = monitor.getMonitoringStatus('TestBrand');
      expect(status).toBeUndefined();
    });

    it('should return null for unmonitored brand', () => {
      const status = monitor.getMonitoringStatus('NonExistentBrand');
      expect(status).toBeUndefined();
    });
  });

  describe('Brand Alerts', () => {
    it('should return empty alerts for new brand', () => {
      monitor.startMonitoring('NewBrand', ['global']);
      const alerts = monitor.getBrandAlerts('NewBrand');
      expect(alerts).toEqual([]);
    });

    it('should return null for unmonitored brand alerts', () => {
      const alerts = monitor.getBrandAlerts('NonExistentBrand');
      expect(alerts).toEqual([]);
    });
  });

  describe('Mentions Over Time', () => {
    it('should return mentions trend for monitored brand', () => {
      monitor.startMonitoring('TrendBrand', ['global']);
      const trend = monitor.getBrandMentionsOverTime('TrendBrand', 7);
      expect(trend).toBeInstanceOf(Array);
      expect(trend.length).toBe(7);
      trend.forEach(day => {
        expect(day.date).toBeDefined();
        expect(day.count).toBeDefined();
        expect(day.averageSentiment).toBeDefined();
      });
    });
  });

  describe('Brand Report', () => {
    it('should generate brand report', async () => {
      monitor.startMonitoring('ReportBrand', ['global']);
      const report = await generateBrandReport('ReportBrand', monitor);
      expect(report).toBeDefined();
      expect(report.brand).toBe('ReportBrand');
      expect(report.summary).toBeDefined();
      expect(report.summary.totalMentions).toBe(0);
    });
  });
});

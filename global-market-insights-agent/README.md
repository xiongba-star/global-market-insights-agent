# Global Market Insights Agent

全球市场洞察智能体 -- 商业智能版本的纯商业化安全版本。

## 核心功能

| 模块 | 描述 | 状态 |
|------|------|------|
| 多模态输入处理 | 文本、图像、视频、音频统一处理 | 完成 |
| 多语言理解引擎 | 语言检测、翻译、跨语言情感分析 | 完成 |
| 市场分析引擎 | 趋势分析、竞品洞察、机会识别 | 完成 |
| 品牌舆情监控 | 社交媒体/新闻/评价多源监控 | 完成 |
| 电商评价分析 | 跨平台产品评价聚合分析 | 完成 |
| 合规安全检查 | GDPR/CCPA/HIPAA合规与内容审核 | 完成 |
| BI可视化分析 | 数据聚合、战略洞察、仪表盘导出 | 完成 |

## 技术栈

- **运行时**: Node.js + TypeScript
- **框架**: Express.js
- **NLP**: natural, sentiment, langdetect
- **翻译**: Google Translate API, DeepL
- **文件处理**: sharp (图像), ffmpeg (视频)

## 快速开始

```bash
# 安装依赖
npm install

# 配置环境变量
cp .env.example .env

# 开发模式运行
npm run dev

# 构建
npm run build

# 生产环境运行
npm start
```

## API 端点

| 方法 | 路径 | 描述 |
|------|------|------|
| POST | /api/v1/analysis/market-trends | 市场趋势分析 |
| POST | /api/v1/analysis/brand-monitor | 品牌舆情监控 |
| POST | /api/v1/analysis/ecommerce-analysis | 电商评价分析 |
| POST | /api/v1/analysis/competitor-analysis | 竞争对手分析 |
| POST | /api/v1/analysis/compliance-check | 合规性检查 |
| POST | /api/v1/analysis/batch-analysis | 批量分析 |

## 项目结构

```
src/
  modules/
    multimodalInputHandler.ts    # 多模态输入处理
    languageProcessing.ts         # 多语言处理
    advancedLanguageProcessing.ts # 高级语言处理
    contentAnalysis.ts            # 内容分析
    marketAnalysisEngine.ts       # 市场分析引擎
    biAnalytics.ts                # BI可视化分析
    brandMonitoring.ts            # 品牌监控
    ecommerceAnalysis.ts          # 电商分析
    complianceChecker.ts          # 合规检查
  routes/
    analysis.ts                   # API路由
  utils/
    reportGenerator.ts            # 报告生成器
  types/
    index.ts                      # 类型定义
tests/
  marketAnalysis.test.ts
  brandMonitoring.test.ts
  ecommerceAnalysis.test.ts
```

## 合规声明

本系统完全服务于合法合规的商业价值，不涉及任何敏感领域。所有数据处理遵循GDPR/CCPA标准。

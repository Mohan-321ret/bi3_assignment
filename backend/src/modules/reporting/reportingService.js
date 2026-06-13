const { getDb, query } = require('../../db/database');
const { generateInsights } = require('../ai/aiService');

async function getAnalytics(filters = {}) {
  const { batchId, dateFrom, dateTo } = filters;

  let where = 'WHERE 1=1';
  const params = [];

  if (batchId) { where += ` AND upload_batch = $${params.length + 1}`; params.push(batchId); }
  if (dateFrom) { where += ` AND timestamp >= $${params.length + 1}`; params.push(dateFrom); }
  if (dateTo) { where += ` AND timestamp <= $${params.length + 1}`; params.push(dateTo); }

  // Fetch all feedback
  const allResult = await query(`SELECT * FROM feedback_analysis ${where} ORDER BY timestamp DESC`, params);
  const all = allResult.rows;

  // Sentiment distribution
  const sentimentResult = await query(`
    SELECT sentiment, COUNT(*) as count FROM feedback_analysis ${where} GROUP BY sentiment
  `, params);
  const sentimentDist = sentimentResult.rows;

  // Category distribution
  const categoryResult = await query(`
    SELECT category, COUNT(*) as count FROM feedback_analysis ${where} GROUP BY category
  `, params);
  const categoryDist = categoryResult.rows;

  // Severity distribution
  const severityResult = await query(`
    SELECT severity, COUNT(*) as count FROM feedback_analysis ${where} GROUP BY severity
  `, params);
  const severityDist = severityResult.rows;

  // Source distribution
  const sourceResult = await query(`
    SELECT source, COUNT(*) as count FROM feedback_analysis ${where} GROUP BY source
  `, params);
  const sourceDist = sourceResult.rows;

  // Rating distribution
  const ratingResult = await query(`
    SELECT ROUND(rating) as star, COUNT(*) as count FROM feedback_analysis ${where} AND rating IS NOT NULL GROUP BY ROUND(rating) ORDER BY star
  `, params);
  const ratingDist = ratingResult.rows;

  // Trend data - daily (PostgreSQL syntax)
  const dailyTrendResult = await query(`
    SELECT 
      DATE(timestamp) as date,
      COUNT(*) as total,
      SUM(CASE WHEN sentiment = 'Negative' THEN 1 ELSE 0 END) as negative,
      SUM(CASE WHEN sentiment = 'Positive' THEN 1 ELSE 0 END) as positive,
      SUM(CASE WHEN category = 'Delivery' THEN 1 ELSE 0 END) as delivery,
      SUM(CASE WHEN category = 'Billing' THEN 1 ELSE 0 END) as billing
    FROM feedback_analysis ${where}
    GROUP BY DATE(timestamp)
    ORDER BY date DESC
    LIMIT 30
  `, params);
  const dailyTrend = dailyTrendResult.rows;

  // Weekly trend (PostgreSQL syntax)
  const weeklyTrendResult = await query(`
    SELECT 
      DATE_TRUNC('week', timestamp) as week,
      COUNT(*) as total,
      SUM(CASE WHEN sentiment = 'Negative' THEN 1 ELSE 0 END) as negative,
      SUM(CASE WHEN category = 'Delivery' THEN 1 ELSE 0 END) as delivery,
      SUM(CASE WHEN category = 'Billing' THEN 1 ELSE 0 END) as billing
    FROM feedback_analysis ${where}
    GROUP BY DATE_TRUNC('week', timestamp)
    ORDER BY week DESC
    LIMIT 12
  `, params);
  const weeklyTrend = weeklyTrendResult.rows;

  // Top stats
  const total = all.length;
  const positive = all.filter(r => r.sentiment === 'Positive').length;
  const negative = all.filter(r => r.sentiment === 'Negative').length;
  const neutral = all.filter(r => r.sentiment === 'Neutral').length;
  const critical = all.filter(r => r.severity === 'Critical').length;

  // Duplicates
  let duplicatesRemoved = 0;
  if (batchId) {
    const batchResult = await query(`SELECT duplicate_rows FROM upload_batches WHERE id = $1`, [batchId]);
    duplicatesRemoved = batchResult.rows[0]?.duplicate_rows || 0;
  } else {
    const batchStatsResult = await query(`SELECT COALESCE(SUM(duplicate_rows), 0) as total_duplicates FROM upload_batches`);
    duplicatesRemoved = batchStatsResult.rows[0]?.total_duplicates || 0;
  }

  // Latest batch
  const latestBatchResult = await query(`SELECT id, filename, created_at, processed_rows, duplicate_rows FROM upload_batches ORDER BY created_at DESC LIMIT 1`);
  const latestBatch = latestBatchResult.rows[0] || null;

  return {
    summary: {
      total,
      positive,
      negative,
      neutral,
      critical,
      duplicatesRemoved,
    },
    latestBatch,
    charts: {
      sentiment: sentimentDist,
      category: categoryDist,
      severity: severityDist,
      source: sourceDist,
      rating: ratingDist,
    },
    trends: {
      daily: dailyTrend.reverse(),
      weekly: weeklyTrend.reverse(),
    },
  };
}

async function getRepresentativeExamples() {
  const categories = ['Billing', 'Delivery', 'App Bug', 'Staff/Support', 'Other'];
  const examples = {};

  for (const cat of categories) {
    const result = await query(`
      SELECT feedback_text, sentiment, severity, summary
      FROM feedback_analysis
      WHERE category = $1
      ORDER BY CASE severity WHEN 'Critical' THEN 0 WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 ELSE 3 END
      LIMIT 3
    `, [cat]);
    examples[cat] = result.rows;
  }

  return examples;
}

function getRootCauses() {
  return {
    Delivery: [
      { cause: 'Late Delivery', subCauses: ['Traffic/Logistics', 'Weather Delays', 'Understaffed Couriers'] },
      { cause: 'Missing Items', subCauses: ['Warehouse Picking Error', 'Theft in Transit', 'Partial Shipment'] },
      { cause: 'Wrong Address', subCauses: ['Customer Data Error', 'System Mapping Issue', 'Courier Mistake'] },
    ],
    Billing: [
      { cause: 'Payment Failed', subCauses: ['Gateway Timeout', 'Bank Declined', 'Network Error'] },
      { cause: 'Refund Delay', subCauses: ['Manual Processing', 'Bank Hold', 'Verification Required'] },
      { cause: 'Double Charges', subCauses: ['Duplicate API Call', 'Retry Logic Bug', 'Session Timeout'] },
    ],
    'App Bug': [
      { cause: 'App Crash', subCauses: ['Memory Leak', 'Unhandled Exception', 'Device Incompatibility'] },
      { cause: 'Login Issues', subCauses: ['Session Expiry', 'OTP Failure', 'Password Reset Bug'] },
      { cause: 'Performance', subCauses: ['Heavy API Load', 'Unoptimized Queries', 'CDN Issues'] },
    ],
    'Staff/Support': [
      { cause: 'Slow Response', subCauses: ['High Ticket Volume', 'Understaffed', 'No Escalation Path'] },
      { cause: 'Rude Behavior', subCauses: ['Training Gap', 'Stress', 'Unclear Policy'] },
      { cause: 'No Resolution', subCauses: ['Complex Issue', 'No Authority', 'Miscommunication'] },
    ],
  };
}

async function getDuplicateIntelligence() {
  const batchesResult = await query(`
    SELECT id, filename, duplicate_rows, total_rows, created_at FROM upload_batches ORDER BY created_at DESC
  `, []);
  const batches = batchesResult.rows;

  const totalDuplicates = batches.reduce((sum, b) => sum + (b.duplicate_rows || 0), 0);

  // Find common complaint patterns
  const billingDupsResult = await query(`
    SELECT COUNT(*) as count FROM feedback_analysis WHERE category = 'Billing'
  `, []);
  const billingDups = billingDupsResult.rows[0];

  const deliveryDupsResult = await query(`
    SELECT COUNT(*) as count FROM feedback_analysis WHERE category = 'Delivery'
  `, []);
  const deliveryDups = deliveryDupsResult.rows[0];

  return {
    totalDuplicatesRemoved: totalDuplicates,
    batchBreakdown: batches.map(b => ({
      filename: b.filename,
      duplicates: b.duplicate_rows || 0,
      total: b.total_rows,
      rate: b.total_rows > 0 ? ((b.duplicate_rows || 0) / b.total_rows * 100).toFixed(1) : 0,
      date: b.created_at,
    })),
    clusterSummary: [
      { cluster: 'Payment Complaints', count: billingDups.count, description: 'Similar payment failure reports' },
      { cluster: 'Delivery Issues', count: deliveryDups.count, description: 'Similar delivery complaint patterns' },
    ],
  };
}

async function generateReport(format) {
  const analytics = await getAnalytics();
  const feedbackResult = await query('SELECT * FROM feedback_analysis LIMIT 100', []);
  const feedback = feedbackResult.rows;
  const insights = await generateInsights(feedback);

  return { analytics, insights, format };
}

module.exports = { getAnalytics, getRepresentativeExamples, getRootCauses, getDuplicateIntelligence, generateReport };

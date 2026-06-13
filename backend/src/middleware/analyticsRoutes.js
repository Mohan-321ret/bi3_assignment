const express = require('express');
const { query } = require('../db/database');
const { getAnalytics, getRootCauses, getDuplicateIntelligence } = require('../modules/reporting/reportingService');
const { generateInsights } = require('../modules/ai/aiService');
const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');

const router = express.Router();

// GET /api/analytics
router.get('/', async (req, res) => {
  try {
    const filters = {
      batchId: req.query.batchId,
      dateFrom: req.query.dateFrom,
      dateTo: req.query.dateTo,
    };
    const analytics = await getAnalytics(filters);
    res.json(analytics);
  } catch (err) {
    console.error('Analytics error:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/analytics/feedback - paginated list
router.get('/feedback', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const sentiment = req.query.sentiment;
    const category = req.query.category;
    const severity = req.query.severity;

    let where = 'WHERE 1=1';
    const params = [];
    let paramIndex = 1;

    if (sentiment) { where += ` AND sentiment = $${paramIndex}`; paramIndex++; params.push(sentiment); }
    if (category) { where += ` AND category = $${paramIndex}`; paramIndex++; params.push(category); }
    if (severity) { where += ` AND severity = $${paramIndex}`; paramIndex++; params.push(severity); }

    const totalResult = await query(`SELECT COUNT(*) as count FROM feedback_analysis ${where}`, params);
    const total = totalResult.rows[0].count;

    const rowsResult = await query(
      `SELECT * FROM feedback_analysis ${where} ORDER BY created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
      [...params, limit, offset]
    );
    const rows = rowsResult.rows;

    res.json({ data: rows, total, page, limit, pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/analytics/insights
router.get('/insights', async (req, res) => {
  try {
    const result = await query('SELECT * FROM feedback_analysis ORDER BY created_at DESC LIMIT 200', []);
    const feedback = result.rows;
    const insights = await generateInsights(feedback);
    res.json(insights);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/analytics/root-causes
router.get('/root-causes', (req, res) => {
  try {
    res.json(getRootCauses());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/analytics/duplicates
router.get('/duplicates', async (req, res) => {
  try {
    const data = await getDuplicateIntelligence();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/analytics/alerts
router.get('/alerts', async (req, res) => {
  try {
    const result = await query(`
      SELECT * FROM alerts ORDER BY created_at DESC LIMIT 50
    `, []);
    const alerts = result.rows;
    res.json(alerts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/analytics/alerts/:id/read
router.put('/alerts/:id/read', async (req, res) => {
  try {
    await query('UPDATE alerts SET is_read = $1 WHERE id = $2', [1, req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/analytics/ai-log
router.get('/ai-log', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    const totalResult = await query('SELECT COUNT(*) as count FROM ai_usage_log', []);
    const total = totalResult.rows[0].count;

    const logsResult = await query(`
      SELECT l.*, f.feedback_text, f.sentiment, f.category
      FROM ai_usage_log l
      LEFT JOIN feedback_analysis f ON l.feedback_id = f.id
      ORDER BY l.created_at DESC LIMIT $1 OFFSET $2
    `, [limit, offset]);
    const logs = logsResult.rows;

    res.json({ data: logs, total, page, limit, pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/analytics/report/excel
router.get('/report/excel', async (req, res) => {
  try {
    const result = await query('SELECT * FROM feedback_analysis ORDER BY created_at DESC', []);
    const feedback = result.rows;

    const wb = XLSX.utils.book_new();

    // All Feedback sheet
    const wsData = feedback.map(f => ({
      ID: f.id,
      Timestamp: f.timestamp,
      Source: f.source,
      Rating: f.rating,
      Feedback: f.feedback_text,
      Sentiment: f.sentiment,
      Category: f.category,
      Summary: f.summary,
      Confidence: f.confidence_score,
      Severity: f.severity,
    }));
    const ws = XLSX.utils.json_to_sheet(wsData);
    XLSX.utils.book_append_sheet(wb, ws, 'All Feedback');

    // Summary sheet
    const summaryData = [
      ['Metric', 'Value'],
      ['Total Records', feedback.length],
      ['Positive', feedback.filter(f => f.sentiment === 'Positive').length],
      ['Negative', feedback.filter(f => f.sentiment === 'Negative').length],
      ['Neutral', feedback.filter(f => f.sentiment === 'Neutral').length],
      ['Critical Issues', feedback.filter(f => f.severity === 'Critical').length],
      ['Billing', feedback.filter(f => f.category === 'Billing').length],
      ['Delivery', feedback.filter(f => f.category === 'Delivery').length],
      ['App Bug', feedback.filter(f => f.category === 'App Bug').length],
      ['Staff/Support', feedback.filter(f => f.category === 'Staff/Support').length],
    ];
    const wsSummary = XLSX.utils.aoa_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');

    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Disposition', 'attachment; filename="feedback-report.xlsx"');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buffer);
  } catch (err) {
    console.error('Excel report error:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/analytics/examples
router.get('/examples', async (req, res) => {
  try {
    const categories = ['Billing', 'Delivery', 'App Bug', 'Staff/Support', 'Other'];
    const examples = {};
    for (const cat of categories) {
      const result = await query(`
        SELECT feedback_text, sentiment, severity, summary, rating
        FROM feedback_analysis WHERE category = $1
        ORDER BY CASE severity WHEN 'Critical' THEN 0 WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 ELSE 3 END
        LIMIT 3
      `, [cat]);
      examples[cat] = result.rows;
    }
    res.json(examples);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

module.exports = router;

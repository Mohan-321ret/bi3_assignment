const csv = require('csv-parser');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { query } = require('../../db/database');
const { cleanFeedback } = require('../cleaning/cleaningService');
const { enrichFeedback } = require('../ai/aiService');

function detectSeparator(filePath) {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buffer = Buffer.alloc(4096);
    const bytesRead = fs.readSync(fd, buffer, 0, 4096, 0);
    fs.closeSync(fd);
    
    const text = buffer.toString('utf8', 0, bytesRead);
    const firstLine = text.split(/\r?\n/)[0];
    
    // Count occurrences of common delimiters
    const commaCount = (firstLine.match(/,/g) || []).length;
    const semicolonCount = (firstLine.match(/;/g) || []).length;
    const tabCount = (firstLine.match(/\t/g) || []).length;
    
    if (semicolonCount > commaCount && semicolonCount > tabCount) {
      return ';';
    }
    if (tabCount > commaCount && tabCount > semicolonCount) {
      return '\t';
    }
    return ',';
  } catch (err) {
    console.error('Delimiter detection failed:', err);
    return ','; // Default fallback
  }
}

async function parseCSV(filePath) {
  const separator = detectSeparator(filePath);
  return new Promise((resolve, reject) => {
    const rows = [];
    fs.createReadStream(filePath)
      .pipe(csv({ separator }))
      .on('data', (row) => rows.push(row))
      .on('end', () => resolve(rows))
      .on('error', reject);
  });
}

async function processUpload(filePath, filename) {
  const batchId = uuidv4();

  try {
    // Create batch record
    const rawRows = await parseCSV(filePath);

    await query(
      `INSERT INTO upload_batches (id, filename, total_rows, status) 
       VALUES ($1, $2, $3, $4)`,
      [batchId, filename, rawRows.length, 'processing']
    );

    // Clean data
    const { cleaned, stats } = cleanFeedback(rawRows);

    // Update batch with cleaning stats
    await query(
      `UPDATE upload_batches 
       SET cleaned_rows = $1, duplicate_rows = $2, invalid_rows = $3
       WHERE id = $4`,
      [
        cleaned.length,
        stats.exactDuplicates + stats.nearDuplicates,
        stats.emptyRows + stats.meaninglessRows + stats.invalidRatings,
        batchId
      ]
    );

    // AI Enrichment - process in batches of 5 to avoid rate limits
    const enriched = [];
    const BATCH_SIZE = 5;

    for (let i = 0; i < cleaned.length; i += BATCH_SIZE) {
      const batch = cleaned.slice(i, i + BATCH_SIZE);
      const results = await Promise.allSettled(
        batch.map(row => enrichFeedback(row, batchId))
      );
      for (const result of results) {
        if (result.status === 'fulfilled' && result.value) {
          enriched.push(result.value);
        }
      }
    }

    // Insert enriched data into DB (batch insert)
    for (const item of enriched) {
      await query(
        `INSERT INTO feedback_analysis 
         (id, timestamp, source, rating, feedback_text, sentiment, category, summary, confidence_score, severity, upload_batch, has_conflict, conflict_reason, all_categories, detected_language)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
        [
          item.id,
          item.timestamp,
          item.source,
          item.rating,
          item.feedback_text,
          item.sentiment,
          item.category,
          item.summary,
          item.confidence_score,
          item.severity,
          batchId,
          item.has_conflict ? 1 : 0,
          item.conflict_reason || null,
          item.all_categories ? JSON.stringify(item.all_categories) : null,
          item.detected_language || 'en'
        ]
      );
    }

    // Mark batch complete
    await query(
      `UPDATE upload_batches 
       SET processed_rows = $1, status = $2, completed_at = NOW()
       WHERE id = $3`,
      [enriched.length, 'completed', batchId]
    );

    // Generate alerts
    await generateAlerts(enriched, batchId);

    // Clean up uploaded file
    fs.unlink(filePath, () => {});

    return {
      batchId,
      stats: {
        ...stats,
        enriched: enriched.length,
      },
    };
  } catch (err) {
    // Mark batch as failed
    try {
      await query(
        `UPDATE upload_batches 
         SET status = $1, duplicate_rows = $2, completed_at = NOW()
         WHERE id = $3`,
        ['failed', 0, batchId]
      );
    } catch (e) {
      console.error('Error marking batch as failed:', e);
    }
    fs.unlink(filePath, () => {});
    throw err;
  }
}

async function generateAlerts(enriched, batchId) {
  if (!enriched.length) return;

  const total = enriched.length;
  const negative = enriched.filter(r => r.sentiment === 'Negative').length;
  const billing = enriched.filter(r => r.category === 'Billing').length;
  const delivery = enriched.filter(r => r.category === 'Delivery').length;
  const critical = enriched.filter(r => r.severity === 'Critical').length;

  const negativePct = (negative / total) * 100;
  if (negativePct > 60) {
    await query(
      `INSERT INTO alerts (type, message, severity, threshold, current_value, batch_id)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        'NEGATIVE_SENTIMENT',
        `🚨 Negative sentiment exceeded threshold: ${negativePct.toFixed(1)}% (threshold: 60%)`,
        'Critical',
        60,
        negativePct,
        batchId
      ]
    );
  }

  const billingPct = (billing / total) * 100;
  if (billingPct > 30) {
    await query(
      `INSERT INTO alerts (type, message, severity, threshold, current_value, batch_id)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        'BILLING_SPIKE',
        `🚨 Billing complaints spiked to ${billingPct.toFixed(1)}% of all complaints`,
        'High',
        30,
        billingPct,
        batchId
      ]
    );
  }

  const deliveryPct = (delivery / total) * 100;
  if (deliveryPct > 35) {
    await query(
      `INSERT INTO alerts (type, message, severity, threshold, current_value, batch_id)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        'DELIVERY_SPIKE',
        `🚨 Delivery complaints spiked to ${deliveryPct.toFixed(1)}% of all complaints`,
        'High',
        35,
        deliveryPct,
        batchId
      ]
    );
  }

  if (critical > 0) {
    await query(
      `INSERT INTO alerts (type, message, severity, threshold, current_value, batch_id)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        'CRITICAL_ISSUES',
        `🚨 ${critical} Critical severity issues detected in this batch`,
        'Critical',
        0,
        critical,
        batchId
      ]
    );
  }
}

module.exports = { processUpload, parseCSV };

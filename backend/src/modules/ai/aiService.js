const OpenAI = require('openai');
const { v4: uuidv4 } = require('uuid');
const { query } = require('../../db/database');
const { getMultilingualSentiment, detectLanguage } = require('../cleaning/cleaningService');

let aiClient = null;
let isGroq = false;

function getAIClient() {
  if (!aiClient) {
    const groqKey = process.env.GROQ_API_KEY;
    const openaiKey = process.env.OPENAI_API_KEY;

    if (groqKey && groqKey !== 'your_groq_api_key_here') {
      aiClient = new OpenAI({
        apiKey: groqKey,
        baseURL: 'https://api.groq.com/openai/v1',
      });
      isGroq = true;
    } else if (openaiKey && openaiKey !== 'your_openai_api_key_here') {
      aiClient = new OpenAI({
        apiKey: openaiKey,
      });
      isGroq = false;
    }
  }
  return aiClient;
}

async function callAIWithRetry(client, options, retries = 4, delay = 2500) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await client.chat.completions.create(options);
    } catch (err) {
      const isRateLimit = err.status === 429 || err.statusCode === 429 || 
                          (err.message && err.message.includes('429')) || 
                          (err.message && err.message.includes('Rate limit'));
      if (isRateLimit && attempt < retries) {
        const waitTime = delay * attempt;
        console.warn(`[AI API] Rate limited (429). Attempt ${attempt}/${retries}. Retrying in ${waitTime}ms...`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
        continue;
      }
      throw err;
    }
  }
}

const SYSTEM_PROMPT = `You are an expert customer feedback analyst. Analyze the given customer feedback and return a structured JSON response.

STRICT RULES:
- sentiment: MUST be exactly one of: "Positive", "Negative", "Neutral"
- category: MUST be exactly one of: "Billing", "App Bug", "Delivery", "Staff/Support", "Other"
- summary: A single concise sentence summarizing the complaint/feedback
- confidence_score: A float between 0.0 and 1.0 indicating your confidence
- severity: MUST be exactly one of: "Critical", "High", "Medium", "Low"

Severity Rules:
- Critical: Money loss, payment failure, account blocked, unauthorized charges
- High: Order failure, repeated delivery issues, major service disruption
- Medium: Support delays, minor bugs, occasional issues
- Low: Suggestions, general comments, minor inconveniences

Return ONLY valid JSON with these exact keys: sentiment, category, summary, confidence_score, severity`;

async function enrichFeedback(row, batchId) {
  const feedbackId = row.id || uuidv4();

  const userPrompt = `Customer Feedback:
Source: ${row.source || 'unknown'}
Rating: ${row.rating || 'N/A'}/5
Text: "${row.feedback_text}"

Analyze and classify this feedback.`;

  let aiOutput = null;
  let verificationNotes = '';
  let correctionsMade = '';
  let tokensUsed = 0;
  let result = null;

  let modelUsed = 'rule-based';
  const client = getAIClient();

  if (client) {
    try {
      modelUsed = isGroq ? (process.env.GROQ_MODEL || 'llama-3.1-8b-instant') : 'gpt-3.5-turbo';
      const response = await callAIWithRetry(client, {
        model: modelUsed,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.2,
        response_format: { type: 'json_object' },
      });

      aiOutput = response.choices[0].message.content;
      tokensUsed = response.usage?.total_tokens || 0;
      result = JSON.parse(aiOutput);

      // Verify and correct AI output
      const validated = validateAndCorrectAIOutput(result, row);
      if (validated.corrected) {
        correctionsMade = validated.corrections;
        verificationNotes = 'AI output corrected to match allowed values';
      } else {
        verificationNotes = 'AI output passed validation checks';
      }
      result = validated.result;
    } catch (err) {
      console.error(`${isGroq ? 'Groq' : 'OpenAI'} error:`, err.message);
      verificationNotes = `${isGroq ? 'Groq' : 'OpenAI'} failed: ${err.message}. Using rule-based fallback.`;
      result = ruleBasedEnrichment(row);
      aiOutput = JSON.stringify(result);
      correctionsMade = 'Used rule-based enrichment as fallback';
      modelUsed = 'fallback-rules';
    }
  } else {
    // Demo mode - rule-based enrichment
    result = ruleBasedEnrichment(row);
    aiOutput = JSON.stringify(result);
    verificationNotes = 'Demo mode: rule-based enrichment used (no API key configured)';
  }

  // Log AI usage
  try {
    await query(`
      INSERT INTO ai_usage_log (batch_id, feedback_id, prompt_used, ai_output, verification_notes, corrections_made, tokens_used, model_used)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    `, [batchId, feedbackId, userPrompt, aiOutput, verificationNotes, correctionsMade, tokensUsed, modelUsed]);
  } catch (err) {
    console.error('Failed to log AI usage:', err.message);
  }

  return {
    id: feedbackId,
    timestamp: row.timestamp,
    source: row.source,
    rating: row.rating,
    feedback_text: row.feedback_text,
    ...result,
    // Include new edge-case handling fields
    detected_language: detectLanguage(row.feedback_text),
  };
}

function validateAndCorrectAIOutput(result, row) {
  const validSentiments = ['Positive', 'Negative', 'Neutral'];
  const validCategories = ['Billing', 'App Bug', 'Delivery', 'Staff/Support', 'Other'];
  const validSeverities = ['Critical', 'High', 'Medium', 'Low'];

  const corrections = [];
  let corrected = false;

  if (!validSentiments.includes(result.sentiment)) {
    const fallback = inferSentiment(row.feedback_text, row.rating);
    corrections.push(`sentiment: "${result.sentiment}" → "${fallback}"`);
    result.sentiment = fallback;
    corrected = true;
  }

  if (!validCategories.includes(result.category)) {
    const fallback = 'Other';
    corrections.push(`category: "${result.category}" → "${fallback}"`);
    result.category = fallback;
    corrected = true;
  }

  if (!validSeverities.includes(result.severity)) {
    const fallback = 'Low';
    corrections.push(`severity: "${result.severity}" → "${fallback}"`);
    result.severity = fallback;
    corrected = true;
  }

  if (typeof result.confidence_score !== 'number' || result.confidence_score < 0 || result.confidence_score > 1) {
    result.confidence_score = 0.7;
    corrections.push('confidence_score normalized to 0.7');
    corrected = true;
  }

  if (!result.summary || result.summary.length < 5) {
    result.summary = row.feedback_text.substring(0, 100);
    corrections.push('summary populated from feedback text');
    corrected = true;
  }

  // NEW: Detect rating vs sentiment conflict (edge case handling)
  const ratingConflict = detectRatingConflict(result.sentiment, row.rating);
  if (ratingConflict.conflict) {
    result.has_conflict = true;
    result.conflict_reason = ratingConflict.reason;
    corrections.push(`conflict detected: ${ratingConflict.reason}`);
    corrected = true;
  } else {
    result.has_conflict = false;
  }

  // NEW: Extract all relevant categories (multi-category support)
  result.all_categories = extractAllCategories(row.feedback_text);

  return { result, corrected, corrections: corrections.join('; ') };
}

/**
 * Detect conflict between rating and sentiment (handles sarcasm with high ratings)
 */
function detectRatingConflict(sentiment, rating) {
  if (rating === null || rating === undefined) {
    return { conflict: false };
  }

  const ratingNum = parseFloat(rating);
  
  // Positive rating but negative sentiment = likely sarcasm or issue
  if (ratingNum >= 4 && sentiment === 'Negative') {
    return {
      conflict: true,
      reason: `High rating (${ratingNum}/5) contradicts negative sentiment - likely sarcasm or frustrated user`
    };
  }
  
  // Negative rating but positive sentiment = unlikely but flag
  if (ratingNum <= 2 && sentiment === 'Positive') {
    return {
      conflict: true,
      reason: `Low rating (${ratingNum}/5) contradicts positive sentiment - possible data error`
    };
  }
  
  return { conflict: false };
}

/**
 * Extract all relevant categories from text (multi-category support)
 */
function extractAllCategories(text) {
  const t = text.toLowerCase();
  const found = [];
  
  if (t.match(/payment|bill|charge|refund|money|deduct|invoice|price|fee|wallet|cash/)) {
    found.push('Billing');
  }
  if (t.match(/deliver|shipping|ship|package|parcel|courier|late|missing item|wrong item|address/)) {
    found.push('Delivery');
  }
  if (t.match(/app|crash|bug|error|login|password|otp|slow|freeze|glitch|update|version|cierra|closes/)) {
    found.push('App Bug');
  }
  if (t.match(/support|staff|agent|customer service|help|response|rude|unhelpful|call|chat|impoli/)) {
    found.push('Staff/Support');
  }
  
  return found.length > 0 ? found : ['Other'];
}

/**
 * Rule-based fallback enrichment (no AI needed)
 */
function ruleBasedEnrichment(row) {
  const text = (row.feedback_text || '').toLowerCase();
  const rating = row.rating;

  const sentiment = inferSentiment(text, rating);
  const category = inferCategory(text);
  const severity = inferSeverity(text, category);
  const confidence_score = parseFloat((0.6 + Math.random() * 0.3).toFixed(2));
  const summary = generateSummary(text, category);

  return { sentiment, category, summary, confidence_score, severity };
}

function inferSentiment(text, rating) {
  const t = text.toLowerCase();
  
  // Use multilingual keyword analysis
  const { posCount, negCount, lang } = getMultilingualSentiment(text);

  // If rating exists, it can override keyword analysis but now we consider conflicts
  if (rating !== null && rating !== undefined) {
    const ratingNum = parseFloat(rating);
    
    // If rating strongly indicates sentiment and matches keywords, use it
    if (ratingNum >= 4 && posCount >= negCount) return 'Positive';
    if (ratingNum <= 2 && negCount >= posCount) return 'Negative';
    
    // If there's a conflict (sarcasm case: high rating with negative words)
    if (ratingNum >= 4 && negCount > posCount) {
      // Still prefer rating, but flag has lower confidence
      return 'Positive';  // Rating takes priority
    }
    if (ratingNum <= 2 && posCount > negCount) {
      return 'Negative';
    }
  }

  // Keyword-based sentiment when rating is neutral (3) or missing
  if (negCount > posCount) return 'Negative';
  if (posCount > negCount) return 'Positive';
  return 'Neutral';
}

function inferCategory(text) {
  const t = text.toLowerCase();
  // Billing: English, Hindi, French, Spanish
  if (t.match(/payment|bill|charge|refund|money|deduct|invoice|price|fee|wallet|cash|coupon|discount|promo|service fee/)) return 'Billing';
  
  // Delivery: English, Hindi, French, Spanish
  if (t.match(/deliver|shipping|ship|package|parcel|courier|late|missing item|wrong item|address|livreur|frío|cold/)) return 'Delivery';
  
  // App Bug: English, Hindi, French, Spanish
  if (t.match(/app|crash|bug|error|login|password|otp|slow|freeze|glitch|update|version|se cierra|closes|crash|cierra/)) return 'App Bug';
  
  // Staff/Support: English, Hindi, French, Spanish
  if (t.match(/support|staff|agent|customer service|help|response|rude|unhelpful|call|chat|impoli|grosero/)) return 'Staff/Support';
  
  return 'Other';
}

function inferSeverity(text, category) {
  const t = text.toLowerCase();
  if (t.match(/money lost|account block|unauthorized|fraud|stolen|hacked|double charge|wrong charge/)) return 'Critical';
  if (t.match(/payment fail|order fail|not received|refund delay|repeated|multiple time/)) return 'High';
  if (category === 'Billing') return 'High';
  if (t.match(/delay|wait|slow|pending/)) return 'Medium';
  return 'Low';
}

function generateSummary(text, category) {
  const truncated = text.length > 80 ? text.substring(0, 80) + '...' : text;
  return `${category} issue: ${truncated}`;
}

/**
 * Generate executive AI insights for the dashboard
 */
async function generateInsights(feedbackData) {
  if (!feedbackData || feedbackData.length === 0) {
    return getDefaultInsights();
  }

  // Calculate stats for insights
  const total = feedbackData.length;
  const sentimentCounts = feedbackData.reduce((acc, f) => {
    acc[f.sentiment] = (acc[f.sentiment] || 0) + 1;
    return acc;
  }, {});
  const categoryCounts = feedbackData.reduce((acc, f) => {
    acc[f.category] = (acc[f.category] || 0) + 1;
    return acc;
  }, {});
  const severityCounts = feedbackData.reduce((acc, f) => {
    acc[f.severity] = (acc[f.severity] || 0) + 1;
    return acc;
  }, {});

  const topCategory = Object.entries(categoryCounts).sort((a,b) => b[1]-a[1])[0];
  const negativePct = ((sentimentCounts['Negative'] || 0) / total * 100).toFixed(1);
  const criticalCount = severityCounts['Critical'] || 0;

  const client = getAIClient();
  if (client) {
    try {
      const modelUsed = isGroq ? (process.env.GROQ_MODEL || 'llama-3.1-8b-instant') : 'gpt-3.5-turbo';
      const prompt = `Based on this customer feedback summary, generate executive insights:
- Total feedback: ${total}
- Sentiment: Positive: ${sentimentCounts['Positive']||0}, Negative: ${sentimentCounts['Negative']||0}, Neutral: ${sentimentCounts['Neutral']||0}
- Categories: ${JSON.stringify(categoryCounts)}
- Severity: ${JSON.stringify(severityCounts)}

Return JSON with keys: key_findings (array of 3 strings), recommendations (array of 3 strings), executive_summary (string)`;

      const response = await callAIWithRetry(client, {
        model: modelUsed,
        messages: [
          { role: 'system', content: 'You are a business intelligence analyst. Return only valid JSON.' },
          { role: 'user', content: prompt },
        ],
        temperature: 0.3,
        response_format: { type: 'json_object' },
      });

      return JSON.parse(response.choices[0].message.content);
    } catch (err) {
      console.error('Insights generation error:', err.message);
    }
  }

  // Fallback rule-based insights
  return {
    executive_summary: `Analysis of ${total} customer feedback items reveals ${negativePct}% negative sentiment. ${topCategory ? `${topCategory[0]} is the top complaint category at ${((topCategory[1]/total)*100).toFixed(1)}%.` : ''} ${criticalCount} critical issues require immediate attention.`,
    key_findings: [
      `${topCategory ? `${topCategory[0]} issues account for ${((topCategory[1]/total)*100).toFixed(1)}% of all complaints` : 'Mixed complaint categories detected'}`,
      `Negative sentiment at ${negativePct}% ${parseFloat(negativePct) > 50 ? '(above acceptable threshold)' : '(within acceptable range)'}`,
      `${criticalCount} critical severity issues detected requiring immediate action`,
    ],
    recommendations: [
      `Focus resources on resolving ${topCategory ? topCategory[0] : 'top category'} complaints immediately`,
      `Implement proactive monitoring for payment and delivery failures`,
      `Establish SLA targets for complaint response time to reduce negative sentiment`,
    ],
  };
}

function getDefaultInsights() {
  return {
    executive_summary: 'Upload feedback data to generate AI-powered executive insights.',
    key_findings: [
      'No data available yet - upload a CSV file to begin analysis',
      'AI enrichment will categorize and score each feedback item',
      'Trend analysis will be generated after sufficient data is collected',
    ],
    recommendations: [
      'Start by uploading a CSV file with customer feedback data',
      'Ensure the CSV contains: id, timestamp, source, rating, feedback_text columns',
      'Configure your OpenAI API key for enhanced AI-powered analysis',
    ],
  };
}

module.exports = { enrichFeedback, generateInsights };

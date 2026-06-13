const stringSimilarity = require('string-similarity');
const crypto = require('crypto');
const { query } = require('../../db/database');

// FALLBACK: Hardcoded keywords (used only if database unavailable)
const FALLBACK_KEYWORDS = {
  positive: {
    en: ['great', 'excellent', 'good', 'happy', 'satisfied', 'love', 'perfect', 'amazing', 'awesome', 'thanks', 'wonderful', 'fantastic', 'superb', 'best'],
    hi: ['acchi', 'acha', 'badiya', 'shabbash', 'shukriya', 'bahut-acha', 'ekdum-theek', 'waah'],
    fr: ['excellent', 'bien', 'super', 'fantastique', 'merveilleux', 'magnifique', 'ravissant', 'bravo'],
    es: ['excelente', 'bueno', 'genial', 'maravilloso', 'perfecto', 'fantástico', 'increíble', 'muchas-gracias'],
    de: ['ausgezeichnet', 'gut', 'wunderbar', 'fantastisch', 'hervorragend', 'super'],
    ta: ['nalla', 'romba-nalla', 'super', 'sandu', 'arumainana'],
    kn: ['hege', 'sundara', 'bere', 'manchada'],
    te: ['manchidi', 'evvari', 'bagundi', 'leni'],
  },
  negative: {
    en: ['bad', 'terrible', 'worst', 'awful', 'disappointed', 'failed', 'broken', 'issue', 'problem', 'error', 'wrong', 'missing', 'delayed', 'charged', 'refund', 'cancel', 'crash', 'bug', 'poor', 'rude'],
    hi: ['bura', 'bekaar', 'ghatia', 'nalayak', 'shikayat', 'musibat', 'ghatiaa', 'kharab', 'theek-nahi'],
    fr: ['mauvais', 'terrible', 'horrible', 'nul', 'décevant', 'problème', 'erreur', 'impoli', 'froid'],
    es: ['malo', 'terrible', 'horrible', 'decepcionante', 'problema', 'error', 'frio', 'grosero', 'cierra-sola'],
    de: ['schlecht', 'furchtbar', 'schrecklich', 'Problem', 'Fehler', 'enttäuscht'],
    ta: ['kettai', 'paavam', 'sadhakku-ilai', 'ketta', 'mun'],
    kn: ['kempu', 'saradakke', 'huttada'],
    te: ['kharabandi', 'manchiga', 'ledu'],
  }
};

// In-memory cache for keywords (loaded from DB)
let keywordsCache = null;
let languageConfigCache = null;
let cacheLastUpdated = 0;
const CACHE_TTL = 60 * 60 * 1000; // 1 hour

/**
 * Load keywords from database (with caching)
 */
async function loadKeywordsFromDb() {
  try {
    // Check if cache is still valid
    if (keywordsCache && (Date.now() - cacheLastUpdated) < CACHE_TTL) {
      return keywordsCache;
    }
    
    const result = await query(`
      SELECT language_code, sentiment, keyword 
      FROM language_keywords 
      ORDER BY weight DESC
    `, []);
    
    const rows = result.rows;
    const keywords = { positive: {}, negative: {} };
    
    for (const row of rows) {
      const lang = row.language_code;
      const sent = row.sentiment;
      
      if (!keywords[sent][lang]) {
        keywords[sent][lang] = [];
      }
      keywords[sent][lang].push(row.keyword);
    }
    
    keywordsCache = keywords;
    cacheLastUpdated = Date.now();
    console.log('[Keywords] Loaded from database, cached for 1 hour');
    return keywords;
  } catch (err) {
    console.error('[Keywords] Database load failed, using fallback:', err.message);
    return FALLBACK_KEYWORDS;
  }
}

/**
 * Load language configuration from database
 */
async function loadLanguageConfig() {
  try {
    const result = await query(`
      SELECT language_code, script_pattern, common_words 
      FROM language_config 
      WHERE is_enabled = 1
    `, []);
    
    const rows = result.rows;
    const config = {};
    for (const row of rows) {
      config[row.language_code] = {
        scriptPattern: row.script_pattern ? new RegExp(row.script_pattern) : null,
        commonWords: row.common_words ? row.common_words.split(',') : []
      };
    }
    
    languageConfigCache = config;
    return config;
  } catch (err) {
    console.error('[Language Config] Database load failed:', err.message);
    return {};
  }
}

/**
 * ADD NEW KEYWORD dynamically (for admin panel / API)
 */
async function addKeyword(languageCode, sentiment, keyword, weight = 1.0) {
  try {
    await query(`
      INSERT INTO language_keywords 
      (language_code, sentiment, keyword, weight, created_at, updated_at)
      VALUES ($1, $2, $3, $4, NOW(), NOW())
      ON CONFLICT (language_code, sentiment, keyword) DO UPDATE SET
      weight = $4, updated_at = NOW()
    `, [languageCode, sentiment, keyword, weight]);
    
    // Invalidate cache
    keywordsCache = null;
    console.log(`[Keywords] Added: ${languageCode}/${sentiment}/${keyword}`);
    return true;
  } catch (err) {
    console.error('[Keywords] Failed to add keyword:', err.message);
    return false;
  }
}

/**
 * DELETE KEYWORD dynamically
 */
async function removeKeyword(languageCode, sentiment, keyword) {
  try {
    await query(`
      DELETE FROM language_keywords 
      WHERE language_code = $1 AND sentiment = $2 AND keyword = $3
    `, [languageCode, sentiment, keyword]);
    
    // Invalidate cache
    keywordsCache = null;
    console.log(`[Keywords] Removed: ${languageCode}/${sentiment}/${keyword}`);
    return true;
  } catch (err) {
    console.error('[Keywords] Failed to remove keyword:', err.message);
    return false;
  }
}

/**
 * GET ALL KEYWORDS for a language
 */
async function getKeywordsForLanguage(languageCode) {
  const keywords = await loadKeywordsFromDb();
  return {
    positive: keywords.positive[languageCode] || [],
    negative: keywords.negative[languageCode] || []
  };
}

/**
 * GET SUPPORTED LANGUAGES
 */
async function getSupportedLanguages() {
  const keywords = await loadKeywordsFromDb();
  const languages = new Set();
  
  for (const sentiment in keywords) {
    for (const lang in keywords[sentiment]) {
      languages.add(lang);
    }
  }
  
  return Array.from(languages);
}
 /**
  * * Mojibake pattern: multiple bytes in Latin-1 extended range (0xC0-0xFF) that form UTF-8 sequences
 */
function isMojibake(text) {
  if (!text || typeof text !== 'string') return false;
  
  // Count UTF-8 misinterpretation patterns
  // UTF-8 2-byte sequence: C0-DF followed by 80-BF
  const mojibakePattern = /[\u00C0-\u00DF][\u0080-\u00BF]/g;
  const matches = text.match(mojibakePattern) || [];
  
  // If >30% of text contains these patterns, likely Mojibake
  return matches.length > text.length * 0.15;
}

/**
 * Attempt to fix Mojibake by re-encoding UTF-8 to Latin-1
 */
function fixMojibake(text) {
  if (!isMojibake(text)) return text;
  
  try {
    // Convert string to buffer assuming Latin-1, then decode as UTF-8
    const buffer = Buffer.from(text, 'latin1');
    const fixed = buffer.toString('utf8');
    
    // Validate result is reasonable (not more mojibake)
    if (!isMojibake(fixed) && fixed.length > 2) {
      return fixed;
    }
  } catch (e) {
    // If conversion fails, return original
  }
  return text;
}

/**
 * Detect language from text (simple heuristic)
 */
function detectLanguage(text) {
  if (!text) return 'en';
  
  const t = text.toLowerCase();
  // Devanagari script (Hindi)
  if (/[\u0900-\u097F]/.test(text)) return 'hi';
  // Common Hindi words
  if (/\b(hai|hain|kya|nahi|acha|bahut)\b/.test(t)) return 'hi';
  
  // Common French accents and words
  if (/[àâäéèêëïîôöùûüœæç]|\\b(le|la|de|et|ou|très|très|bien)\\b/.test(t)) return 'fr';
  
  // Common Spanish accents and words
  if (/[áéíóúñ¿¡]|\b(el|la|es|que|pero|también|cada|siempre)\b/.test(t)) return 'es';
  
  // German umlauts and words
  if (/[äöüß]|\b(der|die|das|und|ist|nicht)\b/.test(t)) return 'de';
  
  return 'en'; // Default to English
}

/**
 * Get multilingual sentiment score based on keyword matching
 * NOW: Loads from database (dynamic), falls back to hardcoded
 */
function getMultilingualSentiment(text) {
  if (!text) return { lang: 'en', posCount: 0, negCount: 0 };
  
  const lang = detectLanguage(text);
  const t = text.toLowerCase();
  
  // Load keywords from database (or use fallback if unavailable)
  const keywords = loadKeywordsFromDb();
  
  const posKeywords = keywords.positive[lang] || keywords.positive['en'] || [];
  const negKeywords = keywords.negative[lang] || keywords.negative['en'] || [];
  
  const posCount = posKeywords.filter(w => t.includes(w)).length;
  const negCount = negKeywords.filter(w => t.includes(w)).length;
  
  return { lang, posCount, negCount };
}

/**
 * Normalize various timestamp formats to YYYY-MM-DD HH:mm:ss
 */
function normalizeTimestamp(ts) {
  if (!ts || typeof ts !== 'string') return null;
  ts = ts.trim();

  // Already ISO format
  const isoMatch = ts.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const d = new Date(ts);
    if (!isNaN(d)) return formatDate(d);
  }

  // DD/MM/YYYY or MM/DD/YYYY
  const slashMatch = ts.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (slashMatch) {
    const [, a, b, y] = slashMatch;
    // Try MM/DD/YYYY
    const d = new Date(`${y}-${b.padStart(2,'0')}-${a.padStart(2,'0')}`);
    if (!isNaN(d)) return formatDate(d);
  }

  // Month name formats: May 12, 2025
  const namedMatch = ts.match(/^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})/);
  if (namedMatch) {
    const d = new Date(ts);
    if (!isNaN(d)) return formatDate(d);
  }

  // Try direct parse
  const d = new Date(ts);
  if (!isNaN(d)) return formatDate(d);

  return null;
}

function formatDate(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function isMeaningless(text) {
  if (!text || typeof text !== 'string') return true;
  const t = text.trim();
  if (t.length < 3) return true;
  return MEANINGLESS_PATTERNS.some(p => p.test(t));
}

function validateRating(rating) {
  if (rating === null || rating === undefined || rating === '') return null;
  if (typeof rating === 'string') {
    const cleanedRating = rating.toLowerCase().trim();
    if (cleanedRating === 'one' || cleanedRating === '1 star') return 1;
    if (cleanedRating === 'two' || cleanedRating === '2 stars') return 2;
    if (cleanedRating === 'three' || cleanedRating === '3 stars') return 3;
    if (cleanedRating === 'four' || cleanedRating === '4 stars') return 4;
    if (cleanedRating === 'five' || cleanedRating === '5 stars') return 5;
  }
  const r = parseFloat(rating);
  if (isNaN(r)) return null;
  if (r < 1 || r > 5) return null;
  return r;
}

/**
 * Clean an array of raw feedback rows
 * Returns { cleaned, stats }
 */
function cleanFeedback(rows) {
  const stats = {
    total: rows.length,
    exactDuplicates: 0,
    nearDuplicates: 0,
    emptyRows: 0,
    meaninglessRows: 0,
    invalidRatings: 0,
    cleaned: 0,
  };

  // Step 1: Trim fields, strip BOM/control chars, fix Mojibake, and normalize keys/values
  let processed = rows.map(row => {
    const cleaned = {};
    for (const key of Object.keys(row)) {
      // Strip BOM and non-printable control characters from the header key
      const cleanedKey = key.replace(/^\uFEFF/g, '').replace(/[\u0000-\u001F\u007F-\u009F]/g, '').trim().toLowerCase();
      let val = row[key];
      if (typeof val === 'string') {
        // Strip BOM and control characters from string values
        val = val.replace(/^\uFEFF/g, '').replace(/[\u0000-\u001F\u007F-\u009F]/g, '').trim();
        // Fix Mojibake (UTF-8 corruption)
        val = fixMojibake(val);
      }
      cleaned[cleanedKey] = val;
    }

    const mapped = {};
    
    // Find feedback_text (required)
    const feedbackKeys = ['feedback_text', 'feedback text', 'feedback', 'text', 'review', 'comment', 'comments', 'message', 'description', 'body', 'content'];
    const foundFeedbackKey = Object.keys(cleaned).find(k => feedbackKeys.includes(k));
    mapped['feedback_text'] = foundFeedbackKey ? cleaned[foundFeedbackKey] : '';

    // Find rating
    const ratingKeys = ['rating', 'stars', 'score', 'rating_value', 'rating value', 'rate'];
    const foundRatingKey = Object.keys(cleaned).find(k => ratingKeys.includes(k));
    mapped['rating'] = foundRatingKey ? cleaned[foundRatingKey] : undefined;

    // Find timestamp
    const timestampKeys = ['timestamp', 'time', 'date', 'created_at', 'created', 'datetime'];
    const foundTimestampKey = Object.keys(cleaned).find(k => timestampKeys.includes(k));
    mapped['timestamp'] = foundTimestampKey ? cleaned[foundTimestampKey] : undefined;

    // Find source
    const sourceKeys = ['source', 'platform', 'channel', 'medium', 'origin'];
    const foundSourceKey = Object.keys(cleaned).find(k => sourceKeys.includes(k));
    mapped['source'] = foundSourceKey ? cleaned[foundSourceKey] : undefined;

    // Find id
    const idKeys = ['id', 'uuid', 'index', 'no', 'no.', 'number', 'feedback_id'];
    const foundIdKey = Object.keys(cleaned).find(k => idKeys.includes(k));
    mapped['id'] = foundIdKey ? cleaned[foundIdKey] : undefined;

    return mapped;
  });

  // Step 2: Remove empty rows (no feedback_text)
  const nonEmpty = [];
  for (const row of processed) {
    const text = row['feedback_text'] || '';
    if (!text || text.trim().length === 0) {
      stats.emptyRows++;
      continue;
    }
    row['feedback_text'] = text.trim();
    nonEmpty.push(row);
  }

  // Step 3: Remove meaningless rows
  const meaningful = [];
  for (const row of nonEmpty) {
    if (isMeaningless(row['feedback_text'])) {
      stats.meaninglessRows++;
      continue;
    }
    meaningful.push(row);
  }

  // Step 4: Remove exact duplicates by feedback_text
  const seenTexts = new Map();
  const noExact = [];
  for (const row of meaningful) {
    const key = row['feedback_text'].toLowerCase().replace(/\s+/g,' ').trim();
    if (seenTexts.has(key)) {
      stats.exactDuplicates++;
      continue;
    }
    seenTexts.set(key, true);
    noExact.push(row);
  }

  // Step 5: Remove near-duplicates (similarity > 0.9)
  const texts = noExact.map(r => r['feedback_text'].toLowerCase());
  const isDuplicate = new Array(noExact.length).fill(false);
  for (let i = 0; i < texts.length; i++) {
    if (isDuplicate[i]) continue;
    for (let j = i + 1; j < texts.length; j++) {
      if (isDuplicate[j]) continue;
      const sim = stringSimilarity.compareTwoStrings(texts[i], texts[j]);
      if (sim > 0.9) {
        isDuplicate[j] = true;
        stats.nearDuplicates++;
      }
    }
  }
  const noNearDup = noExact.filter((_, i) => !isDuplicate[i]);

  // Step 6: Normalize timestamps & validate ratings, ensuring unique IDs
  const final = [];
  const seenIds = new Set();
  for (const row of noNearDup) {
    const normalizedTs = normalizeTimestamp(row['timestamp']);
    const validRating = validateRating(row['rating']);

    if (row['rating'] !== undefined && validRating === null) {
      stats.invalidRatings++;
    }

    let finalId = row['id'];
    if (!finalId || seenIds.has(String(finalId))) {
      finalId = crypto.randomUUID();
    }
    seenIds.add(String(finalId));

    final.push({
      id: finalId,
      timestamp: normalizedTs || new Date().toISOString().replace('T',' ').split('.')[0],
      source: (row['source'] || 'unknown').toLowerCase().replace(/\s+/g,'_'),
      rating: validRating,
      feedback_text: row['feedback_text'],
    });
  }

  stats.cleaned = final.length;
  return { cleaned: final, stats };
}

module.exports = { 
  cleanFeedback, 
  normalizeTimestamp, 
  isMeaningless, 
  getMultilingualSentiment, 
  detectLanguage, 
  fixMojibake,
  // NEW: Dynamic keyword management functions
  loadKeywordsFromDb,
  loadLanguageConfig,
  addKeyword,
  removeKeyword,
  getKeywordsForLanguage,
  getSupportedLanguages
};

const express = require('express');
const router = express.Router();
const { 
  addKeyword, 
  removeKeyword, 
  getKeywordsForLanguage, 
  getSupportedLanguages,
  loadKeywordsFromDb 
} = require('../modules/cleaning/cleaningService');
const { query } = require('../db/database');

/**
 * GET /keywords/languages
 * Get list of all supported languages
 */
router.get('/languages', (req, res) => {
  try {
    const languages = getSupportedLanguages();
    res.json({
      success: true,
      languages,
      count: languages.length
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /keywords/:language
 * Get all keywords for a specific language
 */
router.get('/:language', (req, res) => {
  try {
    const { language } = req.params;
    const keywords = getKeywordsForLanguage(language);
    
    res.json({
      success: true,
      language,
      positive: keywords.positive,
      negative: keywords.negative,
      total_positive: keywords.positive.length,
      total_negative: keywords.negative.length
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /keywords/add
 * Add a new keyword
 * Body: { language_code, sentiment, keyword, weight }
 */
router.post('/add', (req, res) => {
  try {
    const { language_code, sentiment, keyword, weight = 1.0 } = req.body;
    
    // Validate
    if (!language_code || !sentiment || !keyword) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: language_code, sentiment, keyword'
      });
    }
    
    if (!['positive', 'negative'].includes(sentiment)) {
      return res.status(400).json({
        success: false,
        error: 'sentiment must be "positive" or "negative"'
      });
    }
    
    const result = addKeyword(language_code, sentiment, keyword, weight);
    
    if (result) {
      res.json({
        success: true,
        message: `Added keyword "${keyword}" to ${language_code}/${sentiment}`,
        keyword: { language_code, sentiment, keyword, weight }
      });
    } else {
      res.status(500).json({
        success: false,
        error: 'Failed to add keyword'
      });
    }
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * DELETE /keywords/:language/:sentiment/:keyword
 * Remove a keyword
 */
router.delete('/:language/:sentiment/:keyword', (req, res) => {
  try {
    const { language, sentiment, keyword } = req.params;
    
    if (!['positive', 'negative'].includes(sentiment)) {
      return res.status(400).json({
        success: false,
        error: 'sentiment must be "positive" or "negative"'
      });
    }
    
    const result = removeKeyword(language, sentiment, keyword);
    
    if (result) {
      res.json({
        success: true,
        message: `Removed keyword "${keyword}" from ${language}/${sentiment}`
      });
    } else {
      res.status(500).json({
        success: false,
        error: 'Failed to remove keyword'
      });
    }
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /keywords/language-config
 * Add or update language configuration
 * Body: { language_code, language_name, script_pattern, common_words }
 */
router.post('/language-config', async (req, res) => {
  try {
    const { language_code, language_name, script_pattern, common_words } = req.body;
    
    if (!language_code || !language_name) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: language_code, language_name'
      });
    }
    
    await query(`
      INSERT INTO language_config 
      (language_code, language_name, script_pattern, common_words, created_at, updated_at)
      VALUES ($1, $2, $3, $4, NOW(), NOW())
      ON CONFLICT (language_code) DO UPDATE SET
      language_name = $2, script_pattern = $3, common_words = $4, updated_at = NOW()
    `, [language_code, language_name, script_pattern || null, common_words || null]);
    
    res.json({
      success: true,
      message: `Language config saved for ${language_code}`,
      config: { language_code, language_name, script_pattern, common_words }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /keywords/export/:language
 * Export keywords for a language as CSV
 */
router.get('/export/:language', async (req, res) => {
  try {
    const { language } = req.params;
    
    const result = await query(`
      SELECT sentiment, keyword, weight
      FROM language_keywords
      WHERE language_code = $1
      ORDER BY sentiment, weight DESC
    `, [language]);
    
    const rows = result.rows;
    
    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: `No keywords found for language: ${language}`
      });
    }
    
    // Create CSV
    const csv = 'sentiment,keyword,weight\n' + 
      rows.map(r => `${r.sentiment},"${r.keyword}",${r.weight}`).join('\n');
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="keywords_${language}.csv"`);
    res.send(csv);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /keywords/import
 * Import keywords from CSV
 * Body: FormData with file
 */
router.post('/import', express.json({ limit: '10mb' }), async (req, res) => {
  try {
    const { language_code, keywords_data } = req.body;
    
    if (!language_code || !Array.isArray(keywords_data)) {
      return res.status(400).json({
        success: false,
        error: 'Missing fields: language_code, keywords_data (array)'
      });
    }
    
    let added = 0;
    
    for (const item of keywords_data) {
      const { sentiment, keyword, weight = 1.0 } = item;
      
      if (!sentiment || !keyword) continue;
      
      try {
        await query(`
          INSERT INTO language_keywords 
          (language_code, sentiment, keyword, weight, created_at, updated_at)
          VALUES ($1, $2, $3, $4, NOW(), NOW())
          ON CONFLICT (language_code, sentiment, keyword) DO UPDATE SET
          weight = $4, updated_at = NOW()
        `, [language_code, sentiment, keyword, weight]);
        added++;
      } catch (e) {
        // Skip duplicates
      }
    }
    
    res.json({
      success: true,
      message: `Imported ${added} keywords for language ${language_code}`,
      keywords_added: added
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /keywords/stats
 * Get statistics about keywords
 */
router.get('/stats', async (req, res) => {
  try {
    const totalResult = await query('SELECT COUNT(*) as count FROM language_keywords', []);
    const totalKeywords = totalResult.rows[0].count;
    
    const byLanguageResult = await query(`
      SELECT language_code, sentiment, COUNT(*) as count
      FROM language_keywords
      GROUP BY language_code, sentiment
    `, []);
    const byLanguage = byLanguageResult.rows;
    
    const byLanguageSummary = {};
    for (const row of byLanguage) {
      if (!byLanguageSummary[row.language_code]) {
        byLanguageSummary[row.language_code] = { positive: 0, negative: 0 };
      }
      byLanguageSummary[row.language_code][row.sentiment] = row.count;
    }
    
    res.json({
      success: true,
      total_keywords: totalKeywords,
      by_language: byLanguageSummary,
      languages_count: Object.keys(byLanguageSummary).length
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;

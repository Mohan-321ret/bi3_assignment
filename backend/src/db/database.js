const { Client } = require('pg');
const path = require('path');

// Connection pool for PostgreSQL
let pool = null;

function initializePool() {
  if (!pool) {
    const dbUrl = process.env.DATABASE_URL || 'postgresql://postgres:legend748@localhost:5432/bi3?schema=public';
    
    pool = new Client({
      connectionString: dbUrl,
    });
    
    pool.on('error', (err) => {
      console.error('PostgreSQL Client Error:', err);
      pool = null;
    });
  }
  return pool;
}

async function getDb() {
  const client = initializePool();
  if (!client.connected) {
    await client.connect();
    console.log('✅ Connected to PostgreSQL');
    await initializeSchema();
  }
  return client;
}

// Helper to execute queries
async function query(text, params = []) {
  const client = await getDb();
  try {
    const result = await client.query(text, params);
    return result;
  } catch (err) {
    console.error('Database query error:', err.message, '\nQuery:', text);
    throw err;
  }
}

async function initializeSchema() {
  const client = await getDb();
  
  try {
    // Create tables if they don't exist
    await client.query(`
      CREATE TABLE IF NOT EXISTS feedback_analysis (
        id TEXT PRIMARY KEY,
        timestamp TIMESTAMP,
        source TEXT,
        rating NUMERIC,
        feedback_text TEXT NOT NULL,
        sentiment TEXT CHECK(sentiment IN ('Positive', 'Negative', 'Neutral')),
        category TEXT CHECK(category IN ('Billing', 'App Bug', 'Delivery', 'Staff/Support', 'Other')),
        summary TEXT,
        confidence_score NUMERIC,
        severity TEXT CHECK(severity IN ('Critical', 'High', 'Medium', 'Low')),
        is_duplicate INTEGER DEFAULT 0,
        duplicate_of TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        upload_batch TEXT,
        has_conflict INTEGER DEFAULT 0,
        conflict_reason TEXT,
        all_categories TEXT,
        detected_language TEXT DEFAULT 'en'
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS upload_batches (
        id TEXT PRIMARY KEY,
        filename TEXT,
        total_rows INTEGER,
        cleaned_rows INTEGER,
        duplicate_rows INTEGER,
        invalid_rows INTEGER,
        processed_rows INTEGER,
        status TEXT DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        completed_at TIMESTAMP
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS ai_usage_log (
        id SERIAL PRIMARY KEY,
        batch_id TEXT,
        feedback_id TEXT,
        prompt_used TEXT,
        ai_output TEXT,
        verification_notes TEXT,
        corrections_made TEXT,
        model_used TEXT DEFAULT 'gpt-3.5-turbo',
        tokens_used INTEGER,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS alerts (
        id SERIAL PRIMARY KEY,
        type TEXT,
        message TEXT,
        severity TEXT,
        threshold NUMERIC,
        current_value NUMERIC,
        is_read INTEGER DEFAULT 0,
        batch_id TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS language_keywords (
        id SERIAL PRIMARY KEY,
        language_code TEXT NOT NULL,
        language_name TEXT,
        sentiment TEXT CHECK(sentiment IN ('positive', 'negative')),
        keyword TEXT NOT NULL,
        weight NUMERIC DEFAULT 1.0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(language_code, sentiment, keyword)
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS language_config (
        id SERIAL PRIMARY KEY,
        language_code TEXT UNIQUE NOT NULL,
        language_name TEXT NOT NULL,
        script_pattern TEXT,
        common_words TEXT,
        is_enabled INTEGER DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Create indexes
    await client.query(`CREATE INDEX IF NOT EXISTS idx_feedback_sentiment ON feedback_analysis(sentiment);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_feedback_category ON feedback_analysis(category);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_feedback_severity ON feedback_analysis(severity);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_feedback_source ON feedback_analysis(source);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_feedback_timestamp ON feedback_analysis(timestamp);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_feedback_batch ON feedback_analysis(upload_batch);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_feedback_conflict ON feedback_analysis(has_conflict);`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_feedback_language ON feedback_analysis(detected_language);`);

    console.log('✅ Database schema initialized');
  } catch (err) {
    console.error('Schema initialization error:', err.message);
  }
}

module.exports = { getDb, query };

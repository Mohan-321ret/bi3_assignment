require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const { getDb } = require('./src/db/database');
const uploadRoutes = require('./src/middleware/uploadRoutes');
const analyticsRoutes = require('./src/middleware/analyticsRoutes');
const keywordRoutes = require('./src/middleware/keywordRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:3000'],
  credentials: true,
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Initialize DB on startup (async)
(async () => {
  await getDb();
  console.log('✅ Database initialized (PostgreSQL)');
})();

// API Routes
app.use('/api/upload', uploadRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/keywords', keywordRoutes);

// Health check
app.get('/api/health', (req, res) => {
  const getAIMode = () => {
    if (process.env.GROQ_API_KEY && process.env.GROQ_API_KEY !== 'your_groq_api_key_here') {
      return 'active (Groq)';
    }
    if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== 'your_openai_api_key_here') {
      return 'active (OpenAI)';
    }
    return 'active (rule-based fallback)';
  };
  
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    services: {
      upload: 'active',
      cleaning: 'active',
      ai: getAIMode(),
      reporting: 'active',
      database: 'active (PostgreSQL)',
    },
  });
});

// 404 Handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Error Handler
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`🚀 Customer Feedback Intelligence System Backend`);
  console.log(`📡 Server running on http://localhost:${PORT}`);
  const aiMode = process.env.GROQ_API_KEY && process.env.GROQ_API_KEY !== 'your_groq_api_key_here' 
    ? `Groq (${process.env.GROQ_MODEL || 'llama-3.1-8b-instant'})` 
    : (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== 'your_openai_api_key_here' ? 'OpenAI' : 'Rule-based fallback');
  console.log(`🤖 AI Mode: ${aiMode}`);
  console.log(`🗄️  Database: PostgreSQL (${process.env.DATABASE_URL ? 'Connected' : 'Using default'})`);
});

module.exports = app;

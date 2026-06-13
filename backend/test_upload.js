const fs = require('fs');
const path = require('path');

// Direct test of the processing pipeline
require('dotenv').config({ path: path.join(__dirname, '.env') });
const { processUpload } = require('./src/modules/upload/uploadService');

const csvPath = path.join(__dirname, '..', 'sample_feedback.csv');
const tempPath = path.join(__dirname, '..', 'temp_test_upload.csv');

(async () => {
  console.log('Testing upload pipeline with sample_feedback.csv (via copy)...');
  try {
    fs.copyFileSync(csvPath, tempPath);
    const result = await processUpload(tempPath, 'sample_feedback.csv');
    console.log('SUCCESS:', JSON.stringify(result, null, 2));
  } catch (err) {
    console.error('ERROR:', err.message);
    console.error(err.stack);
  }
})();

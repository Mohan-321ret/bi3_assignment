const fs = require('fs');
const path = require('path');
const http = require('http');

const CSV_PATH = path.join(__dirname, '../new_test_feedback.csv');
const BOUNDARY = '----FormBoundary' + Math.random().toString(36).substring(2);

const fileContent = fs.readFileSync(CSV_PATH);
const filename = path.basename(CSV_PATH);

const parts = [
  Buffer.from(`--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: text/csv\r\n\r\n`),
  fileContent,
  Buffer.from(`\r\n--${BOUNDARY}--\r\n`),
];
const body = Buffer.concat(parts);

const options = {
  hostname: 'localhost',
  port: 5000,
  path: '/api/upload',
  method: 'POST',
  headers: {
    'Content-Type': `multipart/form-data; boundary=${BOUNDARY}`,
    'Content-Length': body.length,
  },
};

console.log('🚀 Sending upload request with:', filename);

const req = http.request(options, (res) => {
  let data = '';
  res.on('data', (chunk) => (data += chunk));
  res.on('end', () => {
    try {
      const result = JSON.parse(data);
      if (result.success) {
        console.log('✅ Upload SUCCESS');
        console.log('   Batch ID:', result.batchId);
        console.log('   Stats:', JSON.stringify(result.stats, null, 2));
      } else {
        console.error('❌ Upload FAILED:', result.error);
      }
    } catch (e) {
      console.error('❌ Parse error:', e.message, '\nRaw:', data);
    }
  });
});

req.on('error', (e) => console.error('❌ Request error:', e.message));
req.write(body);
req.end();

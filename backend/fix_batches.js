const Database = require('better-sqlite3');
const db = new Database('./feedback.db');

// Fix stuck 'processing' batches — set their duplicate_rows to 0 and mark as failed
const fix = db.prepare(`
  UPDATE upload_batches 
  SET status = 'failed', duplicate_rows = 0 
  WHERE status = 'processing'
`).run();
console.log('Fixed stuck batches:', fix.changes);

// Show corrected totals
const totalDupes = db.prepare('SELECT SUM(duplicate_rows) as total FROM upload_batches').get();
console.log('Total duplicates now:', totalDupes.total);

const batches = db.prepare('SELECT filename, total_rows, duplicate_rows, processed_rows, status FROM upload_batches ORDER BY rowid DESC').all();
console.table(batches.map(b => ({
  file: b.filename.slice(0, 25),
  total: b.total_rows,
  dups: b.duplicate_rows,
  processed: b.processed_rows,
  status: b.status
})));

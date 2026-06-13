import React, { useState, useCallback, useEffect, useRef } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, FileText, CheckCircle, AlertCircle, Loader, Info, X, Table, Clock } from 'lucide-react';
import Header from '../components/Header';
import { uploadAPI } from '../api/client';

const SAMPLE_CSV = `id,timestamp,source,rating,feedback_text
1,2025-01-15,app_store_review,2,Money deducted but order failed to place
2,05/12/2025,support_ticket,1,My refund is pending for 3 weeks now
3,Jan 10 2025,survey_comment,5,Great service and fast delivery!
4,2025-01-20,app_store_review,1,App crashes every time I try to checkout
5,2025-01-22,support_ticket,2,Double charged for the same order
6,2025-01-25,app_store_review,4,Good experience overall but could be faster`;

export default function FileUpload() {
  const [file, setFile] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [status, setStatus] = useState('idle'); // idle | uploading | processing | success | error
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const timerRef = useRef(null);
  const processingStartRef = useRef(null);

  // Elapsed timer during AI processing
  useEffect(() => {
    if (status === 'processing') {
      processingStartRef.current = Date.now();
      timerRef.current = setInterval(() => {
        setElapsedSeconds(Math.floor((Date.now() - processingStartRef.current) / 1000));
      }, 1000);
    } else {
      clearInterval(timerRef.current);
      setElapsedSeconds(0);
    }
    return () => clearInterval(timerRef.current);
  }, [status]);

  const onDrop = useCallback((accepted, rejected) => {
    if (rejected.length > 0) {
      setError('Invalid file type. Only CSV files are accepted.');
      return;
    }
    setFile(accepted[0]);
    setStatus('idle');
    setResult(null);
    setError('');
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'text/csv': ['.csv'] },
    maxFiles: 1,
    maxSize: 10 * 1024 * 1024,
  });

  const handleUpload = async () => {
    if (!file || status === 'uploading' || status === 'processing') return;

    // Client-side CSV content validation
    try {
      const text = await file.text();
      const firstLine = text.split(/\r?\n/)[0].toLowerCase();
      if (!firstLine.includes('feedback') && !firstLine.includes('text') && !firstLine.includes('review') && !firstLine.includes('comment') && !firstLine.includes('message')) {
        setError('CSV must contain a feedback/text/review/comment column. Check the column reference below.');
        return;
      }
    } catch (_) {
      // Skip validation if file read fails
    }

    setStatus('uploading');
    setUploadProgress(0);
    setError('');

    try {
      const data = await uploadAPI.uploadCSV(file, (pct) => {
        setUploadProgress(pct);
        if (pct === 100) setStatus('processing');
      });
      setResult(data);
      setStatus('success');
    } catch (err) {
      const msg = err.message || '';
      if (msg.toLowerCase().includes('timeout') || msg.toLowerCase().includes('network')) {
        setError('Request timed out. The AI processing may still be running — check the Dashboard in a moment.');
      } else if (msg.toLowerCase().includes('csv') || msg.toLowerCase().includes('file')) {
        setError('File error: ' + msg + '. Ensure the file is a valid CSV.');
      } else {
        setError(msg || 'Upload failed. Please try again.');
      }
      setStatus('error');
    }
  };

  const reset = () => {
    setFile(null);
    setStatus('idle');
    setUploadProgress(0);
    setResult(null);
    setError('');
  };

  const downloadSample = () => {
    const blob = new Blob([SAMPLE_CSV], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample_feedback.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 flex flex-col">
      <Header title="File Upload" subtitle="Upload customer feedback CSV files for AI processing" />

      <div className="flex-1 p-6 space-y-6 overflow-y-auto">
        {/* Info banner */}
        <div className="bg-primary-50 border border-primary-100 rounded-2xl p-4 flex items-start gap-3">
          <Info size={18} className="text-primary-500 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-primary-700">Supported CSV Format</p>
            <p className="text-xs text-primary-600 mt-1">
              Required columns: <code className="bg-primary-100 px-1 rounded">id, timestamp, source, rating, feedback_text</code>
            </p>
            <button onClick={downloadSample} className="text-xs text-primary-600 underline mt-1 hover:text-primary-800">
              Download sample CSV →
            </button>
          </div>
        </div>

        {/* Upload area */}
        <div
          {...getRootProps()}
          className={`upload-area p-12 text-center cursor-pointer select-none ${isDragActive ? 'drag-over' : ''}`}
        >
          <input {...getInputProps()} />
          <div className="w-16 h-16 bg-primary-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Upload size={28} className="text-primary-500" />
          </div>
          {isDragActive ? (
            <p className="text-primary-600 font-semibold text-lg">Drop your CSV file here</p>
          ) : file ? (
            <div>
              <p className="text-slate-700 font-semibold text-lg flex items-center justify-center gap-2">
                <FileText size={18} className="text-primary-500" />
                {file.name}
              </p>
              <p className="text-slate-400 text-sm mt-1">{(file.size / 1024).toFixed(1)} KB</p>
            </div>
          ) : (
            <div>
              <p className="text-slate-600 font-semibold text-lg">Drag & drop your CSV file here</p>
              <p className="text-slate-400 text-sm mt-1">or click to browse files</p>
              <p className="text-slate-300 text-xs mt-2">Maximum file size: 10MB</p>
            </div>
          )}
        </div>

        {/* Error */}
        {error && (
          <div className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-red-600 text-sm">
            <AlertCircle size={16} />
            <span>{error}</span>
            <button onClick={() => setError('')} className="ml-auto"><X size={14} /></button>
          </div>
        )}

        {/* Upload progress */}
        {(status === 'uploading' || status === 'processing') && (
          <div className="card">
            <div className="flex items-center justify-between mb-3">
              <span className="font-semibold text-slate-700 text-sm">
                {status === 'uploading' ? 'Uploading file...' : '🤖 AI enrichment in progress...'}
              </span>
              <div className="flex items-center gap-2">
                {status === 'processing' && (
                  <span className="flex items-center gap-1 text-xs text-slate-400">
                    <Clock size={11} />
                    {elapsedSeconds}s
                  </span>
                )}
                <span className="text-sm font-bold text-primary-500">{uploadProgress}%</span>
              </div>
            </div>
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${status === 'processing' ? 100 : uploadProgress}%` }} />
            </div>
            {status === 'processing' && (
              <div className="flex items-center gap-2 mt-3 text-xs text-slate-500">
                <Loader size={12} className="animate-spin" />
                <span>Running data cleaning → AI enrichment → Saving to database... This may take 30–60 seconds for large files.</span>
              </div>
            )}
          </div>
        )}

        {/* Action buttons */}
        {file && (status === 'idle' || status === 'error') && (
          <div className="flex gap-3">
            <button
              onClick={handleUpload}
              disabled={status === 'uploading' || status === 'processing'}
              className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Upload size={16} />
              Process File
            </button>
            <button onClick={reset} className="btn-secondary flex items-center gap-2">
              <X size={16} />
              Clear
            </button>
          </div>
        )}

        {/* Result */}
        {status === 'success' && result && (
          <div className="space-y-4 animate-fade-in">
            <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
              <CheckCircle size={20} className="text-emerald-500" />
              <div>
                <p className="font-semibold text-emerald-700">Processing complete!</p>
                <p className="text-xs text-emerald-600">Batch ID: {result.batchId}</p>
              </div>
              <button onClick={reset} className="ml-auto btn-secondary text-xs py-1.5">Upload Another</button>
            </div>

            {/* Stats grid */}
            <div className="card">
              <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                <Table size={16} className="text-primary-500" />
                Processing Summary
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: 'Total Rows', value: result.stats?.total || 0, color: 'blue' },
                  { label: 'After Cleaning', value: result.stats?.cleaned || 0, color: 'green' },
                  { label: 'Exact Duplicates', value: result.stats?.exactDuplicates || 0, color: 'yellow' },
                  { label: 'Near Duplicates', value: result.stats?.nearDuplicates || 0, color: 'yellow' },
                  { label: 'Empty Rows', value: result.stats?.emptyRows || 0, color: 'red' },
                  { label: 'Meaningless Rows', value: result.stats?.meaninglessRows || 0, color: 'red' },
                  { label: 'Invalid Ratings', value: result.stats?.invalidRatings || 0, color: 'orange' },
                  { label: 'AI Enriched', value: result.stats?.enriched || 0, color: 'green' },
                ].map(({ label, value, color }) => (
                  <div key={label} className="bg-slate-50 rounded-xl p-4 text-center">
                    <p className="text-2xl font-bold text-slate-800">{value.toLocaleString()}</p>
                    <p className="text-xs text-slate-500 mt-1">{label}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Cleaning breakdown */}
            <div className="card">
              <h3 className="font-semibold text-slate-700 mb-3">Data Quality Report</h3>
              <div className="space-y-2">
                {[
                  { stage: 'Raw Input', count: result.stats?.total || 0, color: 'bg-slate-400' },
                  { stage: 'After removing empty rows', count: (result.stats?.total || 0) - (result.stats?.emptyRows || 0), color: 'bg-blue-400' },
                  { stage: 'After removing meaningless', count: (result.stats?.total || 0) - (result.stats?.emptyRows || 0) - (result.stats?.meaninglessRows || 0), color: 'bg-primary-400' },
                  { stage: 'After deduplication', count: result.stats?.cleaned || 0, color: 'bg-emerald-400' },
                  { stage: 'AI Enriched', count: result.stats?.enriched || 0, color: 'bg-emerald-500' },
                ].map(({ stage, count, color }, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="w-32 text-xs text-slate-500 text-right flex-shrink-0">{stage}</div>
                    <div className="flex-1 bg-slate-100 rounded-full h-5 relative overflow-hidden">
                      <div
                        className={`${color} h-full rounded-full transition-all`}
                        style={{ width: `${result.stats?.total ? (count / result.stats.total) * 100 : 0}%` }}
                      />
                    </div>
                    <div className="w-10 text-xs font-bold text-slate-700">{count}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Column guide */}
        <div className="card">
          <h3 className="font-semibold text-slate-700 mb-3">CSV Column Reference</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className="text-left text-xs font-semibold text-slate-400 uppercase py-2 pr-6">Column</th>
                  <th className="text-left text-xs font-semibold text-slate-400 uppercase py-2 pr-6">Required</th>
                  <th className="text-left text-xs font-semibold text-slate-400 uppercase py-2">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {[
                  { col: 'id', req: 'Optional', desc: 'Unique identifier (auto-generated if missing)' },
                  { col: 'timestamp', req: 'Optional', desc: 'Date/time of feedback (multiple formats supported)' },
                  { col: 'source', req: 'Optional', desc: 'Origin: app_store_review, support_ticket, survey_comment' },
                  { col: 'rating', req: 'Optional', desc: 'Star rating 1-5' },
                  { col: 'feedback_text', req: 'Required', desc: 'The actual customer feedback text' },
                ].map(({ col, req, desc }) => (
                  <tr key={col}>
                    <td className="py-2.5 pr-6"><code className="bg-slate-100 px-2 py-0.5 rounded text-xs font-mono">{col}</code></td>
                    <td className="py-2.5 pr-6">
                      <span className={`badge ${req === 'Required' ? 'bg-red-50 text-red-600' : 'bg-slate-100 text-slate-500'}`}>{req}</span>
                    </td>
                    <td className="py-2.5 text-slate-500 text-xs">{desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { FileText, Download, CheckCircle, AlertCircle, Loader } from 'lucide-react';
import Header from '../components/Header';
import { analyticsAPI } from '../api/client';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export default function Reports() {
  const [examples, setExamples] = useState({});
  const [insights, setInsights] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState('');
  const [pdfError, setPdfError] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [ex, ins, an] = await Promise.all([
        analyticsAPI.getExamples(),
        analyticsAPI.getInsights(),
        analyticsAPI.getAnalytics(),
      ]);
      setExamples(ex || {});
      setInsights(ins);
      setAnalytics(an);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const handleExcelDownload = async () => {
    setDownloading('excel');
    try {
      analyticsAPI.downloadExcel();
    } finally {
      setTimeout(() => setDownloading(''), 2000);
    }
  };

  const handlePDFDownload = () => {
    setPdfError('');
    setDownloading('pdf');

    try {
      const summary = analytics?.summary || {};
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = doc.internal.pageSize.getWidth();
      const margin = 14;

      // ── Header banner ──────────────────────────────────────────────
      doc.setFillColor(96, 165, 250);
      doc.rect(0, 0, pageW, 28, 'F');
      doc.setFontSize(18);
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.text('Customer Feedback Intelligence Report', margin, 13);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text(`Generated: ${new Date().toLocaleString()}`, margin, 21);
      doc.text(`Total Records: ${summary.total || 0}`, pageW - margin, 21, { align: 'right' });

      // ── Summary table ───────────────────────────────────────────────
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(13);
      doc.setFont('helvetica', 'bold');
      doc.text('Summary Statistics', margin, 40);

      autoTable(doc, {
        startY: 44,
        head: [['Metric', 'Value', 'Rate']],
        body: [
          ['Total Feedback Processed', String(summary.total || 0), '100%'],
          ['Positive', String(summary.positive || 0), summary.total ? `${((summary.positive / summary.total) * 100).toFixed(1)}%` : '-'],
          ['Negative', String(summary.negative || 0), summary.total ? `${((summary.negative / summary.total) * 100).toFixed(1)}%` : '-'],
          ['Neutral', String(summary.neutral || 0), summary.total ? `${((summary.neutral / summary.total) * 100).toFixed(1)}%` : '-'],
          ['Critical Issues', String(summary.critical || 0), summary.total ? `${((summary.critical / summary.total) * 100).toFixed(1)}%` : '-'],
          ['Duplicates Removed', String(summary.duplicatesRemoved || 0), '-'],
        ],
        theme: 'grid',
        headStyles: { fillColor: [96, 165, 250], textColor: 255, fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        styles: { fontSize: 10, cellPadding: 4 },
        columnStyles: {
          0: { fontStyle: 'bold', cellWidth: 90 },
          1: { halign: 'center', cellWidth: 40 },
          2: { halign: 'center', cellWidth: 40 },
        },
      });

      let y = (doc.lastAutoTable && doc.lastAutoTable.finalY) ? doc.lastAutoTable.finalY + 12 : 120;

      // ── Executive Summary ───────────────────────────────────────────
      if (insights?.executive_summary) {
        if (y > 230) { doc.addPage(); y = 20; }
        doc.setFontSize(13);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(30, 41, 59);
        doc.text('AI Executive Summary', margin, y);
        y += 6;

        doc.setFillColor(239, 246, 255);
        const lines = doc.splitTextToSize(insights.executive_summary, pageW - margin * 2 - 4);
        const boxH = lines.length * 5.5 + 8;
        doc.roundedRect(margin, y, pageW - margin * 2, boxH, 3, 3, 'F');
        doc.setFontSize(9.5);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(55, 65, 81);
        doc.text(lines, margin + 3, y + 5);
        y += boxH + 10;
      }

      // ── Key Findings ────────────────────────────────────────────────
      if (insights?.key_findings?.length) {
        if (y > 230) { doc.addPage(); y = 20; }
        doc.setFontSize(13);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(30, 41, 59);
        doc.text('Key Findings', margin, y);
        y += 7;
        doc.setFontSize(9.5);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(55, 65, 81);
        insights.key_findings.forEach((f, i) => {
          const wrapped = doc.splitTextToSize(`${i + 1}. ${f}`, pageW - margin * 2 - 6);
          if (y + wrapped.length * 5.5 > 275) { doc.addPage(); y = 20; }
          doc.text(wrapped, margin + 4, y);
          y += wrapped.length * 5.5 + 3;
        });
        y += 4;
      }

      // ── Recommendations ─────────────────────────────────────────────
      if (insights?.recommendations?.length) {
        if (y > 230) { doc.addPage(); y = 20; }
        doc.setFontSize(13);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(30, 41, 59);
        doc.text('Recommendations', margin, y);
        y += 5;

        autoTable(doc, {
          startY: y,
          head: [['#', 'Recommendation']],
          body: insights.recommendations.map((r, i) => [String(i + 1), r]),
          theme: 'striped',
          headStyles: { fillColor: [52, 211, 153], textColor: 255 },
          styles: { fontSize: 9.5, cellPadding: 4 },
          columnStyles: { 0: { cellWidth: 12, halign: 'center' } },
        });
        y = (doc.lastAutoTable && doc.lastAutoTable.finalY) ? doc.lastAutoTable.finalY + 12 : y + 40;
      }

      // ── Representative Examples ─────────────────────────────────────
      const hasExamples = Object.values(examples).some(arr => arr.length > 0);
      if (hasExamples) {
        if (y > 220) { doc.addPage(); y = 20; }
        doc.setFontSize(13);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(30, 41, 59);
        doc.text('Representative Examples by Category', margin, y);
        y += 5;

        const exRows = [];
        Object.entries(examples).forEach(([cat, items]) => {
          items.slice(0, 2).forEach((item) => {
            const text = item.feedback_text || '';
            exRows.push([
              cat,
              text.substring(0, 90) + (text.length > 90 ? '...' : ''),
              item.sentiment || '-',
              item.severity || '-',
              item.rating ? `${item.rating}/5` : '-',
            ]);
          });
        });

        autoTable(doc, {
          startY: y,
          head: [['Category', 'Feedback', 'Sentiment', 'Severity', 'Rating']],
          body: exRows,
          theme: 'grid',
          headStyles: { fillColor: [167, 139, 250], textColor: 255 },
          alternateRowStyles: { fillColor: [250, 245, 255] },
          styles: { fontSize: 8.5, cellPadding: 3, overflow: 'linebreak' },
          columnStyles: {
            0: { cellWidth: 28 },
            1: { cellWidth: 85 },
            2: { cellWidth: 22, halign: 'center' },
            3: { cellWidth: 22, halign: 'center' },
            4: { cellWidth: 15, halign: 'center' },
          },
        });
      }

      // ── Footer on every page ────────────────────────────────────────
      const totalPages = doc.internal.getNumberOfPages();
      for (let pg = 1; pg <= totalPages; pg++) {
        doc.setPage(pg);
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184);
        doc.setFont('helvetica', 'normal');
        doc.text(
          `Customer Feedback Intelligence System  |  Page ${pg} of ${totalPages}`,
          pageW / 2,
          doc.internal.pageSize.getHeight() - 6,
          { align: 'center' }
        );
      }

      doc.save('feedback-intelligence-report.pdf');
    } catch (err) {
      console.error('PDF generation error:', err);
      setPdfError('PDF generation failed: ' + err.message);
    } finally {
      setDownloading('');
    }
  };

  const categoryColors = {
    Billing: 'bg-red-50 border-red-100',
    Delivery: 'bg-amber-50 border-amber-100',
    'App Bug': 'bg-blue-50 border-blue-100',
    'Staff/Support': 'bg-purple-50 border-purple-100',
    Other: 'bg-slate-50 border-slate-200',
  };

  const severityBadge = (s) => {
    const c = {
      Critical: 'bg-red-50 text-red-600',
      High: 'bg-orange-50 text-orange-600',
      Medium: 'bg-amber-50 text-amber-700',
      Low: 'bg-green-50 text-green-600',
    };
    return <span className={`badge ${c[s] || 'bg-slate-100 text-slate-500'}`}>{s}</span>;
  };

  return (
    <div className="flex-1 flex flex-col">
      <Header title="Reports" subtitle="Download detailed reports and view representative examples" onRefresh={loadData} />

      <div className="flex-1 p-6 space-y-6 overflow-y-auto">

        {/* Download Buttons */}
        <div className="card">
          <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
            <Download size={18} className="text-primary-500" />
            Download Reports
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Excel */}
            <button
              onClick={handleExcelDownload}
              disabled={downloading === 'excel'}
              className="flex items-center gap-4 p-4 bg-emerald-50 border border-emerald-100 rounded-xl hover:bg-emerald-100 transition-colors disabled:opacity-60"
            >
              <div className="w-12 h-12 bg-emerald-100 rounded-xl flex items-center justify-center">
                {downloading === 'excel'
                  ? <Loader size={20} className="text-emerald-600 animate-spin" />
                  : <FileText size={20} className="text-emerald-600" />}
              </div>
              <div className="text-left">
                <p className="font-semibold text-emerald-700">Excel Report</p>
                <p className="text-xs text-emerald-500">All records + summary sheet (.xlsx)</p>
              </div>
            </button>

            {/* PDF */}
            <button
              onClick={handlePDFDownload}
              disabled={downloading === 'pdf' || loading || !analytics}
              className="flex items-center gap-4 p-4 bg-red-50 border border-red-100 rounded-xl hover:bg-red-100 transition-colors disabled:opacity-60"
            >
              <div className="w-12 h-12 bg-red-100 rounded-xl flex items-center justify-center">
                {downloading === 'pdf'
                  ? <Loader size={20} className="text-red-600 animate-spin" />
                  : <FileText size={20} className="text-red-600" />}
              </div>
              <div className="text-left">
                <p className="font-semibold text-red-700">PDF Report</p>
                <p className="text-xs text-red-500">Executive summary + insights + examples (.pdf)</p>
              </div>
            </button>
          </div>

          {/* Error banner */}
          {pdfError && (
            <div className="mt-3 flex items-center gap-2 text-xs text-red-600 bg-red-50 rounded-xl px-3 py-2 border border-red-100">
              <AlertCircle size={14} />
              {pdfError}
            </div>
          )}

          {/* What's included */}
          <div className="mt-4 p-3 bg-slate-50 rounded-xl">
            <p className="text-xs text-slate-500 font-medium mb-1">PDF includes:</p>
            <div className="grid grid-cols-2 gap-1">
              {[
                'Summary statistics table',
                'AI executive summary',
                'Key findings',
                'Actionable recommendations',
                'Representative feedback examples',
                'Page numbering & footer',
              ].map(item => (
                <div key={item} className="flex items-center gap-1.5 text-xs text-slate-500">
                  <CheckCircle size={11} className="text-emerald-500" />
                  {item}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* AI Insights */}
        {insights && (
          <div className="card">
            <h3 className="font-bold text-slate-800 mb-4">AI Executive Summary</h3>
            <p className="text-slate-600 text-sm leading-relaxed mb-4 p-4 bg-primary-50 rounded-xl">
              {insights.executive_summary}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <h4 className="text-sm font-semibold text-slate-700 mb-2">Key Findings</h4>
                <div className="space-y-2">
                  {(insights.key_findings || []).map((f, i) => (
                    <div key={i} className="flex gap-2 text-xs text-slate-600">
                      <span className="w-4 h-4 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center font-bold flex-shrink-0">{i + 1}</span>
                      {f}
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h4 className="text-sm font-semibold text-slate-700 mb-2">Recommendations</h4>
                <div className="space-y-2">
                  {(insights.recommendations || []).map((r, i) => (
                    <div key={i} className="flex gap-2 text-xs text-slate-600">
                      <span className="w-4 h-4 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center font-bold flex-shrink-0">{i + 1}</span>
                      {r}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Representative Examples */}
        {!loading && (
          <div>
            <h3 className="font-bold text-slate-800 mb-4">Representative Examples by Category</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {Object.entries(examples).map(([category, items]) => (
                <div key={category} className={`card border ${categoryColors[category] || 'bg-slate-50'}`}>
                  <h4 className="font-semibold text-slate-700 mb-3 text-sm">{category}</h4>
                  {items.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">No examples yet</p>
                  ) : (
                    <div className="space-y-3">
                      {items.map((item, i) => (
                        <div key={i} className="bg-white rounded-xl p-3 border border-white shadow-sm">
                          <p className="text-xs text-slate-600 leading-relaxed">"{item.feedback_text}"</p>
                          <div className="flex items-center gap-2 mt-2">
                            {item.rating && <span className="text-xs text-slate-400">★{item.rating}</span>}
                            {item.severity && severityBadge(item.severity)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {loading && (
          <div className="card flex items-center justify-center h-40">
            <Loader size={24} className="text-primary-400 animate-spin" />
          </div>
        )}
      </div>
    </div>
  );
}

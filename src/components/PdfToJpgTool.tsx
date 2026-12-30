import React, { useState, useEffect } from 'react';
import { FileUpload } from './FileUpload';
import { ToolInstructions } from './ToolInstructions';
import { FileImage, Download, Loader2, Check, RefreshCw, FileText, Layers, Sparkles } from 'lucide-react';
import confetti from 'canvas-confetti';
import { formatBytes, cn } from '../utils/utils';
import { trackToolEvent } from '../utils/analytics';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

interface PageJpgResult {
  pageNumber: number;
  dataUrl: string;
  blob: Blob;
  filename: string;
}

export const PdfToJpgTool: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<string>('');
  const [pages, setPages] = useState<PageJpgResult[]>([]);
  const [quality, setQuality] = useState<number>(2.0); // 1.0 = standard, 2.0 = high res, 3.0 = ultra
  const [selectedPages, setSelectedPages] = useState<number[]>([]);

  useEffect(() => {
    if (!file) {
      setPages([]);
      setSelectedPages([]);
      return;
    }

    let isMounted = true;
    const processPdfToJpg = async () => {
      setLoading(true);
      setProgress('Reading PDF document...');
      const startedAt = performance.now();
      try {
        const buffer = await file.arrayBuffer();
        const loadingTask = pdfjsLib.getDocument({ data: buffer });
        const pdfDoc = await loadingTask.promise;
        const numPages = pdfDoc.numPages;

        const results: PageJpgResult[] = [];
        for (let i = 1; i <= numPages; i++) {
          if (!isMounted) return;
          setProgress(`Rendering page ${i} of ${numPages}...`);
          const page = await pdfDoc.getPage(i);
          const viewport = page.getViewport({ scale: quality });

          const canvas = document.createElement('canvas');
          const context = canvas.getContext('2d');
          canvas.height = viewport.height;
          canvas.width = viewport.width;

          if (context) {
            await page.render({ canvasContext: context, viewport, canvas }).promise;
            
            const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
            const blob = await new Promise<Blob>((resolve) => {
              canvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.92);
            });

            const baseName = file.name.replace(/\.[^/.]+$/, '');
            results.push({
              pageNumber: i,
              dataUrl,
              blob,
              filename: `${baseName}_page_${i}.jpg`,
            });
          }
        }

        if (isMounted) {
          const durationMs = Math.round(performance.now() - startedAt);
          const totalOutputBytes = results.reduce((acc, r) => acc + r.blob.size, 0);
          trackToolEvent({
            tool: 'pdf-to-jpg',
            action: `Converted ${results.length} page${results.length === 1 ? '' : 's'} to JPG (${quality}x)`,
            fileName: file.name,
            originalBytes: file.size,
            outputBytes: totalOutputBytes,
            durationMs,
          });

          setPages(results);
          setSelectedPages(results.map(r => r.pageNumber));
          setLoading(false);
          setProgress('');
          confetti({
            particleCount: 50,
            spread: 60,
            origin: { y: 0.7 }
          });
        }
      } catch (err: any) {
        console.error('Failed to convert PDF to JPG:', err);
        if (isMounted) {
          setLoading(false);
          setProgress('');
          alert(err.message || 'Failed to render PDF pages as images.');
        }
      }
    };

    processPdfToJpg();

    return () => {
      isMounted = false;
    };
  }, [file, quality]);

  const handleDownloadSingle = (page: PageJpgResult) => {
    const url = URL.createObjectURL(page.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = page.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadSelected = async () => {
    const targetPages = pages.filter(p => selectedPages.includes(p.pageNumber));
    if (targetPages.length === 0) return;

    for (const page of targetPages) {
      handleDownloadSingle(page);
      await new Promise(r => setTimeout(r, 200));
    }

    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.6 }
    });
  };

  const togglePageSelection = (pageNum: number) => {
    setSelectedPages(prev =>
      prev.includes(pageNum) ? prev.filter(p => p !== pageNum) : [...prev, pageNum]
    );
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-12">
      <div className="text-center space-y-3">
        <h2 className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100">
          PDF to JPG Converter
        </h2>
        <p className="text-sm sm:text-base text-zinc-500 dark:text-zinc-400 max-w-xl mx-auto">
          Extract every page from your PDF document and convert them into high-definition standalone JPG images instantly.
        </p>
      </div>

      {!file ? (
        <div className="space-y-6">
          <FileUpload
            onFilesSelected={(files) => setFile(files[0])}
            multiple={false}
            accept={{ 'application/pdf': ['.pdf'] }}
          />

          <ToolInstructions
            title="How to Convert PDF to JPG"
            features={[
              { icon: <FileImage className="w-5 h-5" />, title: 'High-Res Extraction', description: 'Renders pages into crisp, high-definition JPG image files' },
              { icon: <Layers className="w-5 h-5" />, title: 'Batch Download', description: 'Download individual pages or all extracted images at once' },
              { icon: <Sparkles className="w-5 h-5" />, title: '100% Private', description: 'Processing happens securely inside your browser with zero uploads' },
            ]}
            steps={[
              { title: 'Upload PDF Document', description: 'Select or drag and drop your PDF file to begin extraction.' },
              { title: 'Select Resolution & Pages', description: 'Choose image quality scale and select pages you wish to export.' },
              { title: 'Download JPG Images', description: 'Save your extracted page images instantly to your device.' },
            ]}
          />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Document Overview Bar */}
          <div className="p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="font-bold text-sm text-zinc-900 dark:text-zinc-100 truncate">
                  {file.name}
                </p>
                <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                  <span>{formatBytes(file.size)}</span>
                  <span>•</span>
                  <span>{pages.length} Pages Extracted</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 self-end sm:self-auto">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                <span>Quality:</span>
                <select
                  value={quality}
                  onChange={(e) => setQuality(parseFloat(e.target.value))}
                  className="bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg px-2.5 py-1 text-xs font-bold text-zinc-800 dark:text-zinc-200 focus:outline-none cursor-pointer"
                >
                  <option value={1.0}>Standard (1x)</option>
                  <option value={2.0}>High Res (2x)</option>
                  <option value={3.0}>Ultra (3x)</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => setFile(null)}
                className="text-xs font-semibold text-zinc-500 hover:text-red-600 dark:hover:text-red-400 px-3 py-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                Change File
              </button>
            </div>
          </div>

          {loading ? (
            <div className="py-20 text-center space-y-4 bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-sm">
              <Loader2 className="w-8 h-8 animate-spin text-red-600 mx-auto" />
              <div className="space-y-1">
                <p className="font-bold text-sm text-zinc-900 dark:text-zinc-100">Converting PDF Pages to JPG...</p>
                <p className="text-xs text-zinc-500">{progress}</p>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Action Bar */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white dark:bg-zinc-900 p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">
                    Selected: {selectedPages.length} of {pages.length} pages
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedPages(selectedPages.length === pages.length ? [] : pages.map(p => p.pageNumber))}
                    className="text-xs font-bold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                  >
                    {selectedPages.length === pages.length ? 'Deselect All' : 'Select All'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleDownloadSelected}
                  disabled={selectedPages.length === 0}
                  className="w-full sm:w-auto px-6 py-2.5 bg-red-600 hover:bg-red-700 disabled:bg-zinc-400 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md shadow-red-600/20 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Download Selected ({selectedPages.length}) JPGs
                </button>
              </div>

              {/* Pages Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                {pages.map((page) => {
                  const isSelected = selectedPages.includes(page.pageNumber);
                  return (
                    <div
                      key={page.pageNumber}
                      onClick={() => togglePageSelection(page.pageNumber)}
                      className={cn(
                        'group relative bg-white dark:bg-zinc-900 rounded-2xl border p-3 cursor-pointer transition-all shadow-xs hover:shadow-md',
                        isSelected
                          ? 'border-red-600 dark:border-red-500 ring-2 ring-red-600/20'
                          : 'border-zinc-200 dark:border-zinc-800'
                      )}
                    >
                      <div className="relative aspect-[3/4] bg-zinc-100 dark:bg-zinc-800 rounded-xl overflow-hidden mb-3 flex items-center justify-center">
                        <img
                          src={page.dataUrl}
                          alt={`Page ${page.pageNumber}`}
                          className="w-full h-full object-contain"
                        />
                        <div className="absolute top-2 left-2 bg-black/60 text-white text-[11px] font-bold px-2 py-0.5 rounded-md backdrop-blur-xs">
                          Page {page.pageNumber}
                        </div>
                        <div className={cn(
                          'absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center transition-colors',
                          isSelected ? 'bg-red-600 text-white' : 'bg-white/80 text-zinc-400 border border-zinc-300'
                        )}>
                          <Check className={cn('w-3.5 h-3.5', isSelected ? 'opacity-100' : 'opacity-0')} />
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-zinc-700 dark:text-zinc-300 truncate">
                          {page.filename}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDownloadSingle(page);
                          }}
                          className="px-2.5 py-1 bg-zinc-100 dark:bg-zinc-800 hover:bg-red-600 hover:text-white dark:hover:bg-red-600 text-zinc-700 dark:text-zinc-300 rounded-lg text-xs font-bold transition-colors shrink-0 flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          JPG
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

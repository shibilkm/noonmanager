import React, { useState, DragEvent } from 'react';
import { useOrders } from '../context/OrderContext';
import { parseInvoiceFromFile } from '../services/geminiService';
import { IconUpload, IconSparkles, IconFileDescription } from './icons';

interface UploadInvoiceModalProps {
  onClose: () => void;
}

const Spinner: React.FC = () => (
    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    </svg>
);

const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = error => reject(error);
    });
};

export const UploadInvoiceModal: React.FC<UploadInvoiceModalProps> = ({ onClose }) => {
  const { addInvoice } = useOrders();
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  
  const handleFileSelect = (selectedFile: File) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf'];
    if (selectedFile && allowedTypes.includes(selectedFile.type)) {
      setFile(selectedFile);
      setError(null);
    } else {
      setError('Please select a valid image or PDF file.');
    }
  };

  const handleDragEvents = (e: DragEvent<HTMLDivElement>, isEntering: boolean) => {
    e.preventDefault(); e.stopPropagation(); setIsDragging(isEntering);
  };
  
  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    handleDragEvents(e, false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) handleFileSelect(e.dataTransfer.files[0]);
  };

  const handleParse = async () => {
    if (!file) { setError('Please select a file first.'); return; }
    
    setIsParsing(true);
    setError(null);
    
    try {
      const parsedData = await parseInvoiceFromFile(file);
      const fileData = await fileToBase64(file);
      addInvoice({
          ...parsedData,
          fileData,
          fileName: file.name,
          fileType: file.type,
      });
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
        setIsParsing(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg" onClick={e => e.stopPropagation()}>
        <div className="p-6 border-b">
          <h2 className="text-xl font-bold text-slate-800">Upload Invoice</h2>
          <p className="text-sm text-slate-500">Let AI process your invoice document.</p>
        </div>
        
        <div className="p-6 space-y-4">
            <div 
                onDragEnter={(e) => handleDragEvents(e, true)}
                onDragLeave={(e) => handleDragEvents(e, false)}
                onDragOver={(e) => handleDragEvents(e, true)}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${isDragging ? 'border-blue-500 bg-blue-50' : 'border-slate-300 bg-slate-50'}`}
            >
                <IconUpload className="mx-auto h-12 w-12 text-slate-400" />
                <p className="mt-2 font-semibold text-slate-700">Drag & drop your invoice PDF/Image</p>
                <label htmlFor="file-upload" className="cursor-pointer text-blue-600 font-semibold hover:underline mt-2 inline-block">
                    or choose a file
                </label>
                <input id="file-upload" type="file" className="sr-only" accept="image/*,application/pdf" onChange={(e) => e.target.files && handleFileSelect(e.target.files[0])} />
            </div>
          
          {file && (
              <div className="flex items-center p-3 border rounded-lg bg-slate-50">
                  <IconFileDescription className="h-8 w-8 text-slate-500 mr-3 flex-shrink-0" />
                  <div className="flex-grow">
                      <p className="text-sm font-semibold text-slate-800 truncate">{file.name}</p>
                      <p className="text-xs text-slate-500">{`${(file.size / 1024).toFixed(1)} KB`}</p>
                  </div>
                  <button onClick={() => setFile(null)} className="text-sm text-red-500 hover:underline ml-2">Remove</button>
              </div>
          )}
          
          {error && <p className="text-sm text-red-600 bg-red-50 p-3 rounded-md">{error}</p>}
        </div>

        <div className="p-6 bg-slate-50 border-t flex justify-end gap-4">
          <button type="button" onClick={onClose} disabled={isParsing} className="px-4 py-2 bg-white border border-slate-300 rounded-md text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">Cancel</button>
          <button 
            type="button" 
            onClick={handleParse} 
            disabled={!file || isParsing}
            className="px-4 py-2 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700 flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed min-w-[150px]"
          >
            {isParsing ? <Spinner /> : <IconSparkles className="h-5 w-5 mr-2" />}
            {isParsing ? 'Processing...' : 'Parse & Save'}
          </button>
        </div>
      </div>
    </div>
  );
};

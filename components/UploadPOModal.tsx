import React, { useState, useCallback, DragEvent } from 'react';
import { useOrders } from '../context/OrderContext';
import { parsePOFromFile } from '../services/geminiService';
import { IconUpload, IconSparkles, IconFileDescription } from './icons';
import { OrderItem, PurchaseOrder } from '../types';
import { DataEntryModal } from './DataEntryModal';

interface UploadPOModalProps {
  onClose: () => void;
}

const Spinner: React.FC = () => (
    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    </svg>
);

type UploadStep = 'upload' | 'parsing' | 'reconciliation' | 'saving';

export const UploadPOModal: React.FC<UploadPOModalProps> = ({ onClose }) => {
  const { addPurchaseOrder } = useOrders();
  
  const [step, setStep] = useState<UploadStep>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // State for reconciliation
  // FIX: Correct the type to not expect `category`, which is calculated later. This resolves the error on line 60.
  const [parsedPO, setParsedPO] = useState<Omit<PurchaseOrder, 'id' | 'status' | 'cbm' | 'category'> | null>(null);
  const [itemsMissingModelNo, setItemsMissingModelNo] = useState<OrderItem[]>([]);
  
  const handleFileSelect = (selectedFile: File) => {
    const allowedTypes = [ 'image/jpeg', 'image/png', 'application/pdf', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel' ];
    if (selectedFile && allowedTypes.includes(selectedFile.type)) {
      setFile(selectedFile);
      setError(null);
    } else {
      setError('Please select a valid image, PDF, or Excel file.');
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
    
    setStep('parsing');
    setError(null);
    
    try {
      const poData = await parsePOFromFile(file);
      setParsedPO(poData);

      // Check for reconciliation steps for model numbers only
      const missingModelNumbers = poData.items.filter(item => !item.modelNumber);
      
      if (missingModelNumbers.length > 0) {
        setItemsMissingModelNo(missingModelNumbers);
        setStep('reconciliation');
      } else {
        // Everything is perfect, save directly
        addPurchaseOrder(poData);
        onClose();
      }
    } catch (err) {
      setError((err as Error).message);
      setStep('upload');
    }
  };

  const handleModelNumberSubmit = (updatedItems: OrderItem[]) => {
      if (!parsedPO) return;
      
      const newPOData = { ...parsedPO, items: parsedPO.items.map(item => updatedItems.find(u => u.id === item.id) || item) };
      
      // All data is now present, save the PO
      addPurchaseOrder(newPOData);
      onClose();
  };


  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col transform transition-all" onClick={e => e.stopPropagation()}>
        <div className="p-6 border-b">
          <h2 className="text-xl font-bold text-slate-800">Upload Purchase Order</h2>
          <p className="text-sm text-slate-500">Let AI process your Noon PO document automatically.</p>
        </div>
        
        <div className="p-6 flex-grow overflow-y-auto space-y-4">
          {(step === 'upload' || step === 'parsing') && !itemsMissingModelNo.length && (
             <div 
                  onDragEnter={(e) => handleDragEvents(e, true)}
                  onDragLeave={(e) => handleDragEvents(e, false)}
                  onDragOver={(e) => handleDragEvents(e, true)}
                  onDrop={handleDrop}
                  className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${isDragging ? 'border-blue-500 bg-blue-50' : 'border-slate-300 bg-slate-50'}`}
              >
                  <IconUpload className="mx-auto h-12 w-12 text-slate-400" />
                  <p className="mt-2 font-semibold text-slate-700">Drag & drop your PO document here</p>
                  <p className="text-sm text-slate-500">(PDF, Excel, or Image)</p>
                  <label htmlFor="file-upload" className="cursor-pointer text-blue-600 font-semibold hover:underline mt-2 inline-block">
                      or choose a file from your computer
                  </label>
                  <input id="file-upload" name="file-upload" type="file" className="sr-only" accept="image/*,application/pdf,.xls,.xlsx" onChange={(e) => e.target.files && handleFileSelect(e.target.files[0])} />
              </div>
          )}
          
          {file && (step === 'upload' || step === 'parsing') && (
              <div className="flex items-center p-3 border rounded-lg bg-slate-50">
                  <IconFileDescription className="h-8 w-8 text-slate-500 mr-3 flex-shrink-0" />
                  <div className="flex-grow">
                      <p className="text-sm font-semibold text-slate-800 truncate">{file.name}</p>
                      <p className="text-xs text-slate-500">{`${(file.size / 1024).toFixed(1)} KB`}</p>
                  </div>
                  <button onClick={() => setFile(null)} className="text-sm text-red-500 hover:underline ml-2">Remove</button>
              </div>
          )}

          {step === 'reconciliation' && itemsMissingModelNo.length > 0 && (
            <DataEntryModal items={itemsMissingModelNo} onSubmit={handleModelNumberSubmit} />
          )}
          
          {error && <p className="text-sm text-red-600 bg-red-50 p-3 rounded-md">{error}</p>}
        </div>

        <div className="p-6 bg-slate-50 border-t flex justify-end gap-4">
          <button type="button" onClick={onClose} disabled={step === 'parsing'} className="px-4 py-2 bg-white border border-slate-300 rounded-md text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">Cancel</button>
          <button 
            type="button" 
            onClick={handleParse} 
            disabled={!file || step !== 'upload'}
            className="px-4 py-2 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700 flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed min-w-[150px]"
          >
            {step === 'parsing' ? <Spinner /> : <IconSparkles className="h-5 w-5 mr-2" />}
            {step === 'parsing' ? 'Processing...' : 'Parse with AI'}
          </button>
        </div>
      </div>
    </div>
  );
};

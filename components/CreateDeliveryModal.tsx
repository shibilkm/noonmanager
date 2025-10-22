import React, { useState, DragEvent } from 'react';
import { PurchaseOrder, DeliveryItem, OrderItem } from '../types';
import { useOrders } from '../context/OrderContext';
import { parseProformaInvoiceFromFile } from '../services/geminiService';
import { IconUpload, IconSparkles, IconFileDescription } from './icons';

interface CreateDeliveryModalProps {
  po: PurchaseOrder;
  remainingItems: OrderItem[];
  onClose: () => void;
}

const Spinner: React.FC = () => (
    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    </svg>
);

export const CreateDeliveryModal: React.FC<CreateDeliveryModalProps> = ({ po, onClose }) => {
  const { createDelivery } = useOrders();
  const [file, setFile] = useState<File | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [parsedItems, setParsedItems] = useState<Pick<DeliveryItem, 'sku' | 'quantity'>[] | null>(null);
  const [deliveryDate, setDeliveryDate] = useState(new Date().toISOString().split('T')[0]);
  const [timeSlot, setTimeSlot] = useState('9am-12pm');

  const handleFileSelect = (selectedFile: File) => {
    if (selectedFile && selectedFile.type === 'application/pdf') {
      setFile(selectedFile);
      setError(null);
    } else {
      setError('Please select a valid PDF file.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFileSelect(e.target.files[0]);
    }
  };

  const handleDragEvents = (e: DragEvent<HTMLDivElement>, isEntering: boolean) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(isEntering);
  };
  
  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    handleDragEvents(e, false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleParse = async () => {
    if (!file) {
      setError('Please select a file first.');
      return;
    }
    setIsParsing(true);
    setError(null);
    setParsedItems(null);
    try {
      const items = await parseProformaInvoiceFromFile(file, po.items);
      setParsedItems(items);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setIsParsing(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedItems && parsedItems.length > 0) {
      const fullDeliveryItems: DeliveryItem[] = parsedItems.map(pItem => {
        const poItem = po.items.find(item => item.sku === pItem.sku);
        return {
          sku: pItem.sku,
          quantity: pItem.quantity,
          modelNumber: poItem?.modelNumber || null,
          name: poItem?.name || 'Unknown Item',
        };
      });
      createDelivery(po.id, fullDeliveryItems, { deliveryDate, timeSlot });
      onClose();
    } else {
      setError("Cannot create a delivery with no items.");
    }
  };
  
  const handleReset = () => {
    setFile(null);
    setParsedItems(null);
    setError(null);
  }

  const getFullItemDetails = (sku: string) => {
    return po.items.find(item => item.sku === sku);
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="p-6 border-b">
          <h2 className="text-xl font-bold text-slate-800">Create Delivery from Invoice</h2>
          <p className="text-sm text-slate-500">Upload a Proforma Invoice PDF for PO: {po.poNumber}</p>
        </div>
        
        <div className="p-6 flex-grow overflow-y-auto">
          {parsedItems ? (
            <div className="space-y-4">
              <div>
                <h3 className="font-semibold text-slate-800 mb-2">Invoice Items Identified</h3>
                <p className="text-sm text-slate-600 mb-4">Please review the items extracted by the AI and set a delivery schedule.</p>
                <div className="border rounded-lg overflow-hidden">
                  <table className="min-w-full divide-y divide-slate-200">
                      <thead className="bg-slate-50">
                          <tr>
                              <th className="px-4 py-2 text-left text-xs font-medium text-slate-500 uppercase">SKU</th>
                              <th className="px-4 py-2 text-left text-xs font-medium text-slate-500 uppercase">Model Number</th>
                              <th className="px-4 py-2 text-right text-xs font-medium text-slate-500 uppercase">Quantity</th>
                          </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-slate-200">
                          {parsedItems.map(item => {
                              const fullItem = getFullItemDetails(item.sku);
                              return (
                                <tr key={item.sku}>
                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-600">{item.sku}</td>
                                    <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-slate-800">{fullItem?.modelNumber || 'N/A'}</td>
                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-600 text-right font-semibold">{item.quantity}</td>
                                </tr>
                              )
                          })}
                      </tbody>
                  </table>
                </div>
              </div>
              <div>
                 <h3 className="font-semibold text-slate-800 mb-2">Set Delivery Schedule</h3>
                 <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="deliveryDate" className="block text-sm font-medium text-slate-700">Delivery Date</label>
                        <input type="date" id="deliveryDate" value={deliveryDate} onChange={e => setDeliveryDate(e.target.value)} className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"/>
                    </div>
                    <div>
                        <label htmlFor="timeSlot" className="block text-sm font-medium text-slate-700">Time Slot</label>
                        <select id="timeSlot" value={timeSlot} onChange={e => setTimeSlot(e.target.value)} className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm">
                            <option>9am-12pm</option>
                            <option>12pm-3pm</option>
                            <option>3pm-6pm</option>
                        </select>
                    </div>
                 </div>
              </div>
            </div>
          ) : (
             <div className="space-y-4">
                <div 
                    onDragEnter={(e) => handleDragEvents(e, true)}
                    onDragLeave={(e) => handleDragEvents(e, false)}
                    onDragOver={(e) => handleDragEvents(e, true)}
                    onDrop={handleDrop}
                    className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${isDragging ? 'border-blue-500 bg-blue-50' : 'border-slate-300 bg-slate-50'}`}
                >
                    <IconUpload className="mx-auto h-12 w-12 text-slate-400" />
                    <p className="mt-2 font-semibold text-slate-700">Drag & drop Proforma Invoice PDF</p>
                    <label htmlFor="file-upload" className="cursor-pointer text-blue-600 font-semibold hover:underline mt-2 inline-block">
                        or choose a file
                    </label>
                    <input id="file-upload" name="file-upload" type="file" className="sr-only" accept="application/pdf" onChange={handleFileChange} />
                </div>
                {file && (
                    <div className="flex items-center p-3 border rounded-lg bg-slate-50">
                        <IconFileDescription className="h-8 w-8 text-slate-500 mr-3 flex-shrink-0" />
                        <div className="flex-grow">
                            <p className="text-sm font-semibold text-slate-800 truncate">{file.name}</p>
                            <p className="text-xs text-slate-500">{`${(file.size / 1024).toFixed(1)} KB`}</p>
                        </div>
                        <button onClick={handleReset} className="text-sm text-red-500 hover:underline ml-2">Remove</button>
                    </div>
                )}
            </div>
          )}
          {error && <p className="text-sm text-red-600 bg-red-50 p-3 rounded-md mt-4">{error}</p>}
        </div>

        <div className="p-6 bg-slate-50 border-t flex justify-between items-center">
            {parsedItems && (
                 <button type="button" onClick={handleReset} className="px-4 py-2 bg-white border border-slate-300 rounded-md text-sm font-medium text-slate-700 hover:bg-slate-50">Upload different invoice</button>
            )}
            <div className="flex justify-end gap-4 ml-auto">
                <button type="button" onClick={onClose} className="px-4 py-2 bg-white border border-slate-300 rounded-md text-sm font-medium text-slate-700 hover:bg-slate-50">Cancel</button>
                {parsedItems ? (
                     <button type="submit" onClick={handleSubmit} className="px-4 py-2 bg-green-600 text-white rounded-md text-sm font-medium hover:bg-green-700">Create Delivery Schedule</button>
                ): (
                    <button 
                        type="button" 
                        onClick={handleParse} 
                        disabled={!file || isParsing}
                        className="px-4 py-2 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700 flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed w-40"
                    >
                        {isParsing ? <Spinner /> : <IconSparkles className="h-5 w-5 mr-2" />}
                        {isParsing ? 'Processing...' : 'Parse Invoice'}
                    </button>
                )}
            </div>
        </div>
      </div>
    </div>
  );
};
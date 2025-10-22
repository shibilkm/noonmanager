import React, { useState } from 'react';
import { OrderItem } from '../types';

interface DataEntryModalProps {
  items: OrderItem[];
  onSubmit: (data: OrderItem[]) => void;
}

interface ModelNumberState {
  [id: string]: string;
}

export const DataEntryModal: React.FC<DataEntryModalProps> = ({ items, onSubmit }) => {
  const [modelNumbers, setModelNumbers] = useState<ModelNumberState>({});

  const handleModelNumberChange = (id: string, value: string) => {
    setModelNumbers(prev => ({ ...prev, [id]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const updatedItems = items.map(item => ({
        ...item,
        modelNumber: modelNumbers[item.id] || item.modelNumber,
    }));
    onSubmit(updatedItems);
  };

  return (
    <div className="bg-slate-50 p-4 rounded-lg border">
      <h3 className="text-lg font-semibold text-slate-800">
        Data Reconciliation Needed
      </h3>
      <p className="text-sm text-slate-600 mb-4">
        The AI could not find a model number for the following items. Please enter them manually.
      </p>

      <form onSubmit={handleSubmit} className="space-y-4 max-h-64 overflow-y-auto pr-2">
        {items.map(item => (
          <div key={item.id} className="p-3 border rounded-md bg-white">
            <p className="text-sm font-medium text-slate-900 truncate">{item.name}</p>
            <p className="text-xs text-slate-500 mb-2">SKU: {item.sku}</p>
            <div>
              <label htmlFor={`model-${item.id}`} className="sr-only">Model Number</label>
              <input
                type="text"
                id={`model-${item.id}`}
                placeholder="Enter Model Number"
                required
                onChange={(e) => handleModelNumberChange(item.id, e.target.value)}
                className="block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
              />
            </div>
          </div>
        ))}
         <div className="pt-2 flex justify-end">
            <button type="submit" className="px-4 py-2 bg-green-600 text-white rounded-md text-sm font-medium hover:bg-green-700">
                Continue
            </button>
        </div>
      </form>
    </div>
  );
};
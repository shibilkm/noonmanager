import React, { useState } from 'react';
import { PurchaseOrder, OrderItem, DeliveryItem } from '../types';
import { useOrders } from '../context/OrderContext';

interface CreateSwiftshipModalProps {
  po: PurchaseOrder;
  remainingItems: OrderItem[];
  onClose: () => void;
}

type QuantitiesState = { [sku: string]: number };

export const CreateSwiftshipModal: React.FC<CreateSwiftshipModalProps> = ({ po, remainingItems, onClose }) => {
  const { createSwiftshipDelivery } = useOrders();
  const [quantities, setQuantities] = useState<QuantitiesState>({});

  const handleQuantityChange = (sku: string, value: string, max: number) => {
    const numValue = parseInt(value, 10);
    if (isNaN(numValue) || numValue < 0) {
        setQuantities(prev => ({ ...prev, [sku]: 0 }));
    } else {
        setQuantities(prev => ({ ...prev, [sku]: Math.min(numValue, max) }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const itemsToDeliver: DeliveryItem[] = Object.entries(quantities)
      .filter(([, qty]) => qty > 0)
      .map(([sku, quantity]) => {
        const originalItem = po.items.find(item => item.sku === sku)!;
        return {
          sku,
          quantity,
          modelNumber: originalItem.modelNumber,
          name: originalItem.name,
        };
      });

    if (itemsToDeliver.length > 0) {
      createSwiftshipDelivery(po.id, itemsToDeliver);
      onClose();
    } else {
      alert("Please enter a quantity for at least one item.");
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="p-6 border-b">
          <h2 className="text-xl font-bold text-slate-800">Create Swiftship Delivery</h2>
          <p className="text-sm text-slate-500">Log items moved to your Swiftship location for PO: {po.poNumber}</p>
        </div>
        
        <div className="p-6 flex-grow overflow-y-auto">
          <p className="text-sm text-slate-600 mb-4">Enter the quantities for each item being moved. This does not require an ASN or proforma invoice.</p>
          <div className="border rounded-lg overflow-hidden">
            <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50">
                    <tr>
                        <th className="px-4 py-2 text-left text-xs font-medium text-slate-500 uppercase">Model Number</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-slate-500 uppercase">Remaining</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-slate-500 uppercase">Quantity to Ship</th>
                    </tr>
                </thead>
                <tbody className="bg-white divide-y divide-slate-200">
                    {remainingItems.map(item => (
                        <tr key={item.sku}>
                            <td className="px-4 py-3 whitespace-nowrap">
                                <p className="text-sm font-medium text-slate-800">{item.modelNumber}</p>
                                <p className="text-xs text-slate-500">SKU: {item.sku}</p>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-600 font-semibold">{item.quantity}</td>
                            <td className="px-4 py-3 whitespace-nowrap">
                                <input
                                    type="number"
                                    min="0"
                                    max={item.quantity}
                                    value={quantities[item.sku] || ''}
                                    onChange={(e) => handleQuantityChange(item.sku, e.target.value, item.quantity)}
                                    className="block w-24 rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                                    placeholder="0"
                                />
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
          </div>
        </div>

        <div className="p-6 bg-slate-50 border-t flex justify-end gap-4">
            <button type="button" onClick={onClose} className="px-4 py-2 bg-white border border-slate-300 rounded-md text-sm font-medium text-slate-700 hover:bg-slate-50">Cancel</button>
            <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-md text-sm font-medium hover:bg-indigo-700">Create Swiftship</button>
        </div>
      </form>
    </div>
  );
};
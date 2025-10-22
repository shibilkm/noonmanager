import React, { useState, useMemo } from 'react';
import { useOrders } from '../context/OrderContext';
import { PurchaseOrder, POStatus } from '../types';
import { Card } from './shared/Card';
import { IconChevronRight, IconUpload, IconTrash } from './icons';
import { UploadPOModal } from './UploadPOModal';

const StatusBadge: React.FC<{ status: POStatus }> = ({ status }) => {
  const baseClasses = "px-3 py-1 text-xs font-semibold rounded-full inline-block";
  const statusClasses = {
    'New': 'bg-blue-100 text-blue-800',
    'Partially Fulfilled': 'bg-yellow-100 text-yellow-800',
    'Fulfilled': 'bg-green-100 text-green-800',
    'Canceled': 'bg-red-100 text-red-800',
  };
  return <span className={`${baseClasses} ${statusClasses[status]}`}>{status}</span>;
};


interface PurchaseOrderListProps {
  onSelectOrder: (orderId: string) => void;
}

export const PurchaseOrderList: React.FC<PurchaseOrderListProps> = ({ onSelectOrder }) => {
  const { purchaseOrders, deletePurchaseOrder, getPOQuantities } = useOrders();
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [filters, setFilters] = useState({ po: '', model: '', nin: '' });

  const handleFilterChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFilters(prev => ({ ...prev, [name]: value }));
  };

  const filteredPOs = useMemo(() => {
    return purchaseOrders.filter(po => {
      const poMatch = filters.po ? po.poNumber.toLowerCase().includes(filters.po.toLowerCase()) : true;
      const modelMatch = filters.model ? po.items.some(item => item.modelNumber?.toLowerCase().includes(filters.model.toLowerCase())) : true;
      const ninMatch = filters.nin ? po.items.some(item => item.sku.toLowerCase().includes(filters.nin.toLowerCase())) : true;
      return poMatch && modelMatch && ninMatch;
    });
  }, [purchaseOrders, filters]);

  return (
    <div className="space-y-6">
      <header className="flex justify-between items-center">
        <div>
            <h1 className="text-3xl font-bold text-slate-900">Purchase Orders</h1>
            <p className="text-slate-500 mt-1">Manage all your incoming orders from Noon.</p>
        </div>
        <button 
            onClick={() => setIsUploadModalOpen(true)}
            className="bg-blue-600 text-white font-bold py-2 px-4 rounded-lg shadow hover:bg-blue-700 transition-colors flex items-center"
        >
          <IconUpload className="h-5 w-5 mr-2" /> Upload PO
        </button>
      </header>

      <Card className="p-4 space-y-4">
        <h3 className="font-semibold text-slate-700">Filter Orders</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input type="text" name="po" placeholder="PO Number..." value={filters.po} onChange={handleFilterChange} className="form-input w-full rounded-md border-slate-300" />
          <input type="text" name="model" placeholder="Model Number..." value={filters.model} onChange={handleFilterChange} className="form-input w-full rounded-md border-slate-300" />
          <input type="text" name="nin" placeholder="NIN (SKU)..." value={filters.nin} onChange={handleFilterChange} className="form-input w-full rounded-md border-slate-300" />
        </div>
      </Card>
      
      <Card className='p-0 overflow-hidden'>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50">
              <tr>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">PO Number</th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Order Date</th>
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">Total Qty</th>
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">Delivered Qty</th>
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">Remaining Qty</th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Status</th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Actions</th>
                <th scope="col" className="relative px-6 py-3">
                  <span className="sr-only">View</span>
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-slate-200">
              {filteredPOs.map((po) => {
                const { totalQty, deliveredQty, remainingQty } = getPOQuantities(po.id);
                return (
                <tr key={po.id} className="hover:bg-slate-50 transition-colors group">
                  <td className="px-6 py-4 whitespace-nowrap cursor-pointer" onClick={() => onSelectOrder(po.id)}>
                    <div className="text-sm font-semibold text-blue-600">{po.poNumber}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500 cursor-pointer" onClick={() => onSelectOrder(po.id)}>{new Date(po.orderDate).toLocaleDateString()}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600 text-right font-medium cursor-pointer" onClick={() => onSelectOrder(po.id)}>{totalQty}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-green-600 text-right font-medium cursor-pointer" onClick={() => onSelectOrder(po.id)}>{deliveredQty}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-orange-600 text-right font-medium cursor-pointer" onClick={() => onSelectOrder(po.id)}>{remainingQty}</td>
                  <td className="px-6 py-4 whitespace-nowrap cursor-pointer" onClick={() => onSelectOrder(po.id)}>
                    <StatusBadge status={po.status} />
                  </td>

                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                     <button
                        onClick={(e) => {
                            e.stopPropagation();
                            if (window.confirm(`Are you sure you want to delete PO ${po.poNumber}? This will also remove all associated deliveries.`)) {
                                deletePurchaseOrder(po.id);
                            }
                        }}
                        className="text-slate-400 hover:text-red-600 p-1 rounded-full transition-colors"
                        aria-label={`Delete PO ${po.poNumber}`}
                    >
                        <IconTrash className="h-5 w-5" />
                    </button>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium cursor-pointer" onClick={() => onSelectOrder(po.id)}>
                    <IconChevronRight className="h-5 w-5 text-slate-400 group-hover:text-slate-700" />
                  </td>
                </tr>
              )})}
            </tbody>
          </table>
        </div>
      </Card>
      
      {isUploadModalOpen && <UploadPOModal onClose={() => setIsUploadModalOpen(false)} />}
    </div>
  );
};

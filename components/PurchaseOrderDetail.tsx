import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useOrders } from '../context/OrderContext';
import { Card } from './shared/Card';
import { IconPlus, IconTruckDelivery, IconBolt } from './icons';
import { DeliveryItem, OrderItem } from '../types';
import { CreateDeliveryModal } from './CreateDeliveryModal';
import { DeliveryList } from './DeliveryList';
import { CreateSwiftshipModal } from './CreateSwiftshipModal';

interface PurchaseOrderDetailProps {
  orderId: string;
  onBack: () => void;
}

const CreateDeliveryButton: React.FC<{ onClickStandard: () => void; onClickSwiftship: () => void }> = ({ onClickStandard, onClickSwiftship }) => {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <div className="relative" ref={dropdownRef}>
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="bg-blue-600 text-white font-bold py-2 px-4 rounded-lg shadow hover:bg-blue-700 transition-colors flex items-center"
            >
                <IconPlus className="h-5 w-5 mr-2" /> Create Delivery
            </button>
            {isOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-md shadow-lg bg-white ring-1 ring-black ring-opacity-5 z-10">
                    <div className="py-1">
                        <a
                            href="#"
                            onClick={(e) => { e.preventDefault(); onClickStandard(); setIsOpen(false); }}
                            className="flex items-center px-4 py-2 text-sm text-slate-700 hover:bg-slate-100"
                        >
                            <IconTruckDelivery className="h-5 w-5 mr-3 text-slate-500"/>
                            From Invoice (Standard)
                        </a>
                        <a
                            href="#"
                            onClick={(e) => { e.preventDefault(); onClickSwiftship(); setIsOpen(false); }}
                            className="flex items-center px-4 py-2 text-sm text-slate-700 hover:bg-slate-100"
                        >
                            <IconBolt className="h-5 w-5 mr-3 text-slate-500"/>
                            Create Swiftship
                        </a>
                    </div>
                </div>
            )}
        </div>
    );
};


export const PurchaseOrderDetail: React.FC<PurchaseOrderDetailProps> = ({ orderId, onBack }) => {
  const { getPOById, getRemainingItems } = useOrders();
  const [modalType, setModalType] = useState<'standard' | 'swiftship' | null>(null);

  const po = useMemo(() => getPOById(orderId), [orderId, getPOById]);
  const remainingItems = useMemo(() => getRemainingItems(orderId), [orderId, getRemainingItems]);

  if (!po) {
    return (
      <div className="text-center p-10">
        <h2 className="text-xl font-semibold">Purchase Order not found.</h2>
        <button onClick={onBack} className="mt-4 text-blue-600 hover:underline">Go back to list</button>
      </div>
    );
  }

  const hasRemainingItems = remainingItems.some(item => item.quantity > 0);

  return (
    <div className="space-y-6">
      <header>
        <button onClick={onBack} className="text-sm text-blue-600 hover:underline mb-2">&larr; Back to all orders</button>
        <div className="flex justify-between items-start">
            <div>
                <h1 className="text-3xl font-bold text-slate-900">{po.poNumber}</h1>
                <p className="text-slate-500 mt-1">Details for purchase order from {po.vendor} on {new Date(po.orderDate).toLocaleDateString()}.</p>
            </div>
            {hasRemainingItems && (
              <CreateDeliveryButton 
                onClickStandard={() => setModalType('standard')}
                onClickSwiftship={() => setModalType('swiftship')}
              />
            )}
        </div>
      </header>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
            <Card>
                <h3 className="text-lg font-semibold mb-4 text-slate-800">All Items on PO</h3>
                 <ItemTable items={po.items} />
            </Card>
            <Card>
                <h3 className="text-lg font-semibold mb-4 text-slate-800">Remaining Items to be Shipped</h3>
                 {hasRemainingItems ? <ItemTable items={remainingItems} /> : <p className="text-slate-500">All items from this PO have been scheduled for delivery.</p>}
            </Card>
        </div>
        <Card className="lg:col-span-1">
          <h3 className="text-lg font-semibold mb-4 text-slate-800">Order Summary</h3>
          <div className="space-y-3">
            <SummaryItem label="PO Number" value={po.poNumber} />
            <SummaryItem label="PO Category" value={po.category} />
            <SummaryItem label="Vendor" value={po.vendor} />
            <SummaryItem label="Order Date" value={new Date(po.orderDate).toLocaleDateString()} />
            <SummaryItem label="Status" value={po.status} />
            <SummaryItem label="Total Items" value={po.items.reduce((sum, item) => sum + item.quantity, 0).toString()} />
            <SummaryItem label="Total CBM (m³)" value={po.cbm.toFixed(2)} />
            <SummaryItem label="Total Value" value={`AED ${po.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}`} isBold={true} />
          </div>
        </Card>
      </div>

      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-4">Delivery History for this PO</h2>
        <DeliveryList poId={orderId} />
      </div>

      {modalType === 'standard' && <CreateDeliveryModal po={po} remainingItems={remainingItems} onClose={() => setModalType(null)} />}
      {modalType === 'swiftship' && <CreateSwiftshipModal po={po} remainingItems={remainingItems} onClose={() => setModalType(null)} />}
    </div>
  );
};

const ItemTable: React.FC<{items: (OrderItem | DeliveryItem)[]}> = ({ items }) => (
    <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50">
                <tr>
                    <th className="px-4 py-2 text-left text-xs font-medium text-slate-500 uppercase">SKU (NINS)</th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-slate-500 uppercase">Model Number</th>
                    <th className="px-4 py-2 text-right text-xs font-medium text-slate-500 uppercase">Quantity</th>
                </tr>
            </thead>
            <tbody className="bg-white divide-y divide-slate-200">
                {items.map(item => (
                    <tr key={item.sku}>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-600">{item.sku}</td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-slate-800">{item.modelNumber || <span className="text-red-500 italic">Not found</span>}</td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-600 text-right font-semibold">{item.quantity}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    </div>
);

const SummaryItem: React.FC<{label: string, value: string, isBold?: boolean}> = ({label, value, isBold}) => (
  <div className="flex justify-between items-center">
    <span className="text-sm text-slate-500">{label}</span>
    <span className={`text-sm ${isBold ? 'font-bold text-slate-800' : 'text-slate-700'}`}>{value}</span>
  </div>
);
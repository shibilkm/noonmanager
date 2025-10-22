import React, { useMemo, useState } from 'react';
import { useOrders } from '../context/OrderContext';
import { Delivery, PaymentStatus } from '../types';
import { Card } from './shared/Card';
import { generateDeliveryEmailBody } from '../services/geminiService';
import { IconSparkles, IconTrash, IconArrowPath, IconBolt } from './icons';

interface DeliveryListProps {
  poId?: string;
}

type DerivedDeliveryStatus = 'Slot Pending' | 'Upcoming' | 'Pending Confirmation' | 'Delivered' | 'Returned/Failed' | 'Canceled' | 'Swiftshipped';

const DerivedStatusBadge: React.FC<{ status: DerivedDeliveryStatus }> = ({ status }) => {
  const base = "px-3 py-1 text-xs font-semibold rounded-full";
  const colors: Record<DerivedDeliveryStatus, string> = {
    'Slot Pending': 'bg-gray-200 text-gray-800',
    'Upcoming': 'bg-blue-100 text-blue-800',
    'Pending Confirmation': 'bg-yellow-100 text-yellow-800 animate-pulse',
    'Delivered': 'bg-green-100 text-green-800',
    'Returned/Failed': 'bg-red-100 text-red-800',
    'Canceled': 'bg-slate-100 text-slate-800',
    'Swiftshipped': 'bg-indigo-100 text-indigo-800',
  };
  return <span className={`${base} ${colors[status]}`}>{status}</span>;
};


const PaymentStatusBadge: React.FC<{ status: PaymentStatus }> = ({ status }) => {
    const base = "px-3 py-1 text-xs font-semibold rounded-full";
    const colors = {
      Unpaid: 'bg-orange-100 text-orange-800',
      Paid: 'bg-green-100 text-green-800',
      Overdue: 'bg-red-100 text-red-800',
    };
    return <span className={`${base} ${colors[status]}`}>{status}</span>;
};

const ExpandedDeliveryRow: React.FC<{ delivery: Delivery, derivedStatus: DerivedDeliveryStatus }> = ({ delivery, derivedStatus }) => {
    const { updateDeliveryDetails, deleteDelivery, rescheduleDelivery, confirmDelivery } = useOrders();
    const [isLoading, setIsLoading] = useState(false);
    const [emailBody, setEmailBody] = useState('');
    const [scheduleInput, setScheduleInput] = useState({
        asn: delivery.asn || '',
        deliveryDate: delivery.deliveryDate,
        timeSlot: delivery.timeSlot,
    });

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setScheduleInput(prev => ({ ...prev, [name]: value }));
    };

    const handleSaveSchedule = () => {
        if (!scheduleInput.deliveryDate) {
            alert('Please select a delivery date.');
            return;
        }
        updateDeliveryDetails(delivery.id, {
            asn: scheduleInput.asn.trim() || null,
            deliveryDate: scheduleInput.deliveryDate,
            timeSlot: scheduleInput.timeSlot,
        });
        alert('Schedule updated!');
    };

    const handleGenerateEmail = async () => {
        setIsLoading(true);
        const body = await generateDeliveryEmailBody({ ...delivery, ...scheduleInput });
        setEmailBody(body);
        setIsLoading(false);
    };
    
    const handleDelete = () => {
      if (window.confirm(`Are you sure you want to delete this delivery? This will return its items to the PO.`)) {
        deleteDelivery(delivery.id);
      }
    }

    const handleReschedule = () => {
      if(window.confirm('This will cancel the current failed delivery and create a new, identical one to be scheduled. Are you sure?')) {
        rescheduleDelivery(delivery.id);
      }
    }

    const handleConfirm = () => {
        confirmDelivery(delivery.id);
    }

    return (
        <div className="p-4 bg-slate-100 border-t border-slate-200">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="md:col-span-1">
                    <h4 className="font-bold text-md mb-2 text-slate-800">Items in this Delivery:</h4>
                    <ul className="list-disc pl-5 space-y-1 text-sm text-slate-600">
                        {delivery.items.map(item => <li key={item.sku}>{item.modelNumber || item.name} - <strong>{item.quantity} units</strong></li>)}
                    </ul>
                </div>
                {delivery.deliveryType === 'Standard' && (
                  <>
                    <div className="md:col-span-1">
                        <h4 className="font-bold text-md mb-2 text-slate-800">Manage Shipment</h4>
                        <div className="space-y-3">
                            <div>
                                <label className="block text-xs font-medium text-slate-600 mb-1">ASN Number</label>
                                <input
                                    type="text"
                                    name="asn"
                                    value={scheduleInput.asn}
                                    onChange={handleInputChange}
                                    placeholder="Enter ASN Number"
                                    className="block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-xs font-medium text-slate-600 mb-1">Delivery Date</label>
                                    <input
                                        type="date"
                                        name="deliveryDate"
                                        value={scheduleInput.deliveryDate}
                                        onChange={handleInputChange}
                                        className="block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-600 mb-1">Time Slot</label>
                                    <select 
                                        name="timeSlot" 
                                        value={scheduleInput.timeSlot} 
                                        onChange={handleInputChange} 
                                        className="block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                                    >
                                        <option>9am-12pm</option>
                                        <option>12pm-3pm</option>
                                        <option>3pm-6pm</option>
                                    </select>
                                </div>
                            </div>
                            <button onClick={handleSaveSchedule} className="w-full px-3 py-2 bg-blue-600 text-white text-sm font-semibold rounded-md hover:bg-blue-700 shadow">Save Schedule</button>

                            {derivedStatus === 'Pending Confirmation' && (
                                <button onClick={handleConfirm} className="w-full px-4 py-2 bg-green-600 text-white font-semibold rounded-md hover:bg-green-700 shadow">
                                  Confirm as Delivered
                                </button>
                            )}

                            {derivedStatus === 'Returned/Failed' && (
                               <button onClick={handleReschedule} className="flex items-center gap-2 text-sm font-semibold text-orange-600 hover:text-orange-800">
                                 <IconArrowPath className="w-4 h-4" /> Reschedule Delivery
                               </button>
                            )}
                        </div>
                    </div>
                    <div className="md:col-span-1">
                        <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 h-full">
                            <button onClick={handleGenerateEmail} disabled={isLoading || !delivery.asn} className="flex items-center gap-2 text-sm font-semibold text-blue-600 hover:text-blue-800 disabled:opacity-50 disabled:cursor-not-allowed">
                                <IconSparkles className="w-5 h-5" />
                                {isLoading ? 'Generating...' : 'Generate Shipping Email'}
                            </button>
                            {!delivery.asn && <p className="text-xs text-slate-400 mt-1">ASN is required to generate email.</p>}
                            {emailBody && (
                                <div className="mt-4">
                                    <textarea
                                        readOnly
                                        className="w-full h-40 p-2 text-sm border border-slate-300 rounded-md bg-white font-mono"
                                        value={emailBody}
                                    />
                                    <button
                                        onClick={() => navigator.clipboard.writeText(emailBody)}
                                        className="mt-2 text-xs font-semibold text-slate-600 hover:text-black"
                                    >
                                        Copy to Clipboard
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                  </>
                )}
                 <div className="md:col-span-3 flex justify-end">
                    <button onClick={handleDelete} className="flex items-center gap-2 text-sm font-semibold text-red-600 hover:text-red-800">
                        <IconTrash className="w-4 h-4" /> Delete Delivery
                    </button>
                </div>
            </div>
        </div>
    );
};

type StatusFilter = 'All' | 'Upcoming' | 'Slot Pending' | 'Pending Confirmation' | 'Completed' | 'Returned/Failed';
const statusFilters: StatusFilter[] = ['All', 'Upcoming', 'Slot Pending', 'Pending Confirmation', 'Completed', 'Returned/Failed'];

export const DeliveryList: React.FC<DeliveryListProps> = ({ poId }) => {
  const { deliveries, getDeliveriesForPO } = useOrders();
  const [expandedRow, setExpandedRow] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<StatusFilter>('All');

  const allDeliveries = useMemo(() => {
    return poId ? getDeliveriesForPO(poId) : deliveries;
  }, [poId, deliveries, getDeliveriesForPO]);
  
  const getDerivedStatus = (delivery: Delivery): DerivedDeliveryStatus => {
    // Terminal statuses are always shown as is.
    const terminalStatuses: DerivedDeliveryStatus[] = ['Delivered', 'Returned/Failed', 'Canceled', 'Swiftshipped'];
    if (terminalStatuses.includes(delivery.status as DerivedDeliveryStatus)) {
        return delivery.status as DerivedDeliveryStatus;
    }

    if (delivery.deliveryType === 'Standard') {
        if (!delivery.asn) {
            return 'Slot Pending';
        }
        
        const today = new Date();
        today.setHours(0, 0, 0, 0); // Normalize today to the start of the day
        const deliveryDate = new Date(delivery.deliveryDate);
        
        if (deliveryDate < today) {
            return 'Pending Confirmation';
        } else {
            return 'Upcoming';
        }
    }
    // Should not be reached for standard types, but as a fallback.
    return 'Upcoming';
  };
  
  const displayedDeliveries = useMemo(() => {
    const filtered = allDeliveries.map(d => ({ ...d, derivedStatus: getDerivedStatus(d) }));

    if (activeFilter === 'All') return filtered;
    if (activeFilter === 'Completed') return filtered.filter(d => d.derivedStatus === 'Delivered' || d.derivedStatus === 'Swiftshipped');
    return filtered.filter(d => d.derivedStatus === activeFilter);

  }, [allDeliveries, activeFilter]);
  
  if (allDeliveries.length === 0 && poId) {
    return <Card><p className="text-slate-500">No deliveries have been scheduled for this purchase order yet.</p></Card>;
  }
  
  if (allDeliveries.length === 0 && !poId) {
    return (
        <div className="space-y-6">
            <header>
              <h1 className="text-3xl font-bold text-slate-900">All Deliveries</h1>
              <p className="text-slate-500 mt-1">Track all shipments and their payment status.</p>
            </header>
            <Card><p className="text-slate-500">No deliveries have been created yet.</p></Card>
        </div>
    );
  }

  const toggleRow = (id: string) => {
    setExpandedRow(prev => (prev === id ? null : id));
  };
  
  return (
    <div className="space-y-6">
      {!poId && (
        <>
          <header>
            <h1 className="text-3xl font-bold text-slate-900">All Deliveries</h1>
            <p className="text-slate-500 mt-1">Track all shipments and their payment status.</p>
          </header>
          <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto pb-2">
            {statusFilters.map(filter => (
              <button 
                key={filter}
                onClick={() => setActiveFilter(filter)}
                className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${
                  activeFilter === filter 
                  ? 'border-blue-600 text-blue-600' 
                  : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                {filter}
              </button>
            ))}
          </div>
        </>
      )}
      <Card className='p-0 overflow-hidden'>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">ASN/Type</th>
                {!poId && <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">PO Number</th>}
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Delivery Date</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Payment Status</th>
                <th className="relative px-6 py-3"><span className="sr-only">Details</span></th>
              </tr>
            </thead>
            <tbody className="bg-white">
              {displayedDeliveries.map((d) => (
                <React.Fragment key={d.id}>
                  <tr className="hover:bg-slate-50 transition-colors cursor-pointer" onClick={() => toggleRow(d.id)}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold">
                      {d.deliveryType === 'Swiftship' ? (
                          <span className="flex items-center text-indigo-600"><IconBolt className="w-4 h-4 mr-2" /> Swiftship</span>
                      ) : (
                          d.asn || <span className="text-slate-400 italic">No ASN</span>
                      )}
                    </td>
                    {!poId && <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{d.poNumber}</td>}
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{new Date(d.deliveryDate).toLocaleDateString()}</td>
                    <td className="px-6 py-4 whitespace-nowrap"><DerivedStatusBadge status={d.derivedStatus} /></td>
                    <td className="px-6 py-4 whitespace-nowrap"><PaymentStatusBadge status={d.paymentStatus} /></td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <span className={`transform transition-transform inline-block ${expandedRow === d.id ? 'rotate-90' : ''}`}>&#9656;</span>
                    </td>
                  </tr>
                  {expandedRow === d.id && (
                    <tr>
                      <td colSpan={poId ? 5 : 6} className="p-0">
                         <ExpandedDeliveryRow delivery={d} derivedStatus={d.derivedStatus} />
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
import { useState, useMemo, useCallback, useEffect } from 'react';
import { PurchaseOrder, Delivery, OrderItem, DeliveryItem, POStatus, DeliveryStatus, PaymentStatus, Invoice, ItemCategory, ProductSearchResult } from '../types';

const usePersistentState = <T,>(key: string, defaultValue: T): [T, React.Dispatch<React.SetStateAction<T>>] => {
  const [state, setState] = useState<T>(() => {
    try {
      const storedValue = localStorage.getItem(key);
      return storedValue ? JSON.parse(storedValue) : defaultValue;
    } catch (error) {
      console.error(`Error reading from localStorage key “${key}”:`, error);
      return defaultValue;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch (error) {
      console.error(`Error writing to localStorage key “${key}”:`, error);
    }
  }, [key, state]);

  return [state, setState];
};

export const useOrderManager = () => {
  const [purchaseOrders, setPurchaseOrders] = usePersistentState<PurchaseOrder[]>('noon_purchaseOrders', []);
  const [deliveries, setDeliveries] = usePersistentState<Delivery[]>('noon_deliveries', []);
  const [invoices, setInvoices] = usePersistentState<Invoice[]>('noon_invoices', []);

  const getPOById = useCallback((id: string) => {
    return purchaseOrders.find(po => po.id === id);
  }, [purchaseOrders]);

  const getDeliveriesForPO = useCallback((poId: string) => {
    return deliveries.filter(d => d.poId === poId).sort((a, b) => new Date(b.creationDate).getTime() - new Date(a.creationDate).getTime());
  }, [deliveries]);

  const getRemainingItems = useCallback((poId: string): OrderItem[] => {
    const po = getPOById(poId);
    if (!po) return [];

    const deliveredItems = getDeliveriesForPO(poId)
      .filter(d => d.status !== 'Canceled' && d.status !== 'Returned/Failed')
      .flatMap(d => d.items);
    
    const deliveredQuantities = deliveredItems.reduce((acc, item) => {
      acc[item.sku] = (acc[item.sku] || 0) + item.quantity;
      return acc;
    }, {} as Record<string, number>);

    return po.items.map(item => ({
      ...item,
      quantity: item.quantity - (deliveredQuantities[item.sku] || 0),
    })).filter(item => item.quantity > 0);
  }, [getPOById, getDeliveriesForPO]);

  const getPOQuantities = useCallback((poId: string) => {
    const po = getPOById(poId);
    if (!po) return { totalQty: 0, deliveredQty: 0, remainingQty: 0 };

    const totalQty = po.items.reduce((sum, item) => sum + item.quantity, 0);
    const remainingQty = getRemainingItems(poId).reduce((sum, item) => sum + item.quantity, 0);
    const deliveredQty = totalQty - remainingQty;

    return { totalQty, deliveredQty, remainingQty };
  }, [getPOById, getRemainingItems]);

  const recalculatePOStatus = useCallback((poId: string) => {
    const po = getPOById(poId);
    if (!po || po.status === 'Canceled') return;

    const { remainingQty, totalQty } = getPOQuantities(poId);

    let newStatus: POStatus;
    if (remainingQty <= 0) {
      newStatus = 'Fulfilled';
    } else if (remainingQty < totalQty) {
      newStatus = 'Partially Fulfilled';
    } else {
      newStatus = 'New';
    }

    if (newStatus !== po.status) {
      setPurchaseOrders(prev => prev.map(p => p.id === poId ? { ...p, status: newStatus } : p));
    }
  }, [getPOById, getPOQuantities, setPurchaseOrders]);

  const recalculatePOCbm = useCallback((poId: string, currentDeliveries: Delivery[]) => {
      const poDeliveries = currentDeliveries.filter(d => d.poId === poId && d.status !== 'Canceled');
      const totalCbm = poDeliveries.reduce((sum, d) => sum + d.cbm, 0);
      setPurchaseOrders(prev => prev.map(p => p.id === poId ? { ...p, cbm: totalCbm } : p));
  }, [setPurchaseOrders]);


  const addPurchaseOrder = (poData: Omit<PurchaseOrder, 'id' | 'status' | 'cbm' | 'category'>) => {
    const categoryCounts = poData.items.reduce((acc, item) => {
      acc[item.category] = (acc[item.category] || 0) + 1;
      return acc;
    }, {} as Record<ItemCategory, number>);
    
    const dominantCategory = (Object.keys(categoryCounts) as ItemCategory[]).reduce((a, b) => categoryCounts[a] > categoryCounts[b] ? a : b, 'Unknown');

    const newPO: PurchaseOrder = {
      ...poData,
      id: `po-${Date.now()}`,
      status: 'New',
      cbm: 0,
      category: dominantCategory,
    };
    setPurchaseOrders(prev => [newPO, ...prev]);
  };
  
  const createDelivery = (poId: string, itemsToDeliver: DeliveryItem[], schedule: { deliveryDate: string; timeSlot: string; }) => {
    const po = getPOById(poId);
    if (!po) return;

    const newDelivery: Delivery = {
      id: `del-${Date.now()}`,
      asn: null,
      poId,
      poNumber: po.poNumber,
      creationDate: new Date().toISOString(),
      deliveryDate: schedule.deliveryDate,
      timeSlot: schedule.timeSlot,
      status: 'Scheduled',
      paymentStatus: 'Unpaid',
      items: itemsToDeliver,
      cbm: 0,
      deliveryType: 'Standard',
    };

    setDeliveries(prev => [newDelivery, ...prev]);
    recalculatePOStatus(poId);
  };

  const createSwiftshipDelivery = (poId: string, itemsToDeliver: DeliveryItem[]) => {
    const po = getPOById(poId);
    if (!po) return;

    const newDelivery: Delivery = {
      id: `del-${Date.now()}`,
      asn: null,
      poId,
      poNumber: po.poNumber,
      creationDate: new Date().toISOString(),
      deliveryDate: new Date().toISOString().split('T')[0],
      timeSlot: '',
      status: 'Swiftshipped',
      paymentStatus: 'Unpaid',
      items: itemsToDeliver,
      cbm: 0,
      deliveryType: 'Swiftship',
    };
    setDeliveries(prev => [newDelivery, ...prev]);
    recalculatePOStatus(poId);
  }

  const deletePurchaseOrder = (poId: string) => {
    setPurchaseOrders(prev => prev.filter(po => po.id !== poId));
    setDeliveries(prev => prev.filter(d => d.poId !== poId));
  };
  
  const deleteDelivery = (deliveryId: string) => {
    const deliveryToDelete = deliveries.find(d => d.id === deliveryId);
    if (deliveryToDelete) {
      const newDeliveries = deliveries.filter(d => d.id !== deliveryId);
      setDeliveries(newDeliveries);
      recalculatePOStatus(deliveryToDelete.poId);
      recalculatePOCbm(deliveryToDelete.poId, newDeliveries);
    }
  };

  const updateDeliveryDetails = (deliveryId: string, details: { asn: string | null; deliveryDate: string; timeSlot: string }) => {
    setDeliveries(prev => prev.map(d => d.id === deliveryId ? { ...d, ...details } : d));
  };
  
  const rescheduleDelivery = (deliveryId: string) => {
    const failedDelivery = deliveries.find(d => d.id === deliveryId);
    if (!failedDelivery || failedDelivery.status !== 'Returned/Failed') return;

    const newDelivery: Delivery = {
      ...failedDelivery,
      id: `del-${Date.now()}`,
      creationDate: new Date().toISOString(),
      status: 'Scheduled',
      asn: null, // Reset ASN for rescheduling
    };

    setDeliveries(prev => {
      const updatedDeliveries = prev.map(d => 
        d.id === deliveryId ? { ...d, status: 'Canceled' as DeliveryStatus } : d
      );
      return [newDelivery, ...updatedDeliveries];
    });
    // No status change for PO as items are still "in-flight"
  };

  const confirmDelivery = (deliveryId: string) => {
    const deliveryToConfirm = deliveries.find(d => d.id === deliveryId);
    if (deliveryToConfirm) {
        setDeliveries(prev => prev.map(d => d.id === deliveryId ? { ...d, status: 'Delivered' } : d));
        recalculatePOStatus(deliveryToConfirm.poId);
    }
  };

  const addInvoice = (invoiceData: Omit<Invoice, 'id' | 'emailStatus'>) => {
    const newInvoice: Invoice = {
      ...invoiceData,
      id: `inv-${Date.now()}`,
      emailStatus: 'Pending',
    };
    setInvoices(prev => [newInvoice, ...prev]);

    // Update corresponding delivery and PO with CBM
    const deliveryToUpdate = deliveries.find(d => d.poNumber === newInvoice.poNumber && (d.asn === newInvoice.asn || (newInvoice.asn === 'Swiftship' && d.deliveryType === 'Swiftship')));
    if (deliveryToUpdate) {
        const updatedDeliveries = deliveries.map(d => d.id === deliveryToUpdate.id ? { ...d, cbm: newInvoice.cbm } : d);
        setDeliveries(updatedDeliveries);
        recalculatePOCbm(deliveryToUpdate.poId, updatedDeliveries);
    }
  };

  const deleteInvoice = useCallback((invoiceId: string) => {
    const invoiceToDelete = invoices.find(inv => inv.id === invoiceId);
    if (!invoiceToDelete) return;

    setInvoices(prev => prev.filter(inv => inv.id !== invoiceId));

    // Improved matching logic for finding the delivery to update
    const deliveryToUpdate = deliveries.find(d => {
        if (d.poNumber !== invoiceToDelete.poNumber) return false;
        // If invoice is swiftship, match with a swiftship delivery that hasn't had its CBM set yet
        if (invoiceToDelete.asn === 'Swiftship') {
            return d.deliveryType === 'Swiftship' && d.cbm === invoiceToDelete.cbm;
        }
        // Otherwise, match by ASN
        return d.asn === invoiceToDelete.asn;
    });

    if (deliveryToUpdate) {
        const updatedDeliveries = deliveries.map(d =>
            d.id === deliveryToUpdate.id ? { ...d, cbm: 0 } : d
        );
        setDeliveries(updatedDeliveries);
        recalculatePOCbm(deliveryToUpdate.poId, updatedDeliveries);
    }
  }, [invoices, deliveries, setInvoices, setDeliveries, recalculatePOCbm]);

  const updateInvoiceEmailStatus = (invoiceId: string, status: 'Pending' | 'Sent') => {
    setInvoices(prev => prev.map(inv => inv.id === invoiceId ? { ...inv, emailStatus: status } : inv));
  };

  const metrics = useMemo(() => {
    const pendingPOs = purchaseOrders.filter(po => po.status === 'New' || po.status === 'Partially Fulfilled').length;
    const upcomingDeliveries = deliveries.filter(d => d.status === 'Scheduled').length;
    const unpaidInvoices = invoices.filter(inv => {
      const delivery = deliveries.find(d => d.poNumber === inv.poNumber && d.asn === inv.asn);
      return delivery ? delivery.paymentStatus === 'Unpaid' : false;
    }).length;

    return { pendingPOs, upcomingDeliveries, unpaidInvoices };
  }, [purchaseOrders, deliveries, invoices]);

  const searchProducts = useCallback((query: string): ProductSearchResult[] => {
    if (!query || query.trim().length < 2) {
        return [];
    }
    const lowerCaseQuery = query.toLowerCase();

    const productMap = new Map<string, { sku: string; name: string; modelNumber: string; pos: Map<string, { po: PurchaseOrder; totalQty: number }> }>();

    // First, find all occurrences of the product across all POs
    purchaseOrders.forEach(po => {
        po.items.forEach(item => {
            const modelMatch = item.modelNumber?.toLowerCase().includes(lowerCaseQuery);
            const skuMatch = item.sku.toLowerCase().includes(lowerCaseQuery);

            if (modelMatch || skuMatch) {
                const mapKey = item.sku; // Use SKU as the unique key for a product
                if (!productMap.has(mapKey)) {
                    productMap.set(mapKey, {
                        sku: item.sku,
                        name: item.name,
                        modelNumber: item.modelNumber || 'N/A',
                        pos: new Map()
                    });
                }
                productMap.get(mapKey)!.pos.set(po.id, { po, totalQty: item.quantity });
            }
        });
    });

    // Now, for each found product, calculate delivered and remaining quantities for each PO it's in.
    const results: ProductSearchResult[] = [];

    for (const [sku, productData] of productMap.entries()) {
        const poDetails = [];
        for (const [poId, poInfo] of productData.pos.entries()) {
            const relevantDeliveries = deliveries.filter(d => d.poId === poId && d.status !== 'Canceled' && d.status !== 'Returned/Failed');
            
            const deliveredQty = relevantDeliveries.reduce((sum, d) => {
                const deliveredItem = d.items.find(i => i.sku === sku);
                return sum + (deliveredItem ? deliveredItem.quantity : 0);
            }, 0);

            const totalQty = poInfo.totalQty;
            const remainingQty = totalQty - deliveredQty;
            
            poDetails.push({
                poId: poInfo.po.id,
                poNumber: poInfo.po.poNumber,
                orderDate: poInfo.po.orderDate,
                totalQty: totalQty,
                deliveredQty: deliveredQty,
                remainingQty: remainingQty,
            });
        }
        
        if (poDetails.length > 0) {
            results.push({
                modelNumber: productData.modelNumber,
                sku: productData.sku,
                name: productData.name,
                purchaseOrders: poDetails.sort((a,b) => new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime()),
            });
        }
    }

    return results;
  }, [purchaseOrders, deliveries]);

  return {
    purchaseOrders,
    deliveries,
    invoices,
    addPurchaseOrder,
    getPOById,
    deletePurchaseOrder,
    getDeliveriesForPO,
    getRemainingItems,
    createDelivery,
    createSwiftshipDelivery,
    deleteDelivery,
    updateDeliveryDetails,
    rescheduleDelivery,
    confirmDelivery,
    addInvoice,
    deleteInvoice,
    updateInvoiceEmailStatus,
    getPOQuantities,
    searchProducts,
    metrics,
  };
};
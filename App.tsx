
import React, { useState } from 'react';
import { OrderProvider } from './context/OrderContext';
import { Dashboard } from './components/Dashboard';
import { PurchaseOrderList } from './components/PurchaseOrderList';
import { PurchaseOrderDetail } from './components/PurchaseOrderDetail';
import { DeliveryList } from './components/DeliveryList';
import { InvoiceList } from './components/InvoiceList';
import { Sidebar } from './components/Sidebar';
import { ProductSearch } from './components/ProductSearch';
import { IconDashboard, IconPackage, IconTruckDelivery, IconReceipt, IconSearch } from './components/icons';

type View = 'dashboard' | 'orders' | 'order-detail' | 'deliveries' | 'invoices' | 'product-search';
export type NavigationItem = {
  id: View;
  label: string;
  icon: React.ElementType;
};

const navigationItems: NavigationItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: IconDashboard },
  { id: 'orders', label: 'Purchase Orders', icon: IconPackage },
  { id: 'deliveries', label: 'Deliveries', icon: IconTruckDelivery },
  { id: 'invoices', label: 'Invoice Management', icon: IconReceipt },
  { id: 'product-search', label: 'Product Search', icon: IconSearch },
];

const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<View>('dashboard');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const navigateToOrder = (orderId: string) => {
    setSelectedOrderId(orderId);
    setCurrentView('order-detail');
  };

  const renderContent = () => {
    switch (currentView) {
      case 'dashboard':
        return <Dashboard navigateTo={setCurrentView} />;
      case 'orders':
        return <PurchaseOrderList onSelectOrder={navigateToOrder} />;
      case 'order-detail':
        if (selectedOrderId) {
          return <PurchaseOrderDetail orderId={selectedOrderId} onBack={() => setCurrentView('orders')} />;
        }
        // Fallback if no order is selected
        setCurrentView('orders');
        return <PurchaseOrderList onSelectOrder={navigateToOrder} />;
      case 'deliveries':
        return <DeliveryList />;
      case 'invoices':
        return <InvoiceList />;
      case 'product-search':
        return <ProductSearch />;
      default:
        return <Dashboard navigateTo={setCurrentView} />;
    }
  };

  return (
    <OrderProvider>
      <div className="flex h-screen bg-slate-100 text-slate-800">
        <Sidebar 
          navigationItems={navigationItems}
          currentView={currentView}
          setCurrentView={setCurrentView}
        />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          {renderContent()}
        </main>
      </div>
    </OrderProvider>
  );
};

export default App;
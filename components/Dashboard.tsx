
import React from 'react';
import { useOrders } from '../context/OrderContext';
import { Card } from './shared/Card';
import { IconPackage, IconTruckDelivery } from './icons';

interface MetricCardProps {
  icon: React.ElementType;
  title: string;
  value: number | string;
  color: string;
}

const MetricCard: React.FC<MetricCardProps> = ({ icon: Icon, title, value, color }) => (
  <Card className="flex items-center">
    <div className={`p-3 rounded-full mr-4 ${color}`}>
      <Icon className="h-8 w-8 text-white" />
    </div>
    <div>
      <p className="text-sm text-slate-500 font-medium">{title}</p>
      <p className="text-3xl font-bold text-slate-800">{value}</p>
    </div>
  </Card>
);

interface DashboardProps {
  navigateTo: (view: 'orders' | 'deliveries') => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ navigateTo }) => {
  const { metrics, purchaseOrders, deliveries } = useOrders();

  const recentActivity = [
    ...purchaseOrders.slice(0, 3).map(po => ({ type: 'PO', data: po, date: po.orderDate })),
    ...deliveries.slice(0, 3).map(d => ({ type: 'Delivery', data: d, date: d.creationDate }))
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 5);

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold text-slate-900">Dashboard</h1>
        <p className="text-slate-500 mt-1">Welcome back! Here's a summary of your operations.</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <MetricCard icon={IconPackage} title="Pending POs" value={metrics.pendingPOs} color="bg-orange-500" />
        <MetricCard icon={IconTruckDelivery} title="Upcoming Deliveries" value={metrics.upcomingDeliveries} color="bg-blue-500" />
        <MetricCard icon={IconPackage} title="Unpaid Invoices" value={metrics.unpaidInvoices} color="bg-red-500" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <Card>
          <h2 className="text-xl font-semibold mb-4 text-slate-800">Recent Activity</h2>
          <div className="space-y-4">
            {recentActivity.map((activity, index) => (
              <div key={index} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <div>
                  <p className="font-semibold text-slate-700">
                    {activity.type === 'PO' ? `New PO: ${(activity.data as any).poNumber}` : `New Delivery: ${(activity.data as any).asn}`}
                  </p>
                  <p className="text-sm text-slate-500">
                    {new Date(activity.date).toLocaleDateString()}
                  </p>
                </div>
                <span className={`px-3 py-1 text-xs font-semibold rounded-full ${activity.type === 'PO' ? 'bg-orange-100 text-orange-800' : 'bg-blue-100 text-blue-800'}`}>
                  {activity.type}
                </span>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <h2 className="text-xl font-semibold mb-4 text-slate-800">Quick Actions</h2>
          <div className="space-y-3">
             <button onClick={() => navigateTo('orders')} className="w-full text-left p-4 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors">
                <p className="font-bold text-blue-800">View All Purchase Orders</p>
                <p className="text-sm text-blue-600">Review and process incoming orders.</p>
            </button>
             <button onClick={() => navigateTo('deliveries')} className="w-full text-left p-4 bg-green-50 hover:bg-green-100 rounded-lg transition-colors">
                <p className="font-bold text-green-800">Manage Deliveries</p>
                <p className="text-sm text-green-600">Track shipments and update delivery statuses.</p>
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
};

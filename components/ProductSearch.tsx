import React, { useState, useEffect, useMemo } from 'react';
import { useOrders } from '../context/OrderContext';
import { ProductSearchResult } from '../types';
import { Card } from './shared/Card';
import { IconSearch } from './icons';

export const ProductSearch: React.FC = () => {
  const { searchProducts } = useOrders();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ProductSearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const debouncedSearch = useMemo(() => {
    const handleSearch = (searchQuery: string) => {
      if (searchQuery.trim().length < 2) {
        setResults([]);
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      const searchResults = searchProducts(searchQuery);
      setResults(searchResults);
      setIsLoading(false);
    };

    let timeoutId: NodeJS.Timeout;
    return (searchQuery: string) => {
      clearTimeout(timeoutId);
      setIsLoading(true);
      timeoutId = setTimeout(() => handleSearch(searchQuery), 300);
    };
  }, [searchProducts]);

  useEffect(() => {
    debouncedSearch(query);
  }, [query, debouncedSearch]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold text-slate-900">Product Search</h1>
        <p className="text-slate-500 mt-1">Find all POs containing a specific product by Model Number or NIN.</p>
      </header>

      <div className="relative">
        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
          <IconSearch className="h-5 w-5 text-slate-400" />
        </div>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by Model Number or NIN (SKU)..."
          className="w-full p-4 pl-12 text-lg rounded-lg border border-slate-300 shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
        />
      </div>

      <div className="space-y-4">
        {isLoading && (
            <Card>
                <p className="text-center text-slate-500">Searching...</p>
            </Card>
        )}
        {!isLoading && query.trim().length >= 2 && results.length === 0 && (
          <Card>
            <p className="text-center text-slate-500">No products found for "{query}".</p>
          </Card>
        )}
        {!isLoading && results.map(product => (
          <Card key={product.sku} className="p-0 overflow-hidden">
            <div className="p-6">
                <h2 className="text-xl font-bold text-slate-800">{product.modelNumber}</h2>
                <p className="text-sm text-slate-500">SKU: {product.sku}</p>
            </div>
            <div className="overflow-x-auto">
                 <table className="min-w-full divide-y divide-slate-200">
                    <thead className="bg-slate-50">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">PO Number</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Order Date</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Total Qty</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Delivered Qty</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Pending Qty</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-slate-200">
                        {product.purchaseOrders.map(po => (
                            <tr key={po.poId}>
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-blue-600">{po.poNumber}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{new Date(po.orderDate).toLocaleDateString()}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600 text-right font-medium">{po.totalQty}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-green-600 text-right font-medium">{po.deliveredQty}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-orange-600 text-right font-bold">{po.remainingQty}</td>
                            </tr>
                        ))}
                    </tbody>
                 </table>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};
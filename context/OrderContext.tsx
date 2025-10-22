
import React, { createContext, useContext, ReactNode } from 'react';
import { useOrderManager } from '../hooks/useOrderManager';

// Define the shape of the context value
type OrderContextType = ReturnType<typeof useOrderManager>;

// Create the context with an undefined initial value
const OrderContext = createContext<OrderContextType | undefined>(undefined);

// Define the props for the provider component
interface OrderProviderProps {
  children: ReactNode;
}

// Create the provider component
export const OrderProvider: React.FC<OrderProviderProps> = ({ children }) => {
  const orderManager = useOrderManager();

  return (
    <OrderContext.Provider value={orderManager}>
      {children}
    </OrderContext.Provider>
  );
};

// Create a custom hook for easy consumption of the context
export const useOrders = (): OrderContextType => {
  const context = useContext(OrderContext);
  if (context === undefined) {
    throw new Error('useOrders must be used within an OrderProvider');
  }
  return context;
};

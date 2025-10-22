export type ItemCategory = 'SDA' | 'MDA' | 'TV/Sound' | 'Unknown';

export interface OrderItem {
  id: string;
  sku: string; // NINS
  modelNumber: string | null; // Model Number
  name: string; // Product Title, for reference
  quantity: number;
  unitPrice: number;
  category: ItemCategory;
}

export type POStatus = 'New' | 'Partially Fulfilled' | 'Fulfilled' | 'Canceled';

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  vendor: string;
  orderDate: string;
  status: POStatus;
  items: OrderItem[];
  cbm: number; // Total Cubic Meter
  category: ItemCategory; // Dominant category of items in the PO
}

export interface DeliveryItem {
  sku: string;
  modelNumber: string | null;
  name: string;
  quantity: number;
}

export type DeliveryType = 'Standard' | 'Swiftship';
export type DeliveryStatus = 'Scheduled' | 'Shipped' | 'Delivered' | 'Returned/Failed' | 'Canceled' | 'Swiftshipped';
export type PaymentStatus = 'Unpaid' | 'Paid' | 'Overdue';

export interface Delivery {
  id: string;
  asn: string | null;
  poId: string;
  poNumber: string;
  creationDate: string;
  deliveryDate: string; // Scheduled delivery date for Standard, or ship date for Swiftship
  timeSlot: string; // e.g., '9am-12pm', not applicable for Swiftship
  status: DeliveryStatus;
  paymentStatus: PaymentStatus;
  items: DeliveryItem[];
  cbm: number; // Total Cubic Meter for this delivery
  deliveryType: DeliveryType;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  soNumber: string;
  poNumber: string;
  asn: string;
  invoiceDate: string;
  cbm: number; // Total CBM from the invoice
  fileData: string; // base64
  fileName: string;
  fileType: string; // mime type
  emailStatus: 'Pending' | 'Sent';
}

export interface ProductSearchResult {
  modelNumber: string;
  sku: string;
  name: string;
  purchaseOrders: {
    poId: string;
    poNumber: string;
    orderDate: string;
    totalQty: number;
    deliveredQty: number;
    remainingQty: number;
  }[];
}
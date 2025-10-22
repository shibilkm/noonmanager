import { GoogleGenAI, Type } from "@google/genai";
import * as XLSX from 'xlsx';
import { Delivery, PurchaseOrder, OrderItem, DeliveryItem, Invoice } from '../types';

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  console.warn("API_KEY environment variable not set. Gemini features will be disabled.");
}

const ai = new GoogleGenAI({ apiKey: API_KEY! });

const fileToGenerativePart = async (file: File) => {
  const base64EncodedDataPromise = new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
    reader.readAsDataURL(file);
  });
  return {
    inlineData: { data: await base64EncodedDataPromise, mimeType: file.type },
  };
};

const poSchema = {
    type: Type.OBJECT,
    properties: {
      poNumber: { type: Type.STRING, description: "The Purchase Order number, labeled as 'P.O No'." },
      vendor: { type: Type.STRING, description: "The buyer's name, which is 'Bandidos Retail LLC.'" },
      orderDate: { type: Type.STRING, description: "The PO date, labeled as 'Date'. Format as YYYY-MM-DD." },
      items: {
        type: Type.ARRAY,
        description: "The list of items from the table.",
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING, description: "A unique identifier for the item, can be generated from the SR No, e.g., 'item-1'." },
            sku: { type: Type.STRING, description: "Use the value from the 'NINS' column." },
            modelNumber: { type: Type.STRING, description: "The model number from the 'Model Number' column. If empty, try to find a model number in the 'Product Title'. If none is found, return null." },
            name: { type: Type.STRING, description: "Use the value from the 'Product Title' column. This is for reference." },
            quantity: { type: Type.INTEGER, description: "Use the value from the 'Qty' column." },
            unitPrice: { type: Type.NUMBER, description: "Use the value from the 'Unit Rate (excl. VAT)' column." },
            category: {
              type: Type.STRING,
              enum: ['SDA', 'MDA', 'TV/Sound', 'Unknown'],
              description: "Analyze the 'Product Title' to determine the item's category. SDA (Small Domestic Appliances) includes items like kitchen appliances, vacuums. MDA (Major Domestic Appliances) includes items like refrigerators, washing machines. 'TV/Sound' includes TVs, soundbars, home theaters. If unsure, classify as 'Unknown'."
            },
          },
          required: ['id', 'sku', 'modelNumber', 'name', 'quantity', 'unitPrice', 'category'],
        },
      },
    },
    required: ['poNumber', 'vendor', 'orderDate', 'items'],
};


export const parsePOFromFile = async (file: File): Promise<Omit<PurchaseOrder, 'id' | 'status' | 'cbm' | 'category'>> => {
    if (!API_KEY) {
        throw new Error("API Key not configured.");
    }

    const isExcel = file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' || file.type === 'application/vnd.ms-excel';
    const isImageOrPdf = file.type.startsWith('image/') || file.type === 'application/pdf';

    if (!isExcel && !isImageOrPdf) {
        throw new Error(`Unsupported file type: ${file.type}. Please upload an image, PDF, or Excel file.`);
    }

    let contents;

    const commonPrompt = `
      You are an intelligent document processing agent specializing in logistics and order management.
      Your task is to analyze the provided Noon Purchase Order and extract key information.
      Return the data as a single, valid JSON object that strictly adheres to the provided schema.

      Key instructions:
      - 'poNumber': Value from 'P.O No:'.
      - 'vendor': "Bandidos Retail LLC.".
      - 'orderDate': Value from 'Date:'. Format as YYYY-MM-DD.
      - For each item in the 'items' array:
        - 'sku': from 'NINS'.
        - 'modelNumber': Prioritize the 'Model Number' column. If empty, find it in 'Product Title'. If none, return null.
        - 'name': from 'Product Title'.
        - 'quantity': from 'Qty'.
        - 'unitPrice': from 'Unit Rate (excl. VAT)'.
        - 'category': This is critical. Analyze the 'Product Title' to classify the item as 'SDA' (Small Domestic Appliances like kitchen gadgets), 'MDA' (Major Domestic Appliances like fridges), or 'TV/Sound' (TVs, soundbars). If unsure, use 'Unknown'.
    `;

    if (isExcel) {
        const data = await file.arrayBuffer();
        const workbook = XLSX.read(data);
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const csvData = XLSX.utils.sheet_to_csv(worksheet);
        const excelPrompt = `${commonPrompt}\nHere is the CSV data extracted from the Excel file:\n${csvData}`;
        contents = { parts: [{ text: excelPrompt }] };
    } else { // Image or PDF
        const filePart = await fileToGenerativePart(file);
        contents = { parts: [{ text: commonPrompt }, filePart] };
    }

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: contents,
            config: {
                responseMimeType: "application/json",
                responseSchema: poSchema,
            },
        });

        const parsedJson = JSON.parse(response.text);
        if (isNaN(new Date(parsedJson.orderDate).getTime())) {
            parsedJson.orderDate = new Date().toISOString().split('T')[0];
        }

        return parsedJson;

    } catch (error) {
        console.error("Error parsing PO with Gemini API:", error);
        throw new Error("Failed to parse the Purchase Order. The document might be unclear, or the format is not supported.");
    }
}

const deliveryItemSchema = {
    type: Type.ARRAY,
    description: "The list of items and their quantities from the proforma invoice document.",
    items: {
      type: Type.OBJECT,
      properties: {
        sku: { type: Type.STRING, description: "The item's SKU or NINS number." },
        quantity: { type: Type.INTEGER, description: "The quantity of the item being delivered, as listed in the invoice." },
      },
      required: ['sku', 'quantity'],
    },
};

// Simplified to only return SKU and quantity, as model number/name will be looked up from the PO.
export const parseProformaInvoiceFromFile = async (file: File, poItems: OrderItem[]): Promise<Pick<DeliveryItem, 'sku' | 'quantity'>[]> => {
    if (!API_KEY) {
        throw new Error("API Key not configured.");
    }

    const filePart = await fileToGenerativePart(file);
    const poItemsContext = poItems.map(item => ({ sku: item.sku, modelNumber: item.modelNumber, name: item.name })).slice(0, 10);
    
    const prompt = `
        You are an intelligent document processing agent specializing in logistics and order management.
        Your task is to analyze the provided proforma invoice document and extract the list of items being delivered, focusing only on the SKU (NINS) and quantity.
        This invoice is related to a larger purchase order. For context, here are some of the items from the original PO:
        ${JSON.stringify(poItemsContext)}

        Use this context to correctly identify the SKU (NINS) for each item listed on the proforma invoice.
        Return the data as a single, valid JSON array of objects that strictly adheres to the provided schema.
        Only extract items and quantities explicitly mentioned in the proforma invoice document.
    `;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: { parts: [{ text: prompt }, filePart] },
            config: {
                responseMimeType: "application/json",
                responseSchema: deliveryItemSchema,
            },
        });

        const parsedJson = JSON.parse(response.text);
        return parsedJson as Pick<DeliveryItem, 'sku' | 'quantity'>[];

    } catch (error) {
        console.error("Error parsing Proforma Invoice with Gemini API:", error);
        throw new Error("Failed to parse the Proforma Invoice. The document might be unclear or not in the expected format.");
    }
}


export const generateDeliveryEmailBody = async (delivery: Delivery): Promise<string> => {
  if (!API_KEY) {
    return "API Key not configured. Please set the API_KEY environment variable.";
  }
  
  const itemsList = delivery.items.map(item => `- ${item.modelNumber || item.name} (SKU: ${item.sku}): ${item.quantity} units`).join('\n');
  
  const prompt = `
    You are a professional logistics coordinator for a vendor supplying products to Noon.
    Based on the following delivery details, write a concise and professional email body to inform Noon's receiving department about an upcoming shipment.
    The tone should be formal and clear.
    
    Do not include a subject line, salutation, or signature. Only provide the main body of the email.

    **Delivery Details:**
    - Purchase Order (PO) Number: ${delivery.poNumber}
    - Advance Shipping Notice (ASN) Number: ${delivery.asn || 'Not yet assigned'}
    - Scheduled Delivery Date: ${new Date(delivery.deliveryDate).toLocaleDateString()}
    - Scheduled Time Slot: ${delivery.timeSlot}
    - Items in this shipment:
    ${itemsList}

    Please generate the email body now.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    return response.text;
  } catch (error) {
    console.error("Error calling Gemini API:", error);
    return "An error occurred while generating the email content. Please check the console for details.";
  }
};

const invoiceSchema = {
    type: Type.OBJECT,
    properties: {
        invoiceNumber: { type: Type.STRING, description: "The invoice number from the document." },
        soNumber: { type: Type.STRING, description: "The Sales Order number, if available." },
        poNumber: { type: Type.STRING, description: "The Purchase Order number." },
        asn: { type: Type.STRING, description: "The ASN (Advance Shipping Notice) number, if available." },
        invoiceDate: { type: Type.STRING, description: "The date of the invoice. Format as YYYY-MM-DD." },
        cbm: { type: Type.NUMBER, description: "The total cubic meter (CBM) or volume of the shipment. Look for values labeled 'CBM', 'Volume', or 'Cubic Meter'. Return 0 if not found." },
    },
    required: ['invoiceNumber', 'poNumber', 'invoiceDate', 'cbm'],
};


export const parseInvoiceFromFile = async (file: File): Promise<Omit<Invoice, 'id' | 'fileData' | 'fileName' | 'fileType' | 'emailStatus'>> => {
    if (!API_KEY) throw new Error("API Key not configured.");

    const filePart = await fileToGenerativePart(file);
    const prompt = `
        Analyze the provided invoice document and extract the key details according to the schema.
        Prioritize accuracy. If a field like 'soNumber' is not present, return null for it.
        If the invoice mentions 'Swiftship' or indicates it's for an internal stock transfer rather than a standard delivery with an ASN, return the literal string "Swiftship" for the 'asn' field. Otherwise, extract the ASN number. If no ASN is present for a standard delivery, return null.
        Look for the total shipment volume and extract it as 'cbm'. If it's not present, return 0.
    `;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: { parts: [{ text: prompt }, filePart] },
            config: { responseMimeType: "application/json", responseSchema: invoiceSchema },
        });

        const parsedJson = JSON.parse(response.text);
        if (isNaN(new Date(parsedJson.invoiceDate).getTime())) {
            parsedJson.invoiceDate = new Date().toISOString().split('T')[0];
        }
        return parsedJson;
    } catch (error) {
        console.error("Error parsing Invoice with Gemini API:", error);
        throw new Error("Failed to parse the Invoice. The document might be unclear or not in the expected format.");
    }
};

export const generateInvoiceEmailBody = async (invoice: Invoice): Promise<{ subject: string; body: string; }> => {
    const isSwiftship = invoice.asn === 'Swiftship';

    // Format: PO_NUMBER_ASN#
    const subject = `${invoice.poNumber}_${invoice.asn || 'NoASN'}`;

    let body: string;

    if (isSwiftship) {
        body = `Dear Team,

Attached is the invoice copy for the below Swiftship inbound completed.

PO & ASN:
**${invoice.poNumber} _ Swiftship**

SO & Invoice:
**${invoice.soNumber || 'N/A'} / ${invoice.invoiceNumber}**`;
    } else {
        body = `Dear Team,

Attached is the invoice copy for the below delivery completed.

PO & ASN:
**${invoice.poNumber} _ ${invoice.asn || 'N/A'}**

SO & Invoice:
**${invoice.soNumber || 'N/A'} / ${invoice.invoiceNumber}**`;
    }
    
    // No need for async, but keep it to match the signature in other components that await it
    return Promise.resolve({ subject, body });
};

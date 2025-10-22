import React, { useState } from 'react';
import { useOrders } from '../context/OrderContext';
import { Card } from './shared/Card';
import { IconUpload, IconTrash, IconPaperAirplane, IconSparkles } from './icons';
import { UploadInvoiceModal } from './UploadInvoiceModal';
import { Invoice, ItemCategory } from '../types';
import { generateInvoiceEmailBody } from '../services/geminiService';

const EmailStatusBadge: React.FC<{ status: 'Pending' | 'Sent' }> = ({ status }) => {
    const baseClasses = "px-3 py-1 text-xs font-semibold rounded-full";
    const statusClasses = {
      'Pending': 'bg-orange-100 text-orange-800',
      'Sent': 'bg-green-100 text-green-800',
    };
    return <span className={`${baseClasses} ${statusClasses[status]}`}>{status}</span>;
};

const EMAIL_RECIPIENTS = {
    to: 'nubnoon_payablesupport@noon.com',
    cc: {
        'MDA': [ 'salim.myndsol@noon.com', 'absingh@noon.com', 'agodhala@noon.com', 'aygupta@noon.com', 'aljoseph@noon.com', 'djha@noon.com', 'hyadav@noon.com', 'yagarwal.myndsol@noon.com', 'skharbanda@noon.com', 'corporatesales@nikai.com', 'jawad.pulukkool@nikai.com', 'arun.pal@nikai.com' ],
        'TV/Sound': [ 'mohashaikh@noon.com', 'kdevaiah@noon.com', 'somdas@noon.com', 'nsaifi@noon.com', 'salmiskry@noon.com', 'giyadav@noon.com', 'atripathi.myndsol@noon.com', 'corporatesales@nikai.com', 'jawad.pulukkool@nikai.com', 'sdandotiya.myndsol@noon.com', 'arun.pal@nikai.com' ],
        'SDA': [ 'ashukla.myndsol@noon.com', 'amariyankandy@noon.com', 'dkuttath@noon.com', 'aafroza@noon.com', 'skharbanda@noon.com', 'usharda@noon.com', 'nkumar.myndsol@noon.com', 'corporatesales@nikai.com', 'jawad.pulukkool@nikai.com', 'ajpawar.myndsol@noon.com', 'arun.pal@nikai.com' ],
        'Unknown': ['corporatesales@nikai.com', 'jawad.pulukkool@nikai.com', 'arun.pal@nikai.com'], // Default CC list
    }
};


const EmailModal: React.FC<{ invoice: Invoice, onClose: () => void }> = ({ invoice, onClose }) => {
    const { updateInvoiceEmailStatus, purchaseOrders } = useOrders();
    const [isLoading, setIsLoading] = useState(false);
    const [emailContent, setEmailContent] = useState<{ subject: string, body: string } | null>(null);

    const relatedPO = purchaseOrders.find(po => po.poNumber === invoice.poNumber);
    const poCategory: ItemCategory = relatedPO?.category || 'Unknown';
    
    const recipientTo = EMAIL_RECIPIENTS.to;
    const recipientCC = EMAIL_RECIPIENTS.cc[poCategory].join(',');

    const handleGenerate = async () => {
        setIsLoading(true);
        try {
            const content = await generateInvoiceEmailBody(invoice);
            setEmailContent(content);
        } catch (e) {
            alert((e as Error).message);
        } finally {
            setIsLoading(false);
        }
    };
    
    const handleSend = () => {
        updateInvoiceEmailStatus(invoice.id, 'Sent');
        // We don't close the modal here, allowing the user to copy content if needed.
        // The mailto link opening handles the primary action.
    }

    const mailtoHref = emailContent 
      ? `mailto:${recipientTo}?cc=${recipientCC}&subject=${encodeURIComponent(emailContent.subject)}&body=${encodeURIComponent(emailContent.body)}`
      : '';

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl">
          <div className="p-6 border-b">
            <h3 className="text-lg font-semibold">Send Invoice {invoice.invoiceNumber}</h3>
            <p className="text-sm text-slate-500">PO Category: <span className="font-semibold">{poCategory}</span></p>
          </div>
          <div className="p-6 space-y-4">
            {!emailContent ? (
              <div className="text-center">
                <p className="mb-4">Generate a professional email to send this invoice for payment processing.</p>
                <button onClick={handleGenerate} disabled={isLoading} className="bg-blue-600 text-white font-bold py-2 px-4 rounded-lg shadow hover:bg-blue-700 transition-colors flex items-center mx-auto disabled:opacity-50">
                   <IconSparkles className="h-5 w-5 mr-2"/> {isLoading ? 'Generating...' : 'Generate Email'}
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                    <label className="block text-sm font-medium text-slate-700">To</label>
                    <input type="text" readOnly value={recipientTo} className="mt-1 block w-full rounded-md border-slate-300 bg-slate-50 shadow-sm sm:text-sm" />
                </div>
                 <div>
                    <label className="block text-sm font-medium text-slate-700">CC</label>
                    <input type="text" readOnly value={recipientCC} className="mt-1 block w-full rounded-md border-slate-300 bg-slate-50 shadow-sm sm:text-sm" />
                </div>
                <div>
                    <label className="block text-sm font-medium text-slate-700">Subject</label>
                    <input type="text" readOnly value={emailContent.subject} className="mt-1 block w-full rounded-md border-slate-300 bg-slate-50 shadow-sm sm:text-sm" />
                </div>
                <div>
                    <label className="block text-sm font-medium text-slate-700">Body</label>
                    <textarea readOnly value={emailContent.body} rows={8} className="mt-1 block w-full rounded-md border-slate-300 bg-slate-50 shadow-sm sm:text-sm font-mono"></textarea>
                </div>
              </div>
            )}
          </div>
          <div className="p-4 bg-slate-50 border-t flex justify-end gap-4">
            <button onClick={onClose} className="px-4 py-2 bg-white border border-slate-300 rounded-md text-sm font-medium text-slate-700 hover:bg-slate-50">Close</button>
            {emailContent && (
              <>
                 <a href={mailtoHref} target="_blank" rel="noopener noreferrer" onClick={handleSend} className="px-4 py-2 bg-green-600 text-white rounded-md text-sm font-medium hover:bg-green-700 flex items-center">
                    <IconPaperAirplane className="h-4 w-4 mr-2"/> Open in Email & Mark as Sent
                </a>
              </>
            )}
          </div>
        </div>
      </div>
    );
}

export const InvoiceList: React.FC = () => {
    const { invoices, deleteInvoice } = useOrders();
    const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
    const [emailingInvoice, setEmailingInvoice] = useState<Invoice | null>(null);

    return (
        <div className="space-y-6">
            <header className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900">Invoice Management</h1>
                    <p className="text-slate-500 mt-1">Upload and track invoices for payment.</p>
                </div>
                <button onClick={() => setIsUploadModalOpen(true)} className="bg-blue-600 text-white font-bold py-2 px-4 rounded-lg shadow hover:bg-blue-700 transition-colors flex items-center">
                    <IconUpload className="h-5 w-5 mr-2" /> Upload Invoice
                </button>
            </header>
            <Card className='p-0 overflow-hidden'>
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200">
                        <thead className="bg-slate-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Invoice #</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">PO #</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">ASN</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Date</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Email Status</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-slate-200">
                            {invoices.map((inv) => (
                                <tr key={inv.id}>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-blue-600">{inv.invoiceNumber}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{inv.poNumber}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{inv.asn || 'N/A'}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{new Date(inv.invoiceDate).toLocaleDateString()}</td>
                                    <td className="px-6 py-4 whitespace-nowrap"><EmailStatusBadge status={inv.emailStatus} /></td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-4">
                                        <button onClick={() => setEmailingInvoice(inv)} className="text-blue-600 hover:text-blue-800 inline-flex items-center" title={inv.emailStatus === 'Sent' ? 'Resend Email' : 'Send Email'}>
                                            <IconPaperAirplane className="h-5 w-5" />
                                        </button>
                                        <button onClick={() => { if(window.confirm('Are you sure?')) deleteInvoice(inv.id) }} className="text-slate-400 hover:text-red-600 inline-flex items-center" title="Delete Invoice">
                                            <IconTrash className="h-5 w-5" />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>

            {isUploadModalOpen && <UploadInvoiceModal onClose={() => setIsUploadModalOpen(false)} />}
            {emailingInvoice && <EmailModal invoice={emailingInvoice} onClose={() => setEmailingInvoice(null)} />}
        </div>
    );
};
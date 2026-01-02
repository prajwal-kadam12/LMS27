import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { getApiBaseUrl } from '../utils/api';

interface SellLicenseFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

function SellLicenseForm({ isOpen, onClose, onSuccess }: SellLicenseFormProps) {
  const [clients, setClients] = useState<any[]>([]);
  const [purchases, setPurchases] = useState<any[]>([]);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [selectedPurchaseId, setSelectedPurchaseId] = useState('');
  const [sellingAmount, setSellingAmount] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [saleDate, setSaleDate] = useState(new Date().toISOString().split('T')[0]);
  const [expiryDate, setExpiryDate] = useState('');
  const [invoiceNo, setInvoiceNo] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [clientsRes, purchasesRes, invoiceRes] = await Promise.all([
          fetch(`${getApiBaseUrl()}/clients`),
          fetch(`${getApiBaseUrl()}/licenses`),
          fetch(`${getApiBaseUrl()}/sales/next-invoice`)
        ]);

        const [clientsResult, purchasesResult, invoiceResult] = await Promise.all([
          clientsRes.json(),
          purchasesRes.json(),
          invoiceRes.json()
        ]);

        if (clientsResult.success) setClients(clientsResult.data || []);
        if (purchasesResult.success) setPurchases(purchasesResult.data || []);
        if (invoiceResult.success && invoiceResult.data) {
          setInvoiceNo(invoiceResult.data.invoice_no);
        } else {
          setInvoiceNo('CYB0001');
        }
      } catch (err) {
        console.error('Failed to fetch data:', err);
        setInvoiceNo('N/A');
      }
    };

    if (isOpen) {
      fetchData();
    }
  }, [isOpen]);

  useEffect(() => {
    if (selectedPurchaseId && purchases.length > 0) {
      const selectedPurchase = purchases.find(p => String(p.id) === String(selectedPurchaseId));
      if (selectedPurchase && selectedPurchase.expiration_date) {
        setExpiryDate(selectedPurchase.expiration_date.split('T')[0]);
      }
    }
  }, [selectedPurchaseId, purchases]);

  const getSelectedPurchase = () => {
    if (!selectedPurchaseId || purchases.length === 0) return null;
    return purchases.find(p => String(p.id) === String(selectedPurchaseId));
  };

  const calculateSubtotal = () => {
    const amount = parseFloat(sellingAmount) || 0;
    const qty = parseInt(quantity) || 0;
    return amount * qty;
  };

  const calculateGST = () => {
    return calculateSubtotal() * 0.18;
  };

  const calculateTotal = () => {
    return calculateSubtotal() + calculateGST();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedClientId || !selectedPurchaseId || !sellingAmount || !quantity || !saleDate) {
      setError('Please fill in all required fields');
      return;
    }

    setLoading(true);

    try {
      const purchase = getSelectedPurchase();
      const saleData = {
        client_id: selectedClientId,
        purchase_id: selectedPurchaseId,
        tool_name: purchase?.tool_name,
        vendor: purchase?.vendor,
        invoice_no: invoiceNo,
        quantity: parseInt(quantity),
        selling_amount: calculateSubtotal(),
        selling_gst: calculateGST(),
        total_selling_price: calculateTotal(),
        sale_date: saleDate,
        expiry_date: expiryDate || null,
      };

      const response = await fetch(`${getApiBaseUrl()}/sales`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(saleData),
      });
      
      const result = await response.json();
      if (!result.success) throw new Error(result.error || 'Failed to create sale');

      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create sale');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 top-0 left-0 w-full h-full bg-black/60 backdrop-blur-[1px] flex items-center justify-center z-[9999] p-0 md:p-4 animate-in fade-in duration-300">
      <div className="bg-white rounded-none md:rounded-lg p-6 w-full max-w-md h-full md:h-auto md:max-h-[90vh] overflow-auto shadow-xl scale-in-center">
        <div className="flex justify-between items-start mb-4">
          <h2 className="text-xl font-bold text-gray-800">Manage License</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
            <X className="h-6 w-6" />
          </button>
        </div>

        {error && <div className="bg-red-50 text-red-700 p-3 rounded-md mb-4 border border-red-200 text-sm">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Invoice Number</label>
              <input
                type="text"
                value={invoiceNo}
                readOnly
                className="w-full rounded border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Client</label>
              <select
                value={selectedClientId}
                onChange={(e) => setSelectedClientId(e.target.value)}
                className="w-full rounded border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                required
              >
                <option value="">Select Client</option>
                {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Item Name</label>
              <select
                value={selectedPurchaseId}
                onChange={(e) => setSelectedPurchaseId(e.target.value)}
                className="w-full rounded border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                required
              >
                <option value="">Select Item</option>
                {purchases.map(p => <option key={p.id} value={p.id}>{p.tool_name}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Selling Price</label>
              <input
                type="number"
                value={sellingAmount}
                onChange={(e) => setSellingAmount(e.target.value)}
                className="w-full rounded border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                placeholder="0.00"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Quantity</label>
              <input
                type="number"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full rounded border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                min="1"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Sale Date</label>
                <input
                  type="date"
                  value={saleDate}
                  onChange={(e) => setSaleDate(e.target.value)}
                  className="w-full rounded border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Expiration Date</label>
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="w-full rounded border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="pt-2">
            <h3 className="text-sm font-bold text-gray-900 mb-2 uppercase tracking-tight">SALE DETAILS (INR)</h3>
            <div className="space-y-2 bg-[#f0f7ff] p-4 rounded-lg border border-[#e0efff]">
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-600">Per Unit</span>
                <span className="font-semibold text-gray-900">₹{parseFloat(sellingAmount || '0').toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-600">Subtotal</span>
                <span className="font-semibold text-gray-900">₹{calculateSubtotal().toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-600">GST</span>
                <span className="font-semibold text-gray-900">₹{calculateGST().toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center pt-2 border-t border-[#d0e5ff]">
                <span className="font-bold text-blue-800">Total</span>
                <span className="font-bold text-blue-800">₹{(calculateSubtotal() + calculateGST()).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white py-3 px-4 rounded font-bold hover:bg-blue-700 disabled:opacity-50 shadow-sm transition-colors mt-2"
          >
            {loading ? 'Processing...' : 'Complete Sale'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default SellLicenseForm;
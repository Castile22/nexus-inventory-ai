import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';
import { Check } from 'lucide-react';
import { SettingsPresets } from './SettingsPresets';

export const SettingsView: React.FC = () => {
  const { profile, setProfile, industry, setIndustryPreset, showToast } = useApp();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [currency, setCurrency] = useState('PHP');
  const [taxRate, setTaxRate] = useState(8.5);
  const [receiptHeader, setReceiptHeader] = useState('');
  const [receiptFooter, setReceiptFooter] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (profile) {
      setName(profile.name || '');
      setPhone(profile.phone || '');
      setAddress(profile.address || '');
      setCurrency(profile.currency || 'PHP');
      setTaxRate(profile.tax_rate ?? 8.5);
      setReceiptHeader(profile.receipt_header || '');
      setReceiptFooter(profile.receipt_footer || '');
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      // The display formatter reads currency_symbol, not the ISO code, so
      // both must be saved together or the UI keeps showing the old symbol.
      const symbolMap: Record<string, string> = { PHP: '₱', USD: '$', EUR: '€', GBP: '£' };
      const updated = await api.updateProfile({
        name, phone, address, currency, currency_symbol: symbolMap[currency] || '₱',
        tax_rate: Number(taxRate),
        receipt_header: receiptHeader, receipt_footer: receiptFooter
      });
      setProfile(updated);
      showToast('Settings saved', 'success');
    } catch (err: any) {
      showToast(err.message || 'Error', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4 pb-12 max-w-3xl">
      <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
        <h2 className="text-lg font-bold text-white">System Configuration</h2>
        <p className="text-xs text-slate-400">Offline SQLite database parameters & receipt formatting</p>
      </div>

      <SettingsPresets industry={industry} onSelect={setIndustryPreset} />

      <form onSubmit={handleSave} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
        <h3 className="text-sm font-bold text-white">Store & Receipt Details</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <div>
            <label className="text-slate-400 block mb-1">Business Name</label>
            <input required value={name} onChange={e => setName(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white" />
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Phone</label>
            <input value={phone} onChange={e => setPhone(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white" />
          </div>
          <div className="sm:col-span-2">
            <label className="text-slate-400 block mb-1">Address</label>
            <input value={address} onChange={e => setAddress(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white" />
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Currency</label>
            <select value={currency} onChange={e => setCurrency(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-200">
              <option value="PHP">PHP (₱ Peso)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Tax Rate (%)</label>
            <input type="number" step="0.1" value={taxRate} onChange={e => setTaxRate(parseFloat(e.target.value) || 0)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono" />
          </div>
          <div className="sm:col-span-2">
            <label className="text-slate-400 block mb-1">Receipt Header</label>
            <textarea rows={2} value={receiptHeader} onChange={e => setReceiptHeader(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white" />
          </div>
          <div className="sm:col-span-2">
            <label className="text-slate-400 block mb-1">Receipt Footer</label>
            <textarea rows={2} value={receiptFooter} onChange={e => setReceiptFooter(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white" />
          </div>
        </div>
        <div className="pt-2 border-t border-slate-800 flex justify-end">
          <button type="submit" disabled={loading} className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold">
            <Check className="w-3.5 h-3.5" /><span>{loading ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};

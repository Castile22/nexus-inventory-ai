import React, { useState, useEffect } from 'react';
import { TrendingUp, Cpu } from 'lucide-react';
import { api } from '../../services/api';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, ComposedChart } from 'recharts';

interface Props {
  products: any[];
}

export const DemandForecastChart: React.FC<Props> = ({ products }) => {
  const [selectedProductId, setSelectedProductId] = useState<string>(products[0]?.id || '');
  const [forecastData, setForecastData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedProductId && products.length > 0) {
      setSelectedProductId(products[0].id);
    }
  }, [products]);

  useEffect(() => {
    async function loadForecast() {
      if (!selectedProductId) return;
      try {
        setLoading(true);
        const data = await api.getForecast(selectedProductId);
        setForecastData(data);
      } catch (err) {
        console.error('Forecast error:', err);
      } finally {
        setLoading(false);
      }
    }
    loadForecast();
  }, [selectedProductId]);

  const chartData = [
    ...(forecastData?.historical?.map((h: any) => ({
      date: h.date.slice(5),
      actual: h.units,
      forecast: null,
      upper: null,
      lower: null
    })) || []),
    ...(forecastData?.forecast?.map((f: any) => ({
      date: f.date.slice(5),
      actual: null,
      forecast: f.predicted,
      upper: f.upper,
      lower: f.lower
    })) || [])
  ];

  return (
    <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-indigo-400">
            <TrendingUp className="w-4 h-4" />
            <h3 className="text-sm font-bold text-white">Holt-Winters Triple Exponential Forecasting</h3>
          </div>
          <p className="text-xs text-slate-400">
            Offline level + trend + weekly seasonality regression with 95% confidence intervals
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedProductId}
            onChange={e => setSelectedProductId(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
          >
            {products.map(p => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.sku})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="h-64 w-full">
        {loading ? (
          <div className="h-full flex items-center justify-center text-xs text-slate-400">
            Running Holt-Winters statistical iterations...
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#334155',
                  borderRadius: '0.75rem',
                  color: '#fff',
                  fontSize: '12px'
                }}
              />
              <Area type="monotone" dataKey="upper" fill="#6366f1" fillOpacity={0.1} stroke="none" />
              <Line type="monotone" dataKey="actual" stroke="#10b981" strokeWidth={2.5} dot={{ r: 3 }} name="Actual Units" />
              <Line type="monotone" dataKey="forecast" stroke="#6366f1" strokeWidth={2.5} strokeDasharray="4 4" dot={{ r: 3 }} name="Forecast (AI)" />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="flex items-center justify-between text-[11px] pt-2 border-t border-slate-800 text-slate-400">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-1 bg-emerald-500 rounded-full inline-block"></span> Actual Sales
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-1 bg-indigo-500 rounded-full inline-block border-dashed"></span> Forecast (Next 7 Days)
          </span>
        </div>
        <span className="font-mono text-indigo-300">Model: Alpha=0.2, Beta=0.1, Gamma=0.3</span>
      </div>
    </div>
  );
};

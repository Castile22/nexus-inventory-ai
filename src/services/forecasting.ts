import { ForecastDataPoint } from '../types';

export interface ForecastOptions {
  historyDays?: number;
  forecastDays?: number;
  seasonLength?: number; // 7 for weekly seasonality
  alpha?: number; // Level smoothing (0 - 1)
  beta?: number;  // Trend smoothing (0 - 1)
  gamma?: number; // Seasonality smoothing (0 - 1)
}

export function generateDemandForecast(
  historicalSales: { date: string; quantity: number }[],
  options: ForecastOptions = {}
): ForecastDataPoint[] {
  const {
    forecastDays = 14,
    seasonLength = 7,
    alpha = 0.35,
    beta = 0.15,
    gamma = 0.3
  } = options;

  if (!historicalSales || historicalSales.length === 0) {
    const today = new Date();
    const result: ForecastDataPoint[] = [];
    for (let i = 0; i < forecastDays; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() + i);
      result.push({
        date: d.toISOString().split('T')[0],
        forecastedSales: 0,
        confidenceLower: 0,
        confidenceUpper: 0,
        isProjected: true
      });
    }
    return result;
  }

  const values = historicalSales.map(h => Math.max(0, h.quantity));
  const n = values.length;
  const m = Math.min(seasonLength, Math.floor(n / 2) || 1);

  if (n < m * 2) {
    const avg = values.reduce((a, b) => a + b, 0) / (n || 1);
    const lastDate = new Date(historicalSales[historicalSales.length - 1].date);
    const result: ForecastDataPoint[] = historicalSales.map(h => ({
      date: h.date,
      actualSales: h.quantity,
      forecastedSales: h.quantity,
      confidenceLower: Math.max(0, h.quantity * 0.85),
      confidenceUpper: h.quantity * 1.15,
      isProjected: false
    }));

    for (let i = 1; i <= forecastDays; i++) {
      const d = new Date(lastDate);
      d.setDate(d.getDate() + i);
      const proj = Math.max(0, Math.round(avg));
      result.push({
        date: d.toISOString().split('T')[0],
        forecastedSales: proj,
        confidenceLower: Math.max(0, Math.round(proj * 0.75)),
        confidenceUpper: Math.round(proj * 1.25),
        isProjected: true
      });
    }
    return result;
  }

  // Initialize Holt-Winters components
  let level = values.slice(0, m).reduce((a, b) => a + b, 0) / m;
  let trend = (values.slice(m, 2 * m).reduce((a, b) => a + b, 0) - values.slice(0, m).reduce((a, b) => a + b, 0)) / (m * m);
  
  const seasonals: number[] = [];
  for (let i = 0; i < m; i++) {
    seasonals.push(values[i] - level);
  }

  const fitted: number[] = [];
  const errors: number[] = [];

  for (let i = 0; i < n; i++) {
    const val = values[i];
    const prevLevel = level;
    const prevTrend = trend;
    const sIdx = i % m;
    const prevSeason = seasonals[sIdx];

    const currentFitted = Math.max(0, prevLevel + prevTrend + prevSeason);
    fitted.push(currentFitted);
    errors.push(val - currentFitted);

    level = alpha * (val - prevSeason) + (1 - alpha) * (prevLevel + prevTrend);
    trend = beta * (level - prevLevel) + (1 - beta) * prevTrend;
    seasonals[sIdx] = gamma * (val - level) + (1 - gamma) * prevSeason;
  }

  const sse = errors.reduce((acc, err) => acc + err * err, 0);
  const stdError = Math.sqrt(sse / Math.max(1, n - 3));
  const zScore = 1.96;

  const result: ForecastDataPoint[] = [];

  // Historical fitted points
  for (let i = 0; i < n; i++) {
    result.push({
      date: historicalSales[i].date,
      actualSales: values[i],
      forecastedSales: Math.round(fitted[i] * 10) / 10,
      confidenceLower: Math.max(0, Math.round((fitted[i] - zScore * stdError) * 10) / 10),
      confidenceUpper: Math.round((fitted[i] + zScore * stdError) * 10) / 10,
      isProjected: false
    });
  }

  // Future Projected points
  const lastDate = new Date(historicalSales[historicalSales.length - 1].date);
  for (let h = 1; h <= forecastDays; h++) {
    const d = new Date(lastDate);
    d.setDate(d.getDate() + h);
    const sIdx = (n + h - 1) % m;
    const forecast = Math.max(0, level + h * trend + seasonals[sIdx]);
    const margin = zScore * stdError * Math.sqrt(1 + (h / n));

    result.push({
      date: d.toISOString().split('T')[0],
      forecastedSales: Math.round(forecast * 10) / 10,
      confidenceLower: Math.max(0, Math.round((forecast - margin) * 10) / 10),
      confidenceUpper: Math.round((forecast + margin) * 10) / 10,
      isProjected: true
    });
  }

  return result;
}

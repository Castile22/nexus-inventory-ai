"""
Holt-Winters triple exponential smoothing demand forecaster.
Ported from src/services/forecasting.ts -> generateDemandForecast.
"""
import math
from datetime import datetime, timedelta


def generate_demand_forecast(historical_sales, forecast_days=14, season_length=7,
                             alpha=0.35, beta=0.15, gamma=0.3):
    """
    Generate a Holt-Winters triple exponential smoothing forecast.

    Args:
        historical_sales: list of dicts with date (ISO string) and quantity (number).
        forecast_days: number of future days to project (default 14).
        season_length: seasonality period, e.g. 7 for weekly (default 7).
        alpha: level smoothing factor.
        beta: trend smoothing factor.
        gamma: seasonality smoothing factor.

    Returns:
        list of forecast data point dicts (date, actualSales, forecastedSales,
        confidenceLower, confidenceUpper, isProjected).
    """
    if not historical_sales:
        today = datetime.utcnow().replace(tzinfo=None)
        result = []
        for i in range(forecast_days):
            d = today + timedelta(days=i)
            result.append({
                'date': d.date().isoformat(),
                'forecastedSales': 0,
                'confidenceLower': 0,
                'confidenceUpper': 0,
                'isProjected': True,
            })
        return result

    values = [max(0, h['quantity']) for h in historical_sales]
    n = len(values)
    m = min(season_length, n // 2 or 1)

    if n < m * 2:
        avg = sum(values) / (n or 1)
        last_date = datetime.fromisoformat(historical_sales[-1]['date'].replace('Z', '+00:00')).replace(tzinfo=None)
        result = []
        for h in historical_sales:
            result.append({
                'date': h['date'],
                'actualSales': h['quantity'],
                'forecastedSales': h['quantity'],
                'confidenceLower': max(0, h['quantity'] * 0.85),
                'confidenceUpper': h['quantity'] * 1.15,
                'isProjected': False,
            })
        for i in range(1, forecast_days + 1):
            d = last_date + timedelta(days=i)
            proj = max(0, round(avg))
            result.append({
                'date': d.date().isoformat(),
                'forecastedSales': proj,
                'confidenceLower': max(0, round(proj * 0.75)),
                'confidenceUpper': round(proj * 1.25),
                'isProjected': True,
            })
        return result

    # Initialize Holt-Winters components
    level = sum(values[:m]) / m
    trend = (sum(values[m:2 * m]) - sum(values[:m])) / (m * m)
    seasonals = [values[i] - level for i in range(m)]

    fitted = []
    errors = []

    for i in range(n):
        val = values[i]
        prev_level = level
        prev_trend = trend
        s_idx = i % m
        prev_season = seasonals[s_idx]

        current_fitted = max(0, prev_level + prev_trend + prev_season)
        fitted.append(current_fitted)
        errors.append(val - current_fitted)

        level = alpha * (val - prev_season) + (1 - alpha) * (prev_level + prev_trend)
        trend = beta * (level - prev_level) + (1 - beta) * prev_trend
        seasonals[s_idx] = gamma * (val - level) + (1 - gamma) * prev_season

    sse = sum(e * e for e in errors)
    std_error = math.sqrt(sse / max(1, n - 3))
    z_score = 1.96

    result = []

    # Historical fitted points
    for i in range(n):
        result.append({
            'date': historical_sales[i]['date'],
            'actualSales': values[i],
            'forecastedSales': round(fitted[i] * 10) / 10,
            'confidenceLower': max(0, round((fitted[i] - z_score * std_error) * 10) / 10),
            'confidenceUpper': round((fitted[i] + z_score * std_error) * 10) / 10,
            'isProjected': False,
        })

    # Future projected points
    last_date = datetime.fromisoformat(historical_sales[-1]['date'].replace('Z', '+00:00')).replace(tzinfo=None)
    for h in range(1, forecast_days + 1):
        d = last_date + timedelta(days=h)
        s_idx = (n + h - 1) % m
        forecast = max(0, level + h * trend + seasonals[s_idx])
        margin = z_score * std_error * math.sqrt(1 + (h / n))

        result.append({
            'date': d.date().isoformat(),
            'forecastedSales': round(forecast * 10) / 10,
            'confidenceLower': max(0, round((forecast - margin) * 10) / 10),
            'confidenceUpper': round((forecast + margin) * 10) / 10,
            'isProjected': True,
        })

    return result


def forecast_demand_holt_winters(historical_values, forecast_days=14, season_length=7):
    """
    Convenience wrapper accepting a plain list of historical values (numbers).

    Args:
        historical_values: list of daily sales quantities (numbers).
        forecast_days: number of future days to project.
        season_length: seasonality period.

    Returns:
        list of forecast data point dicts (same shape as generate_demand_forecast).
    """
    today = datetime.utcnow().replace(tzinfo=None)
    historical_sales = []
    for i, v in enumerate(historical_values):
        d = today - timedelta(days=len(historical_values) - 1 - i)
        historical_sales.append({'date': d.date().isoformat(), 'quantity': v})
    return generate_demand_forecast(historical_sales, forecast_days, season_length)

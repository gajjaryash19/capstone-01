export interface ChartThemeColors {
  series1: string
  series2: string
  series3: string
  series4: string
  series5: string
  grid: string
  axis: string
  axisSubtle: string
  cursor: string
  tooltipBg: string
  tooltipBorder: string
  positive: string
  neutral: string
  warning: string
  negative: string
}

export const lightChartTheme: ChartThemeColors = {
  series1: '#0f172a', // Slate-900 / Observed Historical
  series2: '#2563eb', // Blue-600 / 90-Day ML Forecast
  series3: '#059669', // Emerald-600 / High-Tier
  series4: '#64748b', // Slate-500 / Baseline
  series5: '#dc2626', // Red-600 / Churn Risk
  grid: '#e2e8f0',
  axis: '#64748b',
  axisSubtle: '#94a3b8',
  cursor: 'rgba(15, 23, 42, 0.04)',
  tooltipBg: '#ffffff',
  tooltipBorder: '#e2e8f0',
  positive: '#059669',
  neutral: '#64748b',
  warning: '#d97706',
  negative: '#dc2626',
}

export function useChartTheme(): ChartThemeColors {
  return lightChartTheme
}

export default useChartTheme

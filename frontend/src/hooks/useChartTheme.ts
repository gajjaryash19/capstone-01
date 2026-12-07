import { useTheme, type ResolvedTheme } from '@/hooks/useTheme'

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

export const chartThemes: Record<ResolvedTheme, ChartThemeColors> = {
  dark: {
    series1: '#f4f5f6', // Crisp Slate Foreground / Observed CLV
    series2: '#a4b7ff', // Redesigned Periwinkle Accent / ML Projected
    series3: '#71717a', // Deep Neutral / High-Tier
    series4: '#9298a2', // Muted Slate / Mid-Tier
    series5: '#ef4444', // Semantic Red / Churn Risk
    grid: '#202329',
    axis: '#858b96',
    axisSubtle: '#6d737d',
    cursor: 'rgba(255, 255, 255, 0.04)',
    tooltipBg: '#14171b',
    tooltipBorder: '#23262c',
    positive: '#10b981',
    neutral: '#9298a2',
    warning: '#f59e0b',
    negative: '#ef4444',
  },
  light: {
    series1: '#111318', // Deep Slate Ink / Observed CLV
    series2: '#4460d6', // Indigo-Blue Accent / ML Projected
    series3: '#6d7584', // Slate-600 / High-Tier
    series4: '#9aa2b1', // Slate-400 / Mid-Tier
    series5: '#dc2626', // Semantic Red / Churn Risk
    grid: '#e5e8f0',
    axis: '#5c6472',
    axisSubtle: '#7f8796',
    cursor: 'rgba(17, 19, 24, 0.04)',
    tooltipBg: '#ffffff',
    tooltipBorder: '#dfe3ec',
    positive: '#059669',
    neutral: '#5c6472',
    warning: '#d97706',
    negative: '#dc2626',
  },
}

/**
 * Returns reactive, theme-aware hex colors for Recharts SVG rendering.
 * Automatically updates when the active theme toggles between Dark and Light.
 */
export function useChartTheme(): ChartThemeColors {
  const { resolvedTheme } = useTheme()
  return chartThemes[resolvedTheme]
}

export default useChartTheme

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
    series1: '#fafafa', // Crisp White Foreground / Observed CLV
    series2: '#a4b7ff', // Subtle Accent / ML Projected
    series3: '#71717a', // Deep Neutral / High-Tier
    series4: '#a1a1aa', // Neutral Zinc
    series5: '#e55353', // Semantic Red / Churn Risk
    grid: '#1b1b20',
    axis: '#8e8e98',
    axisSubtle: '#72727b',
    cursor: 'rgba(164, 183, 255, 0.05)',
    tooltipBg: '#0e0e11',
    tooltipBorder: '#24242b',
    positive: '#34d399',
    neutral: '#a1a1aa',
    warning: '#d89b6b',
    negative: '#e55353',
  },
  light: {
    series1: '#09090b', // Near-Black Ink / Observed CLV
    series2: '#3350c4', // Indigo-Blue Accent / ML Projected
    series3: '#686872', // Neutral Dark Grey
    series4: '#a1a1aa', // Neutral Mid Grey
    series5: '#c8282f', // Semantic Red / Churn Risk
    grid: '#e8e7e2',
    axis: '#5c5c66',
    axisSubtle: '#7b7b86',
    cursor: 'rgba(9, 9, 11, 0.04)',
    tooltipBg: '#ffffff',
    tooltipBorder: '#e4e3de',
    positive: '#047857',
    neutral: '#5c5c66',
    warning: '#a1521c',
    negative: '#c8282f',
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

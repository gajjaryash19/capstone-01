export type VyoraLogoVariant = 'primary' | 'symbol' | 'wordmark'
export type VyoraLogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'
export type VyoraLogoTone = 'auto' | 'dark' | 'light' | 'monochrome'

export const VYORA_SYMBOL_PX: Record<VyoraLogoSize, number> = {
  xs: 18,
  sm: 20,
  md: 24,
  lg: 28,
  xl: 40,
}

export const VYORA_LAYOUT_STYLES: Record<VyoraLogoSize, { gap: string; text: string }> = {
  xs: { gap: 'gap-2', text: 'text-xs tracking-[0.24em]' },
  sm: { gap: 'gap-2', text: 'text-[13px] tracking-[0.24em]' },
  md: { gap: 'gap-2.5', text: 'text-[15px] tracking-[0.26em]' },
  lg: { gap: 'gap-3', text: 'text-lg tracking-[0.28em]' },
  xl: { gap: 'gap-4', text: 'text-2xl tracking-[0.32em]' },
}

export const VYORA_MARK_PATH =
  'M266.41 244H376.63c15.13 0 19.8 10.85 23.9 23.2c1.59 4.78 3.73 9.47 5.29 14.13L457.5 430.29c.88 2.61 2.91 6.73 4.01 10.02c3.24 9.75 6.38 20.83 10.34 30.18c9.57 22.64 16.01 50.21 25.56 72.72c4.82 11.37 8.27 28.24 13.95 38.26c2.33-11.01 7.28-21.04 10.8-31.61c4.47-13.4 9.43-26.62 13.89-39.94l62.6-179.8c.86-2.57 2.87-6.6 3.95-9.85c3.77-11.34 8.14-22.44 11.9-33.72c5.53-16.58 9.06-42.55 30.86-42.55H753.99c13.3 0 21.1 9.6 21.1 22.39c0 11.02-10.12 33.24-13.91 44.59c-7.25 21.77-16.31 43-23.54 64.75c-7.92 23.87-17.65 47.19-25.63 71c-7.28 21.76-16.29 42.97-23.53 64.72c-7.91 23.75-17.63 46.97-25.54 70.7c-7.24 21.71-16.27 42.88-23.48 64.58c-7.94 23.89-17.68 47.16-25.64 71c-4.83 14.47-10.83 28.57-15.64 43.02c-4.27 12.83-8.68 25.15-25.04 25.15H447.02c-21.99 0-23.87-26.33-30.44-41.87c-5.93-14.06-9.75-29.15-15.7-43.19c-6.61-15.59-11.02-33.43-17.68-49.12c-1.26-2.95-2.32-5.86-3.34-8.91c-7.89-23.78-17.62-46.92-25.51-70.66c-5.5-16.56-12.22-32.65-17.7-49.16c-7.92-23.84-17.65-47.03-25.57-70.82c-5.49-16.47-12.15-32.5-17.62-48.93c-7.92-23.82-17.66-46.99-25.55-70.76c-3.1-9.34-6.79-18.37-9.88-27.65c-2.86-8.59-13.01-33.11-13.01-40.35c0-12.07 9.64-20.48 21.39-20.48Z'

export const VYORA_TONE_INK: Record<VyoraLogoTone, { ink: string; accent: string }> = {
  auto: { ink: 'text-foreground', accent: 'text-accent' },
  dark: { ink: 'text-[#fafafa]', accent: 'text-[#a4b7ff]' },
  light: { ink: 'text-[#09090b]', accent: 'text-[#3350c4]' },
  monochrome: { ink: 'text-current', accent: 'text-current' },
}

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

export const VYORA_TONE_INK: Record<VyoraLogoTone, { ink: string; accent: string }> = {
  auto: { ink: 'text-foreground', accent: 'text-accent' },
  dark: { ink: 'text-[#fafafa]', accent: 'text-[#a4b7ff]' },
  light: { ink: 'text-[#09090b]', accent: 'text-[#3350c4]' },
  monochrome: { ink: 'text-current', accent: 'text-current' },
}

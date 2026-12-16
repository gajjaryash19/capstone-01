/**
 * Vyora GSAP Registration & Signature Animation Primitives
 *
 * Registers ScrollTrigger, SplitText, DrawSVGPlugin, ScrambleTextPlugin, and CustomEase
 * once per client session cleanly with SSR & test-environment safety.
 */

import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin'
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin'
import { CustomEase } from 'gsap/CustomEase'

let isConfigured = false

export function configureGsap(): typeof gsap {
  if (typeof window === 'undefined') {
    return gsap
  }

  if (!isConfigured) {
    gsap.registerPlugin(
      ScrollTrigger,
      SplitText,
      DrawSVGPlugin,
      ScrambleTextPlugin,
      CustomEase,
    )

    CustomEase.create('vyoraExpo', 'M0,0 C0.16,1 0.3,1 1,1')
    CustomEase.create('vyoraEditorial', 'M0,0 C0.22,0.61 0.36,1 1,1')
    CustomEase.create('vyoraCurtain', 'M0,0 C0.76,0 0.24,1 1,1')

    gsap.defaults({
      ease: 'vyoraExpo',
      duration: 0.65,
    })

    ScrollTrigger.config({
      limitCallbacks: true,
      ignoreMobileResize: true,
      autoRefreshEvents: 'visibilitychange,DOMContentLoaded,load',
    })

    isConfigured = true
  }

  return gsap
}

if (typeof window !== 'undefined') {
  configureGsap()
}

export { gsap, ScrollTrigger, SplitText, DrawSVGPlugin, ScrambleTextPlugin, CustomEase }

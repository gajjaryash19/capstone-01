/**
 * Vyora GSAP Registration & Signature Animation Primitives
 *
 * Registers ScrollTrigger and CustomEase once per client session cleanly
 * with SSR & test-environment safety.
 */

import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { CustomEase } from 'gsap/CustomEase'

let isConfigured = false

function configureGsap(): typeof gsap {
  if (typeof window === 'undefined') {
    return gsap
  }

  if (!isConfigured) {
    gsap.registerPlugin(ScrollTrigger, CustomEase)

    CustomEase.create('vyoraExpo', 'M0,0 C0.16,1 0.3,1 1,1')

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

export { gsap, ScrollTrigger, CustomEase }

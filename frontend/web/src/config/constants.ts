import { clientEnv } from './env'

export const API_BASE_URL = clientEnv.apiBaseUrl
export const AUTH_PUBLIC_PATHS = new Set([
  '/login',
  '/signup',
  '/forgot-password',
  '/auth/callback',
])

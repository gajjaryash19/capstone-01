import { clientEnv } from './env'

export const API_BASE_URL = clientEnv.apiBaseUrl
export const APP_NAME = 'Customer Analytics Platform'
// Live data is the default; demo fixtures are opt-in for development only.
export const DATA_MODE = clientEnv.dataMode

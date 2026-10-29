import type { PatchyApi } from '../../shared/patchy-api'

declare global {
  interface Window {
    patchy: PatchyApi
  }
}

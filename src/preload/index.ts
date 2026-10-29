import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { IPC_CHANNELS, type PatchyApi } from '../shared/patchy-api'

/** Subscribes to a main-process channel; returns the unsubscribe function. */
function subscribe<Payload>(channel: string, listener: (payload: Payload) => void): () => void {
  const forward = (_ipcEvent: IpcRendererEvent, payload: Payload): void => listener(payload)
  ipcRenderer.on(channel, forward)
  return () => ipcRenderer.removeListener(channel, forward)
}

const patchyApi: PatchyApi = {
  listEvents: () => ipcRenderer.invoke(IPC_CHANNELS.listEvents),

  onEvent: (listener) => subscribe(IPC_CHANNELS.newEvent, listener),

  log: (level, title, detail) => ipcRenderer.invoke(IPC_CHANNELS.logFromRenderer, level, title, detail),

  getAppInfo: () => ipcRenderer.invoke(IPC_CHANNELS.getAppInfo),

  listProviders: (refresh) => ipcRenderer.invoke(IPC_CHANNELS.listProviders, refresh),
  setActiveProvider: (providerId) => ipcRenderer.invoke(IPC_CHANNELS.setActiveProvider, providerId),
  openProviderTerminal: (providerId, purpose) => ipcRenderer.invoke(IPC_CHANNELS.openProviderTerminal, providerId, purpose),
  testProvider: (providerId) => ipcRenderer.invoke(IPC_CHANNELS.testProvider, providerId),
  getSettings: () => ipcRenderer.invoke(IPC_CHANNELS.getSettings),

  ask: (question) => ipcRenderer.invoke(IPC_CHANNELS.ask, question),

  getBuddyUpdate: () => ipcRenderer.invoke(IPC_CHANNELS.getBuddyUpdate),
  onBuddyUpdate: (listener) => subscribe(IPC_CHANNELS.buddyUpdate, listener),
  onBuddyCursor: (listener) => subscribe(IPC_CHANNELS.buddyCursor, listener),

  openAskPopup: () => ipcRenderer.invoke(IPC_CHANNELS.openAskPopup),
  submitAskPopup: (question) => ipcRenderer.invoke(IPC_CHANNELS.submitAskPopup, question),
  closeAskPopup: () => ipcRenderer.invoke(IPC_CHANNELS.closeAskPopup),

  // Feature extensions (added at the end)
  respondAction: (actionId, approve) => ipcRenderer.invoke(IPC_CHANNELS.respondAction, actionId, approve),
  updateSettings: (partial) => ipcRenderer.invoke(IPC_CHANNELS.updateSettings, partial),
  setSecret: (name, value) => ipcRenderer.invoke(IPC_CHANNELS.setSecret, name, value),
  getPlanStatus: () => ipcRenderer.invoke(IPC_CHANNELS.getPlanStatus),
  activateLicense: (key) => ipcRenderer.invoke(IPC_CHANNELS.activateLicense, key),
  openCheckout: () => ipcRenderer.invoke(IPC_CHANNELS.openCheckout)
}

contextBridge.exposeInMainWorld('patchy', patchyApi)

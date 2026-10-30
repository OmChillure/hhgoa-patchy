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
  submitAskPopup: (question, selection) => ipcRenderer.invoke(IPC_CHANNELS.submitAskPopup, question, selection ?? null),
  closeAskPopup: () => ipcRenderer.invoke(IPC_CHANNELS.closeAskPopup),

  getPendingWorkflow: () => ipcRenderer.invoke(IPC_CHANNELS.getPendingWorkflow),
  onPendingWorkflowChanged: (listener) => subscribe(IPC_CHANNELS.pendingWorkflowChanged, listener),
  respondToWorkflow: (workflowId, approve) => ipcRenderer.invoke(IPC_CHANNELS.respondToWorkflow, workflowId, approve),

  onNavigateDashboard: (listener) => subscribe(IPC_CHANNELS.navigateDashboard, listener),
  resetConversation: () => ipcRenderer.invoke(IPC_CHANNELS.resetConversation),

  getAccount: () => ipcRenderer.invoke(IPC_CHANNELS.getAccount),
  onAccountChanged: (listener) => subscribe(IPC_CHANNELS.accountChanged, listener),
  signIn: (email, password) => ipcRenderer.invoke(IPC_CHANNELS.signIn, email, password),
  signUp: (email, password) => ipcRenderer.invoke(IPC_CHANNELS.signUp, email, password),
  signOut: () => ipcRenderer.invoke(IPC_CHANNELS.signOut),
  openWebsite: (path) => ipcRenderer.invoke(IPC_CHANNELS.openWebsite, path),
  startBrowserSignIn: (mode) => ipcRenderer.invoke(IPC_CHANNELS.startBrowserSignIn, mode),
  cancelBrowserSignIn: () => ipcRenderer.invoke(IPC_CHANNELS.cancelBrowserSignIn),

  getVoiceStatus: () => ipcRenderer.invoke(IPC_CHANNELS.getVoiceStatus),
  transcribe: (wavAudio) => ipcRenderer.invoke(IPC_CHANNELS.transcribe, wavAudio),
  onAskPopupHotkey: (listener) => subscribe(IPC_CHANNELS.askPopupHotkey, listener),

  reportDoneButton: (rect) => ipcRenderer.invoke(IPC_CHANNELS.reportDoneButton, rect),
  guideNext: () => ipcRenderer.invoke(IPC_CHANNELS.guideNext),

  getGuideGraphStats: () => ipcRenderer.invoke(IPC_CHANNELS.getGuideGraphStats)
}

contextBridge.exposeInMainWorld('patchy', patchyApi)

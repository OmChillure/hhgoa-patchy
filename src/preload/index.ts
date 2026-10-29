import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { PatchyEvent } from '../shared/events'
import { IPC_CHANNELS, type PatchyApi } from '../shared/patchy-api'

const patchyApi: PatchyApi = {
  listEvents: () => ipcRenderer.invoke(IPC_CHANNELS.listEvents),

  onEvent: (listener) => {
    const forwardEvent = (_ipcEvent: IpcRendererEvent, event: PatchyEvent): void => listener(event)
    ipcRenderer.on(IPC_CHANNELS.newEvent, forwardEvent)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.newEvent, forwardEvent)
  },

  log: (level, title, detail) => ipcRenderer.invoke(IPC_CHANNELS.logFromRenderer, level, title, detail),

  getAppInfo: () => ipcRenderer.invoke(IPC_CHANNELS.getAppInfo)
}

contextBridge.exposeInMainWorld('patchy', patchyApi)

import { BrowserWindow, screen } from 'electron'
import type { ActionWorkflow } from '../shared/actions'
import { IPC_CHANNELS } from '../shared/patchy-api'
import { forwardConsoleToLog, loadRendererPage, secureWebPreferences } from './windows'

const CARD_WIDTH = 440
const CARD_MARGIN = 24
const CARD_BASE_HEIGHT = 150
const CARD_HEIGHT_PER_ACTION = 64
const CARD_MAX_HEIGHT = 620

/**
 * The small "Patchy wants to…" card in the bottom-right corner. It stays on top until the user runs or
 * cancels the workflow, so they can look at their screen before deciding.
 */
let cardWindow: BrowserWindow | null = null

function createCardWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: CARD_WIDTH,
    height: CARD_BASE_HEIGHT,
    transparent: true,
    backgroundColor: '#00000000',
    frame: false,
    hasShadow: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    webPreferences: secureWebPreferences()
  })
  window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  window.on('closed', () => {
    cardWindow = null
  })
  forwardConsoleToLog(window, 'Approval card')
  loadRendererPage(window, 'approval.html')
  return window
}

export function showApprovalCard(workflow: ActionWorkflow): void {
  if (!cardWindow) cardWindow = createCardWindow()

  const height = Math.min(CARD_MAX_HEIGHT, CARD_BASE_HEIGHT + workflow.actions.length * CARD_HEIGHT_PER_ACTION)
  const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  cardWindow.setBounds({
    x: workArea.x + workArea.width - CARD_WIDTH - CARD_MARGIN,
    y: workArea.y + workArea.height - height - CARD_MARGIN,
    width: CARD_WIDTH,
    height
  })

  const windowToShow = cardWindow
  const reveal = (): void => {
    windowToShow.webContents.send(IPC_CHANNELS.pendingWorkflowChanged, workflow)
    windowToShow.show()
    // Re-applied after showing: X11 drops these hints when they're set on a hidden window.
    windowToShow.setAlwaysOnTop(true, 'screen-saver')
    windowToShow.setSkipTaskbar(true)
    windowToShow.focus() // so Enter / Esc work right away
  }
  if (windowToShow.webContents.isLoading()) windowToShow.webContents.once('did-finish-load', reveal)
  else reveal()
}

export function hideApprovalCard(): void {
  cardWindow?.webContents.send(IPC_CHANNELS.pendingWorkflowChanged, null)
  cardWindow?.hide()
}

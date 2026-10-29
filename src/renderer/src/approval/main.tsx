import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../transparent-window.css'
import { Approval } from './Approval'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Approval />
  </StrictMode>
)

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import FlippyFish from './flippy-fish.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <FlippyFish />
  </StrictMode>,
)

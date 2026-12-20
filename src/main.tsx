import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import './index.css'
import App from './App'
import { CarViewer } from './viewer/CarViewer'

const isViewer = new URLSearchParams(location.search).has('viewer')

gsap.registerPlugin(ScrollTrigger, useGSAP)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isViewer ? <CarViewer /> : <App />}
  </StrictMode>,
)

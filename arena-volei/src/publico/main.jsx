// Entrada da página pública de reservas: um app separado, sem nenhuma tela da arena.
import React from 'react'
import ReactDOM from 'react-dom/client'
import { Reservar } from './Reservar.jsx'
import '../styles.css'

document.documentElement.setAttribute('data-theme', 'dark')

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Reservar />
  </React.StrictMode>
)

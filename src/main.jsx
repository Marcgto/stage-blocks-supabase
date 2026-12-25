import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { installPressEffect } from './pressEffect'

installPressEffect() // tap feedback on every button (remove this line to turn it off)

ReactDOM.createRoot(document.getElementById('root')).render(
  <App />
)

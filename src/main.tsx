import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, HashRouter } from 'react-router-dom'
import { ErrorBoundary } from './components/ErrorBoundary'
import { App } from './App'
import './styles.css'

// Local files have no web server to resolve nested URLs. Use the same routes in a hash.
const offline = window.location.protocol === 'file:'

// IndexedDB starts empty. Opening the application never seeds or clears user records.
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      {offline ? <HashRouter><App /></HashRouter> : <BrowserRouter><App /></BrowserRouter>}
    </ErrorBoundary>
  </React.StrictMode>,
)

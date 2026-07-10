import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './index.css'

import { seedEtfs } from './db/seed'
import { seedGlossaryTerms } from './db/seedGlossary'
import { getOrCreateAccount } from './db/db'

;(async () => {
  await seedEtfs().catch(console.error)
  await getOrCreateAccount().catch(console.error)
  await seedGlossaryTerms().catch(console.error)
})()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
)

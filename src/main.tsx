import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
// The list of fonts to choose from is in fonts.ts
import '@fontsource/anonymous-pro';
import '@fontsource-variable/atkinson-hyperlegible-mono';
import '@fontsource/courier-prime';
import '@fontsource/dejavu-mono';
import '@fontsource/departure-mono';
import '@fontsource/ibm-plex-mono';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource-variable/red-hat-mono';
import '@fontsource/vt323';
import '@fontsource-variable/atkinson-hyperlegible-next';
import '@fontsource/ia-writer-quattro';
import '@fontsource-variable/literata';

import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

import React from 'react';
import { createRoot } from 'react-dom/client';
import RenewalPipeline from './App';
import LoginGate from './LoginGate';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <LoginGate title="Renewal Pipeline">
      <RenewalPipeline />
    </LoginGate>
  </React.StrictMode>
);

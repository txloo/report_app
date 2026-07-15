import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { UpdateInfoProvider } from './context/UpdateInfoContext';
import App from './App';
import './index.css';
import 'react-datepicker/dist/react-datepicker.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <UpdateInfoProvider>
        <App />
      </UpdateInfoProvider>
    </BrowserRouter>
  </StrictMode>
);

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { UpdateInfoProvider } from './context/UpdateInfoContext';
import App from './App';
import './index.css';
import 'react-datepicker/dist/react-datepicker.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <UpdateInfoProvider>
          <App />
        </UpdateInfoProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);

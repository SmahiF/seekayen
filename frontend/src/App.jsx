// src/App.jsx
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Home from './pages/Home';
import Admin from './pages/Admin';
import InscriptionBoutique from './pages/InscriptionBoutique';
import BoutiqueLogin from './pages/BoutiqueLogin';
import BoutiqueDashboard from './pages/BoutiqueDashboard';
import Login from './pages/Login';
import ImageSearch from './pages/ImageSearch';
import Favoris from './pages/Favoris';
import ProtectedRoute from './components/ProtectedRoute';

const qc = new QueryClient();

export default function App() {
  return (
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/image-search" element={<ImageSearch />} />
          <Route path="/favoris" element={<Favoris />} />
          <Route path="/inscription-boutique" element={<InscriptionBoutique />} />
          <Route path="/boutique-login" element={<BoutiqueLogin />} />
          <Route path="/boutique-dashboard" element={<BoutiqueDashboard />} />
          <Route
            path="/admin"
            element={
              <ProtectedRoute requiredRole="admin">
                <Admin />
              </ProtectedRoute>
            }
          />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
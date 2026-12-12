import { Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import DonorDashboard from './pages/DonorDashboard';
import NewDonation from './pages/NewDonation';
import NgoFeed from './pages/NgoFeed';
import NgoClaims from './pages/NgoClaims';
import NotFound from './pages/NotFound';

export default function App() {
  return (
    <>
      <Navbar />
      <main>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route element={<ProtectedRoute role="donor" />}>
            <Route path="/donor" element={<DonorDashboard />} />
            <Route path="/donor/new" element={<NewDonation />} />
          </Route>

          <Route element={<ProtectedRoute role="ngo" />}>
            <Route path="/ngo" element={<NgoFeed />} />
            <Route path="/ngo/claims" element={<NgoClaims />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
  );
}

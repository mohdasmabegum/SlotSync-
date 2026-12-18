import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import SplashScreen from './components/SplashScreen.jsx';
import DashboardPage      from './pages/DashboardPage.jsx';
import ResourcesPage      from './pages/ResourcesPage.jsx';
import ResourceDetailPage from './pages/ResourceDetailPage.jsx';
import BookingsPage       from './pages/BookingsPage.jsx';
import SchedulePage       from './pages/SchedulePage.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <SplashScreen />
      <Navbar />
      <Routes>
        <Route path="/"              element={<DashboardPage />} />
        <Route path="/resources"     element={<ResourcesPage />} />
        <Route path="/resources/:id" element={<ResourceDetailPage />} />
        <Route path="/bookings"      element={<BookingsPage />} />
        <Route path="/schedule"      element={<SchedulePage />} />
      </Routes>
    </BrowserRouter>
  );
}

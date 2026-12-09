import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { AuthPage } from './pages/AuthPage';
import { HomePage } from './pages/HomePage';
import { CreateAuctionPage } from './pages/CreateAuctionPage';
import { JoinAuctionPage } from './pages/JoinAuctionPage';
import { DatabasePage } from './pages/DatabasePage';
import { AuctionRoomPage } from './pages/AuctionRoomPage';
import { AccountHistoryPage } from './pages/AccountHistoryPage';

const AppShell: React.FC = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-300">
        Verifying session...
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/create" element={<CreateAuctionPage />} />
          <Route path="/join" element={<JoinAuctionPage />} />
          <Route path="/database" element={<DatabasePage />} />
          <Route path="/history" element={<AccountHistoryPage />} />
          <Route path="/room/:roomCode" element={<AuctionRoomPage />} />
        </Routes>
      </main>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;

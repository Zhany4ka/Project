import React from 'react';
import { BrowserRouter as Router, Navigate, Route, Routes } from 'react-router-dom';
import AuthComponent from './AuthComponent';
import ChatComponent from './ChatComponent';
import { useSession } from './auth/useSession';
import './App.css';

function App() {
  const { isAuthenticated, currentUser, login, logout } = useSession();

  return (
    <Router>
      <Routes>
        <Route
          path="/login"
          element={
            isAuthenticated
              ? <Navigate to="/chat" replace />
              : <AuthComponent onLogin={login} onRegister={login} />
          }
        />
        <Route
          path="/chat"
          element={
            isAuthenticated
              ? <ChatComponent currentUser={currentUser} onLogout={logout} />
              : <Navigate to="/login" replace />
          }
        />
        <Route path="*" element={<Navigate to={isAuthenticated ? '/chat' : '/login'} replace />} />
      </Routes>
    </Router>
  );
}

export default App;

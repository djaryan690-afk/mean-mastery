import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute, StaffRoute, StudentRoute } from './components/RouteGuards';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { LoginPage } from './pages/LoginPage';
import { MeanOverviewPage } from './pages/MeanOverviewPage';
import { QuestionManagementPage } from './pages/QuestionManagementPage';
import { QuizPage } from './pages/QuizPage';
import { ResultPage } from './pages/ResultPage';
import { StudentHomePage } from './pages/StudentHomePage';
import { TeacherDashboardPage } from './pages/TeacherDashboardPage';

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />

              <Route
                path="/dashboard"
                element={
                  <StudentRoute>
                    <StudentHomePage />
                  </StudentRoute>
                }
              />
              <Route
                path="/overview"
                element={
                  <StudentRoute>
                    <MeanOverviewPage />
                  </StudentRoute>
                }
              />
              <Route
                path="/quiz"
                element={
                  <StudentRoute>
                    <QuizPage />
                  </StudentRoute>
                }
              />
              <Route
                path="/result/:attemptId"
                element={
                  <ProtectedRoute>
                    <ResultPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/teacher"
                element={
                  <StaffRoute>
                    <TeacherDashboardPage />
                  </StaffRoute>
                }
              />
              <Route
                path="/teacher/questions"
                element={
                  <StaffRoute>
                    <QuestionManagementPage />
                  </StaffRoute>
                }
              />

              <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;

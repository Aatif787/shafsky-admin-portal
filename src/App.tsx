import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import { AdminLayout } from "./components/layout/AdminLayout";
import { Login } from "./pages/Login";
import { Dashboard } from "./pages/Dashboard";
import { Bookings } from "./pages/Bookings";
import { BookingDetail } from "./pages/BookingDetail";
import { BookingBin } from "./pages/BookingBin";
import { CharterDesk } from "./pages/CharterDesk";
import { CharterDetail } from "./pages/CharterDetail";
import { Operations } from "./pages/Operations";
import { OperationsDetail } from "./pages/OperationsDetail";
import { AirportServices } from "./pages/AirportServices";
import { ContactSettings } from "./pages/ContactSettings";
import { WhatsAppNotificationSettings } from "./pages/WhatsAppNotificationSettings";
import { Account } from "./pages/Account";
import { Activity } from "./pages/Activity";
import { Earnings } from "./pages/Earnings";
import { Staff } from "./pages/Staff";
import { NewBooking } from "./pages/NewBooking";
import { PaymentLinks } from "./pages/PaymentLinks";
import { useAuth } from "./auth/useAuth";
import { homePath } from "./auth/access";
import { ComingSoon } from "./pages/ComingSoon";
import { AccessDenied } from "./pages/AccessDenied";
import { NotFound } from "./pages/NotFound";

/** Someone without bookings starts on the first page they may open. */
const Start: React.FC = () => {
  const { can, user } = useAuth();
  return can("bookings") ? <Dashboard /> : <Navigate to={homePath(user)} replace />;
};

export const App: React.FC = () => {
  return (
    <BrowserRouter
      future={{
        v7_startTransition: true,
        v7_relativeSplatPath: true,
      }}
    >
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/access-denied" element={<AccessDenied />} />

        <Route
          element={
            <ProtectedRoute>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          {/* Admin desk — bookings, charter, pricing, overview */}
          <Route
            path="/" element={<Start />}
          />
          <Route
            path="/bookings"
            element={
              <ProtectedRoute need="bookings">
                <Bookings />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bookings/new"
            element={
              <ProtectedRoute need="bookings_create">
                <NewBooking />
              </ProtectedRoute>
            }
          />
          <Route
            path="/payment-links"
            element={
              <ProtectedRoute need="payment_links">
                <PaymentLinks />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bookings/bin"
            element={
              <ProtectedRoute need="bin">
                <BookingBin />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bookings/:bookingRef"
            element={
              <ProtectedRoute need="bookings">
                <BookingDetail />
              </ProtectedRoute>
            }
          />
          <Route
            path="/charter"
            element={
              <ProtectedRoute need="charter">
                <CharterDesk />
              </ProtectedRoute>
            }
          />
          <Route
            path="/charter/:id"
            element={
              <ProtectedRoute need="charter">
                <CharterDetail />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pricing"
            element={
              <ProtectedRoute need="pricing">
                <AirportServices />
              </ProtectedRoute>
            }
          />
          <Route
            path="/contact-settings"
            element={
              <ProtectedRoute need="contacts">
                <ContactSettings />
              </ProtectedRoute>
            }
          />
          <Route
            path="/whatsapp-notifications"
            element={
              <ProtectedRoute need="super">
                <WhatsAppNotificationSettings />
              </ProtectedRoute>
            }
          />
          <Route
            path="/payments"
            element={
              <ProtectedRoute need="money">
                <ComingSoon moduleName="Payment Ledger" phaseNumber="Phase 21" />
              </ProtectedRoute>
            }
          />

          {/* Ground operations — staff + admin */}
          <Route
            path="/operations"
            element={
              <ProtectedRoute need="operations">
                <Operations />
              </ProtectedRoute>
            }
          />
          <Route
            path="/operations/:bookingRef"
            element={
              <ProtectedRoute need="operations">
                <OperationsDetail />
              </ProtectedRoute>
            }
          />

          <Route
            path="/account"
            element={
              <ProtectedRoute need="super">
                <Account />
              </ProtectedRoute>
            }
          />

          <Route
            path="/team"
            element={
              <ProtectedRoute need="super">
                <Staff />
              </ProtectedRoute>
            }
          />

          <Route
            path="/earnings"
            element={
              <ProtectedRoute need="super">
                <Earnings />
              </ProtectedRoute>
            }
          />

          <Route
            path="/activity"
            element={
              <ProtectedRoute need="super">
                <Activity />
              </ProtectedRoute>
            }
          />

          <Route path="/access-denied" element={<AccessDenied />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;

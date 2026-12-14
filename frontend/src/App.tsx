import React from 'react';
import { PosFlowProvider, usePosFlow } from '@/src/context/PosFlowContext';
import { LoginPage } from '@/src/pages/auth/LoginPage';
import { RegisterPage } from '@/src/pages/auth/RegisterPage';
import { ForgotPasswordPage } from '@/src/pages/auth/ForgotPasswordPage';
import { VerifyEmailPage } from '@/src/pages/auth/VerifyEmailPage';
import { SelectOutletPage } from '@/src/pages/onboarding/SelectOutletPage';
import { CreateOutletPage } from '@/src/pages/onboarding/CreateOutletPage';
import { ProfileSetupPage } from '@/src/pages/onboarding/ProfileSetupPage';
import { PinSetupPage } from '@/src/pages/onboarding/PinSetupPage';
import { PinConfirmationPage } from '@/src/pages/onboarding/PinConfirmationPage';
import { SetupCompletePage } from '@/src/pages/onboarding/SetupCompletePage';
import { WelcomePage } from '@/src/pages/onboarding/WelcomePage';
import { PosDashboardPreview } from '@/src/pages/dashboard/PosDashboardPreview';
import { PosCashierPage } from '@/src/pages/dashboard/PosCashierPage';
import { OrdersPage } from '@/src/pages/dashboard/OrdersPage';
import { InventoryPage } from '@/src/pages/dashboard/InventoryPage';
import { CustomersPage } from '@/src/pages/dashboard/CustomersPage';
import { ShiftPage } from '@/src/pages/dashboard/ShiftPage';
import { ReportsPage } from '@/src/pages/dashboard/ReportsPage';
import { SettingsPage } from '@/src/pages/dashboard/SettingsPage';
import { AdminControlPage } from '@/src/pages/dashboard/AdminControlPage';
import { EmployeesPage } from '@/src/pages/employees/EmployeesPage';
import { AttendancePage } from '@/src/pages/employees/AttendancePage';
import { AssetsPage } from '@/src/pages/assets/AssetsPage';
import { CoAPage } from '@/src/pages/finance/CoAPage';
import { JournalsPage } from '@/src/pages/finance/JournalsPage';
import { ProfitLossPage } from '@/src/pages/finance/ProfitLossPage';
import { BalanceSheetPage } from '@/src/pages/finance/BalanceSheetPage';
import { DeveloperKeysPage } from '@/src/pages/developer/DeveloperKeysPage';
import { WebhooksPage } from '@/src/pages/developer/WebhooksPage';
import { ManufacturingPage } from '@/src/pages/manufacturing/ManufacturingPage';
import { SubscriptionPage } from '@/src/pages/subscription/SubscriptionPage';

const RouteView: React.FC = () => {
  const { route } = usePosFlow();

  switch (route) {
    case 'auth/login':
      return <LoginPage />;
    case 'auth/register':
      return <RegisterPage />;
    case 'auth/forgot-password':
      return <ForgotPasswordPage />;
    case 'auth/verify':
      return <VerifyEmailPage />;
    case 'onboarding/select-outlet':
      return <SelectOutletPage />;
    case 'onboarding/create-outlet':
      return <CreateOutletPage />;
    case 'onboarding/profile-setup':
      return <ProfileSetupPage />;
    case 'onboarding/pin-setup':
      return <PinSetupPage />;
    case 'onboarding/pin-confirmation':
      return <PinConfirmationPage />;
    case 'onboarding/setup-complete':
      return <SetupCompletePage />;
    case 'onboarding/welcome':
      return <WelcomePage />;
    case 'dashboard':
      return <PosDashboardPreview />;
    case 'pos':
      return <PosCashierPage />;
    case 'orders':
      return <OrdersPage />;
    case 'inventory':
      return <InventoryPage />;
    case 'customers':
      return <CustomersPage />;
    case 'shift':
      return <ShiftPage />;
    case 'reports':
      return <ReportsPage />;
    case 'settings':
      return <SettingsPage />;
    case 'admin':
      return <AdminControlPage />;
    case 'employees':
      return <EmployeesPage />;
    case 'attendance':
      return <AttendancePage />;
    case 'assets':
      return <AssetsPage />;
    case 'finance/coa':
      return <CoAPage />;
    case 'finance/journals':
      return <JournalsPage />;
    case 'finance/profit-loss':
      return <ProfitLossPage />;
    case 'finance/balance-sheet':
      return <BalanceSheetPage />;
    case 'developer/keys':
      return <DeveloperKeysPage />;
    case 'developer/webhooks':
      return <WebhooksPage />;
    case 'manufacturing':
      return <ManufacturingPage />;
    case 'subscription':
      return <SubscriptionPage />;
    default:
      return <LoginPage />;
  }
};

export default function App() {
  return (
    <PosFlowProvider>
      <RouteView />
    </PosFlowProvider>
  );
}

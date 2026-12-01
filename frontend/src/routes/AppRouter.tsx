import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ROUTES } from '../constants';
import { ProtectedRoute, RoleRoute } from '../components/guards';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { LoginPage } from '../pages/LoginPage';
import { RecoveryPage } from '../pages/RecoveryPage';
import { NotFoundPage } from '../pages/system';
import {
  UserAttendance,
  UserDashboard,
  UserProfile,
  UserRequests,
  UserSettings,
} from '../pages/user';

import {
  AdminAttendance,
  AdminDashboard,
  AdminDepartments,
  AdminEmployees,
  AdminPayroll,
  AdminRegistration,
  AdminReports,
  AdminRequests,
  OptionsPage,
  PermissionsPage,
  ProfilesPage,
  UsersPage,
} from '../pages/admin';

import {
  PeriodsPage,
  HoursPage,
  OvertimePage,
  PrePayrollPage,
  NoveltiesPage,
  LoansPage,
  ConceptsPage,
  PositionsPage,
  AffiliationsPage,
  MyReceiptsPage,
  PeoplePage,
  TerminationsPage,
  ReportsPage,
  EmailsPage,
} from '../pages/payroll';

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to={ROUTES.dashboard} replace />} />
      <Route path={ROUTES.login} element={<LoginPage />} />
      <Route path={ROUTES.recovery} element={<RecoveryPage />} />
      <Route element={<ProtectedRoute />}>
        {/* Rutas compartidas / personales (accesibles para Empleado y demás roles) */}
        <Route element={<DashboardLayout title="Mi Espacio" />}>
          <Route path={ROUTES.dashboard} element={<UserDashboard />} />
          <Route path={ROUTES.profile} element={<UserProfile />} />
          <Route path={ROUTES.payslips} element={<MyReceiptsPage />} />
          <Route path={ROUTES.payrollMisRecibos} element={<MyReceiptsPage />} />
          <Route path={ROUTES.attendance} element={<UserAttendance />} />
          <Route path={ROUTES.requests} element={<UserRequests />} />
          <Route path={ROUTES.settings} element={<UserSettings />} />
        </Route>

        {/* Subsistema Payroll (Superusuario, Administrador, RRHH) */}
        <Route element={<RoleRoute allow={['superuser', 'rrhh']} fallback={ROUTES.payrollMisRecibos} />}>
          <Route element={<DashboardLayout title="Nómina" />}>
            <Route path={ROUTES.payrollPeriodos} element={<PeriodsPage />} />
            <Route path={ROUTES.payrollHoras} element={<HoursPage />} />
            <Route path={ROUTES.payrollPrePayroll} element={<PrePayrollPage />} />
            <Route path={ROUTES.payrollNoveltyes} element={<NoveltiesPage />} />
            <Route path={ROUTES.payrollPrestamos} element={<LoansPage />} />
            <Route path={ROUTES.payrollConceptos} element={<ConceptsPage />} />
            <Route path={ROUTES.payrollCargos} element={<PositionsPage />} />
            <Route path={ROUTES.payrollAfiliaciones} element={<AffiliationsPage />} />
            <Route path={ROUTES.payrollPersonas} element={<PeoplePage />} />
            <Route path={ROUTES.payrollDespidos} element={<TerminationsPage />} />
            <Route path={ROUTES.payrollReportes} element={<ReportsPage />} />
            <Route path={ROUTES.payrollEmails} element={<EmailsPage />} />
          </Route>
        </Route>

        {/* Horas extras: Superusuario y RRHH. Administrador comparte el rol
            'superuser', por eso la pantalla además valida por nombre de
            perfil; el backend igualmente valida el permiso del método. */}
        <Route element={<RoleRoute allow={['superuser', 'rrhh']} fallback={ROUTES.payrollMisRecibos} />}>
          <Route element={<DashboardLayout title="Nómina" />}>
            <Route path={ROUTES.payrollHorasExtras} element={<OvertimePage />} />
          </Route>
        </Route>

        {/* Panel administrativo de gestión de personas y sistema */}
        <Route element={<RoleRoute allow={['superuser']} fallback={ROUTES.payrollMisRecibos} />}>
          <Route element={<DashboardLayout title="Panel administrativo" />}>
            <Route path={ROUTES.adminHome} element={<AdminDashboard />} />
            <Route path={ROUTES.adminPermissions} element={<PermissionsPage />} />
            <Route path={ROUTES.adminPerfiles} element={<ProfilesPage />} />
            <Route path={ROUTES.adminOpciones} element={<OptionsPage />} />
            <Route path={ROUTES.adminEmployees} element={<AdminEmployees />} />
            <Route path={ROUTES.adminPayroll} element={<AdminPayroll />} />
            <Route path={ROUTES.adminAttendance} element={<AdminAttendance />} />
            <Route path={ROUTES.adminRequests} element={<AdminRequests />} />
            <Route path={ROUTES.adminDepartments} element={<AdminDepartments />} />
            <Route path={ROUTES.adminReports} element={<AdminReports />} />
          </Route>
        </Route>


        <Route element={<RoleRoute allow={['superuser', 'rrhh']} fallback={ROUTES.payrollMisRecibos} />}>
          <Route element={<DashboardLayout title="Registrar personas" />}>
            <Route path={ROUTES.adminRegistration} element={<AdminRegistration />} />
          </Route>
        </Route>

        {/* Usuarios y asignación de perfiles (Superusuario, Administrador, GerenteRRHH) */}
        <Route element={<RoleRoute allow={['superuser', 'rrhh']} fallback={ROUTES.payrollMisRecibos} />}>
          <Route element={<DashboardLayout title="Usuarios" />}>
            <Route path={ROUTES.adminUsuarios} element={<UsersPage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}


export function AppRouter() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

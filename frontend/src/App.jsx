import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';


import PatientList from './pages/PatientList';
import RegisterPatient from './pages/RegisterPatient';

import PatientDetails from './pages/PatientDetails';

import PharmacyPrescriptions from './pages/PharmacyPrescriptions';
import Inventory from './pages/Inventory';

import Appointments from './pages/Appointments';
import NurseTriage from './pages/NurseTriage';
import InpatientManagement from './pages/InpatientManagement';
import NursingServiceManagement from './pages/NursingServiceManagement';
import LabDashboard from './pages/LabDashboard';
import LabTestManagement from './pages/LabTestManagement';
import ExternalInvestigations from './pages/ExternalInvestigations';
import ExternalRadiology from './pages/ExternalRadiology';
import ExternalPharmacy from './pages/ExternalPharmacy';
import PharmacyPOS from './pages/PharmacyPOS';
import LabPOS from './pages/LabPOS';
import RadiologyPOS from './pages/RadiologyPOS';
import RadiologyDashboard from './pages/RadiologyDashboard';
import RadiologyTestManagement from './pages/RadiologyTestManagement';
import OphthalmologyDashboard from './pages/OphthalmologyDashboard';
import OphthalmologyPOS from './pages/OphthalmologyPOS';
import OphthalmologyTestManagement from './pages/OphthalmologyTestManagement';
import BillingDashboard from './pages/BillingDashboard';
import FrontDeskDashboard from './pages/FrontDeskDashboard';
import InvestigationResults from './pages/InvestigationResults';
import CashierDashboard from './pages/CashierDashboard';

// Admin Pages
import AdminDashboard from './pages/AdminDashboard';
import UserManagement from './pages/UserManagement';
import RevenueReports from './pages/RevenueReports';
import ClinicalReports from './pages/ClinicalReports';
import VisitReport from './pages/VisitReport';
import PatientManagement from './pages/PatientManagement';
import PatientFinancialStatement from './pages/PatientFinancialStatement';
import DepartmentManagement from './pages/DepartmentManagement';
import SpecialityClinicManagement from './pages/SpecialityClinicManagement';
import FrontDeskChargeManagement from './pages/FrontDeskChargeManagement';
import WardManagement from './pages/WardManagement';
import DrugMetadataManagement from './pages/DrugMetadataManagement';
import PharmacyManagement from './pages/PharmacyManagement';
import DrugTransfer from './pages/DrugTransfer';
import Settings from './pages/Settings';
import DrugDisposal from './pages/DrugDisposal';
import HMOManagement from './pages/HMOManagement';
import ClaimsManagement from './pages/ClaimsManagement';
import BankManagement from './pages/BankManagement';
import FamilyFileManagement from './pages/FamilyFileManagement';
import { LanguageProvider } from './context/LanguageContext';

function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <Router>
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/patients" element={<PatientList />} />
            <Route path="/patient/:id" element={<PatientDetails />} />
            <Route path="/register-patient" element={<RegisterPatient />} />
            <Route path="/pharmacy/prescriptions" element={<PharmacyPrescriptions />} />
            <Route path="/pharmacy/inventory" element={<Inventory />} />
            <Route path="/lab" element={<LabDashboard />} />
            <Route path="/lab/manage-tests" element={<LabTestManagement />} />
            <Route path="/lab/external-investigations" element={<ExternalInvestigations />} />
            <Route path="/radiology" element={<RadiologyDashboard />} />
            <Route path="/radiology/manage-tests" element={<RadiologyTestManagement />} />
            <Route path="/radiology/external-investigations" element={<ExternalRadiology />} />
            <Route path="/ophthalmology" element={<OphthalmologyDashboard />} />
            <Route path="/ophthalmology/pos" element={<OphthalmologyPOS />} />
            <Route path="/ophthalmology/manage-tests" element={<OphthalmologyTestManagement />} />
            <Route path="/pharmacy/external-investigations" element={<ExternalPharmacy />} />
            <Route path="/pharmacy/pos" element={<PharmacyPOS />} />
            <Route path="/lab/pos" element={<LabPOS />} />
            <Route path="/radiology/pos" element={<RadiologyPOS />} />
            <Route path="/appointments" element={<Appointments />} />
            <Route path="/hmo-management" element={<HMOManagement />} />
            <Route path="/nurse/triage/:patientId?/:encounterId?" element={<NurseTriage />} />
            <Route path="/nurse/inpatients" element={<InpatientManagement />} />
            <Route path="/nurse/wards" element={<WardManagement />} />
            <Route path="/nurse/services" element={<NursingServiceManagement />} />
            <Route path="/billing" element={<BillingDashboard />} />
            <Route path="/front-desk" element={<FrontDeskDashboard />} />
            <Route path="/front-desk/patients" element={<PatientManagement />} />
            <Route path="/front-desk/family-files" element={<FamilyFileManagement />} />
            <Route path="/front-desk/speciality-clinics" element={<SpecialityClinicManagement />} />
            <Route path="/front-desk/investigation-results" element={<InvestigationResults />} />
            <Route path="/investigation-results" element={<InvestigationResults />} />
            <Route path="/cashier" element={<CashierDashboard />} />

            {/* Admin Routes */}
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/users" element={<UserManagement />} />
            <Route path="/admin/reports" element={<RevenueReports />} />
            <Route path="/admin/clinical-reports" element={<ClinicalReports />} />
            <Route path="/admin/visit-report" element={<VisitReport />} />
            <Route path="/admin/patients" element={<PatientManagement />} />
            <Route path="/admin/departments" element={<DepartmentManagement />} />
            <Route path="/admin/speciality-clinics" element={<SpecialityClinicManagement />} />
            <Route path="/admin/patient-financial-statement" element={<PatientFinancialStatement />} />
            <Route path="/admin/family-files" element={<FamilyFileManagement />} />
            <Route path="/admin/front-desk-charges" element={<FrontDeskChargeManagement />} />
            <Route path="/admin/wards" element={<WardManagement />} />
            <Route path="/admin/drug-metadata" element={<DrugMetadataManagement />} />
            <Route path="/admin/pharmacies" element={<PharmacyManagement />} />
            <Route path="/pharmacy/transfers" element={<DrugTransfer />} />
            <Route path="/pharmacy/disposal" element={<DrugDisposal />} />
            <Route path="/admin/hmo-management" element={<HMOManagement />} />
            <Route path="/admin/claims-management" element={<ClaimsManagement />} />
            <Route path="/admin/bank-management" element={<BankManagement />} />
            <Route path="/admin/settings" element={<Settings />} />

            <Route path="/" element={<Navigate to="/dashboard" />} />
          </Route>

          {/* Fallback for unknown routes */}
          <Route path="*" element={<Navigate to="/dashboard" />} />
        </Routes>
        </Router>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;

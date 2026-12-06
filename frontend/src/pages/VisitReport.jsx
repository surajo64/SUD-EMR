import { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import { AppContext } from '../context/AppContext';
import AuthContext from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import Layout from '../components/Layout';
import LoadingOverlay from '../components/loadingOverlay';
import { FaFileMedicalAlt, FaDownload, FaSearch, FaFilter, FaCalendarAlt, FaUser, FaNotesMedical, FaStethoscope, FaFlask, FaPills, FaHospitalUser, FaChevronDown, FaChevronUp, FaEye } from 'react-icons/fa';
import { toast } from 'react-toastify';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

const VisitReport = () => {
    const [searchTerm, setSearchTerm] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [reportData, setReportData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [expandedVisits, setExpandedVisits] = useState({});
    const { backendUrl } = useContext(AppContext);
    const { user } = useContext(AuthContext);
    const { language, t } = useLanguage();
    const dateLocale = language === 'fr' ? 'fr-FR' : 'en-GB';

    const getStatusLabel = (status) => {
        if (!status) return t('N/A');
        const s = status.toLowerCase();
        const map = {
            pending: t('Pending'),
            completed: t('Completed'),
            in_progress: t('In Progress'),
            'in-progress': t('In Progress'),
            'in progress': t('In Progress'),
            active: t('Active'),
            admitted: t('Admitted'),
            discharged: t('Discharged'),
            cancelled: t('Cancelled'),
            approved: t('Approved'),
            waiting: t('Waiting'),
            open: t('Open'),
            closed: t('Closed'),
        };
        return map[s] || status;
    };

    const getRoleLabel = (role) => {
        if (!role) return '';
        const r = role.toLowerCase();
        const map = {
            doctor: t('Doctor'),
            nurse: t('Nurse'),
            pharmacist: t('Pharmacist'),
            admin: t('Admin'),
            super_admin: t('Super Admin'),
            lab_technician: t('Lab Technician'),
            lab_scientist: t('Lab Scientist'),
            radiologist: t('Radiologist'),
            receptionist: t('Receptionist'),
            cashier: t('Cashier'),
        };
        return map[r] || role;
    };

    useEffect(() => {
        const end = new Date();
        const start = new Date();
        start.setDate(start.getDate() - 7); // Default to last 7 days for visit report (can be large)
        setEndDate(end.toISOString().split('T')[0]);
        setStartDate(start.toISOString().split('T')[0]);
    }, []);

    const fetchReport = async () => {
        setLoading(true);
        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const query = `startDate=${startDate}&endDate=${endDate}&searchTerm=${searchTerm}`;
            const { data } = await axios.get(`${backendUrl}/api/reports/visit-report?${query}`, config);
            setReportData(data);
            setExpandedVisits({});
        } catch (error) {
            console.error(error);
            toast.error(t('Error fetching visit report'));
        } finally {
            setLoading(false);
        }
    };

    const handleSearch = (e) => {
        e.preventDefault();
        fetchReport();
    };

    const toggleVisit = (visitId) => {
        setExpandedVisits(prev => ({
            ...prev,
            [visitId]: !prev[visitId]
        }));
    };

    const exportToExcel = async () => {
        if (!reportData || reportData.length === 0) return;

        let hospitalName = 'MedKare360 EMR';
        try {
            const { data } = await axios.get(`${backendUrl}/api/settings`);
            hospitalName = data.reportHeader;
        } catch (e) {
            console.error('Settings fetch failed', e);
        }

        const worksheetData = reportData.map(v => ({
            [t('Hospital')]: hospitalName,
            [t('Visit Date')]: new Date(v.createdAt).toLocaleString(dateLocale),
            [t('Patient Name')]: v.patient?.name || t('N/A'),
            [t('Patient ID (MRN)')]: v.patient?.mrn || t('N/A'),
            [t('Encounter ID')]: v._id,
            [t('Clinic/Dept')]: v.clinic?.name || v.type || t('N/A'),
            [t('Status')]: getStatusLabel(v.encounterStatus || v.status),
            [t('Doctor')]: v.consultingPhysician?.name ? `${t('Dr.')} ${v.consultingPhysician.name}` : t('N/A'),

            // Vital Signs
            [t('Vitals')]: v.vitalSigns.map(s =>
                language === 'fr'
                    ? `TA : ${s.bloodPressure}, T : ${s.temperature}°C, Pouls : ${s.pulseRate}, FR : ${s.respiratoryRate}, SpO2 : ${s.spo2}%, Poids : ${s.weight}kg, Taille : ${s.height}cm, IMC : ${s.bmi}`
                    : `BP: ${s.bloodPressure}, T: ${s.temperature}C, P: ${s.pulseRate}, R: ${s.respiratoryRate}, SpO2: ${s.spo2}%, W: ${s.weight}kg, H: ${s.height}cm, BMI: ${s.bmi}`
            ).join(' | '),

            // Clinical History
            [t('Presenting Complaints')]: v.presentingComplaints || t('N/A'),
            [t('History of Presenting Complaint')]: v.historyOfPresentingComplaint || t('N/A'),
            [t('System Review')]: v.systemReview || t('N/A'),
            [t('Past Medical History')]: v.pastMedicalSurgicalHistory || t('N/A'),
            [t('Social/Family History')]: v.socialFamilyHistory || t('N/A'),

            // Examination
            [t('Physical Examination')]: (v.type === 'Ophthalmology Visit' || v.encounterType === 'Ophthalmology Visit' || v.vaDistanceUnaidedOD)
                ? (language === 'fr'
                    ? `Examen ophtalmologique : AV OD ${v.vaDistanceUnaidedOD || '-'} / OG ${v.vaDistanceUnaidedOS || '-'}, PIO OD ${v.iopOD || '-'} / OG ${v.iopOS || '-'} (${v.iopMethod || '-'}), Cornée OD ${v.corneaOD || '-'} / OG ${v.corneaOS || '-'}, C/D OD ${v.opticDiscOD || '-'} / OG ${v.opticDiscOS || '-'}`
                    : `Eye Exam: VA OD ${v.vaDistanceUnaidedOD || '-'} / OS ${v.vaDistanceUnaidedOS || '-'}, IOP OD ${v.iopOD || '-'} / OS ${v.iopOS || '-'} (${v.iopMethod || '-'}), Cornea OD ${v.corneaOD || '-'} / OS ${v.corneaOS || '-'}, CDR OD ${v.opticDiscOD || '-'} / OS ${v.opticDiscOS || '-'}`)
                : (language === 'fr'
                    ? `Gén. : ${v.generalAppearance || '-'}, ORL/Tête : ${v.heent || '-'}, Cou : ${v.neck || '-'}, CV : ${v.cvs || '-'}, Resp. : ${v.resp || '-'}, Abd. : ${v.abd || '-'}, Neuro : ${v.neuro || '-'}, App. loco. : ${v.msk || '-'}, Peau : ${v.skin || '-'}`
                    : `Gen: ${v.generalAppearance || '-'}, HEENT: ${v.heent || '-'}, Neck: ${v.neck || '-'}, CVS: ${v.cvs || '-'}, Resp: ${v.resp || '-'}, Abd: ${v.abd || '-'}, Neuro: ${v.neuro || '-'}, MSK: ${v.msk || '-'}, Skin: ${v.skin || '-'}`),

            // Assessment & Plan
            [t('Assessment/Clinical Note')]: v.assessment || t('N/A'),
            [t('Diagnosis')]: (v.diagnosis || []).map(d => `${d.code} - ${d.description} (${d.type})`).join('; '),
            [t('Care Plan')]: v.plan || t('N/A'),

            // Investigations
            [t('Lab Orders')]: (v.labOrders || []).map(l => `${l.testName}: ${l.approvedBy ? (l.result || t('Completed')) : t('Pending Approval')}`).join('; '),
            [t('Radiology Orders')]: (v.radiologyOrders || []).map(r => `${r.scanType}: ${r.report || t('Pending')}`).join('; '),

            // Drugs
            [t('Drugs Prescribed')]: (v.prescriptions || []).flatMap(p => p.medicines.map(m => `${m.name}${m.buyOutside ? (language === 'fr' ? ' (Achat externe)' : ' (Buy Outside)') : ''} (${m.dosage} ${m.frequency} x ${m.duration})`)).join('; '),

            // Ward Rounds
            [t('Ward Round Notes')]: (v.notes || []).map(n => `[${getRoleLabel(n.role)}] ${n.author}: ${n.text}`).join(' | ')
        }));

        const worksheet = XLSX.utils.json_to_sheet(worksheetData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, language === 'fr' ? 'Historique des visites' : 'Visit History Report');

        const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
        const data = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        saveAs(
            data,
            language === 'fr'
                ? `${hospitalName}_Rapport_Visites_${startDate}_au_${endDate}.xlsx`
                : `${hospitalName}_Visit_Report_${startDate}_to_${endDate}.xlsx`
        );
        toast.success(t('Report exported successfully!'));
    };

    if (user?.role !== 'admin' && user?.role !== 'super_admin' && user?.role !== 'readonly_admin' && user?.role !== 'claims_officer' && user?.role !== 'claim_officer') {
        return (
            <Layout>
                <div className="bg-red-50 border border-red-200 p-6 rounded">
                    <h2 className="text-xl font-bold text-red-800">{t('Access Denied')}</h2>
                    <p className="text-red-600">{t('You do not have permission to access visit reports.')}</p>
                </div>
            </Layout>
        );
    }

    return (
        <Layout>
            <div className="space-y-6">
                {/* Header */}
                <div className="bg-gradient-to-r from-emerald-700 to-teal-800 text-white p-6 rounded-lg shadow-lg">
                    <h1 className="text-3xl font-bold mb-2 flex items-center gap-3">
                        <FaHospitalUser /> {t('Visit History Report')}
                    </h1>
                    <p className="text-emerald-100 text-sm">{t('Comprehensive clinical history, examinations, and care records per visit')}</p>
                </div>

                {/* Filters */}
                <div className="bg-white p-6 rounded-lg shadow border-t-4 border-emerald-600">
                    <form onSubmit={handleSearch} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                        <div className="md:col-span-2">
                            <label className="block text-xs font-bold uppercase text-gray-500 mb-1">{t('Search Patient')}</label>
                            <div className="relative">
                                <FaSearch className="absolute left-3 top-3 text-gray-400" />
                                <input
                                    type="text"
                                    className="w-full border p-2 pl-10 rounded focus:ring-2 focus:ring-emerald-500 transition-all outline-none"
                                    placeholder={t('Search by Name, MRN or Encounter ID...')}
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                            </div>
                        </div>
                        <div>
                            <label className="block text-xs font-bold uppercase text-gray-500 mb-1">{t('Start Date')}</label>
                            <div className="relative">
                                <FaCalendarAlt className="absolute left-3 top-3 text-gray-400" />
                                <input
                                    type="date"
                                    className="w-full border p-2 pl-10 rounded focus:ring-2 focus:ring-emerald-500 outline-none"
                                    value={startDate}
                                    onChange={(e) => setStartDate(e.target.value)}
                                />
                            </div>
                        </div>
                        <div>
                            <label className="block text-xs font-bold uppercase text-gray-500 mb-1">{t('End Date')}</label>
                            <div className="relative">
                                <FaCalendarAlt className="absolute left-3 top-3 text-gray-400" />
                                <input
                                    type="date"
                                    className="w-full border p-2 pl-10 rounded focus:ring-2 focus:ring-emerald-500 outline-none"
                                    value={endDate}
                                    onChange={(e) => setEndDate(e.target.value)}
                                />
                            </div>
                        </div>
                        <div className="md:col-span-4 flex justify-end gap-3 mt-2">
                            <button
                                type="submit"
                                className="bg-emerald-600 text-white px-8 py-2 rounded font-bold hover:bg-emerald-700 transition shadow-sm flex items-center gap-2"
                            >
                                <FaFilter /> {t('Generate Report')}
                            </button>
                            <button
                                type="button"
                                onClick={exportToExcel}
                                disabled={!reportData || reportData.length === 0}
                                className="bg-blue-600 text-white px-8 py-2 rounded font-bold hover:bg-blue-700 disabled:bg-gray-400 transition shadow-sm flex items-center gap-2"
                            >
                                <FaDownload /> {t('Export Excel')}
                            </button>
                        </div>
                    </form>
                </div>

                {loading ? (
                    <LoadingOverlay />
                ) : reportData ? (
                    <div className="space-y-4">
                        <div className="flex justify-between items-center bg-emerald-50 p-4 rounded-lg border border-emerald-100">
                            <span className="font-bold text-emerald-800">
                                {language === 'fr'
                                    ? `Affichage de ${reportData.length} ${reportData.length === 1 ? 'dossier de visite' : 'dossiers de visite'}`
                                    : `Showing ${reportData.length} visit records`}
                            </span>
                        </div>

                        {reportData.length > 0 ? (
                            <div className="space-y-4">
                                {reportData.map((visit) => (
                                    <div key={visit._id} className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden transition-all hover:shadow-md">
                                        {/* Visit Header */}
                                        <div
                                            className="p-4 bg-gray-50 flex flex-wrap justify-between items-center cursor-pointer hover:bg-gray-100"
                                            onClick={() => toggleVisit(visit._id)}
                                        >
                                            <div className="flex items-center gap-4">
                                                <div className="bg-emerald-100 text-emerald-700 p-3 rounded-full">
                                                    <FaHospitalUser size={20} />
                                                </div>
                                                <div>
                                                    <h3 className="font-bold text-gray-800 uppercase tracking-tight">{visit.patient?.name}</h3>
                                                    <div className="flex items-center gap-3 text-xs text-gray-500">
                                                        <span className="font-mono">{t('ID')}: {visit.patient?.mrn}</span>
                                                        <span>•</span>
                                                        <span>{new Date(visit.createdAt).toLocaleString(dateLocale)}</span>
                                                        <span>•</span>
                                                        <span className="bg-emerald-600 text-white px-2 py-0.5 rounded-full text-[10px] font-bold uppercase">{getStatusLabel(visit.encounterStatus || visit.status)}</span>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-6">
                                                <div className="text-right hidden sm:block">
                                                    <p className="text-[10px] uppercase font-bold text-gray-400">{t('Doctor')}</p>
                                                    <p className="text-sm font-bold text-gray-700">{visit.consultingPhysician?.name ? `${t('Dr.')} ${visit.consultingPhysician.name}` : t('N/A')}</p>
                                                </div>
                                                {expandedVisits[visit._id] ? <FaChevronUp className="text-gray-400" /> : <FaChevronDown className="text-gray-400" />}
                                            </div>
                                        </div>

                                        {/* Visit Details (Collapsible) */}
                                        {expandedVisits[visit._id] && (
                                            <div className="p-6 border-t animate-slideDown">
                                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

                                                    {/* Left Column: Vitals & History */}
                                                    <div className="space-y-6">
                                                        <section>
                                                            <h4 className="flex items-center gap-2 text-emerald-700 font-bold border-b pb-2 mb-3">
                                                                <FaStethoscope /> {t('Vital Signs')}
                                                            </h4>
                                                            {visit.vitalSigns.length > 0 ? (
                                                                <div className="grid grid-cols-2 gap-2">
                                                                    <div className="bg-emerald-50 p-2 rounded">
                                                                        <p className="text-[10px] text-emerald-600 font-bold uppercase">{t('BP')}</p>
                                                                        <p className="font-bold">{visit.vitalSigns[0].bloodPressure || '-'}</p>
                                                                    </div>
                                                                    <div className="bg-emerald-50 p-2 rounded">
                                                                        <p className="text-[10px] text-emerald-600 font-bold uppercase">{t('Temp')}</p>
                                                                        <p className="font-bold">{visit.vitalSigns[0].temperature || '-'}°C</p>
                                                                    </div>
                                                                    <div className="bg-emerald-50 p-2 rounded">
                                                                        <p className="text-[10px] text-emerald-600 font-bold uppercase">{t('Pulse')}</p>
                                                                        <p className="font-bold">{visit.vitalSigns[0].pulseRate || '-'}</p>
                                                                    </div>
                                                                    <div className="bg-emerald-50 p-2 rounded">
                                                                        <p className="text-[10px] text-emerald-600 font-bold uppercase">{t('BMI')}</p>
                                                                        <p className="font-bold">{visit.vitalSigns[0].bmi || '-'}</p>
                                                                    </div>
                                                                </div>
                                                            ) : <p className="text-sm text-gray-400 italic">{t('No vitals recorded')}</p>}
                                                        </section>

                                                        <section>
                                                            <h4 className="flex items-center gap-2 text-emerald-700 font-bold border-b pb-2 mb-3">
                                                                <FaNotesMedical /> {t('Clinical History')}
                                                            </h4>
                                                            <div className="space-y-3 text-sm">
                                                                <div>
                                                                    <p className="font-bold text-gray-600">{t('Presenting Complaints')}</p>
                                                                    <p className="text-gray-700">{visit.presentingComplaints || t('N/A')}</p>
                                                                </div>
                                                                <div>
                                                                    <p className="font-bold text-gray-600">{t('HPC')}</p>
                                                                    <p className="text-gray-700">{visit.historyOfPresentingComplaint || t('N/A')}</p>
                                                                </div>
                                                                <div>
                                                                    <p className="font-bold text-gray-600">{t('Past Medical History')}</p>
                                                                    <p className="text-gray-700">{visit.pastMedicalSurgicalHistory || t('N/A')}</p>
                                                                </div>
                                                            </div>
                                                        </section>
                                                    </div>

                                                    {/* Middle Column: Examination & Assessment */}
                                                    <div className="space-y-6">
                                                        <section>
                                                            {(visit.type === 'Ophthalmology Visit' || visit.encounterType === 'Ophthalmology Visit' || visit.vaDistanceUnaidedOD) ? (
                                                                <>
                                                                    <h4 className="flex items-center gap-2 text-teal-700 font-bold border-b pb-2 mb-3">
                                                                        <FaEye /> {t('Eye Examination')}
                                                                    </h4>
                                                                    <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                                                                        <div><span className="font-bold text-gray-500">{t('VA (OD / OS):')}</span> {visit.vaDistanceUnaidedOD || '-'} / {visit.vaDistanceUnaidedOS || '-'}</div>
                                                                        <div><span className="font-bold text-gray-500">{t('IOP:')}</span> {visit.iopOD ? `${visit.iopOD} mmHg` : '-'} (OD) / {visit.iopOS ? `${visit.iopOS} mmHg` : '-'} ({language === 'fr' ? 'OG' : 'OS'})</div>
                                                                        <div><span className="font-bold text-gray-500">{t('Cornea (OD/OS):')}</span> {visit.corneaOD || '-'} / {visit.corneaOS || '-'}</div>
                                                                        <div><span className="font-bold text-gray-500">{t('Lens (OD/OS):')}</span> {visit.lensOD || '-'} / {visit.lensOS || '-'}</div>
                                                                        <div><span className="font-bold text-gray-500">{t('Optic Disc / CDR:')}</span> {visit.opticDiscOD || '-'} (OD) / {visit.opticDiscOS || '-'} ({language === 'fr' ? 'OG' : 'OS'})</div>
                                                                        <div><span className="font-bold text-gray-500">{t('Motility:')}</span> {visit.ocularMotility || '-'}</div>
                                                                    </div>
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <h4 className="flex items-center gap-2 text-emerald-700 font-bold border-b pb-2 mb-3">
                                                                        <FaSearch /> {t('Physical Examination')}
                                                                    </h4>
                                                                    <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                                                                        <div><span className="font-bold text-gray-500">{t('General:')}</span> {visit.generalAppearance || '-'}</div>
                                                                        <div><span className="font-bold text-gray-500">{t('CVS:')}</span> {visit.cvs || '-'}</div>
                                                                        <div><span className="font-bold text-gray-500">{t('Resp:')}</span> {visit.resp || '-'}</div>
                                                                        <div><span className="font-bold text-gray-500">{t('Abd:')}</span> {visit.abd || '-'}</div>
                                                                        <div><span className="font-bold text-gray-500">{t('Neuro:')}</span> {visit.neuro || '-'}</div>
                                                                        <div><span className="font-bold text-gray-500">{t('Skin:')}</span> {visit.skin || '-'}</div>
                                                                    </div>
                                                                </>
                                                            )}
                                                        </section>

                                                        <section>
                                                            <h4 className="flex items-center gap-2 text-emerald-700 font-bold border-b pb-2 mb-3">
                                                                <FaNotesMedical /> {t('Assessment & Plan')}
                                                            </h4>
                                                            <div className="space-y-3 text-sm">
                                                                <div className="bg-blue-50 p-3 rounded border border-blue-100">
                                                                    <p className="font-bold text-blue-700">{t('Clinical Note')}</p>
                                                                    <p className="text-gray-700">{visit.assessment || t('N/A')}</p>
                                                                </div>
                                                                <div>
                                                                    <p className="font-bold text-gray-600">{t('Care Plan')}</p>
                                                                    <p className="text-gray-700">{visit.plan || t('N/A')}</p>
                                                                </div>
                                                                <div>
                                                                    <p className="font-bold text-gray-600">{t('Diagnosis')}</p>
                                                                    <div className="flex flex-wrap gap-2 mt-1">
                                                                        {visit.diagnosis && visit.diagnosis.length > 0 ? visit.diagnosis.map((d, i) => (
                                                                            <span key={i} className="bg-red-50 text-red-700 px-2 py-1 rounded text-[10px] font-bold border border-red-100">
                                                                                {d.code} - {d.description}
                                                                            </span>
                                                                        )) : <span className="text-gray-400 italic">{t('No diagnosis recorded')}</span>}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </section>
                                                    </div>

                                                    {/* Right Column: Investigations & Drugs */}
                                                    <div className="space-y-6">
                                                        <section>
                                                            <h4 className="flex items-center gap-2 text-emerald-700 font-bold border-b pb-2 mb-3">
                                                                <FaFlask /> {t('Investigations')}
                                                            </h4>
                                                            <div className="space-y-3">
                                                                <div>
                                                                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{t('Laboratory')}</p>
                                                                    <ul className="text-sm space-y-1 mt-1">
                                                                        {visit.labOrders.map((l, i) => (
                                                                            <li key={i} className="flex justify-between items-start border-l-2 border-emerald-400 pl-2">
                                                                                <span className="font-semibold">{l.testName}</span>
                                                                                <span className={`text-[10px] font-bold px-1.5 rounded ${
                                                                                    l.status === 'completed' 
                                                                                        ? (l.approvedBy ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700') 
                                                                                        : 'bg-yellow-100 text-yellow-700'
                                                                                }`}>
                                                                                    {l.status === 'completed' ? (l.approvedBy ? t('Approved') : t('Pending Approval')) : getStatusLabel(l.status)}
                                                                                </span>
                                                                            </li>
                                                                        ))}
                                                                        {visit.labOrders.length === 0 && <li className="text-gray-400 italic text-xs">{t('No lab tests ordered')}</li>}
                                                                    </ul>
                                                                </div>
                                                                <div>
                                                                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{t('Radiology')}</p>
                                                                    <ul className="text-sm space-y-1 mt-1">
                                                                        {visit.radiologyOrders.map((r, i) => (
                                                                            <li key={i} className="flex justify-between items-start border-l-2 border-indigo-400 pl-2">
                                                                                <span className="font-semibold">{r.scanType}</span>
                                                                                <span className={`text-[10px] font-bold px-1.5 rounded ${r.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                                                                                    {getStatusLabel(r.status)}
                                                                                </span>
                                                                            </li>
                                                                        ))}
                                                                        {visit.radiologyOrders.length === 0 && <li className="text-gray-400 italic text-xs">{t('No radiology scans ordered')}</li>}
                                                                    </ul>
                                                                </div>
                                                            </div>
                                                        </section>

                                                        <section>
                                                            <h4 className="flex items-center gap-2 text-emerald-700 font-bold border-b pb-2 mb-3">
                                                                <FaPills /> {t('Medications')}
                                                            </h4>
                                                            <div className="space-y-2">
                                                                {visit.prescriptions.flatMap(p => p.medicines).map((m, i) => (
                                                                    <div key={i} className="bg-gray-50 p-2 rounded border-l-4 border-emerald-500">
                                                                        <p className="text-sm font-bold text-gray-800">{m.name}</p>
                                                                        <p className="text-xs text-gray-500">{m.dosage} {m.frequency} x {m.duration}</p>
                                                                    </div>
                                                                ))}
                                                                {visit.prescriptions.length === 0 && <p className="text-gray-400 italic text-xs">{t('No drugs prescribed')}</p>}
                                                            </div>
                                                        </section>

                                                        <section>
                                                            <h4 className="flex items-center gap-2 text-emerald-700 font-bold border-b pb-2 mb-3">
                                                                <FaHospitalUser /> {t('Ward Round Notes')}
                                                            </h4>
                                                            <div className="space-y-3 max-h-40 overflow-y-auto pr-2 custom-scrollbar">
                                                                {visit.notes && visit.notes.length > 0 ? visit.notes.map((n, i) => (
                                                                    <div key={i} className="text-xs border-b border-gray-100 pb-2">
                                                                        <div className="flex justify-between items-center mb-1">
                                                                            <span className="font-bold text-gray-600">{n.author} ({getRoleLabel(n.role)})</span>
                                                                            <span className="text-[9px] text-gray-400">{new Date(n.createdAt).toLocaleDateString(dateLocale)}</span>
                                                                        </div>
                                                                        <p className="text-gray-700 italic">{n.text}</p>
                                                                    </div>
                                                                )) : <p className="text-gray-400 italic text-xs">{t('No ward notes recorded')}</p>}
                                                            </div>
                                                        </section>
                                                    </div>

                                                </div>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="p-20 text-center bg-white rounded-lg shadow border-2 border-dashed border-gray-200">
                                <FaFileMedicalAlt className="text-8xl text-gray-100 mx-auto mb-6" />
                                <h2 className="text-2xl font-bold text-gray-300 uppercase tracking-widest">{t('No Records Found')}</h2>
                                <p className="text-gray-400 mt-2">{t('Adjust your filters or search term and try again')}</p>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="bg-white p-24 rounded-lg shadow text-center border-2 border-dashed border-gray-100">
                        <FaHospitalUser className="text-9xl text-emerald-50 mx-auto mb-8 animate-pulse" />
                        <h2 className="text-3xl font-bold text-gray-300 uppercase tracking-tighter">{t('Clinical Intelligence Suite')}</h2>
                        <p className="text-gray-400 mt-4 max-w-md mx-auto">{t('Select a date range and patient parameters to generate a comprehensive visit history report')}</p>
                    </div>
                )}
            </div>

            <style dangerouslySetInnerHTML={{
                __html: `
                .animate-slideDown {
                    animation: slideDown 0.3s ease-out forwards;
                }
                @keyframes slideDown {
                    from { opacity: 0; transform: translateY(-10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .custom-scrollbar::-webkit-scrollbar {
                    width: 4px;
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                    background: #f1f1f1;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background: #10b981;
                    border-radius: 10px;
                }
            ` }} />
        </Layout>
    );
};

export default VisitReport;

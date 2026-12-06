import { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import AuthContext from '../context/AuthContext';
import { AppContext } from '../context/AppContext';
import { useLanguage } from '../context/LanguageContext';
import Layout from '../components/Layout';
import { FaUserMd, FaSearch, FaBed, FaUserInjured, FaHospital } from 'react-icons/fa';
import { toast } from 'react-toastify';
import LoadingOverlay from '../components/loadingOverlay';
import { formatAge } from '../utils/patientUtils';

const InpatientManagement = () => {
    const [loading, setLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [inpatients, setInpatients] = useState([]);
    const [filteredInpatients, setFilteredInpatients] = useState([]);
    const [wards, setWards] = useState([]);
    const [selectedWard, setSelectedWard] = useState('all');

    const { user } = useContext(AuthContext);
    const { backendUrl } = useContext(AppContext);
    const { language, t } = useLanguage();
    const locale = language === 'fr' ? 'fr-FR' : 'en-GB';
    const navigate = useNavigate();

    const formatGender = (gender) => {
        const g = (gender || '').toLowerCase();
        if (g === 'male') return t('Male');
        if (g === 'female') return t('Female');
        if (g === 'other') return t('Other');
        return gender || t('N/A');
    };

    const formatEncounterStatus = (status) => {
        const raw = (status || 'admitted').toLowerCase();
        const map = {
            admitted: t('Admitted'),
            in_ward: t('In Ward'),
            'in ward': t('In Ward'),
            discharged: t('Discharged'),
            pending_admission: t('Pending Admission'),
            under_observation: t('Under Observation'),
            active: t('Active'),
            triaged: t('Triaged'),
            in_consultation: t('In Consultation'),
        };
        return map[raw] || raw.replace(/_/g, ' ');
    };

    useEffect(() => {
        if (user) {
            fetchInpatients();
            fetchWards();
        }
    }, [user]);

    const fetchWards = async () => {
        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/wards`, config);
            setWards(data);
        } catch (error) {
            console.error('Error fetching wards:', error);
        }
    };

    const fetchInpatients = async () => {
        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            // Fetch active inpatient visits
            const { data } = await axios.get(`${backendUrl}/api/visits?type=Inpatient&activeOnly=true`, config);

            const inactiveStatuses = ['discharged', 'cancelled', 'completed'];
            const activeInpatients = (data || []).filter(v => {
                if (!v || !v.patient) return false;
                
                const encStatus = (v.encounterStatus || '').toLowerCase();
                if (inactiveStatuses.includes(encStatus)) return false;
                
                const statusStr = (v.status || '').toLowerCase();
                if (['discharged', 'completed'].includes(statusStr)) return false;
                
                if (v.isActive === false) return false;
                if (v.dischargeDate) return false;

                // Only include admitted patients with a ward and bed assigned
                if (!v.ward) return false;
                if (!v.bed || v.bed === 'N/A' || String(v.bed).trim() === '') return false;

                return true;
            });

            // Sort by admission date or created date (latest first)
            activeInpatients.sort((a, b) => new Date(b.admissionDate || b.createdAt) - new Date(a.admissionDate || a.createdAt));

            // Deduplicate to show only the latest active admission for each unique patient
            const uniqueMap = new Map();
            activeInpatients.forEach(visit => {
                const patientId = (visit.patient._id || visit.patient).toString();
                if (!uniqueMap.has(patientId)) {
                    uniqueMap.set(patientId, visit);
                }
            });
            const uniqueActiveInpatients = Array.from(uniqueMap.values());

            setInpatients(uniqueActiveInpatients);

            // Apply active filters
            let filtered = uniqueActiveInpatients;
            if (selectedWard && selectedWard !== 'all') {
                filtered = filtered.filter(visit => visit.ward?._id === selectedWard || visit.ward === selectedWard);
            }
            if (searchTerm) {
                const lowerTerm = searchTerm.toLowerCase();
                filtered = filtered.filter(visit =>
                    (visit.patient?.name && visit.patient.name.toLowerCase().includes(lowerTerm)) ||
                    (visit.patient?.mrn && visit.patient.mrn.toLowerCase().includes(lowerTerm)) ||
                    (visit.ward?.name && visit.ward.name.toLowerCase().includes(lowerTerm))
                );
            }
            setFilteredInpatients(filtered);
        } catch (error) {
            console.error('Error fetching inpatients:', error);
            toast.error(t('Error fetching inpatient list'));
        } finally {
            setLoading(false);
        }
    };

    const applyFilters = (term, wardId) => {
        let filtered = inpatients;

        if (wardId && wardId !== 'all') {
            filtered = filtered.filter(visit => visit.ward?._id === wardId || visit.ward === wardId);
        }

        if (term) {
            const lowerTerm = term.toLowerCase();
            filtered = filtered.filter(visit =>
                (visit.patient?.name && visit.patient.name.toLowerCase().includes(lowerTerm)) ||
                (visit.patient?.mrn && visit.patient.mrn.toLowerCase().includes(lowerTerm)) ||
                (visit.ward?.name && visit.ward.name.toLowerCase().includes(lowerTerm))
            );
        }

        setFilteredInpatients(filtered);
    };

    const handleSearch = (e) => {
        const term = e.target.value;
        setSearchTerm(term);
        applyFilters(term, selectedWard);
    };

    const handleWardFilter = (e) => {
        const wardId = e.target.value;
        setSelectedWard(wardId);
        applyFilters(searchTerm, wardId);
    };

    const handleSelectPatient = (visit) => {
        if (user.role === 'doctor') {
            // Navigate to patient details for doctors
            navigate(`/patient/${visit.patient._id}`);
        } else {
            // Navigate to triage page for nurses
            navigate(`/nurse/triage/${visit.patient._id}/${visit._id}`);
        }
    };

    return (
        <Layout>
            {loading && <LoadingOverlay />}

            <div className="mb-6 flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                        <FaBed className="text-green-600" /> {t('Inpatient Management')}
                    </h2>
                    <p className="text-gray-600">{t('View and manage currently admitted patients')}</p>
                </div>
                <div className="bg-green-100 text-green-800 px-4 py-2 rounded-full font-bold flex items-center gap-2">
                    <FaUserInjured /> {language === 'fr' ? `${filteredInpatients.length} patient${filteredInpatients.length > 1 ? 's' : ''} hospitalisé${filteredInpatients.length > 1 ? 's' : ''}` : `${filteredInpatients.length} Admitted Patients`}
                </div>
            </div>

            {/* Filters */}
            <div className="bg-white p-4 rounded shadow mb-6 flex flex-col md:flex-row gap-4">
                <div className="flex-1 relative">
                    <FaSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                    <input
                        type="text"
                        placeholder={t('Search by Name or MRN...')}
                        className="w-full border p-3 pl-10 rounded-lg focus:ring-2 focus:ring-green-500 outline-none transition"
                        value={searchTerm}
                        onChange={handleSearch}
                    />
                </div>
                <div className="md:w-64">
                    <select
                        className="w-full border p-3 rounded-lg focus:ring-2 focus:ring-green-500 outline-none transition bg-white"
                        value={selectedWard}
                        onChange={handleWardFilter}
                    >
                        <option value="all">{t('All Wards')}</option>
                        {wards.map(ward => (
                            <option key={ward._id} value={ward._id}>{ward.name}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Inpatient List */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredInpatients.length === 0 ? (
                    <div className="col-span-full bg-gray-50 border-2 border-dashed border-gray-200 p-12 rounded-xl text-center">
                        <FaHospital className="text-6xl text-gray-300 mx-auto mb-4" />
                        <p className="text-gray-500 text-xl font-medium">{t('No inpatients found matching your search.')}</p>
                        <button
                            onClick={fetchInpatients}
                            className="mt-4 text-green-600 font-bold hover:underline"
                        >
                            {t('Refresh List')}
                        </button>
                    </div>
                ) : (
                    filteredInpatients.map((visit) => (
                        <div
                            key={visit._id}
                            onClick={() => handleSelectPatient(visit)}
                            className="bg-white rounded-xl shadow-md overflow-hidden hover:shadow-lg transition cursor-pointer border border-transparent hover:border-green-200"
                        >
                            <div className="bg-green-600 p-4 text-white">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <h3 className="font-bold text-lg truncate">{visit.patient.name}</h3>
                                        <p className="text-green-100 text-xs uppercase tracking-wider font-semibold">
                                            {t('MRN')}: {visit.patient.mrn || t('N/A')}
                                        </p>
                                    </div>
                                    <div className="bg-white/20 px-2 py-1 rounded text-xs">
                                        {formatGender(visit.patient.gender)} | {formatAge(visit.patient.age, language)}
                                    </div>
                                </div>
                            </div>
                            <div className="p-4 space-y-3">
                                <div className="flex items-center gap-3 text-gray-700">
                                    <div className="w-8 h-8 bg-green-50 rounded-full flex items-center justify-center text-green-600">
                                        <FaHospital size={14} />
                                    </div>
                                    <div>
                                        <p className="text-xs text-gray-500 uppercase font-bold">{t('Ward / Bed')}</p>
                                        <p className="font-semibold text-sm">
                                            {visit.ward?.name || t('Unassigned')} - {t('Bed')} {visit.bed || t('N/A')}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3 text-gray-700">
                                    <div className="w-8 h-8 bg-blue-50 rounded-full flex items-center justify-center text-blue-600">
                                        <FaUserMd size={14} />
                                    </div>
                                    <div>
                                        <p className="text-xs text-gray-500 uppercase font-bold">{t('Consulting Doctor')}</p>
                                        <p className="font-semibold text-sm">
                                            {visit.consultingPhysician?.name ? ` ${visit.consultingPhysician.name}` : t('Not assigned')}
                                        </p>
                                    </div>
                                </div>
                                <div className="pt-3 border-t border-gray-50 flex justify-between items-center text-xs text-gray-500">
                                    <span>
                                        {language === 'fr'
                                            ? `Admis le : ${new Date(visit.admissionDate || visit.createdAt).toLocaleDateString(locale)}`
                                            : `Admitted: ${new Date(visit.admissionDate || visit.createdAt).toLocaleDateString(locale)}`}
                                    </span>
                                    <span className={`px-2 py-1 rounded font-bold uppercase ${visit.encounterStatus === 'in_ward' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'}`}>
                                        {formatEncounterStatus(visit.encounterStatus)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </Layout>
    );
};

export default InpatientManagement;

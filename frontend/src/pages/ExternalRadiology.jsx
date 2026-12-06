import { useState, useContext, useEffect } from 'react';
import axios from 'axios';
import { AppContext } from '../context/AppContext';
import AuthContext from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import Layout from '../components/Layout';
import { FaSearch, FaXRay, FaPlus } from 'react-icons/fa';
import { toast } from 'react-toastify';
import { useNavigate } from 'react-router-dom';

const ExternalRadiology = () => {
    const { backendUrl } = useContext(AppContext);
    const { language, t } = useLanguage();
    const [searchTerm, setSearchTerm] = useState('');
    const { user } = useContext(AuthContext);
    const navigate = useNavigate();
    const [encounters, setEncounters] = useState([]);
    const [loading, setLoading] = useState(false);
    const [allEncounters, setAllEncounters] = useState([]); // All pending encounters
    const [isSearching, setIsSearching] = useState(false);

    // Fetch all pending encounters on mount
    const fetchAllEncounters = async () => {
        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            
            // Fetch both new and legacy external investigation types
            const [newRes, legacyRes] = await Promise.all([
                axios.get(`${backendUrl}/api/visits?type=External Lab/Radiology&encounterStatus=awaiting_services`, config),
                axios.get(`${backendUrl}/api/visits?type=External Investigation&encounterStatus=awaiting_services`, config)
            ]);
            
            // Re-filter to ensure strict type matching
            const combined = [...newRes.data, ...legacyRes.data].filter(v => 
                v.type === 'External Lab/Radiology' || v.type === 'External Investigation'
            );
            
            // Sort by date (latest first)
            const sorted = combined.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
                .map(v => ({ ...v, patientInfo: v.patient }));
            
            setAllEncounters(sorted);
            setEncounters(sorted);
        } catch (error) {
            console.error(error);
            toast.error(t('Error fetching encounters'));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAllEncounters();
    }, []);

    const searchEncounters = async () => {
        if (!searchTerm.trim()) {
            setEncounters(allEncounters);
            setIsSearching(false);
            return;
        }

        setIsSearching(true);

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };

            // Search for all matching patients
            const { data: patients } = await axios.get(
                `${backendUrl}/api/patients?search=${searchTerm}`,
                config
            );

            if (patients.length === 0) {
                toast.info(t('No patients found'));
                setEncounters([]);
                return;
            }

            // Get encounters for all matching patients to find relevant ones
            let allExternalEncounters = [];

            for (const patient of patients) {
                const { data: visits } = await axios.get(
                    `${backendUrl}/api/visits/patient/${patient._id}`,
                    config
                );

                const patientExternalEnc = visits
                    .filter(v => v.type === 'External Lab/Radiology' || v.type === 'External Investigation')
                    .map(enc => ({
                        ...enc,
                        patientInfo: patient
                    }));
                
                allExternalEncounters = [...allExternalEncounters, ...patientExternalEnc];
            }

            // Sort by date (latest first)
            allExternalEncounters.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            setEncounters(allExternalEncounters);

            if (allExternalEncounters.length === 0) {
                const names = patients.map(p => p.name).join(', ');
                toast.info(
                    language === 'fr'
                        ? `Aucune consultation de laboratoire / radiologie externe trouvée pour : ${names}`
                        : `No External Lab/Radiology encounters found for: ${names}`
                );
            } else {
                toast.success(
                    language === 'fr'
                        ? `${allExternalEncounters.length} consultation(s) de laboratoire / radiologie externe trouvée(s)`
                        : `Found ${allExternalEncounters.length} External Lab/Radiology encounter(s)`
                );
            }
        } catch (error) {
            console.error(error);
            toast.error(t('Error searching encounters'));
        } finally {
            setLoading(false);
        }
    };

    const handleViewEncounter = (encounter) => {
        navigate(`/patient/${encounter.patientInfo._id}`, {
            state: { selectedEncounterId: encounter._id }
        });
    };

    const formatEncounterType = (type) => {
        if (type === 'External Lab/Radiology') return t('External Lab/Radiology');
        if (type === 'External Investigation') return t('External Investigation');
        return type;
    };

    const formatEncounterStatus = (status) => {
        switch (status) {
            case 'awaiting_services': return t('Awaiting Services');
            case 'in_progress': return t('In Progress');
            case 'completed': return t('Completed');
            case 'pending': return t('Pending');
            case 'cancelled': return t('Cancelled');
            case 'checked_in': return t('Checked In');
            case 'triaged': return t('Triaged');
            case 'in_consultation': return t('In Consultation');
            case 'admitted': return t('Admitted');
            case 'discharged': return t('Discharged');
            default: return status?.replace(/_/g, ' ');
        }
    };

    return (
        <Layout>
            <div className="mb-6">
                <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                    <FaXRay className="text-indigo-600" /> {t('External Radiology')}
                </h2>
                <p className="text-gray-600 text-sm mt-1">
                    {t('Search for patients with External Lab/Radiology encounters to order radiology scans')}
                </p>
            </div>

            {/* Search Section */}
            <div className="bg-white p-6 rounded shadow mb-6">
                <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                    <FaSearch /> {t('Search Patient')}
                </h3>
                <div className="flex gap-2">
                    <input
                        type="text"
                        placeholder={t('Enter Patient Name or MRN...')}
                        className="flex-1 border p-3 rounded"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && searchEncounters()}
                    />
                    <button
                        onClick={searchEncounters}
                        disabled={loading}
                        className="bg-blue-600 text-white px-8 py-3 rounded hover:bg-blue-700 disabled:bg-gray-400 font-semibold"
                    >
                        {loading ? t('Searching...') : t('Search')}
                    </button>
                </div>
            </div>

            {/* Results Section */}
            {encounters.length > 0 && (
                <div className="bg-white p-6 rounded shadow">
                    <h3 className="text-xl font-bold mb-4">
                        {isSearching
                            ? (language === 'fr'
                                ? `Résultats de recherche (${encounters.length})`
                                : `Search Results (${encounters.length})`)
                            : (language === 'fr'
                                ? `Toutes les consultations externes labo/radiologie en attente (${encounters.length})`
                                : `All Pending External Lab/Radiology Encounters (${encounters.length})`)}
                    </h3>
                    <div className="space-y-3">
                        {encounters.map(encounter => (
                            <div
                                key={encounter._id}
                                className="border border-indigo-200 p-4 rounded hover:bg-indigo-50 transition"
                            >
                                <div className="flex justify-between items-start">
                                    <div className="flex-1">
                                        <div className="flex items-center gap-3 mb-2">
                                            <h4 className="font-bold text-lg text-gray-800">
                                                {encounter.patientInfo.name}
                                            </h4>
                                            <span className="text-sm text-gray-600">
                                                {t('MRN')}: {encounter.patientInfo.mrn}
                                            </span>
                                        </div>

                                        <div className="grid grid-cols-2 gap-4 text-sm text-gray-600">
                                            <div>
                                                <p><strong>{t('Encounter Type')}:</strong> {formatEncounterType(encounter.type)}</p>
                                                <p><strong>{t('Date')}:</strong> {new Date(encounter.createdAt).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-GB')}</p>
                                            </div>
                                            <div>
                                                <p><strong>{t('Status')}:</strong>
                                                    <span className={`ml-2 px-2 py-1 rounded text-xs ${encounter.encounterStatus === 'completed' ? 'bg-green-100 text-green-800' :
                                                        encounter.encounterStatus === 'in_progress' ? 'bg-blue-100 text-blue-800' :
                                                            'bg-yellow-100 text-yellow-800'
                                                        }`}>
                                                        {formatEncounterStatus(encounter.encounterStatus)?.toUpperCase()}
                                                    </span>
                                                </p>
                                                <p><strong>{t('Payment')}:</strong>
                                                    <span className={`ml-2 px-2 py-1 rounded text-xs ${encounter.paymentValidated ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                                                        }`}>
                                                        {encounter.paymentValidated ? t('Validated') : t('Pending')}
                                                    </span>
                                                </p>
                                            </div>
                                        </div>

                                        {encounter.chiefComplaint && (
                                            <p className="text-sm text-gray-600 mt-2">
                                                <strong>{t('Chief Complaint')}:</strong> {encounter.chiefComplaint}
                                            </p>
                                        )}
                                    </div>

                                    <button
                                        onClick={() => handleViewEncounter(encounter)}
                                        className="bg-indigo-600 text-white px-4 py-2 rounded hover:bg-indigo-700 flex items-center gap-2 ml-4"
                                    >
                                        <FaPlus /> {t('Order Radiology')}
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Empty State */}
            {!loading && encounters.length === 0 && searchTerm && (
                <div className="bg-white p-12 rounded shadow text-center">
                    <FaSearch className="text-gray-400 text-5xl mx-auto mb-4" />
                    <p className="text-gray-600 text-lg">{t('No External Lab/Radiology encounters found')}</p>
                    <p className="text-gray-500 text-sm mt-2">
                        {t('Try searching with a different patient name or MRN')}
                    </p>
                </div>
            )}
        </Layout>
    );
};

export default ExternalRadiology;

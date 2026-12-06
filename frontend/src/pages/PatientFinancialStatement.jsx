import { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import AuthContext from '../context/AuthContext';
import { AppContext } from '../context/AppContext';
import { useLanguage } from '../context/LanguageContext';
import Layout from '../components/Layout';
import { FaDollarSign, FaFileInvoiceDollar, FaSearch, FaUser, FaTrash, FaCalendarAlt, FaHistory, FaCheckCircle, FaExclamationCircle, FaUndo } from 'react-icons/fa';
import { toast } from 'react-toastify';
import LoadingOverlay from '../components/loadingOverlay';

const PatientFinancialStatement = () => {
    const [loading, setLoading] = useState(false);
    const [patients, setPatients] = useState([]);
    const [selectedPatient, setSelectedPatient] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [charges, setCharges] = useState([]);
    const [selectedChargeIds, setSelectedChargeIds] = useState([]);
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [showPatientSearch, setShowPatientSearch] = useState(false);

    const { user } = useContext(AuthContext);
    const { backendUrl } = useContext(AppContext);
    const { language, t } = useLanguage();
    const locale = language === 'fr' ? 'fr-FR' : 'en-GB';

    const formatGender = (gender) => {
        const g = (gender || '').toLowerCase();
        if (g === 'male') return t('Male');
        if (g === 'female') return t('Female');
        if (g === 'other') return t('Other');
        return gender || t('N/A');
    };

    const formatProvider = (provider) => {
        const p = (provider || '').toLowerCase();
        if (p === 'standard') return t('Standard');
        if (p === 'hmo') return t('HMO');
        if (p === 'retainership') return t('Retainership');
        if (p === 'nhia') return 'NHIA';
        if (p === 'kschma') return 'KSCHMA';
        if (p === 'private') return t('Private');
        if (p === 'corporate') return t('Corporate');
        if (p === 'family') return t('Family');
        if (p === 'cash' || p === 'self-pay' || p === 'self') return t('Self-Pay');
        return provider || t('Standard');
    };

    const formatChargeType = (type) => {
        const raw = type || 'Service';
        const key = raw.toLowerCase();
        const map = {
            service: t('Service'),
            consultation: t('Consultation'),
            lab: t('Lab'),
            laboratory: t('Laboratory'),
            radiology: t('Radiology'),
            pharmacy: t('Pharmacy'),
            drug: t('Drug'),
            drugs: t('Drugs'),
            medication: t('Medication'),
            nursing: t('Nursing'),
            nurse: t('Nursing'),
            ward: t('Ward'),
            bed: t('Bed'),
            admission: t('Admission'),
            procedure: t('Procedure'),
            surgery: t('Surgery'),
            registration: t('Registration'),
            'front desk': t('Front Desk'),
            consumable: t('Consumable'),
            consumables: t('Consumables'),
            other: t('Other'),
        };
        return map[key] || raw;
    };

    const formatChargeStatus = (status) => {
        const s = (status || '').toLowerCase();
        if (s === 'paid') return t('Paid');
        if (s === 'pending') return t('Pending');
        if (s === 'cancelled' || s === 'canceled') return t('Cancelled');
        if (s === 'refunded') return t('Refunded');
        if (s === 'reversed') return t('Reversed');
        if (s === 'waived') return t('Waived');
        if (s === 'unpaid') return t('Unpaid');
        if (s === 'partial') return t('Partial');
        return status || t('N/A');
    };

    useEffect(() => {
        fetchPatients();
    }, []);

    const fetchPatients = async () => {
        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/patients`, config);
            setPatients(data);
        } catch (error) {
            console.error(error);
            toast.error(t('Error fetching patients'));
        } finally {
            setLoading(false);
        }
    };

    const fetchPatientStatement = async (patientId) => {
        if (!patientId) return;
        try {
            setLoading(true);
            setSelectedChargeIds([]);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            let url = `${backendUrl}/api/encounter-charges/patient/${patientId}`;
            
            const params = [];
            if (startDate) params.push(`startDate=${startDate}`);
            if (endDate) params.push(`endDate=${endDate}`);
            
            if (params.length > 0) {
                url += `?${params.join('&')}`;
            }

            const { data } = await axios.get(url, config);
            setCharges(data);
        } catch (error) {
            console.error(error);
            toast.error(t('Error fetching patient statement'));
        } finally {
            setLoading(false);
        }
    };

    const handlePatientSelect = (patient) => {
        setSelectedPatient(patient);
        setShowPatientSearch(false);
        setSelectedChargeIds([]);
        fetchPatientStatement(patient._id);
    };

    const handleSelectAll = (e) => {
        if (e.target.checked) {
            setSelectedChargeIds(charges.map(c => c._id));
        } else {
            setSelectedChargeIds([]);
        }
    };

    const handleSelectCharge = (chargeId) => {
        if (selectedChargeIds.includes(chargeId)) {
            setSelectedChargeIds(selectedChargeIds.filter(id => id !== chargeId));
        } else {
            setSelectedChargeIds([...selectedChargeIds, chargeId]);
        }
    };

    const handleDeleteCharge = async (charge) => {
        const isPaid = charge.status === 'paid';
        const amountFormatted = charge.totalAmount.toLocaleString(locale);
        const confirmMsg = isPaid
            ? (language === 'fr'
                ? `Êtes-vous sûr de vouloir rembourser ce frais payé (₦${amountFormatted}) et le supprimer du grand livre du patient ?\n\nLe montant sera remboursé sur le solde de dépôt du patient, le stock sera restauré le cas échéant et le frais sera supprimé.`
                : `Are you sure you want to refund this paid charge (₦${amountFormatted}) and delete it from the patient ledger?\n\nThe money will be refunded to the patient's deposit balance, inventory restored if applicable, and the charge will be removed.`)
            : t('Are you sure you want to delete this pending charge? This action cannot be undone.');

        if (!window.confirm(confirmMsg)) {
            return;
        }

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.delete(`${backendUrl}/api/encounter-charges/${charge._id}`, config);
            toast.success(data.message || t('Charge deleted successfully'));
            setSelectedChargeIds(prev => prev.filter(id => id !== charge._id));
            fetchPatientStatement(selectedPatient._id);
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || t('Error deleting charge'));
        } finally {
            setLoading(false);
        }
    };

    const handleReverseSelectedCharges = async () => {
        if (selectedChargeIds.length === 0) return;

        const selectedCharges = charges.filter(c => selectedChargeIds.includes(c._id));
        const selectedTotal = selectedCharges.reduce((sum, c) => sum + c.totalAmount, 0);
        const paidCount = selectedCharges.filter(c => c.status === 'paid').length;
        const paidTotal = selectedCharges.filter(c => c.status === 'paid').reduce((sum, c) => sum + c.totalAmount, 0);

        const selectedTotalFormatted = selectedTotal.toLocaleString(locale);
        const paidTotalFormatted = paidTotal.toLocaleString(locale);
        const confirmMsg = language === 'fr'
            ? `Êtes-vous sûr de vouloir annuler et supprimer ${selectedChargeIds.length} frais sélectionné(s) ?\n\n` +
              `• Montant total : ₦${selectedTotalFormatted}\n` +
              `• Frais payés (${paidCount}) : ₦${paidTotalFormatted} seront remboursés sur le solde de dépôt du patient.\n` +
              `• Le stock d’inventaire sera restauré pour tous les médicaments.\n` +
              `• Les frais sélectionnés seront définitivement supprimés du grand livre.`
            : `Are you sure you want to reverse & delete ${selectedChargeIds.length} selected charge(s)?\n\n` +
              `• Total Amount: ₦${selectedTotalFormatted}\n` +
              `• Paid Charges (${paidCount}): ₦${paidTotalFormatted} will be refunded to patient deposit balance.\n` +
              `• Inventory stock will be restored for any drug items.\n` +
              `• The selected charges will be permanently removed from the ledger.`;

        if (!window.confirm(confirmMsg)) {
            return;
        }

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.post(`${backendUrl}/api/encounter-charges/reverse-selected`, { chargeIds: selectedChargeIds }, config);
            toast.success(data.message || t('Selected charges reversed & deleted successfully'));
            setSelectedChargeIds([]);
            fetchPatientStatement(selectedPatient._id);
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || t('Error reversing selected charges'));
        } finally {
            setLoading(false);
        }
    };

    const handleReverseAllPatientCharges = async () => {
        if (!selectedPatient) return;

        const totalPaidFormatted = totalPaid.toLocaleString(locale);
        const confirmMsg = language === 'fr'
            ? `Êtes-vous sûr de vouloir annuler tous les frais pour ${selectedPatient.name} ?\n\nCela remboursera ₦${totalPaidFormatted} sur le solde de dépôt du patient, restaurera le stock le cas échéant et supprimera l’ensemble des ${charges.length} frais du grand livre.`
            : `Are you sure you want to reverse all charges for ${selectedPatient.name}?\n\nThis will refund ₦${totalPaidFormatted} to the patient's deposit balance, restore inventory if applicable, and delete all ${charges.length} charges from the ledger.`;

        if (!window.confirm(confirmMsg)) {
            return;
        }

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.post(`${backendUrl}/api/encounter-charges/patient/${selectedPatient._id}/reverse-all`, {}, config);
            toast.success(data.message || t('Patient ledger reversed successfully'));
            setSelectedChargeIds([]);
            fetchPatientStatement(selectedPatient._id);
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || t('Error reversing patient ledger'));
        } finally {
            setLoading(false);
        }
    };

    const filteredPatients = patients.filter(p => 
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
        p.mrn.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const totalBilled = charges.reduce((sum, c) => sum + c.totalAmount, 0);
    const totalPaid = charges.filter(c => c.status === 'paid').reduce((sum, c) => sum + c.totalAmount, 0);
    const totalPending = charges.filter(c => c.status === 'pending').reduce((sum, c) => sum + c.totalAmount, 0);

    const selectedTotal = charges.filter(c => selectedChargeIds.includes(c._id)).reduce((sum, c) => sum + c.totalAmount, 0);

    const isAdmin = user.role === 'admin' || user.role === 'super_admin';

    return (
        <Layout>
            {loading && <LoadingOverlay />}
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                    <FaFileInvoiceDollar className="text-green-600" /> {t('Patient Financial Statement')}
                </h2>
                <div className="flex gap-2 items-center">
                    {isAdmin && selectedChargeIds.length > 0 && (
                        <button
                            onClick={handleReverseSelectedCharges}
                            className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-all shadow-md font-bold text-sm"
                            title={t('Reverse and delete selected charges')}
                        >
                            <FaUndo /> {language === 'fr' ? `Annuler la sélection (${selectedChargeIds.length})` : `Reverse Selected (${selectedChargeIds.length})`}
                        </button>
                    )}
                    {isAdmin && selectedPatient && charges.length > 0 && (
                        <button
                            onClick={handleReverseAllPatientCharges}
                            className="bg-gray-800 text-white px-4 py-2 rounded-lg hover:bg-gray-900 flex items-center gap-2 transition-all shadow-sm font-semibold text-sm"
                            title={t('Reverse all charges for this patient and refund collected money')}
                        >
                            <FaUndo /> {t('Reverse Entire Ledger')}
                        </button>
                    )}
                    <button
                        onClick={() => setShowPatientSearch(true)}
                        className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 flex items-center gap-2 transition-colors font-semibold text-sm"
                    >
                        <FaSearch /> {selectedPatient ? t('Change Patient') : t('Select Patient')}
                    </button>
                </div>
            </div>

            {selectedPatient && (
                <div className="bg-white p-6 rounded-lg shadow-md mb-6 border-t-4 border-green-600">
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                        <div className="flex items-center gap-4">
                            <div className="bg-green-100 p-4 rounded-full">
                                <FaUser className="text-green-600 text-2xl" />
                            </div>
                            <div>
                                <h3 className="text-xl font-bold text-gray-900">{selectedPatient.name}</h3>
                                <p className="text-sm text-gray-500">{t('MRN')}: <span className="font-mono font-bold text-gray-700">{selectedPatient.mrn}</span></p>
                                <p className="text-xs text-gray-400 capitalize">
                                    {formatGender(selectedPatient.gender)} | {language === 'fr' ? `Prestataire : ${formatProvider(selectedPatient.provider)}` : `${formatProvider(selectedPatient.provider)} Provider`}
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-4 items-end">
                            <div className="flex flex-col gap-1">
                                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('Start Date')}</label>
                                <input 
                                    type="date" 
                                    className="border rounded p-2 text-sm focus:ring-2 focus:ring-green-500 outline-none"
                                    value={startDate}
                                    onChange={(e) => setStartDate(e.target.value)}
                                />
                            </div>
                            <div className="flex flex-col gap-1">
                                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('End Date')}</label>
                                <input 
                                    type="date" 
                                    className="border rounded p-2 text-sm focus:ring-2 focus:ring-green-500 outline-none"
                                    value={endDate}
                                    onChange={(e) => setEndDate(e.target.value)}
                                />
                            </div>
                            <button 
                                onClick={() => fetchPatientStatement(selectedPatient._id)}
                                className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 flex items-center gap-2 transition-all shadow-sm"
                            >
                                <FaSearch /> {t('Filter')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {selectedPatient ? (
                <>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex flex-col items-center justify-center text-center group hover:shadow-md transition-shadow">
                            <div className="bg-blue-50 p-3 rounded-lg mb-3 group-hover:bg-blue-100 transition-colors">
                                <FaDollarSign className="text-blue-600 text-xl" />
                            </div>
                            <p className="text-sm text-gray-500 font-medium mb-1">{t('Total Billed')}</p>
                            <h4 className="text-2xl font-bold text-gray-900">₦{totalBilled.toLocaleString(locale)}</h4>
                        </div>
                        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex flex-col items-center justify-center text-center group hover:shadow-md transition-shadow">
                            <div className="bg-green-50 p-3 rounded-lg mb-3 group-hover:bg-green-100 transition-colors">
                                <FaCheckCircle className="text-green-600 text-xl" />
                            </div>
                            <p className="text-sm text-gray-500 font-medium mb-1">{t('Total Paid')}</p>
                            <h4 className="text-2xl font-bold text-green-600">₦{totalPaid.toLocaleString(locale)}</h4>
                        </div>
                        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex flex-col items-center justify-center text-center group hover:shadow-md transition-shadow">
                            <div className="bg-yellow-50 p-3 rounded-lg mb-3 group-hover:bg-yellow-100 transition-colors">
                                <FaExclamationCircle className="text-yellow-600 text-xl" />
                            </div>
                            <p className="text-sm text-gray-500 font-medium mb-1">{t('Pending Amount')}</p>
                            <h4 className="text-2xl font-bold text-yellow-600">₦{totalPending.toLocaleString(locale)}</h4>
                        </div>
                    </div>

                    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/50 flex justify-between items-center flex-wrap gap-2">
                            <div className="flex items-center gap-4">
                                <h3 className="font-bold text-gray-800 flex items-center gap-2">
                                    <FaHistory className="text-blue-500" /> {t('Transaction History')}
                                </h3>
                                {isAdmin && selectedChargeIds.length > 0 && (
                                    <div className="flex items-center gap-2 bg-red-50 text-red-700 border border-red-200 px-3 py-1 rounded-full text-xs font-semibold">
                                        <span>
                                            {language === 'fr' ? (
                                                <>Sélectionnés : <strong>{selectedChargeIds.length}</strong> (₦{selectedTotal.toLocaleString(locale)})</>
                                            ) : (
                                                <>Selected: <strong>{selectedChargeIds.length}</strong> (₦{selectedTotal.toLocaleString(locale)})</>
                                            )}
                                        </span>
                                        <button 
                                            onClick={() => setSelectedChargeIds([])}
                                            className="ml-1 text-red-500 hover:text-red-800 underline text-[10px]"
                                        >
                                            {t('Clear')}
                                        </button>
                                    </div>
                                )}
                            </div>
                            <span className="text-xs font-bold text-gray-400 uppercase tracking-widest bg-white px-2 py-1 rounded border">
                                {language === 'fr' ? `${charges.length} ${charges.length === 1 ? 'entrée' : 'entrées'}` : `${charges.length} Entries`}
                            </span>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead className="bg-gray-50 text-gray-600 text-xs uppercase font-bold">
                                    <tr>
                                        {isAdmin && (
                                            <th className="px-4 py-3 text-center w-10">
                                                <input 
                                                    type="checkbox" 
                                                    checked={charges.length > 0 && selectedChargeIds.length === charges.length}
                                                    onChange={handleSelectAll}
                                                    className="rounded text-green-600 focus:ring-green-500 w-4 h-4 cursor-pointer"
                                                    title={t('Select All Charges')}
                                                />
                                            </th>
                                        )}
                                        <th className="px-6 py-3 tracking-wider">{t('Date')}</th>
                                        <th className="px-6 py-3 tracking-wider">{t('Service/Item')}</th>
                                        <th className="px-6 py-3 tracking-wider">{t('Type')}</th>
                                        <th className="px-6 py-3 tracking-wider">{t('Qty')}</th>
                                        <th className="px-6 py-3 tracking-wider text-right">{t('Amount')}</th>
                                        <th className="px-6 py-3 tracking-wider text-center">{t('Status')}</th>
                                        {isAdmin && <th className="px-6 py-3 tracking-wider text-center">{t('Action')}</th>}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {charges.length > 0 ? charges.map((charge) => (
                                        <tr key={charge._id} className={`hover:bg-gray-50 transition-colors group ${selectedChargeIds.includes(charge._id) ? 'bg-red-50/40' : ''}`}>
                                            {isAdmin && (
                                                <td className="px-4 py-4 text-center">
                                                    <input 
                                                        type="checkbox" 
                                                        checked={selectedChargeIds.includes(charge._id)}
                                                        onChange={() => handleSelectCharge(charge._id)}
                                                        className="rounded text-green-600 focus:ring-green-500 w-4 h-4 cursor-pointer"
                                                    />
                                                </td>
                                            )}
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                                                {new Date(charge.createdAt).toLocaleString(locale, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: language !== 'fr' })}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <div className="text-sm font-semibold text-gray-900">{charge.itemName || charge.charge?.name}</div>
                                                {charge.notes && <div className="text-xs text-gray-400 italic">{charge.notes}</div>}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <span className="px-2 py-1 text-[10px] font-bold rounded-full bg-blue-100 text-blue-700 uppercase">
                                                    {formatChargeType(charge.itemType || charge.charge?.type)}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                                                {charge.quantity}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-gray-900 text-right">
                                                ₦{charge.totalAmount.toLocaleString(locale)}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-center">
                                                <span className={`px-2 py-1 text-[10px] font-bold rounded-full uppercase ${
                                                    charge.status === 'paid' ? 'bg-green-100 text-green-700' : 
                                                    charge.status === 'pending' ? 'bg-yellow-100 text-yellow-700' : 
                                                    'bg-red-100 text-red-700'
                                                }`}>
                                                    {formatChargeStatus(charge.status)}
                                                </span>
                                            </td>
                                            {isAdmin && (
                                                <td className="px-6 py-4 whitespace-nowrap text-center">
                                                    {charge.status === 'pending' ? (
                                                        <button 
                                                            onClick={() => handleDeleteCharge(charge)}
                                                            className="text-red-500 hover:text-red-700 transition-colors p-2 rounded-full hover:bg-red-50"
                                                            title={t('Delete Pending Charge')}
                                                        >
                                                            <FaTrash />
                                                        </button>
                                                    ) : charge.status === 'paid' ? (
                                                        <button 
                                                            onClick={() => handleDeleteCharge(charge)}
                                                            className="bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-800 transition-colors px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 mx-auto border border-red-200 shadow-sm"
                                                            title={t('Refund money to deposit & delete charge')}
                                                        >
                                                            <FaUndo className="text-[10px]" /> {t('Reverse & Delete')}
                                                        </button>
                                                    ) : (
                                                        <span className="text-gray-300">-</span>
                                                    )}
                                                </td>
                                            )}
                                        </tr>
                                    )) : (
                                        <tr>
                                            <td colSpan={isAdmin ? 8 : 6} className="px-6 py-12 text-center text-gray-500">
                                                <div className="flex flex-col items-center gap-2">
                                                    <FaCalendarAlt className="text-gray-300 text-4xl" />
                                                    <p>{t('No transactions found for the selected criteria.')}</p>
                                                </div>
                                            </td>
                                        </tr>
                                    )}

                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            ) : (
                <div className="bg-white p-20 rounded-xl shadow-sm border border-dashed border-gray-300 text-center text-gray-500">
                    <FaUser className="mx-auto text-6xl text-gray-200 mb-4" />
                    <h3 className="text-xl font-semibold mb-2">{t('No Patient Selected')}</h3>
                    <p className="mb-6">{t('Please select a patient to view their financial statement and manage charges.')}</p>
                    <button 
                        onClick={() => setShowPatientSearch(true)}
                        className="bg-green-600 text-white px-8 py-3 rounded-lg hover:bg-green-700 font-bold shadow-md hover:shadow-lg transition-all"
                    >
                        {t('Search Patients')}
                    </button>
                </div>
            )}

            {/* Patient Search Modal */}
            {showPatientSearch && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                            <h3 className="text-xl font-bold text-gray-800">{t('Search Patient')}</h3>
                            <button 
                                onClick={() => setShowPatientSearch(false)}
                                className="text-gray-400 hover:text-gray-600 transition-colors p-2 rounded-full hover:bg-gray-200"
                                title={t('Close')}
                            >
                                <span className="text-2xl">&times;</span>
                            </button>
                        </div>
                        <div className="p-6">
                            <div className="relative mb-6">
                                <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    type="text"
                                    placeholder={t('Search by Name or MRN...')}
                                    className="w-full pl-12 pr-4 py-4 border-2 border-gray-100 rounded-xl focus:border-green-500 focus:ring-0 outline-none text-lg transition-all"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    autoFocus
                                />
                            </div>
                            <div className="max-h-[400px] overflow-y-auto space-y-2 pr-2">
                                {filteredPatients.length > 0 ? filteredPatients.map(patient => (
                                    <div
                                        key={patient._id}
                                        onClick={() => handlePatientSelect(patient)}
                                        className="flex items-center justify-between p-4 rounded-xl border border-gray-100 hover:border-green-300 hover:bg-green-50 cursor-pointer transition-all group"
                                    >
                                        <div className="flex items-center gap-4">
                                            <div className="bg-gray-100 p-3 rounded-full text-gray-500 group-hover:bg-green-100 group-hover:text-green-600 transition-colors">
                                                <FaUser />
                                            </div>
                                            <div>
                                                <h4 className="font-bold text-gray-900">{patient.name}</h4>
                                                <p className="text-xs text-gray-500">{t('MRN')}: <span className="font-mono font-bold">{patient.mrn}</span></p>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <span className="text-[10px] font-bold px-2 py-1 bg-gray-200 rounded uppercase tracking-wider text-gray-600 group-hover:bg-green-200 group-hover:text-green-800">{t('Select')}</span>
                                        </div>
                                    </div>
                                )) : (
                                    <div className="text-center py-12 text-gray-400">
                                        <FaUser className="mx-auto text-4xl mb-2 opacity-20" />
                                        <p>{t('No patients found matching your search.')}</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </Layout>
    );
};

export default PatientFinancialStatement;

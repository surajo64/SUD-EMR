import { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import AuthContext from '../context/AuthContext';
import { AppContext } from '../context/AppContext';
import Layout from '../components/Layout';
import { FaDollarSign, FaReceipt, FaPrint, FaSearch, FaCheckCircle, FaTrashAlt, FaUserFriends, FaHospital, FaHistory, FaClock, FaChartBar, FaSync } from 'react-icons/fa';
import { toast } from 'react-toastify';
import LoadingOverlay from '../components/loadingOverlay';
import { formatAge } from '../utils/patientUtils';
import { formatCompactNumber, formatCurrency } from '../utils/formatters';
import { useLanguage } from '../context/LanguageContext';

const CashierDashboard = () => {
    const { language, t } = useLanguage();
    const dateLocale = language === 'fr' ? 'fr-FR' : 'en-GB';
    const [loading, setLoading] = useState(false);

    const getPaymentMethodLabel = (method) => {
        const normalized = String(method || '').toLowerCase();
        const map = {
            cash: t('Cash'),
            card: t('Card/POS'),
            pos: t('Card/POS'),
            insurance: t('Insurance'),
            deposit: t('Patient Deposit'),
            retainership: t('Retainership'),
            transfer: t('Bank Transfer'),
            bank_transfer: t('Bank Transfer'),
        };
        return map[normalized] || method;
    };

    const formatEncounterStatus = (status) => {
        if (!status) return t('N/A');
        const normalized = String(status).toLowerCase();
        const map = {
            registered: t('Registered'),
            triaged: t('Triaged'),
            waiting: t('Waiting'),
            with_doctor: t('With Doctor'),
            in_consultation: t('In Consultation'),
            in_progress: t('In Progress'),
            awaiting_payment: t('Awaiting Payment'),
            pending: t('Pending'),
            completed: t('Completed'),
            discharged: t('Discharged'),
            admitted: t('Admitted'),
            cancelled: t('Cancelled'),
            scheduled: t('Scheduled'),
        };
        return map[normalized] || status.replace(/_/g, ' ');
    };

    const formatEncounterType = (type) => {
        if (!type) return t('N/A');
        const map = {
            Outpatient: t('Outpatient'),
            'Outpatient Consultation': t('Outpatient Consultation'),
            'Follow-up': t('Follow-up'),
            'ANC Visit': t('ANC Visit'),
            'Ophthalmology Visit': t('Ophthalmology Visit'),
            Emergency: t('Emergency'),
            Inpatient: t('Inpatient'),
            'External Pharmacy': t('External Pharmacy'),
            Consultation: t('Consultation'),
            Lab: t('Lab'),
            Radiology: t('Radiology'),
        };
        return map[type] || type;
    };

    const formatProvider = (provider) => {
        if (!provider) return t('N/A');
        const map = {
            Standard: t('Standard'),
            Retainership: t('Retainership'),
            'Corporate Retainership': t('Corporate Retainership'),
            'Family Retainership': t('Family Retainership'),
            'State Scheme': t('State Insurance'),
        };
        return map[provider] || provider;
    };

    const formatGender = (gender) => {
        if (!gender) return t('N/A');
        const normalized = String(gender).toLowerCase();
        if (normalized === 'male') return t('Male');
        if (normalized === 'female') return t('Female');
        if (normalized === 'other') return t('Other');
        return gender;
    };


    // Patient Billing State
    const [receipts, setReceipts] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [patients, setPatients] = useState([]);
    const [hasSearched, setHasSearched] = useState(false);
    const [todaysOutstanding, setTodaysOutstanding] = useState([]);
    const [loadingOutstanding, setLoadingOutstanding] = useState(false);
    const [selectedPatient, setSelectedPatient] = useState(null);
    const [encounters, setEncounters] = useState([]);
    const [selectedEncounter, setSelectedEncounter] = useState(null);
    const [encounterCharges, setEncounterCharges] = useState([]);
    const [selectedCharges, setSelectedCharges] = useState([]);
    const [paymentMethod, setPaymentMethod] = useState('cash');
    const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [encounterPendingCharges, setEncounterPendingCharges] = useState({});
    const [summaryData, setSummaryData] = useState({
        collectedToday: 0,
        totalPendingHMO: 0,
        pendingPatientFees: 0,
        totalReceiptsToday: 0
    });

    const getPatientPortion = (charge, overrideMethod = null) => {
        if (!charge) return 0;
        const currentMethod = overrideMethod || paymentMethod;
        if (currentMethod === 'retainership') {
            return charge.hmoPortion || 0;
        }
        if (charge.patientPortion > 0) return charge.patientPortion;
        const provider = charge.patient?.provider || selectedPatient?.provider || 'Standard';
        const isInsurance = ['Retainership', 'Corporate Retainership', 'Family Retainership', 'Joud Alkhair Retainership', 'NHIA', 'KSCHMA'].includes(provider);
        if (isInsurance) {
            if ((provider === 'NHIA' || provider === 'KSCHMA') && charge.itemType === 'Drug') {
                return charge.totalAmount * 0.1;
            }
            return charge.patientPortion || 0;
        }
        return charge.totalAmount;
    };

    // Family File State
    const [familySearchTerm, setFamilySearchTerm] = useState('');
    const [familyFiles, setFamilyFiles] = useState([]);
    const [selectedFamilyFile, setSelectedFamilyFile] = useState(null);

    // Retainership State
    const [retainershipSearchTerm, setRetainershipSearchTerm] = useState('');
    const [retainerships, setRetainerships] = useState([]);
    const [selectedRetainership, setSelectedRetainership] = useState(null);

    const [activeTab, setActiveTab] = useState('patient'); // 'patient', 'family', 'retainership'

    const [systemSettings, setSystemSettings] = useState(null);

    const { user } = useContext(AuthContext);
    const { backendUrl } = useContext(AppContext);
    const [userStats, setUserStats] = useState({
        collectedToday: 0,
        receiptsToday: 0,
        lifetimeRevenue: 0,
        totalReceipts: 0
    });

    useEffect(() => {
        const fetchSystemSettings = async () => {
            try {
                const { data } = await axios.get(`${backendUrl}/api/settings`);
                setSystemSettings(data);
            } catch (error) {
                console.error('Error fetching system settings:', error);
            }
        };
        fetchSystemSettings();
        fetchReceipts();
        fetchSummary();
        fetchUserStats();
        fetchTodaysOutstanding();
    }, []);

    const fetchTodaysOutstanding = async () => {
        try {
            setLoadingOutstanding(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/visits/todays-outstanding`, config);
            setTodaysOutstanding(data);
        } catch (error) {
            console.error('Error fetching today\'s outstanding encounters:', error);
        } finally {
            setLoadingOutstanding(false);
        }
    };

    const fetchUserStats = async () => {
        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/reports/user-stats`, config);
            setUserStats(data);
        } catch (error) {
            console.error('Error fetching user stats:', error);
        }
    };

    // --- Patient Billing Functions ---

    const fetchReceipts = async () => {
        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/receipts/with-claim-status`, config);
            setReceipts(data);
        } catch (error) {
            console.error(error);
            toast.error(t('Error fetching receipts'));
        } finally {
            setLoading(false);
        }
    };

    const fetchSummary = async () => {
        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/financials/dashboard-summary`, config);
            setSummaryData(data);
        } catch (error) {
            console.error('Error fetching summary:', error);
        }
    };

    const searchPatients = async () => {
        if (!searchTerm) return;
        try {
            setLoading(true);
            setHasSearched(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/patients?search=${searchTerm}`, config);
            setPatients(data);
        } catch (error) {
            console.error(error);
            toast.error(t('Error searching patients'));
        } finally {
            setLoading(false);
        }
    };

    const handleSelectTodaysOutstanding = async (item) => {
        if (!item || !item.visit || !item.visit.patient) return;
        await handleSelectPatient(item.visit.patient);
        await handleSelectEncounter(item.visit);
    };


    const handleSelectPatient = async (patient) => {
        setSelectedPatient(patient);
        setSelectedEncounter(null);
        setEncounterCharges([]);
        setSelectedCharges([]);

        // Set default payment method based on provider first, then deposit balance
        let initialPaymentMethod = 'cash';
        if (['Retainership', 'Corporate Retainership', 'Family Retainership', 'Joud Alkhair Retainership'].includes(patient.provider)) {
            initialPaymentMethod = 'retainership';
        } else if (['NHIA', 'KSCHMA', 'State Scheme'].includes(patient.provider)) {
            initialPaymentMethod = 'insurance';
        } else if (patient.depositBalance !== undefined && patient.depositBalance !== 0) {
            initialPaymentMethod = 'deposit';
        }
        setPaymentMethod(initialPaymentMethod);

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/visits?patient=${patient._id}`, config);
            const patientEncounters = data;
            // Sort encounters by creation date - latest first
            patientEncounters.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            setEncounters(patientEncounters);

            // Fetch pending charges for each encounter in parallel
            const pendingChargesMap = {};
            await Promise.all(patientEncounters.map(async (encounter) => {
                try {
                    const chargesResponse = await axios.get(
                        `${backendUrl}/api/encounter-charges/encounter/${encounter._id}`,
                        config
                    );
                    const pending = chargesResponse.data.filter(c => c.status === 'pending');
                    if (pending.length > 0) {
                        const totalPending = pending.reduce((sum, c) => sum + getPatientPortion(c, initialPaymentMethod), 0);
                        pendingChargesMap[encounter._id] = {
                            count: pending.length,
                            total: totalPending
                        };
                    }
                } catch (err) {
                    console.error(`Error fetching charges for encounter ${encounter._id}:`, err);
                }
            }));
            setEncounterPendingCharges(pendingChargesMap);
        } catch (error) {
            console.error(error);
            toast.error(t('Error fetching encounters'));
        } finally {
            setLoading(false);
        }
    };

    const handleSelectEncounter = async (encounter) => {
        setSelectedEncounter(encounter);
        setSelectedCharges([]);

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/encounter-charges/encounter/${encounter._id}`, config);
            setEncounterCharges(data);
        } catch (error) {
            console.error(error);
            toast.error(t('Error fetching charges'));
        } finally {
            setLoading(false);
        }
    };

    const handleChargeSelection = (chargeId) => {
        if (selectedCharges.includes(chargeId)) {
            setSelectedCharges(selectedCharges.filter(id => id !== chargeId));
        } else {
            setSelectedCharges([...selectedCharges, chargeId]);
        }
    };

    const handleDeleteCharge = async (chargeId) => {
        if (!window.confirm(t('Are you sure you want to delete this charge? This action cannot be undone.'))) return;
        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            await axios.delete(`${backendUrl}/api/encounter-charges/${chargeId}`, config);
            toast.success(t('Charge deleted successfully'));
            // Refresh encounter charges
            await handleSelectEncounter(selectedEncounter);
            // Refresh pending badges for this patient
            await handleSelectPatient(selectedPatient);
            // Re-select the encounter so the user stays on the charge list
            setSelectedEncounter(selectedEncounter);
            // Refresh global summary & today's list
            fetchSummary();
            fetchTodaysOutstanding();
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || t('Error deleting charge'));
        } finally {
            setLoading(false);
        }
    };

    const handleCollectPayment = async () => {
        if (selectedCharges.length === 0) {
            toast.error(t('Please select charges to pay'));
            return;
        }

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const response = await axios.post(
                `${backendUrl}/api/receipts/encounter`,
                {
                    encounterId: selectedEncounter._id,
                    chargeIds: selectedCharges,
                    paymentMethod
                },
                config
            );
            toast.success(
                language === 'fr'
                    ? `Paiement encaissé ! Reçu n°${response.data.receiptNumber}`
                    : `Payment collected! Receipt #${response.data.receiptNumber}`
            );
            handlePrintReceipt(response.data);

            handleSelectEncounter(selectedEncounter);
            fetchReceipts();
            fetchSummary();
            fetchTodaysOutstanding();
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || t('Error collecting payment'));
        } finally {
            setLoading(false);
        }
    };

    const handlePrintReceipt = (receipt) => {
        const printWindow = window.open('', '', 'width=600,height=600');
        if (!printWindow) {
            toast.error(t('Browser blocked the popup. Please allow popups for this site to print receipts.'));
            return;
        }

        const isFamily = !!receipt.familyFile;
        const isHmo = !!receipt.hmo;
        const notAvailable = t('N/A');

        let name = notAvailable;
        let idLabel = t('ID');
        let idVal = notAvailable;
        let itemLabel = t('Service');

        if (isFamily) {
            name = receipt.familyFile?.familyName || notAvailable;
            idLabel = t('File #');
            idVal = receipt.familyFile?.fileNumber || notAvailable;
            itemLabel = t('Family Registration Fee');
        } else if (isHmo) {
            name = receipt.hmo?.name || notAvailable;
            idLabel = t('Code');
            idVal = receipt.hmo?.code || notAvailable;
            itemLabel = t('Retainership Registration Fee');
        } else {
            name = receipt.patient?.name || notAvailable;
            idLabel = t('MRN');
            idVal = receipt.patient?.mrn || notAvailable;
        }

        printWindow.document.write(`
            <html>
                <head>
                    <title>${language === 'fr' ? `Reçu ${receipt.receiptNumber}` : `Receipt ${receipt.receiptNumber}`}</title>
                    <style>
                        body { font-family: 'Courier New', monospace; padding: 20px; max-width: 400px; margin: 0 auto; }
                        .header { text-align: center; margin-bottom: 20px; border-bottom: 2px dashed #000; padding-bottom: 10px; }
                        .info-row { display: flex; justify-content: space-between; margin-bottom: 5px; font-size: 14px; }
                        .items-table { width: 100%; margin-top: 15px; border-collapse: collapse; }
                        .items-table th { text-align: left; border-bottom: 1px solid #000; padding-bottom: 5px; }
                        .items-table td { padding: 5px 0; }
                        .total-row { border-top: 2px dashed #000; margin-top: 10px; padding-top: 10px; font-weight: bold; font-size: 18px; display: flex; justify-content: space-between; }
                        .footer { text-align: center; margin-top: 30px; font-size: 12px; }
                    </style>
                </head>
                <body>
                    <div class="header">
                        ${systemSettings?.hospitalLogo ? `<img src="${systemSettings.hospitalLogo}" style="height: 150px; max-width: 250px; object-fit: contain; margin-bottom: 0;" />` : ''}
                        <h2 style="margin: 0 0 5px 0;">${systemSettings?.reportHeader || 'SUD EMR'}</h2>
                        <p style="margin: 5px 0; font-size: 12px;">${systemSettings?.address || ''}</p>
                        <p style="margin: 2px 0; font-size: 12px;">
                            ${systemSettings?.phone ? `${t('Phone')}: ${systemSettings.phone}` : ''}
                            ${systemSettings?.phone && systemSettings?.email ? ' | ' : ''}
                            ${systemSettings?.email ? `${t('Email')}: ${systemSettings.email}` : ''}
                        </p>
                        <h3>${t('PAYMENT RECEIPT')}</h3>
                    </div>
                    <div class="info-row"><span>${t('Receipt #')}:</span> <strong>${receipt.receiptNumber}</strong></div>
                    <div class="info-row"><span>${t('Date')}:</span> <span>${new Date(receipt.paymentDate).toLocaleString(dateLocale)}</span></div>
                    <div class="info-row"><span>${isFamily ? t('Family') : (isHmo ? t('Entity') : t('Patient'))}:</span> <strong>${name}</strong></div>
                    <div class="info-row"><span>${idLabel}:</span> <span>${idVal}</span></div>
                    <div class="info-row"><span>${t('Cashier')}:</span> <strong>${receipt.cashier?.name || t('Unknown')}</strong></div>
                    <div class="info-row"><span>${t('Method')}:</span> <span style="text-transform: uppercase;">${getPaymentMethodLabel(receipt.paymentMethod)}</span></div>

                    <table class="items-table">
                        <thead>
                            <tr>
                                <th>${t('Item / Service')}</th>
                                <th style="text-align: right;">${t('Amount')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${(isFamily || isHmo) ? `
                                <tr>
                                    <td>${itemLabel}</td>
                                    <td style="text-align: right;">₦${receipt.amountPaid.toFixed(2)}</td>
                                </tr>
                            ` : (receipt.charges?.map(c => `
                                <tr>
                                    <td>
                                        ${c.itemName || c.charge?.name || c.itemType || t('Service')} 
                                        ${c.quantity > 1 ? `(x${c.quantity})` : ''}
                                    </td>
                                    <td style="text-align: right;">₦${c.totalAmount.toFixed(2)}</td>
                                </tr>
                            `).join('') || `
                                <tr>
                                    <td>${receipt.receiptNumber?.startsWith('DEP-') ? t('Patient Deposit') : (receipt.receiptNumber?.startsWith('RFD-') ? t('Deposit Refund') : t('Payment on Account'))}</td>
                                    <td style="text-align: right;">
                                        ${receipt.amountPaid < 0 ? `-₦${Math.abs(receipt.amountPaid).toFixed(2)}` : `₦${receipt.amountPaid.toFixed(2)}`}
                                    </td>
                                </tr>
                            `)}
                        </tbody>
                    </table>

                    <div class="total-row">
                        <span>${t('TOTAL PAID:')}</span>
                        <span>₦${receipt.amountPaid.toFixed(2)}</span>
                    </div>

                    <div class="footer">
                        <p>${t('Thank you for your payment!')}</p>
                        <p>${t('Please retain this receipt for your records.')}</p>
                    </div>
                </body>
            </html>
        `);
        printWindow.document.close();
        printWindow.print();
    };

    // --- Family Payment Functions ---

    const searchFamilyFiles = async () => {
        if (!familySearchTerm) return;
        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/family-files?search=${familySearchTerm}`, config);
            setFamilyFiles(data);
        } catch (error) {
            console.error(error);
            toast.error(t('Error searching family files'));
        } finally {
            setLoading(false);
        }
    };

    const handleCollectFamilyPayment = async () => {
        if (!selectedFamilyFile) return;

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.post(
                `${backendUrl}/api/receipts/family-file`,
                {
                    familyFileId: selectedFamilyFile._id,
                    paymentMethod
                },
                config
            );
            toast.success(
                language === 'fr'
                    ? `Paiement encaissé pour ${selectedFamilyFile.familyName} !`
                    : `Payment collected for ${selectedFamilyFile.familyName}!`
            );
            handlePrintReceipt(data);
            setSelectedFamilyFile(null);
            setFamilyFiles([]);
            setFamilySearchTerm('');
            fetchReceipts();
            fetchSummary();
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || t('Error collecting payment'));
        } finally {
            setLoading(false);
        }
    };

    // --- Retainership Payment Functions ---

    const searchRetainerships = async () => {
        if (!retainershipSearchTerm) return;
        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/hmos`, config);
            const filtered = data.filter(h =>
                h.category === 'Retainership' && (
                    h.name.toLowerCase().includes(retainershipSearchTerm.toLowerCase()) ||
                    (h.code && h.code.toLowerCase().includes(retainershipSearchTerm.toLowerCase()))
                )
            );

            // Fetch balance for filtered retainerships
            const enriched = await Promise.all(filtered.map(async (hmo) => {
                try {
                    const balanceRes = await axios.get(`${backendUrl}/api/hmo-transactions/statement/${hmo._id}`, config);
                    return { ...hmo, balance: balanceRes.data.summary.balance };
                } catch (err) {
                    return { ...hmo, balance: 0 };
                }
            }));

            setRetainerships(enriched);
        } catch (error) {
            console.error(error);
            toast.error(t('Error searching retainerships'));
        } finally {
            setLoading(false);
        }
    };

    const handleCollectRetainershipPayment = async () => {
        if (!selectedRetainership) return;

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.post(
                `${backendUrl}/api/receipts/hmo-registration`,
                {
                    hmoId: selectedRetainership._id,
                    paymentMethod
                },
                config
            );
            toast.success(
                language === 'fr'
                    ? `Paiement encaissé pour ${selectedRetainership.name} !`
                    : `Payment collected for ${selectedRetainership.name}!`
            );
            handlePrintReceipt(data);
            setSelectedRetainership(null);
            setRetainerships([]);
            setRetainershipSearchTerm('');
            fetchReceipts();
            fetchSummary();
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || t('Error collecting payment'));
        } finally {
            setLoading(false);
        }
    };

    // --- Render Helpers ---

    const totalSelectedAmount = encounterCharges
        .filter(charge => selectedCharges.includes(charge._id))
        .reduce((sum, charge) => sum + getPatientPortion(charge), 0);

    return (
        <Layout>
            {loading && <LoadingOverlay />}



            {/* Tabs */}
            <div className="flex border-b mb-6 overflow-x-auto">
                <button
                    onClick={() => {
                        setActiveTab('patient');
                        setPaymentMethod('cash');
                    }}
                    className={`px-6 py-2 font-bold whitespace-nowrap ${activeTab === 'patient' ? 'border-b-4 border-blue-600 text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
                >
                    {t('Patient Billing')}
                </button>
                <button
                    onClick={() => {
                        setActiveTab('family');
                        setPaymentMethod('cash');
                    }}
                    className={`px-6 py-2 font-bold whitespace-nowrap ${activeTab === 'family' ? 'border-b-4 border-blue-600 text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
                >
                    {t('Family File Registration')}
                </button>
                <button
                    onClick={() => {
                        setActiveTab('retainership');
                        setPaymentMethod('deposit'); // Default for retainership
                    }}
                    className={`px-6 py-2 font-bold whitespace-nowrap ${activeTab === 'retainership' ? 'border-b-4 border-blue-600 text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
                >
                    {t('Retainership Registration')}
                </button>
            </div>

            {activeTab === 'patient' && (
                <div className="bg-white p-6 rounded shadow mb-6 animate-fadeIn">
                    <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                        <FaSearch /> {t('Find Patient & Encounter')}
                    </h3>
                    <div className="flex gap-2 mb-4">
                        <input
                            type="text"
                            placeholder={t('Search by Name, MRN or Phone Number...')}
                            className="flex-1 border p-2 rounded"
                            value={searchTerm}
                            onChange={(e) => {
                                setSearchTerm(e.target.value);
                                if (!e.target.value.trim()) {
                                    setHasSearched(false);
                                    setPatients([]);
                                }
                            }}
                            onKeyPress={(e) => e.key === 'Enter' && searchPatients()}
                        />
                        <button
                            onClick={searchPatients}
                            className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700"
                        >
                            {t('Search')}
                        </button>
                    </div>

                    {/* Patient Results from Search */}
                    {hasSearched && !selectedPatient && (
                        <div className="space-y-2 mb-4">
                            <div className="flex justify-between items-center">
                                <p className="font-semibold text-gray-700">
                                    {language === 'fr' ? `Résultats de recherche (${patients.length}) :` : `Search Results (${patients.length}):`}
                                </p>
                                <button
                                    onClick={() => {
                                        setSearchTerm('');
                                        setHasSearched(false);
                                        setPatients([]);
                                    }}
                                    className="text-xs text-blue-600 hover:underline font-semibold"
                                >
                                    {t("← Back to Today's List")}
                                </button>
                            </div>
                            {patients.length > 0 ? (
                                patients.map(patient => (
                                    <div
                                        key={patient._id}
                                        onClick={() => handleSelectPatient(patient)}
                                        className="p-3 border rounded hover:bg-gray-50 cursor-pointer"
                                    >
                                        <p className="font-semibold">{patient.name}</p>
                                        <p className="text-sm text-gray-600">{t('MRN')}: {patient.mrn} | {t('Age')}: {formatAge(patient.age, language)} | {formatGender(patient.gender)}</p>
                                    </div>
                                ))
                            ) : (
                                <div className="p-4 bg-gray-50 rounded text-center text-gray-500">
                                    {language === 'fr' ? `Aucun patient trouvé pour « ${searchTerm} ».` : `No patients found matching "${searchTerm}".`}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Today's Active Encounters with Outstanding Fees (Default View before Search) */}
                    {!hasSearched && !selectedPatient && (
                        <div className="mt-4">
                            <div className="flex justify-between items-center mb-3">
                                <h4 className="font-bold text-gray-800 flex items-center gap-2">
                                    <FaClock className="text-amber-600" /> {t("Today's Active Encounters with Outstanding Fees")}
                                    <span className="bg-amber-100 text-amber-800 text-xs px-2 py-0.5 rounded-full font-semibold">
                                        {todaysOutstanding.length}
                                    </span>
                                </h4>
                                <button
                                    onClick={fetchTodaysOutstanding}
                                    className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1 font-semibold border px-2 py-1 rounded bg-white hover:bg-gray-50"
                                    title={t('Refresh list')}
                                >
                                    <FaSync className={loadingOutstanding ? 'animate-spin' : ''} /> {t('Refresh')}
                                </button>
                            </div>

                            {loadingOutstanding ? (
                                <div className="p-6 text-center text-gray-500">{t("Loading today's active encounters...")}</div>
                            ) : todaysOutstanding.length === 0 ? (
                                <div className="p-6 bg-green-50 text-green-700 rounded text-center border border-green-200 font-medium">
                                    {t('✓ No active encounters with outstanding fees found for today.')}
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    {todaysOutstanding.map(({ visit, pendingCount, totalPendingAmount }) => (
                                        <div
                                            key={visit._id}
                                            onClick={() => handleSelectTodaysOutstanding({ visit, pendingCount, totalPendingAmount })}
                                            className="p-3 border rounded-lg hover:bg-blue-50 cursor-pointer transition-all border-l-4 border-l-amber-500 bg-white shadow-sm hover:shadow"
                                        >
                                            <div className="flex justify-between items-start">
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <p className="font-bold text-gray-900">{visit.patient?.name}</p>
                                                        <span className="text-xs bg-gray-100 text-gray-700 font-mono px-2 py-0.5 rounded">
                                                            {visit.patient?.mrn}
                                                        </span>
                                                        {visit.patient?.provider && visit.patient.provider !== 'Standard' && (
                                                            <span className="text-[10px] bg-purple-100 text-purple-800 font-semibold px-2 py-0.5 rounded-full">
                                                                {formatProvider(visit.patient.provider)}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-xs text-gray-600 mt-1 flex items-center gap-3">
                                                        <span><strong className="text-gray-700">{t('Encounter')}:</strong> {formatEncounterType(visit.type)}</span>
                                                        <span><strong className="text-gray-700">{t('Time')}:</strong> {new Date(visit.createdAt).toLocaleTimeString(dateLocale, { hour: '2-digit', minute: '2-digit' })}</span>
                                                        <span><strong className="text-gray-700">{t('Status')}:</strong> <span className="capitalize">{formatEncounterStatus(visit.encounterStatus)}</span></span>
                                                    </p>
                                                </div>
                                                <div className="text-right">
                                                    <span className="bg-red-600 text-white text-xs font-bold px-2 py-1 rounded-full inline-block mb-1">
                                                        {language === 'fr'
                                                            ? `${pendingCount} frais en attente`
                                                            : `${pendingCount} Pending ${pendingCount === 1 ? 'Charge' : 'Charges'}`}
                                                    </span>
                                                    <p className="text-sm font-bold text-red-700">
                                                        ₦{totalPendingAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}


                    {/* Selected Patient - Encounters */}
                    {selectedPatient && (
                        <div className="mt-4">
                            <div className="bg-blue-50 p-4 rounded mb-4">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <p className="font-bold text-lg">{selectedPatient.name}</p>
                                        <p className="text-sm text-gray-600">{t('MRN')}: {selectedPatient.mrn}</p>
                                        <button
                                            onClick={() => {
                                                setSelectedPatient(null);
                                                setEncounters([]);
                                                setSelectedEncounter(null);
                                            }}
                                            className="text-blue-600 text-sm mt-2 hover:underline"
                                        >
                                            {t('← Change Patient')}
                                        </button>
                                        {selectedPatient.depositBalance !== undefined && selectedPatient.depositBalance !== 0 && (
                                            <div className={`mt-2 p-2 rounded border ${selectedPatient.depositBalance < 0 ? 'bg-red-100 border-red-200' : 'bg-green-100 border-green-200'}`}>
                                                <p className={`text-xs font-bold uppercase ${selectedPatient.depositBalance < 0 ? 'text-red-800' : 'text-green-800'}`}>
                                                    {selectedPatient.depositBalance < 0 ? t('Wallet Balance (Negative)') : t('Available Deposit')}
                                                </p>
                                                <p className={`text-lg font-black ${selectedPatient.depositBalance < 0 ? 'text-red-900' : 'text-green-900'}`}>
                                                    ₦{selectedPatient.depositBalance.toLocaleString()}
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                    <div className="w-1/3">
                                        <label className="block text-gray-700 text-sm font-semibold mb-1">{t('Payment Method')}</label>
                                        <select
                                            value={paymentMethod}
                                            onChange={(e) => setPaymentMethod(e.target.value)}
                                            className="w-full border p-2 rounded text-sm bg-white"
                                        >
                                            <option value="cash">{t('Cash')}</option>
                                            <option value="card">{t('Card/POS')}</option>
                                            <option value="insurance">{t('Insurance')}</option>
                                            <option value="deposit">{t('Patient Deposit')}</option>
                                            <option value="retainership">{t('Retainership')}</option>
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {encounters.length > 0 && !selectedEncounter && (
                                <div>
                                    <p className="font-semibold mb-2">{t('Select Encounter:')}</p>
                                    <div className="space-y-2">
                                        {encounters.map(encounter => {
                                            const hasPendingCharges = encounterPendingCharges[encounter._id];
                                            return (
                                                <div
                                                    key={encounter._id}
                                                    onClick={() => handleSelectEncounter(encounter)}
                                                    className="p-3 border rounded hover:bg-gray-50 cursor-pointer relative"
                                                >
                                                    {hasPendingCharges && (
                                                        <div className="absolute top-2 right-2 flex flex-col items-end gap-1">
                                                            <span className="bg-red-600 text-white text-xs font-bold px-2 py-1 rounded-full animate-pulse">
                                                                {language === 'fr' ? `${hasPendingCharges.count} en attente` : `${hasPendingCharges.count} Pending`}
                                                            </span>
                                                            <span className="bg-red-100 text-red-800 text-xs font-semibold px-2 py-1 rounded">
                                                                ₦{hasPendingCharges.total.toFixed(2)}
                                                            </span>
                                                        </div>
                                                    )}
                                                    <p className="font-semibold">
                                                        {new Date(encounter.createdAt).toLocaleDateString(dateLocale)} - {formatEncounterType(encounter.type)}
                                                    </p>
                                                    <p className="text-sm text-gray-600">
                                                        {t('Status')}: {formatEncounterStatus(encounter.encounterStatus)} |{' '}
                                                        {t('Payment')}: {encounter.paymentValidated ? t('✓ Paid') : t('✗ Pending')}
                                                    </p>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Selected Encounter - Charges */}
                    {selectedEncounter && (
                        <div className="mt-4">
                            <div className="bg-green-50 p-4 rounded mb-4">
                                <p className="font-bold">{t('Encounter')}: {new Date(selectedEncounter.createdAt).toLocaleDateString(dateLocale)}</p>
                                <p className="text-sm text-gray-600">{t('Type')}: {formatEncounterType(selectedEncounter.type)}</p>
                                <button
                                    onClick={() => {
                                        setSelectedEncounter(null);
                                        setEncounterCharges([]);
                                        setSelectedCharges([]);
                                    }}
                                    className="text-green-600 text-sm mt-2 hover:underline"
                                >
                                    {t('← Change Encounter')}
                                </button>
                            </div>

                            {encounterCharges.filter(c => c.status === 'pending').length > 0 && (
                                <div className="bg-gray-50 p-4 rounded">
                                    <div className="flex justify-between items-center mb-3">
                                        <div className="flex items-center gap-2">
                                            <input
                                                type="checkbox"
                                                id="selectAllPending"
                                                checked={
                                                    encounterCharges.filter(c => c.status === 'pending').length > 0 &&
                                                    encounterCharges.filter(c => c.status === 'pending').every(c => selectedCharges.includes(c._id))
                                                }
                                                onChange={() => {
                                                    const pending = encounterCharges.filter(c => c.status === 'pending');
                                                    const allSelected = pending.every(c => selectedCharges.includes(c._id));
                                                    if (allSelected) {
                                                        setSelectedCharges([]);
                                                    } else {
                                                        setSelectedCharges(pending.map(c => c._id));
                                                    }
                                                }}
                                                className="w-4 h-4 cursor-pointer"
                                            />
                                            <label htmlFor="selectAllPending" className="font-semibold text-gray-800 cursor-pointer select-none">
                                                {t('Select All Charges')}
                                            </label>
                                        </div>
                                        <button
                                            onClick={() => handleSelectEncounter(selectedEncounter)}
                                            className="text-blue-600 hover:text-blue-800 text-xs font-semibold flex items-center gap-1.5 bg-white border px-3 py-1.5 rounded shadow-sm hover:shadow transition-all"
                                        >
                                            <FaSync className={loading ? 'animate-spin' : ''} /> {t('Refresh Charges')}
                                        </button>
                                    </div>
                                    <div className="space-y-2 mb-4">
                                        {encounterCharges.filter(c => c.status === 'pending').map(charge => (
                                            <div
                                                key={charge._id}
                                                className="flex items-center justify-between p-3 border rounded hover:bg-white"
                                            >
                                                <div className="flex items-center gap-3">
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedCharges.includes(charge._id)}
                                                        onChange={() => handleChargeSelection(charge._id)}
                                                        className="w-4 h-4"
                                                    />
                                                    <div>
                                                        <p className="font-semibold">{charge.itemName || charge.charge?.name || charge.itemType || t('Service')}</p>
                                                        <p className="text-sm text-gray-600">{t('Qty')}: {charge.quantity}</p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-3">
                                                    <p className="font-bold text-green-600">₦{getPatientPortion(charge).toFixed(2)}</p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {user.role !== 'readonly_admin' && (
                                        <button
                                            onClick={handleCollectPayment}
                                            disabled={selectedCharges.length === 0}
                                            className="w-full bg-green-600 text-white py-3 rounded font-bold hover:bg-green-700 disabled:bg-gray-400 flex items-center justify-center gap-2"
                                        >
                                            <FaCheckCircle /> {language === 'fr' ? `Encaisser le paiement (₦${totalSelectedAmount.toFixed(2)})` : `Collect Payment (₦${totalSelectedAmount.toFixed(2)})`}
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

            {activeTab === 'family' && (
                <div className="bg-white p-6 rounded shadow mb-6 animate-fadeIn">
                    <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                        <FaSearch /> {t('Find Family File')}
                    </h3>
                    <div className="flex gap-2 mb-4">
                        <input
                            type="text"
                            placeholder={t('Search by Family Name or File Number...')}
                            className="flex-1 border p-2 rounded"
                            value={familySearchTerm}
                            onChange={(e) => setFamilySearchTerm(e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && searchFamilyFiles()}
                        />
                        <button
                            onClick={searchFamilyFiles}
                            className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700"
                        >
                            {t('Search')}
                        </button>
                    </div>

                    {/* Family File Results */}
                    {familyFiles.length > 0 && !selectedFamilyFile && (
                        <div className="space-y-2">
                            <p className="font-semibold text-gray-700">{t('Search Results:')}</p>
                            {familyFiles.map(file => (
                                <div
                                    key={file._id}
                                    onClick={() => setSelectedFamilyFile(file)}
                                    className="p-3 border rounded hover:bg-gray-50 cursor-pointer flex justify-between items-center"
                                >
                                    <div>
                                        <p className="font-bold">{file.familyName}</p>
                                        <p className="text-sm text-gray-600">{t('File #')}: {file.fileNumber} | {t('Type')}: {file.type}</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="font-bold text-blue-600">₦{file.registrationCharge.toLocaleString()}</p>
                                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${file.paymentStatus === 'paid' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                                            {file.paymentStatus === 'paid' ? t('Paid') : t('Unpaid')}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Selected Family File Details */}
                    {selectedFamilyFile && (
                        <div className="mt-4">
                            <div className="bg-blue-50 p-4 rounded mb-6">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <p className="font-bold text-lg">{selectedFamilyFile.familyName}</p>
                                        <p className="text-sm text-gray-600">{t('File Number')}: {selectedFamilyFile.fileNumber}</p>
                                        <button onClick={() => { setSelectedFamilyFile(null); setFamilyFiles([]); }} className="text-blue-600 text-sm mt-2 hover:underline">{t('← Change Family File')}</button>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-sm text-gray-500 uppercase font-bold">{t('Registration Fee')}</p>
                                        <p className="text-2xl font-bold text-green-700">₦{selectedFamilyFile.registrationCharge.toLocaleString()}</p>
                                    </div>
                                </div>
                            </div>

                            {selectedFamilyFile.paymentStatus === 'pending' ? (
                                <div className="bg-gray-50 p-6 rounded border border-dashed border-gray-300">
                                    <h4 className="font-bold mb-4 flex items-center gap-2"><FaDollarSign className="text-green-600" /> {t('Collect Registration Payment')}</h4>
                                    <div className="mb-6 max-w-sm">
                                        <label className="block text-gray-700 text-sm font-semibold mb-1">{t('Payment Method')}</label>
                                        <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="w-full border p-2 rounded text-sm bg-white">
                                            <option value="cash">{t('Cash')}</option>
                                            <option value="card">{t('Card/POS')}</option>
                                        </select>
                                    </div>
                                    {user.role !== 'readonly_admin' && (
                                        <button onClick={handleCollectFamilyPayment} className="w-full bg-green-600 text-white py-4 rounded-lg font-bold text-lg hover:bg-green-700 shadow-lg flex items-center justify-center gap-3">
                                            <FaCheckCircle size={24} /> {language === 'fr' ? `Encaisser et imprimer le reçu (₦${selectedFamilyFile.registrationCharge.toLocaleString()})` : `Collect & Print Receipt (₦${selectedFamilyFile.registrationCharge.toLocaleString()})`}
                                        </button>
                                    )}
                                </div>
                            ) : (
                                <div className="bg-green-50 p-10 rounded-lg border border-green-200 text-center">
                                    <FaCheckCircle className="text-green-500 text-5xl mx-auto mb-4" />
                                    <h4 className="text-2xl font-bold text-green-800">{t('Registration Already Paid')}</h4>
                                    <p className="text-green-600 mt-2">{t('This family file has been successfully registered and paid for.')}</p>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

            {activeTab === 'retainership' && (
                <div className="bg-white p-6 rounded shadow mb-6 animate-fadeIn">
                    <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                        <FaSearch /> {t('Find Retainership Entity')}
                    </h3>
                    <div className="flex gap-2 mb-4">
                        <input
                            type="text"
                            placeholder={t('Search by Entity Name or Code...')}
                            className="flex-1 border p-2 rounded"
                            value={retainershipSearchTerm}
                            onChange={(e) => setRetainershipSearchTerm(e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && searchRetainerships()}
                        />
                        <button
                            onClick={searchRetainerships}
                            className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700"
                        >
                            {t('Search')}
                        </button>
                    </div>

                    {/* Retainership Results */}
                    {retainerships.length > 0 && !selectedRetainership && (
                        <div className="space-y-2">
                            <p className="font-semibold text-gray-700">{t('Search Results:')}</p>
                            {retainerships.map(hmo => (
                                <div
                                    key={hmo._id}
                                    onClick={() => setSelectedRetainership(hmo)}
                                    className="p-3 border rounded hover:bg-gray-50 cursor-pointer flex justify-between items-center"
                                >
                                    <div>
                                        <p className="font-bold">{hmo.name}</p>
                                        <p className="text-sm text-gray-600">{t('Code')}: {hmo.code} | {t('Type')}: {hmo.retainershipType || t('N/A')}</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="font-bold text-blue-600">₦{(hmo.registrationCharge || 0).toLocaleString()}</p>
                                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${hmo.paymentStatus === 'paid' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                                            {hmo.paymentStatus === 'paid' ? t('Paid') : t('Unpaid')}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Selected Retainership Details */}
                    {selectedRetainership && (
                        <div className="mt-4">
                            <div className="bg-purple-50 p-4 rounded mb-6 border border-purple-100">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <p className="font-bold text-lg text-purple-900">{selectedRetainership.name}</p>
                                        <p className="text-sm text-gray-600">{t('Entity Code')}: {selectedRetainership.code}</p>
                                        <p className="text-sm text-gray-600">{t('Type')}: {selectedRetainership.retainershipType}</p>
                                        <button onClick={() => { setSelectedRetainership(null); setRetainerships([]); }} className="text-purple-600 text-sm mt-2 hover:underline">{t('← Change Entity')}</button>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-sm text-gray-500 uppercase font-bold">{t('Registration Fee')}</p>
                                        <p className="text-2xl font-bold text-purple-700">₦{(selectedRetainership.registrationCharge || 0).toLocaleString()}</p>
                                    </div>
                                </div>
                            </div>

                            {selectedRetainership.paymentStatus !== 'paid' ? (
                                <div className="bg-gray-50 p-6 rounded border border-dashed border-gray-300">
                                    <h4 className="font-bold mb-4 flex items-center gap-2"><FaDollarSign className="text-green-600" /> {t('Collect Retainership Payment')}</h4>
                                    <div className="mb-6 max-w-sm">
                                        <label className="block text-gray-700 text-sm font-semibold mb-1 mr-2 text-purple-700 font-bold">{t('HMO Balance:')}</label>
                                        <span className={`text-xl font-bold ${selectedRetainership.balance >= (selectedRetainership.registrationCharge || 0) ? 'text-green-600' : 'text-red-600'}`}>
                                            ₦{(selectedRetainership.balance || 0).toLocaleString()}
                                        </span>
                                    </div>
                                    <div className="mb-6 max-w-sm">
                                        <label className="block text-gray-700 text-sm font-semibold mb-1">{t('Payment Method')}</label>
                                        <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="w-full border p-2 rounded text-sm bg-white">
                                            <option value="deposit">{t('Deduct from Deposit')}</option>
                                            <option value="cash">{t('Cash')}</option>
                                            <option value="card">{t('Card/POS')}</option>
                                        </select>
                                    </div>

                                    {user.role !== 'readonly_admin' && (
                                        <button onClick={handleCollectRetainershipPayment} className="w-full bg-purple-600 text-white py-4 rounded-lg font-bold text-lg hover:bg-purple-700 shadow-lg flex items-center justify-center gap-3">
                                            <FaCheckCircle size={24} /> {language === 'fr' ? `Encaisser et imprimer le reçu (₦${(selectedRetainership.registrationCharge || 0).toLocaleString()})` : `Collect & Print Receipt (₦${(selectedRetainership.registrationCharge || 0).toLocaleString()})`}
                                        </button>
                                    )}
                                </div>
                            ) : (
                                <div className="bg-green-50 p-10 rounded-lg border border-green-200 text-center">
                                    <FaCheckCircle className="text-green-500 text-5xl mx-auto mb-4" />
                                    <h4 className="text-2xl font-bold text-green-800">{t('Retainership Already Paid')}</h4>
                                    <p className="text-green-600 mt-2">{t('This entity has been successfully registered and paid for.')}</p>
                                    {selectedRetainership.paidAt && (
                                        <p className="text-xs text-green-500 mt-1">{t('Paid on')}: {new Date(selectedRetainership.paidAt).toLocaleString(dateLocale)}</p>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* Recent Receipts */}
            <div className="bg-white p-6 rounded shadow">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-bold flex items-center gap-2">
                        <FaReceipt /> {t('Receipts')}
                    </h3>
                    <div className="flex gap-2 items-center">
                        <label className="text-sm font-semibold">{t('From')}:</label>
                        <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="border p-2 rounded text-sm" />
                        <label className="text-sm font-semibold">{t('To')}:</label>
                        <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="border p-2 rounded text-sm" />
                    </div>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-gray-100">
                            <tr>
                                <th className="p-3 border-b">{t('Receipt #')}</th>
                                <th className="p-3 border-b">{t('Client/Patient')}</th>
                                <th className="p-3 border-b">{t('Amount')}</th>
                                <th className="p-3 border-b">{t('Method')}</th>
                                <th className="p-3 border-b">{t('Received By')}</th>
                                <th className="p-3 border-b">{t('Time')}</th>
                                <th className="p-3 border-b">{t('Actions')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {receipts
                                 .filter(r => {
                                     const dateVal = r.createdAt || r.paymentDate;
                                     if (!dateVal) return false;
                                     try {
                                         const receiptDate = new Date(dateVal).toISOString().split('T')[0];
                                         return receiptDate >= startDate && receiptDate <= endDate;
                                     } catch (e) {
                                         return false;
                                     }
                                 })
                                .slice(0, 20)
                                .map((receipt) => (
                                    <tr key={receipt._id} className="hover:bg-gray-50">
                                        <td className="p-3 border-b font-mono text-sm">{receipt.receiptNumber}</td>
                                        <td className="p-3 border-b font-semibold">
                                            {receipt.familyFile ? (
                                                <span className="text-indigo-600 flex items-center gap-1">
                                                    <FaUserFriends /> {receipt.familyFile.familyName} ({t('Family')})
                                                </span>
                                            ) : receipt.hmo ? (
                                                <span className="text-purple-600 flex items-center gap-1">
                                                    <FaHospital /> {receipt.hmo.name} ({t('Retainership')})
                                                </span>
                                            ) : (
                                                receipt.patient?.name
                                            )}
                                        </td>
                                        <td className="p-3 border-b text-green-600 font-bold">₦{receipt.amountPaid.toFixed(2)}</td>
                                        <td className="p-3 border-b capitalize">{getPaymentMethodLabel(receipt.paymentMethod)}</td>
                                        <td className="p-3 border-b">{receipt.cashier?.name}</td>
                                        <td className="p-3 border-b text-xs text-gray-500">{new Date(receipt.createdAt).toLocaleString(dateLocale)}</td>
                                        <td className="p-3 border-b">
                                            <button onClick={() => handlePrintReceipt(receipt)} className="text-blue-600 hover:text-blue-800" title={t('Print Receipt')}>
                                                <FaPrint />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </Layout>
    );
};

export default CashierDashboard;

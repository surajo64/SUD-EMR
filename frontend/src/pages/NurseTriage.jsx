import { useState, useEffect, useContext } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import AuthContext from '../context/AuthContext';
import { AppContext } from '../context/AppContext';
import Layout from '../components/Layout';
import { FaUserMd, FaSearch, FaCheckCircle, FaNotesMedical, FaHeartbeat, FaMoneyBillWave, FaTrash, FaEdit, FaPlus, FaTimes, FaTable, FaClock, FaChevronDown, FaChevronRight, FaHistory, FaClipboardList, FaCheck, FaCommentAlt, FaProcedures, FaDoorOpen, FaSync } from 'react-icons/fa';
import { toast } from 'react-toastify';
import LoadingOverlay from '../components/loadingOverlay';
import { formatAge } from '../utils/patientUtils';
import { useLanguage } from '../context/LanguageContext';

const getNurseFirstName = (fullName, unknownLabel = 'Unknown') => {
    if (!fullName) return unknownLabel;
    const parts = fullName.trim().split(/\s+/);
    if (parts.length === 0) return unknownLabel;
    const firstPartLower = parts[0].toLowerCase().replace(/[^a-z]/g, '');
    const titles = ['nurse', 'matron', 'sister', 'sr', 'mr', 'mrs', 'ms', 'dr', 'doc'];
    if (titles.includes(firstPartLower) && parts.length > 1) {
        return parts[1];
    }
    return parts[0];
};

const NurseTriage = () => {
    const { language, t } = useLanguage();
    const dateLocale = language === 'fr' ? 'fr-FR' : 'en-GB';

    const formatEncounterStatus = (status) => {
        switch (status) {
            case 'registered': return t('Registered');
            case 'payment_pending': return t('Payment Pending');
            case 'in_nursing': return t('In Nursing');
            case 'with_doctor': return t('With Doctor');
            case 'awaiting_services': return t('Awaiting Services');
            case 'in_pharmacy': return t('In Pharmacy');
            case 'in_lab': return t('In Lab');
            case 'in_radiology': return t('In Radiology');
            case 'in_ward': return t('In Ward');
            case 'admitted': return t('Admitted');
            case 'completed': return t('Completed');
            case 'cancelled': return t('Cancelled');
            case 'discharged': return t('Discharged');
            default: return status ? status.replace(/_/g, ' ') : '';
        }
    };

    const formatVisitType = (type) => {
        switch (type) {
            case 'Outpatient': return t('Outpatient');
            case 'Inpatient': return t('Inpatient');
            case 'Emergency': return t('Emergency');
            case 'ANC Visit': return t('ANC Visit');
            case 'Follow-up': return t('Follow-up');
            case 'Consultation': return t('Consultation');
            case 'Review': return t('Review');
            case 'Walk-in': return t('Walk-in');
            case 'Dental': return t('Dental');
            case 'Eye Clinic': return t('Eye Clinic');
            case 'Immunization': return t('Immunization');
            case 'Family Planning': return t('Family Planning');
            case 'Theatre': return t('Theatre');
            default: return type || '';
        }
    };

    const formatGender = (gender) => {
        if (!gender) return '';
        const lower = gender.toLowerCase();
        if (lower === 'male') return t('Male');
        if (lower === 'female') return t('Female');
        if (lower === 'other') return t('Other');
        return gender;
    };

    const formatChargeStatus = (status) => {
        if (!status) return '';
        const lower = status.toLowerCase();
        if (lower === 'paid') return t('Paid');
        if (lower === 'pending') return t('Pending');
        if (lower === 'cancelled') return t('Cancelled');
        if (lower === 'waived') return t('Waived');
        return status;
    };

    const formatOrderTaskStatus = (status) => {
        switch (status) {
            case 'Completed': return t('Completed');
            case 'Pending': return t('Pending');
            case 'In Progress': return t('In Progress');
            case 'Cancelled': return t('Cancelled');
            default: return status || t('Pending');
        }
    };

    const formatOrderType = (orderType) => {
        switch (orderType) {
            case 'Medication': return t('Medication');
            case 'Lab': return t('Lab');
            case 'Radiology': return t('Radiology');
            case 'Nursing Care': return t('Nursing Care');
            case 'Procedure': return t('Procedure');
            case 'Discharge': return t('Discharge');
            case 'Vitals Monitoring': return t('Vitals Monitoring');
            case 'IV Fluids': return t('IV Fluids');
            case 'Dressing': return t('Dressing');
            case 'Admission': return t('Admission');
            case 'Observation': return t('Observation');
            case 'Diet': return t('Diet');
            case 'Others': return t('Others');
            default: return orderType || '';
        }
    };

    const formatProvider = (provider) => {
        switch (provider) {
            case 'Standard': return t('Standard');
            case 'Retainership': return t('Retainership');
            case 'Corporate Retainership': return t('Corporate Retainership');
            case 'Family Retainership': return t('Family Retainership');
            case 'Private': return t('Private');
            case 'Self Pay': return t('Self Pay');
            default: return provider || t('Standard');
        }
    };
    const { patientId, encounterId } = useParams();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [patients, setPatients] = useState([]);
    const [hasSearched, setHasSearched] = useState(false);
    const [activeVisits, setActiveVisits] = useState([]);
    const [loadingVisits, setLoadingVisits] = useState(false);
    const [selectedPatient, setSelectedPatient] = useState(null);
    const [encounters, setEncounters] = useState([]);
    const [selectedEncounter, setSelectedEncounter] = useState(null);
    const [receiptNumber, setReceiptNumber] = useState('');
    const [receiptValidated, setReceiptValidated] = useState(false);
    const [doctors, setDoctors] = useState([]);
    const [selectedDoctor, setSelectedDoctor] = useState('');
    const [specialityClinics, setSpecialityClinics] = useState([]);
    const [needSpeciality, setNeedSpeciality] = useState(false);
    const [selectedSpecialityClinic, setSelectedSpecialityClinic] = useState('');
    const [needSpecificDoctor, setNeedSpecificDoctor] = useState(false);
    const [selectedSpecificDoctor, setSelectedSpecificDoctor] = useState('');
    const [nursingNotesList, setNursingNotesList] = useState([]);
    const [noteForm, setNoteForm] = useState({
        category: '',
        comment: '',
        editingNoteId: null
    });
    const [existingVitals, setExistingVitals] = useState([]);
    const [editingVitalId, setEditingVitalId] = useState(null);
    const [vitals, setVitals] = useState({
        temperature: '',
        bloodPressure: '',
        heartRate: '',
        respiratoryRate: '',
        weight: '',
        height: '',
        spo2: '',
        bmi: ''
    });
    const [showVitalsModal, setShowVitalsModal] = useState(false);

    // Calculate BMI automatically when weight and height change
    const calculateBMI = (weight, height) => {
        if (!weight || !height) return '';
        const weightNum = parseFloat(weight);
        const heightNum = parseFloat(height);
        if (isNaN(weightNum) || isNaN(heightNum) || heightNum === 0) return '';

        // BMI = weight (kg) / (height (m))Ã‚Â²
        const heightInMeters = heightNum / 100; // Convert cm to meters
        const bmi = weightNum / (heightInMeters * heightInMeters);
        return bmi.toFixed(1);
    };

    // Nursing Charges State
    const [nursingCharges, setNursingCharges] = useState([]);
    const [encounterCharges, setEncounterCharges] = useState([]);
    const [chargeForm, setChargeForm] = useState({
        selectedChargeId: '',
        quantity: 1,
        notes: ''
    });
    const [editingChargeId, setEditingChargeId] = useState(null);
    const [showChargesModal, setShowChargesModal] = useState(false);
    const [showNurseNoteModal, setShowNurseNoteModal] = useState(false);
    const [showAncModal, setShowAncModal] = useState(false);

    const blankAncNote = {
        noteType: 'anc',
        ancVisitNumber: '',
        gravida: '',
        para: '',
        lmp: '',
        edd: '',
        gestation: '',
        ancComplaints: '',
        ancRiskFactors: '',
        maternalWeight: '',
        maternalBP: '',
        maternalPulse: '',
        maternalTemp: '',
        maternalHb: '',
        urinalysis: '',
        fundalHeight: '',
        fetalLie: '',
        fetalPresentation: '',
        fetalPosition: '',
        fetalHeartRate: '',
        engagement: '',
        liquor: '',
        uterineContractions: '',
        amnioticFluidIndex: '',
        placentalLocation: '',
        malariaProphylaxis: '',
        tetanusToxoid: '',
        ironFolate: '',
        hivStatus: '',
        syphilisStatus: '',
        bloodGroupGenotype: '',
        assessment: '',
        plan: '',
        ancCounselling: '',
        ancReferral: '',
        nextAppointment: '',
        diagnosis: []
    };
    const [ancNote, setAncNote] = useState(blankAncNote);

    // Inpatient Conversion State (Nurse)
    const [showConvertModal, setShowConvertModal] = useState(false);
    const [wards, setWards] = useState([]);
    const [selectedWard, setSelectedWard] = useState('');
    const [selectedBed, setSelectedBed] = useState('');
    const [availableBeds, setAvailableBeds] = useState([]);
    const [retainershipDepositStatus, setRetainershipDepositStatus] = useState([]);
    const [encounterToConvert, setEncounterToConvert] = useState(null);
    const [showDischargeModal, setShowDischargeModal] = useState(false);
    const [dischargeNote, setDischargeNote] = useState('');
    const [encounterToDischarge, setEncounterToDischarge] = useState(null);

    // Drug Administration State
    const [dispensedPrescriptions, setDispensedPrescriptions] = useState([]);
    const [administrationHistory, setAdministrationHistory] = useState([]);
    const [showDrugAdminModal, setShowDrugAdminModal] = useState(false);
    const [adminForm, setAdminForm] = useState({
        prescriptionId: '',
        medicineId: '',
        medicineName: '',
        dosage: '',
        date: new Date().toISOString().split('T')[0],
        time: new Date().toTimeString().slice(0, 5),
        remarks: ''
    });
    const [expandedDays, setExpandedDays] = useState({});
    // Stop / Discontinue Drug Modal States
    const [showStopDrugModal, setShowStopDrugModal] = useState(false);
    const [stopDrugTarget, setStopDrugTarget] = useState(null);
    const [stopDrugReason, setStopDrugReason] = useState('');

    const [showCompleteTaskModal, setShowCompleteTaskModal] = useState(false);
    const [taskToComplete, setTaskToComplete] = useState(null);
    const [nurseTaskComment, setNurseTaskComment] = useState('');

    const handleConfirmStopDrug = async () => {
        if (!stopDrugTarget || !stopDrugReason.trim()) {
            toast.error(t('Please enter a reason for stopping the medication.'));
            return;
        }

        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            await axios.put(
                `${backendUrl}/api/prescriptions/${stopDrugTarget.prescriptionId}/medicines/${stopDrugTarget.medIndex}/discontinue`,
                { reason: stopDrugReason },
                config
            );
            toast.success(
                language === 'fr'
                    ? `Médicament « ${stopDrugTarget.medName} » arrêté avec succès`
                    : `Medication "${stopDrugTarget.medName}" stopped successfully`
            );
            setShowStopDrugModal(false);
            setStopDrugTarget(null);
            setStopDrugReason('');
            fetchDrugAdministrationData(selectedEncounter._id);
        } catch (err) {
            console.error(err);
            toast.error(t('Error stopping medication'));
        }
    };

    const handleToggleReactivateDrug = async (prescriptionId, medIndex) => {
        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            await axios.put(
                `${backendUrl}/api/prescriptions/${prescriptionId}/medicines/${medIndex}/reactivate`,
                {},
                config
            );
            toast.success(t('Medication reactivated successfully'));
            fetchDrugAdministrationData(selectedEncounter._id);
        } catch (err) {
            console.error(err);
            toast.error(t('Error reactivating medication'));
        }
    };

    const handleUpdateOrderTaskStatus = async (taskId, newStatus = 'Completed', nurseComment = '') => {
        if (!selectedEncounter) return;
        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const response = await axios.put(
                `${backendUrl}/api/visits/${selectedEncounter._id}/order-tasks/${taskId}/status`,
                { status: newStatus, nurseComment },
                config
            );
            toast.success(
                language === 'fr'
                    ? (newStatus === 'Completed'
                        ? 'Tâche d’ordonnance marquée comme terminée'
                        : newStatus === 'Pending'
                            ? 'Tâche d’ordonnance marquée comme en attente'
                            : `Tâche d’ordonnance mise à jour (${newStatus.toLowerCase()})`)
                    : `Order task marked as ${newStatus.toLowerCase()}`
            );
            setSelectedEncounter(response.data);
            setShowCompleteTaskModal(false);
            setTaskToComplete(null);
            setNurseTaskComment('');
        } catch (err) {
            console.error('Error updating order task status:', err);
            toast.error(err.response?.data?.message || t('Failed to update order task status'));
        }
    };

    const { user } = useContext(AuthContext);
    const { backendUrl } = useContext(AppContext);

    useEffect(() => {
        if (user) {
            fetchDoctors();
            fetchNursingCharges();
            fetchSpecialityClinics();
            fetchActiveVisits();

            if (patientId) {
                handleFetchAndSelectPatient(patientId, encounterId);
            }
        }
    }, [user, patientId, encounterId]);

    const fetchActiveVisits = async () => {
        if (!user) return;
        try {
            setLoadingVisits(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/visits?today=true&excludeInpatient=true&activeOnly=true`, config);
            const externalTypes = ['External Pharmacy', 'External Lab', 'External Radiology', 'External Investigation'];
            const filtered = data.filter(v => v.patient && !externalTypes.includes(v.type));
            filtered.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
            setActiveVisits(filtered);
        } catch (error) {
            console.error('Error fetching active triage visits:', error);
        } finally {
            setLoadingVisits(false);
        }
    };

    const handleSelectActiveVisit = async (visit) => {
        if (!visit || !visit.patient) return;
        const patientDoc = visit.patient;
        setSelectedPatient(patientDoc);
        setLoading(true);
        await fetchPatientEncounters(patientDoc._id);
        await handleSelectEncounter(visit);
        setLoading(false);
    };


    const handleFetchAndSelectPatient = async (pId, eId) => {
        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };

            // Fetch patient details
            const { data: patient } = await axios.get(`${backendUrl}/api/patients/${pId}`, config);
            setSelectedPatient(patient);

            // Fetch patient's encounters
            const { data: patientEncounters } = await axios.get(`${backendUrl}/api/visits?patient=${pId}`, config);

            // Filter by relevant statuses if needed (optional, but keep consistent with previous logic if it was filtering)
            const filteredEncounters = patientEncounters.filter(v =>
                ['registered', 'payment_pending', 'in_nursing', 'with_doctor', 'awaiting_services', 'in_pharmacy', 'in_lab', 'in_radiology', 'in_ward', 'admitted', 'completed', 'cancelled', 'discharged'].includes(v.encounterStatus)
            );

            filteredEncounters.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            setEncounters(filteredEncounters);

            if (eId) {
                const targetEncounter = filteredEncounters.find(e => e._id === eId);
                if (targetEncounter) {
                    handleSelectEncounter(targetEncounter);
                }
            }
        } catch (error) {
            console.error('Error auto-selecting patient:', error);
            toast.error(t('Error loading patient details'));
        } finally {
            setLoading(false);
        }
    };

    const fetchNursingCharges = async () => {
        try {
            // setLoading(true); // Optional: might not want to block UI for background fetch
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/charges?type=nursing&active=true`, config);
            setNursingCharges(data);
        } catch (error) {
            console.error(error);
        }
    };

    const fetchDoctors = async () => {
        if (!user) return;
        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/users/doctors`, config);
            setDoctors(data);
        } catch (error) {
            console.error(error);
        }
    };

    const fetchSpecialityClinics = async () => {
        if (!user) return;
        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/speciality-clinics?active=true`, config);
            setSpecialityClinics(data);
        } catch (error) {
            console.error(error);
        }
    };

    const fetchRetainershipDepositStatus = async () => {
        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/hmo-transactions/retainership-deposit-status`, config);
            setRetainershipDepositStatus(data);
        } catch (error) {
            console.error('Error fetching retainership deposit status:', error);
        }
    };

    const fetchWards = async () => {
        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/wards`, config);
            setWards(data);
        } catch (error) {
            console.error('Error fetching wards:', error);
        }
    };

    useEffect(() => {
        if (showConvertModal) {
            fetchWards();
            fetchRetainershipDepositStatus();
        }
    }, [showConvertModal]);

    useEffect(() => {
        if (selectedWard && wards.length > 0) {
            const ward = wards.find(w => w._id === selectedWard);
            if (ward) {
                setAvailableBeds(ward.beds.filter(b => !b.isOccupied));
            }
        } else {
            setAvailableBeds([]);
        }
    }, [selectedWard, wards]);

    const handleOpenConvertModal = (e, encounter) => {
        e.stopPropagation(); // Prevent selecting the encounter row
        setEncounterToConvert(encounter);
        setSelectedWard('');
        setSelectedBed('');
        setShowConvertModal(true);
    };

    const handleConvertFromNurse = async () => {
        if (!selectedWard || !selectedBed) {
            toast.error(t('Please select Ward and Bed'));
            return;
        }

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            await axios.put(
                `${backendUrl}/api/visits/${encounterToConvert._id}/convert-to-inpatient`,
                { ward: selectedWard, bed: selectedBed },
                config
            );

            toast.success(t('Patient admitted to Inpatient!'));
            setShowConvertModal(false);
            setEncounterToConvert(null);
            handleSelectPatient(selectedPatient); // Refresh encounters
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || t('Error converting encounter'));
        } finally {
            setLoading(false);
        }
    };

    const searchPatients = async () => {
        if (!searchTerm || !user) return;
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

    const fetchPatientEncounters = async (patientId) => {
        try {
            if (!user) return;
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data: patientEncounters } = await axios.get(`${backendUrl}/api/visits?patient=${patientId}`, config);

            const filteredEncounters = patientEncounters.filter(v =>
                ['registered', 'payment_pending', 'in_nursing', 'with_doctor', 'awaiting_services', 'in_pharmacy', 'in_lab', 'in_radiology', 'in_ward', 'admitted', 'completed', 'cancelled', 'discharged'].includes(v.encounterStatus)
            );
            // Sort encounters by creation date - latest first
            filteredEncounters.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            setEncounters(filteredEncounters);
        } catch (error) {
            console.error(error);
            toast.error(t('Error fetching encounters'));
        }
    };

    const handleSelectPatient = async (patient) => {
        setSelectedPatient(patient);
        setSelectedEncounter(null);
        setReceiptValidated(false);
        setReceiptNumber('');
        setExistingVitals([]);
        setSelectedDoctor('');
        setNeedSpeciality(false);
        setSelectedSpecialityClinic('');
        setNeedSpecificDoctor(false);
        setSelectedSpecificDoctor('');

        setLoading(true);
        await fetchPatientEncounters(patient._id);
        setLoading(false);
    };

    const handleSelectEncounter = async (encounter) => {
        setSelectedEncounter(encounter);

        // Check if already validated OR if it's an ANC visit (bypass payment validation)
        if (encounter.paymentValidated || encounter.isANC) {
            setReceiptValidated(true);
            setReceiptNumber(encounter.receiptNumber || (encounter.isANC ? 'ANC-BYPASS' : 'PRE-VALIDATED'));
        } else {
            setReceiptValidated(false);
            setReceiptNumber('');
        }

        try {
            setLoading(true);
            if (!user) return;
            const config = { headers: { Authorization: `Bearer ${user.token}` } };

            // Fetch existing vitals
            try {
                const { data } = await axios.get(`${backendUrl}/api/vitals/visit/${encounter._id}`, config);
                setExistingVitals(data);
            } catch (error) {
                console.error(error);
            }

            // Fetch encounter charges
            await fetchEncounterCharges(encounter._id);

            // Fetch drug administration data if Inpatient
            if (encounter.type === 'Inpatient') {
                await fetchDrugAdministrationData(encounter._id);
            }

            // Pre-fill doctor and restrictions if assigned
            if (encounter.consultingPhysician) {
                setSelectedDoctor(encounter.consultingPhysician._id || encounter.consultingPhysician);
            }
            setNeedSpeciality(!!encounter.needSpeciality);
            setSelectedSpecialityClinic(encounter.specialityClinic?._id || encounter.specialityClinic || '');
            setNeedSpecificDoctor(!!encounter.needSpecificDoctor);
            setSelectedSpecificDoctor(encounter.specificDoctor?._id || encounter.specificDoctor || '');
            // Parse nursing notes from JSON if exists
            if (encounter.nursingNotes) {
                try {
                    const notes = JSON.parse(encounter.nursingNotes);
                    setNursingNotesList(Array.isArray(notes) ? notes : []);
                } catch (e) {
                    // If it's old format (plain string), ignore or migrate
                    setNursingNotesList([]);
                }
            } else {
                setNursingNotesList([]);
            }
        } finally {
            setLoading(false);
        }
    };

    const handleSaveAncNote = async () => {
        if (!selectedEncounter) {
            toast.error(t('No active encounter selected'));
            return;
        }

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const payload = {
                ...ancNote,
                noteType: 'anc'
            };
            const { data: updatedVisit } = await axios.post(
                `${backendUrl}/api/visits/${selectedEncounter._id}/clinical-notes`,
                payload,
                config
            );
            toast.success(t('ANC Note saved!'));
            setShowAncModal(false);
            setAncNote(blankAncNote);
            if (updatedVisit) {
                setSelectedEncounter(updatedVisit);
            }
            await fetchPatientEncounters(selectedPatient._id);
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || t('Error saving ANC note'));
        } finally {
            setLoading(false);
        }
    };

    const handleValidateReceipt = async () => {
        if (!receiptNumber.trim()) {
            toast.error(t('Please enter receipt number'));
            return;
        }

        try {
            setLoading(true);
            if (!user) return;
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const response = await axios.post(
                `${backendUrl}/api/receipts/validate`,
                { receiptNumber: receiptNumber.trim(), department: 'Nursing' },
                config
            );

            if (response.data.valid) {
                setReceiptValidated(true);
                toast.success(t('Receipt validated! You can now proceed with patient care.'));

                // Update encounter status
                if (selectedEncounter) {
                    await axios.put(
                        `${backendUrl}/api/visits/${selectedEncounter._id}`,
                        {
                            encounterStatus: 'in_nursing',
                            paymentValidated: true,
                            receiptNumber: receiptNumber.trim()
                        },
                        config
                    );
                    // Update local state to reflect change
                    setSelectedEncounter({
                        ...selectedEncounter,
                        paymentValidated: true,
                        receiptNumber: receiptNumber.trim()
                    });
                    fetchActiveVisits();
                }
            }
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || t('Invalid receipt number'));
            setReceiptValidated(false);
        } finally {
            setLoading(false);
        }
    };

    const handleEditVital = (vital) => {
        setEditingVitalId(vital._id);
        const weight = vital.weight || '';
        const height = vital.height || '';
        setVitals({
            temperature: vital.temperature || '',
            bloodPressure: vital.bloodPressure || '',
            heartRate: vital.pulseRate || '',
            respiratoryRate: vital.respiratoryRate || '',
            weight,
            height,
            spo2: vital.spo2 || '',
            bmi: vital.bmi || calculateBMI(weight, height)
        });
        setShowVitalsModal(true);
        // Scroll to form - no longer needed as it's a modal
    };

    const handleCancelEdit = () => {
        setEditingVitalId(null);
        setVitals({
            temperature: '', bloodPressure: '', heartRate: '',
            respiratoryRate: '', weight: '', height: '', spo2: '', bmi: ''
        });
        setShowVitalsModal(false);
    };

    // Helper function to get color class for vital signs based on normal ranges
    const getVitalColorClass = (vitalType, value) => {
        if (!value || value === '-') return '';

        const numValue = parseFloat(value);
        if (isNaN(numValue)) return '';

        switch (vitalType) {
            case 'temperature':
                // Normal: 36.1-37.2Ã‚Â°C
                if (numValue < 36.1) return 'text-yellow-600 font-semibold';
                if (numValue > 37.2) return 'text-red-600 font-semibold';
                return '';

            case 'heartRate':
                // Normal: 60-100 bpm
                if (numValue < 60) return 'text-yellow-600 font-semibold';
                if (numValue > 100) return 'text-red-600 font-semibold';
                return '';

            case 'respiratoryRate':
                // Normal: 12-20 breaths/min
                if (numValue < 12) return 'text-yellow-600 font-semibold';
                if (numValue > 20) return 'text-red-600 font-semibold';
                return '';

            case 'spo2':
                // Normal: Ã¢â€°Â¥95%
                if (numValue < 95) return 'text-red-600 font-semibold';
                if (numValue < 90) return 'text-red-700 font-bold';
                return '';

            case 'bloodPressure':
                // Parse systolic/diastolic (e.g., "120/80")
                const parts = value.toString().split('/');
                if (parts.length === 2) {
                    const systolic = parseFloat(parts[0]);
                    const diastolic = parseFloat(parts[1]);

                    // Normal: Systolic 90-120, Diastolic 60-80
                    if (systolic < 90 || diastolic < 60) return 'text-yellow-600 font-semibold';
                    if (systolic > 140 || diastolic > 90) return 'text-red-600 font-semibold';
                }
                return '';

            default:
                return '';
        }
    };

    const handleRecordVitals = async () => {
        // Check if at least one vital is entered
        if (!vitals.temperature && !vitals.bloodPressure && !vitals.heartRate && !vitals.weight && !vitals.respiratoryRate && !vitals.height && !vitals.spo2) {
            toast.warning(t('Please enter at least one vital sign'));
            return;
        }

        try {
            setLoading(true);
            if (!user) return;
            const config = { headers: { Authorization: `Bearer ${user.token}` } };

            if (editingVitalId) {
                // Update existing vital
                await axios.put(
                    `${backendUrl}/api/vitals/${editingVitalId}`,
                    {
                        ...vitals,
                        pulseRate: vitals.heartRate // Map heartRate back to pulseRate
                    },
                    config
                );
                toast.success(t('Vitals updated successfully!'));
                setEditingVitalId(null);
            } else {
                // Create new vital
                await axios.post(
                    `${backendUrl}/api/vitals`,
                    {
                        patientId: selectedPatient._id,
                        encounterId: selectedEncounter._id,
                        ...vitals,
                        pulseRate: vitals.heartRate // Map heartRate back to pulseRate
                    },
                    config
                );
                toast.success(t('Vitals recorded successfully!'));
            }

            // Refresh vitals list
            const { data } = await axios.get(`${backendUrl}/api/vitals/visit/${selectedEncounter._id}`, config);
            setExistingVitals(data);

            setVitals({
                temperature: '', bloodPressure: '', heartRate: '',
                respiratoryRate: '', weight: '', height: '', spo2: '', bmi: ''
            });
            setShowVitalsModal(false);
        } catch (error) {
            console.error(error);
            toast.error(t('Error recording vitals'));
        } finally {
            setLoading(false);
        }
    };



    const fetchEncounterCharges = async (encounterId) => {
        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/encounter-charges/encounter/${encounterId}`, config);
            setEncounterCharges(data);
        } catch (error) {
            console.error(error);
        }
    };

    const fetchDrugAdministrationData = async (encounterId) => {
        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data: prescriptions } = await axios.get(`${backendUrl}/api/prescriptions/visit/${encounterId}`, config);
            const consumableKeywords = ['syringe', 'cannula', 'giving set', 'infusion set', 'needle', 'plaster', 'gloves', 'mask', 'catheter', 'bandage'];
            const filteredPrescriptions = prescriptions.filter(p => p.status === 'dispensed' || p.status === 'pending').map(p => ({
                ...p,
                medicines: p.medicines.filter(m => {
                    const isMedication = m.dosage || m.route || m.frequency;
                    const isConsumable = consumableKeywords.some(keyword => m.name.toLowerCase().includes(keyword));
                    return isMedication && !isConsumable;
                })
            })).filter(p => p.medicines.length > 0);

            setDispensedPrescriptions(filteredPrescriptions);

            const { data: history } = await axios.get(`${backendUrl}/api/drug-administration/visit/${encounterId}`, config);
            setAdministrationHistory(history);
        } catch (error) {
            console.error('Error fetching drug admin data:', error);
        }
    };

    const handleRecordDrugAdmin = async () => {
        if (!adminForm.date || !adminForm.time) {
            toast.error(t('Please select date and time'));
            return;
        }

        // Check if target medicine was stopped/discontinued by doctor
        const targetPrescription = dispensedPrescriptions.find(p => p._id === adminForm.prescriptionId);
        const targetMed = targetPrescription?.medicines?.find(m => (m._id && m._id === adminForm.medicineId) || m.name === adminForm.medicineName);
        if (targetMed?.isDiscontinued) {
            toast.error(t('Cannot administer this medication. It has been stopped by the doctor!'));
            setShowDrugAdminModal(false);
            return;
        }

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const administeredAt = new Date(`${adminForm.date}T${adminForm.time}`);

            await axios.post(`${backendUrl}/api/drug-administration`, {
                visitId: selectedEncounter._id,
                patientId: selectedPatient._id,
                prescriptionId: adminForm.prescriptionId,
                medicineId: adminForm.medicineId,
                medicineName: adminForm.medicineName,
                dosage: adminForm.dosage,
                administeredAt,
                remarks: adminForm.remarks
            }, config);

            toast.success(t('Drug administration recorded'));
            setShowDrugAdminModal(false);
            fetchDrugAdministrationData(selectedEncounter._id);
            setAdminForm({ ...adminForm, remarks: '' });
        } catch (error) {
            console.error(error);
            toast.error(t('Error recording administration'));
        } finally {
            setLoading(false);
        }
    };

    // Returns the correct price tier based on the patient's provider category
    const getChargePrice = (charge, patient) => {
        if (!charge) return 0;
        const provider = patient?.provider || 'Standard';
        if (provider === 'Joud Alkhair Retainership') {
            return charge.joudAlkhairFee ?? charge.retainershipFee ?? charge.standardFee ?? charge.basePrice ?? 0;
        }
        if (['Retainership', 'Corporate Retainership'].includes(provider)) {
            return charge.retainershipFee ?? charge.standardFee ?? charge.basePrice ?? 0;
        }
        if (provider === 'Family Retainership') {
            return charge.familyRetainershipFee ?? charge.retainershipFee ?? charge.standardFee ?? charge.basePrice ?? 0;
        }
        if (provider === 'NHIA') {
            return charge.nhiaFee ?? charge.standardFee ?? charge.basePrice ?? 0;
        }
        if (provider === 'KSCHMA') {
            return charge.kschmaFee ?? charge.standardFee ?? charge.basePrice ?? 0;
        }
        // Standard / cash patients
        return charge.standardFee ?? charge.basePrice ?? 0;
    };

    const handleAddCharge = async () => {
        if (!chargeForm.selectedChargeId) {
            toast.error(t('Please select a service'));
            return;
        }

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };

            if (editingChargeId) {
                await axios.put(
                    `${backendUrl}/api/encounter-charges/${editingChargeId}`,
                    {
                        quantity: chargeForm.quantity,
                        notes: chargeForm.notes
                    },
                    config
                );
                toast.success(t('Charge updated'));
                setEditingChargeId(null);
            } else {
                await axios.post(
                    `${backendUrl}/api/encounter-charges`,
                    {
                        encounterId: selectedEncounter._id,
                        patientId: selectedPatient._id,
                        chargeId: chargeForm.selectedChargeId,
                        quantity: chargeForm.quantity,
                        notes: chargeForm.notes
                    },
                    config
                );
                toast.success(t('Charge added'));
            }

            setChargeForm({ selectedChargeId: '', quantity: 1, notes: '' });
            fetchEncounterCharges(selectedEncounter._id);
            setShowChargesModal(false); // Auto-close modal after submission
        } catch (error) {
            console.error(error);
            toast.error(t('Error saving charge'));
        } finally {
            setLoading(false);
        }
    };

    const handleEditCharge = (charge) => {
        if (charge.status !== 'pending') {
            toast.error(t('Cannot edit processed charges'));
            return;
        }
        setEditingChargeId(charge._id);
        setChargeForm({
            selectedChargeId: charge.charge._id,
            quantity: charge.quantity,
            notes: charge.notes || ''
        });
        setShowChargesModal(true); // Open modal for editing
    };

    const handleDeleteCharge = async (id) => {
        if (!window.confirm(t('Are you sure you want to remove this charge?'))) return;

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            await axios.delete(`${backendUrl}/api/encounter-charges/${id}`, config);
            toast.success(t('Charge removed'));
            fetchEncounterCharges(selectedEncounter._id);
        } catch (error) {
            console.error(error);
            toast.error(t('Error removing charge'));
        } finally {
            setLoading(false);
        }
    };

    const handleCancelChargeEdit = () => {
        setEditingChargeId(null);
        setChargeForm({ selectedChargeId: '', quantity: 1, notes: '' });
    };

    // Nursing Notes CRUD Functions
    // Helper function to save notes to backend
    const saveNotesToBackend = async (notes) => {
        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            await axios.put(`${backendUrl}/api/visits/${selectedEncounter._id}`, {
                nursingNotes: JSON.stringify(notes)
            }, config);
        } catch (error) {
            console.error("Failed to save notes", error);
            toast.error(t('Failed to save note to server'));
        }
    };

    // Nursing Notes CRUD Functions
    const handleAddNote = async () => {
        if (!noteForm.category?.trim() || !noteForm.comment.trim()) {
            toast.error(t('Please enter a category and add a comment'));
            return;
        }

        let updatedNotesList;

        if (noteForm.editingNoteId) {
            // Update existing note
            updatedNotesList = nursingNotesList.map(note =>
                note.id === noteForm.editingNoteId
                    ? {
                        ...note,
                        service: { _id: note.service?._id || '', name: noteForm.category },
                        category: noteForm.category,
                        comment: noteForm.comment,
                        updatedAt: new Date().toISOString()
                    }
                    : note
            );
            toast.success(t('Note updated'));
        } else {
            // Add new note
            const newNote = {
                id: Date.now().toString(), // Temporary ID
                service: { _id: '', name: noteForm.category },
                category: noteForm.category,
                comment: noteForm.comment,
                nurse: { _id: user._id, name: user.name },
                createdAt: new Date().toISOString()
            };
            updatedNotesList = [...nursingNotesList, newNote];
            toast.success(t('Note added'));
        }

        setNursingNotesList(updatedNotesList);
        await saveNotesToBackend(updatedNotesList);

        // Reset form and close modal
        setNoteForm({ category: '', comment: '', editingNoteId: null });
        setShowNurseNoteModal(false);
    };

    const handleEditNote = (note) => {
        setNoteForm({
            category: note.category || note.service?.name || '',
            comment: note.comment,
            editingNoteId: note.id
        });
        setShowNurseNoteModal(true);
    };

    const handleDeleteNote = async (id) => {
        if (!window.confirm(t('Are you sure you want to delete this note?'))) return;
        const updatedNotesList = nursingNotesList.filter(note => note.id !== id);
        setNursingNotesList(updatedNotesList);
        await saveNotesToBackend(updatedNotesList);
        toast.success(t('Note deleted'));
    };

    const handleCancelNoteEdit = () => {
        setNoteForm({ category: '', comment: '', editingNoteId: null });
    };

    // Helper to check if an encounter is active (for Outpatients, check 24h window; for Inpatients, check status)

    const isEncounterActive = (encounter) => {
        if (!encounter) return false;
        const now = new Date();
        const created = new Date(encounter.createdAt);
        const inactiveStatuses = ['completed', 'cancelled', 'discharged'];

        if (inactiveStatuses.includes(encounter.encounterStatus)) {
            return false;
        }
        if (encounter.isActive === false) return false;
        if (encounter.isActive === true) return true;

        if (encounter.type === 'Inpatient') {
            return !inactiveStatuses.includes(encounter.encounterStatus);
        } else {
            // awaiting_services stays active regardless of time window
            if (encounter.encounterStatus === 'awaiting_services') return true;
            const oneDay = 24 * 60 * 60 * 1000;
            const isActiveTime = (now - created) < oneDay;
            return isActiveTime;
        }
    };

    // Check if the selected encounter is read-only
    const isReadOnly = selectedEncounter && !isEncounterActive(selectedEncounter);

    const handleFinishTriage = async () => {
        if (!selectedEncounter || !user || isReadOnly) return;

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };

            // Update Visit Status to 'with_doctor' AND save Nursing Notes & Assigned Physician & Restrictions
            await axios.put(`${backendUrl}/api/visits/${selectedEncounter._id}`, {
                encounterStatus: 'with_doctor',
                consultingPhysician: selectedDoctor, // Set the assigned doctor
                nursingNotes: JSON.stringify(nursingNotesList), // Save structured notes
                needSpeciality,
                specialityClinic: needSpeciality ? (selectedSpecialityClinic || undefined) : undefined,
                needSpecificDoctor: needSpeciality && needSpecificDoctor,
                specificDoctor: (needSpeciality && needSpecificDoctor) ? (selectedSpecificDoctor || undefined) : undefined
            }, config);

            toast.success(t('Triage completed! Patient sent to Doctor.'));

            // Reset states
            setSelectedEncounter(null);
            setNeedSpeciality(false);
            setSelectedSpecialityClinic('');
            setNeedSpecificDoctor(false);
            setSelectedSpecificDoctor('');
            setVitals({
                temperature: '',
                bloodPressure: '',
                heartRate: '',
                respiratoryRate: '',
                weight: '',
                height: '',
                spo2: '',
                bmi: ''
            });
            setNursingNotesList([]);
            setNoteForm({
                category: '',
                comment: '',
                editingNoteId: null
            });
            handleSelectPatient(selectedPatient); // Refresh list
        } catch (error) {
            console.error(error);
            toast.error(t('Error finishing triage'));
        } finally {
            setLoading(false);
        }
    };

    const handleDischarge = async (e, encounter) => {
        e.stopPropagation();
        setEncounterToDischarge(encounter);
        setDischargeNote('');
        setShowDischargeModal(true);
    };

    const handleConfirmDischarge = async () => {
        if (!encounterToDischarge) return;
        if (!dischargeNote.trim()) {
            toast.error(t('Please write a discharge note / summary before discharging.'));
            return;
        }

        const patientBal = encounterToDischarge.patient?.depositBalance ?? selectedPatient?.depositBalance ?? 0;
        if (patientBal < 0) {
            toast.error(
                language === 'fr'
                    ? `Impossible de faire sortir le patient. Un solde négatif de ₦${Math.abs(patientBal).toLocaleString()} doit être réglé avant la sortie.`
                    : `Cannot discharge patient. Negative wallet balance of ₦${Math.abs(patientBal).toLocaleString()} must be settled before discharge.`
            );
            return;
        }

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            await axios.put(`${backendUrl}/api/visits/${encounterToDischarge._id}`, {
                encounterStatus: 'discharged',
                status: 'Discharged',
                dischargeNotes: dischargeNote
            }, config);

            toast.success(t('Patient discharged successfully!'));
            setShowDischargeModal(false);
            setDischargeNote('');

            // Refresh patient encounters if this patient is selected
            if (selectedPatient && (selectedPatient._id === encounterToDischarge.patient._id || selectedPatient._id === encounterToDischarge.patient)) {
                handleSelectPatient(selectedPatient);
            }
        } catch (error) {
            console.error(error);
            const msg = error.response?.data?.message || t('Error discharging patient');
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    };

    const isRetainership = ['Retainership', 'Corporate Retainership', 'Family Retainership', 'Joud Alkhair Retainership'].includes(selectedPatient?.provider);
    const hasPatientDeposit = (selectedPatient?.depositBalance || 0) > 0;
    // Retainership patients are never blocked — charges bill to Retainership account (overdraft allowed)
    const isBlocked = isRetainership ? false : !hasPatientDeposit;

    return (
        <Layout>
            {loading && <LoadingOverlay />}
            <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center gap-2">
                <FaUserMd className="text-pink-600" /> {t('Nursing Station / Triage')}
            </h2>

            {/* Search Patient */}
            <div className="bg-white p-6 rounded shadow mb-6">
                <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                    <FaSearch /> {t('Search Patient')}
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
                                {language === 'fr' ? `Résultats de la recherche (${patients.length}) :` : `Search Results (${patients.length}):`}
                            </p>
                            <button
                                onClick={() => {
                                    setSearchTerm('');
                                    setHasSearched(false);
                                    setPatients([]);
                                }}
                                className="text-xs text-blue-600 hover:underline font-semibold"
                            >
                                ← {t('Back to Active List')}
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
                                    <p className="text-sm text-gray-600">
                                        {t('MRN')}: {patient.mrn} | {t('Age')}: {formatAge(patient.age, language)} | {formatGender(patient.gender)}
                                    </p>
                                </div>
                            ))
                        ) : (
                            <div className="p-4 bg-gray-50 rounded text-center text-gray-500">
                                {language === 'fr'
                                    ? `Aucun patient trouvé correspondant à « ${searchTerm} ».`
                                    : `No patients found matching "${searchTerm}".`}
                            </div>
                        )}
                    </div>
                )}

                {/* Today's Active Encounters for Nurse Triage (Default View before Search, Excluding Inpatient) */}
                {!hasSearched && !selectedPatient && (
                    <div className="mt-4">
                        <div className="flex justify-between items-center mb-3">
                            <h4 className="font-bold text-gray-800 flex items-center gap-2">
                                <FaClock className="text-pink-600" /> {t('Active Patients for Triage (Today)')}
                                <span className="bg-pink-100 text-pink-800 text-xs px-2 py-0.5 rounded-full font-semibold">
                                    {activeVisits.length}
                                </span>
                            </h4>
                            <button
                                onClick={fetchActiveVisits}
                                className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1 font-semibold border px-2 py-1 rounded bg-white hover:bg-gray-50"
                                title={t('Refresh list')}
                            >
                                <FaSync className={loadingVisits ? 'animate-spin' : ''} /> {t('Refresh')}
                            </button>
                        </div>

                        {loadingVisits ? (
                            <div className="p-6 text-center text-gray-500">{t('Loading active triage patients...')}</div>
                        ) : activeVisits.length === 0 ? (
                            <div className="p-6 bg-green-50 text-green-700 rounded text-center border border-green-200 font-medium">
                                ✓ {t('No active non-inpatient encounters found for triage today.')}
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {activeVisits.map(visit => (
                                    <div
                                        key={visit._id}
                                        onClick={() => handleSelectActiveVisit(visit)}
                                        className="p-3 border rounded-lg hover:bg-pink-50 cursor-pointer transition-all border-l-4 border-l-pink-500 bg-white shadow-sm hover:shadow"
                                    >
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <p className="font-bold text-gray-900">{visit.patient?.name}</p>
                                                    <span className="text-xs bg-gray-100 text-gray-700 font-mono px-2 py-0.5 rounded">
                                                        {visit.patient?.mrn}
                                                    </span>
                                                    {visit.isANC && (
                                                        <span className="text-[10px] bg-pink-100 text-pink-800 font-bold px-2 py-0.5 rounded-full">
                                                            🤰 {t('ANC')}
                                                        </span>
                                                    )}
                                                    {visit.patient?.provider && visit.patient.provider !== 'Standard' && (
                                                        <span className="text-[10px] bg-purple-100 text-purple-800 font-semibold px-2 py-0.5 rounded-full">
                                                            {formatProvider(visit.patient.provider)}
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-xs text-gray-600 mt-1 flex items-center gap-3">
                                                    <span><strong className="text-gray-700">{t('Encounter')}:</strong> {formatVisitType(visit.type)}</span>
                                                    <span><strong className="text-gray-700">{t('Time')}:</strong> {new Date(visit.createdAt).toLocaleTimeString(dateLocale, { hour: '2-digit', minute: '2-digit' })}</span>
                                                    <span><strong className="text-gray-700">{t('Status')}:</strong> <span className="capitalize">{formatEncounterStatus(visit.encounterStatus)}</span></span>
                                                </p>
                                            </div>
                                            <div className="flex flex-col items-end gap-1">
                                                <span className={`px-2.5 py-0.5 rounded text-xs font-semibold ${
                                                    visit.waiveConsultationFee
                                                        ? 'bg-blue-100 text-blue-800'
                                                        : (visit.paymentValidated || visit.isANC)
                                                            ? 'bg-green-100 text-green-800'
                                                            : 'bg-yellow-100 text-yellow-800'
                                                }`}>
                                                    {visit.waiveConsultationFee
                                                        ? t('Waived')
                                                        : (visit.paymentValidated || visit.isANC)
                                                            ? (visit.isANC ? t('ANC') : t('Paid'))
                                                            : t('Payment Pending')}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* Selected Patient - Show Encounters */}
                {selectedPatient && !selectedEncounter && (
                    <div>
                        <div className="bg-blue-50 p-4 rounded mb-4">
                            <p className="font-bold text-lg">{selectedPatient.name}</p>
                            <p className="text-sm text-gray-600">{t('MRN')}: {selectedPatient.mrn}</p>
                            <button
                                onClick={() => {
                                    setSelectedPatient(null);
                                    setEncounters([]);
                                }}
                                className="text-blue-600 text-sm mt-2 hover:underline"
                            >
                                ← {t('Change Patient')}
                            </button>
                        </div>

                        <p className="font-semibold text-gray-700 mb-3">{t('Select Recent Encounter:')}</p>
                        {encounters.length === 0 ? (
                            <p className="text-gray-500">{t('No pending encounters for this patient')}</p>
                        ) : (
                            <div className="space-y-2">
                                {encounters.map(encounter => (
                                    <div
                                        key={encounter._id}
                                        onClick={() => handleSelectEncounter(encounter)}
                                        className="p-3 border rounded hover:bg-gray-50 cursor-pointer relative"
                                    >
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <p className="font-semibold flex items-center gap-2">
                                                    {language === 'fr'
                                                        ? `Visite — ${formatVisitType(encounter.type)}`
                                                        : `${encounter.type} Visit`}
                                                    {encounter.isANC && (
                                                        <span className="bg-pink-100 text-pink-700 text-[10px] px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                                                            🤰 {t('ANC')}
                                                        </span>
                                                    )}
                                                </p>
                                                <p className="text-sm text-gray-600">
                                                    {new Date(encounter.createdAt).toLocaleDateString(dateLocale)} - {t('Status')}: {formatEncounterStatus(encounter.encounterStatus)}
                                                </p>
                                            </div>
                                            <div className="flex flex-col items-end gap-2">
                                                <span className={`px-3 py-1 rounded text-sm ${encounter.waiveConsultationFee
                                                    ? 'bg-blue-100 text-blue-800'
                                                    : (encounter.paymentValidated || encounter.isANC)
                                                        ? 'bg-green-100 text-green-800'
                                                        : 'bg-yellow-100 text-yellow-800'
                                                    }`}>
                                                    {encounter.waiveConsultationFee
                                                        ? (language === 'fr'
                                                            ? `Exonéré par ${encounter.waivedBy?.name || encounter.doctor?.name || t('Staff')}`
                                                            : `Waived by ${encounter.waivedBy?.name || encounter.doctor?.name || 'Staff'}`)
                                                        : (encounter.paymentValidated || encounter.isANC)
                                                            ? (encounter.isANC ? t('ANC') : t('Paid'))
                                                            : t('Pending')}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Receipt Validation & Nursing Care */}
            {selectedEncounter && (
                <div className="bg-white p-6 rounded shadow mb-6">
                    <div className="bg-blue-50 p-4 rounded mb-6 flex justify-between items-center">
                        <div>
                            <p className="font-bold flex items-center gap-2">
                                {selectedPatient.name} - {language === 'fr'
                                    ? (selectedEncounter.type === 'ANC Visit' ? t('ANC Visit') : `Visite — ${formatVisitType(selectedEncounter.type)}`)
                                    : (selectedEncounter.type?.endsWith('Visit') ? selectedEncounter.type : `${selectedEncounter.type} Visit`)}
                                {selectedEncounter.isANC && (
                                    <span className="bg-pink-100 text-pink-700 text-xs px-2 py-1 rounded-full font-bold">
                                        🤰 {t('ANC Visit (Payment Bypassed)')}
                                    </span>
                                )}
                            </p>
                            <p className="text-sm text-gray-600">
                                {new Date(selectedEncounter.createdAt).toLocaleDateString(dateLocale)}
                            </p>
                        </div>
                        <button
                            onClick={() => setSelectedEncounter(null)}
                            className="text-blue-600 hover:underline text-sm"
                        >
                            {t('Change Encounter')}
                        </button>
                    </div>

                    {/* Receipt Validation */}
                    {!receiptValidated && (
                        <div className="border-2 border-yellow-300 bg-yellow-50 p-6 rounded mb-6">
                            <h3 className="text-xl font-bold mb-4 flex items-center gap-2 text-yellow-800">
                                <FaCheckCircle /> {t('Validate Payment Receipt')}
                            </h3>
                            <p className="text-sm text-gray-700 mb-4">
                                {t('Please verify that the patient has paid the consultation fee before proceeding.')}
                            </p>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    placeholder={t('Enter Receipt Number (e.g., RCP-123456-7890)')}
                                    className="flex-1 border-2 border-yellow-300 p-3 rounded font-mono"
                                    value={receiptNumber}
                                    onChange={(e) => setReceiptNumber(e.target.value.toUpperCase())}
                                />
                                <button
                                    onClick={handleValidateReceipt}
                                    className="bg-yellow-600 text-white px-6 py-3 rounded hover:bg-yellow-700 font-semibold"
                                >
                                    {t('Validate Receipt')}
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Nursing Care Form */}
                    {receiptValidated && (
                        <div>
                            <div className="bg-green-50 p-4 rounded mb-6">
                                <p className="text-green-700 font-semibold flex items-center gap-2">
                                    <FaCheckCircle /> {selectedEncounter.isANC
                                        ? t('ANC Visit - Payment Verification Bypassed')
                                        : (language === 'fr'
                                            ? `Paiement validé - Reçu n° ${receiptNumber}`
                                            : `Payment Validated - Receipt #${receiptNumber}`)}
                                </p>
                            </div>

                            {/* Existing Vitals History */}
                            {existingVitals.length > 0 && (
                                <div className="mb-6 border rounded p-4">
                                    <h4 className="font-bold text-gray-700 mb-2">{t('Previous Vitals for this Visit:')}</h4>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-sm text-left">
                                            <thead className="bg-gray-100">
                                                <tr>
                                                    <th className="p-2">{t('Time')}</th>
                                                    <th className="p-2">{t('BP (mmHg)')}</th>
                                                    <th className="p-2">{t('Temp (°C)')}</th>
                                                    <th className="p-2">{t('HR (bpm)')}</th>
                                                    <th className="p-2">{t('RR (/min)')}</th>
                                                    <th className="p-2">{t('SpO2 (%)')}</th>
                                                    <th className="p-2">{t('Wt (kg)')}</th>
                                                    <th className="p-2">{t('Ht (cm)')}</th>
                                                    <th className="p-2">{t('BMI (kg/m²)')}</th>
                                                    <th className="p-2">{t('Nurse')}</th>
                                                    <th className="p-2">{t('Action')}</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {existingVitals.map((v, idx) => {
                                                    const bmi = v.bmi || calculateBMI(v.weight, v.height);
                                                    return (
                                                        <tr key={idx} className="border-b">
                                                            <td className="p-2">{new Date(v.createdAt).toLocaleTimeString(dateLocale)}</td>
                                                            <td className={`p-2 ${getVitalColorClass('bloodPressure', v.bloodPressure)}`}>
                                                                {v.bloodPressure || '-'}
                                                            </td>
                                                            <td className={`p-2 ${getVitalColorClass('temperature', v.temperature)}`}>
                                                                {v.temperature ? `${v.temperature}` : '-'}
                                                            </td>
                                                            <td className={`p-2 ${getVitalColorClass('heartRate', v.pulseRate)}`}>
                                                                {v.pulseRate || '-'}
                                                            </td>
                                                            <td className={`p-2 ${getVitalColorClass('respiratoryRate', v.respiratoryRate)}`}>
                                                                {v.respiratoryRate || '-'}
                                                            </td>
                                                            <td className={`p-2 ${getVitalColorClass('spo2', v.spo2)}`}>
                                                                {v.spo2 ? `${v.spo2}` : '-'}
                                                            </td>
                                                            <td className="p-2">{v.weight || '-'}</td>
                                                            <td className="p-2">{v.height || '-'}</td>
                                                            <td className={`p-2 font-semibold ${bmi ? (
                                                                parseFloat(bmi) < 18.5 ? 'text-yellow-600' :
                                                                    parseFloat(bmi) < 25 ? 'text-green-600' :
                                                                        parseFloat(bmi) < 30 ? 'text-orange-500' :
                                                                            parseFloat(bmi) < 35 ? 'text-orange-700' :
                                                                                parseFloat(bmi) < 40 ? 'text-red-500' :
                                                                                    parseFloat(bmi) < 50 ? 'text-red-700' :
                                                                                        'text-purple-700'
                                                            ) : ''
                                                                }`}>
                                                                {bmi ? `${bmi} (${parseFloat(bmi) < 18.5 ? t('Underweight') :
                                                                    parseFloat(bmi) < 25 ? t('Normal') :
                                                                        parseFloat(bmi) < 30 ? t('Overweight') :
                                                                            parseFloat(bmi) < 35 ? t('Grade I Obese') :
                                                                                parseFloat(bmi) < 40 ? t('Grade II Obese') :
                                                                                    parseFloat(bmi) < 50 ? t('Morbidly Obese') :
                                                                                        t('Super Obese')})` : '-'}
                                                            </td>
                                                            <td className="p-2">{v.nurse?.name || t('Unknown')}</td>
                                                            <td className="p-2">
                                                                {(!isReadOnly) && (
                                                                    <button
                                                                        onClick={() => handleEditVital(v)}
                                                                        className="text-blue-600 hover:underline text-xs"
                                                                    >
                                                                        {t('Edit')}
                                                                    </button>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}

                            {/* Drug Observation Chart - Only for Admitted Inpatients */}
                            {((selectedEncounter.type === 'Inpatient' || selectedEncounter.encounterStatus === 'admitted' || selectedEncounter.status === 'Admitted' || Boolean(selectedEncounter.ward)) && selectedEncounter.encounterStatus !== 'discharged' && selectedEncounter.encounterStatus !== 'cancelled') && (
                                <div className="mb-8">
                                    <div className="bg-gradient-to-r from-blue-700 to-blue-600 text-white p-3 rounded-t-lg flex justify-between items-center shadow-md">
                                        <h4 className="font-bold flex items-center gap-2">
                                            <FaTable /> {t('Drug Observation Chart')}
                                        </h4>
                                        <div className="flex items-center gap-3">
                                            <span className="text-[10px] bg-blue-500/50 px-2 py-0.5 rounded-full uppercase tracking-widest font-bold border border-blue-400/30">{t('Prescribed')}</span>
                                        </div>
                                    </div>

                                    <div className="bg-white border-x border-b border-blue-200 rounded-b-lg shadow-sm overflow-hidden">
                                        {dispensedPrescriptions.length === 0 ? (
                                            <div className="p-8 text-center text-gray-400 italic text-sm">
                                                {t('No prescribed medications found.')}
                                            </div>
                                        ) : (
                                            <div className="">
                                                {/* Group administrations by Day */}
                                                {(() => {
                                                    const admissionDate = new Date(selectedEncounter.admissionDate || selectedEncounter.createdAt);
                                                    admissionDate.setHours(0, 0, 0, 0);

                                                    // Get all unique dates from history, and today
                                                    const historyDates = [...new Set(administrationHistory.map(h => {
                                                        const d = new Date(h.administeredAt);
                                                        d.setHours(0, 0, 0, 0);
                                                        return d.getTime();
                                                    }))];

                                                    const today = new Date();
                                                    today.setHours(0, 0, 0, 0);
                                                    if (!historyDates.includes(today.getTime())) {
                                                        historyDates.push(today.getTime());
                                                    }

                                                    return historyDates.sort().reverse().map((dateTimestamp, idx) => {
                                                        const currentDate = new Date(dateTimestamp);
                                                        const diffTime = dateTimestamp - admissionDate.getTime();
                                                        const dayNum = Math.floor(diffTime / (1000 * 60 * 60 * 24)) + 1;
                                                        const isExpanded = expandedDays[dateTimestamp] !== false; // Default to true if not explicitly false

                                                        const dayHistory = administrationHistory.filter(h => {
                                                            const d = new Date(h.administeredAt);
                                                            d.setHours(0, 0, 0, 0);
                                                            return d.getTime() === dateTimestamp;
                                                        });

                                                        const dayTimes = [...new Set(dayHistory.map(h =>
                                                            new Date(h.administeredAt).toLocaleTimeString(dateLocale, { hour: '2-digit', minute: '2-digit' })
                                                        ))].sort();

                                                        return (
                                                            <div key={dateTimestamp} className="border-b last:border-0">
                                                                <button
                                                                    onClick={() => setExpandedDays(prev => ({ ...prev, [dateTimestamp]: !isExpanded }))}
                                                                    className="w-full bg-gray-50/50 px-4 py-2 hover:bg-blue-50 transition-colors flex items-center justify-between text-blue-900 border-b border-gray-100"
                                                                >
                                                                    <div className="flex items-center gap-3">
                                                                        {isExpanded ? <FaChevronDown size={12} className="text-blue-400" /> : <FaChevronRight size={12} className="text-blue-400" />}
                                                                        <span className="font-bold text-sm">
                                                                            {language === 'fr' ? `Jour ${dayNum}` : `Day ${dayNum}`}{' '}
                                                                            <span className="text-gray-400 font-normal ml-2">({currentDate.toLocaleDateString(dateLocale)})</span>
                                                                        </span>
                                                                        {dayNum === 1 && <span className="text-[9px] bg-blue-100 text-blue-600 px-1.5 py-0.5 rounded font-bold uppercase">{t('Admission')}</span>}
                                                                        {dateTimestamp === today.getTime() && <span className="text-[9px] bg-green-100 text-green-600 px-1.5 py-0.5 rounded font-bold uppercase">{t('Today')}</span>}
                                                                    </div>
                                                                    <div className="text-[10px] text-gray-500 font-medium">
                                                                        {language === 'fr'
                                                                            ? `${dayHistory.length} administration${dayHistory.length > 1 ? 's' : ''} enregistrée${dayHistory.length > 1 ? 's' : ''}`
                                                                            : `${dayHistory.length} Administrations recorded`}
                                                                    </div>
                                                                </button>

                                                                {isExpanded && (
                                                                    <div className="overflow-x-auto">
                                                                        <table className="w-full text-xs text-left border-collapse">
                                                                            <thead className="bg-gray-100/50 border-b">
                                                                                <tr>
                                                                                    <th className="p-2 border-r font-bold text-gray-600 w-64">{t('Medication')}</th>
                                                                                    {dayTimes.map(timeStr => (
                                                                                        <th key={timeStr} className="p-2 border-r font-bold text-gray-600 text-center min-w-[70px]">
                                                                                            {timeStr}
                                                                                        </th>
                                                                                    ))}
                                                                                    <th className="p-2 border-r font-bold text-green-700 text-center w-16 bg-green-50/30">{t('Action')}</th>
                                                                                </tr>
                                                                            </thead>
                                                                            <tbody>
                                                                                {(() => {
                                                                                    let overallRowIdx = 0;
                                                                                    return dispensedPrescriptions.flatMap(p => p.medicines.map(m => {
                                                                                        const isFirstRow = overallRowIdx === 0;
                                                                                        overallRowIdx++;
                                                                                        const stoppedByName = (typeof m.discontinuedBy === 'object' && m.discontinuedBy?.name)
                                                                                            ? m.discontinuedBy.name
                                                                                            : (m.discontinuedBy && user && (m.discontinuedBy === user._id || m.discontinuedBy.toString() === user._id.toString())
                                                                                                ? user.name
                                                                                                : (user?.role === 'doctor' ? user.name : t('Doctor')));
                                                                                        return (
                                                                                            <tr key={`${p._id}-${m._id || m.name}`} className={`border-b last:border-0 transition-colors ${m.isDiscontinued ? 'bg-red-50/40 border-l-4 border-l-red-500' : 'hover:bg-blue-50/10'}`}>
                                                                                                <td className="p-2 border-r">
                                                                                                    <div className="font-bold text-blue-950 leading-tight flex items-center justify-between gap-2">
                                                                                                        <div className="flex items-center gap-2 flex-wrap">
                                                                                                            <span className={m.isDiscontinued ? 'line-through text-red-700 font-bold' : ''}>{m.name}</span>
                                                                                                            {m.buyOutside && (
                                                                                                                <span className="text-[9px] bg-orange-100 text-orange-800 px-1.5 py-0.5 rounded border border-orange-200 uppercase font-black">
                                                                                                                    {t('Buy Outside')}
                                                                                                                </span>
                                                                                                            )}
                                                                                                            {m.isDiscontinued && (
                                                                                                                <span className="text-[9px] bg-red-100 text-red-800 px-2 py-0.5 rounded border border-red-300 font-bold uppercase tracking-wide flex items-center gap-1">
                                                                                                                    🛑 {language === 'fr'
                                                                                                                        ? `ARRÊTÉ PAR ${stoppedByName.toUpperCase().startsWith('DR') ? stoppedByName.toUpperCase() : `DR ${stoppedByName.toUpperCase()}`}`
                                                                                                                        : `STOPPED BY ${stoppedByName.toUpperCase().startsWith('DR') ? stoppedByName.toUpperCase() : `DR. ${stoppedByName.toUpperCase()}`}`}
                                                                                                                </span>
                                                                                                            )}
                                                                                                        </div>

                                                                                                        {/* Doctor Stop / Discontinue Checkbox */}
                                                                                                        {user.role === 'doctor' && (
                                                                                                            <label className="flex items-center gap-1.5 text-[10px] font-bold text-red-700 hover:text-red-800 bg-red-50 hover:bg-red-100 px-2 py-1 rounded border border-red-200 cursor-pointer transition shadow-2xs ml-auto whitespace-nowrap">
                                                                                                                <input
                                                                                                                    type="checkbox"
                                                                                                                    checked={!!m.isDiscontinued}
                                                                                                                    onChange={() => {
                                                                                                                        const medIdx = p.medicines.findIndex(item => (item._id && item._id === m._id) || item.name === m.name);
                                                                                                                        if (!m.isDiscontinued) {
                                                                                                                            setStopDrugTarget({
                                                                                                                                prescriptionId: p._id,
                                                                                                                                medIndex: medIdx >= 0 ? medIdx : 0,
                                                                                                                                medName: m.name
                                                                                                                            });
                                                                                                                            setStopDrugReason('');
                                                                                                                            setShowStopDrugModal(true);
                                                                                                                        } else {
                                                                                                                            handleToggleReactivateDrug(p._id, medIdx >= 0 ? medIdx : 0);
                                                                                                                        }
                                                                                                                    }}
                                                                                                                    className="accent-red-600 w-3.5 h-3.5 cursor-pointer"
                                                                                                                />
                                                                                                                <span>{m.isDiscontinued ? t('Stopped') : t('Stop Drug')}</span>
                                                                                                            </label>
                                                                                                        )}
                                                                                                    </div>
                                                                                                    <div className="text-[9px] text-gray-500 flex flex-wrap items-center gap-1 mt-0.5">
                                                                                                        <span className="font-medium text-gray-700">{t('Strength')}: {m.dosage}</span>
                                                                                                        <span>|</span>
                                                                                                        <span className="font-medium text-gray-700">{m.frequency}</span>
                                                                                                        {m.route && <><span className="text-orange-500 font-bold px-1 rounded uppercase bg-orange-50 text-[8px] border border-orange-100">{m.route}</span></>}
                                                                                                        <span className="text-purple-700 font-semibold text-[8px] bg-purple-50 px-1 rounded border border-purple-100">{t('Dosage')}: {m.dosageText || t('As directed')}</span>
                                                                                                        <span className="text-blue-600 italic text-[8px]">{t('Note')}: {m.note || t('None')}</span>
                                                                                                    </div>
                                                                                                    {m.isDiscontinued && (
                                                                                                        <div className="mt-1 bg-red-50 border-l-2 border-red-500 text-red-800 px-2 py-1 rounded-r text-[10px] flex items-center gap-1.5 font-medium shadow-2xs">
                                                                                                            <span className="font-bold text-red-700">{t('Reason')}:</span>
                                                                                                            <span className="italic font-normal">{m.discontinueReason || t('No reason specified')}</span>
                                                                                                        </div>
                                                                                                    )}
                                                                                                </td>
                                                                                                {dayTimes.map(timeStr => {
                                                                                                    const admin = dayHistory.find(h =>
                                                                                                        new Date(h.administeredAt).toLocaleTimeString(dateLocale, { hour: '2-digit', minute: '2-digit' }) === timeStr &&
                                                                                                        ((h.medicineId && m._id && h.medicineId === m._id) || h.medicineName === m.name)
                                                                                                    );
                                                                                                    return (
                                                                                                        <td key={timeStr} className="p-2 border-r text-center">
                                                                                                            {admin ? (
                                                                                                                <div className="inline-flex flex-col items-center justify-center p-1 rounded-md bg-green-50 border border-green-200 shadow-sm group relative cursor-help">
                                                                                                                    <div className="flex items-center gap-0.5">
                                                                                                                        <span className="font-black text-[8px] text-green-700 uppercase tracking-tighter">{t('Given')}</span>
                                                                                                                        {admin.remarks && <FaCommentAlt size={7} className="text-green-600 ml-0.5" title={t('Comment recorded')} />}
                                                                                                                    </div>
                                                                                                                    <span className="text-[7px] text-green-600 leading-none">{getNurseFirstName(admin.nurse?.name, t('Unknown'))}</span>
                                                                                                                    {isFirstRow ? (
                                                                                                                        <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-52 bg-gray-900 border border-gray-700 text-white p-2.5 rounded-lg text-[9px] hidden group-hover:block z-50 shadow-2xl backdrop-blur-sm text-left">
                                                                                                                            <div className="text-white font-bold mb-1" style={{ color: '#ffffff' }}>
                                                                                                                                {t('Administered by')}: {admin.nurse?.name || t('Unknown')}
                                                                                                                            </div>
                                                                                                                            <div className="text-gray-300 text-[8.5px]">
                                                                                                                                {t('Time')}: {new Date(admin.administeredAt).toLocaleTimeString(dateLocale, { hour: '2-digit', minute: '2-digit' })}
                                                                                                                            </div>
                                                                                                                            {admin.remarks && (
                                                                                                                                <div className="text-gray-200 break-words mt-1 border-t border-gray-700 pt-1 font-medium">
                                                                                                                                    {t('Comment')}: {admin.remarks}
                                                                                                                                </div>
                                                                                                                            )}
                                                                                                                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 border-4 border-transparent border-b-gray-900"></div>
                                                                                                                        </div>
                                                                                                                    ) : (
                                                                                                                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-52 bg-gray-900 border border-gray-700 text-white p-2.5 rounded-lg text-[9px] hidden group-hover:block z-50 shadow-2xl backdrop-blur-sm text-left">
                                                                                                                            <div className="text-white font-bold mb-1" style={{ color: '#ffffff' }}>
                                                                                                                                {t('Administered by')}: {admin.nurse?.name || t('Unknown')}
                                                                                                                            </div>
                                                                                                                            <div className="text-gray-300 text-[8.5px]">
                                                                                                                                {t('Time')}: {new Date(admin.administeredAt).toLocaleTimeString(dateLocale, { hour: '2-digit', minute: '2-digit' })}
                                                                                                                            </div>
                                                                                                                            {admin.remarks && (
                                                                                                                                <div className="text-gray-200 break-words mt-1 border-t border-gray-700 pt-1 font-medium">
                                                                                                                                    {t('Comment')}: {admin.remarks}
                                                                                                                                </div>
                                                                                                                            )}
                                                                                                                            <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900"></div>
                                                                                                                        </div>
                                                                                                                    )}
                                                                                                                </div>
                                                                                                            ) : <span className="text-gray-200">-</span>}
                                                                                                        </td>
                                                                                                    );
                                                                                                })}
                                                                                                {(() => {
                                                                                                    const medAdminOnDate = dayHistory.filter(h => (h.medicineId && m._id && h.medicineId === m._id) || h.medicineName === m.name);
                                                                                                    const isServedOnDate = medAdminOnDate.length > 0;
                                                                                                    const isPastDate = dateTimestamp < today.getTime();

                                                                                                    return (
                                                                                                        <td className={`p-2 text-center ${m.isDiscontinued ? 'bg-red-50/40' : (isServedOnDate ? 'bg-blue-50/20' : 'bg-green-50/20')}`}>
                                                                                                            {m.isDiscontinued ? (
                                                                                                                <div className="flex flex-col items-center justify-center">
                                                                                                                    <button
                                                                                                                        disabled
                                                                                                                        className="w-6 h-6 flex items-center justify-center mx-auto bg-red-200 text-red-700 rounded-md cursor-not-allowed shadow-sm border border-red-300"
                                                                                                                        title={t('Medication stopped by doctor. Cannot administer.')}
                                                                                                                    >
                                                                                                                        <FaTimes size={10} />
                                                                                                                    </button>
                                                                                                                    <span className="text-[7px] font-black text-red-600 uppercase mt-0.5">{t('STOPPED')}</span>
                                                                                                                </div>
                                                                                                            ) : isPastDate ? (
                                                                                                                <div className="flex flex-col items-center justify-center">
                                                                                                                    <button
                                                                                                                        disabled
                                                                                                                        className="w-6 h-6 flex items-center justify-center mx-auto bg-gray-200 text-gray-400 rounded-md cursor-not-allowed border border-gray-300 shadow-2xs"
                                                                                                                        title={isServedOnDate
                                                                                                                            ? (language === 'fr'
                                                                                                                                ? `${medAdminOnDate.length} dose(s) administrée(s) à cette date`
                                                                                                                                : `${medAdminOnDate.length} dose(s) served on this date`)
                                                                                                                            : t('Past date. Serving disabled.')}
                                                                                                                    >
                                                                                                                        <FaCheck size={10} className="text-gray-500" />
                                                                                                                    </button>
                                                                                                                    <span className="text-[7px] font-bold text-gray-500 uppercase mt-0.5">
                                                                                                                        {isServedOnDate
                                                                                                                            ? (language === 'fr' ? `ADMINISTRÉ (${medAdminOnDate.length})` : `SERVED (${medAdminOnDate.length})`)
                                                                                                                            : t('PASSED')}
                                                                                                                    </span>
                                                                                                                </div>
                                                                                                            ) : (
                                                                                                                !isReadOnly && (
                                                                                                                    <div className="flex flex-col items-center justify-center gap-0.5">
                                                                                                                        <button
                                                                                                                            onClick={() => {
                                                                                                                                const d = new Date(dateTimestamp);
                                                                                                                                const dateStr = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
                                                                                                                                setAdminForm({
                                                                                                                                    ...adminForm,
                                                                                                                                    prescriptionId: p._id,
                                                                                                                                    medicineId: m._id || m.name,
                                                                                                                                    medicineName: m.name,
                                                                                                                                    dosage: m.dosage || '',
                                                                                                                                    date: dateStr,
                                                                                                                                    time: new Date().toTimeString().slice(0, 5),
                                                                                                                                    remarks: ''
                                                                                                                                });
                                                                                                                                setShowDrugAdminModal(true);
                                                                                                                            }}
                                                                                                                            className="w-6 h-6 flex items-center justify-center mx-auto bg-green-600 hover:bg-green-700 text-white rounded-md transition hover:scale-110 shadow-sm"
                                                                                                                            title={isServedOnDate
                                                                                                                                ? (language === 'fr'
                                                                                                                                    ? `Administré ${medAdminOnDate.length} fois aujourd’hui. Cliquer pour administrer une autre dose.`
                                                                                                                                    : `Served ${medAdminOnDate.length} time(s) today. Click to serve another dose.`)
                                                                                                                                : t('Record Dose / Serve Medication')}
                                                                                                                        >
                                                                                                                            <FaPlus size={8} />
                                                                                                                        </button>
                                                                                                                        <span className={`text-[7px] font-extrabold uppercase mt-0.5 ${isServedOnDate ? 'text-blue-700' : 'text-green-700'}`}>
                                                                                                                            {isServedOnDate
                                                                                                                                ? (language === 'fr' ? `ADMINISTRÉ (${medAdminOnDate.length})` : `SERVED (${medAdminOnDate.length})`)
                                                                                                                                : t('SERVE')}
                                                                                                                        </span>
                                                                                                                    </div>
                                                                                                                )
                                                                                                            )}
                                                                                                        </td>
                                                                                                    );
                                                                                                })()}
                                                                                            </tr>
                                                                                        );
                                                                                    }));
                                                                                })()}
                                                                            </tbody>
                                                                        </table>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        );
                                                    });
                                                })()}
                                            </div>
                                        )}
                                        <div className="p-3 bg-gray-50/80 text-[10px] text-gray-500 flex items-center gap-2 border-t border-blue-100 italic">
                                            <FaClock className="text-blue-400" /> {t('Compact observation chart. Prescribed and dispensed medications are displayed.')}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Doctor Order Tasks for Nursing Action */}
                            {selectedEncounter && (
                                <div className="mb-6 bg-indigo-50/70 p-4 rounded-lg border border-indigo-200 shadow-sm">
                                    <div className="flex justify-between items-center mb-3">
                                        <h4 className="text-sm font-bold text-indigo-900 flex items-center gap-2">
                                            <FaClipboardList className="text-indigo-600" /> {t('Doctor Order Tasks & Instructions')}
                                        </h4>
                                        {selectedEncounter.orderTasks && selectedEncounter.orderTasks.length > 0 && (
                                            <span className="text-xs font-semibold px-2.5 py-0.5 bg-indigo-200 text-indigo-800 rounded-full">
                                                {language === 'fr'
                                                    ? `${selectedEncounter.orderTasks.filter(task => task.status === 'Pending').length} en attente`
                                                    : `${selectedEncounter.orderTasks.filter(task => task.status === 'Pending').length} Pending`}
                                            </span>
                                        )}
                                    </div>

                                    {(!selectedEncounter.orderTasks || selectedEncounter.orderTasks.length === 0) ? (
                                        <p className="text-xs text-gray-500 italic bg-white p-3 rounded border border-indigo-100">
                                            {t('No order tasks recorded by doctor for this encounter yet.')}
                                        </p>
                                    ) : (
                                        <div className="space-y-3">
                                            {selectedEncounter.orderTasks.map((task, idx) => {
                                                const isCompleted = task.status === 'Completed';
                                                return (
                                                    <div key={task._id || idx} className={`p-3.5 rounded-lg border bg-white shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3 ${isCompleted ? 'border-green-300 bg-green-50/30' : 'border-indigo-200'}`}>
                                                        <div className="space-y-1.5 flex-1">
                                                            <div className="flex items-center gap-2 flex-wrap">
                                                                <span className={`text-xs font-bold px-2.5 py-0.5 rounded ${isCompleted ? 'bg-green-100 text-green-800 border border-green-300' : 'bg-amber-100 text-amber-800 border border-amber-300'}`}>
                                                                    {formatOrderType(task.orderType)}
                                                                </span>
                                                                {task.orderType === 'Others' && task.customOrderTask && (
                                                                    <span className="text-xs font-bold text-gray-800 bg-gray-100 px-2 py-0.5 rounded border border-gray-200">
                                                                        {t('Task')}: {task.customOrderTask}
                                                                    </span>
                                                                )}
                                                                {task.expectedDischargeDate && (
                                                                    <span className="text-xs font-bold text-blue-800 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                                                                        {t('Expected Discharge')}: {new Date(task.expectedDischargeDate).toLocaleDateString(dateLocale)}
                                                                    </span>
                                                                )}
                                                                <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${isCompleted ? 'bg-green-600 text-white' : 'bg-amber-500 text-white'}`}>
                                                                    {formatOrderTaskStatus(task.status)}
                                                                </span>
                                                            </div>

                                                            <div className="bg-gray-50 p-2.5 rounded border border-gray-200 mt-1">
                                                                <span className="text-[10px] text-gray-500 font-bold uppercase tracking-wider block mb-0.5">{t('Doctor Instructions:')}</span>
                                                                <p className="text-xs text-gray-800 font-medium whitespace-pre-line">
                                                                    {task.instructions}
                                                                </p>
                                                            </div>

                                                            {isCompleted && task.nurseComment && (
                                                                <div className="bg-green-50 p-2.5 rounded border border-green-200 mt-1.5 shadow-2xs">
                                                                    <span className="text-[10px] text-green-800 font-extrabold uppercase tracking-wider flex items-center gap-1 mb-0.5">
                                                                        💬 {t('Nurse Execution Notes / Comments:')}
                                                                    </span>
                                                                    <p className="text-xs text-green-950 font-medium whitespace-pre-line">
                                                                        {task.nurseComment}
                                                                    </p>
                                                                </div>
                                                            )}

                                                            <div className="flex items-center gap-3 text-[11px] text-gray-500 pt-1 flex-wrap">
                                                                <span>{t('Doctor')}: <strong className="text-gray-700">{task.doctorName || task.doctor?.name || t('Doctor')}</strong></span>
                                                                <span>{t('Ordered')}: {new Date(task.createdAt).toLocaleString(dateLocale)}</span>

                                                                {task.updatedByName && (
                                                                    <span className="text-amber-800 font-bold bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                                                        {language === 'fr' ? (
                                                                            <>• Modifié par Dr <strong>{task.updatedByName.replace(/^Dr\.\s*/i, '')}</strong> le {new Date(task.updatedAt).toLocaleString(dateLocale)}</>
                                                                        ) : (
                                                                            <>• Modified by Dr. <strong>{task.updatedByName.replace(/^Dr\.\s*/i, '')}</strong> at {new Date(task.updatedAt).toLocaleString(dateLocale)}</>
                                                                        )}
                                                                    </span>
                                                                )}
                                                                {isCompleted && (
                                                                    <span className="text-green-700 font-medium bg-green-100/80 px-2 py-0.5 rounded border border-green-200 text-[11px]">
                                                                        {language === 'fr' ? (
                                                                            <>• Terminé par l’infirmier(ère) <strong>{task.completedByName || task.completedBy?.name || t('Nurse')}</strong> le {new Date(task.completedAt).toLocaleString(dateLocale)}</>
                                                                        ) : (
                                                                            <>• Completed by Nurse <strong>{task.completedByName || task.completedBy?.name || 'Nurse'}</strong> at {new Date(task.completedAt).toLocaleString(dateLocale)}</>
                                                                        )}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>

                                                        {user && ['nurse', 'matron'].includes(user.role) && (
                                                            <div className="flex items-center gap-2 self-start md:self-center">
                                                                {!isCompleted ? (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setTaskToComplete(task);
                                                                            setNurseTaskComment('');
                                                                            setShowCompleteTaskModal(true);
                                                                        }}
                                                                        className="px-3.5 py-2 text-xs bg-green-600 text-white font-bold rounded-lg hover:bg-green-700 transition flex items-center gap-1.5 shadow-sm active:scale-95"
                                                                    >
                                                                        <FaCheckCircle /> {t('Mark as Completed')}
                                                                    </button>
                                                                ) : (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleUpdateOrderTaskStatus(task._id, 'Pending')}
                                                                        className="px-2.5 py-1 text-[11px] bg-gray-200 text-gray-700 font-semibold rounded hover:bg-gray-300 transition"
                                                                    >
                                                                        {t('Re-open Task')}
                                                                    </button>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Speciality Restrictions */}
                            <div className="mb-6 bg-blue-50 p-4 rounded-lg border border-blue-200">
                                <label className="flex items-center gap-3 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={needSpeciality}
                                        onChange={(e) => {
                                            setNeedSpeciality(e.target.checked);
                                            if (!e.target.checked) {
                                                setSelectedSpecialityClinic('');
                                                setNeedSpecificDoctor(false);
                                                setSelectedSpecificDoctor('');
                                            }
                                        }}
                                        className="w-5 h-5 accent-blue-600"
                                    />
                                    <div>
                                        <p className="font-bold text-blue-800 text-sm">🏥 {t('Need Speciality Clinic Restriction?')}</p>
                                        <p className="text-xs text-blue-600 mt-0.5">{t('Restrict search and visibility of this patient to doctors within a specific clinic.')}</p>
                                    </div>
                                </label>

                                {needSpeciality && (
                                    <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-semibold mb-1 text-blue-900">{t('Select Speciality Clinic')}</label>
                                            <select
                                                className="w-full border p-2 rounded bg-white text-sm"
                                                value={selectedSpecialityClinic}
                                                onChange={(e) => {
                                                    setSelectedSpecialityClinic(e.target.value);
                                                    setNeedSpecificDoctor(false);
                                                    setSelectedSpecificDoctor('');
                                                    setSelectedDoctor(''); // reset consulting doctor
                                                }}
                                            >
                                                <option value="">{t('-- Select Speciality Clinic --')}</option>
                                                {specialityClinics.map(sc => (
                                                    <option key={sc._id} value={sc._id}>
                                                        {sc.name} ({sc.department})
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        {selectedSpecialityClinic && (
                                            <div className="flex flex-col justify-end">
                                                <label className="flex items-center gap-3 cursor-pointer p-2 border rounded bg-white border-blue-200">
                                                    <input
                                                        type="checkbox"
                                                        checked={needSpecificDoctor}
                                                        onChange={(e) => {
                                                            setNeedSpecificDoctor(e.target.checked);
                                                            if (!e.target.checked) {
                                                                setSelectedSpecificDoctor('');
                                                            } else {
                                                                setSelectedDoctor(''); // reset consulting doctor
                                                            }
                                                        }}
                                                        className="w-4 h-4 accent-indigo-600"
                                                    />
                                                    <div>
                                                        <p className="font-semibold text-indigo-900 text-xs">{t('Need Specific Doctor?')}</p>
                                                        <p className="text-[10px] text-indigo-600">{t('Restrict access to a single doctor.')}</p>
                                                    </div>
                                                </label>
                                            </div>
                                        )}

                                        {needSpecificDoctor && selectedSpecialityClinic && (
                                            <div className="md:col-span-2">
                                                <label className="block text-sm font-semibold mb-1 text-indigo-900">{t('Select Specific Doctor')}</label>
                                                <select
                                                    className="w-full border p-2 rounded bg-white text-sm"
                                                    value={selectedSpecificDoctor}
                                                    onChange={(e) => {
                                                        setSelectedSpecificDoctor(e.target.value);
                                                        setSelectedDoctor(e.target.value); // Specific doctor is also the consulting physician
                                                    }}
                                                >
                                                    <option value="">{t('-- Select Doctor --')}</option>
                                                    {doctors
                                                        .filter(doc => (doc.assignedSpecialityClinic?._id || doc.assignedSpecialityClinic) === selectedSpecialityClinic)
                                                        .map(doc => (
                                                            <option key={doc._id} value={doc._id}>
                                                                {doc.name}
                                                            </option>
                                                        ))
                                                    }
                                                </select>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Assign Physician */}
                            {!needSpecificDoctor && (
                                <div className="mb-6">
                                    <label className="block text-gray-700 mb-2 font-semibold">
                                        {t('Assign Consulting Physician')} *
                                    </label>
                                    <select
                                        className="w-full border p-3 rounded bg-white"
                                        value={selectedDoctor}
                                        onChange={(e) => setSelectedDoctor(e.target.value)}
                                        required
                                    >
                                        <option value="">{t('-- Select Doctor --')}</option>
                                        {doctors
                                            .filter(doc => {
                                                if (needSpeciality && selectedSpecialityClinic) {
                                                    return (doc.assignedSpecialityClinic?._id || doc.assignedSpecialityClinic) === selectedSpecialityClinic;
                                                }
                                                return true;
                                            })
                                            .map(doctor => (
                                                <option key={doctor._id} value={doctor._id}>
                                                    {doctor.name}
                                                </option>
                                            ))}
                                    </select>
                                </div>
                            )}

                            {/* Vitals Modal moved below */}

                            {/* Nursing Charges - Button to open modal */}
                            <div className="mb-6">
                                <div className="flex justify-between items-center mb-3">
                                    <h4 className="font-bold text-lg flex items-center gap-2">
                                        <FaMoneyBillWave className="text-green-600" /> {t('Nursing Service Charges')}
                                    </h4>
                                    <div className="flex gap-2">
                                        {!isReadOnly && (
                                            <>
                                                <button
                                                    onClick={() => navigate(`/patient/${selectedPatient?._id}`)}
                                                    className="bg-orange-600 text-white px-4 py-2 rounded hover:bg-orange-700 flex items-center gap-2 text-sm shadow-sm transition-all"
                                                >
                                                    <FaHistory /> {t('View Clinical History')}
                                                </button>
                                                {(selectedEncounter.type === 'ANC Visit' || selectedEncounter.encounterType === 'ANC Visit') && (
                                                    <button
                                                        onClick={() => setShowAncModal(true)}
                                                        className="bg-pink-600 text-white px-4 py-2 rounded hover:bg-pink-700 flex items-center gap-2 text-sm shadow-sm transition-all font-semibold"
                                                    >
                                                        🤰 {t('Add ANC Note')}
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => setShowChargesModal(true)}
                                                    className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 flex items-center gap-2 text-sm"
                                                >
                                                    <FaMoneyBillWave /> {t('Add Charge')}
                                                </button>
                                                <button
                                                    onClick={() => setShowVitalsModal(true)}
                                                    className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 flex items-center gap-2 text-sm"
                                                >
                                                    <FaHeartbeat /> {t('Add Vital Sign')}
                                                </button>
                                                <button
                                                    onClick={() => setShowNurseNoteModal(true)}
                                                    className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 flex items-center gap-2 text-sm"
                                                >
                                                    <FaNotesMedical /> {t('Add Nurse Note')}
                                                </button>
                                                {(() => {
                                                    const isAdmitted = selectedEncounter.encounterStatus === 'admitted' || selectedEncounter.status === 'Admitted' || selectedEncounter.type === 'Inpatient' || selectedEncounter.encounterType === 'Inpatient' || Boolean(selectedEncounter.ward);
                                                    const isDischarged = selectedEncounter.encounterStatus === 'discharged' || selectedEncounter.status === 'Discharged';

                                                    if (isDischarged) {
                                                        return (
                                                            <div className="px-4 py-2 bg-green-600 text-white rounded flex items-center gap-2 text-sm font-semibold shadow-sm">
                                                                <FaCheckCircle /> {t('Discharged')}
                                                            </div>
                                                        );
                                                    }

                                                    if (isAdmitted) {
                                                        return (
                                                            <button
                                                                onClick={(e) => handleDischarge(e, selectedEncounter)}
                                                                className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 flex items-center gap-2 text-sm font-semibold shadow-sm transition-all"
                                                            >
                                                                <FaDoorOpen /> {t('Discharge Patient')}
                                                            </button>
                                                        );
                                                    }

                                                    return (
                                                        <button
                                                            onClick={(e) => handleOpenConvertModal(e, selectedEncounter)}
                                                            className="bg-purple-600 text-white px-4 py-2 rounded hover:bg-purple-700 flex items-center gap-2 text-sm font-semibold shadow-sm transition-all"
                                                        >
                                                            <FaProcedures /> {t('Admit Patient')}
                                                        </button>
                                                    );
                                                })()}
                                            </>
                                        )}
                                    </div>
                                </div>

                                {/* Discharge Summary Banner - shown when patient is discharged or discharge note exists */}
                                {(selectedEncounter.encounterStatus === 'discharged' || selectedEncounter.status === 'Discharged' || Boolean(selectedEncounter.dischargeNotes)) && (
                                    <div className="mb-5 rounded-xl border border-green-200 overflow-hidden shadow-sm">
                                        <div className="bg-green-600 text-white px-4 py-2 flex items-center justify-between text-sm font-semibold">
                                            <span>✓ {t('Discharge Record')}</span>
                                            <span className="font-normal text-green-200 text-xs">
                                                {selectedEncounter.dischargeDate ? new Date(selectedEncounter.dischargeDate).toLocaleString(dateLocale) : ''}
                                                {selectedEncounter.dischargedBy?.name && (language === 'fr' ? ` · Par ${selectedEncounter.dischargedBy.name}` : ` · By ${selectedEncounter.dischargedBy.name}`)}
                                            </span>
                                        </div>
                                        <div className="bg-green-50 px-4 py-3">
                                            {selectedEncounter.dischargeNotes ? (
                                                <p className="text-sm text-gray-700 whitespace-pre-wrap">{selectedEncounter.dischargeNotes}</p>
                                            ) : (
                                                <p className="text-sm text-amber-700 italic">{t('No discharge summary was recorded.')}</p>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {/* Charges Table - Always visible */}
                                {encounterCharges.filter(c => c.charge?.type === 'nursing').length > 0 && (
                                    <div className="overflow-x-auto">
                                        <table className="w-full border-collapse border text-sm">
                                            <thead className="bg-gray-100">
                                                <tr>
                                                    <th className="p-2 text-left">{t('Service')}</th>
                                                    <th className="p-2 text-center">{t('Qty')}</th>
                                                    <th className="p-2 text-right">{t('Price')}</th>
                                                    <th className="p-2 text-right">{t('Total')}</th>
                                                    <th className="p-2 text-left">{t('Notes')}</th>
                                                    <th className="p-2 text-center">{t('Status')}</th>
                                                    <th className="p-2 text-center">{t('Actions')}</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {encounterCharges.filter(c => c.charge?.type === 'nursing').map((charge) => (
                                                    <tr key={charge._id} className="border-b hover:bg-gray-50">
                                                        <td className="p-2">{charge.charge?.name}</td>
                                                        <td className="p-2 text-center">{charge.quantity}</td>
                                                        <td className="p-2 text-right">${charge.charge?.basePrice?.toFixed(2)}</td>
                                                        <td className="p-2 text-right font-bold">${charge.totalAmount?.toFixed(2)}</td>
                                                        <td className="p-2 text-gray-600 italic">{charge.notes || '-'}</td>
                                                        <td className="p-2 text-center">
                                                            <span className={`px-2 py-1 rounded text-xs ${charge.status === 'paid' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
                                                                }`}>
                                                                {formatChargeStatus(charge.status).toUpperCase()}
                                                            </span>
                                                        </td>
                                                        <td className="p-2 text-center">
                                                            {charge.status === 'pending' && !isReadOnly && (
                                                                <div className="flex justify-center gap-2">
                                                                    <button
                                                                        onClick={() => handleEditCharge(charge)}
                                                                        className="text-blue-600 hover:text-blue-800"
                                                                        title={t('Edit')}
                                                                    >
                                                                        <FaEdit />
                                                                    </button>
                                                                    <button
                                                                        onClick={() => handleDeleteCharge(charge._id)}
                                                                        className="text-red-600 hover:text-red-800"
                                                                        title={t('Remove')}
                                                                    >
                                                                        <FaTrash />
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                                <tr className="bg-gray-50 font-bold">
                                                    <td colSpan="3" className="p-2 text-right">{t('Total Pending:')}</td>
                                                    <td className="p-2 text-right text-blue-800">
                                                        ${encounterCharges
                                                            .filter(c => c.charge?.type === 'nursing' && c.status === 'pending')
                                                            .reduce((sum, c) => sum + c.totalAmount, 0)
                                                            .toFixed(2)}
                                                    </td>
                                                    <td colSpan="3"></td>
                                                </tr>
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>

                            {/* Nursing Notes List */}
                            {nursingNotesList.length > 0 && (
                                <div className="mb-6 border rounded p-4 bg-blue-50">
                                    <h4 className="font-bold text-gray-700 mb-3 flex items-center gap-2">
                                        <FaNotesMedical className="text-blue-600" /> {t('Nursing Notes')}
                                    </h4>
                                    <div className="overflow-x-auto">
                                        <table className="w-full border-collapse border text-sm bg-white">
                                            <thead className="bg-gray-100">
                                                <tr>
                                                    <th className="p-2 text-left border">{t('Category')}</th>
                                                    <th className="p-2 text-left border">{t('Comment')}</th>
                                                    <th className="p-2 text-left border">{t('Nurse')}</th>
                                                    <th className="p-2 text-left border">{t('Time')}</th>
                                                    <th className="p-2 text-center border">{t('Actions')}</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {nursingNotesList.map((note) => (
                                                    <tr key={note.id} className="border-b hover:bg-gray-50">
                                                        <td className="p-2 border font-semibold text-blue-700">{note.category || note.service?.name}</td>
                                                        <td className="p-2 border text-gray-700">{note.comment}</td>
                                                        <td className="p-2 border text-gray-600">{note.nurse?.name || t('Unknown')}</td>
                                                        <td className="p-2 border text-gray-600 text-xs">
                                                            {new Date(note.createdAt).toLocaleString(dateLocale)}
                                                        </td>
                                                        <td className="p-2 border text-center">
                                                            {!isReadOnly && (
                                                                <div className="flex justify-center gap-2">
                                                                    <button
                                                                        onClick={() => handleEditNote(note)}
                                                                        className="text-blue-600 hover:text-blue-800"
                                                                        title={t('Edit')}
                                                                    >
                                                                        <FaEdit />
                                                                    </button>
                                                                    <button
                                                                        onClick={() => handleDeleteNote(note.id)}
                                                                        className="text-red-600 hover:text-red-800"
                                                                        title={t('Delete')}
                                                                    >
                                                                        <FaTrash />
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}
                            {/* Recorded ANC Notes List in Nurse Triage */}
                            {selectedEncounter.clinicalNotes && selectedEncounter.clinicalNotes.length > 0 && (
                                <div className="mb-6 border rounded-xl p-4 bg-pink-50 border-pink-200 shadow-sm">
                                    <h4 className="font-bold text-pink-800 mb-3 flex items-center gap-2 text-base">
                                        <span>🤰</span> {t('Recorded ANC Notes')}
                                    </h4>
                                    <div className="space-y-3">
                                        {selectedEncounter.clinicalNotes.map((note, idx) => (
                                            <div key={note._id || idx} className="bg-white p-4 rounded-lg border border-pink-200 shadow-sm space-y-2">
                                                <div className="flex justify-between items-center text-xs border-b pb-2">
                                                    <span className="font-bold text-pink-700 text-sm flex items-center gap-1.5">
                                                        <span>🤰</span> {note.noteType === 'anc' ? t('ANC Note') : t('Clinical Note')} #{idx + 1}
                                                        {note.ancVisitNumber ? <span className="bg-pink-100 px-2 py-0.5 rounded text-pink-800 text-xs font-semibold">{language === 'fr' ? `Visite ${note.ancVisitNumber}` : `${note.ancVisitNumber} Visit`}</span> : ''}
                                                    </span>
                                                    <span className="text-gray-500">
                                                        {language === 'fr' ? (
                                                            <>Enregistré par <strong className="text-gray-700">{typeof note.doctor === 'object' ? note.doctor?.name : t('Staff')}</strong> le {note.createdAt ? new Date(note.createdAt).toLocaleString(dateLocale) : t('N/A')}</>
                                                        ) : (
                                                            <>Recorded by <strong className="text-gray-700">{typeof note.doctor === 'object' ? note.doctor?.name : 'Staff'}</strong> on {note.createdAt ? new Date(note.createdAt).toLocaleString(dateLocale) : 'N/A'}</>
                                                        )}
                                                    </span>
                                                </div>

                                                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                                                    {note.lmp && <div className="bg-pink-50 p-2 rounded border border-pink-100"><p className="text-gray-500 font-semibold text-[10px]">{t('LMP')}</p><p className="font-bold text-gray-800">{note.lmp}</p></div>}
                                                    {note.edd && <div className="bg-pink-50 p-2 rounded border border-pink-100"><p className="text-gray-500 font-semibold text-[10px]">{t('EDD')}</p><p className="font-bold text-gray-800">{note.edd}</p></div>}
                                                    {note.gestation && <div className="bg-pink-50 p-2 rounded border border-pink-100"><p className="text-gray-500 font-semibold text-[10px]">{t('Gestation')}</p><p className="font-bold text-gray-800">{note.gestation}</p></div>}
                                                    {note.gravida && <div className="bg-pink-50 p-2 rounded border border-pink-100"><p className="text-gray-500 font-semibold text-[10px]">{t('Gravida / Para')}</p><p className="font-bold text-gray-800">{note.gravida} {note.para || ''}</p></div>}
                                                    {note.fundalHeight && <div className="bg-green-50 p-2 rounded border border-green-100"><p className="text-green-700 font-semibold text-[10px]">{t('Fundal Height')}</p><p className="font-bold text-gray-800">{note.fundalHeight}</p></div>}
                                                    {note.fetalHeartRate && <div className="bg-green-50 p-2 rounded border border-green-100"><p className="text-green-700 font-semibold text-[10px]">{t('Fetal Heart Rate')}</p><p className="font-bold text-gray-800">{note.fetalHeartRate} bpm</p></div>}
                                                    {note.maternalBP && <div className="bg-blue-50 p-2 rounded border border-blue-100"><p className="text-blue-700 font-semibold text-[10px]">{t('Blood Pressure')}</p><p className="font-bold text-gray-800">{note.maternalBP}</p></div>}
                                                    {note.maternalWeight && <div className="bg-blue-50 p-2 rounded border border-blue-100"><p className="text-blue-700 font-semibold text-[10px]">{t('Weight')}</p><p className="font-bold text-gray-800">{note.maternalWeight} kg</p></div>}
                                                </div>

                                                {note.ancComplaints && (
                                                    <div className="text-xs text-gray-800 bg-gray-50 p-2 rounded border-l-4 border-pink-400">
                                                        <span className="font-bold text-gray-600 block text-[10px]">{t('Chief Complaints:')}</span>
                                                        <p className="whitespace-pre-wrap mt-0.5">{note.ancComplaints}</p>
                                                    </div>
                                                )}
                                                {note.ancRiskFactors && (
                                                    <div className="text-xs text-red-800 bg-red-50 p-2 rounded border-l-4 border-red-400">
                                                        <span className="font-bold text-red-700 block text-[10px]">⚠️ {t('Risk Factors:')}</span>
                                                        <p className="whitespace-pre-wrap mt-0.5">{note.ancRiskFactors}</p>
                                                    </div>
                                                )}
                                                {note.assessment && (
                                                    <div className="text-xs text-gray-800 bg-yellow-50 p-2 rounded border-l-4 border-yellow-400">
                                                        <span className="font-bold text-yellow-800 block text-[10px]">{t('Assessment / Observations:')}</span>
                                                        <p className="whitespace-pre-wrap mt-0.5">{note.assessment}</p>
                                                    </div>
                                                )}
                                                {note.plan && (
                                                    <div className="text-xs text-gray-800 bg-yellow-50 p-2 rounded border-l-4 border-orange-400">
                                                        <span className="font-bold text-orange-800 block text-[10px]">{t('Plan:')}</span>
                                                        <p className="whitespace-pre-wrap mt-0.5">{note.plan}</p>
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="flex flex-col items-center mt-6 w-full">
                                <button
                                    onClick={async () => {
                                        if (isReadOnly || (!isReadOnly && (!existingVitals || existingVitals.length === 0))) return;
                                        await handleFinishTriage();
                                    }}
                                    disabled={isReadOnly || (!isReadOnly && (!existingVitals || existingVitals.length === 0))}
                                    className={`w-full px-6 py-3 rounded font-bold flex items-center justify-center gap-2 ${(isReadOnly || (!isReadOnly && (!existingVitals || existingVitals.length === 0))) ? 'bg-gray-300 text-gray-500 cursor-not-allowed border border-gray-200' : 'bg-green-600 hover:bg-green-700 text-white shadow-md'}`}
                                >
                                    <FaCheckCircle /> {isReadOnly ? t('Encounter Completed') : t('Finish Triage & Send to Doctor')}
                                </button>
                                {!isReadOnly && (!existingVitals || existingVitals.length === 0) && (
                                    <p className="text-red-600 text-xs font-semibold text-center mt-2 flex items-center gap-1.5 bg-red-50 p-2 rounded border border-red-100 w-full justify-center">
                                        ⚠️ {t('You must record at least one vital sign before sending the patient to the doctor.')}
                                    </p>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            )
            }

            {/* Nursing Charges Modal */}
            {
                showChargesModal && (
                    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                        <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                            {/* Modal Header */}
                            <div className="bg-green-600 text-white p-4 rounded-t-lg flex justify-between items-center sticky top-0">
                                <h3 className="text-xl font-bold flex items-center gap-2">
                                    <FaMoneyBillWave /> {t('Add Nursing Service Charge')}
                                </h3>
                                <button
                                    onClick={() => {
                                        setShowChargesModal(false);
                                        setEditingChargeId(null);
                                        setChargeForm({ selectedChargeId: '', quantity: 1, notes: '' });
                                    }}
                                    className="text-red-400 hover:text-red-600 text-2xl"
                                >
                                    X
                                </button>
                            </div>

                            {/* Modal Body */}
                            <div className="p-6">
                                <div className="bg-gray-50 p-4 rounded mb-4 border">
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                                        <div className="md:col-span-2">
                                            <label className="block text-sm text-gray-700 mb-2 font-semibold">{t('Service')} *</label>
                                            <select
                                                className="w-full border p-3 rounded"
                                                value={chargeForm.selectedChargeId}
                                                onChange={(e) => setChargeForm({ ...chargeForm, selectedChargeId: e.target.value })}
                                                disabled={!!editingChargeId}
                                            >
                                                <option value="">{t('-- Select Service --')}</option>
                                                {nursingCharges.map(charge => (
                                                    <option key={charge._id} value={charge._id}>
                                                        {charge.name} - ₦{getChargePrice(charge, selectedPatient).toLocaleString()}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-sm text-gray-700 mb-2 font-semibold">{t('Quantity')} *</label>
                                            <input
                                                type="number"
                                                min="1"
                                                className="w-full border p-3 rounded"
                                                value={chargeForm.quantity}
                                                onChange={(e) => setChargeForm({ ...chargeForm, quantity: parseInt(e.target.value) || 1 })}
                                            />
                                        </div>
                                    </div>
                                    <div className="mb-4">
                                        <label className="block text-sm text-gray-700 mb-2 font-semibold">{t('Notes (Optional)')}</label>
                                        <textarea
                                            className="w-full border p-3 rounded"
                                            rows="3"
                                            value={chargeForm.notes}
                                            onChange={(e) => setChargeForm({ ...chargeForm, notes: e.target.value })}
                                            placeholder={t('Additional details...')}
                                        ></textarea>
                                    </div>

                                    {chargeForm.selectedChargeId && (
                                        <div className="bg-blue-50 p-3 rounded border border-blue-200">
                                            <div className="flex justify-between items-center">
                                                <span className="font-semibold text-gray-700">{t('Price per unit:')}</span>
                                                <span className="font-bold text-blue-700">
                                                    ₦{getChargePrice(nursingCharges.find(c => c._id === chargeForm.selectedChargeId), selectedPatient).toLocaleString()}
                                                </span>
                                            </div>
                                            <div className="flex justify-between items-center mt-1 pt-1 border-t border-blue-200">
                                                <span className="font-semibold text-gray-700">{t('Total')} ({chargeForm.quantity}x):</span>
                                                <span className="font-bold text-xl text-blue-700">
                                                    ₦{(getChargePrice(nursingCharges.find(c => c._id === chargeForm.selectedChargeId), selectedPatient) * chargeForm.quantity).toLocaleString()}
                                                </span>
                                            </div>
                                            <p className="text-xs text-gray-500 mt-1">
                                                {t('Patient category:')} <span className="font-semibold text-blue-700">{formatProvider(selectedPatient?.provider || 'Standard')}</span>
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Modal Footer */}
                            <div className="bg-gray-50 p-4 rounded-b-lg flex justify-end gap-3">
                                <button
                                    onClick={() => {
                                        setShowChargesModal(false);
                                        setEditingChargeId(null);
                                        setChargeForm({ selectedChargeId: '', quantity: 1, notes: '' });
                                    }}
                                    className="bg-gray-400 text-white px-6 py-2 rounded hover:bg-gray-500"
                                >
                                    {t('Cancel')}
                                </button>
                                <button
                                    onClick={handleAddCharge}
                                    className="bg-green-600 text-white px-6 py-2 rounded hover:bg-green-700 flex items-center gap-2 font-semibold"
                                    disabled={!chargeForm.selectedChargeId}
                                >
                                    <FaMoneyBillWave /> {editingChargeId ? t('Update Charge') : t('Add Charge')}
                                </button>
                            </div>
                        </div>
                    </div>
                )
            }

            {/* Discharge Note Modal */}
            {showDischargeModal && (
                <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden">
                        {/* Header */}
                        <div className="bg-gradient-to-r from-red-600 to-red-700 text-white px-6 py-4 flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-white bg-opacity-20 flex items-center justify-center">
                                <FaNotesMedical className="text-lg" />
                            </div>
                            <div>
                                <h3 className="text-lg font-bold">{t('Discharge Patient')}</h3>
                                <p className="text-red-200 text-sm">
                                    {encounterToDischarge?.patient?.name || t('Patient')} — {t('A discharge note is required')}
                                </p>
                            </div>
                        </div>
                        {/* Body */}
                        <div className="p-6 space-y-4">
                            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex gap-2 text-sm text-amber-800">
                                <span className="text-amber-500 font-bold text-base mt-0.5">⚠</span>
                                {language === 'fr' ? (
                                    <span>La sortie <strong>libérera le lit</strong> et clôturera la consultation. Cette action est irréversible.</span>
                                ) : (
                                    <span>Discharging will <strong>release the bed</strong> and close the encounter. This action cannot be undone.</span>
                                )}
                            </div>
                            {encounterToDischarge?.bed && (
                                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-800">
                                    <span className="font-semibold">{t('Bed to be released:')} </span>
                                    {typeof encounterToDischarge.ward === 'object' ? encounterToDischarge.ward?.name : t('Ward')} — {encounterToDischarge.bed}
                                </div>
                            )}
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">
                                    {t('Discharge Note / Summary')} <span className="text-red-500">*</span>
                                </label>
                                <textarea
                                    value={dischargeNote}
                                    onChange={e => setDischargeNote(e.target.value)}
                                    rows={6}
                                    placeholder={t("Write a discharge summary including: patient's condition at discharge, instructions given, medications on discharge, follow-up plan, etc.")}
                                    className="w-full border-2 border-gray-200 focus:border-red-400 rounded-lg p-3 text-sm resize-none outline-none transition"
                                />
                                <p className="text-xs text-gray-400 mt-1">
                                    {language === 'fr' ? `${dischargeNote.length} caractères` : `${dischargeNote.length} characters`}
                                </p>
                            </div>
                        </div>
                        {/* Footer */}
                        <div className="px-6 pb-6 flex gap-3">
                            <button
                                onClick={handleConfirmDischarge}
                                disabled={!dischargeNote.trim() || loading}
                                className={`flex-1 py-3 rounded-lg font-semibold text-sm transition ${!dischargeNote.trim() || loading ? 'bg-gray-200 text-gray-400 cursor-not-allowed' : 'bg-red-600 text-white hover:bg-red-700'}`}
                            >
                                {loading ? t('Discharging...') : t('Confirm Discharge & Release Bed')}
                            </button>
                            <button
                                onClick={() => { setShowDischargeModal(false); setDischargeNote(''); setEncounterToDischarge(null); }}
                                disabled={loading}
                                className="flex-1 py-3 rounded-lg font-semibold text-sm bg-gray-100 text-gray-700 hover:bg-gray-200 transition"
                            >
                                {t('Cancel')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Nursing Notes Modal */}
            {
                showNurseNoteModal && (
                    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                        <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                            {/* Modal Header */}
                            <div className="bg-blue-600 text-white p-4 rounded-t-lg flex justify-between items-center sticky top-0">
                                <h3 className="text-xl font-bold flex items-center gap-2">
                                    <FaNotesMedical /> {t('Nursing Notes')}
                                </h3>
                                <button
                                    onClick={() => setShowNurseNoteModal(false)}
                                    className="text-white hover:text-gray-200 text-2xl"
                                >
                                    &times;
                                </button>
                            </div>

                            {/* Modal Body */}
                            <div className="p-6">
                                <div className="bg-gray-50 p-4 rounded mb-4 border">
                                    <div className="mb-4">
                                        <label className="block text-sm text-gray-700 mb-2 font-semibold">
                                            {t('Category')} *
                                        </label>
                                        <input
                                            type="text"
                                            className="w-full border p-3 rounded text-sm text-gray-800"
                                            placeholder={t('e.g. Handing Over note, Vital Signs, etc...')}
                                            value={noteForm.category || ''}
                                            onChange={(e) => setNoteForm({ ...noteForm, category: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm text-gray-700 mb-2 font-semibold">
                                            {t('Comment / Details')} *
                                        </label>
                                        <textarea
                                            className="w-full border p-3 rounded"
                                            rows="6"
                                            value={noteForm.comment}
                                            onChange={(e) => setNoteForm({ ...noteForm, comment: e.target.value })}
                                            placeholder={t('Describe what was done, observations, patient response, etc...')}
                                        ></textarea>
                                    </div>
                                </div>
                            </div>

                            {/* Modal Footer */}
                            <div className="bg-gray-50 p-4 rounded-b-lg flex justify-end gap-3">
                                <button
                                    onClick={() => {
                                        setShowNurseNoteModal(false);
                                        handleCancelNoteEdit();
                                    }}
                                    className="bg-gray-400 text-white px-6 py-2 rounded hover:bg-gray-500"
                                >
                                    {t('Cancel')}
                                </button>
                                <button
                                    onClick={handleAddNote}
                                    className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 flex items-center gap-2 font-semibold"
                                    disabled={!noteForm.category?.trim() || !noteForm.comment.trim()}
                                >
                                    <FaNotesMedical /> {noteForm.editingNoteId ? t('Update Note') : t('Add Note')}
                                </button>
                            </div>
                        </div>
                    </div>
                )
            }

            {/* Inpatient Conversion Modal (Nurse) */}
            {showConvertModal && encounterToConvert && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
                        <div className="bg-purple-700 text-white p-4 rounded-t-lg flex justify-between items-center">
                            <h3 className="text-xl font-bold flex items-center gap-2">
                                <FaCheckCircle /> {t('Admit Patient')}
                            </h3>
                            <button onClick={() => setShowConvertModal(false)} className="text-white hover:text-gray-200">
                                <FaTrash size={16} />
                            </button>
                        </div>

                        <div className="p-6">
                            <div className="mb-4 bg-purple-50 p-3 rounded">
                                <p className="font-bold">{selectedPatient?.name}</p>
                                <p className="text-sm">
                                    {language === 'fr'
                                        ? `Conversion de la visite (${formatVisitType(encounterToConvert?.type)}) en admission hospitalière.`
                                        : `Converting ${encounterToConvert?.type} encounter to Inpatient admission.`}
                                </p>
                            </div>

                            {/* Deposit Balance status */}
                            <div className="mb-4">
                                <label className="block text-gray-700 font-bold mb-1">{t('Financial Deposit Balance')}</label>
                                {isRetainership ? (
                                    <div className="p-3 rounded border text-sm font-semibold flex flex-col gap-1 bg-blue-50 text-blue-800 border-blue-200">
                                        <div className="flex justify-between items-center">
                                            <span>{t('Retainership Account:')}</span>
                                            <span className="font-bold">{selectedPatient?.hmo || t('N/A')}</span>
                                        </div>
                                        <div className="flex justify-between items-center border-t border-dashed border-blue-300 pt-1 mt-1">
                                            <span>{t('Retainership Wallet Balance:')}</span>
                                            <span className={`font-bold ${(selectedPatient?.depositBalance || 0) >= 0 ? 'text-green-700' : 'text-orange-600'}`}>
                                                ₦{(selectedPatient?.depositBalance || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                            </span>
                                        </div>
                                    </div>
                                ) : (
                                    <div className={`p-3 rounded border text-sm font-semibold flex flex-col gap-1 ${isBlocked
                                        ? 'bg-red-50 text-red-800 border-red-200'
                                        : 'bg-green-50 text-green-800 border-green-200'
                                        }`}>
                                        <div className="flex justify-between items-center">
                                            <span>{t('Patient Deposit:')}</span>
                                            <span className="font-bold">₦{selectedPatient?.depositBalance?.toLocaleString() || '0'}</span>
                                        </div>
                                    </div>
                                )}
                                {isRetainership && (
                                    <p className="text-xs text-blue-600 mt-1 font-semibold">
                                        ℹ️ {t('Retainership patient — charges will be billed to the Retainership account. Overdraft allowed.')}
                                    </p>
                                )}
                                {isBlocked && (
                                    <p className="text-xs text-red-600 mt-1 font-semibold">
                                        ⚠️ {t('Patient has no deposit balance. Admission is blocked until a deposit is paid.')}
                                    </p>
                                )}
                            </div>

                            <div className="mb-4">
                                <label className="block text-gray-700 font-bold mb-2">{t('Select Ward')}</label>
                                <select
                                    className="w-full border p-2 rounded"
                                    value={selectedWard}
                                    onChange={(e) => setSelectedWard(e.target.value)}
                                    disabled={isBlocked}
                                >
                                    <option value="">{t('-- Select Ward --')}</option>
                                    {wards.map(ward => (
                                        <option key={ward._id} value={ward._id}>
                                            {ward.name} ({ward.type})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="mb-6">
                                <label className="block text-gray-700 font-bold mb-2">{t('Select Bed')}</label>
                                <select
                                    className="w-full border p-2 rounded"
                                    value={selectedBed}
                                    onChange={(e) => setSelectedBed(e.target.value)}
                                    disabled={!selectedWard}
                                >
                                    <option value="">{t('-- Select Bed --')}</option>
                                    {availableBeds.map(bed => (
                                        <option key={bed._id} value={bed.number}>
                                            {bed.number}
                                        </option>
                                    ))}
                                </select>
                                {selectedWard && availableBeds.length === 0 && (
                                    <p className="text-red-500 text-sm mt-1">{t('No beds available in this ward.')}</p>
                                )}
                            </div>

                            {selectedWard && selectedPatient?.provider && (
                                <div className="mb-6 p-3 bg-blue-50 rounded text-sm text-blue-800 border border-blue-100">
                                    <p className="font-bold">{t('Provider Scheme:')} {formatProvider(selectedPatient.provider)}</p>
                                    <p>
                                        {t('Daily Rate:')} ₦{wards.find(w => w._id === selectedWard)?.rates?.[selectedPatient.provider] ||
                                            wards.find(w => w._id === selectedWard)?.rates?.Standard ||
                                            wards.find(w => w._id === selectedWard)?.dailyRate || 0}
                                    </p>
                                </div>
                            )}

                            <div className="flex justify-end gap-3">
                                <button
                                    onClick={() => setShowConvertModal(false)}
                                    className="bg-gray-300 text-gray-800 px-4 py-2 rounded hover:bg-gray-400"
                                >
                                    {t('Cancel')}
                                </button>
                                <button
                                    onClick={handleConvertFromNurse}
                                    disabled={!selectedWard || !selectedBed || isBlocked}
                                    className={`px-4 py-2 rounded text-white ${(!selectedWard || !selectedBed || isBlocked) ? 'bg-purple-300 cursor-not-allowed' : 'bg-purple-600 hover:bg-purple-700'}`}
                                >
                                    {t('Admit Patient')}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
            {/* Vitals Modal */}
            {showVitalsModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60] p-4">
                    <div className="bg-white rounded-lg shadow-2xl max-w-2xl w-full border-t-4 border-red-600 overflow-y-auto max-h-[90vh]">
                        <div className="p-4 border-b flex justify-between items-center bg-red-50 sticky top-0 z-10">
                            <h3 className="font-bold text-xl text-red-800 flex items-center gap-2">
                                <FaHeartbeat /> {editingVitalId ? t('Edit Vitals') : t('Record New Vitals')}
                            </h3>
                            <button onClick={handleCancelEdit} className="text-2xl text-gray-400 hover:text-gray-600">&times;</button>
                        </div>
                        <div className="p-6">
                            <div className="grid grid-cols-2 md:grid-cols-2 gap-6">
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-1">{t('Temperature (°C)')}</label>
                                    <input
                                        type="number"
                                        step="0.1"
                                        className="w-full border p-3 rounded focus:ring-2 focus:ring-red-300 outline-none"
                                        value={vitals.temperature}
                                        onChange={(e) => setVitals({ ...vitals, temperature: e.target.value })}
                                        placeholder="37.0"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-1">{t('Blood Pressure (mmHg)')}</label>
                                    <input
                                        type="text"
                                        className="w-full border p-3 rounded focus:ring-2 focus:ring-red-300 outline-none"
                                        value={vitals.bloodPressure}
                                        onChange={(e) => setVitals({ ...vitals, bloodPressure: e.target.value })}
                                        placeholder="120/80"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-1">{t('Heart Rate (bpm)')}</label>
                                    <input
                                        type="number"
                                        className="w-full border p-3 rounded focus:ring-2 focus:ring-red-300 outline-none"
                                        value={vitals.heartRate}
                                        onChange={(e) => setVitals({ ...vitals, heartRate: e.target.value })}
                                        placeholder="72"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-1">{t('Respiratory Rate')}</label>
                                    <input
                                        type="number"
                                        className="w-full border p-3 rounded focus:ring-2 focus:ring-red-300 outline-none"
                                        value={vitals.respiratoryRate}
                                        onChange={(e) => setVitals({ ...vitals, respiratoryRate: e.target.value })}
                                        placeholder="16"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-1">{t('SpO2 (%)')}</label>
                                    <input
                                        type="number"
                                        className="w-full border p-3 rounded focus:ring-2 focus:ring-red-300 outline-none"
                                        value={vitals.spo2}
                                        onChange={(e) => setVitals({ ...vitals, spo2: e.target.value })}
                                        placeholder="98"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-1">{t('Weight (kg)')}</label>
                                    <input
                                        type="number"
                                        step="0.1"
                                        className="w-full border p-3 rounded focus:ring-2 focus:ring-red-300 outline-none"
                                        value={vitals.weight}
                                        onChange={(e) => {
                                            const newWeight = e.target.value;
                                            setVitals({
                                                ...vitals,
                                                weight: newWeight,
                                                bmi: calculateBMI(newWeight, vitals.height)
                                            });
                                        }}
                                        placeholder="70.5"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-1">{t('Height (cm)')}</label>
                                    <input
                                        type="number"
                                        step="0.1"
                                        className="w-full border p-3 rounded focus:ring-2 focus:ring-red-300 outline-none"
                                        value={vitals.height}
                                        onChange={(e) => {
                                            const newHeight = e.target.value;
                                            setVitals({
                                                ...vitals,
                                                height: newHeight,
                                                bmi: calculateBMI(vitals.weight, newHeight)
                                            });
                                        }}
                                        placeholder="175"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-1">{t('BMI (kg/m²)')}</label>
                                    <input
                                        type="text"
                                        className={`w-full border p-3 rounded font-bold ${vitals.bmi ? 'bg-gray-100' : ''}`}
                                        value={vitals.bmi || ''}
                                        placeholder={t('Auto-calculated')}
                                        readOnly
                                        disabled
                                    />
                                </div>
                            </div>
                        </div>
                        <div className="p-4 bg-gray-50 border-t flex justify-end gap-3 sticky bottom-0 z-10">
                            <button
                                onClick={handleCancelEdit}
                                className="px-6 py-2 text-gray-600 hover:bg-gray-200 rounded font-semibold transition"
                            >
                                {t('Cancel')}
                            </button>
                            <button
                                onClick={handleRecordVitals}
                                className="px-6 py-2 bg-red-600 text-white rounded font-bold hover:bg-red-700 shadow-md flex items-center gap-2 transition"
                            >
                                <FaHeartbeat /> {editingVitalId ? t('Update Vitals') : t('Save Vitals')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {/* Drug Administration Modal */}
            {showDrugAdminModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60] p-4">
                    <div className="bg-white rounded-lg shadow-2xl max-w-md w-full border-t-4 border-green-600">
                        <div className="p-4 border-b flex justify-between items-center bg-green-50">
                            <h3 className="font-bold text-xl text-green-800 flex items-center gap-2">
                                <FaNotesMedical /> {t('Record Administration')}
                            </h3>
                            <button onClick={() => setShowDrugAdminModal(false)} className="text-2xl text-gray-400 hover:text-gray-600">&times;</button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="bg-blue-50 p-3 rounded border border-blue-100">
                                <p className="text-xs text-blue-600 font-semibold uppercase tracking-wider">{t('Medication')}</p>
                                <p className="font-bold text-lg text-blue-900">{adminForm.medicineName}</p>
                                <p className="text-sm text-blue-700">{t('Dosage')}: {adminForm.dosage}</p>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-1">{t('Date Given')}</label>
                                    <input
                                        type="date"
                                        className="w-full border p-2 rounded focus:ring-2 focus:ring-green-300 outline-none"
                                        value={adminForm.date}
                                        onChange={(e) => setAdminForm({ ...adminForm, date: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-1">{t('Time Given')}</label>
                                    <input
                                        type="time"
                                        className="w-full border p-2 rounded focus:ring-2 focus:ring-green-300 outline-none"
                                        value={adminForm.time}
                                        onChange={(e) => setAdminForm({ ...adminForm, time: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">{t('Observation Notes')}</label>
                                <textarea
                                    className="w-full border p-2 rounded focus:ring-2 focus:ring-green-300 outline-none"
                                    rows="3"
                                    placeholder={t('e.g. Patient took medicine without difficulty...')}
                                    value={adminForm.remarks}
                                    onChange={(e) => setAdminForm({ ...adminForm, remarks: e.target.value })}
                                ></textarea>
                            </div>
                        </div>
                        <div className="p-4 bg-gray-50 border-t flex justify-end gap-3 rounded-b-lg">
                            <button
                                onClick={() => setShowDrugAdminModal(false)}
                                className="px-5 py-2 text-gray-600 hover:bg-gray-200 rounded font-semibold transition"
                            >
                                {t('Cancel')}
                            </button>
                            <button
                                onClick={handleRecordDrugAdmin}
                                className="px-5 py-2 bg-green-600 text-white rounded font-bold hover:bg-green-700 shadow-md flex items-center gap-2 transition"
                            >
                                <FaPlus /> {t('Save Record')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {/* Complete Doctor Order Task Modal */}
            {showCompleteTaskModal && taskToComplete && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60] p-4 animate-fade-in">
                    <div className="bg-white rounded-lg shadow-2xl max-w-md w-full border-t-4 border-green-600">
                        <div className="p-4 border-b flex justify-between items-center bg-green-50">
                            <h3 className="font-bold text-lg text-green-800 flex items-center gap-2">
                                <FaCheckCircle /> {t('Complete Order Task')}
                            </h3>
                            <button onClick={() => { setShowCompleteTaskModal(false); setTaskToComplete(null); }} className="text-2xl text-gray-400 hover:text-gray-600">&times;</button>
                        </div>
                        <div className="p-5 space-y-4">
                            <div className="bg-gray-50 p-3 rounded border border-gray-200 text-xs space-y-1">
                                <div className="flex items-center gap-2">
                                    <span className="font-bold text-indigo-900">{formatOrderType(taskToComplete.orderType)}</span>
                                    <span className="text-gray-500">• {t('Doctor')}: Dr. {taskToComplete.doctorName || taskToComplete.doctor?.name || t('Doctor')}</span>
                                </div>
                                <p className="text-gray-700 italic font-medium whitespace-pre-line mt-1">{taskToComplete.instructions}</p>
                            </div>

                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">
                                    {t('Nurse Comments / Execution Notes')}
                                </label>
                                <textarea
                                    className="w-full border p-2.5 rounded focus:ring-2 focus:ring-green-400 outline-none text-xs"
                                    rows="3"
                                    placeholder={t('Enter comments or execution notes before marking completed...')}
                                    value={nurseTaskComment}
                                    onChange={(e) => setNurseTaskComment(e.target.value)}
                                    autoFocus
                                ></textarea>
                            </div>
                        </div>
                        <div className="p-4 bg-gray-50 border-t flex justify-end gap-3 rounded-b-lg">
                            <button
                                onClick={() => { setShowCompleteTaskModal(false); setTaskToComplete(null); }}
                                className="px-4 py-2 text-gray-600 hover:bg-gray-200 rounded font-semibold text-xs transition"
                            >
                                {t('Cancel')}
                            </button>
                            <button
                                onClick={() => handleUpdateOrderTaskStatus(taskToComplete._id, 'Completed', nurseTaskComment)}
                                className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded font-bold text-xs transition shadow flex items-center gap-1.5"
                            >
                                <FaCheckCircle size={12} /> {t('Confirm & Mark Completed')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {/* ANC Note Modal for Nurse Triage */}
            {showAncModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
                        <div className="flex justify-between items-center mb-4 border-b pb-3">
                            <h3 className="text-xl font-bold flex items-center gap-2 text-pink-700">
                                <span>🤰</span> {t('Add ANC Note (Nurse Triage)')}
                            </h3>
                            <button onClick={() => setShowAncModal(false)} className="text-gray-400 hover:text-gray-600 text-2xl font-bold">&times;</button>
                        </div>
                        <div className="space-y-5">
                            {/* Banner */}
                            <div className="bg-pink-50 border border-pink-200 rounded-lg p-3 flex items-center gap-2 text-sm text-pink-800">
                                <span className="text-lg">🤰</span>
                                <span><strong>{t('Antenatal Care Triage Note')}</strong> — {t('Record initial booking history, vitals, and obstetric findings')}</span>
                            </div>

                            {/* Section 1: Booking / Obstetric History */}
                            <div className="bg-gray-50 rounded-lg p-4 border">
                                <h4 className="font-bold text-gray-700 mb-3 text-sm uppercase tracking-wide">📋 {t('A. Booking / Obstetric History')}</h4>
                                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                                    <div>
                                        <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Visit Number')}</label>
                                        <input
                                            className="w-full border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-pink-400"
                                            placeholder={t('e.g. 1st, 2nd')}
                                            value={ancNote.ancVisitNumber}
                                            onChange={e => setAncNote({ ...ancNote, ancVisitNumber: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Gravida (G)')}</label>
                                        <input
                                            className="w-full border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-pink-400"
                                            placeholder={t('e.g. G3')}
                                            value={ancNote.gravida}
                                            onChange={e => setAncNote({ ...ancNote, gravida: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Para (P)')}</label>
                                        <input
                                            className="w-full border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-pink-400"
                                            placeholder={t('e.g. P2+0')}
                                            value={ancNote.para}
                                            onChange={e => setAncNote({ ...ancNote, para: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-gray-600 mb-1">{t('LMP (Last Menstrual Period)')}</label>
                                        <input
                                            type="date"
                                            className="w-full border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-pink-400"
                                            value={ancNote.lmp}
                                            onChange={e => {
                                                const val = e.target.value;
                                                let updated = { ...ancNote, lmp: val };
                                                if (val) {
                                                    const lmpObj = new Date(val);
                                                    if (!isNaN(lmpObj.getTime())) {
                                                        const eddObj = new Date(lmpObj.getTime() + 280 * 24 * 60 * 60 * 1000);
                                                        updated.edd = eddObj.toISOString().split('T')[0];
                                                        const today = new Date();
                                                        const diffTime = today - lmpObj;
                                                        if (diffTime >= 0) {
                                                            const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
                                                            const weeks = Math.floor(diffDays / 7);
                                                            const days = diffDays % 7;
                                                            updated.gestation = language === 'fr' ? `${weeks}+${days} semaines` : `${weeks}+${days} weeks`;
                                                        }
                                                    }
                                                }
                                                setAncNote(updated);
                                            }}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-gray-600 mb-1">{t('EDD (Expected Delivery Date)')}</label>
                                        <input
                                            type="date"
                                            className="w-full border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-pink-400"
                                            value={ancNote.edd}
                                            onChange={e => setAncNote({ ...ancNote, edd: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Gestational Age')}</label>
                                        <input
                                            className="w-full border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-pink-400"
                                            placeholder={t('e.g. 28+2 weeks')}
                                            value={ancNote.gestation}
                                            onChange={e => setAncNote({ ...ancNote, gestation: e.target.value })}
                                        />
                                    </div>
                                </div>
                                <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Chief Complaints This Visit')}</label>
                                        <textarea className="w-full border rounded px-2 py-1.5 text-sm" rows="2" placeholder={t('e.g. leg swelling, abdominal pain...')} value={ancNote.ancComplaints} onChange={e => setAncNote({ ...ancNote, ancComplaints: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Risk Factors Identified')}</label>
                                        <textarea className="w-full border rounded px-2 py-1.5 text-sm" rows="2" placeholder={t('e.g. elderly gravida, pre-eclampsia...')} value={ancNote.ancRiskFactors} onChange={e => setAncNote({ ...ancNote, ancRiskFactors: e.target.value })} />
                                    </div>
                                </div>
                            </div>

                            {/* Section 2: Maternal Vitals */}
                            <div className="bg-blue-50 rounded-lg p-4 border border-blue-100">
                                <h4 className="font-bold text-blue-700 mb-3 text-sm uppercase tracking-wide">💊 {t('B. Maternal Vitals & Investigations')}</h4>
                                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                                    {[
                                        { label: t('Weight (kg)'), key: 'maternalWeight', placeholder: t('e.g. 68') },
                                        { label: t('Blood Pressure'), key: 'maternalBP', placeholder: t('e.g. 120/80 mmHg') },
                                        { label: t('Pulse (bpm)'), key: 'maternalPulse', placeholder: t('e.g. 84') },
                                        { label: t('Temperature (°C)'), key: 'maternalTemp', placeholder: t('e.g. 36.8') },
                                        { label: t('Haemoglobin (g/dL)'), key: 'maternalHb', placeholder: t('e.g. 11.2') },
                                        { label: t('Urinalysis'), key: 'urinalysis', placeholder: t('Protein/Sugar/Ketones') },
                                    ].map(({ label, key, placeholder }) => (
                                        <div key={key}>
                                            <label className="block text-xs font-semibold text-gray-600 mb-1">{label}</label>
                                            <input className="w-full border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-blue-400" placeholder={placeholder} value={ancNote[key]} onChange={e => setAncNote({ ...ancNote, [key]: e.target.value })} />
                                        </div>
                                    ))}
                                </div>
                                <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3">
                                    {[
                                        { label: t('Malaria Prophylaxis (SP)'), key: 'malariaProphylaxis', placeholder: t('Dose no. & date given') },
                                        { label: t('Tetanus Toxoid'), key: 'tetanusToxoid', placeholder: t('TT1/TT2 & date') },
                                        { label: t('Iron/Folic Acid'), key: 'ironFolate', placeholder: t('Tabs dispensed & adherence') },
                                        { label: t('HIV Status / PMTCT'), key: 'hivStatus', placeholder: t('Positive/Negative/On ARV') },
                                        { label: t('Syphilis (RPR/TPHA)'), key: 'syphilisStatus', placeholder: t('Reactive/Non-reactive') },
                                        { label: t('Blood Group / Genotype'), key: 'bloodGroupGenotype', placeholder: t('e.g. A+ / AA') },
                                    ].map(({ label, key, placeholder }) => (
                                        <div key={key}>
                                            <label className="block text-xs font-semibold text-gray-600 mb-1">{label}</label>
                                            <input className="w-full border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-blue-400" placeholder={placeholder} value={ancNote[key]} onChange={e => setAncNote({ ...ancNote, [key]: e.target.value })} />
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Section 3: Obstetric Examination */}
                            <div className="bg-green-50 rounded-lg p-4 border border-green-100">
                                <h4 className="font-bold text-green-700 mb-3 text-sm uppercase tracking-wide">🩺 {t('C. Obstetric Examination (Abdominal)')}</h4>
                                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                                    {[
                                        { label: t('Fundal Height (cm)'), key: 'fundalHeight', placeholder: t('e.g. 28 cm') },
                                        { label: t('Fetal Lie'), key: 'fetalLie', placeholder: t('Longitudinal/Transverse') },
                                        { label: t('Presentation'), key: 'fetalPresentation', placeholder: t('Cephalic/Breech') },
                                        { label: t('Position'), key: 'fetalPosition', placeholder: t('e.g. LOA, ROA, ROP') },
                                        { label: t('Fetal Heart Rate (bpm)'), key: 'fetalHeartRate', placeholder: t('e.g. 142') },
                                        { label: t('Engagement'), key: 'engagement', placeholder: t('Engaged / 2/5 palpable') },
                                        { label: t('Liquor'), key: 'liquor', placeholder: t('Adequate/Reduced') },
                                        { label: t('Uterine Contractions'), key: 'uterineContractions', placeholder: t('None/Mild/Mod/Strong') },
                                        { label: t('AFI (USS)'), key: 'amnioticFluidIndex', placeholder: t('Amniotic fluid index') },
                                        { label: t('Placental Location (USS)'), key: 'placentalLocation', placeholder: t('Fundal/Anterior/etc.') },
                                    ].map(({ label, key, placeholder }) => (
                                        <div key={key}>
                                            <label className="block text-xs font-semibold text-gray-600 mb-1">{label}</label>
                                            <input className="w-full border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-green-400" placeholder={placeholder} value={ancNote[key]} onChange={e => setAncNote({ ...ancNote, [key]: e.target.value })} />
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Section 4: Assessment & Plan */}
                            <div className="bg-yellow-50 rounded-lg p-4 border border-yellow-100">
                                <h4 className="font-bold text-yellow-700 mb-3 text-sm uppercase tracking-wide">📝 {t('D. Nurse Assessment, Plan & Counselling')}</h4>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Nurse Assessment / Observations')}</label>
                                        <textarea className="w-full border rounded px-2 py-1.5 text-sm" rows="3" placeholder={t('Observations and nursing findings...')} value={ancNote.assessment} onChange={e => setAncNote({ ...ancNote, assessment: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Nursing Plan')}</label>
                                        <textarea className="w-full border rounded px-2 py-1.5 text-sm" rows="3" placeholder={t('Nursing interventions, instructions...')} value={ancNote.plan} onChange={e => setAncNote({ ...ancNote, plan: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Counselling Given')}</label>
                                        <textarea className="w-full border rounded px-2 py-1.5 text-sm" rows="2" placeholder={t('Nutrition, danger signs, birth preparedness...')} value={ancNote.ancCounselling} onChange={e => setAncNote({ ...ancNote, ancCounselling: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Referral (if applicable)')}</label>
                                        <textarea className="w-full border rounded px-2 py-1.5 text-sm" rows="2" placeholder={t('Referred to...')} value={ancNote.ancReferral} onChange={e => setAncNote({ ...ancNote, ancReferral: e.target.value })} />
                                    </div>
                                </div>
                                <div className="mt-3">
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Next ANC Appointment Date')}</label>
                                    <input className="border rounded px-2 py-1.5 text-sm w-48 focus:outline-none focus:ring-1 focus:ring-yellow-400" type="date" value={ancNote.nextAppointment} onChange={e => setAncNote({ ...ancNote, nextAppointment: e.target.value })} />
                                </div>
                            </div>

                            {/* ANC Save Buttons */}
                            <div className="flex gap-2 pt-2 border-t">
                                <button
                                    onClick={handleSaveAncNote}
                                    className="px-6 py-2 rounded font-semibold transition-colors bg-pink-600 text-white hover:bg-pink-700 shadow-md flex items-center gap-2"
                                >
                                    <span>🤰</span> {t('Save ANC Note')}
                                </button>
                                <button onClick={() => setShowAncModal(false)} className="bg-gray-400 text-white px-6 py-2 rounded hover:bg-gray-500">
                                    {t('Cancel')}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Stop Drug Reason Modal */}
            {showStopDrugModal && (
                <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-[9999] p-4 animate-fade-in">
                    <div className="bg-white rounded-xl shadow-2xl max-w-md w-full overflow-hidden border-t-4 border-red-600">
                        <div className="bg-red-50 p-4 border-b border-red-100 flex justify-between items-center">
                            <h3 className="font-bold text-lg text-red-800 flex items-center gap-2">
                                🛑 {t('Reason for Stopping Medication')}
                            </h3>
                            <button
                                onClick={() => { setShowStopDrugModal(false); setStopDrugTarget(null); setStopDrugReason(''); }}
                                className="text-gray-400 hover:text-gray-600 text-2xl font-bold"
                            >
                                &times;
                            </button>
                        </div>
                        <div className="p-5 space-y-4">
                            <div className="bg-gray-50 border p-3 rounded-lg">
                                <p className="text-xs text-gray-500 font-semibold uppercase">{t('Target Medication')}</p>
                                <p className="font-bold text-gray-800 text-base">{stopDrugTarget?.medName}</p>
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">
                                    {t('Discontinue Reason')} <span className="text-red-500">*</span>
                                </label>
                                <textarea
                                    className="w-full border border-gray-300 p-3 rounded-lg focus:ring-2 focus:ring-red-400 outline-none text-sm"
                                    rows="3"
                                    placeholder={t('e.g. Patient experienced allergic rash, Adverse reaction, Treatment complete, etc.')}
                                    value={stopDrugReason}
                                    onChange={(e) => setStopDrugReason(e.target.value)}
                                    autoFocus
                                ></textarea>
                            </div>
                        </div>
                        <div className="bg-gray-50 p-4 border-t flex justify-end gap-3">
                            <button
                                onClick={() => { setShowStopDrugModal(false); setStopDrugTarget(null); setStopDrugReason(''); }}
                                className="px-4 py-2 text-gray-600 hover:bg-gray-200 rounded-lg font-semibold text-sm transition"
                            >
                                {t('Cancel')}
                            </button>
                            <button
                                onClick={handleConfirmStopDrug}
                                className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-bold text-sm shadow transition flex items-center gap-2"
                            >
                                🛑 {t('Confirm & Stop Medication')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </Layout >
    );
};

export default NurseTriage;


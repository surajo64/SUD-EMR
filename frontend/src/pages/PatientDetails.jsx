import { useState, useEffect, useContext } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import { formatAge } from '../utils/patientUtils';
import AuthContext from '../context/AuthContext';
import { AppContext } from '../context/AppContext';
import { checkRange, getRangeColorClass } from '../utils/labUtils';
import Layout from '../components/Layout';
import LoadingOverlay from '../components/loadingOverlay';
import AppointmentModal from '../components/AppointmentModal';
import { FaTimes, FaFileMedical, FaPills, FaChevronDown, FaChevronUp, FaHeartbeat, FaNotesMedical, FaProcedures, FaXRay, FaVial, FaUserMd, FaCalendarPlus, FaPlus, FaTrash, FaEdit, FaSearch, FaClock, FaChevronRight, FaFileAlt, FaCheckCircle, FaInfoCircle, FaDollarSign, FaPrint, FaUpload, FaEye, FaDownload, FaStethoscope, FaClipboardList, FaCheck, FaCommentAlt } from 'react-icons/fa';
import icd11Data from '../data/icd11.json';
import useHospitalSettings from '../hooks/useHospitalSettings';
import { useLanguage } from '../context/LanguageContext';
import { hasRole, hasOnlyRoles } from '../utils/roleUtils';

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

const anaestheticMachineItems = [
    { key: 'primaryOxygenChecked', label: 'PRIMARY OXYGEN source checked' },
    { key: 'backupOxygenAvailable', label: 'BACK-UP OXYGEN available' },
    { key: 'oxygenAlarmWorking', label: 'OXYGEN ALARM working (if present)' },
    { key: 'flowmetersWorking', label: 'FLOWMETERS working' },
    { key: 'vaporiserAttachedFull', label: 'VAPORISER attached and full' },
    { key: 'leakTestPassed', label: 'Anaesthetic machine passes LEAK TEST' },
    { key: 'scavengingChecked', label: 'SCAVENGING checked' },
    { key: 'monitoringEquipmentFunctioning', label: 'Available MONITORING equipment functioning' },
    { key: 'halothaneIsofluraneAvailable', label: 'Sufficient Halothane & Isoflurane available' }
];

const medicationsEquipmentItems = [
    { key: 'emergencyEquipmentChecked', label: 'EMERGENCY equipment and medications checked' },
    { key: 'endotrachealTubesChecked', label: 'Endotracheal tubes (cuffs checked)' },
    { key: 'airwayAidsChecked', label: 'Airway aids (e.g. laryngoscope, urinary catheter, lidocaine spray, suction, guide-wire/stylet)' },
    { key: 'selfInflatingBagChecked', label: 'Self-inflating bag (or demand valve for equine anaesthetics)' },
    { key: 'intravenousCannulaeChecked', label: 'Intravenous cannulae' },
    { key: 'fluidAdministrationSetChecked', label: 'Fluid administration set' },
    { key: 'isotonicCrystalloidChecked', label: 'Isotonic crystalloid solution ie. normal saline' },
    { key: 'epinephrineChecked', label: 'Epinephrine/adrenaline' },
    { key: 'atropineChecked', label: 'Atropine' },
    { key: 'antagonistsChecked', label: 'Antagonists (e.g. atipamezole, naloxone/butorphanol)' }
];

const PatientDetails = () => {
    const { id } = useParams();
    const { user } = useContext(AuthContext);
    const { backendUrl } = useContext(AppContext);
    const { settings: hospitalSettings } = useHospitalSettings();
    const { language, t } = useLanguage();
    const dateLocale = language === 'fr' ? 'fr-FR' : 'en-GB';

    const translateGender = (val) => {
        if (!val) return '';
        const map = {
            Male: t('Male'),
            Female: t('Female'),
            Other: t('Other'),
            male: t('Male'),
            female: t('Female'),
            other: t('Other')
        };
        return map[val] || val;
    };

    const translateStatus = (val) => {
        if (!val) return '';
        const map = {
            registered: t('Registered'),
            payment_pending: t('Payment Pending'),
            in_nursing: t('In Nursing'),
            with_doctor: t('With Doctor'),
            awaiting_services: t('Awaiting Services'),
            in_pharmacy: t('In Pharmacy'),
            in_lab: t('In Lab'),
            in_radiology: t('In Radiology'),
            in_ward: t('In Ward'),
            in_progress: t('In Progress'),
            admitted: t('Admitted'),
            Admitted: t('Admitted'),
            discharged: t('Discharged'),
            Discharged: t('Discharged'),
            completed: t('Completed'),
            Completed: t('Completed'),
            cancelled: t('Cancelled'),
            pending: t('Pending'),
            Pending: t('Pending'),
            dispensed: t('Dispensed'),
            rejected: t('Rejected'),
            Draft: t('Draft'),
            Final: t('Final')
        };
        return map[val] || val;
    };

    const translateEncounterType = (val) => {
        if (!val) return '';
        const map = {
            Outpatient: t('Outpatient'),
            Inpatient: t('Inpatient'),
            Emergency: t('Emergency'),
            'ANC Visit': t('ANC Visit'),
            'Ophthalmology Visit': t('Ophthalmology Visit'),
            'External Investigation': t('External Investigation'),
            'Follow-up': t('Follow-up')
        };
        return map[val] || val;
    };

    const translateRole = (val) => {
        if (!val) return '';
        const map = {
            doctor: t('Doctor'),
            nurse: t('Nurse'),
            matron: t('Matron'),
            pharmacist: t('Pharmacist'),
            receptionist: t('Receptionist'),
            admin: t('Admin'),
            lab_technician: t('Lab Technician'),
            lab_scientist: t('Lab Scientist'),
            radiologist: t('Radiologist'),
            cashier: t('Cashier')
        };
        return map[val.toLowerCase()] || val;
    };

    const translateOrderType = (val) => {
        if (!val) return '';
        const map = {
            'Admission order': t('Admission order'),
            'Discharge order': t('Discharge order'),
            Others: t('Others')
        };
        return map[val] || val;
    };

    const translateRelationship = (val) => {
        if (!val) return '';
        const map = {
            self: t('Self'),
            child: t('Child'),
            spouse: t('Spouse'),
            mother: t('Mother'),
            father: t('Father'),
            other: t('Other')
        };
        return map[val.toLowerCase()] || val;
    };

    const formatDurationText = (dur) => {
        if (!dur) return '-';
        if (!isNaN(dur)) {
            return language === 'fr' ? `${dur} jours` : `${dur} days`;
        }
        if (language === 'fr' && typeof dur === 'string') {
            if (dur === 'As directed') return t('As directed');
            return dur
                .replace(/\bdays\b/gi, 'jours')
                .replace(/\bday\b/gi, 'jour')
                .replace(/\bweeks\b/gi, 'semaines')
                .replace(/\bweek\b/gi, 'semaine')
                .replace(/\bmonths\b/gi, 'mois')
                .replace(/\bmonth\b/gi, 'mois');
        }
        return dur;
    };
    const [loading, setLoading] = useState(false);
    const [patient, setPatient] = useState(null);
    const [encounter, setEncounter] = useState(null);
    const [vitals, setVitals] = useState(null);
    const [vitalsList, setVitalsList] = useState([]);
    const [labCharges, setLabCharges] = useState([]);
    const [ophthalmologyCharges, setOphthalmologyCharges] = useState([]);
    const [radiologyCharges, setRadiologyCharges] = useState([]);
    const [inventoryDrugs, setInventoryDrugs] = useState([]);
    const [expandedDays, setExpandedDays] = useState({});

    // Parse text-based template or saved result into table format
    const parseTextTemplate = (template) => {
        if (!template) return [];

        const lines = template.split('\n');
        const params = [];

        for (const line of lines) {
            // Match patterns like "- WBC: _____ x10^3/Î¼L (Normal: 4.0-11.0)"
            // OR "- Malaria: ++ Positive/Negative"
            const match = line.match(/^\s*-\s*([^:]+):\s*(.*?)(?:\s*\(?(?:Normal:\s*)?([^)]*)\)?)?$/);
            if (match) {
                const name = match[1].trim();
                let fullValue = match[2].trim();
                const normalRange = (match[3] || '').trim();

                // Extract value from underscores if present (e.g., "__yes__")
                const valueMatch = fullValue.match(/^_*([^_]*)_*$/);
                const value = valueMatch ? valueMatch[1].trim() : fullValue;

                params.push({
                    name,
                    value: value === '_____' ? '' : value,
                    unit: '', // Text templates usually don't have separate unit column
                    normalRange
                });
            }
        }
        return params;
    };

    const handleUniversalPrint = (order) => {
        try {
            const printWindow = window.open("", "_blank");
            if (!printWindow) {
                alert(t('Please allow popups for this website to print reports.'));
                return;
            }

            const printContent = `
                <html>
                    <head>
                        <title>${t('Laboratory Report')} - ${order.testName}</title>
                        <style>
                            body { font-family: Arial, sans-serif; padding: 40px; max-width: 800px; margin: 0 auto; color: #1a202c; }
                            .header { text-align: center; margin-bottom: 20px; border-bottom: 2px solid #333; padding-bottom: 10px; }
                            .header h1 { font-size: 28px; margin: 0; }
                            .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 30px; font-size: 14px; }
                            .info-grid p { margin: 8px 0; }
                            .results-section { border-top: 1px solid #333; border-bottom: 1px solid #333; padding: 20px 0; margin-bottom: 30px; }
                            .results-section h3 { font-size: 18px; margin-bottom: 15px; }
                            .results-content { background: #f9f9f9; padding: 15px; white-space: pre-wrap; font-family: monospace; font-size: 13px; }
                            .signature-section { margin-top: 40px; padding-top: 20px; border-top: 1px solid #333; }
                            .signature-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; }
                            .signature-grid p { margin: 5px 0; font-size: 13px; }
                            .footer { margin-top: 30px; text-align: center; font-size: 11px; color: #666; }
                            @media print {
                                body { padding: 0; }
                                .results-content { background: none; }
                            }
                        </style>
                    </head>
                    <body>
                        <div class="header">
                            ${systemSettings?.hospitalLogo ? `<img src="${systemSettings.hospitalLogo}" style="height: 150px; max-width: 250px; object-fit: contain; margin-bottom: 0;" />` : ''}
                            <h1 style="margin: 0 0 5px 0;">${systemSettings?.reportHeader || t('LABORATORY REPORT')}</h1>
                            <p style="margin: 5px 0; font-size: 14px;">${systemSettings?.address || ''}</p>
                            <p style="margin: 2px 0; font-size: 12px;">
                                ${systemSettings?.phone ? `${t('Phone')}: ${systemSettings.phone}` : ''}
                                ${systemSettings?.phone && systemSettings?.email ? ' | ' : ''}
                                ${systemSettings?.email ? `${t('Email')}: ${systemSettings.email}` : ''}
                            </p>
                            <h2 style="font-size: 20px; border-top: 1px solid #eee; padding-top: 10px; margin-top: 10px;">${t('Laboratory Report')}</h2>
                        </div>

                        <div class="info-grid">
                            <div>
                                <p><strong>${t('Patient Name')}:</strong> ${patient?.name}</p>
                                <p><strong>${t('MRN')}:</strong> ${patient?.mrn}</p>
                                <p><strong>${t('Age/Sex')}:</strong> ${formatAge(patient?.dateOfBirth, language)} / ${translateGender(patient?.gender)}</p>
                            </div>
                            <div>
                                <p><strong>${t('Test Name')}:</strong> ${order.testName}</p>
                                <p><strong>${t('Date Ordered')}:</strong> ${new Date(order.createdAt).toLocaleDateString(dateLocale)}</p>
                                <p><strong>${t('Ref. Doctor')}:</strong> ${order.doctor?.name || t('Self')}</p>
                            </div>
                        </div>

                        ${order.clinicalDetails ? `
                        <div style="margin-bottom: 20px; padding: 10px; background: #f9fafb; border-left: 4px solid #9ca3af; font-style: italic;">
                            <p style="margin: 0; font-weight: bold; font-style: normal; color: #374151; font-size: 14px;">${t('Clinical Detail')}:</p>
                            <p style="margin: 5px 0 0 0; font-size: 13px; color: #4b5563;">${order.clinicalDetails}</p>
                        </div>
                        ` : ''}

                        <div class="results-section">
                            <h3>${t('Test Results')}:</h3>
                            ${(() => {
                    try {
                        const parsed = JSON.parse(order.result);
                        if (parsed.format === 'table' && Array.isArray(parsed.parameters)) {
                            return `
                                            <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
                                                <thead>
                                                    <tr style="background: #f3f4f6;">
                                                        <th style="text-align: left; padding: 12px; border: 1px solid #d1d5db; font-weight: 600;">${t('Parameter')}</th>
                                                        <th style="text-align: left; padding: 12px; border: 1px solid #d1d5db; font-weight: 600; width: 120px;">${t('Value')}</th>
                                                        <th style="text-align: left; padding: 12px; border: 1px solid #d1d5db; font-weight: 600; width: 100px;">${t('Unit')}</th>
                                                        <th style="text-align: left; padding: 12px; border: 1px solid #d1d5db; font-weight: 600; width: 150px;">${t('Normal Range')}</th>
                                                        <th style="text-align: center; padding: 12px; border: 1px solid #d1d5db; font-weight: 600; width: 80px;">${t('Status')}</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    ${parsed.parameters.map(p => {
                                const rangeS = checkRange(p.value, p.normalRange);
                                let bgColor = '#f9fafb';
                                let statusText = '';
                                let statusColor = '';

                                if (p.value) {
                                    if (rangeS === 'low') {
                                        bgColor = '#fed7aa';
                                        statusText = `↓ ${t('LOW')}`;
                                        statusColor = '#9a3412';
                                    } else if (rangeS === 'high') {
                                        bgColor = '#fecaca';
                                        statusText = `↑ ${t('HIGH')}`;
                                        statusColor = '#991b1b';
                                    } else {
                                        bgColor = '#d1fae5';
                                        statusText = `✓ ${t('Normal')}`;
                                        statusColor = '#065f46';
                                    }
                                }

                                return `
                                                            <tr style="background: ${bgColor};">
                                                                <td style="padding: 10px; border: 1px solid #d1d5db; font-weight: 500;">${p.name}</td>
                                                                <td style="padding: 10px; border: 1px solid #d1d5db; font-weight: 600;">${p.value || '-'}</td>
                                                                <td style="padding: 10px; border: 1px solid #d1d5db; color: #6b7280;">${p.unit || ''}</td>
                                                                <td style="padding: 10px; border: 1px solid #d1d5db; color: #6b7280;">${p.normalRange || ''}</td>
                                                                <td style="padding: 10px; border: 1px solid #d1d5db; text-align: center;">
                                                                    ${(p.value && !p.name.toLowerCase().trim().includes('blood group') && !p.name.toLowerCase().trim().includes('genotype')) ? `<span style="color: ${statusColor}; font-weight: 600; font-size: 11px;">${statusText}</span>` : ''}
                                                                </td>
                                                            </tr>
                                                        `;
                            }).join('')}
                                                </tbody>
                                            </table>
                                        `;
                        }
                    } catch (e) {
                        // Not JSON - try to parse as text-to-table
                        const parsedParams = parseTextTemplate(order.result);
                        if (parsedParams.length > 0) {
                            return `
                                <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
                                    <thead>
                                        <tr style="background: #f3f4f6;">
                                            <th style="text-align: left; padding: 12px; border: 1px solid #d1d5db; font-weight: 600;">${t('Parameter')}</th>
                                            <th style="text-align: left; padding: 12px; border: 1px solid #d1d5db; font-weight: 600; width: 250px;">${t('Result')}</th>
                                            <th style="text-align: left; padding: 12px; border: 1px solid #d1d5db; font-weight: 600; width: 200px;">${t('Normal Range')}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${parsedParams.map(param => `
                                            <tr>
                                                <td style="padding: 10px; border: 1px solid #d1d5db; font-weight: 500;">${param.name}</td>
                                                <td style="padding: 10px; border: 1px solid #d1d5db; font-weight: 600;">${param.value || '-'}</td>
                                                <td style="padding: 10px; border: 1px solid #d1d5db; color: #6b7280;">${param.normalRange || ''}</td>
                                            </tr>
                                        `).join('')}
                                    </tbody>
                                </table>
                            `;
                        }
                    }
                    return `<div class="text-result">${order.result}</div>`;
                })()}
                        </div>

                        <div class="signature-section" style="margin-top: 30px; padding-top: 15px; border-top: 2px solid #333;">
                            <h4 style="margin: 0 0 15px 0; text-transform: uppercase; font-size: 12px; letter-spacing: 1px; color: #374151;">${t('Audit Trail & Signatures')}</h4>
                            <div class="signature-grid" style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px;">
                                ${order.signedBy ? `
                                    <div style="padding: 10px; border: 1px solid #e5e7eb; border-radius: 6px;">
                                        <p style="margin: 0; font-size: 10px; font-weight: bold; color: #6b7280; text-transform: uppercase;">${t('Performed By')}</p>
                                        <p style="margin: 5px 0 0 0; font-size: 13px; font-weight: 600;">${order.signedBy.name}</p>
                                        <p style="margin: 2px 0 0 0; font-size: 11px; color: #9ca3af;">${new Date(order.signedAt).toLocaleString(dateLocale)}</p>
                                    </div>
                                ` : ''}

                                ${order.rejectedBy ? `
                                    <div style="padding: 10px; border: 1px solid #fee2e2; border-radius: 6px; background-color: #fef2f2;">
                                        <p style="margin: 0; font-size: 10px; font-weight: bold; color: #b91c1c; text-transform: uppercase;">${t('Rejected By')}</p>
                                        <p style="margin: 5px 0 0 0; font-size: 13px; font-weight: 600;">${order.rejectedBy.name || t('Lab Scientist')}</p>
                                        <p style="margin: 2px 0 0 0; font-size: 11px; color: #f87171;">${order.rejectionReason ? `${t('Reason')}: ${order.rejectionReason}` : ''}</p>
                                        <p style="margin: 2px 0 0 0; font-size: 11px; color: #f87171;">${new Date(order.rejectedAt).toLocaleString(dateLocale)}</p>
                                    </div>
                                ` : ''}

                                ${order.lastModifiedBy ? `
                                    <div style="padding: 10px; border: 1px solid #fef3c7; border-radius: 6px; background-color: #fffbeb;">
                                        <p style="margin: 0; font-size: 10px; font-weight: bold; color: #92400e; text-transform: uppercase;">${t('Last Edited By')}</p>
                                        <p style="margin: 5px 0 0 0; font-size: 13px; font-weight: 600;">${order.lastModifiedBy.name}</p>
                                        <p style="margin: 2px 0 0 0; font-size: 11px; color: #d97706;">${new Date(order.lastModifiedAt).toLocaleString(dateLocale)}</p>
                                    </div>
                                ` : ''}

                                ${order.approvedBy ? `
                                    <div style="padding: 10px; border: 1px solid #dcfce7; border-radius: 6px; background-color: #f0fdf4;">
                                        <p style="margin: 0; font-size: 10px; font-weight: bold; color: #166534; text-transform: uppercase;">${t('Verified & Approved By')}</p>
                                        <p style="margin: 5px 0 0 0; font-size: 13px; font-weight: 600;">${order.approvedBy.name}</p>
                                        <p style="margin: 2px 0 0 0; font-size: 11px; color: #22c55e;">${new Date(order.approvedAt).toLocaleString(dateLocale)}</p>
                                    </div>
                                ` : ''}
                            </div>
                        </div>

                        <div class="footer" style="margin-top: 30px; text-align: center; font-size: 11px; color: #666;">
                            <p>${t('This is an electronically signed document. No handwritten signature is required.')}</p>
                        </div>
                        <script>
                            window.onload = function() { 
                                window.focus();
                                setTimeout(() => {
                                    window.print();
                                    window.close();
                                }, 250);
                            }
                        </script>
                    </body>
                </html>
            `;

            printWindow.document.write(printContent);
            printWindow.document.close();
        } catch (err) {
            console.error("Print Error:", err);
            toast.error(language === 'fr' ? `Erreur lors de la génération du rapport : ${err.message}` : `Error generating report: ${err.message}`);
        }
    };
    // State for collapsible clinical notes sections
    const [expandedSections, setExpandedSections] = useState({
        history: true, // History section expanded by default
        physicalExam: true, // Physical Examination expanded by default
        assessment: true // Assessment & Plan expanded by default
    });

    // Blank Eye Examination Fields (Nigerian Ophthalmic Clerking Standard)
    const blankEyeExamFields = {
        vaDistanceUnaidedOD: '',
        vaDistanceUnaidedOS: '',
        vaDistancePinholeOD: '',
        vaDistancePinholeOS: '',
        vaDistanceAidedOD: '',
        vaDistanceAidedOS: '',
        vaNearOD: '',
        vaNearOS: '',
        refractionOD: '',
        refractionOS: '',
        iopOD: '',
        iopOS: '',
        iopMethod: '',
        iopTime: '',
        dilatingDrops: '',
        adnexaOD: '',
        adnexaOS: '',
        conjunctivaScleraOD: '',
        conjunctivaScleraOS: '',
        corneaOD: '',
        corneaOS: '',
        anteriorChamberOD: '',
        anteriorChamberOS: '',
        irisPupilOD: '',
        irisPupilOS: '',
        lensOD: '',
        lensOS: '',
        vitreousOD: '',
        vitreousOS: '',
        opticDiscOD: '',
        opticDiscOS: '',
        maculaOD: '',
        maculaOS: '',
        retinaVesselsOD: '',
        retinaVesselsOS: '',
        retinaBackgroundOD: '',
        retinaBackgroundOS: '',
        ocularMotility: '',
        gonioscopySpecialOD: '',
        gonioscopySpecialOS: '',
        ocularHistoryNotes: '',
        generalPhysicalExam: ''
    };

    // Nigerian Normal Eye Examination Findings Preset
    const normalEyeExamPreset = {
        vaDistanceUnaidedOD: '6/6',
        vaDistanceUnaidedOS: '6/6',
        vaDistancePinholeOD: '6/6',
        vaDistancePinholeOS: '6/6',
        vaDistanceAidedOD: '6/6',
        vaDistanceAidedOS: '6/6',
        vaNearOD: 'N5',
        vaNearOS: 'N5',
        refractionOD: 'Plano',
        refractionOS: 'Plano',
        iopOD: '14',
        iopOS: '15',
        iopMethod: 'Goldmann Applanation Tonometry (GAT)',
        iopTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        dilatingDrops: 'Tropicamide 1% + Phenylephrine 2.5%',
        adnexaOD: 'Normal eyelids, lashes, and orbital margins. No ptosis, no trichiasis, lacrimal puncta patent.',
        adnexaOS: 'Normal eyelids, lashes, and orbital margins. No ptosis, no trichiasis, lacrimal puncta patent.',
        conjunctivaScleraOD: 'Quiet, normal lustre, no hyperaemia/ciliary flush, no follicles, white sclera.',
        conjunctivaScleraOS: 'Quiet, normal lustre, no hyperaemia/ciliary flush, no follicles, white sclera.',
        corneaOD: 'Clear, smooth, bright, intact epithelium, normal corneal sensation.',
        corneaOS: 'Clear, smooth, bright, intact epithelium, normal corneal sensation.',
        anteriorChamberOD: 'Deep and quiet, Van Herick Grade IV, no cells, no flare, no hyphema/hypopyon.',
        anteriorChamberOS: 'Deep and quiet, Van Herick Grade IV, no cells, no flare, no hyphema/hypopyon.',
        irisPupilOD: 'Normal pattern & color. Pupil round, regular, reactive to light (PERRLA), no RAPD.',
        irisPupilOS: 'Normal pattern & color. Pupil round, regular, reactive to light (PERRLA), no RAPD.',
        lensOD: 'Clear, normal transparency, no cataractous opacities.',
        lensOS: 'Clear, normal transparency, no cataractous opacities.',
        vitreousOD: 'Clear, optically empty, no cells, no floaters or hemorrhage.',
        vitreousOS: 'Clear, optically empty, no cells, no floaters or hemorrhage.',
        opticDiscOD: 'Pink, well-defined margins, CDR 0.3, healthy neuroretinal rim (ISNT rule followed).',
        opticDiscOS: 'Pink, well-defined margins, CDR 0.3, healthy neuroretinal rim (ISNT rule followed).',
        maculaOD: 'Normal foveal light reflex, no macular edema, drusen, or scars.',
        maculaOS: 'Normal foveal light reflex, no macular edema, drusen, or scars.',
        retinaVesselsOD: 'Normal calibre and branching, A:V ratio 2:3, no AV nipping, no neovascularization.',
        retinaVesselsOS: 'Normal calibre and branching, A:V ratio 2:3, no AV nipping, no neovascularization.',
        retinaBackgroundOD: 'Attached, uniform pink reflex, no retinal hemorrhages, exudates, or tears.',
        retinaBackgroundOS: 'Attached, uniform pink reflex, no retinal hemorrhages, exudates, or tears.',
        ocularMotility: 'Full and free ocular movements in all 9 cardinal positions of gaze. Orthophoric at near and distance.',
        gonioscopySpecialOD: 'Shaffer Grade IV (open angle, all structures visible to ciliary body band).',
        gonioscopySpecialOS: 'Shaffer Grade IV (open angle, all structures visible to ciliary body band).',
        ocularHistoryNotes: 'No previous ocular trauma or surgery. No traditional eye medication (TEM) use.',
        generalPhysicalExam: 'Patient alert and ambulatory. No pallor, no jaundice, systemic vital signs stable.'
    };

    // SOAP Note - Structured Clinical Documentation
    const [soapNote, setSoapNote] = useState({
        presentingComplaints: '',
        historyOfPresentingComplaint: '',
        systemReview: '',
        pastMedicalSurgicalHistory: '',
        socialFamilyHistory: '',
        drugsHistory: '',
        functionalCognitiveStatus: '',
        menstruationGynecologicalObstetricsHistory: '',
        pregnancyHistory: '',
        immunization: '',
        nutritional: '',
        developmentalMilestones: '',
        // Physical Examination
        generalAppearance: '',
        heent: '',
        neck: '',
        cvs: '',
        resp: '',
        abd: '',
        neuro: '',
        msk: '',
        skin: '',
        ...blankEyeExamFields,
        assessment: '',
        plan: '',
        diagnosis: [] // Array of {code, description}
    });

    // ANC Note - Nigerian Antenatal Care Documentation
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
        // Maternal Vitals
        maternalWeight: '',
        maternalBP: '',
        maternalPulse: '',
        maternalTemp: '',
        maternalHb: '',
        urinalysis: '',
        // Obstetric Examination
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
        // Investigations & Prophylaxis
        malariaProphylaxis: '',
        tetanusToxoid: '',
        ironFolate: '',
        hivStatus: '',
        syphilisStatus: '',
        bloodGroupGenotype: '',
        // Plan
        assessment: '',
        plan: '',
        ancCounselling: '',
        ancReferral: '',
        nextAppointment: '',
        diagnosis: []
    };
    const [ancNote, setAncNote] = useState(blankAncNote);

    const [diagSearchTerm, setDiagSearchTerm] = useState('');
    const [showDiagDropdown, setShowDiagDropdown] = useState(false);
    const [showSoapModal, setShowSoapModal] = useState(false);
    const [editingNoteId, setEditingNoteId] = useState(null); // null = new note, string = editing existing note _id
    const [showDischargeModal, setShowDischargeModal] = useState(false);
    const [dischargeNote, setDischargeNote] = useState('');

    // Inpatient Conversion State
    const [showConvertModal, setShowConvertModal] = useState(false);
    const [wards, setWards] = useState([]);
    const [selectedWard, setSelectedWard] = useState('');
    const [selectedBed, setSelectedBed] = useState('');
    const [retainershipDepositStatus, setRetainershipDepositStatus] = useState([]);
    const [availableBeds, setAvailableBeds] = useState([]);

    const [showDrugAdminModal, setShowDrugAdminModal] = useState(false);
    const [adminForm, setAdminForm] = useState({
        prescriptionId: '',
        medicineId: '',
        medicineName: '',
        dosage: '',
        date: '',
        time: '',
        remarks: ''
    });

    const [showCompleteTaskModal, setShowCompleteTaskModal] = useState(false);
    const [taskToComplete, setTaskToComplete] = useState(null);
    const [nurseTaskComment, setNurseTaskComment] = useState('');

    // Unified Investigation Orders
    const [investigationType, setInvestigationType] = useState(''); // 'lab', 'ophthalmology', 'radiology'
    const [selectedInvestigationTest, setSelectedInvestigationTest] = useState('');
    const [tempInvestigationOrders, setTempInvestigationOrders] = useState([]);
    const [investigationSearchTerm, setInvestigationSearchTerm] = useState('');
    const [showInvestigationDropdown, setShowInvestigationDropdown] = useState(false);
    const [investigationClinicalDetails, setInvestigationClinicalDetails] = useState('');
    const [selectedDrug, setSelectedDrug] = useState('');
    const [drugQuantity, setDrugQuantity] = useState(1);
    const [drugStrength, setDrugStrength] = useState('');
    const [drugFormulation, setDrugFormulation] = useState('');
    const [drugDosageText, setDrugDosageText] = useState('');
    const [drugNote, setDrugNote] = useState('');
    const [drugFrequency, setDrugFrequency] = useState('');
    const [drugDuration, setDrugDuration] = useState('');
    const [drugRoute, setDrugRoute] = useState('');

    // Multi-Drug Prescription State
    const [drugSearchTerm, setDrugSearchTerm] = useState('');
    const [filteredDrugs, setFilteredDrugs] = useState([]);
    const [tempDrugs, setTempDrugs] = useState([]); // List of drugs to prescribe
    const [buyOutside, setBuyOutside] = useState(false); // New state for Buy Outside
    const [showDrugDropdown, setShowDrugDropdown] = useState(false);
    const [metadataOptions, setMetadataOptions] = useState({
        dosage: [],
        frequency: [],
        route: [],
        form: []
    });

    // History & Lists
    const [pastEncounters, setPastEncounters] = useState([]);
    const [viewingPastEncounter, setViewingPastEncounter] = useState(false); // New state for read-only mode
    const [currentLabOrders, setCurrentLabOrders] = useState([]);
    const [currentOphthOrders, setCurrentOphthOrders] = useState([]);
    const [currentRadOrders, setCurrentRadOrders] = useState([]);
    const [currentPrescriptions, setCurrentPrescriptions] = useState([]);
    const [clinicalNotes, setClinicalNotes] = useState([]); // Other Notes (general)
    const [newNote, setNewNote] = useState('');
    const [showNoteModal, setShowNoteModal] = useState(false);
    // Ward Round Notes
    const [wardRoundNotes, setWardRoundNotes] = useState([]);
    const [newWardRoundNote, setNewWardRoundNote] = useState('');
    const [showWardRoundModal, setShowWardRoundModal] = useState(false);
    // Theatre Operation Notes
    const [theatreNotes, setTheatreNotes] = useState([]);
    const [consents, setConsents] = useState([]); // Detached consents state
    const [showTheatreModal, setShowTheatreModal] = useState(false);
    const [editingTheatreNote, setEditingTheatreNote] = useState(null);
    const emptyTheatreNote = {
        dateOfSurgery: '', startTime: '', endTime: '', theatreName: '',
        surgeryType: 'Elective', procedurePerformed: '', preOperativeDiagnosis: '',
        postOperativeDiagnosis: '', operativeFindings: '', operativeNotes: '',
        estimatedBloodLoss: '', bloodTransfusion: '', complications: '', drains: '',
        specimens: '', implants: '', woundClosure: '', postOperativeCondition: '',
        postOperativeInstructions: '', leadSurgeon: '', assistantSurgeons: '',
        anaesthetist: '', scrubNurse: '', circulatingNurse: '', anaesthesiaType: '',
        anaesthesiaNote: '', digitalSignature: '', status: 'Draft'
    };
    const [theatreNoteForm, setTheatreNoteForm] = useState({ ...emptyTheatreNote });
    const [showConsentModal, setShowConsentModal] = useState(false);
    const [consentActiveNote, setConsentActiveNote] = useState(null);
    const [consentTab, setConsentTab] = useState('digital');
    const [consentFile, setConsentFile] = useState(null);
    const [isConsentViewing, setIsConsentViewing] = useState(false);
    const emptyConsentForm = {
        patientName: '',
        patientAddress: '',
        physicianName: '',
        procedureName: '',
        consentDate: '',
        relationship: 'self',
        explanationDate: '',
        patientSignatureName: '',
        patientSignatureDate: '',
        surgeonSignatureName: '',
        surgeonSignatureDate: '',
        guardianSignatureName: '',
        guardianSignatureDate: '',
        anaesthetistSignatureName: '',
        anaesthetistSignatureDate: '',
        relationshipWithPatient: '',
        patientThumbprint: '',
        patientThumbprintDate: '',
        witnessThumbprint: '',
        witnessThumbprintDate: '',
    };
    const [consentForm, setConsentForm] = useState({ ...emptyConsentForm });
    const [dispensedPrescriptions, setDispensedPrescriptions] = useState([]);
    const [administrationHistory, setAdministrationHistory] = useState([]);

    // Stop / Discontinue Drug Modal States
    const [showStopDrugModal, setShowStopDrugModal] = useState(false);
    const [stopDrugTarget, setStopDrugTarget] = useState(null);
    const [stopDrugReason, setStopDrugReason] = useState('');

    const handleConfirmStopDrug = async () => {
        if (!stopDrugTarget) return;
        if (!stopDrugReason.trim()) {
            toast.error(t('Please enter a reason for stopping this medication'));
            return;
        }

        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            await axios.put(
                `${backendUrl}/api/prescriptions/${stopDrugTarget.prescriptionId}/medicines/${stopDrugTarget.medIndex}/discontinue`,
                { reason: stopDrugReason.trim() },
                config
            );
            toast.success(t('Medication stopped! Reason logged for nurses.'));
            setShowStopDrugModal(false);
            setStopDrugTarget(null);
            setStopDrugReason('');
            fetchPatient();
        } catch (err) {
            console.error(err);
            toast.error(t('Error stopping medication'));
        }
    };

    const handleToggleReactivateDrug = async (prescriptionId, medIndex) => {
        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            await axios.put(
                `${backendUrl}/api/prescriptions/${prescriptionId}/medicines/${medIndex}/discontinue`,
                {},
                config
            );
            toast.success(t('Medication reactivated!'));
            fetchPatient();
        } catch (err) {
            console.error(err);
            toast.error(t('Error reactivating medication'));
        }
    };

    // Checklist States
    const [checklists, setChecklists] = useState([]);
    const [showChecklistModal, setShowChecklistModal] = useState(false);
    const [editingChecklist, setEditingChecklist] = useState(null);
    const emptyChecklistForm = {
        filledBy: '',
        // Anaesthetic Machine
        primaryOxygenChecked: '', backupOxygenAvailable: '', oxygenAlarmWorking: '',
        flowmetersWorking: '', vaporiserAttachedFull: '', leakTestPassed: '',
        scavengingChecked: '', monitoringEquipmentFunctioning: '', halothaneIsofluraneAvailable: '',
        // Medications/Equipment
        emergencyEquipmentChecked: '', endotrachealTubesChecked: '', airwayAidsChecked: '',
        selfInflatingBagChecked: '', intravenousCannulaeChecked: '', fluidAdministrationSetChecked: '',
        isotonicCrystalloidChecked: '', epinephrineChecked: '', atropineChecked: '', antagonistsChecked: ''
    };
    const [checklistForm, setChecklistForm] = useState({ ...emptyChecklistForm });

    const handleSaveChecklist = async () => {
        try {
            const payload = { ...checklistForm, filledAt: new Date().toISOString() };
            const { data } = await axios.post(`${backendUrl}/api/visits/${encounter._id}/checklists`, payload, { headers: { Authorization: `Bearer ${user.token}` } });
            setChecklists(data.checklists || []);
            setShowChecklistModal(false);
            setEditingChecklist(null);
            setChecklistForm({ ...emptyChecklistForm, filledBy: user.name || '' });
        } catch (err) {
            alert(err?.response?.data?.message || t('Failed to save checklist'));
        }
    };

    const printChecklistFromData = (chk) => {
        const printWindow = window.open('', '_blank');
        if (!printWindow) { alert(t('Please allow popups to print.')); return; }
        const yesL = t('Yes');
        const noL = t('No');
        const naL = t('N/A');
        const radioVal = (val) => val === 'yes' ? `☑ ${yesL}  ☐ ${noL}  ☐ ${naL}` : val === 'no' ? `☐ ${yesL}  ☑ ${noL}  ☐ ${naL}` : val === 'na' ? `☐ ${yesL}  ☐ ${noL}  ☑ ${naL}` : `☐ ${yesL}  ☐ ${noL}  ☐ ${naL}`;
        const rows = (items) => items.map(it => `<tr><td style="padding:6px 10px;border:1px solid #ccc;">${t(it.label)}</td><td style="padding:6px 10px;border:1px solid #ccc;font-family:monospace;">${radioVal(chk[it.key])}</td></tr>`).join('');
        printWindow.document.write(`<!DOCTYPE html><html><head><title>${t('Anaesthetic Checklist')}</title><style>body{font-family:Arial,sans-serif;padding:30px;color:#111}h2{text-align:center}table{width:100%;border-collapse:collapse;margin-bottom:20px}th{background:#e8e8e8;padding:8px 10px;border:1px solid #ccc;text-align:left}p{font-size:13px}@media print{}</style></head><body>
            <h2>${t('Anaesthetic Machine / Medication & Equipment Checklist')}</h2>
            <p><strong>${t('Patient')}:</strong> ${patient?.name || ''} &nbsp;&nbsp; <strong>${t('MRN')}:</strong> ${patient?.mrn || ''}</p>
            <p><strong>${t('Filled by')}:</strong> ${chk.filledBy || ''} &nbsp;&nbsp; <strong>${t('Date')}:</strong> ${chk.filledAt ? new Date(chk.filledAt).toLocaleString(dateLocale) : t('N/A')}</p>
            <h3>${t('Section 1: Anaesthetic Machine')}</h3>
            <table><thead><tr><th>${t('Item')}</th><th>${t('Response')}</th></tr></thead><tbody>${rows(anaestheticMachineItems)}</tbody></table>
            <h3>${t('Section 2: Medications / Equipment')}</h3>
            <table><thead><tr><th>${t('Item')}</th><th>${t('Response')}</th></tr></thead><tbody>${rows(medicationsEquipmentItems)}</tbody></table>
            <script>window.onload=()=>{window.print();}<\/script></body></html>`);
        printWindow.document.close();
    };

    // Pre-Anaesthesia Checklist States
    const [preAnaesthesiaChecklists, setPreAnaesthesiaChecklists] = useState([]);
    const [showPreAnaesthesiaModal, setShowPreAnaesthesiaModal] = useState(false);
    const [editingPreAnaesthesiaChecklist, setEditingPreAnaesthesiaChecklist] = useState(null);
    const emptyPreAnaesthesiaForm = {
        firstName: '', lastName: '', patientMRN: '',
        historyClinicalExamSignificant: '', historyClinicalExamDetails: '',
        abnormalitiesWarrantInvestigation: '', specificInvestigationsDetails: '',
        abnormalitiesCanBeStabilised: '',
        anticipatedComplications: '', complicationManagement: '',
        premedication: '',
        painManagement: '', anaesthesiaInductionMaintenance: '',
        patientMonitoring: '', bodyTemperatureMaintenance: '',
        postAnaestheticManagement: '',
        facilitiesAvailable: '', unavailableResourcesDetails: '',
        filledBy: ''
    };
    const [preAnaesthesiaForm, setPreAnaesthesiaForm] = useState({ ...emptyPreAnaesthesiaForm });

    const handleSavePreAnaesthesiaChecklist = async () => {
        try {
            const payload = { ...preAnaesthesiaForm, filledAt: new Date().toISOString() };
            if (editingPreAnaesthesiaChecklist) payload._id = editingPreAnaesthesiaChecklist;
            const { data } = await axios.post(
                `${backendUrl}/api/visits/${encounter._id}/pre-anaesthesia-checklists`,
                payload,
                { headers: { Authorization: `Bearer ${user.token}` } }
            );
            setPreAnaesthesiaChecklists(data.preAnaesthesiaChecklists || []);
            setShowPreAnaesthesiaModal(false);
            setEditingPreAnaesthesiaChecklist(null);
            setPreAnaesthesiaForm({ ...emptyPreAnaesthesiaForm, filledBy: user.name || '' });
        } catch (err) {
            alert(err?.response?.data?.message || t('Failed to save pre-anaesthesia checklist'));
        }
    };

    const printPreAnaesthesiaChecklist = (chk) => {
        const printWindow = window.open('', '_blank');
        if (!printWindow) { alert(t('Please allow popups to print.')); return; }
        const selVal = (val) => val === 'yes' ? t('Yes') : val === 'no' ? t('No') : val || t('N/A');
        const row = (label, val) => `<tr><td style="padding:6px 10px;border:1px solid #ccc;font-weight:bold;width:50%;">${label}</td><td style="padding:6px 10px;border:1px solid #ccc;">${val || t('N/A')}</td></tr>`;
        printWindow.document.write(`<!DOCTYPE html><html><head><title>${t('Pre-Anaesthesia Checklist')}</title><style>body{font-family:Arial,sans-serif;padding:30px;color:#111}h2{text-align:center}table{width:100%;border-collapse:collapse;margin-bottom:20px}@media print{}</style></head><body>
            <h2>${t('Pre-Anaesthesia Checklist')}</h2>
            <p><strong>${t('Patient')}:</strong> ${chk.firstName || ''} ${chk.lastName || ''} &nbsp;&nbsp; <strong>${t('MRN')}:</strong> ${chk.patientMRN || ''}</p>
            <p><strong>${t('Filled by')}:</strong> ${chk.filledBy || ''} &nbsp;&nbsp; <strong>${t('Date')}:</strong> ${chk.filledAt ? new Date(chk.filledAt).toLocaleString(dateLocale) : t('N/A')}</p>
            <table>
                ${row(t('Has anything significant been identified in the history and/or clinical examination?'), selVal(chk.historyClinicalExamSignificant))}
                ${row(t('If yes, explain exactly what was identified'), chk.historyClinicalExamDetails)}
                ${row(t('Do any abnormalities warrant further investigation?'), selVal(chk.abnormalitiesWarrantInvestigation))}
                ${row(t('If yes, which specific investigations need to be requested?'), chk.specificInvestigationsDetails)}
                ${row(t('Can any abnormalities be stabilised prior to anaesthesia?'), selVal(chk.abnormalitiesCanBeStabilised))}
                ${row(t('What complications are anticipated during anaesthesia?'), chk.anticipatedComplications)}
                ${row(t('How can these complications be managed?'), chk.complicationManagement)}
                ${row(t('Would the patient benefit from premedication?'), selVal(chk.premedication))}
                ${row(t('How will any pain associated with the procedure be managed?'), chk.painManagement)}
                ${row(t('How will anaesthesia be induced & maintained?'), chk.anaesthesiaInductionMaintenance)}
                ${row(t('How will the patient be monitored?'), chk.patientMonitoring)}
                ${row(t("How will the patient's body temperature be maintained?"), chk.bodyTemperatureMaintenance)}
                ${row(t('How will the patient be managed in the post-anaesthetic period?'), chk.postAnaestheticManagement)}
                ${row(t('Are the required facilities, personnel & medications available?'), selVal(chk.facilitiesAvailable))}
                ${row(t('If not, list what/who is currently unavailable'), chk.unavailableResourcesDetails)}
            </table>
            <script>window.onload=()=>{window.print();}<\/script></body></html>`);
        printWindow.document.close();
    };

    // Postoperative Handover Checklist States
    const [postoperativeHandoverChecklists, setPostoperativeHandoverChecklists] = useState([]);
    const [showPostoperativeHandoverModal, setShowPostoperativeHandoverModal] = useState(false);
    const [editingPostoperativeHandoverChecklist, setEditingPostoperativeHandoverChecklist] = useState(null);
    const emptyPostoperativeHandoverForm = {
        patientNumber: '', firstName: '', lastName: '', age: '', allergyStatus: '', diagnosis: '', procedure: '',
        currentPatientStatusSelect: '', currentPatientStatusDetails: '', vitalsRecordedInEmr: '',
        anaesthesiaType: '', intraoperativeAnaestheticCourse: '', postoperativeBloodTransfusionRequired: '',
        medicationsGivenInTheatre: '', planForMonitoring: '', planForIntravenousFluids: '', planForPainRelief: '',
        planForLines: '', postoperativeInvestigationsRequired: '',
        consultantSurgeon: '', durationOfSurgery: '', intraoperativeSurgicalCourse: '', bloodLossTransfusions: '',
        planForNasogastricTube: '', dvtProphylaxisPlan: '', antibioticPlan: '',
        consultantAnaesthesiologistFirstName: '', consultantAnaesthesiologistLastName: '',
        nurseAnaesthetistFirstName: '', nurseAnaesthetistLastName: '',
        zonalWardNurseFirstName: '', zonalWardNurseLastName: '',
        filledBy: ''
    };
    const [postoperativeHandoverForm, setPostoperativeHandoverForm] = useState({ ...emptyPostoperativeHandoverForm });

    const handleSavePostoperativeHandoverChecklist = async () => {
        try {
            const payload = { ...postoperativeHandoverForm, filledAt: new Date().toISOString() };
            if (editingPostoperativeHandoverChecklist) payload._id = editingPostoperativeHandoverChecklist;
            const { data } = await axios.post(
                `${backendUrl}/api/visits/${encounter._id}/postoperative-handover-checklists`,
                payload,
                { headers: { Authorization: `Bearer ${user.token}` } }
            );
            setPostoperativeHandoverChecklists(data.postoperativeHandoverChecklists || []);
            setShowPostoperativeHandoverModal(false);
            setEditingPostoperativeHandoverChecklist(null);
            setPostoperativeHandoverForm({ ...emptyPostoperativeHandoverForm, filledBy: user.name || '' });
        } catch (err) {
            alert(err?.response?.data?.message || t('Failed to save postoperative handover checklist'));
        }
    };

    const printPostoperativeHandoverChecklist = (chk) => {
        const printWindow = window.open('', '_blank');
        if (!printWindow) { alert(t('Please allow popups to print.')); return; }
        const yesNoVal = (val) => val === 'yes' ? t('Yes') : val === 'no' ? t('No') : val;
        const row = (label, val) => `<tr><td style="padding:6px 10px;border:1px solid #ccc;font-weight:bold;width:50%;">${label}</td><td style="padding:6px 10px;border:1px solid #ccc;">${val || t('N/A')}</td></tr>`;
        printWindow.document.write(`<!DOCTYPE html><html><head><title>${t('Postoperative Handover Checklist')}</title><style>body{font-family:Arial,sans-serif;padding:30px;color:#111}h2{text-align:center}table{width:100%;border-collapse:collapse;margin-bottom:20px}@media print{}</style></head><body>
            <h2>${t('Postoperative Handover Checklist')}</h2>
            <p><strong>${t('Patient Name')}:</strong> ${chk.firstName || ''} ${chk.lastName || ''} &nbsp;&nbsp; <strong>${t('Patient No')}:</strong> ${chk.patientNumber || t('N/A')} &nbsp;&nbsp; <strong>${t('Age')}:</strong> ${chk.age || t('N/A')}</p>
            <p><strong>${t('Filled by')}:</strong> ${chk.filledBy || ''} &nbsp;&nbsp; <strong>${t('Date')}:</strong> ${chk.filledAt ? new Date(chk.filledAt).toLocaleString(dateLocale) : t('N/A')}</p>
            
            <h3>${t('1. Patient Specific Information')}</h3>
            <table>
                ${row(t('Allergy Status'), chk.allergyStatus)}
                ${row(t('Diagnosis'), chk.diagnosis)}
                ${row(t('Procedure'), chk.procedure)}
                ${row(t('Current Patient Status (Select)'), chk.currentPatientStatusSelect ? t(chk.currentPatientStatusSelect) : '')}
                ${row(t('Current Patient Status (Details)'), chk.currentPatientStatusDetails)}
                ${row(t('Has the zonal/ward nurse recorded the vital signs of the patient in the EMR?'), yesNoVal(chk.vitalsRecordedInEmr))}
            </table>

            <h3>${t('2. Anaesthetic Information')}</h3>
            <table>
                ${row(t('Anaesthesia Type'), chk.anaesthesiaType ? t(chk.anaesthesiaType) : '')}
                ${row(t('Intraoperative anaesthetic course and any complications'), chk.intraoperativeAnaestheticCourse)}
                ${row(t('Is a postoperative blood transfusion required?'), chk.postoperativeBloodTransfusionRequired)}
                ${row(t('Medications given in theatre'), chk.medicationsGivenInTheatre)}
                ${row(t('Plan for monitoring (Vitals parameter range and action)'), chk.planForMonitoring)}
                ${row(t('Plan for intravenous fluids'), chk.planForIntravenousFluids)}
                ${row(t('Plan for pain relief'), chk.planForPainRelief)}
                ${row(t('Plan for lines, eg- central venous, arterial'), chk.planForLines)}
                ${row(t('Any postoperative investigations required?'), chk.postoperativeInvestigationsRequired)}
            </table>

            <h3>${t('3. Surgical Information')}</h3>
            <table>
                ${row(t('Consultant Surgeon'), chk.consultantSurgeon)}
                ${row(t('Duration of Surgery'), chk.durationOfSurgery)}
                ${row(t('Intraoperative surgical course and any complications'), chk.intraoperativeSurgicalCourse)}
                ${row(t('How much blood was lost (if any)? Any blood transfusions during surgery? If so, how many pints?'), chk.bloodLossTransfusions)}
                ${row(t('Plan for nasogastric tube/feeding'), chk.planForNasogastricTube)}
                ${row(t('DVT prophylaxis plan'), chk.dvtProphylaxisPlan)}
                ${row(t('Antibiotic plan'), chk.antibioticPlan)}
                ${row(t('Consultant Anaesthesiologist'), `${chk.consultantAnaesthesiologistFirstName || ''} ${chk.consultantAnaesthesiologistLastName || ''}`.trim())}
                ${row(t('Nurse Anaesthetist'), `${chk.nurseAnaesthetistFirstName || ''} ${chk.nurseAnaesthetistLastName || ''}`.trim())}
                ${row(t('Zonal/Ward Nurse'), `${chk.zonalWardNurseFirstName || ''} ${chk.zonalWardNurseLastName || ''}`.trim())}
            </table>
            <script>window.onload=()=>{window.print();}<\/script></body></html>`);
        printWindow.document.close();
    };

    // Modal States
    const [showInvestigationModal, setShowInvestigationModal] = useState(false);
    const [showRxModal, setShowRxModal] = useState(false);
    const [showAppointmentModal, setShowAppointmentModal] = useState(false); // Appointment Modal State
    const [showReferralModal, setShowReferralModal] = useState(false); // Referral Modal State
    const [referrals, setReferrals] = useState([]); // List of referrals for current visit
    const [editingReferral, setEditingReferral] = useState(null); // Track which referral is being edited
    const [referralData, setReferralData] = useState({
        referredTo: '',
        reason: '',
        diagnosis: '',
        notes: '',
        medicalHistory: ''
    });


    const [systemSettings, setSystemSettings] = useState(null);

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
    }, []);

    useEffect(() => {
        const fetchMetadata = async () => {
            try {
                const { data } = await axios.get(`${backendUrl}/api/drug-metadata`, {
                    headers: { Authorization: `Bearer ${user.token}` }
                });
                const organized = {
                    dosage: data.filter(m => m.type === 'dosage' && m.isActive),
                    frequency: data.filter(m => m.type === 'frequency' && m.isActive),
                    route: data.filter(m => m.type === 'route' && m.isActive),
                    form: data.filter(m => m.type === 'form' && m.isActive)
                };
                setMetadataOptions(organized);
            } catch (error) {
                console.error('Error fetching drug metadata:', error);
            }
        };
        if (showRxModal) {
            fetchMetadata();
        }
    }, [showRxModal, backendUrl, user.token]);

    // Auto-calculate prescription quantity
    useEffect(() => {
        if (!showRxModal || !selectedDrug) return;

        const calculateTotal = () => {
            // Parse dose units (e.g., "1 tab", "500", "5ml")
            const parseDose = (str) => {
                if (!str) return 1;
                // If it contains strength like mg/mcg/g, we assume 1 unit of that strength
                if (/mg|mcg|g|ml|l|unit/i.test(str)) {
                    // But if it starts with a number, and that number is small (< 10), it might be units (e.g. 2mg)
                    // Actually, let's keep it simple: if it contains a strength unit, assume 1 unless it's like "2 tabs"
                    if (/tab|cap|pill|vial|amp/i.test(str)) {
                        const match = str.match(/^(\d+(\.\d+)?)/);
                        return match ? parseFloat(match[1]) : 1;
                    }
                    return 1;
                }
                const match = str.match(/^(\d+(\.\d+)?)/);
                const num = match ? parseFloat(match[1]) : 1;
                return num > 20 ? 1 : num; // If it's a large number (e.g. 500), it's likely strength
            };

            const doseUnits = parseDose(drugDosageText || drugStrength);

            // Parse frequencyMultiplier based on medical abbreviations
            const freqLower = (drugFrequency || '').toLowerCase().trim();
            let freqMultiplier = 1;

            if (freqLower === 'od' || freqLower.includes('once daily') || freqLower === 'daily' || freqLower === 'od' || freqLower === 'once' || freqLower === 'stat' || freqLower === 'nocte' || freqLower === 'ac' || freqLower === 'pc' || freqLower === 'hs' || freqLower === 'prn') {
                freqMultiplier = 1;
            } else if (freqLower === 'bd' || freqLower.includes('twice daily') || freqLower === 'bid' || freqLower.includes('twice') || freqLower.includes('12 hourly') || freqLower.includes('12h')) {
                freqMultiplier = 2;
            } else if (freqLower === 'tds' || freqLower.includes('three times daily') || freqLower === 'tid' || freqLower.includes('trice') || freqLower.includes('8 hourly') || freqLower.includes('8h')) {
                freqMultiplier = 3;
            } else if (freqLower === 'qid' || freqLower.includes('four times daily') || freqLower === '6 hourly') {
                freqMultiplier = 4;
            } else if (freqLower.includes('weekly')) {
                freqMultiplier = 1 / 7;
            } else if (freqLower.match(/(\d+)\s*times/)) {
                freqMultiplier = parseInt(freqLower.match(/(\d+)\s*times/)[1]);
            }

            // Parse totalDays
            const durationLower = (drugDuration || '').toLowerCase();
            const durMatch = durationLower.match(/(\d+(\.\d+)?)/);
            const durNum = durMatch ? parseFloat(durMatch[1]) : 0;
            let totalDays = durNum;

            if (durationLower.includes('week')) {
                totalDays = durNum * 7;
            } else if (durationLower.includes('month')) {
                totalDays = durNum * 30;
            }

            const total = Math.ceil(doseUnits * freqMultiplier * totalDays);
            if (total > 0 && !isNaN(total)) {
                setDrugQuantity(total);
            }
        };

        const timer = setTimeout(calculateTotal, 300); // Debounce
        return () => clearTimeout(timer);
    }, [drugDosageText, drugStrength, drugFrequency, drugDuration, showRxModal, selectedDrug]);

    // Tab State - default based on user role
    const getDefaultTab = () => {
        if (hasOnlyRoles(user, 'lab_technician', 'lab_scientist', 'radiologist', 'ophthalmology_technician', 'ophthalmologist')) return 'investigations';
        if (hasOnlyRoles(user, 'pharmacist')) return 'prescriptions';
        if (hasOnlyRoles(user, 'receptionist')) return 'referrals'; // Receptionists start at referrals tab
        return 'vitals';
    };
    const [activeTab, setActiveTab] = useState(getDefaultTab());
    const [showEditEncounterModal, setShowEditEncounterModal] = useState(false);
    const [editEncounterStatus, setEditEncounterStatus] = useState('');



    // Nurse Workflow State
    const [showVitalsModal, setShowVitalsModal] = useState(false);
    const [showNurseNoteModal, setShowNurseNoteModal] = useState(false);
    const [nursingNote, setNursingNote] = useState('');

    // Order Task States & Handlers
    const [showOrderTaskModal, setShowOrderTaskModal] = useState(false);
    const [editingTaskId, setEditingTaskId] = useState(null);
    const [orderType, setOrderType] = useState('');
    const [customOrderTask, setCustomOrderTask] = useState('');
    const [expectedDischargeDate, setExpectedDischargeDate] = useState('');
    const [orderInstructions, setOrderInstructions] = useState('');
    const [submittingOrderTask, setSubmittingOrderTask] = useState(false);

    const handleSaveOrderTask = async (e) => {
        e.preventDefault();
        if (!orderType) {
            toast.error(t('Please select an order type'));
            return;
        }
        if (orderType === 'Others' && !customOrderTask.trim()) {
            toast.error(t('Please specify the order task'));
            return;
        }
        if (orderType === 'Admission order' && !expectedDischargeDate) {
            toast.error(t('Please select expected date of discharge'));
            return;
        }
        if (!orderInstructions.trim()) {
            toast.error(t('Please enter instructions for the nurse'));
            return;
        }

        try {
            setSubmittingOrderTask(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const payload = {
                orderType,
                customOrderTask: orderType === 'Others' ? customOrderTask.trim() : '',
                expectedDischargeDate: orderType === 'Admission order' ? expectedDischargeDate : undefined,
                instructions: orderInstructions.trim()
            };

            let response;
            if (editingTaskId) {
                response = await axios.put(
                    `${backendUrl}/api/visits/${encounter._id}/order-tasks/${editingTaskId}`,
                    payload,
                    config
                );
                toast.success(t('Order task updated successfully!'));
            } else {
                response = await axios.post(
                    `${backendUrl}/api/visits/${encounter._id}/order-tasks`,
                    payload,
                    config
                );
                toast.success(t('Order task created successfully!'));
            }

            setEncounter(response.data);
            setShowOrderTaskModal(false);
            setEditingTaskId(null);
            setOrderType('');
            setCustomOrderTask('');
            setExpectedDischargeDate('');
            setOrderInstructions('');
        } catch (err) {
            console.error('Error saving order task:', err);
            toast.error(err.response?.data?.message || t('Failed to save order task'));
        } finally {
            setSubmittingOrderTask(false);
        }
    };

    const handleRecordDrugAdmin = async () => {
        if (!adminForm.prescriptionId || !adminForm.medicineName) {
            toast.error(t('Missing prescription info for administration'));
            return;
        }

        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const payload = {
                visitId: encounter._id,
                patientId: patient._id,
                prescriptionId: adminForm.prescriptionId,
                medicineId: adminForm.medicineId,
                medicineName: adminForm.medicineName,
                dosage: adminForm.dosage,
                administeredAt: `${adminForm.date}T${adminForm.time}:00`,
                remarks: adminForm.remarks
            };

            await axios.post(`${backendUrl}/api/drug-administration`, payload, config);
            toast.success(language === 'fr' ? `Administration de ${adminForm.medicineName} enregistrée avec succès !` : `Administered ${adminForm.medicineName} recorded successfully!`);
            setShowDrugAdminModal(false);
            fetchDrugAdministrationData(encounter._id);
        } catch (err) {
            console.error('Error recording administration:', err);
            toast.error(err.response?.data?.message || t('Failed to record drug administration'));
        }
    };

    const handleUpdateOrderTaskStatus = async (taskId, newStatus = 'Completed', nurseComment = '') => {
        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const response = await axios.put(
                `${backendUrl}/api/visits/${encounter._id}/order-tasks/${taskId}/status`,
                { status: newStatus, nurseComment },
                config
            );
            toast.success(language === 'fr' ? `Tâche marquée comme ${translateStatus(newStatus).toLowerCase()}` : `Order task marked as ${newStatus.toLowerCase()}`);
            setEncounter(response.data);
            setShowCompleteTaskModal(false);
            setTaskToComplete(null);
            setNurseTaskComment('');
        } catch (err) {
            console.error('Error updating order task status:', err);
            toast.error(err.response?.data?.message || t('Failed to update order task status'));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (showSoapModal && encounter && patient) {
            // Determine note source: if editing an existing note, load its values; otherwise blank
            const blankSoap = {
                presentingComplaints: '',
                historyOfPresentingComplaint: '',
                systemReview: '',
                pastMedicalSurgicalHistory: '',
                socialFamilyHistory: '',
                drugsHistory: '',
                functionalCognitiveStatus: '',
                menstruationGynecologicalObstetricsHistory: '',
                pregnancyHistory: '',
                immunization: '',
                nutritional: '',
                developmentalMilestones: '',
                generalAppearance: '',
                heent: '',
                neck: '',
                cvs: '',
                resp: '',
                abd: '',
                neuro: '',
                msk: '',
                skin: '',
                ...blankEyeExamFields,
                assessment: '',
                plan: '',
                diagnosis: []
            };

            let initialSoap = blankSoap;
            if (editingNoteId) {
                // Find the note being edited
                const noteSource = editingNoteId === 'legacy-root'
                    ? encounter
                    : (encounter.clinicalNotes || []).find(n => n._id?.toString() === editingNoteId);
                if (noteSource) {
                    initialSoap = {
                        presentingComplaints: noteSource.presentingComplaints || '',
                        historyOfPresentingComplaint: noteSource.historyOfPresentingComplaint || '',
                        systemReview: noteSource.systemReview || '',
                        pastMedicalSurgicalHistory: noteSource.pastMedicalSurgicalHistory || '',
                        socialFamilyHistory: noteSource.socialFamilyHistory || '',
                        drugsHistory: noteSource.drugsHistory || '',
                        functionalCognitiveStatus: noteSource.functionalCognitiveStatus || '',
                        menstruationGynecologicalObstetricsHistory: noteSource.menstruationGynecologicalObstetricsHistory || '',
                        pregnancyHistory: noteSource.pregnancyHistory || '',
                        immunization: noteSource.immunization || '',
                        nutritional: noteSource.nutritional || '',
                        developmentalMilestones: noteSource.developmentalMilestones || '',
                        generalAppearance: noteSource.generalAppearance || '',
                        heent: noteSource.heent || '',
                        neck: noteSource.neck || '',
                        cvs: noteSource.cvs || '',
                        resp: noteSource.resp || '',
                        abd: noteSource.abd || '',
                        neuro: noteSource.neuro || '',
                        msk: noteSource.msk || '',
                        skin: noteSource.skin || '',
                        vaDistanceUnaidedOD: noteSource.vaDistanceUnaidedOD || '',
                        vaDistanceUnaidedOS: noteSource.vaDistanceUnaidedOS || '',
                        vaDistancePinholeOD: noteSource.vaDistancePinholeOD || '',
                        vaDistancePinholeOS: noteSource.vaDistancePinholeOS || '',
                        vaDistanceAidedOD: noteSource.vaDistanceAidedOD || '',
                        vaDistanceAidedOS: noteSource.vaDistanceAidedOS || '',
                        vaNearOD: noteSource.vaNearOD || '',
                        vaNearOS: noteSource.vaNearOS || '',
                        refractionOD: noteSource.refractionOD || '',
                        refractionOS: noteSource.refractionOS || '',
                        iopOD: noteSource.iopOD || '',
                        iopOS: noteSource.iopOS || '',
                        iopMethod: noteSource.iopMethod || '',
                        iopTime: noteSource.iopTime || '',
                        dilatingDrops: noteSource.dilatingDrops || '',
                        adnexaOD: noteSource.adnexaOD || '',
                        adnexaOS: noteSource.adnexaOS || '',
                        conjunctivaScleraOD: noteSource.conjunctivaScleraOD || '',
                        conjunctivaScleraOS: noteSource.conjunctivaScleraOS || '',
                        corneaOD: noteSource.corneaOD || '',
                        corneaOS: noteSource.corneaOS || '',
                        anteriorChamberOD: noteSource.anteriorChamberOD || '',
                        anteriorChamberOS: noteSource.anteriorChamberOS || '',
                        irisPupilOD: noteSource.irisPupilOD || '',
                        irisPupilOS: noteSource.irisPupilOS || '',
                        lensOD: noteSource.lensOD || '',
                        lensOS: noteSource.lensOS || '',
                        vitreousOD: noteSource.vitreousOD || '',
                        vitreousOS: noteSource.vitreousOS || '',
                        opticDiscOD: noteSource.opticDiscOD || '',
                        opticDiscOS: noteSource.opticDiscOS || '',
                        maculaOD: noteSource.maculaOD || '',
                        maculaOS: noteSource.maculaOS || '',
                        retinaVesselsOD: noteSource.retinaVesselsOD || '',
                        retinaVesselsOS: noteSource.retinaVesselsOS || '',
                        retinaBackgroundOD: noteSource.retinaBackgroundOD || '',
                        retinaBackgroundOS: noteSource.retinaBackgroundOS || '',
                        ocularMotility: noteSource.ocularMotility || '',
                        gonioscopySpecialOD: noteSource.gonioscopySpecialOD || '',
                        gonioscopySpecialOS: noteSource.gonioscopySpecialOS || '',
                        ocularHistoryNotes: noteSource.ocularHistoryNotes || '',
                        generalPhysicalExam: noteSource.generalPhysicalExam || '',
                        assessment: noteSource.assessment || '',
                        plan: noteSource.plan || '',
                        diagnosis: noteSource.diagnosis || []
                    };
                }
            }

            // Restore draft for new notes only
            if (!editingNoteId) {
                const saved = localStorage.getItem(`draft_soap_${patient._id}_${encounter._id}`);
                if (saved) {
                    try {
                        const draft = JSON.parse(saved);
                        setSoapNote({ ...initialSoap, ...draft });
                    } catch (e) {
                        console.error("Error parsing SOAP draft", e);
                        setSoapNote(initialSoap);
                    }
                } else {
                    setSoapNote(initialSoap);
                }
            } else {
                setSoapNote(initialSoap);
            }

            // Also initialize ANC note if this is an ANC Visit encounter
            if (encounter.type === 'ANC Visit' || encounter.encounterType === 'ANC Visit') {
                const noteSource = editingNoteId && editingNoteId !== 'legacy-root'
                    ? (encounter.clinicalNotes || []).find(n => n._id?.toString() === editingNoteId)
                    : null;
                if (noteSource && noteSource.noteType === 'anc') {
                    setAncNote({
                        noteType: 'anc',
                        ancVisitNumber: noteSource.ancVisitNumber || '',
                        gravida: noteSource.gravida || '',
                        para: noteSource.para || '',
                        lmp: noteSource.lmp || '',
                        edd: noteSource.edd || '',
                        gestation: noteSource.gestation || '',
                        ancComplaints: noteSource.ancComplaints || '',
                        ancRiskFactors: noteSource.ancRiskFactors || '',
                        maternalWeight: noteSource.maternalWeight || '',
                        maternalBP: noteSource.maternalBP || '',
                        maternalPulse: noteSource.maternalPulse || '',
                        maternalTemp: noteSource.maternalTemp || '',
                        maternalHb: noteSource.maternalHb || '',
                        urinalysis: noteSource.urinalysis || '',
                        fundalHeight: noteSource.fundalHeight || '',
                        fetalLie: noteSource.fetalLie || '',
                        fetalPresentation: noteSource.fetalPresentation || '',
                        fetalPosition: noteSource.fetalPosition || '',
                        fetalHeartRate: noteSource.fetalHeartRate || '',
                        engagement: noteSource.engagement || '',
                        liquor: noteSource.liquor || '',
                        uterineContractions: noteSource.uterineContractions || '',
                        amnioticFluidIndex: noteSource.amnioticFluidIndex || '',
                        placentalLocation: noteSource.placentalLocation || '',
                        malariaProphylaxis: noteSource.malariaProphylaxis || '',
                        tetanusToxoid: noteSource.tetanusToxoid || '',
                        ironFolate: noteSource.ironFolate || '',
                        hivStatus: noteSource.hivStatus || '',
                        syphilisStatus: noteSource.syphilisStatus || '',
                        bloodGroupGenotype: noteSource.bloodGroupGenotype || '',
                        assessment: noteSource.assessment || '',
                        plan: noteSource.plan || '',
                        ancCounselling: noteSource.ancCounselling || '',
                        ancReferral: noteSource.ancReferral || '',
                        nextAppointment: noteSource.nextAppointment || '',
                        diagnosis: noteSource.diagnosis || []
                    });
                } else if (!editingNoteId) {
                    setAncNote(blankAncNote);
                }
            }
        }

        // Reset conversion state when modal closes
        if (!showConvertModal) {
            setSelectedWard('');
            setSelectedBed('');
        }
    }, [showSoapModal, encounter, showConvertModal, patient, editingNoteId]);

    // Auto-save SOAP Note
    useEffect(() => {
        if (showSoapModal && encounter && patient) {
            localStorage.setItem(`draft_soap_${patient._id}_${encounter._id}`, JSON.stringify(soapNote));
        }
    }, [soapNote, showSoapModal, encounter, patient]);

    // Auto-save Clinical Note
    useEffect(() => {
        if (showNoteModal && encounter && patient) {
            localStorage.setItem(`draft_note_${patient._id}_${encounter._id}`, newNote);
        }
    }, [newNote, showNoteModal, encounter, patient]);

    // Restore Clinical Note Draft
    useEffect(() => {
        if (showNoteModal && encounter && patient) {
            const saved = localStorage.getItem(`draft_note_${patient._id}_${encounter._id}`);
            if (saved) setNewNote(saved);
        }
    }, [showNoteModal, encounter, patient]);
    const [vitalsData, setVitalsData] = useState({
        temperature: '',
        bloodPressure: '',
        heartRate: '',
        respiratoryRate: '',
        weight: '',
        height: ''
    });




    useEffect(() => {
        if (user && user.token && id && id !== 'undefined') {
            fetchPatient();
            fetchCharges();
        }
    }, [id, user]);

    const fetchPatient = async () => {
        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/patients/${id}`, config);
            setPatient(data);

            // Fetch all visits for this specific patient
            const visitsRes = await axios.get(`${backendUrl}/api/visits?patient=${id}`, config);
            const patientVisits = visitsRes.data;

            // Sort by date desc
            patientVisits.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            setPastEncounters(patientVisits);

            // Find active encounter (Inpatient active until discharged; non-inpatient active within 24h)
            const oneDayMs = 24 * 60 * 60 * 1000;
            const nowMs = Date.now();
            const activeEncounter = patientVisits.find(v => {
                if (['completed', 'cancelled', 'discharged'].includes(v.encounterStatus) || v.isActive === false) {
                    return false;
                }
                const activeStatuses = ['registered', 'payment_pending', 'in_nursing', 'with_doctor', 'awaiting_services', 'in_pharmacy', 'in_lab', 'in_radiology', 'in_ward', 'admitted'];
                if (!activeStatuses.includes(v.encounterStatus)) {
                    return false;
                }
                if (v.type === 'Inpatient' || v.encounterType === 'Inpatient') {
                    return true;
                }
                const createdMs = new Date(v.createdAt).getTime();
                return (nowMs - createdMs) < oneDayMs;
            });
            setEncounter(activeEncounter);

            // Fetch vitals & orders if encounter exists
            if (activeEncounter) {
                await fetchEncounterDetails(activeEncounter._id, config);
            }
        } catch (error) {
            console.error(error);
            toast.error(t('Error fetching patient'));
        } finally {
            setLoading(false);
        }
    };

    const fetchEncounterDetails = async (encounterId, config) => {
        try {
            const [vitalsRes, labRes, ophthRes, radRes, rxRes, visitRes, referralsRes] = await Promise.all([
                axios.get(`${backendUrl}/api/vitals/visit/${encounterId}`, config),
                axios.get(`${backendUrl}/api/lab/visit/${encounterId}`, config),
                axios.get(`${backendUrl}/api/ophthalmology/visit/${encounterId}`, config),
                axios.get(`${backendUrl}/api/radiology/visit/${encounterId}`, config),
                axios.get(`${backendUrl}/api/prescriptions/visit/${encounterId}`, config),
                axios.get(`${backendUrl}/api/visits/${encounterId}`, config),
                axios.get(`${backendUrl}/api/referrals/visit/${encounterId}`, config)
            ]);

            // Vitals
            setVitalsList(vitalsRes.data);
            if (vitalsRes.data.length > 0) {
                setVitals(vitalsRes.data[vitalsRes.data.length - 1]);
            } else {
                setVitals(null);
            }

            // Lab Orders
            setCurrentLabOrders(labRes.data);

            // Ophthalmology Orders
            setCurrentOphthOrders(ophthRes.data);

            // Radiology Orders
            setCurrentRadOrders(radRes.data);

            // Prescriptions
            setCurrentPrescriptions(rxRes.data);

            // Clinical Notes (Other Notes)
            setClinicalNotes(visitRes.data.notes || []);
            // Ward Round Notes
            setWardRoundNotes(visitRes.data.wardRoundNotes || []);
            // Theatre Notes
            setTheatreNotes(visitRes.data.theatreNotes || []);
            // Consents
            setConsents(visitRes.data.consents || []);
            // Checklists
            setChecklists(visitRes.data.checklists || []);
            setPreAnaesthesiaChecklists(visitRes.data.preAnaesthesiaChecklists || []);
            setPostoperativeHandoverChecklists(visitRes.data.postoperativeHandoverChecklists || []);

            // Update encounter with fully-populated data (so consultingPhysician.name is available)
            setEncounter(visitRes.data);

            // Referrals
            setReferrals(referralsRes.data);

            // Fetch drug administration data if Inpatient
            if (visitRes.data.type === 'Inpatient') {
                await fetchDrugAdministrationData(encounterId, config);
            }

        } catch (error) {
            console.error('Error fetching encounter details', error);
            toast.error(t('Error fetching data'));
        }
    };

    const fetchDrugAdministrationData = async (encounterId, config) => {
        try {
            const [rxRes, historyRes] = await Promise.all([
                axios.get(`${backendUrl}/api/prescriptions/visit/${encounterId}`, config),
                axios.get(`${backendUrl}/api/drug-administration/visit/${encounterId}`, config)
            ]);
            const consumableKeywords = ['syringe', 'cannula', 'giving set', 'infusion set', 'needle', 'plaster', 'gloves', 'mask', 'catheter', 'bandage'];
            const dispensedRx = rxRes.data.filter(p => p.status === 'dispensed' || p.status === 'pending').map(p => ({
                ...p,
                medicines: p.medicines.filter(m => {
                    const isMedication = m.dosage || m.route || m.frequency;
                    const isConsumable = consumableKeywords.some(keyword => m.name.toLowerCase().includes(keyword));
                    return isMedication && !isConsumable;
                })
            })).filter(p => p.medicines.length > 0);

            setDispensedPrescriptions(dispensedRx);
            setAdministrationHistory(historyRes.data);
        } catch (error) {
            console.error('Error fetching drug admin data:', error);
        }
    };

    const handleViewPastEncounter = async (visit) => {
        try {
            setLoading(true);
            setEncounter(visit);
            setViewingPastEncounter(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            await fetchEncounterDetails(visit._id, config);
        } catch (error) {
            console.error(error);
            toast.error(t('Error loading encounter details'));
        } finally {
            setLoading(false);
        }
    };

    const handleBackToActive = () => {
        setViewingPastEncounter(false);
        fetchPatient(); // Re-fetch to get active encounter
    };

    // Check if encounter is active based on rules:
    // 1. Inpatient: Active until discharged
    // 2. Outpatient: Active for 24 hours from creation
    const isEncounterActive = () => {
        if (!encounter) {
            console.log('🔍 isEncounterActive: No encounter');
            return false;
        }
        if (viewingPastEncounter) {
            console.log('🔍 isEncounterActive: Viewing past encounter');
            return false;
        }

        const inactiveStatuses = ['completed', 'cancelled', 'discharged'];
        if (inactiveStatuses.includes(encounter.encounterStatus)) {
            return false;
        }
        if (encounter.isActive === false) return false;
        if (encounter.isActive === true) return true;

        if (encounter.type === 'Inpatient' || encounter.encounterStatus === 'admitted' || encounter.status === 'Admitted' || Boolean(encounter.ward)) {
            // Inpatient encounters are active until discharged
            // Active statuses: admitted, in_progress, with_doctor, in_nursing, in_lab, in_radiology, in_pharmacy, in_ward, awaiting_services
            const activeStatuses = ['admitted', 'in_progress', 'with_doctor', 'in_nursing', 'in_lab', 'in_radiology', 'in_pharmacy', 'in_ward', 'awaiting_services', 'registered', 'payment_pending'];
            const isActive = activeStatuses.includes(encounter.encounterStatus);
            console.log('🔍 isEncounterActive: Inpatient encounter', {
                encounterStatus: encounter.encounterStatus,
                isActive,
                ward: encounter.ward,
                bed: encounter.bed
            });
            return isActive;
        } else {
            // For outpatient and other encounter types, check 24-hour window
            const oneDay = 24 * 60 * 60 * 1000;
            const created = new Date(encounter.createdAt).getTime();
            const now = new Date().getTime();
            const isActive = (now - created) < oneDay;
            const hoursOld = Math.floor((now - created) / (60 * 60 * 1000));
            console.log('🔍 isEncounterActive: Non-inpatient encounter', {
                type: encounter.type,
                createdAt: encounter.createdAt,
                hoursOld,
                isActive
            });
            return isActive;
        }
    };

    // Determine if user can edit (read-only for receptionists, viewing past encounters, or inactive encounters)
    const canEdit = hasRole(user, 'doctor', 'admin', 'super_admin') && !viewingPastEncounter && isEncounterActive();
    // Nurses can also record theater forms (except Theatre Note which is doctor/admin only)
    const canEditNurse = hasRole(user, 'doctor', 'admin', 'super_admin', 'nurse') && !viewingPastEncounter && isEncounterActive();

    const fetchCharges = async () => {
        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/charges`, config);

            setLabCharges(data.filter(c => c.type === 'lab'));
            setOphthalmologyCharges(data.filter(c => c.type === 'ophthalmology'));
            setRadiologyCharges(data.filter(c => c.type === 'radiology'));

            // Fetch inventory drugs - filter by doctor's pharmacy if doctor role
            let inventoryUrl = `${backendUrl}/api/inventory`;
            if (user.role === 'doctor' && user.assignedPharmacy) {
                inventoryUrl += `?pharmacy=${user.assignedPharmacy._id || user.assignedPharmacy}`;
            }
            const inventoryRes = await axios.get(inventoryUrl, config);
            setInventoryDrugs(inventoryRes.data); // Include all drugs (even 0 qty)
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
            toast.error(t('Error fetching wards'));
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

    const formatDateForInput = (d) => {
        if (!d) return '';
        try {
            return new Date(d).toISOString().slice(0, 10);
        } catch (e) {
            return '';
        }
    };

    const handleOpenConsentModal = (item) => {
        setConsentActiveNote(item);
        setConsentFile(null);
        if (item && item._id) {
            setIsConsentViewing(true);
            setConsentForm({
                patientName: item.patientName || '',
                patientAddress: item.patientAddress || '',
                physicianName: item.physicianName || '',
                procedureName: item.procedureName || '',
                consentDate: formatDateForInput(item.consentDate),
                relationship: item.relationship || 'self',
                explanationDate: formatDateForInput(item.explanationDate),

                patientSignatureName: item.patientSignatureName || '',
                patientSignatureDate: formatDateForInput(item.patientSignatureDate),
                surgeonSignatureName: item.surgeonSignatureName || '',
                surgeonSignatureDate: formatDateForInput(item.surgeonSignatureDate),
                guardianSignatureName: item.guardianSignatureName || '',
                guardianSignatureDate: formatDateForInput(item.guardianSignatureDate),
                anaesthetistSignatureName: item.anaesthetistSignatureName || '',
                anaesthetistSignatureDate: formatDateForInput(item.anaesthetistSignatureDate),

                relationshipWithPatient: item.relationshipWithPatient || '',

                patientThumbprint: item.patientThumbprint || '',
                patientThumbprintDate: formatDateForInput(item.patientThumbprintDate),
                witnessThumbprint: item.witnessThumbprint || '',
                witnessThumbprintDate: formatDateForInput(item.witnessThumbprintDate),
                uploadedFile: item.uploadedFile || '',
            });
            if (item.uploadedFile) {
                setConsentTab('upload');
            } else {
                setConsentTab('digital');
            }
        } else {
            setIsConsentViewing(false);
            setConsentTab('digital');
            setConsentForm({
                patientName: patient?.name || '',
                patientAddress: patient?.address || '',
                physicianName: user?.name || '',
                procedureName: '',
                consentDate: formatDateForInput(new Date()),
                relationship: 'self',
                explanationDate: formatDateForInput(new Date()),

                patientSignatureName: patient?.name || '',
                patientSignatureDate: formatDateForInput(new Date()),
                surgeonSignatureName: user?.name || '',
                surgeonSignatureDate: formatDateForInput(new Date()),
                guardianSignatureName: '',
                guardianSignatureDate: '',
                anaesthetistSignatureName: '',
                anaesthetistSignatureDate: formatDateForInput(new Date()),

                relationshipWithPatient: '',

                patientThumbprint: '',
                patientThumbprintDate: '',
                witnessThumbprint: '',
                witnessThumbprintDate: '',
                uploadedFile: '',
            });
        }
        setShowConsentModal(true);
    };

    const handleSaveConsent = async () => {
        if (!encounter) return;
        try {
            setLoading(true);
            const config = {
                headers: {
                    Authorization: `Bearer ${user.token}`,
                    'Content-Type': 'multipart/form-data'
                }
            };

            const formData = new FormData();

            if (consentTab === 'upload' && !consentFile && !consentForm.uploadedFile) {
                toast.error(t('Please select a PDF or image file to upload.'));
                setLoading(false);
                return;
            }

            if (consentFile) {
                formData.append('consentFile', consentFile);
            }

            const payload = { ...consentForm };
            if (consentActiveNote && consentActiveNote._id) {
                payload._id = consentActiveNote._id;
            }

            // Send the entire consentForm data to preserve both digital fields and file path
            formData.append('consentData', JSON.stringify(payload));

            const { data } = await axios.post(
                `${backendUrl}/api/visits/${encounter._id}/consents`,
                formData,
                config
            );

            setTheatreNotes(data.theatreNotes || []);
            setConsents(data.consents || []);
            setShowConsentModal(false);
            setConsentActiveNote(null);
            toast.success(t('Consent saved successfully'));
        } catch (error) {
            toast.error(error.response?.data?.message || t('Error saving consent'));
        } finally {
            setLoading(false);
        }
    };

    const buildConsentPrintHtml = (consentObj) => {
        const logoHtml = hospitalSettings?.hospitalLogo
            ? `<img src="${hospitalSettings.hospitalLogo.startsWith('data:') || hospitalSettings.hospitalLogo.startsWith('http') ? hospitalSettings.hospitalLogo : `${backendUrl}/uploads/${hospitalSettings.hospitalLogo}`}" alt="Logo" style="max-height: 80px; max-width: 150px; object-fit: contain; display: block; margin: 0 auto 10px;" />`
            : '';

        const phoneHtml = hospitalSettings?.phone
            ? `<p>${t('Phone')}: ${hospitalSettings.phone} ${hospitalSettings.email ? ` | ${t('Email')}: ${hospitalSettings.email}` : ''}</p>`
            : '';

        const isFr = language === 'fr';
        return `
            <html>
                <head>
                    <title>${t('Consent Form')} - ${patient?.name || ''}</title>
                    <style>
                        @page {
                            size: A4;
                            margin: 10mm 15mm;
                        }
                        body { font-family: 'Times New Roman', serif; padding: 0; margin: 0; color: #000; line-height: 1.35; font-size: 13px; }
                        .header { text-align: center; margin-bottom: 12px; border-bottom: 2px double #000; padding-bottom: 6px; position: relative; }
                        .header h1 { font-size: 18px; text-transform: uppercase; margin: 2px 0; font-weight: bold; letter-spacing: 0.5px; }
                        .header p { font-size: 12px; margin: 1px 0; }
                        .title { text-align: center; font-size: 14px; font-weight: bold; text-transform: uppercase; text-decoration: underline; margin: 10px 0; letter-spacing: 0.5px; }
                        .paragraph { margin: 6px 0; text-align: justify; }
                        .line-fill { border-bottom: 1px dotted #000; display: inline-block; padding: 0 5px; font-weight: bold; font-style: italic; min-width: 120px; text-align: center; }
                        .grid-signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 25px; margin-top: 12px; }
                        .signature-box { border-top: 1px solid #000; margin-top: 15px; padding-top: 2px; font-size: 11px; line-height: 1.35; }
                        .footer { text-align: center; font-size: 9px; margin-top: 15px; color: #555; border-top: 1px solid #ddd; padding-top: 4px; }
                        @media print {
                            body { padding: 0; margin: 0; }
                        }
                    </style>
                </head>
                <body>
                    <div class="header">
                        ${logoHtml}
                        <h1>${hospitalSettings?.reportHeader || t('HOSPITAL CONSENT')}</h1>
                        <p>${hospitalSettings?.address || ''}</p>
                        ${phoneHtml}
                    </div>
                    <div class="title">${t('Consent for Surgery/Procedures')}</div>
                    
                    <div class="paragraph">
                        ${isFr ? 'Je soussigné(e),' : 'I,'} <span class="line-fill" style="min-width: 300px;">${consentObj.patientName || '______________________________________'}</span> ${isFr ? '(Nom complet du patient, nom de famille en premier),' : '(Full names of the patient, surname first),'}
                    </div>
                    <div class="paragraph">
                        ${isFr ? 'résidant à' : 'of'} <span class="line-fill" style="min-width: 450px;">${consentObj.patientAddress || '______________________________________'}</span> ${isFr ? '(Adresse complète du patient, hors boîte postale),' : '(Full address of the Patient not P.O.Box),'}
                    </div>
                    <div class="paragraph">
                        ${isFr ? 'Par la présente, après explication détaillée des risques et bénéfices par' : 'Hereby, after detailed explanation of the risks and benefits to me by'}
                    </div>
                    <div class="paragraph">
                        ${t('Dr.')} <span class="line-fill" style="min-width: 300px;">${consentObj.physicianName || '______________________________________'}</span> ${isFr ? '(Nom complet du médecin, nom de famille en premier),' : '(Full names of the physician, surname first),'}
                    </div>
                    <div class="paragraph">
                        ${isFr ? 'Consens volontairement à l’intervention suivante :' : 'Willingly consent to the procedure of'} <span class="line-fill" style="min-width: 300px;">${consentObj.procedureName || '______________________________________'}</span> 
                        ${isFr ? 'le' : 'on'} <span class="line-fill" style="min-width: 150px;">${consentObj.consentDate ? new Date(consentObj.consentDate).toLocaleDateString(dateLocale) : '__________________'}</span>.
                    </div>
                    <div class="paragraph">
                        ${t('Relationship to Patient')}: <span class="line-fill" style="min-width: 250px;">${consentObj.relationship ? translateRelationship(consentObj.relationship) : '__________________'}</span>.
                    </div>
                    
                    <div class="paragraph" style="margin-top: 25px;">
                        ${t('I affirm that I clearly understand the language of presentation. The option to think over the procedure for a period before assenting was also presented to me.')}
                    </div>
                    
                    <div class="paragraph">
                        <strong>${t('I further affirm:')}</strong>
                        <ul style="margin-top: 5px; padding-left: 20px;">
                            <li>${isFr ? 'Que les explications concernant cette chirurgie/intervention m’ont été fournies pour la première fois à la date de présentation du' : 'That explanation about this Surgery/procedure was first given to me at presentation date'} <span class="line-fill" style="min-width: 150px;">${consentObj.explanationDate ? new Date(consentObj.explanationDate).toLocaleDateString(dateLocale) : '_______________'}</span></li>
                            <li>${t('That the extent of the procedure and mode of Anaesthesia are left to the discretion of the Physician, including the use of blood and/or its product.')}</li>
                            <li>${t('That any additional surgery or procedure to that described above will only be carried out if necessary and in my best interest and can be justified for medical reasons.')}</li>
                            <li>${t('I understand that an assurance has not been given that the operation will be performed by a particular surgeon.')}</li>
                        </ul>
                    </div>

                    <div class="grid-signatures">
                        <div class="signature-box">
                            <strong>${t('Name and Signature of Patient:')}</strong><br/>
                            ${t('Name')}: ${consentObj.patientSignatureName || '______________________'}<br/>
                            ${t('Date')}: ${consentObj.patientSignatureDate ? new Date(consentObj.patientSignatureDate).toLocaleDateString(dateLocale) : '__________'}
                        </div>
                        <div class="signature-box">
                            <strong>${t('Name and Signature of Surgeon:')}</strong><br/>
                            ${t('Name')}: ${consentObj.surgeonSignatureName || '______________________'}<br/>
                            ${t('Date')}: ${consentObj.surgeonSignatureDate ? new Date(consentObj.surgeonSignatureDate).toLocaleDateString(dateLocale) : '__________'}
                        </div>
                        <div class="signature-box">
                            <strong>${t('Name and Signature of Guardian/Witness:')}</strong><br/>
                            ${t('Name')}: ${consentObj.guardianSignatureName || '______________________'}<br/>
                            ${t('Relationship')}: ${consentObj.relationshipWithPatient || '______________________'}<br/>
                            ${t('Date')}: ${consentObj.guardianSignatureDate ? new Date(consentObj.guardianSignatureDate).toLocaleDateString(dateLocale) : '__________'}
                        </div>
                        <div class="signature-box">
                            <strong>${t('Name and Signature of Anaesthetist:')}</strong><br/>
                            ${t('Name')}: ${consentObj.anaesthetistSignatureName || '______________________'}<br/>
                            ${t('Date')}: ${consentObj.anaesthetistSignatureDate ? new Date(consentObj.anaesthetistSignatureDate).toLocaleDateString(dateLocale) : '__________'}
                        </div>
                    </div>

                    <div class="grid-signatures" style="margin-top: 30px;">
                        <div class="signature-box">
                            <strong>${t('Thumb print of Patient:')}</strong><br/>
                            ${t('Confirm')}: ${consentObj.patientThumbprint ? t('Yes') : '______________________'}<br/>
                            ${t('Date')}: ${consentObj.patientThumbprintDate ? new Date(consentObj.patientThumbprintDate).toLocaleDateString(dateLocale) : '__________'}
                        </div>
                        <div class="signature-box">
                            <strong>${t('Thumb print of Witness/Guardian:')}</strong><br/>
                            ${t('Confirm')}: ${consentObj.witnessThumbprint ? t('Yes') : '______________________'}<br/>
                            ${t('Date')}: ${consentObj.witnessThumbprintDate ? new Date(consentObj.witnessThumbprintDate).toLocaleDateString(dateLocale) : '__________'}
                        </div>
                    </div>

                    <div class="footer">
                        ${isFr ? `Généré par ${user.name} le ${new Date().toLocaleString(dateLocale)} | Registre des consentements DMI` : `Generated by ${user.name} on ${new Date().toLocaleString(dateLocale)} | EMR Consent Registry`}
                    </div>
                    
                    <script>
                        window.onload = function() {
                            window.print();
                        }
                    </script>
                </body>
            </html>
        `;
    };

    const handlePrintConsent = () => {
        const printWindow = window.open('', '_blank');
        if (!printWindow) {
            alert(t('Please allow popups for this website to print.'));
            return;
        }
        printWindow.document.write(buildConsentPrintHtml(consentForm));
        printWindow.document.close();
    };

    const printConsentFromData = (consent) => {
        const printWindow = window.open('', '_blank');
        if (!printWindow) {
            alert(t('Please allow popups for this website to print.'));
            return;
        }
        printWindow.document.write(buildConsentPrintHtml(consent));
        printWindow.document.close();
    };

    const handleConvertToInpatient = async () => {
        if (!selectedWard || !selectedBed) {
            toast.error(t('Please select both Ward and Bed'));
            return;
        }

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            await axios.put(
                `${backendUrl}/api/visits/${encounter._id}/convert-to-inpatient`,
                { ward: selectedWard, bed: selectedBed },
                config
            );

            toast.success(t('Patient converted to Inpatient successfully'));
            setShowConvertModal(false);
            fetchPatient(); // Refresh data
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || t('Error converting encounter'));
        } finally {
            setLoading(false);
        }
    };

    const handleSaveSOAP = async () => {
        if (!encounter) {
            toast.error(t('No active encounter found'));
            return;
        }

        const isAncVisit = encounter.type === 'ANC Visit' || encounter.encounterType === 'ANC Visit';
        const isEyeVisit = encounter.type === 'Ophthalmology Visit' || encounter.encounterType === 'Ophthalmology Visit';

        // For ANC visits, use ancNote diagnosis; for standard / ophthalmology, use soapNote diagnosis
        const activeDiagnosis = isAncVisit ? ancNote.diagnosis : soapNote.diagnosis;

        if (!activeDiagnosis || activeDiagnosis.length === 0) {
            toast.error(t('Diagnosis is compulsory. Please search and select at least one ICD diagnosis.'));
            return;
        }

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            let payload;
            if (isAncVisit) {
                payload = {
                    ...ancNote,
                    diagnosis: ancNote.diagnosis,
                    ...(editingNoteId ? { noteId: editingNoteId } : {})
                };
            } else if (isEyeVisit) {
                payload = {
                    ...soapNote,
                    noteType: 'ophthalmology',
                    diagnosis: soapNote.diagnosis,
                    ...(editingNoteId ? { noteId: editingNoteId } : {})
                };
            } else {
                payload = {
                    ...soapNote,
                    noteType: 'standard',
                    diagnosis: soapNote.diagnosis,
                    ...(editingNoteId ? { noteId: editingNoteId } : {})
                };
            }
            const { data } = await axios.post(
                `${backendUrl}/api/visits/${encounter._id}/clinical-notes`,
                payload,
                config
            );
            toast.success(editingNoteId ? (isEyeVisit ? t('Ophthalmology note updated!') : t('Clinical note updated!')) : (isAncVisit ? t('ANC note saved!') : (isEyeVisit ? t('Ophthalmology note saved!') : t('Clinical note added!'))));
            localStorage.removeItem(`draft_soap_${patient._id}_${encounter._id}`);
            setShowSoapModal(false);
            setEditingNoteId(null);

            // Update encounter with fresh data from server response
            setEncounter(data);
            setClinicalNotes(data.notes || []);

            // Clear form
            setSoapNote({
                presentingComplaints: '',
                historyOfPresentingComplaint: '',
                systemReview: '',
                pastMedicalSurgicalHistory: '',
                socialFamilyHistory: '',
                drugsHistory: '',
                functionalCognitiveStatus: '',
                menstruationGynecologicalObstetricsHistory: '',
                pregnancyHistory: '',
                immunization: '',
                nutritional: '',
                developmentalMilestones: '',
                generalAppearance: '',
                heent: '',
                neck: '',
                cvs: '',
                resp: '',
                abd: '',
                neuro: '',
                msk: '',
                skin: '',
                ...blankEyeExamFields,
                assessment: '',
                plan: '',
                diagnosis: []
            });
            setAncNote(blankAncNote);
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || t('Error saving clinical note'));
        } finally {
            setLoading(false);
        }
    };

    const getChargesByInvestigationType = (type) => {
        if (type === 'lab') return labCharges;
        if (type === 'ophthalmology') return ophthalmologyCharges;
        if (type === 'radiology') return radiologyCharges;
        return [];
    };

    const handleAddInvestigationToQueue = () => {
        if (!investigationType || !selectedInvestigationTest) return;
        const chargesList = getChargesByInvestigationType(investigationType);
        const test = chargesList.find(c => c._id === selectedInvestigationTest);

        if (test && test.active === false) {
            toast.error(t('This investigation is currently inactive or out of reagent.'));
            return;
        }

        if (test && !tempInvestigationOrders.find(item => item._id === test._id && item.investigationType === investigationType)) {
            setTempInvestigationOrders([...tempInvestigationOrders, { ...test, investigationType }]);
            setSelectedInvestigationTest('');
            setInvestigationSearchTerm('');
            toast.success(t('Investigation added to list'));
        }
    };

    const handleRemoveInvestigationFromQueue = (id, type) => {
        setTempInvestigationOrders(tempInvestigationOrders.filter(item => !(item._id === id && item.investigationType === type)));
    };

    const handlePlaceInvestigationOrder = async () => {
        if (tempInvestigationOrders.length === 0 && !selectedInvestigationTest) return;

        let ordersToPlace = [...tempInvestigationOrders];
        if (selectedInvestigationTest && investigationType) {
            const chargesList = getChargesByInvestigationType(investigationType);
            const test = chargesList.find(c => c._id === selectedInvestigationTest);
            if (test && !ordersToPlace.find(item => item._id === test._id && item.investigationType === investigationType)) {
                ordersToPlace.push({ ...test, investigationType });
            }
        }

        if (ordersToPlace.length === 0) return;

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };

            let placedLab = false;
            let placedOphth = false;
            let placedRad = false;

            for (const item of ordersToPlace) {
                // 1. Add charge to encounter FIRST
                const chargeRes = await axios.post(
                    `${backendUrl}/api/encounter-charges`,
                    {
                        encounterId: encounter._id,
                        patientId: patient._id,
                        chargeId: item._id,
                        quantity: 1
                    },
                    config
                );

                // 2. Create investigation order with charge ID
                if (item.investigationType === 'lab') {
                    await axios.post(
                        `${backendUrl}/api/lab`,
                        {
                            patientId: patient._id,
                            visitId: encounter._id,
                            chargeId: chargeRes.data._id,
                            testName: item.name,
                            notes: 'Doctor ordered',
                            clinicalDetails: investigationClinicalDetails
                        },
                        config
                    );
                    placedLab = true;
                } else if (item.investigationType === 'ophthalmology') {
                    await axios.post(
                        `${backendUrl}/api/ophthalmology`,
                        {
                            patientId: patient._id,
                            visitId: encounter._id,
                            chargeId: chargeRes.data._id,
                            testName: item.name,
                            notes: 'Doctor ordered',
                            clinicalDetails: investigationClinicalDetails
                        },
                        config
                    );
                    placedOphth = true;
                } else if (item.investigationType === 'radiology') {
                    await axios.post(
                        `${backendUrl}/api/radiology`,
                        {
                            patientId: patient._id,
                            visitId: encounter._id,
                            chargeId: chargeRes.data._id,
                            scanType: item.name,
                            notes: 'Doctor ordered',
                            clinicalDetails: investigationClinicalDetails
                        },
                        config
                    );
                    placedRad = true;
                }
            }

            toast.success(language === 'fr'
                ? `${ordersToPlace.length} demande(s) d'investigation envoyée(s) !`
                : `${ordersToPlace.length} Investigation order(s) placed!`);

            setInvestigationType('');
            setSelectedInvestigationTest('');
            setInvestigationSearchTerm('');
            setTempInvestigationOrders([]);
            setInvestigationClinicalDetails('');
            setShowInvestigationModal(false);

            // Refresh relevant lists
            const refreshes = [];
            if (placedLab) refreshes.push(axios.get(`${backendUrl}/api/lab/visit/${encounter._id}`, config).then(r => setCurrentLabOrders(r.data)));
            if (placedOphth) refreshes.push(axios.get(`${backendUrl}/api/ophthalmology/visit/${encounter._id}`, config).then(r => setCurrentOphthOrders(r.data)));
            if (placedRad) refreshes.push(axios.get(`${backendUrl}/api/radiology/visit/${encounter._id}`, config).then(r => setCurrentRadOrders(r.data)));
            await Promise.all(refreshes);
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || t('Error placing investigation order'));
        } finally {
            setLoading(false);
        }
    };

    // Filter drugs based on search term - Aggregate batches by name
    useEffect(() => {
        if (drugSearchTerm) {
            const filtered = inventoryDrugs.filter(d =>
                d.name.toLowerCase().includes(drugSearchTerm.toLowerCase())
            );

            // Group by name
            const grouped = filtered.reduce((acc, drug) => {
                const key = drug.name.toLowerCase();
                if (!acc[key]) {
                    acc[key] = {
                        ...drug,
                        quantity: 0,
                        batches: []
                    };
                }
                acc[key].quantity += drug.quantity;
                acc[key].batches.push(drug);
                return acc;
            }, {});

            // Sort batches within each group by expiryDate (earliest first)
            Object.values(grouped).forEach(drugGroup => {
                drugGroup.batches.sort((a, b) => {
                    if (!a.expiryDate) return 1;
                    if (!b.expiryDate) return -1;
                    return new Date(a.expiryDate) - new Date(b.expiryDate);
                });
                // Update primary drug info to use the earliest non-expired batch if possible
                const earliestActive = drugGroup.batches.find(b => b.quantity > 0 && (!b.expiryDate || new Date(b.expiryDate) > new Date())) || drugGroup.batches[0];
                if (earliestActive) {
                    drugGroup._id = earliestActive._id;
                    drugGroup.price = earliestActive.price;
                    drugGroup.expiryDate = earliestActive.expiryDate;
                }
            });

            setFilteredDrugs(Object.values(grouped));
            setShowDrugDropdown(true);
        } else {
            setFilteredDrugs([]);
            setShowDrugDropdown(false);
        }
    }, [drugSearchTerm, inventoryDrugs]);

    const handleSelectDrugFromSearch = (drug) => {
        setSelectedDrug(drug._id);
        setDrugSearchTerm(drug.name);
        setShowDrugDropdown(false);
        setBuyOutside(false); // Reset Buy Outside toggle when selecting a new drug

        // Auto-populate fields from drug data
        setDrugRoute(drug.route || '');
        setDrugStrength(drug.dosage || drug.strength || '');
        setDrugFormulation(drug.form || drug.formulation || '');
        setDrugDosageText('');
        setDrugNote('');
        setDrugFrequency(drug.frequency || '');
    };

    const handleAddDrugToQueue = () => {
        if (!selectedDrug) return;

        const drugData = inventoryDrugs.find(d => d._id === selectedDrug);
        if (!drugData) return;

        // Restriction Check - Bypass if Buy Outside is checked
        if (!buyOutside) {
            if (drugData.expiryDate && new Date(drugData.expiryDate) < new Date()) {
                toast.error(t('Cannot prescribe: This drug is expired. Use "Buy Outside" mode if needed for records.'));
                return;
            }

            if (drugData.quantity < drugQuantity) {
                toast.error(language === 'fr'
                    ? `Impossible de prescrire : stock insuffisant (seulement ${drugData.quantity} disponible(s)). Utilisez le mode « Achat externe » si nécessaire pour le dossier.`
                    : `Cannot prescribe: Insufficient inventory (Only ${drugData.quantity} available). Use "Buy Outside" mode if needed for records.`);
                return;
            }
        }

        const newDrugItem = {
            id: Date.now(), // Temp ID
            drugId: selectedDrug,
            name: drugData.name,
            price: drugData.price,
            quantity: drugQuantity,
            route: drugRoute || 'As directed',
            strength: drugStrength || '-',
            formulation: drugFormulation || '-',
            dosage: drugDosageText || '-',
            frequency: drugFrequency || 'As directed',
            duration: (drugDuration && !isNaN(drugDuration)) ? `${drugDuration} days` : (drugDuration || 'As directed'),
            note: drugNote || '',
            buyOutside: buyOutside // Include flag
        };

        setTempDrugs([...tempDrugs, newDrugItem]);

        // Reset form
        setSelectedDrug('');
        setDrugSearchTerm('');
        setDrugQuantity(1);
        setDrugRoute('');
        setDrugStrength('');
        setDrugFormulation('');
        setDrugDosageText('');
        setDrugNote('');
        setDrugFrequency('');
        setDrugDuration('');
        toast.success(t('Drug added to list'));
    };

    const handleRemoveDrugFromQueue = (id) => {
        setTempDrugs(tempDrugs.filter(d => d.id !== id));
    };

    const processSinglePrescription = async (drugItem, config) => {
        const selectedDrugData = inventoryDrugs.find(d => d._id === drugItem.drugId);

        // Create prescription WITHOUT charge ID
        await axios.post(
            `${backendUrl}/api/prescriptions`,
            {
                patientId: patient._id,
                visitId: encounter._id,
                medicines: [{
                    name: selectedDrugData.name,
                    strength: drugItem.strength !== '-' ? drugItem.strength : '',
                    formulation: drugItem.formulation !== '-' ? drugItem.formulation : '',
                    dosage: (drugItem.strength !== '-' ? drugItem.strength : (drugItem.dosage !== '-' ? drugItem.dosage : 'As directed')),
                    dosageText: drugItem.dosage !== '-' ? drugItem.dosage : '',
                    frequency: drugItem.frequency,
                    duration: drugItem.duration,
                    route: drugItem.route,
                    form: drugItem.formulation !== '-' ? drugItem.formulation : '',
                    quantity: drugItem.quantity,
                    note: drugItem.note || '',
                    buyOutside: drugItem.buyOutside // Pass the flag
                }],
                notes: 'Doctor prescribed'
            },
            config
        );
    };

    const handlePrescribeAll = async () => {
        if (tempDrugs.length === 0) {
            toast.error(t('No drugs in the list to prescribe'));
            return;
        }

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };

            // Process all drugs in queue
            for (const drugItem of tempDrugs) {
                await processSinglePrescription(drugItem, config);
            }

            // 3. Update encounter status to 'in_pharmacy'
            await axios.put(
                `${backendUrl}/api/visits/${encounter._id}`,
                { encounterStatus: 'in_pharmacy' },
                config
            );

            toast.success(t('All prescriptions created! Status updated to Pharmacy.'));

            // Reset and close
            setTempDrugs([]);
            setShowRxModal(false);

            // Refresh list
            const rxRes = await axios.get(`${backendUrl}/api/prescriptions/visit/${encounter._id}`, config);
            setCurrentPrescriptions(rxRes.data);

            // Refresh encounter to reflect status change
            await fetchPatient();
        } catch (error) {
            console.error(error);
            toast.error(t('Error processing prescriptions'));
            setLoading(false);
        }
    };

    // Referral Functions

    const fetchReferrals = async () => {
        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const res = await axios.get(`${backendUrl}/api/referrals/visit/${encounter._id}`, config);
            setReferrals(res.data);
        } catch (error) {
            console.error('Error fetching referrals:', error);
        }
    };

    const handleCreateReferral = async () => {
        if (!referralData.referredTo || !referralData.reason) {
            toast.error(t('Please fill in "Referred To" and "Reason" fields'));
            return;
        }

        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };

            if (editingReferral) {
                // Update existing referral
                const res = await axios.put(`${backendUrl}/api/referrals/${editingReferral._id}`, {
                    referredTo: referralData.referredTo,
                    reason: referralData.reason,
                    diagnosis: referralData.diagnosis,
                    notes: referralData.notes,
                    medicalHistory: referralData.medicalHistory
                }, config);

                setReferrals(referrals.map(ref => ref._id === editingReferral._id ? res.data : ref));
                toast.success(t('Referral updated successfully'));
            } else {
                // Create new referral
                const res = await axios.post(`${backendUrl}/api/referrals`, {
                    patientId: patient._id,
                    visitId: encounter._id,
                    referredTo: referralData.referredTo,
                    reason: referralData.reason,
                    diagnosis: referralData.diagnosis,
                    notes: referralData.notes,
                    medicalHistory: referralData.medicalHistory
                }, config);

                setReferrals([...referrals, res.data]);
                toast.success(t('Referral created successfully'));
            }

            setReferralData({ referredTo: '', reason: '', diagnosis: '', notes: '', medicalHistory: '' });
            setEditingReferral(null);
            setShowReferralModal(false);
        } catch (error) {
            console.error(error);
            toast.error(editingReferral ? t('Error updating referral') : t('Error creating referral'));
        }
    };

    const handleEditClick = (referral) => {
        setEditingReferral(referral);
        setReferralData({
            referredTo: referral.referredTo,
            reason: referral.reason,
            diagnosis: referral.diagnosis,
            notes: referral.notes || '',
            medicalHistory: referral.medicalHistory || ''
        });
        setShowReferralModal(true);
    };

    const handleCancelEdit = () => {
        setEditingReferral(null);
        setReferralData({ referredTo: '', reason: '', diagnosis: '', notes: '', medicalHistory: '' });
        setShowReferralModal(false);
    };

    const handleDischarge = async () => {
        if (!encounter) return;
        setShowDischargeModal(true);
    };

    const handleConfirmDischarge = async () => {
        if (!encounter) return;
        if (!dischargeNote.trim()) {
            toast.error(t('Please write a discharge note / summary before discharging.'));
            return;
        }
        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            await axios.put(
                `${backendUrl}/api/visits/${encounter._id}`,
                {
                    encounterStatus: 'discharged',
                    status: 'Discharged',
                    dischargeNotes: dischargeNote
                },
                config
            );
            toast.success(t('Patient discharged successfully'));
            setShowDischargeModal(false);
            setDischargeNote('');
            fetchPatient();
        } catch (error) {
            console.error(error);
            const msg = error.response?.data?.message || t('Error discharging patient');
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    };

    const handleAddNote = async () => {
        if (!newNote.trim() || !encounter) return;

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.post(
                `${backendUrl}/api/visits/${encounter._id}/notes`,
                { text: newNote },
                config
            );
            setClinicalNotes(data);
            localStorage.removeItem(`draft_note_${patient._id}_${encounter._id}`);
            setNewNote('');
            setShowNoteModal(false);
            toast.success(t('Note added successfully'));
        } catch (error) {
            console.error(error);
            toast.error(t('Error adding note'));
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteOrder = async (type, orderId) => {
        const typeLabelFr = type === 'lab' ? 'de laboratoire' : type === 'ophthalmology' ? "d'ophtalmologie" : type === 'radiology' ? 'de radiologie' : 'de prescription';
        const confirmMsg = language === 'fr'
            ? `Êtes-vous sûr de vouloir supprimer cette demande ${typeLabelFr} ? Cela supprimera également les frais en attente associés.`
            : `Are you sure you want to delete this ${type} order? This will also remove the associated pending charge.`;
        if (!window.confirm(confirmMsg)) return;

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            let endpoint = '';
            if (type === 'lab') endpoint = `${backendUrl}/api/lab/${orderId}`;
            else if (type === 'ophthalmology') endpoint = `${backendUrl}/api/ophthalmology/${orderId}`;
            else if (type === 'radiology') endpoint = `${backendUrl}/api/radiology/${orderId}`;
            else if (type === 'prescription') endpoint = `${backendUrl}/api/prescriptions/${orderId}`;

            await axios.delete(endpoint, config);
            toast.success(language === 'fr'
                ? `Demande ${typeLabelFr} supprimée avec succès`
                : `${type.charAt(0).toUpperCase() + type.slice(1)} order deleted successfully`);

            // Refresh the relevant list
            if (type === 'lab') {
                const labRes = await axios.get(`${backendUrl}/api/lab/visit/${encounter._id}`, config);
                setCurrentLabOrders(labRes.data);
            } else if (type === 'ophthalmology') {
                const ophthRes = await axios.get(`${backendUrl}/api/ophthalmology/visit/${encounter._id}`, config);
                setCurrentOphthOrders(ophthRes.data);
            } else if (type === 'radiology') {
                const radRes = await axios.get(`${backendUrl}/api/radiology/visit/${encounter._id}`, config);
                setCurrentRadOrders(radRes.data);
            } else if (type === 'prescription') {
                const rxRes = await axios.get(`${backendUrl}/api/prescriptions/visit/${encounter._id}`, config);
                setCurrentPrescriptions(rxRes.data);
            }
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || (language === 'fr' ? `Erreur lors de la suppression de la demande ${typeLabelFr}` : `Error deleting ${type} order`));
        } finally {
            setLoading(false);
        }
    };

    const printReferral = (referral) => {
        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <html>
                <head>
                    <title>${t('Referral Form')} - ${patient.name}</title>
                    <style>
                        body { font-family: 'Times New Roman', Times, serif; padding: 40px; max-width: 800px; margin: 0 auto; color: #000; }
                        .header { text-align: center; margin-bottom: 20px; }
                        .hospital-name { font-size: 24px; font-weight: bold; color: #2c5282; margin-bottom: 5px; text-transform: uppercase; }
                        .hospital-info { font-size: 14px; margin-bottom: 3px; }
                        .doc-title { font-size: 22px; margin-top: 20px; font-weight: bold; text-decoration: underline; color: #2c5282; text-align: center; }
                        .content { margin-top: 30px; }
                        .row { display: flex; justify-content: space-between; margin-bottom: 15px; align-items: flex-end; }
                        .col { flex: 1; }
                        .field-line { border-bottom: 1px solid #000; padding-bottom: 2px; display: inline-block; width: 100%; }
                        .label { font-weight: bold; margin-right: 5px; }
                        .section { margin-bottom: 25px; }
                        .section-title { font-weight: bold; margin-bottom: 5px; }
                        .lines { border-bottom: 1px solid #000; height: 25px; margin-bottom: 5px; }
                        .footer { margin-top: 60px; }
                        
                        /* Specific adjustments to match image */
                        .input-line { border-bottom: 1px solid #000; flex-grow: 1; margin-left: 5px; padding-left: 5px; }
                        .flex-field { display: flex; align-items: flex-end; }
                    </style>
                </head>
                <body>
                    <div class="header">
                        ${systemSettings?.hospitalLogo ? `<img src="${systemSettings.hospitalLogo}" style="height: 150px; max-width: 250px; object-contain: contain; margin-bottom: 0;" />` : ''}
                        <div class="hospital-name" style="margin-top: 0;">${systemSettings?.reportHeader || 'SUD EMR'}</div>
                        <div class="hospital-info">${systemSettings?.address || ''}</div>
                        <div class="hospital-info">
                            ${systemSettings?.phone ? `${t('Phone')}: ${systemSettings.phone}` : ''}
                            ${systemSettings?.phone && systemSettings?.email ? ' | ' : ''}
                            ${systemSettings?.email ? `${t('Email')}: ${systemSettings.email}` : ''}
                        </div>
                        
                        <div class="doc-title">${t('Referral Form')}</div>
                    </div>
                    
                    <div class="content">
                        <div class="row">
                            <div class="flex-field" style="flex: 2;">
                                <span class="label">${t('Full Name')}:</span>
                                <span class="input-line">${patient.name}</span>
                            </div>
                            <div class="flex-field" style="flex: 1; margin-left: 20px;">
                                <span class="label">${t('Age')}:</span>
                                <span class="input-line">${formatAge(patient.age, language)}</span>
                            </div>
                            <div class="flex-field" style="flex: 1; margin-left: 20px;">
                                <span class="label">${t('Gender')}:</span>
                                <span class="input-line">${translateGender(patient.gender)}</span>
                            </div>
                        </div>

                        <div class="row">
                            <div class="flex-field" style="flex: 2;">
                                <span class="label">${t('Address')}:</span>
                                <span class="input-line">${patient.address || ''}</span>
                            </div>
                            <div class="flex-field" style="flex: 1; margin-left: 20px;">
                                <span class="label">${t('Phone')}:</span>
                                <span class="input-line">${patient.phone || ''}</span>
                            </div>
                        </div>

                        <div class="section">
                            <div class="flex-field">
                                <span class="label">${t('Referred Clinic/hospital')}:</span>
                                <span class="input-line">${referral.referredTo}</span>
                            </div>
                        </div>

                        <div class="section">
                            <div class="label">${t('Reason For Referral')}:</div>
                            <div style="border-bottom: 1px solid #000; min-height: 25px; margin-top: 5px;">${referral.reason}</div>
                            <div class="lines"></div>
                            <div class="lines"></div>
                        </div>

                        <div class="section">
                            <div class="label">${t('Client Medical History')}:</div>
                            <div style="border-bottom: 1px solid #000; min-height: 25px; margin-top: 5px;">${referral.medicalHistory || referral.diagnosis || ''}</div>
                            <div class="lines"></div>
                            <div class="lines"></div>
                            <div class="lines"></div>
                        </div>

                        <div class="section">
                            <div class="label">${t('Client Examination Findings')}:</div>
                            <div class="row" style="margin-top: 15px;">
                                <div class="flex-field" style="flex: 1;">
                                    <span class="label">${t('Blood Pressure')}:</span>
                                    <span class="input-line">${vitals?.bloodPressure || ''}</span>
                                </div>
                                <div class="flex-field" style="flex: 1; margin-left: 20px;">
                                    <span class="label">${t('Height')}:</span>
                                    <span class="input-line">${vitals?.height || ''}</span>
                                </div>
                                <div class="flex-field" style="flex: 1; margin-left: 20px;">
                                    <span class="label">${t('Weight')}:</span>
                                    <span class="input-line">${vitals?.weight || ''}</span>
                                </div>
                            </div>
                            <div class="lines"></div>
                            <div class="lines"></div>
                            <div class="lines"></div>
                        </div>

                        <div class="footer">
                            <div class="flex-field">
                                <span class="label">${t('Referrer Name & Signature')}:</span>
                                <span style="border-bottom: 1px solid #000; flex-grow: 1; padding-left: 10px;">${t('Dr.')} ${user.name}</span>
                            </div>
                        </div>

                        ${systemSettings?.reportFooter ? `
                        <div style="margin-top: 40px; text-align: center; font-size: 10px; color: #666; border-top: 1px solid #eee; pt-2;">
                            ${systemSettings.reportFooter}
                        </div>
                        ` : ''}
                    </div>
                </body>
            </html>
        `);
        printWindow.document.close();
        printWindow.print();
    };

    // Helper function to get color class for vital signs based on normal ranges
    const getVitalColorClass = (vitalType, value) => {
        if (!value || value === '-') return '';

        const numValue = parseFloat(value);
        if (isNaN(numValue)) return '';

        switch (vitalType) {
            case 'temperature':
                // Normal: 36.1-37.2Â°C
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
                // Normal: â‰¥95%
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

    const isRetainership = ['Retainership', 'Corporate Retainership', 'Family Retainership', 'Joud Alkhair Retainership'].includes(patient?.provider);
    const hasPatientDeposit = (patient?.depositBalance || 0) > 0;
    // Retainership patients are never blocked — charges bill to Retainership account (overdraft allowed)
    const isBlocked = isRetainership ? false : !hasPatientDeposit;

    if (!patient) return <LoadingOverlay />;

    return (
        <Layout>
            {loading && <LoadingOverlay />}
            <div className="mb-6 flex justify-between items-start">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800">{patient.name}</h2>
                    <p className="text-gray-600">{t('MRN')}: {patient.mrn} | {t('Age')}: {formatAge(patient.age, language)} | {translateGender(patient.gender)}</p>
                    {encounter && (
                        <div className="flex items-center gap-4 mt-2">
                            <p className="text-sm text-blue-600">
                                {viewingPastEncounter ? t('Viewing Past Encounter') : t('Active Encounter')}: {translateEncounterType(encounter.type)} - {new Date(encounter.createdAt).toLocaleDateString(dateLocale)}
                            </p>
                            {encounter.waiveConsultationFee ? (
                                <span className="bg-blue-100 text-blue-800 text-xs font-semibold px-2 py-0.5 rounded shadow-sm">
                                    {language === 'fr'
                                        ? `Frais de consultation exonérés par ${encounter.waivedBy?.name || encounter.doctor?.name || t('Staff')}`
                                        : `Consultation Fee Waived by ${encounter.waivedBy?.name || encounter.doctor?.name || 'Staff'}`}
                                </span>
                            ) : (
                                <span className={`text-xs font-semibold px-2 py-0.5 rounded shadow-sm ${encounter.isANC || encounter.paymentValidated ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                                    {encounter.isANC ? t('ANC') : (encounter.paymentValidated ? t('Paid') : t('Unpaid'))}
                                </span>
                            )}
                            {viewingPastEncounter && (
                                <button onClick={handleBackToActive} className="text-xs bg-gray-200 hover:bg-gray-300 px-2 py-1 rounded">
                                    {t('Back to Active')}
                                </button>
                            )}
                        </div>
                    )}
                </div>

                {/* Encounter History Dropdown */}
                <div className="flex items-center gap-2">
                    <label className="text-sm font-semibold text-gray-700">{t('Medical History')}:</label>
                    <select
                        className="border p-2 rounded text-sm bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        onChange={(e) => {
                            if (e.target.value === 'active') {
                                handleBackToActive();
                            } else {
                                const selected = pastEncounters.find(p => p._id === e.target.value);
                                if (selected) handleViewPastEncounter(selected);
                            }
                        }}
                        value={viewingPastEncounter && encounter ? encounter._id : 'active'}
                    >
                        <option value="active">{t('Current Active Visit')}</option>
                        {pastEncounters.map(visit => (
                            <option key={visit._id} value={visit._id}>
                                {new Date(visit.createdAt).toLocaleDateString(dateLocale)} - {translateEncounterType(visit.type)} ({translateStatus(visit.encounterStatus)})
                            </option>
                        ))}
                    </select>
                </div>
            </div>
            {
                ['doctor', 'nurse', 'receptionist', 'admin'].includes(user.role) && (
                    <div className="flex justify-end mb-4 font-sans">
                        {user.role === 'doctor' && (
                            <button
                                onClick={() => setShowAppointmentModal(true)}
                                className="bg-blue-600 text-white px-4 py-2 rounded flex items-center gap-2 hover:bg-blue-700 transition shadow-sm font-semibold text-sm"
                            >
                                <FaCalendarPlus /> {t('Schedule Follow-up')}
                            </button>
                        )}
                        {(['doctor', 'receptionist'].includes(user.role) || (user.role === 'nurse' && referrals.length > 0)) && (
                            referrals.length > 0 ? (
                                <div className="flex flex-col gap-2">
                                    {referrals.map(ref => (
                                        <div key={ref._id} className="ml-2 bg-orange-50 border border-orange-200 px-3 py-1.5 rounded flex items-center gap-3 shadow-sm font-sans text-xs">
                                            <div className="flex items-center gap-1">
                                                <FaFileMedical className="text-orange-600 shrink-0" />
                                                <span className="font-bold text-orange-700 shrink-0">{t('Referral')}:</span>
                                                <span className="font-semibold text-gray-800 truncate max-w-[120px]">{ref.referredTo}</span>
                                            </div>
                                            <span className="text-[10px] text-gray-500 shrink-0">
                                                {language === 'fr' ? `par Dr ${ref.doctor?.name || t('Unknown')}` : `by Dr. ${ref.doctor?.name || 'Unknown'}`}
                                            </span>
                                            <div className="flex gap-1 shrink-0">
                                                {ref.doctor?._id === user._id && user.role === 'doctor' && (
                                                    <button
                                                        onClick={() => handleEditClick(ref)}
                                                        className="text-green-600 hover:text-green-800 flex items-center gap-0.5 px-2 py-0.5 border border-green-600 rounded bg-white font-semibold text-[10px] transition"
                                                    >
                                                        <FaEdit /> {t('Edit')}
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => printReferral(ref)}
                                                    className="text-blue-600 hover:text-blue-800 flex items-center gap-0.5 px-2 py-0.5 border border-blue-600 rounded bg-white font-semibold text-[10px] transition"
                                                >
                                                    <FaFileMedical /> {t('Print')}
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <button
                                    onClick={() => {
                                        if (user.role === 'receptionist') {
                                            setActiveTab('referrals');
                                            document.getElementById('visit-sections')?.scrollIntoView({ behavior: 'smooth' });
                                            return;
                                        }
                                        if (encounter) {
                                            const diagStr = (encounter.diagnosis || []).map(d => `${d.code}: ${d.description}`).join(', ');

                                            const historyParts = [];

                                            // Encounter (SOAP) Details
                                            if (encounter.presentingComplaints) historyParts.push(`${t('Presenting Complaints')}: ${encounter.presentingComplaints}`);
                                            if (encounter.historyOfPresentingComplaint) historyParts.push(`${t('HPC')}: ${encounter.historyOfPresentingComplaint}`);
                                            if (encounter.pastMedicalSurgicalHistory) historyParts.push(`${t('PMH')}: ${encounter.pastMedicalSurgicalHistory}`);
                                            if (encounter.socialFamilyHistory) historyParts.push(`${t('Social/Family')}: ${encounter.socialFamilyHistory}`);
                                            if (encounter.drugsHistory) historyParts.push(`${t('Drug History')}: ${encounter.drugsHistory}`);

                                            // Add all clinical notes
                                            if (clinicalNotes && clinicalNotes.length > 0) {
                                                historyParts.push(`\n--- ${t('Clinical Notes')} ---`);
                                                clinicalNotes.forEach(note => {
                                                    historyParts.push(`- ${note.text}`);
                                                });
                                            }

                                            // Add Vitals
                                            if (vitals) {
                                                historyParts.push(`\n--- ${t('Recent Vitals')} ---`);
                                                if (vitals.bloodPressure) historyParts.push(`${t('BP')}: ${vitals.bloodPressure}`);
                                                if (vitals.heartRate) historyParts.push(`${t('HR')}: ${vitals.heartRate} bpm`);
                                                if (vitals.temperature) historyParts.push(`${t('Temp')}: ${vitals.temperature} °C`);
                                                if (vitals.weight) historyParts.push(`${t('Weight')}: ${vitals.weight} kg`);
                                                if (vitals.respiratoryRate) historyParts.push(`${t('RR')}: ${vitals.respiratoryRate} resp/min`);
                                                if (vitals.spo2) historyParts.push(`SpO2: ${vitals.spo2}%`);
                                            }

                                            setReferralData({
                                                ...referralData,
                                                diagnosis: diagStr || '',
                                                medicalHistory: historyParts.join('\n')
                                            });
                                        }
                                        setShowReferralModal(true);
                                    }}
                                    className="bg-purple-600 text-white px-4 py-2 rounded flex items-center gap-2 hover:bg-purple-700 ml-2 transition shadow-sm font-semibold text-sm"
                                >
                                    <FaFileMedical /> {user.role === 'receptionist' ? t('View Referrals') : t('Referral')}
                                </button>
                            )
                        )}
                        {['doctor', 'nurse', 'receptionist', 'admin'].includes(user.role) &&
                            isEncounterActive() &&
                            !viewingPastEncounter && (
                                <>
                                    {!(encounter?.encounterStatus === 'admitted' || encounter?.status === 'Admitted' || encounter?.type === 'Inpatient' || Boolean(encounter?.ward)) &&
                                        encounter?.encounterStatus !== 'discharged' && encounter?.status !== 'Discharged' && (
                                            <button
                                                onClick={() => setShowConvertModal(true)}
                                                className="bg-emerald-600 text-white px-4 py-2 rounded flex items-center gap-2 hover:bg-emerald-700 ml-2 transition shadow-sm font-semibold text-sm"
                                            >
                                                <FaProcedures /> {t('Admit Patient')}
                                            </button>
                                        )}
                                    {(encounter?.encounterStatus === 'admitted' || encounter?.status === 'Admitted' || encounter?.type === 'Inpatient' || Boolean(encounter?.ward)) &&
                                        encounter?.encounterStatus !== 'discharged' && encounter?.status !== 'Discharged' && (
                                            <button
                                                onClick={handleDischarge}
                                                disabled={!canEdit}
                                                className={`px-4 py-2 rounded flex items-center gap-2 ml-2 transition shadow-sm font-semibold text-sm ${!canEdit ? 'bg-gray-300 cursor-not-allowed text-gray-500' : 'bg-red-600 text-white hover:bg-red-700'
                                                    }`}
                                            >
                                                <FaTimes /> {t('Discharge Patient')}
                                            </button>
                                        )}
                                </>
                            )}
                    </div>
                )
            }

            {/* Main Content Info - Full Width */}
            <div className="flex flex-col">

                {/* Main Content */}
                <div className="w-full">
                    {!encounter && (
                        <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-6">
                            <p className="text-yellow-700">
                                {t('No active encounter found. Patient may not have checked in or completed payment.')}
                            </p>
                        </div>
                    )}

                    {encounter && (
                        <div className="bg-white rounded shadow">
                            {encounter.hasUnpaidConsultation && user.role === 'doctor' ? (
                                <div className="p-8 text-center max-w-2xl mx-auto my-12 animate-fade-in">
                                    <div className="w-20 h-20 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-sm border border-red-100">
                                        <FaDollarSign size={40} className="animate-pulse" />
                                    </div>
                                    <h3 className="text-2xl font-bold text-gray-800 mb-3">{t('Encounter Access Locked')}</h3>
                                    <p className="text-gray-600 mb-6 leading-relaxed">
                                        {t('This patient has unpaid consultation charges for the current encounter. Clinical access is restricted until payment is processed at the cashier.')}
                                    </p>
                                    <div className="bg-red-50 border border-red-100 rounded-lg p-4 mb-6 inline-block text-left">
                                        <p className="text-sm font-semibold text-red-800 flex items-center gap-2">
                                            <FaInfoCircle /> {t('Required Action')}:
                                        </p>
                                        <p className="text-xs text-red-700 mt-1">
                                            {t('Please direct the patient to the cashier to validate and pay their consultation fee. Once paid, this page will automatically unlock.')}
                                        </p>
                                    </div>
                                    <div>
                                        <button
                                            onClick={fetchPatient}
                                            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-2.5 rounded-lg transition shadow-sm flex items-center gap-2 mx-auto"
                                        >
                                            <FaClock /> {t('Check Payment Status')}
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <>
                                    {/* Tab Navigation */}
                                    <div className="border-b flex">
                                        {/* Vitals & SOAP - Hidden when user only has lab, ophthalmology, radiologist, or pharmacist roles */}
                                        {!hasOnlyRoles(user, 'lab_technician', 'lab_scientist', 'ophthalmology_technician', 'ophthalmologist', 'radiologist', 'pharmacist') && (
                                            <>
                                                <button
                                                    onClick={() => setActiveTab('vitals')}
                                                    className={`px-6 py-3 font-semibold flex items-center gap-2 ${activeTab === 'vitals' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-600 hover:text-gray-800'}`}
                                                >
                                                    <FaHeartbeat /> {t('Nursing Triage')}
                                                    {(() => {
                                                        const nurseCount = (encounter?.clinicalNotes || []).filter(n => {
                                                            const role = n.doctor?.role;
                                                            const name = typeof n.doctor === 'object' ? n.doctor?.name : '';
                                                            return (role && role.toLowerCase() === 'nurse') || (name && name.toLowerCase().startsWith('nurse'));
                                                        }).length;
                                                        return nurseCount > 0 ? <span className="ml-1 text-xs bg-pink-100 text-pink-700 px-2 py-0.5 rounded-full font-bold">{nurseCount}</span> : null;
                                                    })()}
                                                </button>
                                                <button
                                                    onClick={() => setActiveTab('soap')}
                                                    className={`px-6 py-3 font-semibold flex items-center gap-2 ${activeTab === 'soap' ? 'border-b-2 border-green-600 text-green-600' : 'text-gray-600 hover:text-gray-800'}`}
                                                >
                                                    <FaNotesMedical /> {t('Clinic Notes')}
                                                </button>
                                            </>
                                        )}

                                        {/* Investigations (Lab + Ophthalmology + Radiology) - Hidden when user is only pharmacist */}
                                        {!hasOnlyRoles(user, 'pharmacist') && (
                                            <button
                                                onClick={() => setActiveTab('investigations')}
                                                className={`px-6 py-3 font-semibold flex items-center gap-2 ${activeTab === 'investigations' ? 'border-b-2 border-purple-600 text-purple-600' : 'text-gray-600 hover:text-gray-800'}`}
                                            >
                                                <FaVial /> {t('Investigations')} ({currentLabOrders.length + currentOphthOrders.length + currentRadOrders.length})
                                            </button>
                                        )}

                                        {/* Prescriptions - Hidden when user only has investigation roles */}
                                        {!hasOnlyRoles(user, 'lab_technician', 'lab_scientist', 'ophthalmology_technician', 'ophthalmologist', 'radiologist') && (
                                            <button
                                                onClick={() => setActiveTab('prescriptions')}
                                                className={`px-6 py-3 font-semibold flex items-center gap-2 ${activeTab === 'prescriptions' ? 'border-b-2 border-pink-600 text-pink-600' : 'text-gray-600 hover:text-gray-800'}`}
                                            >
                                                <FaPills /> {t('Prescriptions')} ({currentPrescriptions.length})
                                            </button>
                                        )}

                                        {/* Referrals Tab - Show for all users */}
                                        <button
                                            onClick={() => setActiveTab('referrals')}
                                            className={`px-6 py-3 font-semibold flex items-center gap-2 ${activeTab === 'referrals' ? 'border-b-2 border-orange-600 text-orange-600' : 'text-gray-600 hover:text-gray-800'}`}
                                        >
                                            <FaFileMedical /> {t('Theatre Notes')} ({theatreNotes.length})
                                        </button>

                                        {/* Inpatient Notes Tab - formerly Other Notes, Ward Round, Theatre */}
                                        {['doctor', 'nurse', 'receptionist'].includes(user.role) && encounter?.type === 'Inpatient' && (
                                            <button
                                                onClick={() => setActiveTab('notes')}
                                                className={`px-6 py-3 font-semibold flex items-center gap-2 ${activeTab === 'notes' ? 'border-b-2 border-yellow-600 text-yellow-600' : 'text-gray-600 hover:text-gray-800'}`}
                                            >
                                                <FaFileMedical /> {t('Inpatient Notes')} ({clinicalNotes.length + wardRoundNotes.length + theatreNotes.length})
                                            </button>
                                        )}
                                    </div>

                                    {/* Tab Content */}
                                    <div className="p-6">
                                        {/* Vitals Tab */}
                                        {activeTab === 'vitals' && (
                                            <div>
                                                <h3 className="text-xl font-bold mb-4">{t('Vital Signs & Nursing Assessment')}</h3>
                                                {vitals ? (
                                                    <div>
                                                        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-2 mb-4">
                                                            <div className="bg-blue-50 p-2 rounded text-center">
                                                                <p className="text-xs text-gray-600">{t('Temp (°C)')}</p>
                                                                <p className={`font-bold ${getVitalColorClass('temperature', vitals.temperature)}`}>
                                                                    {vitals.temperature || '-'}
                                                                </p>
                                                            </div>
                                                            <div className="bg-blue-50 p-2 rounded text-center">
                                                                <p className="text-xs text-gray-600">{t('BP (mmHg)')}</p>
                                                                <p className={`font-bold ${getVitalColorClass('bloodPressure', vitals.bloodPressure)}`}>
                                                                    {vitals.bloodPressure || '-'}
                                                                </p>
                                                            </div>
                                                            <div className="bg-blue-50 p-2 rounded text-center">
                                                                <p className="text-xs text-gray-600">{t('HR (bpm)')}</p>
                                                                <p className={`font-bold ${getVitalColorClass('heartRate', vitals.heartRate || vitals.pulseRate)}`}>
                                                                    {vitals.heartRate || vitals.pulseRate || '-'}
                                                                </p>
                                                            </div>
                                                            <div className="bg-blue-50 p-2 rounded text-center">
                                                                <p className="text-xs text-gray-600">{t('RR (/min)')}</p>
                                                                <p className={`font-bold ${getVitalColorClass('respiratoryRate', vitals.respiratoryRate)}`}>
                                                                    {vitals.respiratoryRate || '-'}
                                                                </p>
                                                            </div>
                                                            <div className="bg-blue-50 p-2 rounded text-center">
                                                                <p className="text-xs text-gray-600">{t('SpO2 (%)')}</p>
                                                                <p className={`font-bold ${getVitalColorClass('spo2', vitals.spo2)}`}>
                                                                    {vitals.spo2 || '-'}
                                                                </p>
                                                            </div>
                                                            <div className="bg-blue-50 p-2 rounded text-center">
                                                                <p className="text-xs text-gray-600">{t('Weight (kg)')}</p>
                                                                <p className="font-bold">{vitals.weight || '-'}</p>
                                                            </div>
                                                            <div className="bg-blue-50 p-2 rounded text-center">
                                                                <p className="text-xs text-gray-600">{t('Height (cm)')}</p>
                                                                <p className="font-bold">{vitals.height || '-'}</p>
                                                            </div>
                                                            <div className={`p-2 rounded text-center ${vitals.bmi || (vitals.weight && vitals.height) ? (
                                                                (() => {
                                                                    const bmiValue = vitals.bmi || (vitals.weight / Math.pow(vitals.height / 100, 2));
                                                                    const b = parseFloat(bmiValue);
                                                                    return b < 18.5 ? 'bg-yellow-100 border border-yellow-300' :
                                                                        b < 25 ? 'bg-green-100 border border-green-300' :
                                                                            b < 30 ? 'bg-orange-100 border border-orange-300' :
                                                                                b < 35 ? 'bg-red-100 border border-red-300' :
                                                                                    b < 40 ? 'bg-red-200 border border-red-400' :
                                                                                        b < 50 ? 'bg-red-300 border border-red-500' :
                                                                                            'bg-purple-200 border border-purple-500';
                                                                })()
                                                            ) : 'bg-blue-50'
                                                                }`}>
                                                                <p className="text-xs text-gray-600">{t('BMI (kg/m²)')}</p>
                                                                <p className={`font-bold ${vitals.bmi || (vitals.weight && vitals.height) ? (
                                                                    (() => {
                                                                        const bmiValue = vitals.bmi || (vitals.weight / Math.pow(vitals.height / 100, 2));
                                                                        const b = parseFloat(bmiValue);
                                                                        return b < 18.5 ? 'text-yellow-700' :
                                                                            b < 25 ? 'text-green-700' :
                                                                                b < 30 ? 'text-orange-700' :
                                                                                    b < 35 ? 'text-red-700' :
                                                                                        b < 40 ? 'text-red-800' :
                                                                                            b < 50 ? 'text-red-900' :
                                                                                                'text-purple-700';
                                                                    })()
                                                                ) : ''
                                                                    }`}>
                                                                    {vitals.bmi ? vitals.bmi.toFixed(1) :
                                                                        (vitals.weight && vitals.height) ?
                                                                            (vitals.weight / Math.pow(vitals.height / 100, 2)).toFixed(1) :
                                                                            '-'}
                                                                </p>
                                                                {(vitals.bmi || (vitals.weight && vitals.height)) && (
                                                                    <p className="text-xs font-semibold mt-1">
                                                                        {(() => {
                                                                            const bmiValue = vitals.bmi || (vitals.weight / Math.pow(vitals.height / 100, 2));
                                                                            const b = parseFloat(bmiValue);
                                                                            return b < 18.5 ? t('Underweight') :
                                                                                b < 25 ? t('Normal') :
                                                                                    b < 30 ? t('Overweight') :
                                                                                        b < 35 ? t('Grade I Obese') :
                                                                                            b < 40 ? t('Grade II Obese') :
                                                                                                b < 50 ? t('Morbidly Obese') :
                                                                                                    t('Super Obese');
                                                                        })()}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        </div>
                                                        {vitals.nurse && (
                                                            <p className="text-xs text-gray-500 mt-2 italic">
                                                                {t('Recorded by')}: {vitals.nurse.name}
                                                            </p>
                                                        )}

                                                        {/* Previous Vitals History */}
                                                        {vitalsList && vitalsList.length > 0 && (
                                                            <div className="bg-blue-50 p-4 rounded mt-4 border border-blue-200">
                                                                <h4 className="text-sm font-bold text-gray-700 mb-3 flex items-center gap-2">
                                                                    <FaStethoscope className="text-blue-600" /> {t('Previous Vitals for this Visit')}:
                                                                </h4>
                                                                <div className="overflow-x-auto">
                                                                    <table className="w-full border-collapse border text-xs bg-white text-left">
                                                                        <thead className="bg-gray-100">
                                                                            <tr>
                                                                                <th className="p-2 border">{t('Time')}</th>
                                                                                <th className="p-2 border">{t('BP (mmHg)')}</th>
                                                                                <th className="p-2 border">{t('Temp (°C)')}</th>
                                                                                <th className="p-2 border">{t('HR (bpm)')}</th>
                                                                                <th className="p-2 border">{t('RR (/min)')}</th>
                                                                                <th className="p-2 border">{t('SpO2 (%)')}</th>
                                                                                <th className="p-2 border">{t('Wt (kg)')}</th>
                                                                                <th className="p-2 border">{t('Ht (cm)')}</th>
                                                                                <th className="p-2 border">{t('BMI (kg/m²)')}</th>
                                                                                <th className="p-2 border">{t('Nurse')}</th>
                                                                            </tr>
                                                                        </thead>
                                                                        <tbody>
                                                                            {vitalsList.map((v, idx) => {
                                                                                const bmiValue = v.bmi || (v.weight && v.height ? (v.weight / Math.pow(v.height / 100, 2)) : null);
                                                                                const bmi = bmiValue ? parseFloat(bmiValue).toFixed(1) : null;
                                                                                return (
                                                                                    <tr key={v._id || idx} className="border-b hover:bg-gray-50">
                                                                                        <td className="p-2 border">{new Date(v.createdAt).toLocaleString(dateLocale)}</td>
                                                                                        <td className={`p-2 border ${getVitalColorClass('bloodPressure', v.bloodPressure)}`}>
                                                                                            {v.bloodPressure || '-'}
                                                                                        </td>
                                                                                        <td className={`p-2 border ${getVitalColorClass('temperature', v.temperature)}`}>
                                                                                            {v.temperature || '-'}
                                                                                        </td>
                                                                                        <td className={`p-2 border ${getVitalColorClass('heartRate', v.pulseRate || v.heartRate)}`}>
                                                                                            {v.pulseRate || v.heartRate || '-'}
                                                                                        </td>
                                                                                        <td className={`p-2 border ${getVitalColorClass('respiratoryRate', v.respiratoryRate)}`}>
                                                                                            {v.respiratoryRate || '-'}
                                                                                        </td>
                                                                                        <td className={`p-2 border ${getVitalColorClass('spo2', v.spo2)}`}>
                                                                                            {v.spo2 || '-'}
                                                                                        </td>
                                                                                        <td className="p-2 border">{v.weight || '-'}</td>
                                                                                        <td className="p-2 border">{v.height || '-'}</td>
                                                                                        <td className={`p-2 border font-semibold ${bmi ? (
                                                                                            parseFloat(bmi) < 18.5 ? 'text-yellow-600' :
                                                                                                parseFloat(bmi) < 25 ? 'text-green-600' :
                                                                                                    parseFloat(bmi) < 30 ? 'text-orange-500' :
                                                                                                        parseFloat(bmi) < 35 ? 'text-orange-700' :
                                                                                                            parseFloat(bmi) < 40 ? 'text-red-500' :
                                                                                                                parseFloat(bmi) < 50 ? 'text-red-700' :
                                                                                                                    'text-purple-700'
                                                                                        ) : ''}`}>
                                                                                            {bmi ? `${bmi} (${parseFloat(bmi) < 18.5 ? t('Underweight') :
                                                                                                parseFloat(bmi) < 25 ? t('Normal') :
                                                                                                    parseFloat(bmi) < 30 ? t('Overweight') :
                                                                                                        parseFloat(bmi) < 35 ? t('Grade I Obese') :
                                                                                                            parseFloat(bmi) < 40 ? t('Grade II Obese') :
                                                                                                                parseFloat(bmi) < 50 ? t('Morbidly Obese') :
                                                                                                                    t('Super Obese')})` : '-'}
                                                                                        </td>
                                                                                        <td className="p-2 border text-gray-600">{v.nurse?.name || t('Unknown')}</td>
                                                                                    </tr>
                                                                                );
                                                                            })}
                                                                        </tbody>
                                                                    </table>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <p className="text-gray-500">{t('No vital signs recorded yet.')}</p>
                                                )}
                                                {encounter.nursingNotes && (() => {
                                                    try {
                                                        const notes = JSON.parse(encounter.nursingNotes);
                                                        if (Array.isArray(notes) && notes.length > 0) {
                                                            return (
                                                                <div className="bg-blue-50 p-4 rounded mt-4 border border-blue-200">
                                                                    <h4 className="text-sm font-bold text-gray-700 mb-3 flex items-center gap-2">
                                                                        <FaNotesMedical className="text-blue-600" /> {t('Nursing Notes')}
                                                                    </h4>
                                                                    <div className="overflow-x-auto">
                                                                        <table className="w-full border-collapse border text-xs bg-white">
                                                                            <thead className="bg-gray-100">
                                                                                <tr>
                                                                                    <th className="p-2 text-left border">{t('Category')}</th>
                                                                                    <th className="p-2 text-left border">{t('Comment')}</th>
                                                                                    <th className="p-2 text-left border">{t('Nurse')}</th>
                                                                                    <th className="p-2 text-left border">{t('Time')}</th>
                                                                                </tr>
                                                                            </thead>
                                                                            <tbody>
                                                                                {notes.map((note, index) => (
                                                                                    <tr key={note.id || index} className="border-b hover:bg-gray-50">
                                                                                        <td className="p-2 border font-semibold text-blue-700">{note.category || note.service?.name || t('N/A')}</td>
                                                                                        <td className="p-2 border text-gray-700">{note.comment}</td>
                                                                                        <td className="p-2 border text-gray-600">{note.nurse?.name || t('Unknown')}</td>
                                                                                        <td className="p-2 border text-gray-600">
                                                                                            {new Date(note.createdAt).toLocaleString(dateLocale)}
                                                                                        </td>
                                                                                    </tr>
                                                                                ))}
                                                                            </tbody>
                                                                        </table>
                                                                    </div>
                                                                </div>
                                                            );
                                                        }
                                                    } catch (e) {
                                                        // If parsing fails or old format, show as plain text
                                                        return (
                                                            <div className="bg-gray-50 p-4 rounded mt-4">
                                                                <p className="text-sm font-semibold text-gray-700 mb-2">{t('Nursing Notes')}:</p>
                                                                <p className="text-gray-800">{encounter.nursingNotes}</p>
                                                            </div>
                                                        );
                                                    }
                                                })()}

                                                {/* Doctor Order Tasks for Nursing Action */}
                                                <div className="bg-indigo-50/70 p-4 rounded-lg mt-6 border border-indigo-200 shadow-sm">
                                                    <div className="flex justify-between items-center mb-3">
                                                        <h4 className="text-sm font-bold text-indigo-900 flex items-center gap-2">
                                                            <FaClipboardList className="text-indigo-600" /> {t('Doctor Order Tasks & Instructions for Nurse')}
                                                        </h4>
                                                        {encounter.orderTasks && encounter.orderTasks.length > 0 && (
                                                            <span className="text-xs font-semibold px-2.5 py-0.5 bg-indigo-200 text-indigo-800 rounded-full">
                                                                {encounter.orderTasks.filter(taskItem => taskItem.status === 'Pending').length} {t('Pending')}
                                                            </span>
                                                        )}
                                                    </div>

                                                    {(!encounter.orderTasks || encounter.orderTasks.length === 0) ? (
                                                        <p className="text-xs text-gray-500 italic bg-white p-3 rounded border border-indigo-100">
                                                            {t('No order tasks recorded by doctor yet.')}
                                                        </p>
                                                    ) : (
                                                        <div className="space-y-3">
                                                            {encounter.orderTasks.map((task, idx) => {
                                                                const isCompleted = task.status === 'Completed';
                                                                return (
                                                                    <div key={task._id || idx} className={`p-3.5 rounded-lg border bg-white shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3 ${isCompleted ? 'border-green-300 bg-green-50/30' : 'border-indigo-200'}`}>
                                                                        <div className="space-y-1.5 flex-1">
                                                                            <div className="flex items-center gap-2 flex-wrap">
                                                                                <span className={`text-xs font-bold px-2.5 py-0.5 rounded ${isCompleted ? 'bg-green-100 text-green-800 border border-green-300' : 'bg-amber-100 text-amber-800 border border-amber-300'}`}>
                                                                                    {translateOrderType(task.orderType)}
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
                                                                                    {translateStatus(task.status || 'Pending')}
                                                                                </span>
                                                                            </div>

                                                                            <div className="bg-gray-50 p-2.5 rounded border border-gray-200 mt-1">
                                                                                <span className="text-[10px] text-gray-500 font-bold uppercase tracking-wider block mb-0.5">{t('Doctor Instructions')}:</span>
                                                                                <p className="text-xs text-gray-800 font-medium whitespace-pre-line">
                                                                                    {task.instructions}
                                                                                </p>
                                                                            </div>

                                                                            {isCompleted && task.nurseComment && (
                                                                                <div className="bg-green-50 p-2.5 rounded border border-green-200 mt-1.5 shadow-2xs">
                                                                                    <span className="text-[10px] text-green-800 font-extrabold uppercase tracking-wider flex items-center gap-1 mb-0.5">
                                                                                        💬 {t('Nurse Execution Notes / Comments')}:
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
                                                                                            <>• Effectué par l’infirmier(ère) <strong>{task.completedByName || task.completedBy?.name || t('Nurse')}</strong> le {new Date(task.completedAt).toLocaleString(dateLocale)}</>
                                                                                        ) : (
                                                                                            <>• Completed by Nurse <strong>{task.completedByName || task.completedBy?.name || 'Nurse'}</strong> at {new Date(task.completedAt).toLocaleString(dateLocale)}</>
                                                                                        )}
                                                                                    </span>
                                                                                )}
                                                                            </div>
                                                                        </div>

                                                                        <div className="flex items-center gap-2 self-start md:self-center">
                                                                            {canEdit && !isCompleted && (
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => {
                                                                                        setEditingTaskId(task._id);
                                                                                        setOrderType(task.orderType || '');
                                                                                        setCustomOrderTask(task.customOrderTask || '');
                                                                                        setExpectedDischargeDate(task.expectedDischargeDate ? new Date(task.expectedDischargeDate).toISOString().split('T')[0] : '');
                                                                                        setOrderInstructions(task.instructions || '');
                                                                                        setShowOrderTaskModal(true);
                                                                                    }}
                                                                                    className="px-3 py-1.5 text-xs bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 font-bold rounded-lg transition flex items-center gap-1 shadow-2xs active:scale-95"
                                                                                    title={t('Edit Order Task')}
                                                                                >
                                                                                    <FaEdit size={11} /> {t('Edit Order')}
                                                                                </button>
                                                                            )}

                                                                            {user && ['nurse', 'matron'].includes(user.role) && (
                                                                                <>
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
                                                                                </>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Drug Observation Chart (MAR) - For Inpatients */}
                                                {encounter.type === 'Inpatient' && (
                                                    <div className="mt-8 border rounded-lg overflow-hidden shadow-sm bg-white">
                                                        <div className="bg-blue-600 text-white p-3 flex justify-between items-center">
                                                            <h4 className="font-bold flex items-center gap-2">
                                                                <FaClock /> {t('Drug Observation Chart')}
                                                            </h4>
                                                        </div>

                                                        <div className="p-4 bg-white">
                                                            {dispensedPrescriptions.length === 0 ? (
                                                                <div className="text-center py-6 text-gray-500 italic bg-gray-50 rounded border border-dashed">
                                                                    {t('No prescribed medications found for this encounter.')}
                                                                </div>
                                                            ) : (
                                                                <div className="space-y-4">
                                                                    {(() => {
                                                                        const admissionDate = new Date(encounter.createdAt);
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
                                                                            const isExpanded = expandedDays[dateTimestamp] !== false;

                                                                            const dayHistory = administrationHistory.filter(h => {
                                                                                const d = new Date(h.administeredAt);
                                                                                d.setHours(0, 0, 0, 0);
                                                                                return d.getTime() === dateTimestamp;
                                                                            });

                                                                            const dayTimes = [...new Set(dayHistory.map(h =>
                                                                                new Date(h.administeredAt).toLocaleTimeString(dateLocale, { hour: '2-digit', minute: '2-digit' })
                                                                            ))].sort();

                                                                            return (
                                                                                <div key={dateTimestamp} className="border rounded mb-3 overflow-hidden">
                                                                                    <button
                                                                                        onClick={() => setExpandedDays(prev => ({ ...prev, [dateTimestamp]: !isExpanded }))}
                                                                                        className="w-full bg-gray-50 px-4 py-2 hover:bg-blue-50 transition-colors flex items-center justify-between text-blue-900"
                                                                                    >
                                                                                        <div className="flex items-center gap-3">
                                                                                            {isExpanded ? <FaChevronDown size={12} /> : <FaChevronRight size={12} />}
                                                                                            <span className="font-bold text-sm">{t('Day')} {dayNum} <span className="text-gray-400 font-normal ml-2">({currentDate.toLocaleDateString(dateLocale)})</span></span>
                                                                                            {dayNum === 1 && <span className="text-[9px] bg-blue-100 text-blue-600 px-1.5 py-0.5 rounded font-bold">{t('ADMISSION')}</span>}
                                                                                            {dateTimestamp === today.getTime() && <span className="text-[9px] bg-green-100 text-green-600 px-1.5 py-0.5 rounded font-bold">{t('TODAY')}</span>}
                                                                                        </div>
                                                                                        <div className="text-[10px] text-gray-500">
                                                                                            {language === 'fr'
                                                                                                ? `${dayHistory.length} administration(s) enregistrée(s)`
                                                                                                : `${dayHistory.length} Administrations recorded`}
                                                                                        </div>
                                                                                    </button>

                                                                                    {isExpanded && (
                                                                                        <div className="overflow-x-auto">
                                                                                            <table className="w-full text-xs text-left border-collapse">
                                                                                                <thead className="bg-gray-100 border-b">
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
                                                                                                            const stoppedByName = m.discontinuedBy?.name || p.doctor?.name || t('Doctor');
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
                                                                                                                                        🛑 {t('STOPPED BY')} {stoppedByName.toUpperCase().startsWith('DR') ? stoppedByName.toUpperCase() : `DR. ${stoppedByName.toUpperCase()}`}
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
                                                                                                                            <td className={`p-2 text-center ${m.isDiscontinued ? 'bg-red-50/40' : (isServedOnDate ? 'bg-gray-50/60' : 'bg-green-50/20')}`}>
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
                                                                                                                                ) : (isServedOnDate || isPastDate) ? (
                                                                                                                                    <div className="flex flex-col items-center justify-center">
                                                                                                                                        <button
                                                                                                                                            disabled
                                                                                                                                            className="w-6 h-6 flex items-center justify-center mx-auto bg-gray-200 text-gray-400 rounded-md cursor-not-allowed border border-gray-300 shadow-2xs"
                                                                                                                                            title={isServedOnDate ? t('Medication already served for this date') : t('Past date. Serving disabled.')}
                                                                                                                                        >
                                                                                                                                            <FaCheck size={10} className="text-gray-500" />
                                                                                                                                        </button>
                                                                                                                                        <span className="text-[7px] font-bold text-gray-500 uppercase mt-0.5">
                                                                                                                                            {isServedOnDate ? t('SERVED') : t('PASSED')}
                                                                                                                                        </span>
                                                                                                                                    </div>
                                                                                                                                ) : (
                                                                                                                                    <div className="flex flex-col items-center justify-center">
                                                                                                                                        <span className="text-[7px] font-bold text-green-700 uppercase">{t('PENDING')}</span>
                                                                                                                                    </div>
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
                                                        </div>
                                                        <div className="p-3 bg-gray-50 text-[10px] text-gray-500 flex items-center gap-2 border-t italic">
                                                            <FaClock className="text-blue-400" /> {t('This is a view of the medication administration record for all prescribed medications.')}
                                                        </div>
                                                    </div>
                                                )}
                                                {/* Nurse Recorded ANC / Clinical Notes in Nursing Triage */}
                                                {(() => {
                                                    const nurseNotes = (encounter?.clinicalNotes || []).filter(n => {
                                                        const role = n.doctor?.role;
                                                        const name = typeof n.doctor === 'object' ? n.doctor?.name : '';
                                                        return (role && role.toLowerCase() === 'nurse') || (name && name.toLowerCase().startsWith('nurse'));
                                                    });

                                                    if (nurseNotes.length === 0) return null;

                                                    return (
                                                        <div className="bg-pink-50/50 p-4 rounded-xl mt-6 border border-pink-200 shadow-sm">
                                                            <h4 className="text-base font-bold text-pink-900 mb-3 flex items-center gap-2">
                                                                <span>🤰</span> {t('Recorded ANC & Triage Notes (Nurse Documentation)')}
                                                            </h4>
                                                            <div className="space-y-4">
                                                                {nurseNotes.map((note, noteIndex) => {
                                                                    const noteId = note._id?.toString();
                                                                    const noteDoctor = note.doctor;
                                                                    const noteDoctorId = typeof noteDoctor === 'object' ? noteDoctor?._id?.toString() : noteDoctor?.toString();
                                                                    const isNoteAuthor = noteDoctorId === user?._id;
                                                                    const noteDoctorName = typeof noteDoctor === 'object' ? (noteDoctor?.name || t('Nurse')) : (encounter.consultingPhysician?.name || t('Nurse'));

                                                                    return (
                                                                        <div key={noteId || noteIndex} className="border border-pink-200 rounded-xl shadow-sm overflow-hidden bg-white">
                                                                            {/* Note Header */}
                                                                            <div className="bg-gradient-to-r from-pink-600 to-pink-700 text-white px-4 py-2.5 flex justify-between items-center">
                                                                                <div className="flex items-center gap-3">
                                                                                    <div className="w-7 h-7 rounded-full bg-white text-pink-700 flex items-center justify-center font-bold text-xs">
                                                                                        {noteIndex + 1}
                                                                                    </div>
                                                                                    <div>
                                                                                        <p className="font-semibold text-sm">
                                                                                            {noteDoctorName.toLowerCase().startsWith('nurse') ? noteDoctorName : `${t('Nurse')} ${noteDoctorName}`}
                                                                                        </p>
                                                                                        <p className="text-pink-100 text-xs">
                                                                                            {note.createdAt ? new Date(note.createdAt).toLocaleString(dateLocale) : t('Date N/A')}
                                                                                            {note.updatedAt && note.updatedAt !== note.createdAt && (
                                                                                                <span className="ml-2">({t('updated')} {new Date(note.updatedAt).toLocaleString(dateLocale)})</span>
                                                                                            )}
                                                                                        </p>
                                                                                    </div>
                                                                                </div>
                                                                                {canEdit && isNoteAuthor && (
                                                                                    <button
                                                                                        onClick={() => { setEditingNoteId(noteId); setShowSoapModal(true); }}
                                                                                        className="flex items-center gap-1 bg-white text-pink-700 px-3 py-1 rounded-lg text-xs font-semibold hover:bg-pink-50 transition"
                                                                                    >
                                                                                        <FaEdit /> {t('Edit')}
                                                                                    </button>
                                                                                )}
                                                                            </div>

                                                                            <div className="p-4 space-y-3">
                                                                                {/* ANC Note Display */}
                                                                                {note.noteType === 'anc' && (
                                                                                    <div className="space-y-3">
                                                                                        <div className="bg-pink-50 border border-pink-200 rounded-lg p-3 flex items-center gap-2 text-sm text-pink-800">
                                                                                            <span className="text-lg">🤰</span>
                                                                                            <span><strong>{t('ANC Visit Note')}</strong> — {note.gestation ? `${note.gestation} ${t('Gestation')}` : ''} {note.gravida ? `| ${note.gravida}` : ''}{note.para ? ` ${note.para}` : ''}</span>
                                                                                        </div>
                                                                                        {/* Booking Info Row */}
                                                                                        <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-xs">
                                                                                            {[
                                                                                                { label: 'Visit No.', val: note.ancVisitNumber },
                                                                                                { label: 'Gravida', val: note.gravida },
                                                                                                { label: 'Para', val: note.para },
                                                                                                { label: 'LMP', val: note.lmp },
                                                                                                { label: 'EDD', val: note.edd },
                                                                                                { label: 'Gestation', val: note.gestation },
                                                                                            ].filter(f => f.val).map(f => (
                                                                                                <div key={f.label} className="bg-gray-50 rounded p-2 border">
                                                                                                    <p className="text-gray-500 font-semibold text-[10px]">{t(f.label)}</p>
                                                                                                    <p className="font-bold text-gray-800">{f.val}</p>
                                                                                                </div>
                                                                                            ))}
                                                                                        </div>
                                                                                        {note.ancComplaints && <div className="bg-gray-50 p-2 rounded border-l-4 border-pink-400"><p className="text-[11px] font-bold text-gray-600 mb-0.5">{t('Chief Complaints')}</p><p className="text-sm text-gray-800 whitespace-pre-wrap">{note.ancComplaints}</p></div>}
                                                                                        {note.ancRiskFactors && <div className="bg-red-50 p-2 rounded border-l-4 border-red-400"><p className="text-[11px] font-bold text-red-700 mb-0.5">⚠ {t('Risk Factors')}</p><p className="text-sm text-gray-800 whitespace-pre-wrap">{note.ancRiskFactors}</p></div>}
                                                                                        {/* Vitals Row */}
                                                                                        <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-xs">
                                                                                            {[
                                                                                                { label: 'Weight', val: note.maternalWeight, unit: 'kg' },
                                                                                                { label: 'BP', val: note.maternalBP, unit: 'mmHg' },
                                                                                                { label: 'Pulse', val: note.maternalPulse, unit: 'bpm' },
                                                                                                { label: 'Temp', val: note.maternalTemp, unit: '°C' },
                                                                                                { label: 'Hb', val: note.maternalHb, unit: 'g/dL' },
                                                                                                { label: 'Urinalysis', val: note.urinalysis },
                                                                                            ].filter(f => f.val).map(f => (
                                                                                                <div key={f.label} className="bg-blue-50 rounded p-2 border border-blue-100">
                                                                                                    <p className="text-blue-600 font-semibold text-[10px]">{t(f.label)}</p>
                                                                                                    <p className="font-bold text-gray-800">{f.val} {f.unit || ''}</p>
                                                                                                </div>
                                                                                            ))}
                                                                                        </div>
                                                                                        {/* Obstetric Exam */}
                                                                                        <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-xs">
                                                                                            {[
                                                                                                { label: 'Fundal Height', val: note.fundalHeight },
                                                                                                { label: 'Fetal Lie', val: note.fetalLie },
                                                                                                { label: 'Presentation', val: note.fetalPresentation },
                                                                                                { label: 'Position', val: note.fetalPosition },
                                                                                                { label: 'FHR', val: note.fetalHeartRate, unit: 'bpm' },
                                                                                                { label: 'Engagement', val: note.engagement },
                                                                                                { label: 'Liquor', val: note.liquor },
                                                                                                { label: 'Contractions', val: note.uterineContractions },
                                                                                                { label: 'AFI', val: note.amnioticFluidIndex },
                                                                                            ].filter(f => f.val).map(f => (
                                                                                                <div key={f.label} className="bg-green-50 rounded p-2 border border-green-100">
                                                                                                    <p className="text-green-700 font-semibold text-[10px]">{t(f.label)}</p>
                                                                                                    <p className="font-bold text-gray-800">{f.val} {f.unit || ''}</p>
                                                                                                </div>
                                                                                            ))}
                                                                                        </div>
                                                                                        {/* Prophylaxis */}
                                                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                                                                                            {[
                                                                                                { label: 'Malaria Prophylaxis', val: note.malariaProphylaxis },
                                                                                                { label: 'Tetanus Toxoid', val: note.tetanusToxoid },
                                                                                                { label: 'Iron/Folic Acid', val: note.ironFolate },
                                                                                                { label: 'HIV Status', val: note.hivStatus },
                                                                                                { label: 'Syphilis', val: note.syphilisStatus },
                                                                                                { label: 'Blood Group/Genotype', val: note.bloodGroupGenotype },
                                                                                            ].filter(f => f.val).map(f => (
                                                                                                <div key={f.label} className="bg-purple-50 rounded p-2 border border-purple-100">
                                                                                                    <p className="text-purple-700 font-semibold text-[10px]">{t(f.label)}</p>
                                                                                                    <p className="text-gray-800">{f.val}</p>
                                                                                                </div>
                                                                                            ))}
                                                                                        </div>
                                                                                        {note.assessment && <div className="bg-yellow-50 p-2 rounded border-l-4 border-yellow-400"><p className="text-[11px] font-bold text-yellow-700 mb-0.5">{t('Nurse Assessment')}</p><p className="text-sm whitespace-pre-wrap">{note.assessment}</p></div>}
                                                                                        {note.plan && <div className="bg-yellow-50 p-2 rounded border-l-4 border-orange-400"><p className="text-[11px] font-bold text-orange-700 mb-0.5">{t('Nursing Plan')}</p><p className="text-sm whitespace-pre-wrap">{note.plan}</p></div>}
                                                                                        {note.ancCounselling && <div className="bg-teal-50 p-2 rounded border-l-4 border-teal-400"><p className="text-[11px] font-bold text-teal-700 mb-0.5">{t('Counselling Given')}</p><p className="text-sm whitespace-pre-wrap">{note.ancCounselling}</p></div>}
                                                                                        {note.ancReferral && <div className="bg-red-50 p-2 rounded border-l-4 border-red-400"><p className="text-[11px] font-bold text-red-700 mb-0.5">{t('Referral')}</p><p className="text-sm whitespace-pre-wrap">{note.ancReferral}</p></div>}
                                                                                        {note.nextAppointment && <div className="bg-green-50 p-2 rounded border-l-4 border-green-400"><p className="text-[11px] font-bold text-green-700 mb-0.5">{t('Next Appointment')}</p><p className="text-sm font-bold">{note.nextAppointment}</p></div>}
                                                                                    </div>
                                                                                )}
                                                                            </div>
                                                                        </div>
                                                                    );
                                                                })}
                                                            </div>
                                                        </div>
                                                    );
                                                })()}
                                            </div>
                                        )}

                                        {/* SOAP Notes Tab */}
                                        {activeTab === 'soap' && (
                                            <div className="space-y-4">
                                                <div className="flex justify-between items-center">
                                                    <h3 className="text-xl font-bold flex items-center gap-2">
                                                        {(encounter.type === 'ANC Visit' || encounter.encounterType === 'ANC Visit') ? (
                                                            <><span>🤰</span>{t('ANC Documentation')}</>
                                                        ) : t('Clinical Documentation')}
                                                    </h3>
                                                    {canEdit && (
                                                        <div className="flex items-center gap-2">
                                                            <button
                                                                onClick={() => {
                                                                    setEditingTaskId(null);
                                                                    setOrderType('');
                                                                    setCustomOrderTask('');
                                                                    setExpectedDischargeDate('');
                                                                    setOrderInstructions('');
                                                                    setShowOrderTaskModal(true);
                                                                }}
                                                                className="px-4 py-2 rounded flex items-center gap-2 bg-blue-600 text-white hover:bg-blue-700 font-semibold shadow-sm text-sm"
                                                            >
                                                                <FaClipboardList /> {t('Order Task')}
                                                            </button>
                                                            <button
                                                                onClick={() => { setEditingNoteId(null); setShowSoapModal(true); }}
                                                                className={(encounter.type === 'ANC Visit' || encounter.encounterType === 'ANC Visit')
                                                                    ? "px-4 py-2 rounded flex items-center gap-2 bg-pink-600 text-white hover:bg-pink-700 text-sm font-semibold shadow-sm"
                                                                    : (encounter.type === 'Ophthalmology Visit' || encounter.encounterType === 'Ophthalmology Visit')
                                                                    ? "px-4 py-2 rounded flex items-center gap-2 bg-teal-600 text-white hover:bg-teal-700 text-sm font-semibold shadow-sm"
                                                                    : "px-4 py-2 rounded flex items-center gap-2 bg-green-600 text-white hover:bg-green-700 text-sm font-semibold shadow-sm"}
                                                            >
                                                                <FaPlus /> {(encounter.type === 'ANC Visit' || encounter.encounterType === 'ANC Visit') ? `🤰 ${t('Add ANC Note')}` : (encounter.type === 'Ophthalmology Visit' || encounter.encounterType === 'Ophthalmology Visit') ? `👁️ ${t('Add Eye Clinical Note')}` : t('Add Clinical Note')}
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>

                                                {/* List of clinical notes */}
                                                {(() => {
                                                    const allNotes = encounter.clinicalNotes && encounter.clinicalNotes.length > 0
                                                        ? encounter.clinicalNotes.filter(n => {
                                                            const role = n.doctor?.role;
                                                            const name = typeof n.doctor === 'object' ? n.doctor?.name : '';
                                                            const isNurse = (role && role.toLowerCase() === 'nurse') || (name && name.toLowerCase().startsWith('nurse'));
                                                            return !isNurse;
                                                        })
                                                        : [];
                                                    if (allNotes.length === 0) {
                                                        return (
                                                            <p className="text-gray-500">{t('No doctor clinical notes recorded yet. Click "Add Clinical Note" to begin documentation.')}</p>
                                                        );
                                                    }
                                                    return (
                                                        <div className="space-y-6">
                                                            {allNotes.map((note, noteIndex) => {
                                                                const noteId = note._id?.toString();
                                                                const noteDoctor = note.doctor;
                                                                const noteDoctorId = typeof noteDoctor === 'object' ? noteDoctor?._id?.toString() : noteDoctor?.toString();
                                                                const isNoteAuthor = noteDoctorId === user?._id;
                                                                const noteDoctorName = typeof noteDoctor === 'object' ? (noteDoctor?.name || t('Unknown')) : (encounter.consultingPhysician?.name || t('Unknown'));

                                                                return (
                                                                    <div key={noteId || noteIndex} className="border rounded-xl shadow-sm overflow-hidden">
                                                                        {/* Note Header */}
                                                                        <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-5 py-3 flex justify-between items-center">
                                                                            <div className="flex items-center gap-3">
                                                                                <div className="w-8 h-8 rounded-full bg-white text-blue-700 flex items-center justify-center font-bold text-sm">
                                                                                    {noteIndex + 1}
                                                                                </div>
                                                                                <div>
                                                                                    <p className="font-semibold text-sm">
                                                                                        {noteDoctorName.toLowerCase().startsWith('dr.') || noteDoctorName.toLowerCase().startsWith('nurse') ? noteDoctorName : `${t('Dr.')} ${noteDoctorName}`}
                                                                                    </p>
                                                                                    <p className="text-blue-200 text-xs">
                                                                                        {note.createdAt ? new Date(note.createdAt).toLocaleString(dateLocale) : t('Date N/A')}
                                                                                        {note.updatedAt && note.updatedAt !== note.createdAt && (
                                                                                            <span className="ml-2">({t('updated')} {new Date(note.updatedAt).toLocaleString(dateLocale)})</span>
                                                                                        )}
                                                                                    </p>
                                                                                </div>
                                                                            </div>
                                                                            {canEdit && isNoteAuthor && (
                                                                                <button
                                                                                    onClick={() => { setEditingNoteId(noteId); setShowSoapModal(true); }}
                                                                                    className="flex items-center gap-1 bg-white text-blue-700 px-3 py-1 rounded-lg text-sm font-semibold hover:bg-blue-50 transition"
                                                                                >
                                                                                    <FaEdit /> {t('Edit')}
                                                                                </button>
                                                                            )}
                                                                        </div>

                                                                        <div className="bg-white p-4 space-y-3">
                                                                            {/* ANC Note Display */}
                                                                            {note.noteType === 'anc' && (
                                                                                <div className="space-y-3">
                                                                                    <div className="bg-pink-50 border border-pink-200 rounded-lg p-3 flex items-center gap-2 text-sm text-pink-800">
                                                                                        <span className="text-lg">🤰</span>
                                                                                        <span><strong>{t('ANC Visit Note')}</strong> — {note.gestation ? `${note.gestation} ${t('Gestation')}` : ''} {note.gravida ? `| ${note.gravida}` : ''}{note.para ? `${note.para}` : ''}</span>
                                                                                    </div>
                                                                                    {/* Booking Info Row */}
                                                                                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-xs">
                                                                                        {[
                                                                                            { label: 'Visit No.', val: note.ancVisitNumber },
                                                                                            { label: 'Gravida', val: note.gravida },
                                                                                            { label: 'Para', val: note.para },
                                                                                            { label: 'LMP', val: note.lmp },
                                                                                            { label: 'EDD', val: note.edd },
                                                                                            { label: 'Gestation', val: note.gestation },
                                                                                        ].filter(f => f.val).map(f => (
                                                                                            <div key={f.label} className="bg-gray-50 rounded p-2 border">
                                                                                                <p className="text-gray-500 font-semibold text-[10px]">{t(f.label)}</p>
                                                                                                <p className="font-bold text-gray-800">{f.val}</p>
                                                                                            </div>
                                                                                        ))}
                                                                                    </div>
                                                                                    {note.ancComplaints && <div className="bg-gray-50 p-2 rounded border-l-4 border-pink-400"><p className="text-[11px] font-bold text-gray-600 mb-0.5">{t('Chief Complaints')}</p><p className="text-sm text-gray-800 whitespace-pre-wrap">{note.ancComplaints}</p></div>}
                                                                                    {note.ancRiskFactors && <div className="bg-red-50 p-2 rounded border-l-4 border-red-400"><p className="text-[11px] font-bold text-red-700 mb-0.5">⚠ {t('Risk Factors')}</p><p className="text-sm text-gray-800 whitespace-pre-wrap">{note.ancRiskFactors}</p></div>}
                                                                                    {/* Vitals Row */}
                                                                                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-xs">
                                                                                        {[
                                                                                            { label: 'Weight', val: note.maternalWeight, unit: 'kg' },
                                                                                            { label: 'BP', val: note.maternalBP, unit: 'mmHg' },
                                                                                            { label: 'Pulse', val: note.maternalPulse, unit: 'bpm' },
                                                                                            { label: 'Temp', val: note.maternalTemp, unit: '°C' },
                                                                                            { label: 'Hb', val: note.maternalHb, unit: 'g/dL' },
                                                                                            { label: 'Urinalysis', val: note.urinalysis },
                                                                                        ].filter(f => f.val).map(f => (
                                                                                            <div key={f.label} className="bg-blue-50 rounded p-2 border border-blue-100">
                                                                                                <p className="text-blue-600 font-semibold text-[10px]">{t(f.label)}</p>
                                                                                                <p className="font-bold text-gray-800">{f.val} {f.unit || ''}</p>
                                                                                            </div>
                                                                                        ))}
                                                                                    </div>
                                                                                    {/* Obstetric Exam */}
                                                                                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-xs">
                                                                                        {[
                                                                                            { label: 'Fundal Height', val: note.fundalHeight },
                                                                                            { label: 'Fetal Lie', val: note.fetalLie },
                                                                                            { label: 'Presentation', val: note.fetalPresentation },
                                                                                            { label: 'Position', val: note.fetalPosition },
                                                                                            { label: 'FHR', val: note.fetalHeartRate, unit: 'bpm' },
                                                                                            { label: 'Engagement', val: note.engagement },
                                                                                            { label: 'Liquor', val: note.liquor },
                                                                                            { label: 'Contractions', val: note.uterineContractions },
                                                                                            { label: 'AFI', val: note.amnioticFluidIndex },
                                                                                        ].filter(f => f.val).map(f => (
                                                                                            <div key={f.label} className="bg-green-50 rounded p-2 border border-green-100">
                                                                                                <p className="text-green-700 font-semibold text-[10px]">{t(f.label)}</p>
                                                                                                <p className="font-bold text-gray-800">{f.val} {f.unit || ''}</p>
                                                                                            </div>
                                                                                        ))}
                                                                                    </div>
                                                                                    {/* Prophylaxis */}
                                                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                                                                                        {[
                                                                                            { label: 'Malaria Prophylaxis', val: note.malariaProphylaxis },
                                                                                            { label: 'Tetanus Toxoid', val: note.tetanusToxoid },
                                                                                            { label: 'Iron/Folic Acid', val: note.ironFolate },
                                                                                            { label: 'HIV Status', val: note.hivStatus },
                                                                                            { label: 'Syphilis', val: note.syphilisStatus },
                                                                                            { label: 'Blood Group/Genotype', val: note.bloodGroupGenotype },
                                                                                        ].filter(f => f.val).map(f => (
                                                                                            <div key={f.label} className="bg-purple-50 rounded p-2 border border-purple-100">
                                                                                                <p className="text-purple-700 font-semibold text-[10px]">{t(f.label)}</p>
                                                                                                <p className="text-gray-800">{f.val}</p>
                                                                                            </div>
                                                                                        ))}
                                                                                    </div>
                                                                                    {note.assessment && <div className="bg-yellow-50 p-2 rounded border-l-4 border-yellow-400"><p className="text-[11px] font-bold text-yellow-700 mb-0.5">{t('Assessment')}</p><p className="text-sm whitespace-pre-wrap">{note.assessment}</p></div>}
                                                                                    {note.plan && <div className="bg-yellow-50 p-2 rounded border-l-4 border-orange-400"><p className="text-[11px] font-bold text-orange-700 mb-0.5">{t('Plan')}</p><p className="text-sm whitespace-pre-wrap">{note.plan}</p></div>}
                                                                                    {note.ancCounselling && <div className="bg-teal-50 p-2 rounded border-l-4 border-teal-400"><p className="text-[11px] font-bold text-teal-700 mb-0.5">{t('Counselling Given')}</p><p className="text-sm whitespace-pre-wrap">{note.ancCounselling}</p></div>}
                                                                                    {note.ancReferral && <div className="bg-red-50 p-2 rounded border-l-4 border-red-400"><p className="text-[11px] font-bold text-red-700 mb-0.5">{t('Referral')}</p><p className="text-sm whitespace-pre-wrap">{note.ancReferral}</p></div>}
                                                                                    {note.nextAppointment && <div className="bg-green-50 p-2 rounded border-l-4 border-green-400"><p className="text-[11px] font-bold text-green-700 mb-0.5">{t('Next Appointment')}</p><p className="text-sm font-bold">{note.nextAppointment}</p></div>}
                                                                                </div>
                                                                            )}

                                                                            {/* Standard Clinical Note Display */}
                                                                            {note.noteType !== 'anc' && (note.presentingComplaints || note.historyOfPresentingComplaint ||
                                                                                note.systemReview || note.pastMedicalSurgicalHistory ||
                                                                                note.socialFamilyHistory || note.drugsHistory ||
                                                                                note.functionalCognitiveStatus || note.menstruationGynecologicalObstetricsHistory ||
                                                                                note.pregnancyHistory || note.immunization ||
                                                                                note.nutritional || note.developmentalMilestones) && (
                                                                                    <div className="border rounded-lg overflow-hidden">
                                                                                        <button
                                                                                            onClick={() => setExpandedSections(prev => ({ ...prev, [`history_${noteId}`]: !prev[`history_${noteId}`] }))}
                                                                                            className="w-full bg-gradient-to-r from-gray-100 to-gray-50 hover:from-gray-200 hover:to-gray-100 p-3 flex justify-between items-center transition-colors"
                                                                                        >
                                                                                            <h4 className="text-base font-bold text-gray-800 flex items-center gap-2">
                                                                                                <FaNotesMedical className="text-blue-600" /> {t('Clinical History')}
                                                                                            </h4>
                                                                                            {expandedSections[`history_${noteId}`] ? <FaChevronUp className="text-gray-600" /> : <FaChevronDown className="text-gray-600" />}
                                                                                        </button>
                                                                                        {expandedSections[`history_${noteId}`] && (
                                                                                            <div className="p-4 space-y-3 bg-white">
                                                                                                {note.presentingComplaints && (
                                                                                                    <div className="bg-gray-50 p-3 rounded border-l-4 border-gray-400">
                                                                                                        <p className="font-semibold text-gray-700 mb-1 text-sm">{t('01. Presenting Complaints')}</p>
                                                                                                        <p className="text-gray-800 whitespace-pre-wrap text-sm">{note.presentingComplaints}</p>
                                                                                                    </div>
                                                                                                )}
                                                                                                {note.historyOfPresentingComplaint && (
                                                                                                    <div className="bg-gray-50 p-3 rounded border-l-4 border-gray-400">
                                                                                                        <p className="font-semibold text-gray-700 mb-1 text-sm">{t('02. History of Presenting Complaint')}</p>
                                                                                                        <p className="text-gray-800 whitespace-pre-wrap text-sm">{note.historyOfPresentingComplaint}</p>
                                                                                                    </div>
                                                                                                )}
                                                                                                {note.systemReview && (
                                                                                                    <div className="bg-gray-50 p-3 rounded border-l-4 border-gray-400">
                                                                                                        <p className="font-semibold text-gray-700 mb-1 text-sm">{t('03. System Review')}</p>
                                                                                                        <p className="text-gray-800 whitespace-pre-wrap text-sm">{note.systemReview}</p>
                                                                                                    </div>
                                                                                                )}
                                                                                                {note.pastMedicalSurgicalHistory && (
                                                                                                    <div className="bg-gray-50 p-3 rounded border-l-4 border-gray-400">
                                                                                                        <p className="font-semibold text-gray-700 mb-1 text-sm">{t('04. Past Medical / Surgical History')}</p>
                                                                                                        <p className="text-gray-800 whitespace-pre-wrap text-sm">{note.pastMedicalSurgicalHistory}</p>
                                                                                                    </div>
                                                                                                )}
                                                                                                {note.socialFamilyHistory && (
                                                                                                    <div className="bg-gray-50 p-3 rounded border-l-4 border-gray-400">
                                                                                                        <p className="font-semibold text-gray-700 mb-1 text-sm">{t('05. Social and Family History')}</p>
                                                                                                        <p className="text-gray-800 whitespace-pre-wrap text-sm">{note.socialFamilyHistory}</p>
                                                                                                    </div>
                                                                                                )}
                                                                                                {note.drugsHistory && (
                                                                                                    <div className="bg-gray-50 p-3 rounded border-l-4 border-gray-400">
                                                                                                        <p className="font-semibold text-gray-700 mb-1 text-sm">{t('06. Drugs History')}</p>
                                                                                                        <p className="text-gray-800 whitespace-pre-wrap text-sm">{note.drugsHistory}</p>
                                                                                                    </div>
                                                                                                )}
                                                                                                {note.functionalCognitiveStatus && (
                                                                                                    <div className="bg-gray-50 p-3 rounded border-l-4 border-gray-400">
                                                                                                        <p className="font-semibold text-gray-700 mb-1 text-sm">{t('07. Functional Cognitive Status')}</p>
                                                                                                        <p className="text-gray-800 whitespace-pre-wrap text-sm">{note.functionalCognitiveStatus}</p>
                                                                                                    </div>
                                                                                                )}
                                                                                                {note.menstruationGynecologicalObstetricsHistory && (
                                                                                                    <div className="bg-gray-50 p-3 rounded border-l-4 border-gray-400">
                                                                                                        <p className="font-semibold text-gray-700 mb-1 text-sm">{t('08. Menstruation / Gyn / Obstetrics History')}</p>
                                                                                                        <p className="text-gray-800 whitespace-pre-wrap text-sm">{note.menstruationGynecologicalObstetricsHistory}</p>
                                                                                                    </div>
                                                                                                )}
                                                                                                {note.pregnancyHistory && (
                                                                                                    <div className="bg-gray-50 p-3 rounded border-l-4 border-gray-400">
                                                                                                        <p className="font-semibold text-gray-700 mb-1 text-sm">{t('09. Pregnancy History')}</p>
                                                                                                        <p className="text-gray-800 whitespace-pre-wrap text-sm">{note.pregnancyHistory}</p>
                                                                                                    </div>
                                                                                                )}
                                                                                                {note.immunization && (
                                                                                                    <div className="bg-gray-50 p-3 rounded border-l-4 border-gray-400">
                                                                                                        <p className="font-semibold text-gray-700 mb-1 text-sm">{t('10. Immunization')}</p>
                                                                                                        <p className="text-gray-800 whitespace-pre-wrap text-sm">{note.immunization}</p>
                                                                                                    </div>
                                                                                                )}
                                                                                                {note.nutritional && (
                                                                                                    <div className="bg-gray-50 p-3 rounded border-l-4 border-gray-400">
                                                                                                        <p className="font-semibold text-gray-700 mb-1 text-sm">{t('11. Nutritional')}</p>
                                                                                                        <p className="text-gray-800 whitespace-pre-wrap text-sm">{note.nutritional}</p>
                                                                                                    </div>
                                                                                                )}
                                                                                                {note.developmentalMilestones && (
                                                                                                    <div className="bg-gray-50 p-3 rounded border-l-4 border-gray-400">
                                                                                                        <p className="font-semibold text-gray-700 mb-1 text-sm">{t('12. Developmental Milestones')}</p>
                                                                                                        <p className="text-gray-800 whitespace-pre-wrap text-sm">{note.developmentalMilestones}</p>
                                                                                                    </div>
                                                                                                )}
                                                                                            </div>
                                                                                        )}
                                                                                    </div>
                                                                                )}

                                                                            {/* Examination Section: Eye Examination for Ophthalmology notes/visits, or Physical Examination for Standard notes */}
                                                                            {(note.noteType === 'ophthalmology' || (encounter && (encounter.type === 'Ophthalmology Visit' || encounter.encounterType === 'Ophthalmology Visit') && note.noteType !== 'anc') || Boolean(note.vaDistanceUnaidedOD || note.vaDistanceUnaidedOS || note.iopOD || note.iopOS || note.corneaOD || note.corneaOS || note.opticDiscOD || note.opticDiscOS || note.lensOD || note.lensOS)) ? (
                                                                                /* Eye Examination - Collapsible */
                                                                                (note.vaDistanceUnaidedOD || note.vaDistanceUnaidedOS || note.iopOD || note.iopOS || note.corneaOD || note.corneaOS || note.opticDiscOD || note.opticDiscOS || note.lensOD || note.lensOS || note.adnexaOD || note.adnexaOS || note.conjunctivaScleraOD || note.conjunctivaScleraOS || note.anteriorChamberOD || note.anteriorChamberOS || note.irisPupilOD || note.irisPupilOS || note.vitreousOD || note.vitreousOS || note.maculaOD || note.maculaOS || note.retinaVesselsOD || note.retinaVesselsOS || note.retinaBackgroundOD || note.retinaBackgroundOS || note.ocularMotility || note.gonioscopySpecialOD || note.gonioscopySpecialOS || note.ocularHistoryNotes || note.generalPhysicalExam || note.generalAppearance) && (
                                                                                    <div className="border border-teal-200 rounded-lg overflow-hidden shadow-sm">
                                                                                        <button
                                                                                            onClick={() => setExpandedSections(prev => ({ ...prev, [`eyeEx_${noteId}`]: !prev[`eyeEx_${noteId}`] }))}
                                                                                            className="w-full bg-gradient-to-r from-teal-700 to-emerald-700 hover:from-teal-800 hover:to-emerald-800 text-white p-3 flex justify-between items-center transition-colors"
                                                                                        >
                                                                                            <h4 className="text-base font-bold flex items-center gap-2">
                                                                                                <FaEye className="text-teal-200" /> {t('Eye Examination (Ophthalmic Assessment)')}
                                                                                            </h4>
                                                                                            {expandedSections[`eyeEx_${noteId}`] !== false ? <FaChevronUp className="text-white" /> : <FaChevronDown className="text-white" />}
                                                                                        </button>
                                                                                        {expandedSections[`eyeEx_${noteId}`] !== false && (
                                                                                            <div className="p-4 space-y-4 bg-white">
                                                                                                {/* 1. Visual Acuity & Refraction Table */}
                                                                                                {(note.vaDistanceUnaidedOD || note.vaDistanceUnaidedOS || note.vaDistancePinholeOD || note.vaDistancePinholeOS || note.vaDistanceAidedOD || note.vaDistanceAidedOS || note.vaNearOD || note.vaNearOS || note.refractionOD || note.refractionOS) && (
                                                                                                    <div className="bg-slate-50 border rounded-lg p-3">
                                                                                                        <p className="font-bold text-teal-800 mb-2 text-sm flex items-center gap-1">
                                                                                                            <FaEye /> {t('1. Visual Acuity & Refraction')}
                                                                                                        </p>
                                                                                                        <div className="overflow-x-auto">
                                                                                                            <table className="w-full text-xs text-left border-collapse bg-white rounded border">
                                                                                                                <thead>
                                                                                                                    <tr className="bg-slate-100 border-b text-gray-700">
                                                                                                                        <th className="p-2 font-semibold">{t('Test Parameter')}</th>
                                                                                                                        <th className="p-2 font-bold text-blue-700 bg-blue-50/50">{t('Right Eye (OD)')}</th>
                                                                                                                        <th className="p-2 font-bold text-emerald-700 bg-emerald-50/50">{t('Left Eye (OS)')}</th>
                                                                                                                    </tr>
                                                                                                                </thead>
                                                                                                                <tbody className="divide-y text-gray-800">
                                                                                                                    {(note.vaDistanceUnaidedOD || note.vaDistanceUnaidedOS) && (
                                                                                                                        <tr>
                                                                                                                            <td className="p-2 font-medium text-gray-600">{t('Distance VA (Unaided)')}</td>
                                                                                                                            <td className="p-2 font-bold text-blue-900 bg-blue-50/20">{note.vaDistanceUnaidedOD || '—'}</td>
                                                                                                                            <td className="p-2 font-bold text-emerald-900 bg-emerald-50/20">{note.vaDistanceUnaidedOS || '—'}</td>
                                                                                                                        </tr>
                                                                                                                    )}
                                                                                                                    {(note.vaDistancePinholeOD || note.vaDistancePinholeOS) && (
                                                                                                                        <tr>
                                                                                                                            <td className="p-2 font-medium text-gray-600">{t('Pinhole VA (PH)')}</td>
                                                                                                                            <td className="p-2 bg-blue-50/20">{note.vaDistancePinholeOD || '—'}</td>
                                                                                                                            <td className="p-2 bg-emerald-50/20">{note.vaDistancePinholeOS || '—'}</td>
                                                                                                                        </tr>
                                                                                                                    )}
                                                                                                                    {(note.vaDistanceAidedOD || note.vaDistanceAidedOS) && (
                                                                                                                        <tr>
                                                                                                                            <td className="p-2 font-medium text-gray-600">{t('Aided / BCVA')}</td>
                                                                                                                            <td className="p-2 bg-blue-50/20">{note.vaDistanceAidedOD || '—'}</td>
                                                                                                                            <td className="p-2 bg-emerald-50/20">{note.vaDistanceAidedOS || '—'}</td>
                                                                                                                        </tr>
                                                                                                                    )}
                                                                                                                    {(note.vaNearOD || note.vaNearOS) && (
                                                                                                                        <tr>
                                                                                                                            <td className="p-2 font-medium text-gray-600">{t('Near Vision')}</td>
                                                                                                                            <td className="p-2 bg-blue-50/20">{note.vaNearOD || '—'}</td>
                                                                                                                            <td className="p-2 bg-emerald-50/20">{note.vaNearOS || '—'}</td>
                                                                                                                        </tr>
                                                                                                                    )}
                                                                                                                    {(note.refractionOD || note.refractionOS) && (
                                                                                                                        <tr>
                                                                                                                            <td className="p-2 font-medium text-gray-600">{t('Refraction')}</td>
                                                                                                                            <td className="p-2 font-mono text-xs bg-blue-50/20">{note.refractionOD || '—'}</td>
                                                                                                                            <td className="p-2 font-mono text-xs bg-emerald-50/20">{note.refractionOS || '—'}</td>
                                                                                                                        </tr>
                                                                                                                    )}
                                                                                                                </tbody>
                                                                                                            </table>
                                                                                                        </div>
                                                                                                    </div>
                                                                                                )}

                                                                                                {/* 2. Intraocular Pressure (IOP) */}
                                                                                                {(note.iopOD || note.iopOS || note.iopMethod) && (
                                                                                                    <div className="bg-teal-50/60 border border-teal-200 rounded-lg p-3">
                                                                                                        <p className="font-bold text-teal-800 mb-2 text-sm flex items-center justify-between">
                                                                                                            <span>🩺 {t('2. Intraocular Pressure (Tonometry)')}</span>
                                                                                                            {note.iopMethod && <span className="text-xs font-normal text-teal-700 bg-teal-100 px-2 py-0.5 rounded">{t(note.iopMethod)} {note.iopTime ? `@ ${note.iopTime}` : ''}</span>}
                                                                                                        </p>
                                                                                                        <div className="grid grid-cols-2 gap-3 text-sm">
                                                                                                            <div className="bg-white p-2.5 rounded border border-blue-200 text-center">
                                                                                                                <span className="text-xs text-blue-600 font-bold block uppercase">{t('Right Eye (OD)')}</span>
                                                                                                                <span className="text-xl font-black text-gray-800">{note.iopOD ? `${note.iopOD} mmHg` : '—'}</span>
                                                                                                            </div>
                                                                                                            <div className="bg-white p-2.5 rounded border border-emerald-200 text-center">
                                                                                                                <span className="text-xs text-emerald-600 font-bold block uppercase">{t('Left Eye (OS)')}</span>
                                                                                                                <span className="text-xl font-black text-gray-800">{note.iopOS ? `${note.iopOS} mmHg` : '—'}</span>
                                                                                                            </div>
                                                                                                        </div>
                                                                                                    </div>
                                                                                                )}

                                                                                                {/* 3. Anterior Segment Findings */}
                                                                                                {(note.adnexaOD || note.adnexaOS || note.conjunctivaScleraOD || note.conjunctivaScleraOS || note.corneaOD || note.corneaOS || note.anteriorChamberOD || note.anteriorChamberOS || note.irisPupilOD || note.irisPupilOS || note.lensOD || note.lensOS) && (
                                                                                                    <div className="border rounded-lg p-3 bg-white">
                                                                                                        <p className="font-bold text-teal-800 mb-2 text-sm">🔬 {t('3. Anterior Segment (Slit Lamp Biomicroscopy)')}</p>
                                                                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                                                                            {/* OD */}
                                                                                                            <div className="bg-blue-50/40 border border-blue-200 rounded p-3 space-y-2 text-xs">
                                                                                                                <p className="font-bold text-blue-800 border-b pb-1 text-sm">{t('Right Eye (OD)')}</p>
                                                                                                                {note.adnexaOD && <div><span className="font-semibold text-gray-600">{t('Adnexa/Lids')}: </span><span>{note.adnexaOD}</span></div>}
                                                                                                                {note.conjunctivaScleraOD && <div><span className="font-semibold text-gray-600">{t('Conjunctiva/Sclera')}: </span><span>{note.conjunctivaScleraOD}</span></div>}
                                                                                                                {note.corneaOD && <div><span className="font-semibold text-gray-600">{t('Cornea')}: </span><span>{note.corneaOD}</span></div>}
                                                                                                                {note.anteriorChamberOD && <div><span className="font-semibold text-gray-600">{t('Anterior Chamber')}: </span><span>{note.anteriorChamberOD}</span></div>}
                                                                                                                {note.irisPupilOD && <div><span className="font-semibold text-gray-600">{t('Iris & Pupil')}: </span><span>{note.irisPupilOD}</span></div>}
                                                                                                                {note.lensOD && <div><span className="font-semibold text-gray-600">{t('Lens')}: </span><span>{note.lensOD}</span></div>}
                                                                                                            </div>
                                                                                                            {/* OS */}
                                                                                                            <div className="bg-emerald-50/40 border border-emerald-200 rounded p-3 space-y-2 text-xs">
                                                                                                                <p className="font-bold text-emerald-800 border-b pb-1 text-sm">{t('Left Eye (OS)')}</p>
                                                                                                                {note.adnexaOS && <div><span className="font-semibold text-gray-600">{t('Adnexa/Lids')}: </span><span>{note.adnexaOS}</span></div>}
                                                                                                                {note.conjunctivaScleraOS && <div><span className="font-semibold text-gray-600">{t('Conjunctiva/Sclera')}: </span><span>{note.conjunctivaScleraOS}</span></div>}
                                                                                                                {note.corneaOS && <div><span className="font-semibold text-gray-600">{t('Cornea')}: </span><span>{note.corneaOS}</span></div>}
                                                                                                                {note.anteriorChamberOS && <div><span className="font-semibold text-gray-600">{t('Anterior Chamber')}: </span><span>{note.anteriorChamberOS}</span></div>}
                                                                                                                {note.irisPupilOS && <div><span className="font-semibold text-gray-600">{t('Iris & Pupil')}: </span><span>{note.irisPupilOS}</span></div>}
                                                                                                                {note.lensOS && <div><span className="font-semibold text-gray-600">{t('Lens')}: </span><span>{note.lensOS}</span></div>}
                                                                                                            </div>
                                                                                                        </div>
                                                                                                    </div>
                                                                                                )}

                                                                                                {/* 4. Posterior Segment / Funduscopy */}
                                                                                                {(note.dilatingDrops || note.opticDiscOD || note.opticDiscOS || note.maculaOD || note.maculaOS || note.retinaVesselsOD || note.retinaVesselsOS || note.retinaBackgroundOD || note.retinaBackgroundOS || note.vitreousOD || note.vitreousOS) && (
                                                                                                    <div className="border rounded-lg p-3 bg-white">
                                                                                                        <p className="font-bold text-teal-800 mb-2 text-sm flex items-center justify-between">
                                                                                                            <span>👁️ {t('4. Posterior Segment / Fundus Examination')}</span>
                                                                                                            {note.dilatingDrops && <span className="text-xs font-normal text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">{t('Drops')}: {note.dilatingDrops}</span>}
                                                                                                        </p>
                                                                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                                                                            {/* OD */}
                                                                                                            <div className="bg-blue-50/40 border border-blue-200 rounded p-3 space-y-2 text-xs">
                                                                                                                <p className="font-bold text-blue-800 border-b pb-1 text-sm">{t('Right Eye (OD)')}</p>
                                                                                                                {note.opticDiscOD && <div><span className="font-semibold text-gray-600">{t('Optic Disc / CDR')}: </span><span>{note.opticDiscOD}</span></div>}
                                                                                                                {note.maculaOD && <div><span className="font-semibold text-gray-600">{t('Macula & Fovea')}: </span><span>{note.maculaOD}</span></div>}
                                                                                                                {note.retinaVesselsOD && <div><span className="font-semibold text-gray-600">{t('Retinal Vessels')}: </span><span>{note.retinaVesselsOD}</span></div>}
                                                                                                                {note.retinaBackgroundOD && <div><span className="font-semibold text-gray-600">{t('Retinal Periphery')}: </span><span>{note.retinaBackgroundOD}</span></div>}
                                                                                                                {note.vitreousOD && <div><span className="font-semibold text-gray-600">{t('Vitreous')}: </span><span>{note.vitreousOD}</span></div>}
                                                                                                            </div>
                                                                                                            {/* OS */}
                                                                                                            <div className="bg-emerald-50/40 border border-emerald-200 rounded p-3 space-y-2 text-xs">
                                                                                                                <p className="font-bold text-emerald-800 border-b pb-1 text-sm">{t('Left Eye (OS)')}</p>
                                                                                                                {note.opticDiscOS && <div><span className="font-semibold text-gray-600">{t('Optic Disc / CDR')}: </span><span>{note.opticDiscOS}</span></div>}
                                                                                                                {note.maculaOS && <div><span className="font-semibold text-gray-600">{t('Macula & Fovea')}: </span><span>{note.maculaOS}</span></div>}
                                                                                                                {note.retinaVesselsOS && <div><span className="font-semibold text-gray-600">{t('Retinal Vessels')}: </span><span>{note.retinaVesselsOS}</span></div>}
                                                                                                                {note.retinaBackgroundOS && <div><span className="font-semibold text-gray-600">{t('Retinal Periphery')}: </span><span>{note.retinaBackgroundOS}</span></div>}
                                                                                                                {note.vitreousOS && <div><span className="font-semibold text-gray-600">{t('Vitreous')}: </span><span>{note.vitreousOS}</span></div>}
                                                                                                            </div>
                                                                                                        </div>
                                                                                                    </div>
                                                                                                )}

                                                                                                {/* 5. Motility, Gonioscopy, Special & Systemic */}
                                                                                                {(note.ocularMotility || note.gonioscopySpecialOD || note.gonioscopySpecialOS || note.ocularHistoryNotes || note.generalPhysicalExam || note.generalAppearance) && (
                                                                                                    <div className="bg-slate-50 border rounded-lg p-3 space-y-2 text-xs">
                                                                                                        <p className="font-bold text-teal-800 text-sm">⚙️ {t('5. Motility, Special Investigations & Systemic')}</p>
                                                                                                        {note.ocularMotility && <div><span className="font-semibold text-gray-700">{t('Ocular Motility & Alignment')}: </span><span className="text-gray-900">{note.ocularMotility}</span></div>}
                                                                                                        {(note.gonioscopySpecialOD || note.gonioscopySpecialOS) && (
                                                                                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                                                                                                                {note.gonioscopySpecialOD && <div><span className="font-semibold text-blue-700">{t('OD Gonioscopy/Special')}: </span><span className="text-gray-800">{note.gonioscopySpecialOD}</span></div>}
                                                                                                                {note.gonioscopySpecialOS && <div><span className="font-semibold text-emerald-700">{t('OS Gonioscopy/Special')}: </span><span className="text-gray-800">{note.gonioscopySpecialOS}</span></div>}
                                                                                                            </div>
                                                                                                        )}
                                                                                                        {note.ocularHistoryNotes && <div className="pt-1"><span className="font-semibold text-amber-800">{t('Past Ocular History / TEM')}: </span><span className="text-gray-800">{note.ocularHistoryNotes}</span></div>}
                                                                                                        {(note.generalPhysicalExam || note.generalAppearance) && (
                                                                                                            <div className="pt-1 border-t mt-1"><span className="font-semibold text-gray-700">{t('General Appearance & Systemic Findings')}: </span><span className="text-gray-800">{note.generalPhysicalExam || note.generalAppearance}</span></div>
                                                                                                        )}
                                                                                                    </div>
                                                                                                )}
                                                                                            </div>
                                                                                        )}
                                                                                    </div>
                                                                                )
                                                                            ) : (
                                                                                /* Physical Examination - Collapsible for Standard Encounters */
                                                                                (note.generalAppearance || note.heent || note.neck || note.cvs || note.resp || note.abd || note.neuro || note.msk || note.skin) && (
                                                                                    <div className="border rounded-lg overflow-hidden">
                                                                                        <button
                                                                                            onClick={() => setExpandedSections(prev => ({ ...prev, [`physEx_${noteId}`]: !prev[`physEx_${noteId}`] }))}
                                                                                            className="w-full bg-gradient-to-r from-teal-100 to-teal-50 hover:from-teal-200 hover:to-teal-100 p-3 flex justify-between items-center transition-colors"
                                                                                        >
                                                                                            <h4 className="text-base font-bold text-gray-800 flex items-center gap-2">
                                                                                                <FaHeartbeat className="text-teal-600" /> {t('Physical Examination')}
                                                                                            </h4>
                                                                                            {expandedSections[`physEx_${noteId}`] ? <FaChevronUp className="text-gray-600" /> : <FaChevronDown className="text-gray-600" />}
                                                                                        </button>
                                                                                        {expandedSections[`physEx_${noteId}`] && (
                                                                                            <div className="p-4 space-y-3 bg-white">
                                                                                                {note.generalAppearance && (
                                                                                                    <div className="bg-teal-50 p-3 rounded border-l-4 border-teal-500">
                                                                                                        <p className="font-semibold text-gray-700 mb-1 text-sm">{t('A. General Appearance')}</p>
                                                                                                        <p className="text-gray-800 whitespace-pre-wrap text-sm">{note.generalAppearance}</p>
                                                                                                    </div>
                                                                                                )}
                                                                                                {(note.heent || note.neck || note.cvs || note.resp || note.abd || note.neuro || note.msk || note.skin) && (
                                                                                                    <div className="bg-teal-50 p-3 rounded border-l-4 border-teal-400">
                                                                                                        <p className="font-semibold text-gray-700 mb-2 text-sm">{t('B. Systemic Examination')}</p>
                                                                                                        <div className="grid grid-cols-2 gap-2 text-sm">
                                                                                                            {note.heent && <div><span className="font-semibold text-gray-600">{t('HEENT')}: </span><span className="text-gray-800">{note.heent}</span></div>}
                                                                                                            {note.neck && <div><span className="font-semibold text-gray-600">{t('Neck')}: </span><span className="text-gray-800">{note.neck}</span></div>}
                                                                                                            {note.cvs && <div><span className="font-semibold text-gray-600">{t('CVS')}: </span><span className="text-gray-800">{note.cvs}</span></div>}
                                                                                                            {note.resp && <div><span className="font-semibold text-gray-600">{t('Resp')}: </span><span className="text-gray-800">{note.resp}</span></div>}
                                                                                                            {note.abd && <div><span className="font-semibold text-gray-600">{t('Abd')}: </span><span className="text-gray-800">{note.abd}</span></div>}
                                                                                                            {note.neuro && <div><span className="font-semibold text-gray-600">{t('Neuro')}: </span><span className="text-gray-800">{note.neuro}</span></div>}
                                                                                                            {note.msk && <div><span className="font-semibold text-gray-600">{t('MSK')}: </span><span className="text-gray-800">{note.msk}</span></div>}
                                                                                                            {note.skin && <div><span className="font-semibold text-gray-600">{t('Skin')}: </span><span className="text-gray-800">{note.skin}</span></div>}
                                                                                                        </div>
                                                                                                    </div>
                                                                                                )}
                                                                                            </div>
                                                                                        )}
                                                                                    </div>
                                                                                )
                                                                            )}

                                                                            {/* Assessment & Plan - Collapsible */}
                                                                            {(note.assessment || (note.diagnosis && note.diagnosis.length > 0) || note.plan) && (
                                                                                <div className="border rounded-lg overflow-hidden">
                                                                                    <button
                                                                                        onClick={() => setExpandedSections(prev => ({ ...prev, [`assess_${noteId}`]: !prev[`assess_${noteId}`] }))}
                                                                                        className="w-full bg-gradient-to-r from-blue-100 to-blue-50 hover:from-blue-200 hover:to-blue-100 p-3 flex justify-between items-center transition-colors"
                                                                                    >
                                                                                        <h4 className="text-base font-bold text-gray-800 flex items-center gap-2">
                                                                                            <FaFileMedical className="text-green-600" /> {t('Assessment & Plan')}
                                                                                        </h4>
                                                                                        {expandedSections[`assess_${noteId}`] ? <FaChevronUp className="text-gray-600" /> : <FaChevronDown className="text-gray-600" />}
                                                                                    </button>
                                                                                    {expandedSections[`assess_${noteId}`] && (
                                                                                        <div className="p-4 space-y-3 bg-white">
                                                                                            {(note.assessment || (note.diagnosis && note.diagnosis.length > 0)) && (
                                                                                                <div className="bg-blue-50 p-3 rounded border-l-4 border-blue-600">
                                                                                                    <p className="font-semibold text-gray-700 mb-2 text-sm">{t('Assessment (Diagnosis)')}:</p>
                                                                                                    {note.diagnosis && note.diagnosis.length > 0 && (
                                                                                                        <div className="mb-2 flex flex-wrap gap-2">
                                                                                                            {note.diagnosis.map((d, i) => (
                                                                                                                <span key={i} className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-xs font-medium border border-blue-300">
                                                                                                                    {d.code} - {d.description}
                                                                                                                </span>
                                                                                                            ))}
                                                                                                        </div>
                                                                                                    )}
                                                                                                    {note.assessment && <p className="text-gray-800 whitespace-pre-wrap text-sm">{note.assessment}</p>}
                                                                                                </div>
                                                                                            )}
                                                                                            {note.plan && (
                                                                                                <div className="bg-green-50 p-3 rounded border-l-4 border-green-600">
                                                                                                    <p className="font-semibold text-gray-700 mb-1 text-sm">{t('Plan')}:</p>
                                                                                                    <p className="text-gray-800 whitespace-pre-wrap text-sm">{note.plan}</p>
                                                                                                </div>
                                                                                            )}
                                                                                        </div>
                                                                                    )}
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    );
                                                })()}
                                            </div>
                                        )}


                                        {/* Investigations Tab (Laboratory + Ophthalmology + Radiology) */}
                                        {activeTab === 'investigations' && (
                                            <div className="space-y-8">
                                                {/* Laboratory Investigation Section */}
                                                <div>
                                                    <div className="flex justify-between items-center mb-4">
                                                        <h3 className="text-xl font-bold">{t('Laboratory Investigation')}</h3>
                                                        {(hasRole(user, 'doctor', 'admin', 'super_admin') || (hasRole(user, 'lab_technician', 'lab_scientist', 'ophthalmology_technician', 'ophthalmologist', 'radiologist') && encounter?.type === 'External Investigation')) && (
                                                            <button
                                                                onClick={() => setShowInvestigationModal(true)}
                                                                disabled={!canEdit}
                                                                className={`px-4 py-2 rounded flex items-center gap-2 ${!canEdit ? 'bg-gray-300 cursor-not-allowed text-gray-500' : 'bg-purple-600 text-white hover:bg-purple-700'}`}
                                                            >
                                                                <FaPlus /> {t('Send Investigation')}
                                                            </button>
                                                        )}
                                                    </div>
                                                    {currentLabOrders.length > 0 ? (
                                                        <div className="space-y-3">
                                                            {currentLabOrders.map(order => (
                                                                <div key={order._id} className="bg-purple-50 p-4 rounded border">
                                                                    <div className="flex justify-between items-start">
                                                                        <div className="flex-1">
                                                                            <p className="font-semibold text-lg">{order.testName}</p>
                                                                            <p className="text-sm text-gray-600">{t('Ordered')}: {new Date(order.createdAt).toLocaleString(dateLocale)}</p>
                                                                            {order.clinicalDetails && (
                                                                                <div className="mt-2 p-2 bg-blue-50 border-l-4 border-blue-400 text-xs italic">
                                                                                    <span className="font-bold text-blue-800 not-italic">{t('Clinical Detail')}: </span>
                                                                                    {order.clinicalDetails}
                                                                                </div>
                                                                            )}
                                                                            {order.result ? (
                                                                                <details className="mt-2" open={!order.approvedBy}>
                                                                                    <summary className="cursor-pointer text-blue-600 hover:text-blue-800 text-sm font-semibold flex items-center gap-2">
                                                                                        {order.approvedBy ? (
                                                                                            <>{t('View Official Results')}</>
                                                                                        ) : (
                                                                                            <>
                                                                                                <span className="bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full text-[10px] font-bold border border-orange-200">
                                                                                                    {t('PRELIMINARY')}
                                                                                                </span>
                                                                                                {t('View Early Results')}
                                                                                            </>
                                                                                        )}
                                                                                    </summary>
                                                                                    {!order.approvedBy && (
                                                                                        <div className="mt-2 p-2 bg-orange-50 border-l-4 border-orange-400 text-xs text-orange-800 italic">
                                                                                            <FaInfoCircle className="inline mr-1" />
                                                                                            {t('These results have been entered but not yet formally reviewed and approved by a Lab Scientist.')}
                                                                                        </div>
                                                                                    )}
                                                                                    <div className="mt-2 p-3 bg-white rounded border text-sm">
                                                                                        {(() => {
                                                                                            try {
                                                                                                const parsed = JSON.parse(order.result);
                                                                                                if (parsed.format === 'table' && Array.isArray(parsed.parameters)) {
                                                                                                    return (
                                                                                                        <div className="overflow-x-auto">
                                                                                                            <table className="w-full border-collapse">
                                                                                                                <thead className="bg-gray-100 text-xs text-gray-700">
                                                                                                                    <tr>
                                                                                                                        <th className="text-left p-2 font-semibold border">{t('Parameter')}</th>
                                                                                                                        <th className="text-left p-2 font-semibold border w-24">{t('Value')}</th>
                                                                                                                        <th className="text-left p-2 font-semibold border w-16">{t('Unit')}</th>
                                                                                                                        <th className="text-left p-2 font-semibold border w-32">{t('Normal')}</th>
                                                                                                                        <th className="text-center p-2 font-semibold border w-20">{t('Status')}</th>
                                                                                                                    </tr>
                                                                                                                </thead>
                                                                                                                <tbody className="text-xs">
                                                                                                                    {parsed.parameters.map((param, index) => {
                                                                                                                        const rangeStatus = checkRange(param.value, param.normalRange);
                                                                                                                        const colorClass = getRangeColorClass(rangeStatus);

                                                                                                                        return (
                                                                                                                            <tr key={index} className={`${param.value ? colorClass : ''} border`}>
                                                                                                                                <td className="p-2 font-medium border">{param.name}</td>
                                                                                                                                <td className="p-2 font-semibold border">{param.value || '-'}</td>
                                                                                                                                <td className="p-2 text-gray-600 border">{param.unit}</td>
                                                                                                                                <td className="p-2 text-gray-600 border">{param.normalRange}</td>
                                                                                                                                <td className="p-2 text-center border">
                                                                                                                                    {param.value && (
                                                                                                                                        <span className={`text-[10px] px-1 py-0.5 rounded font-bold ${rangeStatus === 'low' ? 'bg-orange-200 text-orange-900 border border-orange-300' :
                                                                                                                                            rangeStatus === 'high' ? 'bg-red-200 text-red-900 border border-red-300' :
                                                                                                                                                'bg-green-200 text-green-900 border border-green-300'
                                                                                                                                            }`}>
                                                                                                                                            {rangeStatus === 'low' ? t('LOW') : rangeStatus === 'high' ? t('HIGH') : t('NORMAL')}
                                                                                                                                        </span>
                                                                                                                                    )}
                                                                                                                                </td>
                                                                                                                            </tr>
                                                                                                                        );
                                                                                                                    })}
                                                                                                                </tbody>
                                                                                                            </table>
                                                                                                        </div>
                                                                                                    );
                                                                                                }
                                                                                            } catch (e) {
                                                                                                // Fallback to text
                                                                                            }
                                                                                            return <pre className="whitespace-pre-wrap font-mono">{order.result}</pre>;
                                                                                        })()}
                                                                                    </div>
                                                                                </details>
                                                                            ) : null}
                                                                        </div>
                                                                        <div className="flex gap-2 ml-4">
                                                                            <span className={`text-xs px-3 py-1 rounded ${order.charge?.status === 'paid' ? 'bg-green-200 text-green-800' : 'bg-yellow-200 text-yellow-800'}`}>
                                                                                {order.charge?.status === 'paid' ? t('Paid') : t('Unpaid')}
                                                                            </span>
                                                                            <span className={`text-xs px-3 py-1 rounded font-bold uppercase tracking-wider ${order.status === 'completed'
                                                                                ? (order.approvedBy ? 'bg-green-600 text-white' : 'bg-blue-200 text-blue-800')
                                                                                : order.status === 'rejected' ? 'bg-red-100 text-red-800' : 'bg-gray-200 text-gray-600'}`}>
                                                                                {order.status === 'completed' ? (order.approvedBy ? t('Approved') : t('Review Pending')) : translateStatus(order.status)}
                                                                            </span>
                                                                            {canEdit && (user.role === 'admin' || order.doctor === user._id || order.doctor?._id === user._id) && order.status !== 'completed' && order.charge?.status !== 'paid' && (
                                                                                <button
                                                                                    onClick={() => handleDeleteOrder('lab', order._id)}
                                                                                    className="p-1.5 text-red-600 hover:bg-red-100 rounded-full transition-colors"
                                                                                    title={t('Delete Order')}
                                                                                >
                                                                                    <FaTrash />
                                                                                </button>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                    {order.approvedBy && (
                                                                        <div className="mt-2 pt-2 border-t flex justify-between items-end">
                                                                            <div className="text-[10px] text-gray-500 italic">
                                                                                <p>{t('Result by')}: {order.signedBy?.name}</p>
                                                                                <p>{t('Approved by')}: {order.approvedBy.name}</p>
                                                                            </div>
                                                                            <button
                                                                                type="button"
                                                                                onClick={(e) => {
                                                                                    e.stopPropagation();
                                                                                    handleUniversalPrint(order);
                                                                                }}
                                                                                className="p-1 text-purple-600 hover:bg-purple-100 rounded"
                                                                                title={t('Print Report')}
                                                                            >
                                                                                <FaFileAlt />
                                                                            </button>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <p className="text-gray-500">{t('No lab orders yet. Click "Send Investigation" to order tests.')}</p>
                                                    )}
                                                </div>

                                                {/* Ophthalmology Investigation Section */}
                                                <div>
                                                    <div className="flex justify-between items-center mb-4">
                                                        <h3 className="text-xl font-bold">{t('Ophthalmology Investigation')}</h3>
                                                    </div>
                                                    {currentOphthOrders.length > 0 ? (
                                                        <div className="space-y-3">
                                                            {currentOphthOrders.map(order => (
                                                                <div key={order._id} className="bg-teal-50 p-4 rounded border border-teal-200">
                                                                    <div className="flex justify-between items-start">
                                                                        <div className="flex-1">
                                                                            <p className="font-semibold text-lg">{order.testName}</p>
                                                                            <p className="text-sm text-gray-600">{t('Ordered')}: {new Date(order.createdAt).toLocaleString(dateLocale)}</p>
                                                                            {order.clinicalDetails && (
                                                                                <div className="mt-2 p-2 bg-blue-50 border-l-4 border-blue-400 text-xs italic">
                                                                                    <span className="font-bold text-blue-800 not-italic">{t('Clinical Detail')}: </span>
                                                                                    {order.clinicalDetails}
                                                                                </div>
                                                                            )}
                                                                            {order.result ? (
                                                                                <details className="mt-2" open={!order.approvedBy}>
                                                                                    <summary className="cursor-pointer text-blue-600 hover:text-blue-800 text-sm font-semibold flex items-center gap-2">
                                                                                        {order.approvedBy ? (
                                                                                            <>{t('View Official Results')}</>
                                                                                        ) : (
                                                                                            <>
                                                                                                <span className="bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full text-[10px] font-bold border border-orange-200">
                                                                                                    {t('PRELIMINARY')}
                                                                                                </span>
                                                                                                {t('View Early Results')}
                                                                                            </>
                                                                                        )}
                                                                                    </summary>
                                                                                    {!order.approvedBy && (
                                                                                        <div className="mt-2 p-2 bg-orange-50 border-l-4 border-orange-400 text-xs text-orange-800 italic">
                                                                                            <FaInfoCircle className="inline mr-1" />
                                                                                            {t('These results have been entered but not yet formally reviewed and approved by an Ophthalmologist.')}
                                                                                        </div>
                                                                                    )}
                                                                                    <div className="mt-2 p-3 bg-white rounded border text-sm">
                                                                                        {(() => {
                                                                                            try {
                                                                                                const parsed = JSON.parse(order.result);
                                                                                                if (parsed.format === 'table' && Array.isArray(parsed.parameters)) {
                                                                                                    return (
                                                                                                        <div className="overflow-x-auto">
                                                                                                            <table className="w-full border-collapse">
                                                                                                                <thead className="bg-gray-100 text-xs text-gray-700">
                                                                                                                    <tr>
                                                                                                                        <th className="text-left p-2 font-semibold border">{t('Parameter')}</th>
                                                                                                                        <th className="text-left p-2 font-semibold border w-24">{t('Value')}</th>
                                                                                                                        <th className="text-left p-2 font-semibold border w-16">{t('Unit')}</th>
                                                                                                                        <th className="text-left p-2 font-semibold border w-32">{t('Normal')}</th>
                                                                                                                        <th className="text-center p-2 font-semibold border w-20">{t('Status')}</th>
                                                                                                                    </tr>
                                                                                                                </thead>
                                                                                                                <tbody className="text-xs">
                                                                                                                    {parsed.parameters.map((param, index) => {
                                                                                                                        const rangeStatus = checkRange(param.value, param.normalRange);
                                                                                                                        const colorClass = getRangeColorClass(rangeStatus);

                                                                                                                        return (
                                                                                                                            <tr key={index} className={`${param.value ? colorClass : ''} border`}>
                                                                                                                                <td className="p-2 font-medium border">{param.name}</td>
                                                                                                                                <td className="p-2 font-semibold border">{param.value || '-'}</td>
                                                                                                                                <td className="p-2 text-gray-600 border">{param.unit}</td>
                                                                                                                                <td className="p-2 text-gray-600 border">{param.normalRange}</td>
                                                                                                                                <td className="p-2 text-center border">
                                                                                                                                    {param.value && (
                                                                                                                                        <span className={`text-[10px] px-1 py-0.5 rounded font-bold ${rangeStatus === 'low' ? 'bg-orange-200 text-orange-900 border border-orange-300' :
                                                                                                                                            rangeStatus === 'high' ? 'bg-red-200 text-red-900 border border-red-300' :
                                                                                                                                                'bg-green-200 text-green-900 border border-green-300'
                                                                                                                                            }`}>
                                                                                                                                            {rangeStatus === 'low' ? t('LOW') : rangeStatus === 'high' ? t('HIGH') : t('NORMAL')}
                                                                                                                                        </span>
                                                                                                                                    )}
                                                                                                                                </td>
                                                                                                                            </tr>
                                                                                                                        );
                                                                                                                    })}
                                                                                                                </tbody>
                                                                                                            </table>
                                                                                                        </div>
                                                                                                    );
                                                                                                }
                                                                                            } catch (e) {
                                                                                                // Fallback to text
                                                                                            }
                                                                                            return <pre className="whitespace-pre-wrap font-mono">{order.result}</pre>;
                                                                                        })()}
                                                                                    </div>
                                                                                </details>
                                                                            ) : null}
                                                                        </div>
                                                                        <div className="flex gap-2 ml-4">
                                                                            <span className={`text-xs px-3 py-1 rounded ${order.charge?.status === 'paid' ? 'bg-green-200 text-green-800' : 'bg-yellow-200 text-yellow-800'}`}>
                                                                                {order.charge?.status === 'paid' ? t('Paid') : t('Unpaid')}
                                                                            </span>
                                                                            <span className={`text-xs px-3 py-1 rounded font-bold uppercase tracking-wider ${order.status === 'completed'
                                                                                ? (order.approvedBy ? 'bg-green-600 text-white' : 'bg-blue-200 text-blue-800')
                                                                                : order.status === 'rejected' ? 'bg-red-100 text-red-800' : 'bg-gray-200 text-gray-600'}`}>
                                                                                {order.status === 'completed' ? (order.approvedBy ? t('Approved') : t('Review Pending')) : translateStatus(order.status)}
                                                                            </span>
                                                                            {canEdit && (user.role === 'admin' || order.doctor === user._id || order.doctor?._id === user._id) && order.status !== 'completed' && order.charge?.status !== 'paid' && (
                                                                                <button
                                                                                    onClick={() => handleDeleteOrder('ophthalmology', order._id)}
                                                                                    className="p-1.5 text-red-600 hover:bg-red-100 rounded-full transition-colors"
                                                                                    title={t('Delete Order')}
                                                                                >
                                                                                    <FaTrash />
                                                                                </button>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                    {order.approvedBy && (
                                                                        <div className="mt-2 pt-2 border-t flex justify-between items-end">
                                                                            <div className="text-[10px] text-gray-500 italic">
                                                                                <p>{t('Result by')}: {order.signedBy?.name}</p>
                                                                                <p>{t('Approved by')}: {order.approvedBy.name}</p>
                                                                            </div>
                                                                            <button
                                                                                type="button"
                                                                                onClick={(e) => {
                                                                                    e.stopPropagation();
                                                                                    handleUniversalPrint(order);
                                                                                }}
                                                                                className="p-1 text-teal-600 hover:bg-teal-100 rounded"
                                                                                title={t('Print Report')}
                                                                            >
                                                                                <FaFileAlt />
                                                                            </button>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <p className="text-gray-500">{t('No ophthalmology investigations yet.')}</p>
                                                    )}
                                                </div>

                                                {/* Radiology Investigation Section */}
                                                <div>
                                                    <div className="flex justify-between items-center mb-4">
                                                        <h3 className="text-xl font-bold">{t('Radiology Investigation')}</h3>
                                                    </div>
                                                    {currentRadOrders.length > 0 ? (
                                                        <div className="space-y-3">
                                                            {currentRadOrders.map(order => (
                                                                <div key={order._id} className="bg-indigo-50 p-4 rounded border">
                                                                    <div className="flex justify-between items-start">
                                                                        <div className="flex-1">
                                                                            <p className="font-semibold text-lg">{order.scanType}</p>
                                                                            <p className="text-sm text-gray-600">{t('Ordered')}: {new Date(order.createdAt).toLocaleString(dateLocale)}</p>
                                                                            {order.clinicalDetails && (
                                                                                <div className="mt-2 p-2 bg-blue-50 border-l-4 border-blue-400 text-xs italic">
                                                                                    <span className="font-bold text-blue-800 not-italic">{t('Clinical Detail')}: </span>
                                                                                    {order.clinicalDetails}
                                                                                </div>
                                                                            )}
                                                                            {order.report && (
                                                                                <details className="mt-2">
                                                                                    <summary className="cursor-pointer text-blue-600 hover:text-blue-800 text-sm font-semibold">
                                                                                        {t('View Report')}
                                                                                    </summary>
                                                                                    <div className="mt-2 p-3 bg-white rounded border text-sm whitespace-pre-wrap font-mono">
                                                                                        {order.report}
                                                                                    </div>

                                                                                    {/* Display uploaded images */}
                                                                                    {order.images && order.images.length > 0 && (
                                                                                        <div className="mt-3">
                                                                                            <p className="font-semibold text-sm mb-2 text-indigo-700">{t('Attached Images')}:</p>
                                                                                            <div className="grid grid-cols-2 gap-3">
                                                                                                {order.images.map((img, index) => (
                                                                                                    <div key={index} className="border rounded p-2 bg-gray-50">
                                                                                                        <p className="font-semibold text-xs mb-1 text-blue-600">{img.name}</p>
                                                                                                        <img
                                                                                                            src={`${backendUrl}/${img.path}`}
                                                                                                            alt={img.name}
                                                                                                            className="w-full h-32 object-contain bg-white rounded cursor-pointer hover:opacity-80 border"
                                                                                                            onClick={() => window.open(`${backendUrl}/${img.path}`, '_blank')}
                                                                                                            title={t('Click to view full size')}
                                                                                                        />
                                                                                                        <p className="text-xs text-gray-500 mt-1">
                                                                                                            {new Date(img.uploadedAt).toLocaleString(dateLocale)}
                                                                                                        </p>
                                                                                                    </div>
                                                                                                ))}
                                                                                            </div>
                                                                                        </div>
                                                                                    )}

                                                                                    {/* Legacy image URL support */}
                                                                                    {order.resultImage && (
                                                                                        <div className="mt-2">
                                                                                            <a href={order.resultImage} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline text-sm">
                                                                                                {t('View Image (Legacy)')}
                                                                                            </a>
                                                                                        </div>
                                                                                    )}
                                                                                </details>
                                                                            )}
                                                                        </div>
                                                                        <div className="flex gap-2 ml-4">
                                                                            <span className={`text-xs px-3 py-1 rounded ${order.charge?.status === 'paid' ? 'bg-green-200 text-green-800' : 'bg-yellow-200 text-yellow-800'}`}>
                                                                                {order.charge?.status === 'paid' ? t('Paid') : t('Unpaid')}
                                                                            </span>
                                                                            <span className={`text-xs px-3 py-1 rounded ${order.status === 'completed' ? 'bg-blue-200 text-blue-800' : 'bg-gray-200 text-gray-600'}`}>
                                                                                {translateStatus(order.status)}
                                                                            </span>
                                                                            {canEdit && (user.role === 'admin' || order.doctor === user._id || order.doctor?._id === user._id) && order.status !== 'completed' && order.charge?.status !== 'paid' && (
                                                                                <button
                                                                                    onClick={() => handleDeleteOrder('radiology', order._id)}
                                                                                    className="p-1.5 text-red-600 hover:bg-red-100 rounded-full transition-colors"
                                                                                    title={t('Delete Order')}
                                                                                >
                                                                                    <FaTrash />
                                                                                </button>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                    {order.signedBy && (
                                                                        <p className="text-xs text-gray-500 mt-2 italic border-t pt-2">
                                                                            {t('Report by')}: {order.signedBy.name}
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <p className="text-gray-500">{t('No radiology orders yet. Click "Send Investigation" to order imaging studies.')}</p>
                                                    )}
                                                </div>
                                            </div>
                                        )}

                                        {/* Prescriptions Tab */}
                                        {activeTab === 'prescriptions' && (
                                            <div>
                                                <div className="flex justify-between items-center mb-4">
                                                    <h3 className="text-xl font-bold">{t('Prescriptions')}</h3>
                                                    <button
                                                        onClick={() => setShowRxModal(true)}
                                                        disabled={!canEdit}
                                                        className={`px-4 py-2 rounded flex items-center gap-2 ${!canEdit ? 'bg-gray-300 cursor-not-allowed text-gray-500' : 'bg-pink-600 text-white hover:bg-pink-700'}`}
                                                    >
                                                        <FaPlus /> {t('Add Prescription')}
                                                    </button>
                                                </div>

                                                {currentPrescriptions.length > 0 ? (
                                                    <div className="space-y-3">
                                                        {/* Group prescriptions by date and sort by latest first */}
                                                        {Object.entries(
                                                            currentPrescriptions.reduce((acc, rx) => {
                                                                const date = new Date(rx.createdAt).toLocaleDateString('en-CA'); // Use ISO-like format YYYY-MM-DD for sorting
                                                                if (!acc[date]) acc[date] = [];
                                                                acc[date].push(rx);
                                                                return acc;
                                                            }, {})
                                                        )
                                                            .sort(([dateA], [dateB]) => new Date(dateB) - new Date(dateA)) // Sort dates descending (newest first)
                                                            .map(([date, prescriptions]) => (
                                                                <div key={date} className="border rounded-lg overflow-hidden">
                                                                    {/* Day Header - Collapsible */}
                                                                    <button
                                                                        onClick={() => {
                                                                            const newExpandedDays = { ...expandedDays };
                                                                            newExpandedDays[date] = !newExpandedDays[date];
                                                                            setExpandedDays(newExpandedDays);
                                                                        }}
                                                                        className="w-full bg-pink-100 hover:bg-pink-200 p-4 flex justify-between items-center transition-colors"
                                                                    >
                                                                        <div className="flex items-center gap-3">
                                                                            <span className={`transform transition-transform ${expandedDays[date] ? 'rotate-180' : ''}`}>
                                                                                <FaChevronDown />
                                                                            </span>
                                                                            <h4 className="font-semibold text-lg">
                                                                                {new Date(date).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-US', {
                                                                                    weekday: 'long',
                                                                                    year: 'numeric',
                                                                                    month: 'long',
                                                                                    day: 'numeric'
                                                                                })}
                                                                            </h4>
                                                                            <span className="bg-pink-600 text-white text-xs px-2 py-1 rounded-full">
                                                                                {prescriptions.length} {prescriptions.length > 1 ? t('prescriptions') : t('prescription')}
                                                                            </span>
                                                                        </div>
                                                                        <FaChevronDown className={`transform transition-transform ${expandedDays[date] ? 'rotate-180' : ''}`} />
                                                                    </button>

                                                                    {/* Prescriptions List - Collapsible Content */}
                                                                    {expandedDays[date] && (
                                                                        <div className="bg-white divide-y">
                                                                            {prescriptions
                                                                                .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)) // Sort prescriptions within day (newest first)
                                                                                .map(rx => (
                                                                                    <div key={rx._id} className="p-4 hover:bg-gray-50 transition-colors">
                                                                                        <div className="flex justify-between items-start">
                                                                                            <div className="flex-1">
                                                                                                {rx.medicines.map((med, idx) => (
                                                                                                    <div key={idx} className="mb-3 last:mb-0">
                                                                                                        <p className="font-semibold text-lg text-gray-800 flex items-center gap-2">
                                                                                                            {med.name}
                                                                                                            {med.buyOutside && (
                                                                                                                <span className="text-[10px] bg-orange-100 text-orange-800 px-2 py-0.5 rounded border border-orange-200">{t('BUY OUTSIDE')}</span>
                                                                                                            )}
                                                                                                        </p>
                                                                                                        <div className="text-sm text-gray-600 space-y-1 mt-1">
                                                                                                            {med.route && <p><span className="font-medium">{t('Route')}:</span> {med.route}</p>}
                                                                                                            {(med.strength || med.dosage) && <p><span className="font-medium">{t('Strength')}:</span> {med.strength || med.dosage}</p>}
                                                                                                            {(med.formulation || med.form) && <p><span className="font-medium">{t('Formulation')}:</span> {med.formulation || med.form}</p>}
                                                                                                            {med.dosageText && <p><span className="font-medium">{t('Dosage')}:</span> {med.dosageText}</p>}
                                                                                                            <p><span className="font-medium">{t('Frequency')}:</span> {med.frequency}</p>
                                                                                                            <p><span className="font-medium">{t('Duration')}:</span> {formatDurationText(med.duration)}</p>
                                                                                                            {med.note && <p><span className="font-medium">{t('Note')}:</span> {med.note}</p>}
                                                                                                            {med.instructions && (
                                                                                                                <p><span className="font-medium">{t('Instructions')}:</span> {med.instructions}</p>
                                                                                                            )}
                                                                                                        </div>
                                                                                                    </div>
                                                                                                ))}
                                                                                                <p className="text-xs text-gray-600 mt-2 flex flex-wrap items-center gap-1 font-medium">
                                                                                                    <span className="font-bold text-gray-700">{t('Prescribed by')}:</span>
                                                                                                    <span className="text-blue-900 font-semibold">{rx.doctor?.name ? (rx.doctor.name.toLowerCase().startsWith('dr') ? rx.doctor.name : `Dr. ${rx.doctor.name}`) : t('Doctor')}</span>
                                                                                                    <span className="text-gray-400 font-normal">|</span>
                                                                                                    <span className="text-gray-500">{new Date(rx.createdAt).toLocaleString(dateLocale)}</span>
                                                                                                </p>
                                                                                            </div>
                                                                                            <div className="flex flex-col gap-2 ml-4">
                                                                                                <span className={`text-xs px-3 py-1 rounded text-center ${rx.charge?.status === 'paid' ? 'bg-green-200 text-green-800' : 'bg-yellow-200 text-yellow-800'}`}>
                                                                                                    {rx.charge?.status === 'paid' ? t('Paid') : t('Unpaid')}
                                                                                                </span>
                                                                                                <span className={`text-xs px-3 py-1 rounded text-center ${rx.status === 'dispensed' ? 'bg-blue-200 text-blue-800' : 'bg-gray-200 text-gray-600'}`}>
                                                                                                    {translateStatus(rx.status)}
                                                                                                </span>
                                                                                                {canEdit && (user.role === 'admin' || rx.doctor === user._id || rx.doctor?._id === user._id) && rx.status !== 'dispensed' && rx.charge?.status !== 'paid' && (
                                                                                                    <button
                                                                                                        onClick={() => handleDeleteOrder('prescription', rx._id)}
                                                                                                        className="p-1.5 text-red-600 hover:bg-red-100 rounded-full transition-colors"
                                                                                                        title={t('Delete Prescription')}
                                                                                                    >
                                                                                                        <FaTrash />
                                                                                                    </button>
                                                                                                )}
                                                                                            </div>
                                                                                        </div>
                                                                                        {rx.dispensedBy && (
                                                                                            <p className="text-xs text-gray-500 mt-2 italic border-t pt-2">
                                                                                                {t('Dispensed by')}: {rx.dispensedBy.name}
                                                                                            </p>
                                                                                        )}
                                                                                    </div>
                                                                                ))}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            ))}
                                                    </div>
                                                ) : (
                                                    <p className="text-gray-500">{t('No prescriptions yet. Click "Add Prescription" to prescribe medications.')}</p>
                                                )}
                                            </div>
                                        )}

                                        {/* Operation/Theater Tab */}
                                        {activeTab === 'referrals' && (
                                            <div className="p-6">
                                                <div className="flex flex-wrap justify-between items-center mb-5 gap-3">
                                                    <h3 className="text-xl font-bold text-gray-800">{t('Operation / Theater')}</h3>
                                                    <div className="flex flex-wrap gap-2">
                                                        {user.role === 'doctor' && (() => {
                                                            if (theatreNotes.length > 0) {
                                                                return (
                                                                    <span className="px-4 py-2 rounded flex items-center gap-2 text-sm bg-green-100 text-green-700 border border-green-400 font-semibold cursor-default">
                                                                        <FaCheckCircle /> {t('Theatre Note')} ✓
                                                                    </span>
                                                                );
                                                            }
                                                            const prereqsMet = consents.length > 0 && checklists.length > 0 && preAnaesthesiaChecklists.length > 0;
                                                            const isDisabled = !canEdit || !prereqsMet;
                                                            const title = !prereqsMet
                                                                ? `${t('Required before adding operation note:')}\n${consents.length === 0 ? `• ${t('Consent note')}\n` : ''}${checklists.length === 0 ? `• ${t('Anes. Med. Equip checklist')}\n` : ''}${preAnaesthesiaChecklists.length === 0 ? `• ${t('Pre-Anaesthesia checklist')}` : ''}`
                                                                : '';
                                                            return (
                                                                <button
                                                                    onClick={() => { setTheatreNoteForm({ ...emptyTheatreNote }); setEditingTheatreNote(null); setShowTheatreModal(true); }}
                                                                    disabled={isDisabled}
                                                                    title={title}
                                                                    className={`px-4 py-2 rounded flex items-center gap-2 text-sm ${isDisabled ? 'bg-gray-300 cursor-not-allowed text-gray-500' : 'bg-red-700 text-white hover:bg-red-800'}`}
                                                                >
                                                                    <FaPlus /> {t('Add Theatre Note')}
                                                                </button>
                                                            );
                                                        })()}
                                                        {['doctor', 'nurse', 'receptionist', 'admin'].includes(user.role) && (
                                                            consents.length > 0 ? (
                                                                <span className="px-4 py-2 rounded flex items-center gap-2 text-sm bg-green-100 text-green-700 border border-green-400 font-semibold cursor-default">
                                                                    <FaCheckCircle /> {t('Consent note')} ✓
                                                                </span>
                                                            ) : (
                                                                <button
                                                                    onClick={() => handleOpenConsentModal(null)}
                                                                    disabled={!canEditNurse}
                                                                    className={`px-4 py-2 rounded flex items-center gap-2 text-sm ${!canEditNurse ? 'bg-gray-300 cursor-not-allowed text-gray-500' : 'bg-emerald-600 text-white hover:bg-emerald-700'}`}
                                                                >
                                                                    <FaPlus /> {t('Consent note')}
                                                                </button>
                                                            )
                                                        )}
                                                        {['doctor', 'nurse'].includes(user.role) && (
                                                            checklists.length > 0 ? (
                                                                <span className="px-4 py-2 rounded flex items-center gap-2 text-sm bg-green-100 text-green-700 border border-green-400 font-semibold cursor-default">
                                                                    <FaCheckCircle /> {t('Anes. Med. Equip')} ✓
                                                                </span>
                                                            ) : (
                                                                <button
                                                                    onClick={() => { setChecklistForm({ ...emptyChecklistForm, filledBy: user.name || '' }); setEditingChecklist(null); setShowChecklistModal(true); }}
                                                                    disabled={!canEditNurse}
                                                                    className={`px-4 py-2 rounded flex items-center gap-2 text-sm ${!canEditNurse ? 'bg-gray-300 cursor-not-allowed text-gray-500' : 'bg-indigo-600 text-white hover:bg-indigo-700'}`}
                                                                >
                                                                    <FaPlus /> {t('Anes. Med. Equip')}
                                                                </button>
                                                            )
                                                        )}
                                                        {['doctor', 'nurse'].includes(user.role) && (
                                                            preAnaesthesiaChecklists.length > 0 ? (
                                                                <span className="px-4 py-2 rounded flex items-center gap-2 text-sm bg-green-100 text-green-700 border border-green-400 font-semibold cursor-default">
                                                                    <FaCheckCircle /> {t('Pre-Anaes.')} ✓
                                                                </span>
                                                            ) : (
                                                                <button
                                                                    onClick={() => { setPreAnaesthesiaForm({ ...emptyPreAnaesthesiaForm, firstName: patient?.name?.split(' ')[0] || '', lastName: patient?.name?.split(' ').slice(1).join(' ') || '', patientMRN: patient?.mrn || '', filledBy: user.name || '' }); setEditingPreAnaesthesiaChecklist(null); setShowPreAnaesthesiaModal(true); }}
                                                                    disabled={!canEditNurse}
                                                                    className={`px-4 py-2 rounded flex items-center gap-2 text-sm ${!canEditNurse ? 'bg-gray-300 cursor-not-allowed text-gray-500' : 'bg-teal-600 text-white hover:bg-teal-700'}`}
                                                                >
                                                                    <FaPlus /> {t('Pre-Anaes.')}
                                                                </button>
                                                            )
                                                        )}
                                                        {['doctor', 'nurse'].includes(user.role) && (
                                                            postoperativeHandoverChecklists.length > 0 ? (
                                                                <span className="px-4 py-2 rounded flex items-center gap-2 text-sm bg-green-100 text-green-700 border border-green-400 font-semibold cursor-default">
                                                                    <FaCheckCircle /> {t('Post-Op Handover')} ✓
                                                                </span>
                                                            ) : (
                                                                <button
                                                                    onClick={() => {
                                                                        setPostoperativeHandoverForm({
                                                                            ...emptyPostoperativeHandoverForm,
                                                                            patientNumber: patient?.mrn || '',
                                                                            firstName: patient?.name?.split(' ')[0] || '',
                                                                            lastName: patient?.name?.split(' ').slice(1).join(' ') || '',
                                                                            age: patient?.age || '',
                                                                            filledBy: user.name || ''
                                                                        });
                                                                        setEditingPostoperativeHandoverChecklist(null);
                                                                        setShowPostoperativeHandoverModal(true);
                                                                    }}
                                                                    disabled={!canEditNurse || theatreNotes.length === 0}
                                                                    title={theatreNotes.length === 0 ? `${t('Required before adding postoperative handover:')}\n• ${t('Theatre Note')}` : ''}
                                                                    className={`px-4 py-2 rounded flex items-center gap-2 text-sm ${(!canEditNurse || theatreNotes.length === 0) ? 'bg-gray-300 cursor-not-allowed text-gray-500' : 'bg-purple-600 text-white hover:bg-purple-700'}`}
                                                                >
                                                                    <FaPlus /> {t('Post-Op Handover')}
                                                                </button>
                                                            )
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Theatre Operation Notes Section */}
                                                <div className="mb-8 font-sans">
                                                    <div className="flex items-center gap-2 mb-3">
                                                        <FaProcedures className="text-red-600" />
                                                        <h4 className="text-base font-bold text-red-700">{t('Theatre Operation Notes')}</h4>
                                                        <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-semibold">{theatreNotes.length}</span>
                                                    </div>
                                                    {theatreNotes.length > 0 ? (
                                                        <div className="space-y-5">
                                                            {[...theatreNotes].reverse().map((note, idx) => (
                                                                <div key={idx} className="border border-red-200 rounded-lg overflow-hidden bg-white mb-6">
                                                                    <div className="bg-red-700 text-white px-5 py-3 flex justify-between items-center">
                                                                        <div>
                                                                            <p className="font-bold">{note.procedurePerformed || t('Operation Note')}</p>
                                                                            <p className="text-xs opacity-80">
                                                                                {note.dateOfSurgery ? new Date(note.dateOfSurgery).toLocaleDateString(dateLocale) : t('Date N/A')}
                                                                            </p>
                                                                        </div>
                                                                        <div className="flex items-center gap-2">
                                                                            <span className="text-xs px-3 py-1 rounded-full font-bold bg-blue-300 text-blue-900">{translateStatus(note.status || 'Completed')}</span>
                                                                            {canEdit && (
                                                                                <button
                                                                                    onClick={() => { setTheatreNoteForm({ ...note }); setEditingTheatreNote(note._id); setShowTheatreModal(true); }}
                                                                                    className="text-white hover:text-yellow-300 transition" title={t('Edit')}
                                                                                >
                                                                                    <FaEdit />
                                                                                </button>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                    <div className="bg-white divide-y divide-gray-100">
                                                                        <div className="p-3 grid grid-cols-3 gap-2 border-b">
                                                                            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">{t('Diagnosis (Pre-op)')}</span>
                                                                            <span className="text-sm text-gray-800 col-span-2">{note.preOperativeDiagnosis || t('N/A')}</span>
                                                                        </div>
                                                                        <div className="p-3 grid grid-cols-3 gap-2 border-b">
                                                                            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">{t('Diagnosis (Operative)')}</span>
                                                                            <span className="text-sm text-gray-800 col-span-2">{note.postOperativeDiagnosis || t('N/A')}</span>
                                                                        </div>
                                                                        <div className="p-3 grid grid-cols-3 gap-2 border-b">
                                                                            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">{t('Operative')}</span>
                                                                            <span className="text-sm text-gray-800 col-span-2">{note.procedurePerformed || t('N/A')}</span>
                                                                        </div>
                                                                        <div className="p-3 grid grid-cols-3 gap-2 border-b">
                                                                            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">{t('Surgeon')}</span>
                                                                            <span className="text-sm text-gray-800 col-span-2">{note.leadSurgeon || t('N/A')}</span>
                                                                        </div>
                                                                        <div className="p-3 grid grid-cols-3 gap-2 border-b">
                                                                            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">{t('Assistant(s)')}</span>
                                                                            <span className="text-sm text-gray-800 col-span-2">{note.assistantSurgeons || t('N/A')}</span>
                                                                        </div>
                                                                        <div className="p-3 grid grid-cols-3 gap-2 border-b">
                                                                            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">{t('Anaesthetist')}</span>
                                                                            <span className="text-sm text-gray-800 col-span-2">{note.anaesthetist || t('N/A')}</span>
                                                                        </div>
                                                                        <div className="p-3 grid grid-cols-3 gap-2 border-b">
                                                                            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">{t('Anaesthetic')}</span>
                                                                            <span className="text-sm text-gray-800 col-span-2">{note.anaesthesiaType || t('N/A')}</span>
                                                                        </div>
                                                                        <div className="p-3 grid grid-cols-3 gap-2 border-b">
                                                                            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">{t('Scrub Nurse')}</span>
                                                                            <span className="text-sm text-gray-800 col-span-2">{note.scrubNurse || t('N/A')}</span>
                                                                        </div>
                                                                        <div className="p-3 grid grid-cols-3 gap-2 border-b">
                                                                            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">{t('Date')}</span>
                                                                            <span className="text-sm text-gray-800 col-span-2">{note.dateOfSurgery ? new Date(note.dateOfSurgery).toLocaleDateString(dateLocale) : t('N/A')}</span>
                                                                        </div>
                                                                        <div className="p-3">
                                                                            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1">{t('Findings')}:</span>
                                                                            <div className="text-sm text-gray-800 whitespace-pre-wrap bg-gray-50 p-3 rounded border border-gray-200 min-h-[80px]">{note.operativeFindings || t('No findings recorded.')}</div>
                                                                        </div>
                                                                    </div>
                                                                    <div className="bg-gray-50 px-4 py-2 text-xs text-gray-400 flex justify-between border-t">
                                                                        <span>{t('Created by')}: {note.createdBy} — {note.createdAt ? new Date(note.createdAt).toLocaleString(dateLocale) : ''}</span>
                                                                        {note.updatedBy && <span>{t('Updated by')}: {note.updatedBy} — {note.updatedAt ? new Date(note.updatedAt).toLocaleString(dateLocale) : ''}</span>}
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <p className="text-sm text-gray-400 italic mb-6">{t('No theatre operation notes recorded yet.')}</p>
                                                    )}
                                                </div>

                                                {/* Surgical Consents Section */}
                                                <div className="mb-8 font-sans">
                                                    <div className="flex items-center gap-2 mb-3">
                                                        <FaFileMedical className="text-emerald-600" />
                                                        <h4 className="text-base font-bold text-emerald-700">{t('Surgical Consents')}</h4>
                                                        <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-semibold">{consents.length}</span>
                                                    </div>
                                                    {consents.length > 0 ? (
                                                        <div className="space-y-3">
                                                            {consents.map(consent => (
                                                                <div key={consent._id} className="border border-emerald-200 rounded-lg overflow-hidden bg-white p-4 flex justify-between items-center">
                                                                    <div>
                                                                        <p className="font-bold text-gray-800 text-sm">{consent.procedureName || t('Surgical Consent')}</p>
                                                                        <p className="text-xs text-gray-600 mt-1">
                                                                            {t('Patient')}: <span className="font-semibold">{consent.patientName}</span> | {t('Physician')}: <span className="font-semibold">{consent.physicianName}</span> | {t('Date')}: <span className="font-semibold">{consent.consentDate ? new Date(consent.consentDate).toLocaleDateString(dateLocale) : t('N/A')}</span>
                                                                        </p>
                                                                        <div className="mt-2">
                                                                            {consent.uploadedFile ? (
                                                                                <span className="text-xs font-bold text-green-700 bg-green-100 px-2 py-0.5 rounded-full">
                                                                                    {t('Uploaded File')}</span>
                                                                            ) : (
                                                                                <span className="text-xs font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-full">
                                                                                    {t('Digitally Signed')}</span>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                    <div className="flex gap-2">
                                                                        <button
                                                                            onClick={() => handleOpenConsentModal(consent)}
                                                                            className="text-emerald-600 hover:text-emerald-800 flex items-center gap-1 px-3 py-2 border border-emerald-600 rounded hover:bg-emerald-50 text-xs font-semibold"
                                                                        >
                                                                            <FaEdit /> {t('Edit / View')}
                                                                        </button>
                                                                        <button
                                                                            onClick={() => printConsentFromData(consent)}
                                                                            className="text-blue-600 hover:text-blue-800 flex items-center gap-1 px-3 py-2 border border-blue-600 rounded hover:bg-blue-50 text-xs font-semibold"
                                                                        >
                                                                            <FaFileMedical /> {t('Print')}
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <p className="text-sm text-gray-400 italic mb-6">{t('No surgical consents recorded yet.')}</p>
                                                    )}
                                                </div>

                                                {/* Equipment & Anaesthesia Checklists Section */}
                                                <div className="mb-8 font-sans">
                                                    <div className="flex items-center gap-2 mb-3">
                                                        <FaCheckCircle className="text-indigo-600" />
                                                        <h4 className="text-base font-bold text-indigo-700">{t('Anaesthetic & Equipment Checklists')}</h4>
                                                        <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full font-semibold">{checklists.length}</span>
                                                    </div>
                                                    {checklists.length > 0 ? (
                                                        <div className="space-y-3">
                                                            {checklists.map((chk) => (
                                                                <div key={chk._id} className="border border-indigo-200 rounded-lg overflow-hidden bg-white p-4 flex justify-between items-center shadow-sm hover:shadow transition">
                                                                    <div>
                                                                        <p className="font-bold text-gray-800 text-sm">{t('Anaesthetic Machine/Medication & Equipment Checklist')}</p>
                                                                        <p className="text-xs text-gray-600 mt-1">
                                                                            {t('Filled by')}: <span className="font-semibold">{chk.filledBy}</span> | {t('Date')}: <span className="font-semibold">{chk.filledAt ? new Date(chk.filledAt).toLocaleString(dateLocale) : t('N/A')}</span>
                                                                        </p>
                                                                    </div>
                                                                    <div className="flex gap-2">
                                                                        <button
                                                                            onClick={() => {
                                                                                setChecklistForm({ ...chk });
                                                                                setEditingChecklist(chk._id);
                                                                                setShowChecklistModal(true);
                                                                            }}
                                                                            className="text-indigo-600 hover:text-indigo-800 flex items-center gap-1 px-3 py-2 border border-indigo-600 rounded hover:bg-indigo-50 text-xs font-semibold"
                                                                        >
                                                                            <FaEdit /> {t('Edit / View')}
                                                                        </button>
                                                                        <button
                                                                            onClick={() => printChecklistFromData(chk)}
                                                                            className="text-blue-600 hover:text-blue-800 flex items-center gap-1 px-3 py-2 border border-blue-600 rounded hover:bg-blue-50 text-xs font-semibold"
                                                                        >
                                                                            <FaPrint /> {t('Print')}
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <p className="text-sm text-gray-400 italic mb-6">{t('No checklists recorded yet.')}</p>
                                                    )}
                                                </div>

                                                {/* Pre-Anaesthesia Checklists Section */}
                                                <div className="mb-8 font-sans">
                                                    <div className="flex items-center gap-2 mb-3">
                                                        <FaCheckCircle className="text-teal-600" />
                                                        <h4 className="text-base font-bold text-teal-700">{t('Pre-Anaesthesia Checklists')}</h4>
                                                        <span className="text-xs bg-teal-100 text-teal-700 px-2 py-0.5 rounded-full font-semibold">{preAnaesthesiaChecklists.length}</span>
                                                    </div>
                                                    {preAnaesthesiaChecklists.length > 0 ? (
                                                        <div className="space-y-3">
                                                            {preAnaesthesiaChecklists.map((chk) => (
                                                                <div key={chk._id} className="border border-teal-200 rounded-lg bg-white p-4 flex justify-between items-center shadow-sm hover:shadow transition">
                                                                    <div>
                                                                        <p className="font-bold text-gray-800 text-sm">{t('Pre-Anaesthesia Checklist')}</p>
                                                                        <p className="text-xs text-gray-600 mt-1">
                                                                            {t('Patient')}: <span className="font-semibold">{chk.firstName} {chk.lastName}</span> |
                                                                            {t('Filled by')}: <span className="font-semibold">{chk.filledBy}</span> | {t('Date')}: <span className="font-semibold">{chk.filledAt ? new Date(chk.filledAt).toLocaleString(dateLocale) : t('N/A')}</span>
                                                                        </p>
                                                                    </div>
                                                                    <div className="flex gap-2">
                                                                        <button
                                                                            onClick={() => { setPreAnaesthesiaForm({ ...chk }); setEditingPreAnaesthesiaChecklist(chk._id); setShowPreAnaesthesiaModal(true); }}
                                                                            className="text-teal-600 hover:text-teal-800 flex items-center gap-1 px-3 py-2 border border-teal-600 rounded hover:bg-teal-50 text-xs font-semibold"
                                                                        >
                                                                            <FaEdit /> {t('Edit / View')}
                                                                        </button>
                                                                        <button
                                                                            onClick={() => printPreAnaesthesiaChecklist(chk)}
                                                                            className="text-blue-600 hover:text-blue-800 flex items-center gap-1 px-3 py-2 border border-blue-600 rounded hover:bg-blue-50 text-xs font-semibold"
                                                                        >
                                                                            <FaPrint /> {t('Print')}
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <p className="text-sm text-gray-400 italic mb-6">{t('No pre-anaesthesia checklists recorded yet.')}</p>
                                                    )}
                                                </div>

                                                {/* Postoperative Handover Checklists Section */}
                                                <div className="mb-8 font-sans">
                                                    <div className="flex items-center gap-2 mb-3">
                                                        <FaCheckCircle className="text-purple-600" />
                                                        <h4 className="text-base font-bold text-purple-700">{t('Postoperative Handover Checklists')}</h4>
                                                        <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full font-semibold">{postoperativeHandoverChecklists.length}</span>
                                                    </div>
                                                    {postoperativeHandoverChecklists.length > 0 ? (
                                                        <div className="space-y-3">
                                                            {postoperativeHandoverChecklists.map((chk) => (
                                                                <div key={chk._id} className="border border-purple-200 rounded-lg bg-white p-4 flex justify-between items-center shadow-sm hover:shadow transition">
                                                                    <div>
                                                                        <p className="font-bold text-gray-800 text-sm">{t('Postoperative Handover Checklist')}</p>
                                                                        <p className="text-xs text-gray-600 mt-1">
                                                                            {t('Patient')}: <span className="font-semibold">{chk.firstName} {chk.lastName}</span> |
                                                                            {t('Filled by')}: <span className="font-semibold">{chk.filledBy}</span> | {t('Date')}: <span className="font-semibold">{chk.filledAt ? new Date(chk.filledAt).toLocaleString(dateLocale) : t('N/A')}</span>
                                                                        </p>
                                                                    </div>
                                                                    <div className="flex gap-2">
                                                                        <button
                                                                            onClick={() => { setPostoperativeHandoverForm({ ...chk }); setEditingPostoperativeHandoverChecklist(chk._id); setShowPostoperativeHandoverModal(true); }}
                                                                            className="text-purple-600 hover:text-purple-800 flex items-center gap-1 px-3 py-2 border border-purple-600 rounded hover:bg-purple-50 text-xs font-semibold"
                                                                        >
                                                                            <FaEdit /> {t('Edit / View')}
                                                                        </button>
                                                                        <button
                                                                            onClick={() => printPostoperativeHandoverChecklist(chk)}
                                                                            className="text-blue-600 hover:text-blue-800 flex items-center gap-1 px-3 py-2 border border-blue-600 rounded hover:bg-blue-50 text-xs font-semibold"
                                                                        >
                                                                            <FaPrint /> {t('Print')}
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <p className="text-sm text-gray-400 italic mb-6">{t('No postoperative handover checklists recorded yet.')}</p>
                                                    )}
                                                </div>


                                            </div>
                                        )}

                                        {/* Inpatient Notes Tab - unified tab for ward round notes & theatre operation notes */}
                                        {activeTab === 'notes' && (
                                            <div>
                                                {/* Header: title + action buttons */}
                                                <div className="flex flex-wrap justify-between items-center mb-5 gap-3">
                                                    <h3 className="text-xl font-bold text-gray-800">{t('Inpatient Notes')}</h3>
                                                    <div className="flex flex-wrap gap-2">

                                                        {/* Add Ward Round Note button â€” doctors & nurses */}
                                                        {['doctor', 'nurse'].includes(user.role) && (
                                                            <button
                                                                onClick={() => setShowWardRoundModal(true)}
                                                                disabled={!canEdit}
                                                                className={`px-4 py-2 rounded flex items-center gap-2 text-sm ${!canEdit ? 'bg-gray-300 cursor-not-allowed text-gray-500' : 'bg-teal-600 text-white hover:bg-teal-700'
                                                                    }`}
                                                            >
                                                                <FaPlus /> {t('Add Ward Round Note')}
                                                            </button>
                                                        )}
                                                        {/* Discharge button */}
                                                        {!(encounter.encounterStatus === 'discharged' || encounter.status === 'Discharged') && (
                                                            <button
                                                                onClick={handleDischarge}
                                                                disabled={!canEdit}
                                                                className={`px-4 py-2 rounded flex items-center gap-2 text-sm ${!canEdit ? 'bg-gray-300 cursor-not-allowed text-gray-500' : 'bg-red-600 text-white hover:bg-red-700'
                                                                    }`}
                                                            >
                                                                <FaTimes />
                                                                {encounter.encounterStatus === 'admitted' ? t('Discharge Patient') : t('Mark as Discharged')}
                                                            </button>
                                                        )}
                                                        {(encounter.encounterStatus === 'discharged' || encounter.status === 'Discharged') && (
                                                            <div className="px-4 py-2 bg-green-600 text-white rounded flex items-center gap-2 text-sm">
                                                                <FaTimes /> {t('Discharged')}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Admission / Discharge Info Banner */}
                                                {(encounter.ward || encounter.encounterStatus === 'discharged' || encounter.status === 'Discharged' || Boolean(encounter.dischargeNotes)) && (
                                                    <div className={`p-4 rounded mb-5 border ${(encounter.encounterStatus === 'discharged' || encounter.status === 'Discharged') ? 'bg-green-50 border-green-200' : 'bg-blue-50 border-blue-200'}`}>
                                                        <p className={`font-semibold ${(encounter.encounterStatus === 'discharged' || encounter.status === 'Discharged') ? 'text-green-800' : 'text-blue-800'}`}>
                                                            <FaProcedures className="inline mr-2" />
                                                            {(encounter.encounterStatus === 'discharged' || encounter.status === 'Discharged') ? t('Discharge Record') : `${t('Admitted In')}:`}
                                                        </p>
                                                        <p className="text-sm text-gray-700 ml-6 mt-1">
                                                            {t('Ward')}: {typeof encounter.ward === 'object' && encounter.ward?.name ? encounter.ward.name : (typeof encounter.ward === 'string' ? `ID: ${encounter.ward}` : t('N/A'))} | {t('Bed')}: {encounter.bed || t('N/A')} | {t('Admitted On')}: {encounter.admissionDate ? new Date(encounter.admissionDate).toLocaleString(dateLocale) : t('N/A')}
                                                        </p>
                                                        {(encounter.encounterStatus === 'discharged' || encounter.status === 'Discharged' || Boolean(encounter.dischargeNotes)) && (
                                                            <div className="mt-3 pt-3 border-t border-green-200 space-y-3">
                                                                <div className="flex flex-wrap gap-4 text-sm">
                                                                    <span className="text-green-800 font-semibold">
                                                                        ✓ {t('Discharged On')}: {encounter.dischargeDate ? new Date(encounter.dischargeDate).toLocaleString(dateLocale) : (encounter.updatedAt ? new Date(encounter.updatedAt).toLocaleString(dateLocale) : t('N/A'))}
                                                                    </span>
                                                                    {encounter.dischargedBy?.name && (
                                                                        <span className="text-gray-600">
                                                                            {t('By')}: <span className="font-semibold text-gray-800">{encounter.dischargedBy.name}</span>
                                                                            {encounter.dischargedBy.role && <span className="ml-1 text-xs bg-gray-200 text-gray-700 px-2 py-0.5 rounded-full capitalize">{translateRole(encounter.dischargedBy.role)}</span>}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                {encounter.dischargeNotes ? (
                                                                    <div className="bg-white rounded-lg border border-green-300 overflow-hidden">
                                                                        <div className="bg-green-600 text-white px-3 py-2 text-xs font-semibold flex items-center gap-2">
                                                                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                                                                            {t('DISCHARGE SUMMARY')}
                                                                        </div>
                                                                        <p className="text-sm text-gray-700 p-3 whitespace-pre-wrap">{encounter.dischargeNotes}</p>
                                                                    </div>
                                                                ) : (
                                                                    <div className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded px-3 py-2">
                                                                        ⚠ {t('No discharge summary was recorded for this encounter.')}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                )}

                                                {/* Edit Encounter Status Modal */}
                                                {showEditEncounterModal && (
                                                    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                                                        <div className="bg-white p-6 rounded shadow-lg w-96">
                                                            <h3 className="text-lg font-semibold mb-4">{t('Edit Encounter Status')}</h3>
                                                            <label className="block mb-2">{t('Encounter Status')}</label>
                                                            <select
                                                                className="w-full border rounded p-2 mb-4"
                                                                value={editEncounterStatus}
                                                                onChange={(e) => setEditEncounterStatus(e.target.value)}
                                                            >
                                                                <option value="admitted">{t('Admitted')}</option>
                                                                <option value="in_progress">{t('In Progress')}</option>
                                                                <option value="with_doctor">{t('With Doctor')}</option>
                                                                <option value="in_nursing">{t('In Nursing')}</option>
                                                                <option value="in_lab">{t('In Lab')}</option>
                                                                <option value="in_radiology">{t('In Radiology')}</option>
                                                                <option value="in_pharmacy">{t('In Pharmacy')}</option>
                                                                <option value="discharged">{t('Discharged')}</option>
                                                            </select>
                                                            <div className="flex justify-end space-x-2">
                                                                <button className="px-4 py-2 bg-gray-300 rounded hover:bg-gray-400" onClick={() => setShowEditEncounterModal(false)}>{t('Cancel')}</button>
                                                                <button className="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700" onClick={handleEditEncounterSave}>{t('Save')}</button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                )}

                                                {/* â”€â”€ SECTION 1: Ward Round Notes â”€â”€ */}
                                                <div className="mb-8">
                                                    <div className="flex items-center gap-2 mb-3">
                                                        <FaNotesMedical className="text-teal-600" />
                                                        <h4 className="text-base font-bold text-teal-700">{t('Ward Round Notes')}</h4>
                                                        <span className="text-xs bg-teal-100 text-teal-700 px-2 py-0.5 rounded-full font-semibold">{wardRoundNotes.length}</span>
                                                    </div>
                                                    {wardRoundNotes.length > 0 ? (
                                                        <div className="space-y-3">
                                                            {[...wardRoundNotes].reverse().map((note, idx) => (
                                                                <div key={idx} className="bg-teal-50 p-4 rounded-lg border border-teal-200">
                                                                    <p className="whitespace-pre-wrap text-gray-800 text-sm">{note.text}</p>
                                                                    <div className="mt-2 text-xs text-gray-500 flex justify-between border-t border-teal-200 pt-2">
                                                                        <span>{t('By')}: {note.author} ({translateRole(note.role)})</span>
                                                                        <span>{new Date(note.createdAt).toLocaleString(dateLocale)}</span>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <p className="text-sm text-gray-400 italic">{t('No ward round notes recorded yet.')}</p>
                                                    )}
                                                </div>



                                                {/* â”€â”€ SECTION 3: General Inpatient Notes (legacy) â”€â”€ */}
                                                {clinicalNotes.length > 0 && (
                                                    <div className="mb-4">
                                                        <div className="flex items-center gap-2 mb-3">
                                                            <FaFileMedical className="text-yellow-600" />
                                                            <h4 className="text-base font-bold text-yellow-700">{t('General Notes')}</h4>
                                                            <span className="text-xs bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded-full font-semibold">{clinicalNotes.length}</span>
                                                        </div>
                                                        <div className="space-y-3">
                                                            {clinicalNotes.map((note, index) => (
                                                                <div key={index} className="bg-yellow-50 p-4 rounded-lg border border-yellow-200">
                                                                    <p className="whitespace-pre-wrap text-gray-800 text-sm">{note.text}</p>
                                                                    <div className="mt-2 text-xs text-gray-500 flex justify-between border-t border-yellow-200 pt-2">
                                                                        <span>{t('By')}: {note.author} ({translateRole(note.role)})</span>
                                                                        <span>{new Date(note.createdAt).toLocaleString(dateLocale)}</span>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Empty state */}
                                                {wardRoundNotes.length === 0 && theatreNotes.length === 0 && clinicalNotes.length === 0 && (
                                                    <p className="text-gray-400 italic text-sm">{t('No inpatient notes recorded yet. Use the buttons above to add ward round or theatre operation notes.')}</p>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>
                    )}
                </div>
            </div >

            {/* Add Note Modal */}
            {
                showNoteModal && (
                    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                        <div className="bg-white rounded-lg p-6 w-full max-w-lg">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-xl font-bold">{t('Add Clinical Note')}</h3>
                                <button onClick={() => setShowNoteModal(false)} className="text-gray-500 hover:text-gray-700">
                                    <FaTimes size={24} />
                                </button>
                            </div>
                            <textarea
                                className="w-full border p-3 rounded mb-4"
                                rows="5"
                                placeholder={t('Enter clinical note...')}
                                value={newNote}
                                onChange={(e) => setNewNote(e.target.value)}
                            />
                            <div className="flex justify-end gap-2">
                                <button
                                    onClick={() => setShowNoteModal(false)}
                                    className="bg-gray-300 text-gray-700 px-4 py-2 rounded hover:bg-gray-400"
                                >
                                    {t('Cancel')}
                                </button>
                                <button
                                    onClick={handleAddNote}
                                    className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
                                >
                                    {t('Save Note')}
                                </button>
                            </div>
                        </div>
                    </div>
                )
            }

            {/* Add Ward Round Note Modal */}
            {showWardRoundModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-6 w-full max-w-lg">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-xl font-bold text-teal-700">{t('Add Ward Round Note')}</h3>
                            <button onClick={() => { setShowWardRoundModal(false); setNewWardRoundNote(''); }} className="text-gray-500 hover:text-gray-700">
                                <FaTimes size={24} />
                            </button>
                        </div>
                        <textarea
                            className="w-full border p-3 rounded mb-4 focus:ring-2 focus:ring-teal-400"
                            rows="6"
                            placeholder={t('Enter ward round note...')}
                            value={newWardRoundNote}
                            onChange={(e) => setNewWardRoundNote(e.target.value)}
                        />
                        <div className="flex justify-end gap-2">
                            <button
                                onClick={() => { setShowWardRoundModal(false); setNewWardRoundNote(''); }}
                                className="bg-gray-300 text-gray-700 px-4 py-2 rounded hover:bg-gray-400"
                            >
                                {t('Cancel')}
                            </button>
                            <button
                                onClick={async () => {
                                    if (!newWardRoundNote.trim() || !encounter) return;
                                    try {
                                        setLoading(true);
                                        const config = { headers: { Authorization: `Bearer ${user.token}` } };
                                        const { data } = await axios.post(
                                            `${backendUrl}/api/visits/${encounter._id}/ward-round-notes`,
                                            { text: newWardRoundNote },
                                            config
                                        );
                                        setWardRoundNotes(data);
                                        setNewWardRoundNote('');
                                        setShowWardRoundModal(false);
                                        toast.success(t('Ward round note added'));
                                    } catch (error) {
                                        toast.error(error.response?.data?.message || t('Error adding ward round note'));
                                    } finally {
                                        setLoading(false);
                                    }
                                }}
                                className="bg-teal-600 text-white px-4 py-2 rounded hover:bg-teal-700"
                            >
                                {t('Save Note')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Theatre Operation Note Modal */}
            {showTheatreModal && (
                <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[95vh] overflow-y-auto">
                        {/* Modal Header */}
                        <div className="bg-red-700 text-white px-6 py-4 flex justify-between items-center rounded-t-xl sticky top-0 z-10 shadow-md">
                            <h3 className="text-xl font-bold flex items-center gap-2">
                                <FaProcedures /> {editingTheatreNote ? t('Edit Operation Note') : t('New Theatre Operation Note')}
                            </h3>
                            <button onClick={() => { setShowTheatreModal(false); setEditingTheatreNote(null); }} className="hover:text-red-200">
                                <FaTimes size={24} />
                            </button>
                        </div>

                        <div className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">{t('Diagnosis (Pre-op)')}</label>
                                <textarea
                                    rows="2"
                                    className="w-full border rounded p-2.5 text-sm focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none transition"
                                    placeholder={t('Pre-operative Diagnosis')}
                                    value={theatreNoteForm.preOperativeDiagnosis || ''}
                                    onChange={e => setTheatreNoteForm(p => ({ ...p, preOperativeDiagnosis: e.target.value }))}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">{t('Diagnosis (Operative)')}</label>
                                <textarea
                                    rows="2"
                                    className="w-full border rounded p-2.5 text-sm focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none transition"
                                    placeholder={t('Post-operative / Operative Diagnosis')}
                                    value={theatreNoteForm.postOperativeDiagnosis || ''}
                                    onChange={e => setTheatreNoteForm(p => ({ ...p, postOperativeDiagnosis: e.target.value }))}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">{t('Operative')}</label>
                                <textarea
                                    rows="2"
                                    className="w-full border rounded p-2.5 text-sm focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none transition"
                                    placeholder={t('Procedure Performed')}
                                    value={theatreNoteForm.procedurePerformed || ''}
                                    onChange={e => setTheatreNoteForm(p => ({ ...p, procedurePerformed: e.target.value }))}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">{t('Surgeon')}</label>
                                <input
                                    type="text"
                                    className="w-full border rounded p-2.5 text-sm focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none transition"
                                    placeholder={t('Lead Surgeon')}
                                    value={theatreNoteForm.leadSurgeon || ''}
                                    onChange={e => setTheatreNoteForm(p => ({ ...p, leadSurgeon: e.target.value }))}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">{t('Assistant(s)')}</label>
                                <input
                                    type="text"
                                    className="w-full border rounded p-2.5 text-sm focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none transition"
                                    placeholder={t('Assistant Surgeon(s)')}
                                    value={theatreNoteForm.assistantSurgeons || ''}
                                    onChange={e => setTheatreNoteForm(p => ({ ...p, assistantSurgeons: e.target.value }))}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">{t('Anaesthetist')}</label>
                                <input
                                    type="text"
                                    className="w-full border rounded p-2.5 text-sm focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none transition"
                                    placeholder={t('Anaesthetist')}
                                    value={theatreNoteForm.anaesthetist || ''}
                                    onChange={e => setTheatreNoteForm(p => ({ ...p, anaesthetist: e.target.value }))}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">{t('Anaesthetic')}</label>
                                <input
                                    type="text"
                                    className="w-full border rounded p-2.5 text-sm focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none transition"
                                    placeholder={t('Anaesthesia Type (e.g. General, Spinal)')}
                                    value={theatreNoteForm.anaesthesiaType || ''}
                                    onChange={e => setTheatreNoteForm(p => ({ ...p, anaesthesiaType: e.target.value }))}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">{t('Scrub Nurse')}</label>
                                <input
                                    type="text"
                                    className="w-full border rounded p-2.5 text-sm focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none transition"
                                    placeholder={t('Scrub Nurse')}
                                    value={theatreNoteForm.scrubNurse || ''}
                                    onChange={e => setTheatreNoteForm(p => ({ ...p, scrubNurse: e.target.value }))}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">{t('Date')}</label>
                                <input
                                    type="date"
                                    className="w-full border rounded p-2.5 text-sm focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none transition"
                                    value={theatreNoteForm.dateOfSurgery ? theatreNoteForm.dateOfSurgery.toString().slice(0, 10) : ''}
                                    onChange={e => setTheatreNoteForm(p => ({ ...p, dateOfSurgery: e.target.value }))}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">{t('Findings')}:</label>
                                <textarea
                                    rows="5"
                                    className="w-full border rounded p-2.5 text-sm focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none transition"
                                    placeholder={t('Operative Findings...')}
                                    value={theatreNoteForm.operativeFindings || ''}
                                    onChange={e => setTheatreNoteForm(p => ({ ...p, operativeFindings: e.target.value }))}
                                />
                            </div>
                        </div>

                        {/* Footer Actions */}
                        <div className="sticky bottom-0 bg-gray-50 border-t px-6 py-4 flex justify-end gap-3 rounded-b-xl shadow-md z-20">
                            <button
                                onClick={() => { setShowTheatreModal(false); setEditingTheatreNote(null); }}
                                className="bg-gray-200 text-gray-700 px-5 py-2 rounded hover:bg-gray-300 font-semibold"
                            >
                                {t('Cancel')}
                            </button>
                            <button
                                onClick={async () => {
                                    if (!encounter) return;
                                    try {
                                        setLoading(true);
                                        const config = { headers: { Authorization: `Bearer ${user.token}` } };
                                        const payload = { ...theatreNoteForm };
                                        if (editingTheatreNote) payload._id = editingTheatreNote;
                                        const { data } = await axios.post(
                                            `${backendUrl}/api/visits/${encounter._id}/theatre-notes`,
                                            payload,
                                            config
                                        );
                                        setTheatreNotes(data.theatreNotes || data);
                                        setShowTheatreModal(false);
                                        setEditingTheatreNote(null);
                                        toast.success(t('Theatre note saved successfully'));
                                    } catch (error) {
                                        toast.error(error.response?.data?.message || t('Error saving theatre note'));
                                    } finally {
                                        setLoading(false);
                                    }
                                }}
                                className="bg-red-600 text-white px-5 py-2 rounded hover:bg-red-700 font-semibold shadow-md hover:shadow-lg transition"
                            >
                                {t('Save Operation Note')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Postoperative Handover Checklist Modal */}
            {showPostoperativeHandoverModal && (
                <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[95vh] overflow-y-auto flex flex-col">
                        <div className="bg-purple-700 text-white px-6 py-4 flex justify-between items-center rounded-t-xl sticky top-0 z-20 shadow-md">
                            <h3 className="text-xl font-bold flex items-center gap-2"><FaCheckCircle /> {t('Postoperative Handover Checklist')}</h3>
                            <button onClick={() => { setShowPostoperativeHandoverModal(false); setEditingPostoperativeHandoverChecklist(null); }} className="text-white hover:text-red-300 text-2xl font-bold">&times;</button>
                        </div>
                        <div className="p-6 space-y-5">
                            {/* Section 1 */}
                            <h4 className="text-md font-bold text-purple-700 border-b pb-1">{t('1. Patient Specific Information')}</h4>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Patient Number')}</label>
                                    <input type="text" value={postoperativeHandoverForm.patientNumber || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, patientNumber: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Age')}</label>
                                    <input type="text" value={postoperativeHandoverForm.age || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, age: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">{t('First Name')}</label>
                                    <input type="text" value={postoperativeHandoverForm.firstName || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, firstName: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Last Name')}</label>
                                    <input type="text" value={postoperativeHandoverForm.lastName || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, lastName: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Allergy Status')}</label>
                                    <input type="text" value={postoperativeHandoverForm.allergyStatus || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, allergyStatus: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Diagnosis')}</label>
                                    <input type="text" value={postoperativeHandoverForm.diagnosis || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, diagnosis: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Procedure')}</label>
                                <input type="text" value={postoperativeHandoverForm.procedure || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, procedure: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Current Patient Status')}</label>
                                    <select value={postoperativeHandoverForm.currentPatientStatusSelect || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, currentPatientStatusSelect: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400">
                                        <option value="">{t('Please Select')}</option>
                                        <option value="Drowsy">{t('Drowsy')}</option>
                                        <option value="Unconscious">{t('Unconscious')}</option>
                                        <option value="In serious pain">{t('In serious pain')}</option>
                                        <option value="Fully awake, conscious and doing well">{t('Fully awake, conscious and doing well')}</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Current Patient Status (Details)')}</label>
                                    <input type="text" value={postoperativeHandoverForm.currentPatientStatusDetails || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, currentPatientStatusDetails: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-orange-700 mb-1">{t('Has the zonal/ward nurse recorded the vital signs of the patient in the EMR?')}</label>
                                <select value={postoperativeHandoverForm.vitalsRecordedInEmr || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, vitalsRecordedInEmr: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400">
                                    <option value="">{t('Please Select')}</option>
                                    <option value="yes">{t('Yes')}</option>
                                    <option value="no">{t('No')}</option>
                                </select>
                            </div>

                            {/* Section 2 */}
                            <h4 className="text-md font-bold text-purple-700 border-b pb-1 pt-3">{t('2. Anaesthetic Information')}</h4>
                            <div>
                                <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Anaesthesia Type')}</label>
                                <select value={postoperativeHandoverForm.anaesthesiaType || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, anaesthesiaType: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400">
                                    <option value="">{t('Please Select')}</option>
                                    <option value="GA (General Anaesthesia)">{t('GA (General Anaesthesia)')}</option>
                                    <option value="LA (Local Anaesthesia)">{t('LA (Local Anaesthesia)')}</option>
                                    <option value="Spinal">{t('Spinal')}</option>
                                    <option value="Epidural">{t('Epidural')}</option>
                                    <option value="CSE (Combined Spinal and Epidural)">{t('CSE (Combined Spinal and Epidural)')}</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-orange-700 mb-1">{t('Intraoperative anaesthetic course and any complications')}</label>
                                <textarea rows={3} value={postoperativeHandoverForm.intraoperativeAnaestheticCourse || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, intraoperativeAnaestheticCourse: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 resize-y" />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-1">{t('Is a postoperative blood transfusion required?')}</label>
                                <input type="text" value={postoperativeHandoverForm.postoperativeBloodTransfusionRequired || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, postoperativeBloodTransfusionRequired: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-orange-700 mb-1">{t('Medications given in theatre')}</label>
                                <textarea rows={3} value={postoperativeHandoverForm.medicationsGivenInTheatre || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, medicationsGivenInTheatre: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 resize-y" />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-orange-700 mb-1">{t('Plan for monitoring (Vitals parameter range and action)')}</label>
                                <textarea rows={3} value={postoperativeHandoverForm.planForMonitoring || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, planForMonitoring: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 resize-y" />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-orange-700 mb-1">{t('Plan for intravenous fluids')}</label>
                                <textarea rows={3} value={postoperativeHandoverForm.planForIntravenousFluids || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, planForIntravenousFluids: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 resize-y" />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-orange-700 mb-1">{t('Plan for pain relief')}</label>
                                <textarea rows={3} value={postoperativeHandoverForm.planForPainRelief || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, planForPainRelief: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 resize-y" />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-orange-700 mb-1">{t('Plan for lines, eg- central venous, arterial')}</label>
                                <textarea rows={3} value={postoperativeHandoverForm.planForLines || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, planForLines: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 resize-y" />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-orange-700 mb-1">{t('Any postoperative investigations required?')}</label>
                                <textarea rows={3} value={postoperativeHandoverForm.postoperativeInvestigationsRequired || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, postoperativeInvestigationsRequired: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 resize-y" />
                            </div>

                            {/* Section 3 */}
                            <h4 className="text-md font-bold text-purple-700 border-b pb-1 pt-3">{t('3. Surgical Information')}</h4>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Consultant Surgeon')}</label>
                                    <input type="text" value={postoperativeHandoverForm.consultantSurgeon || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, consultantSurgeon: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Duration of Surgery')}</label>
                                    <input type="text" value={postoperativeHandoverForm.durationOfSurgery || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, durationOfSurgery: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-orange-700 mb-1">{t('Intraoperative surgical course and any complications')}</label>
                                <textarea rows={3} value={postoperativeHandoverForm.intraoperativeSurgicalCourse || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, intraoperativeSurgicalCourse: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 resize-y" />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-orange-700 mb-1">{t('How much blood was lost (if any)? Any blood transfusions during surgery? If so, how many pints?')}</label>
                                <textarea rows={3} value={postoperativeHandoverForm.bloodLossTransfusions || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, bloodLossTransfusions: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 resize-y" />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-orange-700 mb-1">{t('Plan for nasogastric tube/feeding')}</label>
                                <textarea rows={3} value={postoperativeHandoverForm.planForNasogastricTube || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, planForNasogastricTube: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 resize-y" />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-orange-700 mb-1">{t('DVT prophylaxis plan')}</label>
                                <textarea rows={3} value={postoperativeHandoverForm.dvtProphylaxisPlan || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, dvtProphylaxisPlan: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 resize-y" />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-orange-700 mb-1">{t('Antibiotic plan')}</label>
                                <textarea rows={3} value={postoperativeHandoverForm.antibioticPlan || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, antibioticPlan: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 resize-y" />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Consultant Anaesthesiologist First Name')}</label>
                                    <input type="text" value={postoperativeHandoverForm.consultantAnaesthesiologistFirstName || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, consultantAnaesthesiologistFirstName: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Consultant Anaesthesiologist Last Name')}</label>
                                    <input type="text" value={postoperativeHandoverForm.consultantAnaesthesiologistLastName || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, consultantAnaesthesiologistLastName: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Nurse Anaesthetist First Name')}</label>
                                    <input type="text" value={postoperativeHandoverForm.nurseAnaesthetistFirstName || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, nurseAnaesthetistFirstName: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Nurse Anaesthetist Last Name')}</label>
                                    <input type="text" value={postoperativeHandoverForm.nurseAnaesthetistLastName || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, nurseAnaesthetistLastName: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Zonal/Ward Nurse First Name')}</label>
                                    <input type="text" value={postoperativeHandoverForm.zonalWardNurseFirstName || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, zonalWardNurseFirstName: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Zonal/Ward Nurse Last Name')}</label>
                                    <input type="text" value={postoperativeHandoverForm.zonalWardNurseLastName || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, zonalWardNurseLastName: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Filled by')}</label>
                                <input type="text" value={postoperativeHandoverForm.filledBy || ''} onChange={e => setPostoperativeHandoverForm(f => ({ ...f, filledBy: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
                            </div>
                        </div>
                        <div className="px-6 py-4 border-t bg-gray-50 flex justify-end gap-3 rounded-b-xl sticky bottom-0">
                            <button onClick={() => { setShowPostoperativeHandoverModal(false); setEditingPostoperativeHandoverChecklist(null); }} className="px-5 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-100 text-sm font-semibold">{t('Cancel')}</button>
                            <button onClick={handleSavePostoperativeHandoverChecklist} className="px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 text-sm font-semibold">{t('Save Checklist')}</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Pre-Anaesthesia Checklist Modal */}
            {showPreAnaesthesiaModal && (
                <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[95vh] overflow-y-auto flex flex-col">
                        <div className="bg-teal-700 text-white px-6 py-4 flex justify-between items-center rounded-t-xl sticky top-0 z-20 shadow-md">
                            <h3 className="text-xl font-bold flex items-center gap-2"><FaCheckCircle /> {t('Pre-Anaesthesia Checklist')}</h3>
                            <button onClick={() => { setShowPreAnaesthesiaModal(false); setEditingPreAnaesthesiaChecklist(null); }} className="text-white hover:text-red-300 text-2xl font-bold">&times;</button>
                        </div>
                        <div className="p-6 space-y-5">
                            {/* Name + MRN */}
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">{t('First Name')}</label>
                                    <input type="text" value={preAnaesthesiaForm.firstName || ''} onChange={e => setPreAnaesthesiaForm(f => ({ ...f, firstName: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400" />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Last Name')}</label>
                                    <input type="text" value={preAnaesthesiaForm.lastName || ''} onChange={e => setPreAnaesthesiaForm(f => ({ ...f, lastName: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400" />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Patient Number (MRN)')}</label>
                                    <input type="text" value={preAnaesthesiaForm.patientMRN || ''} onChange={e => setPreAnaesthesiaForm(f => ({ ...f, patientMRN: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400" />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Filled by')}</label>
                                    <input type="text" value={preAnaesthesiaForm.filledBy || ''} onChange={e => setPreAnaesthesiaForm(f => ({ ...f, filledBy: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400" />
                                </div>
                            </div>

                            {/* Dropdown fields helper */}
                            {[
                                { key: 'historyClinicalExamSignificant', label: 'Has anything significant been identified in the history and/or clinical examination?' },
                                { key: 'abnormalitiesWarrantInvestigation', label: 'Do any abnormalities warrant further investigation?' },
                                { key: 'abnormalitiesCanBeStabilised', label: 'Can any abnormalities be stabilised prior to anaesthesia?' },
                                { key: 'premedication', label: 'Would the patient benefit from premedication?' },
                                { key: 'facilitiesAvailable', label: 'Are the required facilities, personnel & medications available?' },
                            ].map(({ key, label }) => (
                                <div key={key}>
                                    <label className="block text-sm font-semibold text-orange-700 mb-1">{t(label)}</label>
                                    <select value={preAnaesthesiaForm[key] || ''} onChange={e => setPreAnaesthesiaForm(f => ({ ...f, [key]: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400">
                                        <option value="">{t('Please Select')}</option>
                                    <option value="yes">{t('Yes')}</option>
                                    <option value="no">{t('No')}</option>
                                    </select>
                                </div>
                            ))}

                            {/* Textarea fields */}
                            {[
                                { key: 'historyClinicalExamDetails', label: 'If yes, then explain exactly what was identified' },
                                { key: 'specificInvestigationsDetails', label: 'If yes, then which specific investigations need to be requested?' },
                                { key: 'anticipatedComplications', label: 'What complications are anticipated during anaesthesia?' },
                                { key: 'complicationManagement', label: 'How can these complications be managed?' },
                                { key: 'painManagement', label: 'How will any pain associated with the procedure be managed?' },
                                { key: 'anaesthesiaInductionMaintenance', label: 'How will anaesthesia be induced & maintained?' },
                                { key: 'patientMonitoring', label: 'How will the patient be monitored?' },
                                { key: 'bodyTemperatureMaintenance', label: "How will the patient's body temperature be maintained?" },
                                { key: 'postAnaestheticManagement', label: 'How will the patient be managed in the post-anaesthetic period?' },
                                { key: 'unavailableResourcesDetails', label: 'If not, then list what or who is currently unavailable and whether it is appropriate to proceed with the surgery' },
                            ].map(({ key, label }) => (
                                <div key={key}>
                                    <label className="block text-sm font-semibold text-orange-700 mb-1">{t(label)}</label>
                                    <textarea rows={3} value={preAnaesthesiaForm[key] || ''} onChange={e => setPreAnaesthesiaForm(f => ({ ...f, [key]: e.target.value }))} className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400 resize-y" />
                                </div>
                            ))}
                        </div>
                        <div className="px-6 py-4 border-t bg-gray-50 flex justify-end gap-3 rounded-b-xl sticky bottom-0">
                            <button onClick={() => { setShowPreAnaesthesiaModal(false); setEditingPreAnaesthesiaChecklist(null); }} className="px-5 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-100 text-sm font-semibold">{t('Cancel')}</button>
                            <button onClick={handleSavePreAnaesthesiaChecklist} className="px-6 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700 text-sm font-semibold">{t('Save Checklist')}</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Anaesthetic Machine / Medication & Equipment Checklist Modal */}
            {showChecklistModal && (
                <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[95vh] overflow-y-auto flex flex-col">
                        <div className="bg-indigo-700 text-white px-6 py-4 flex justify-between items-center rounded-t-xl sticky top-0 z-20 shadow-md">
                            <h3 className="text-xl font-bold flex items-center gap-2">
                                <FaCheckCircle /> {t('Anaesthetic Machine / Medication & Equipment Checklist')}
                            </h3>
                            <button onClick={() => { setShowChecklistModal(false); setEditingChecklist(null); }} className="text-white hover:text-red-300 text-2xl font-bold">&times;</button>
                        </div>
                        <div className="p-6 space-y-6">
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-1">{t('Filled by (Name)')}</label>
                                <input
                                    type="text"
                                    value={checklistForm.filledBy || ''}
                                    onChange={e => setChecklistForm(f => ({ ...f, filledBy: e.target.value }))}
                                    className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                                    placeholder={t('Enter name of person filling this form')}
                                />
                            </div>
                            <div>
                                <h4 className="font-bold text-indigo-700 text-base mb-3 border-b border-indigo-200 pb-1">{t('Section 1: Anaesthetic Machine')}</h4>
                                <table className="w-full text-sm border-collapse">
                                    <thead>
                                        <tr className="bg-indigo-50">
                                            <th className="text-left px-3 py-2 border border-gray-200 font-semibold text-gray-700">{t('Item')}</th>
                                            <th className="px-3 py-2 border border-gray-200 font-semibold text-gray-700 text-center w-20">{t('Yes')}</th>
                                            <th className="px-3 py-2 border border-gray-200 font-semibold text-gray-700 text-center w-20">{t('No')}</th>
                                            <th className="px-3 py-2 border border-gray-200 font-semibold text-gray-700 text-center w-32">{t('Not Applicable')}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {anaestheticMachineItems.map((item, i) => (
                                            <tr key={item.key} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                                                <td className="px-3 py-2 border border-gray-200 text-gray-800">{t(item.label)}</td>
                                                {['yes', 'no', 'na'].map(val => (
                                                    <td key={val} className="px-3 py-2 border border-gray-200 text-center">
                                                        <input type="radio" name={item.key} value={val} checked={checklistForm[item.key] === val} onChange={() => setChecklistForm(f => ({ ...f, [item.key]: val }))} className="w-4 h-4 accent-indigo-600" />
                                                    </td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <div>
                                <h4 className="font-bold text-indigo-700 text-base mb-3 border-b border-indigo-200 pb-1">{t('Section 2: Medications / Equipment')}</h4>
                                <table className="w-full text-sm border-collapse">
                                    <thead>
                                        <tr className="bg-indigo-50">
                                            <th className="text-left px-3 py-2 border border-gray-200 font-semibold text-gray-700">{t('Item')}</th>
                                            <th className="px-3 py-2 border border-gray-200 font-semibold text-gray-700 text-center w-20">{t('Yes')}</th>
                                            <th className="px-3 py-2 border border-gray-200 font-semibold text-gray-700 text-center w-20">{t('No')}</th>
                                            <th className="px-3 py-2 border border-gray-200 font-semibold text-gray-700 text-center w-32">{t('Not Applicable')}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {medicationsEquipmentItems.map((item, i) => (
                                            <tr key={item.key} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                                                <td className="px-3 py-2 border border-gray-200 text-gray-800">{t(item.label)}</td>
                                                {['yes', 'no', 'na'].map(val => (
                                                    <td key={val} className="px-3 py-2 border border-gray-200 text-center">
                                                        <input type="radio" name={item.key} value={val} checked={checklistForm[item.key] === val} onChange={() => setChecklistForm(f => ({ ...f, [item.key]: val }))} className="w-4 h-4 accent-indigo-600" />
                                                    </td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                        <div className="px-6 py-4 border-t bg-gray-50 flex justify-end gap-3 rounded-b-xl sticky bottom-0">
                            <button onClick={() => { setShowChecklistModal(false); setEditingChecklist(null); }} className="px-5 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-100 text-sm font-semibold">{t('Cancel')}</button>
                            <button onClick={handleSaveChecklist} className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm font-semibold">{t('Save Checklist')}</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Surgical Consent Form Modal */}
            {showConsentModal && (
                <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[95vh] overflow-y-auto flex flex-col">
                        {/* Modal Header */}
                        <div className="bg-indigo-700 text-white px-6 py-4 flex justify-between items-center rounded-t-xl sticky top-0 z-20 shadow-md">
                            <h3 className="text-xl font-bold flex items-center gap-2">
                                <FaFileAlt /> {t('Surgical Consent Registry')}
                            </h3>
                            <button
                                onClick={() => { setShowConsentModal(false); setConsentActiveNote(null); }}
                                className="hover:text-indigo-200 p-1"
                            >
                                <FaTimes size={24} />
                            </button>
                        </div>

                        {/* Modal Controls / Tabs */}
                        <div className="bg-gray-50 border-b px-6 py-3 flex flex-wrap justify-between items-center gap-4 sticky top-[60px] z-10">
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => setConsentTab('digital')}
                                    className={`px-4 py-2 text-sm font-semibold rounded-lg transition-all ${consentTab === 'digital'
                                        ? 'bg-indigo-600 text-white shadow-sm'
                                        : 'bg-white border text-gray-700 hover:bg-gray-100'
                                        }`}
                                >
                                    {t('Digital Consent Form')}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setConsentTab('upload')}
                                    className={`px-4 py-2 text-sm font-semibold rounded-lg transition-all ${consentTab === 'upload'
                                        ? 'bg-indigo-600 text-white shadow-sm'
                                        : 'bg-white border text-gray-700 hover:bg-gray-100'
                                        }`}
                                >
                                    {t('Upload Filled Form (PDF/Image)')}
                                </button>
                            </div>

                            <div className="flex gap-2">
                                {isConsentViewing && (
                                    <>
                                        {consentTab === 'digital' && (consentForm.patientSignatureName || consentForm.surgeonSignatureName || consentForm.guardianSignatureName || consentForm.anaesthetistSignatureName) && (
                                            <button
                                                type="button"
                                                onClick={handlePrintConsent}
                                                className="bg-gray-700 hover:bg-gray-800 text-white px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-1.5 transition"
                                            >
                                                <FaPrint /> {t('Print Form')}
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => setIsConsentViewing(false)}
                                            className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-1.5 transition"
                                        >
                                            <FaEdit /> {t('Edit Consent')}
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>

                        {/* Modal Body */}
                        <div className="p-6 flex-1 overflow-y-auto">
                            {isConsentViewing ? (
                                /* --- VIEW MODE --- */
                                <div className="space-y-6">
                                    {consentTab === 'digital' ? (
                                        /* Digital View (Structured layout resembling paper form) */
                                        (consentForm.patientSignatureName || consentForm.surgeonSignatureName || consentForm.guardianSignatureName || consentForm.anaesthetistSignatureName) ? (
                                            <div className="border p-8 rounded-xl bg-gray-50 shadow-inner max-w-3xl mx-auto space-y-6 text-gray-800">
                                                {/* Printed Header */}
                                                <div className="text-center border-b pb-4">
                                                    {hospitalSettings?.hospitalLogo && (
                                                        <img
                                                            src={hospitalSettings.hospitalLogo.startsWith('data:') || hospitalSettings.hospitalLogo.startsWith('http') ? hospitalSettings.hospitalLogo : `${backendUrl}/uploads/${hospitalSettings.hospitalLogo}`}
                                                            alt="Logo"
                                                            className="max-h-20 max-w-[150px] mx-auto object-contain mb-3"
                                                        />
                                                    )}
                                                    <h2 className="text-xl font-bold uppercase tracking-wider">{hospitalSettings?.hospitalName || t('Hospital Consent Registry')}</h2>
                                                    <p className="text-sm text-gray-500">{hospitalSettings?.address || ''}</p>
                                                    {hospitalSettings?.phone && <p className="text-xs text-gray-400">{t('Phone')}: {hospitalSettings.phone}</p>}
                                                </div>

                                                <h3 className="text-center text-lg font-bold uppercase underline">{t('Consent for Surgery/Procedures')}</h3>

                                                <div className="space-y-4 text-base leading-relaxed">
                                                    <p>
                                                        {t('I,')} <span className="font-bold underline px-1">{consentForm.patientName || t('N/A')}</span>,
                                                    </p>
                                                    <p>
                                                        {t('of')} <span className="font-bold underline px-1">{consentForm.patientAddress || t('N/A')}</span>,
                                                    </p>
                                                    <p>
                                                        {t('Hereby, after detailed explanation of the risks and benefits to me by')} Dr. <span className="font-bold underline px-1">{consentForm.physicianName || t('N/A')}</span>,
                                                    </p>
                                                    <p>
                                                        {t('Willingly consent to the procedure of')} <span className="font-bold underline px-1">{consentForm.procedureName || t('N/A')}</span> {t('on')} <span className="font-bold underline px-1">{consentForm.consentDate ? new Date(consentForm.consentDate).toLocaleDateString(dateLocale) : t('N/A')}</span>.
                                                    </p>
                                                    <p>
                                                        {t('Relationship to Patient')}: <span className="font-bold underline px-1">{consentForm.relationship ? translateRelationship(consentForm.relationship) : t('N/A')}</span>.
                                                    </p>
                                                    <p className="pt-2">
                                                        {t('I affirm that I clearly understand the language of presentation. The option to think over the procedure for a period before assenting was also presented to me.')}
                                                    </p>
                                                    <div className="pt-2">
                                                        <p className="font-bold">{t('I further affirm:')}</p>
                                                        <ul className="list-disc pl-5 space-y-1">
                                                            <li>{t('That explanation about this Surgery/procedure was first given to me at presentation date')} <span className="font-bold underline px-1">{consentForm.explanationDate ? new Date(consentForm.explanationDate).toLocaleDateString(dateLocale) : t('N/A')}</span>.</li>
                                                            <li>{t('That the extent of the procedure and mode of Anaesthesia are left to the discretion of the Physician, including the use of blood and/or its product.')}</li>
                                                            <li>{t('That any additional surgery or procedure to that described above will only be carried out if necessary and in my best interest and can be justified for medical reasons.')}</li>
                                                            <li>{t('I understand that an assurance has not been given that the operation will be performed by a particular surgeon.')}</li>
                                                        </ul>
                                                    </div>
                                                </div>

                                                {/* Signatures Display Grid */}
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t mt-6">
                                                    <div className="bg-white p-4 rounded border">
                                                        <p className="text-xs text-gray-500 uppercase font-bold mb-1">{t('Patient')}</p>
                                                        <p className="font-semibold text-sm">{consentForm.patientSignatureName || t('Not signed')}</p>
                                                        <p className="text-xs text-gray-400">{t('Date')}: {consentForm.patientSignatureDate ? new Date(consentForm.patientSignatureDate).toLocaleDateString(dateLocale) : t('N/A')}</p>
                                                    </div>
                                                    <div className="bg-white p-4 rounded border">
                                                        <p className="text-xs text-gray-500 uppercase font-bold mb-1">{t('Surgeon')}</p>
                                                        <p className="font-semibold text-sm">{consentForm.surgeonSignatureName || t('Not signed')}</p>
                                                        <p className="text-xs text-gray-400">{t('Date')}: {consentForm.surgeonSignatureDate ? new Date(consentForm.surgeonSignatureDate).toLocaleDateString(dateLocale) : t('N/A')}</p>
                                                    </div>
                                                    <div className="bg-white p-4 rounded border">
                                                        <p className="text-xs text-gray-500 uppercase font-bold mb-1">{t('Guardian/Witness')}</p>
                                                        <p className="font-semibold text-sm">{consentForm.guardianSignatureName || t('Not signed')}</p>
                                                        {consentForm.relationshipWithPatient && <p className="text-xs text-gray-600">{t('Relationship')}: {consentForm.relationshipWithPatient}</p>}
                                                        <p className="text-xs text-gray-400">{t('Date')}: {consentForm.guardianSignatureDate ? new Date(consentForm.guardianSignatureDate).toLocaleDateString(dateLocale) : t('N/A')}</p>
                                                    </div>
                                                    <div className="bg-white p-4 rounded border">
                                                        <p className="text-xs text-gray-500 uppercase font-bold mb-1">{t('Anaesthetist')}</p>
                                                        <p className="font-semibold text-sm">{consentForm.anaesthetistSignatureName || t('Not signed')}</p>
                                                        <p className="text-xs text-gray-400">{t('Date')}: {consentForm.anaesthetistSignatureDate ? new Date(consentForm.anaesthetistSignatureDate).toLocaleDateString(dateLocale) : t('N/A')}</p>
                                                    </div>
                                                </div>

                                                {/* Thumbprints Display Grid */}
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
                                                    <div className="bg-white p-4 rounded border">
                                                        <p className="text-xs text-gray-500 uppercase font-bold mb-1">{t('Patient Thumbprint Confirmation')}</p>
                                                        <p className="font-semibold text-sm text-green-700">{consentForm.patientThumbprint ? t('Confirmed') : t('No thumbprint recorded')}</p>
                                                        {consentForm.patientThumbprintDate && <p className="text-xs text-gray-400">{t('Date')}: {new Date(consentForm.patientThumbprintDate).toLocaleDateString(dateLocale)}</p>}
                                                    </div>
                                                    <div className="bg-white p-4 rounded border">
                                                        <p className="text-xs text-gray-500 uppercase font-bold mb-1">{t('Witness/Guardian Thumbprint Confirmation')}</p>
                                                        <p className="font-semibold text-sm text-green-700">{consentForm.witnessThumbprint ? t('Confirmed') : t('No thumbprint recorded')}</p>
                                                        {consentForm.witnessThumbprintDate && <p className="text-xs text-gray-400">{t('Date')}: {new Date(consentForm.witnessThumbprintDate).toLocaleDateString(dateLocale)}</p>}
                                                    </div>
                                                </div>

                                                <div className="bg-gray-100 p-3 rounded text-center text-xs text-gray-500 mt-6 border">
                                                    {t('Filled at')}: {consentActiveNote?.filledAt ? new Date(consentActiveNote.filledAt).toLocaleString(dateLocale) : ''} {t('by')} {consentActiveNote?.filledBy || ''}
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="text-center py-16 px-4 bg-gray-50 border border-dashed rounded-xl max-w-md mx-auto my-8">
                                                <FaFileMedical className="mx-auto text-5xl text-gray-300 mb-4" />
                                                <h4 className="text-base font-bold text-gray-700">{t('No Digital Form Recorded')}</h4>
                                                <p className="text-xs text-gray-400 mt-2">
                                                    {t('Only the physical uploaded document was saved for this operation note.')}
                                                </p>
                                                {consentActiveNote?.uploadedFile && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setConsentTab('upload')}
                                                        className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition shadow-sm"
                                                    >
                                                        <FaEye /> {t('View Uploaded Form')}
                                                    </button>
                                                )}
                                            </div>
                                        )
                                    ) : (
                                        /* Upload File View */
                                        <div className="flex flex-col items-center justify-center space-y-4 max-w-4xl mx-auto">
                                            <p className="text-sm text-gray-600 font-semibold">{t('Consent Document Preview')}:</p>
                                            {consentActiveNote?.uploadedFile ? (
                                                <div className="border w-full rounded-xl overflow-hidden shadow-lg bg-gray-50 flex flex-col items-center p-4">
                                                    {consentActiveNote.uploadedFile.toLowerCase().endsWith('.pdf') ? (
                                                        <div className="w-full flex flex-col items-center space-y-4">
                                                            <div className="w-full h-[600px] border rounded bg-white relative">
                                                                <iframe
                                                                    src={`${backendUrl}/${consentActiveNote.uploadedFile}`}
                                                                    className="w-full h-full"
                                                                    title={t('Uploaded Consent PDF')}
                                                                />
                                                            </div>
                                                            <a
                                                                href={`${backendUrl}/${consentActiveNote.uploadedFile}`}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 rounded-lg font-bold text-sm flex items-center gap-2 shadow-md transition"
                                                            >
                                                                <FaDownload /> {t('Open PDF in New Tab')}
                                                            </a>
                                                        </div>
                                                    ) : (
                                                        <div className="w-full flex flex-col items-center space-y-4">
                                                            <img
                                                                src={`${backendUrl}/${consentActiveNote.uploadedFile}`}
                                                                alt={t('Uploaded Consent')}
                                                                className="max-w-full max-h-[600px] rounded-lg object-contain shadow-md"
                                                            />
                                                            <a
                                                                href={`${backendUrl}/${consentActiveNote.uploadedFile}`}
                                                                download
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 rounded-lg font-bold text-sm flex items-center gap-2 shadow-md transition"
                                                            >
                                                                <FaDownload /> {t('Download Image')}
                                                            </a>
                                                        </div>
                                                    )}
                                                </div>
                                            ) : (
                                                <div className="text-gray-400 italic">{t('No file uploaded.')}</div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            ) : (
                                /* --- EDIT / FILL MODE --- */
                                <div className="space-y-6">
                                    {consentTab === 'digital' ? (
                                        /* Digital Fill Form */
                                        <div className="border p-8 rounded-xl bg-white shadow-sm max-w-4xl mx-auto space-y-8 text-gray-800">
                                            {/* Logo and Header Details */}
                                            <div className="text-center border-b pb-4">
                                                {hospitalSettings?.hospitalLogo && (
                                                    <img
                                                        src={hospitalSettings.hospitalLogo.startsWith('data:') || hospitalSettings.hospitalLogo.startsWith('http') ? hospitalSettings.hospitalLogo : `${backendUrl}/uploads/${hospitalSettings.hospitalLogo}`}
                                                        alt="Logo"
                                                        className="max-h-20 max-w-[150px] mx-auto object-contain mb-3"
                                                    />
                                                )}
                                                <h2 className="text-xl font-bold uppercase tracking-wider">{hospitalSettings?.hospitalName || t('Hospital Consent Registry')}</h2>
                                                <p className="text-sm text-gray-500">{hospitalSettings?.address || ''}</p>
                                                {hospitalSettings?.phone && <p className="text-xs text-gray-400">{t('Phone')}: {hospitalSettings.phone}</p>}
                                            </div>

                                            <h3 className="text-center text-lg font-bold uppercase underline">{t('Consent for Surgery/Procedures')}</h3>

                                            {/* Digital Form Fields */}
                                            <div className="space-y-6">
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    <div>
                                                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">{t('Full Name of Patient (Surname first)')}</label>
                                                        <input
                                                            type="text"
                                                            className="w-full border rounded p-2 text-sm bg-gray-50"
                                                            placeholder={t('Patient Name')}
                                                            value={consentForm.patientName}
                                                            onChange={e => setConsentForm(p => ({ ...p, patientName: e.target.value }))}
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">{t('Full Address of Patient (Not P.O. Box)')}</label>
                                                        <input
                                                            type="text"
                                                            className="w-full border rounded p-2 text-sm"
                                                            placeholder={t('Patient Address')}
                                                            value={consentForm.patientAddress}
                                                            onChange={e => setConsentForm(p => ({ ...p, patientAddress: e.target.value }))}
                                                        />
                                                    </div>
                                                </div>

                                                <div className="text-sm font-semibold text-gray-700 italic border-l-4 border-indigo-500 pl-3 py-1.5 bg-indigo-50/50 rounded-r">
                                                    {t('Hereby, after detailed explanation of the risks and benefits to me by:')}
                                                </div>

                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    <div>
                                                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">{t('Full Name of Physician (Surname first)')}</label>
                                                        <input
                                                            type="text"
                                                            className="w-full border rounded p-2 text-sm"
                                                            placeholder={t('Dr. Surname First')}
                                                            value={consentForm.physicianName}
                                                            onChange={e => setConsentForm(p => ({ ...p, physicianName: e.target.value }))}
                                                        />
                                                    </div>
                                                </div>

                                                <div className="text-sm font-semibold text-gray-700 italic border-l-4 border-indigo-500 pl-3 py-1.5 bg-indigo-50/50 rounded-r">
                                                    {t('willingly consent to the procedure of:')}
                                                </div>

                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    <div>
                                                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">{t('Procedure')}</label>
                                                        <input
                                                            type="text"
                                                            className="w-full border rounded p-2 text-sm bg-gray-50"
                                                            placeholder={t('Procedure Name')}
                                                            value={consentForm.procedureName}
                                                            onChange={e => setConsentForm(p => ({ ...p, procedureName: e.target.value }))}
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">{t('Consent Date')}</label>
                                                        <input
                                                            type="date"
                                                            className="w-full border rounded p-2 text-sm"
                                                            value={consentForm.consentDate}
                                                            onChange={e => setConsentForm(p => ({ ...p, consentDate: e.target.value }))}
                                                        />
                                                    </div>
                                                </div>

                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    <div>
                                                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">{t('Relationship to Patient (e.g. self/child/spouse/etc.)')}</label>
                                                        <select
                                                            className="w-full border rounded p-2 text-sm"
                                                            value={consentForm.relationship}
                                                            onChange={e => setConsentForm(p => ({ ...p, relationship: e.target.value }))}
                                                        >
                                                            <option value="self">{t('Self')}</option>
                                                            <option value="child">{t('Child')}</option>
                                                            <option value="spouse">{t('Spouse')}</option>
                                                            <option value="mother">{t('Mother')}</option>
                                                            <option value="father">{t('Father')}</option>
                                                            <option value="other">{t('Other')}</option>
                                                        </select>
                                                    </div>
                                                    <div>
                                                        <label className="block text-xs font-bold text-gray-600 uppercase mb-1">{t('Explanation Date (Presentation Date)')}</label>
                                                        <input
                                                            type="date"
                                                            className="w-full border rounded p-2 text-sm"
                                                            value={consentForm.explanationDate}
                                                            onChange={e => setConsentForm(p => ({ ...p, explanationDate: e.target.value }))}
                                                        />
                                                    </div>
                                                </div>

                                                {/* Affirmations */}
                                                <div className="bg-indigo-50 border border-indigo-100 rounded-lg p-4 text-xs space-y-2 text-indigo-900">
                                                    <p className="font-semibold text-sm">{t('Patient Affirmation & Disclaimer Statement:')}</p>
                                                    <p>{t('I affirm that I clearly understand the language of presentation. The option to think over the procedure for a period before assenting was also presented to me.')}</p>
                                                    <ul className="list-disc pl-5 space-y-1 mt-2">
                                                        <li>{t('That explanation about this Surgery/procedure was first given to me at presentation date.')}</li>
                                                        <li>{t('That the extent of the procedure and mode of Anaesthesia are left to the discretion of the Physician, including the use of blood and/or its product.')}</li>
                                                        <li>{t('That any additional surgery or procedure to that described above will only be carried out if necessary and in my best interest and can be justified for medical reasons.')}</li>
                                                        <li>{t('I understand that an assurance has not been given that the operation will be performed by a particular surgeon.')}</li>
                                                    </ul>
                                                </div>

                                                {/* Signatures Fields */}
                                                <h4 className="text-sm font-bold text-gray-700 border-b pb-1 mt-6">{t('Signatures & Approvals')}</h4>

                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                    {/* Patient Signature */}
                                                    <div className="border p-4 rounded bg-gray-50 space-y-3">
                                                        <h5 className="text-xs font-bold text-gray-600 uppercase">{t('Patient Signature')}</h5>
                                                        <div>
                                                            <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">{t('Name / Signature text')}</label>
                                                            <input type="text" className="w-full border rounded p-2 text-xs bg-white" placeholder={t('Type name to sign')}
                                                                value={consentForm.patientSignatureName} onChange={e => setConsentForm(p => ({ ...p, patientSignatureName: e.target.value }))} />
                                                        </div>
                                                        <div>
                                                            <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">{t('Date')}</label>
                                                            <input type="date" className="w-full border rounded p-2 text-xs bg-white"
                                                                value={consentForm.patientSignatureDate} onChange={e => setConsentForm(p => ({ ...p, patientSignatureDate: e.target.value }))} />
                                                        </div>
                                                    </div>

                                                    {/* Surgeon Signature */}
                                                    <div className="border p-4 rounded bg-gray-50 space-y-3">
                                                        <h5 className="text-xs font-bold text-gray-600 uppercase">{t('Surgeon Signature')}</h5>
                                                        <div>
                                                            <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">{t('Name / Signature text')}</label>
                                                            <input type="text" className="w-full border rounded p-2 text-xs bg-white" placeholder={t('Type surgeon name')}
                                                                value={consentForm.surgeonSignatureName} onChange={e => setConsentForm(p => ({ ...p, surgeonSignatureName: e.target.value }))} />
                                                        </div>
                                                        <div>
                                                            <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">{t('Date')}</label>
                                                            <input type="date" className="w-full border rounded p-2 text-xs bg-white"
                                                                value={consentForm.surgeonSignatureDate} onChange={e => setConsentForm(p => ({ ...p, surgeonSignatureDate: e.target.value }))} />
                                                        </div>
                                                    </div>

                                                    {/* Guardian/Witness Signature */}
                                                    <div className="border p-4 rounded bg-gray-50 space-y-3">
                                                        <h5 className="text-xs font-bold text-gray-600 uppercase">{t('Guardian / Witness Signature')}</h5>
                                                        <div className="grid grid-cols-2 gap-2">
                                                            <div>
                                                                <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">{t('Name / Signature')}</label>
                                                                <input type="text" className="w-full border rounded p-2 text-xs bg-white" placeholder={t('Type witness name')}
                                                                    value={consentForm.guardianSignatureName} onChange={e => setConsentForm(p => ({ ...p, guardianSignatureName: e.target.value }))} />
                                                            </div>
                                                            <div>
                                                                <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">{t('Relationship')}</label>
                                                                <input type="text" className="w-full border rounded p-2 text-xs bg-white" placeholder={t('e.g. Brother, Friend')}
                                                                    value={consentForm.relationshipWithPatient} onChange={e => setConsentForm(p => ({ ...p, relationshipWithPatient: e.target.value }))} />
                                                            </div>
                                                        </div>
                                                        <div>
                                                            <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">{t('Date')}</label>
                                                            <input type="date" className="w-full border rounded p-2 text-xs bg-white"
                                                                value={consentForm.guardianSignatureDate} onChange={e => setConsentForm(p => ({ ...p, guardianSignatureDate: e.target.value }))} />
                                                        </div>
                                                    </div>

                                                    {/* Anaesthetist Signature */}
                                                    <div className="border p-4 rounded bg-gray-50 space-y-3">
                                                        <h5 className="text-xs font-bold text-gray-600 uppercase">{t('Anaesthetist Signature')}</h5>
                                                        <div>
                                                            <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">{t('Name / Signature text')}</label>
                                                            <input type="text" className="w-full border rounded p-2 text-xs bg-white" placeholder={t('Type anaesthetist name')}
                                                                value={consentForm.anaesthetistSignatureName} onChange={e => setConsentForm(p => ({ ...p, anaesthetistSignatureName: e.target.value }))} />
                                                        </div>
                                                        <div>
                                                            <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">{t('Date')}</label>
                                                            <input type="date" className="w-full border rounded p-2 text-xs bg-white"
                                                                value={consentForm.anaesthetistSignatureDate} onChange={e => setConsentForm(p => ({ ...p, anaesthetistSignatureDate: e.target.value }))} />
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Thumbprints */}
                                                <h4 className="text-sm font-bold text-gray-700 border-b pb-1 mt-6">{t('Thumbprints (Confirmation)')}</h4>
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                    <div className="border p-4 rounded bg-gray-50 space-y-2">
                                                        <label className="flex items-center gap-2 cursor-pointer">
                                                            <input type="checkbox" className="rounded text-indigo-600 focus:ring-indigo-500"
                                                                checked={consentForm.patientThumbprint === 'Yes'} onChange={e => setConsentForm(p => ({ ...p, patientThumbprint: e.target.checked ? 'Yes' : '' }))} />
                                                            <span className="text-xs font-bold text-gray-600 uppercase">{t('Patient Thumbprint Assent')}</span>
                                                        </label>
                                                        <div>
                                                            <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">{t('Assent Date')}</label>
                                                            <input type="date" className="w-full border rounded p-2 text-xs bg-white"
                                                                value={consentForm.patientThumbprintDate} onChange={e => setConsentForm(p => ({ ...p, patientThumbprintDate: e.target.value }))} />
                                                        </div>
                                                    </div>

                                                    <div className="border p-4 rounded bg-gray-50 space-y-2">
                                                        <label className="flex items-center gap-2 cursor-pointer">
                                                            <input type="checkbox" className="rounded text-indigo-600 focus:ring-indigo-500"
                                                                checked={consentForm.witnessThumbprint === 'Yes'} onChange={e => setConsentForm(p => ({ ...p, witnessThumbprint: e.target.checked ? 'Yes' : '' }))} />
                                                            <span className="text-xs font-bold text-gray-600 uppercase">{t('Witness / Guardian Thumbprint Assent')}</span>
                                                        </label>
                                                        <div>
                                                            <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">{t('Assent Date')}</label>
                                                            <input type="date" className="w-full border rounded p-2 text-xs bg-white"
                                                                value={consentForm.witnessThumbprintDate} onChange={e => setConsentForm(p => ({ ...p, witnessThumbprintDate: e.target.value }))} />
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        /* Upload File Interface */
                                        <div className="border-2 border-dashed border-gray-300 rounded-xl p-8 bg-white max-w-xl mx-auto flex flex-col items-center justify-center space-y-4">
                                            <div className="p-4 bg-indigo-50 rounded-full text-indigo-600">
                                                <FaUpload size={32} />
                                            </div>
                                            <div className="text-center">
                                                <p className="text-sm font-semibold text-gray-700">{t('Upload Consent Document')}</p>
                                                <p className="text-xs text-gray-400 mt-1">{t('Accepts PDF or Image (JPG, PNG, WebP) files up to 10MB')}</p>
                                            </div>

                                            <div className="w-full max-w-xs">
                                                <input
                                                    type="file"
                                                    id="consent-file-upload"
                                                    accept=".pdf,image/*"
                                                    className="hidden"
                                                    onChange={e => setConsentFile(e.target.files[0])}
                                                />
                                                <label
                                                    htmlFor="consent-file-upload"
                                                    className="block text-center cursor-pointer bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm py-2 px-4 rounded-lg shadow transition"
                                                >
                                                    {t('Select File')}
                                                </label>
                                            </div>

                                            {consentFile ? (
                                                <div className="bg-green-50 border border-green-200 text-green-800 text-xs px-3 py-2 rounded-lg w-full flex justify-between items-center">
                                                    <span className="truncate max-w-[80%] font-semibold">{consentFile.name}</span>
                                                    <button
                                                        onClick={() => setConsentFile(null)}
                                                        className="text-red-500 hover:text-red-700 font-bold ml-2 text-sm"
                                                    >
                                                        {t('Remove')}
                                                    </button>
                                                </div>
                                            ) : consentActiveNote?.uploadedFile ? (
                                                <div className="bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs px-3 py-2 rounded-lg w-full text-center">
                                                    {t('Current File')}: <span className="font-semibold truncate max-w-[70%] inline-block align-bottom">{consentActiveNote.uploadedFile.split('/').pop()}</span>
                                                </div>
                                            ) : null}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Modal Footer Actions */}
                        <div className="bg-gray-50 border-t px-6 py-4 flex justify-end gap-3 rounded-b-xl sticky bottom-0 z-20 shadow-md">
                            <button
                                type="button"
                                onClick={() => { setShowConsentModal(false); setConsentActiveNote(null); }}
                                className="bg-gray-200 text-gray-700 px-5 py-2 rounded-lg font-semibold hover:bg-gray-300 transition"
                            >
                                {t('Close')}
                            </button>
                            {!isConsentViewing && (
                                <button
                                    type="button"
                                    onClick={handleSaveConsent}
                                    className="bg-indigo-600 text-white px-6 py-2 rounded-lg font-bold hover:bg-indigo-700 shadow-md hover:shadow-lg transition"
                                >
                                    {t('Save Consent')}
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Order Task Modal Popup */}
            {showOrderTaskModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-150">
                        {/* Modal Header */}
                        <div className="bg-blue-600 text-white px-6 py-4 flex justify-between items-center">
                            <h3 className="text-lg font-bold flex items-center gap-2">
                                <FaClipboardList /> {t('Order Task for Nurse')}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setShowOrderTaskModal(false)}
                                className="text-white/80 hover:text-white transition"
                            >
                                <FaTimes size={20} />
                            </button>
                        </div>

                        {/* Modal Form Body */}
                        <form onSubmit={handleSaveOrderTask} className="p-6 space-y-4">
                            {/* Order Type Dropdown */}
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-1">
                                    {t('Order Type')} <span className="text-red-500">*</span>
                                </label>
                                <select
                                    value={orderType}
                                    onChange={(e) => setOrderType(e.target.value)}
                                    className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
                                    required
                                >
                                    <option value="">{t('Select Order Type')}</option>
                                    <option value="Admission order">{t('Admission order')}</option>
                                    <option value="Discharge order">{t('Discharge order')}</option>
                                    <option value="Others">{t('Others')}</option>
                                </select>
                            </div>

                            {/* Expected Date of Discharge - Appears when Admission order is selected */}
                            {orderType === 'Admission order' && (
                                <div className="animate-in fade-in duration-200">
                                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                                        {t('Expected Date of Discharge')} <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="date"
                                        required
                                        value={expectedDischargeDate}
                                        onChange={(e) => setExpectedDischargeDate(e.target.value)}
                                        className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                    />
                                </div>
                            )}

                            {/* Custom Order Task Title - Appears when Others is selected */}
                            {orderType === 'Others' && (
                                <div className="animate-in fade-in duration-200">
                                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                                        {t('Order Task Title')} <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        placeholder={t('e.g. Catheterization, Wound Dressing, ECG Check...')}
                                        value={customOrderTask}
                                        onChange={(e) => setCustomOrderTask(e.target.value)}
                                        className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                    />
                                </div>
                            )}

                            {/* Doctor Instructions Textarea */}
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-1">
                                    {t('Doctor Instructions')} <span className="text-red-500">*</span>
                                </label>
                                <textarea
                                    required
                                    rows={4}
                                    placeholder={t('Write detailed instructions for the nurse to carry out...')}
                                    value={orderInstructions}
                                    onChange={(e) => setOrderInstructions(e.target.value)}
                                    className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                />
                            </div>

                            {/* Modal Footer Buttons */}
                            <div className="flex justify-end gap-3 pt-3 border-t">
                                <button
                                    type="button"
                                    onClick={() => setShowOrderTaskModal(false)}
                                    className="px-4 py-2 text-sm font-semibold text-gray-600 hover:text-gray-800 bg-gray-100 rounded-lg hover:bg-gray-200 transition"
                                >
                                    {t('Cancel')}
                                </button>
                                <button
                                    type="submit"
                                    disabled={submittingOrderTask}
                                    className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition flex items-center gap-2 shadow disabled:opacity-50"
                                >
                                    {submittingOrderTask ? t('Saving...') : t('Save Order Task')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Discharge Note Modal */}
            {showDischargeModal && (
                <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden">
                        {/* Header */}
                        <div className="bg-gradient-to-r from-red-600 to-red-700 text-white px-6 py-4 flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-white bg-opacity-20 flex items-center justify-center">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                            </div>
                            <div>
                                <h3 className="text-lg font-bold">{t('Discharge Patient')}</h3>
                                <p className="text-red-200 text-sm">{t('A discharge note is required to complete this process')}</p>
                            </div>
                        </div>
                        {/* Body */}
                        <div className="p-6 space-y-4">
                            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex gap-2 text-sm text-amber-800">
                                <svg className="w-5 h-5 mt-0.5 flex-shrink-0 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M12 3a9 9 0 110 18A9 9 0 0112 3z" /></svg>
                                <span>{language === 'fr' ? <>La sortie <strong>libérera le lit</strong> et clôturera la consultation. Cette action est irréversible.</> : <>Discharging will <strong>release the bed</strong> and close the encounter. This action cannot be undone.</>}</span>
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">
                                    {t('Discharge Note / Summary')} <span className="text-red-500">*</span>
                                </label>
                                <textarea
                                    value={dischargeNote}
                                    onChange={e => setDischargeNote(e.target.value)}
                                    rows={6}
                                    placeholder={t('Write a discharge summary including: condition at discharge, instructions given, follow-up plan, medications prescribed on discharge, etc.')}
                                    className="w-full border-2 border-gray-200 focus:border-red-400 rounded-lg p-3 text-sm resize-none outline-none transition"
                                />
                                <p className="text-xs text-gray-400 mt-1">{dischargeNote.length} {t('characters')}</p>
                            </div>
                        </div>
                        {/* Footer */}
                        <div className="px-6 pb-6 flex gap-3">
                            <button
                                onClick={handleConfirmDischarge}
                                disabled={!dischargeNote.trim() || loading}
                                className={`flex-1 py-3 rounded-lg font-semibold text-sm transition ${!dischargeNote.trim() || loading ? 'bg-gray-200 text-gray-400 cursor-not-allowed' : 'bg-red-600 text-white hover:bg-red-700'}`}
                            >
                                {loading ? t('Discharging...') : t('Confirm Discharge')}
                            </button>
                            <button
                                onClick={() => { setShowDischargeModal(false); setDischargeNote(''); }}
                                disabled={loading}
                                className="flex-1 py-3 rounded-lg font-semibold text-sm bg-gray-100 text-gray-700 hover:bg-gray-200 transition"
                            >
                                {t('Cancel')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* SOAP / ANC / Ophthalmology Note Modal */}
            {
                showSoapModal && (() => {
                    const isAncVisit = encounter && (encounter.type === 'ANC Visit' || encounter.encounterType === 'ANC Visit');
                    const isEyeVisit = encounter && (encounter.type === 'Ophthalmology Visit' || encounter.encounterType === 'Ophthalmology Visit');
                    return (
                    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                        <div className={`bg-white rounded-lg p-6 w-full ${isEyeVisit ? 'max-w-5xl' : 'max-w-2xl'} max-h-[90vh] overflow-y-auto`}>
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-xl font-bold flex items-center gap-2">
                                    {isAncVisit ? (
                                        <><span>🤰</span>{editingNoteId ? t('Edit ANC Note') : t('Add ANC Note')}</>
                                    ) : isEyeVisit ? (
                                        <><span>👁️</span>{editingNoteId ? t('Edit Ophthalmology Clinical Note') : t('Add Ophthalmology Clinical Note')}</>
                                    ) : (
                                        editingNoteId ? t('Edit Clinical Note') : t('Add Clinical Note')
                                    )}
                                </h3>
                                <button onClick={() => { setShowSoapModal(false); setEditingNoteId(null); }} className="text-gray-500 hover:text-gray-700">
                                    <FaTimes size={24} />
                                </button>
                            </div>
                            {isAncVisit ? (
                                /* ==================== ANC NOTE FORM ==================== */
                                <div className="space-y-5">
                                    {/* ANC Visit Header Banner */}
                                    <div className="bg-pink-50 border border-pink-200 rounded-lg p-3 flex items-center gap-2 text-sm text-pink-800">
                                        <span className="text-lg">🤰</span>
                                        <span><strong>{t('Antenatal Care Note')}</strong> — {t('Complete the obstetric assessment below')}</span>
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
                                                                    updated.gestation = `${weeks}+${days} weeks`;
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
                                                { label: 'Weight (kg)', key: 'maternalWeight', placeholder: 'e.g. 68' },
                                                { label: 'Blood Pressure', key: 'maternalBP', placeholder: 'e.g. 120/80 mmHg' },
                                                { label: 'Pulse (bpm)', key: 'maternalPulse', placeholder: 'e.g. 84' },
                                                { label: 'Temperature (°C)', key: 'maternalTemp', placeholder: 'e.g. 36.8' },
                                                { label: 'Haemoglobin (g/dL)', key: 'maternalHb', placeholder: 'e.g. 11.2' },
                                                { label: 'Urinalysis', key: 'urinalysis', placeholder: 'Protein/Sugar/Ketones' },
                                            ].map(({ label, key, placeholder }) => (
                                                <div key={key}>
                                                    <label className="block text-xs font-semibold text-gray-600 mb-1">{t(label)}</label>
                                                    <input className="w-full border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-blue-400" placeholder={t(placeholder)} value={ancNote[key]} onChange={e => setAncNote({ ...ancNote, [key]: e.target.value })} />
                                                </div>
                                            ))}
                                        </div>
                                        <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3">
                                            {[
                                                { label: 'Malaria Prophylaxis (SP)', key: 'malariaProphylaxis', placeholder: 'Dose no. & date given' },
                                                { label: 'Tetanus Toxoid', key: 'tetanusToxoid', placeholder: 'TT1/TT2 & date' },
                                                { label: 'Iron/Folic Acid', key: 'ironFolate', placeholder: 'Tabs dispensed & adherence' },
                                                { label: 'HIV Status / PMTCT', key: 'hivStatus', placeholder: 'Positive/Negative/On ARV' },
                                                { label: 'Syphilis (RPR/TPHA)', key: 'syphilisStatus', placeholder: 'Reactive/Non-reactive' },
                                                { label: 'Blood Group / Genotype', key: 'bloodGroupGenotype', placeholder: 'e.g. A+ / AA' },
                                            ].map(({ label, key, placeholder }) => (
                                                <div key={key}>
                                                    <label className="block text-xs font-semibold text-gray-600 mb-1">{t(label)}</label>
                                                    <input className="w-full border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-blue-400" placeholder={t(placeholder)} value={ancNote[key]} onChange={e => setAncNote({ ...ancNote, [key]: e.target.value })} />
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Section 3: Obstetric Examination */}
                                    <div className="bg-green-50 rounded-lg p-4 border border-green-100">
                                        <h4 className="font-bold text-green-700 mb-3 text-sm uppercase tracking-wide">🩺 {t('C. Obstetric Examination (Abdominal)')}</h4>
                                        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                                            {[
                                                { label: 'Fundal Height (cm)', key: 'fundalHeight', placeholder: 'e.g. 28 cm' },
                                                { label: 'Fetal Lie', key: 'fetalLie', placeholder: 'Longitudinal/Transverse' },
                                                { label: 'Presentation', key: 'fetalPresentation', placeholder: 'Cephalic/Breech' },
                                                { label: 'Position', key: 'fetalPosition', placeholder: 'e.g. LOA, ROA, ROP' },
                                                { label: 'Fetal Heart Rate (bpm)', key: 'fetalHeartRate', placeholder: 'e.g. 142' },
                                                { label: 'Engagement', key: 'engagement', placeholder: 'Engaged / 2/5 palpable' },
                                                { label: 'Liquor', key: 'liquor', placeholder: 'Adequate/Reduced' },
                                                { label: 'Uterine Contractions', key: 'uterineContractions', placeholder: 'None/Mild/Mod/Strong' },
                                                { label: 'AFI (USS)', key: 'amnioticFluidIndex', placeholder: 'Amniotic fluid index' },
                                                { label: 'Placental Location (USS)', key: 'placentalLocation', placeholder: 'Fundal/Anterior/etc.' },
                                            ].map(({ label, key, placeholder }) => (
                                                <div key={key}>
                                                    <label className="block text-xs font-semibold text-gray-600 mb-1">{t(label)}</label>
                                                    <input className="w-full border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-green-400" placeholder={t(placeholder)} value={ancNote[key]} onChange={e => setAncNote({ ...ancNote, [key]: e.target.value })} />
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Section 4: Assessment, Plan, Counselling */}
                                    <div className="bg-yellow-50 rounded-lg p-4 border border-yellow-100">
                                        <h4 className="font-bold text-yellow-700 mb-3 text-sm uppercase tracking-wide">📝 {t('D. Assessment, Plan & Counselling')}</h4>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Clinical Assessment / Impression')}</label>
                                                <textarea className="w-full border rounded px-2 py-1.5 text-sm" rows="3" placeholder={t('Impression and clinical findings...')} value={ancNote.assessment} onChange={e => setAncNote({ ...ancNote, assessment: e.target.value })} />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Treatment Plan')}</label>
                                                <textarea className="w-full border rounded px-2 py-1.5 text-sm" rows="3" placeholder={t('Medications, referrals, investigations...')} value={ancNote.plan} onChange={e => setAncNote({ ...ancNote, plan: e.target.value })} />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Counselling Given')}</label>
                                                <textarea className="w-full border rounded px-2 py-1.5 text-sm" rows="2" placeholder={t('Nutrition, danger signs, birth preparedness...')} value={ancNote.ancCounselling} onChange={e => setAncNote({ ...ancNote, ancCounselling: e.target.value })} />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Referral (if applicable)')}</label>
                                                <textarea className="w-full border rounded px-2 py-1.5 text-sm" rows="2" placeholder={t('Referred to (specialist / facility)...')} value={ancNote.ancReferral} onChange={e => setAncNote({ ...ancNote, ancReferral: e.target.value })} />
                                            </div>
                                        </div>
                                        <div className="mt-3">
                                            <label className="block text-xs font-semibold text-gray-600 mb-1">{t('Next ANC Appointment Date')}</label>
                                            <input className="border rounded px-2 py-1.5 text-sm w-48 focus:outline-none focus:ring-1 focus:ring-yellow-400" type="date" value={ancNote.nextAppointment} onChange={e => setAncNote({ ...ancNote, nextAppointment: e.target.value })} />
                                        </div>
                                    </div>

                                    {/* Diagnosis (ICD-11 — same as standard note) */}
                                    <div className={`space-y-3 p-4 border rounded-lg ${ancNote.diagnosis.length === 0 ? 'bg-red-50 border-red-300' : 'bg-gray-50'}`}>
                                        <h4 className="font-bold text-gray-700 text-sm uppercase tracking-wide">🩻 {t('E. Diagnosis (ICD-11)')} <span className="text-red-500">*</span></h4>
                                        <div className="relative">
                                            <div className="flex gap-2">
                                                <div className="relative flex-1">
                                                    <FaSearch className="absolute left-3 top-3 text-gray-400" />
                                                    <input
                                                        type="text"
                                                        className="w-full border p-2 pl-10 rounded text-sm shadow-sm focus:ring-2 focus:ring-pink-500 focus:border-pink-500"
                                                        placeholder={t('Search ICD-11 by code or diagnosis name...')}
                                                        value={diagSearchTerm}
                                                        onChange={(e) => {
                                                            setDiagSearchTerm(e.target.value);
                                                            setShowDiagDropdown(true);
                                                        }}
                                                        onFocus={() => setShowDiagDropdown(true)}
                                                    />
                                                </div>
                                            </div>

                                            {showDiagDropdown && diagSearchTerm && (
                                                <div className="absolute z-20 w-full bg-white border rounded shadow-xl max-h-60 overflow-y-auto mt-1 border-gray-200">
                                                    {(() => {
                                                        const customCodes = JSON.parse(localStorage.getItem('kuntau_customIcdCodes') || '[]');
                                                        const allDiagData = [...icd11Data, ...customCodes];
                                                        const filtered = allDiagData.filter(d =>
                                                            d.code.toLowerCase().includes(diagSearchTerm.toLowerCase()) ||
                                                            d.description.toLowerCase().includes(diagSearchTerm.toLowerCase())
                                                        );

                                                        if (filtered.length > 0) {
                                                            return filtered.map((diag, idx) => (
                                                                <div
                                                                    key={idx}
                                                                    className="p-3 hover:bg-pink-50 cursor-pointer text-sm border-b last:border-0 flex justify-between items-center transition-colors"
                                                                    onClick={() => {
                                                                        if (!ancNote.diagnosis.find(d => d.code === diag.code)) {
                                                                            setAncNote({
                                                                                ...ancNote,
                                                                                diagnosis: [...ancNote.diagnosis, diag]
                                                                            });
                                                                        }
                                                                        setDiagSearchTerm('');
                                                                        setShowDiagDropdown(false);
                                                                    }}
                                                                >
                                                                    <div>
                                                                        <span className={`font-bold mr-2 ${diag.code.startsWith('CUST-') ? 'text-orange-600' : 'text-pink-700'}`}>{diag.code}</span>
                                                                        <span className="text-gray-700">{diag.description}</span>
                                                                        {diag.code.startsWith('CUST-') && (
                                                                            <span className="ml-2 text-xs bg-orange-100 text-orange-600 px-1 rounded">{t('Custom')}</span>
                                                                        )}
                                                                    </div>
                                                                    <FaPlus className="text-pink-500" />
                                                                </div>
                                                            ));
                                                        }

                                                        return (
                                                            <div className="p-3">
                                                                <p className="text-gray-400 text-xs text-center mb-2">{t('No matching ICD-11 codes found for')} "<strong>{diagSearchTerm}</strong>"</p>
                                                                <button
                                                                    className="w-full bg-orange-500 text-white text-sm px-3 py-2 rounded hover:bg-orange-600 flex items-center justify-center gap-2 transition-colors font-semibold"
                                                                    onClick={() => {
                                                                        const stored = JSON.parse(localStorage.getItem('kuntau_customIcdCodes') || '[]');
                                                                        const nextNum = stored.length + 1;
                                                                        const newEntry = {
                                                                            code: `CUST-${String(nextNum).padStart(3, '0')}`,
                                                                            description: diagSearchTerm.trim()
                                                                        };
                                                                        const alreadyExists = stored.find(c => c.description.toLowerCase() === newEntry.description.toLowerCase());
                                                                        const entryToAdd = alreadyExists || newEntry;
                                                                        if (!alreadyExists) {
                                                                            localStorage.setItem('kuntau_customIcdCodes', JSON.stringify([...stored, newEntry]));
                                                                        }
                                                                        if (!ancNote.diagnosis.find(d => d.description.toLowerCase() === entryToAdd.description.toLowerCase())) {
                                                                            setAncNote({ ...ancNote, diagnosis: [...ancNote.diagnosis, entryToAdd] });
                                                                        }
                                                                        setDiagSearchTerm('');
                                                                        setShowDiagDropdown(false);
                                                                    }}
                                                                >
                                                                    <FaPlus /> {t('Add')} "{diagSearchTerm}" {t('as custom diagnosis')}
                                                                </button>
                                                            </div>
                                                        );
                                                    })()}
                                                </div>
                                            )}
                                        </div>

                                        {/* Selected Diagnoses Tokens */}
                                        {ancNote.diagnosis.length > 0 && (
                                            <div className="flex flex-wrap gap-2 mt-2">
                                                {ancNote.diagnosis.map((diag, i) => (
                                                    <span key={i} className="bg-pink-600 text-white px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-2 shadow-sm">
                                                        <span>{diag.code}: {diag.description}</span>
                                                        <button
                                                            onClick={() => setAncNote({
                                                                ...ancNote,
                                                                diagnosis: ancNote.diagnosis.filter((_, idx) => idx !== i)
                                                            })}
                                                            className="hover:text-pink-200 transition-colors"
                                                        >
                                                            <FaTimes />
                                                        </button>
                                                    </span>
                                                ))}
                                            </div>
                                        )}

                                        {ancNote.diagnosis.length === 0 && (
                                            <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                                                <span className="font-bold">⚠</span> {t('At least one ICD-11 diagnosis is required before saving.')}
                                            </p>
                                        )}
                                    </div>

                                    {/* ANC Save Buttons */}
                                    <div className="flex gap-2 pt-2">
                                        <button
                                            onClick={handleSaveSOAP}
                                            disabled={ancNote.diagnosis.length === 0}
                                            className={`px-6 py-2 rounded font-semibold transition-colors ${ancNote.diagnosis.length === 0 ? 'bg-gray-300 text-gray-500 cursor-not-allowed' : 'bg-pink-600 text-white hover:bg-pink-700'}`}
                                        >
                                            {editingNoteId ? t('Update ANC Note') : `🤰 ${t('Save ANC Note')}`}
                                        </button>
                                        <button onClick={() => { setShowSoapModal(false); setEditingNoteId(null); }} className="bg-gray-400 text-white px-6 py-2 rounded hover:bg-gray-500">
                                            {t('Cancel')}
                                        </button>
                                        {ancNote.diagnosis.length === 0 && (
                                            <span className="text-red-500 text-sm font-medium">⚠ {t('Diagnosis required to save')}</span>
                                        )}
                                    </div>
                                </div>
                            ) : (
                                /* ==================== STANDARD CLINICAL NOTE FORM ==================== */
                                <div className="space-y-4">
                                {/* Structured History Fields - 2 columns */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-gray-700 mb-2 font-semibold">{t('01. Presenting Complaints')}</label>
                                        <textarea
                                            className="w-full border p-3 rounded"
                                            rows="3"
                                            value={soapNote.presentingComplaints}
                                            onChange={(e) => setSoapNote({ ...soapNote, presentingComplaints: e.target.value })}
                                            placeholder={t('Chief complaints...')}
                                        ></textarea>
                                    </div>

                                    <div>
                                        <label className="block text-gray-700 mb-2 font-semibold">{t('02. History of Presenting Complaint')}</label>
                                        <textarea
                                            className="w-full border p-3 rounded"
                                            rows="3"
                                            value={soapNote.historyOfPresentingComplaint}
                                            onChange={(e) => setSoapNote({ ...soapNote, historyOfPresentingComplaint: e.target.value })}
                                            placeholder={t('Detailed history of the presenting complaint...')}
                                        ></textarea>
                                    </div>

                                    <div>
                                        <label className="block text-gray-700 mb-2 font-semibold">{t('03. System Review')}</label>
                                        <textarea
                                            className="w-full border p-3 rounded"
                                            rows="3"
                                            value={soapNote.systemReview}
                                            onChange={(e) => setSoapNote({ ...soapNote, systemReview: e.target.value })}
                                            placeholder={t('Review of systems...')}
                                        ></textarea>
                                    </div>

                                    <div>
                                        <label className="block text-gray-700 mb-2 font-semibold">{t('04. Past Medical / Surgical History')}</label>
                                        <textarea
                                            className="w-full border p-3 rounded"
                                            rows="3"
                                            value={soapNote.pastMedicalSurgicalHistory}
                                            onChange={(e) => setSoapNote({ ...soapNote, pastMedicalSurgicalHistory: e.target.value })}
                                            placeholder={t('Past medical and surgical history...')}
                                        ></textarea>
                                    </div>

                                    <div>
                                        <label className="block text-gray-700 mb-2 font-semibold">{t('05. Social and Family History')}</label>
                                        <textarea
                                            className="w-full border p-3 rounded"
                                            rows="3"
                                            value={soapNote.socialFamilyHistory}
                                            onChange={(e) => setSoapNote({ ...soapNote, socialFamilyHistory: e.target.value })}
                                            placeholder={t('Social and family history...')}
                                        ></textarea>
                                    </div>

                                    <div>
                                        <label className="block text-gray-700 mb-2 font-semibold">{t('06. Drugs History')}</label>
                                        <textarea
                                            className="w-full border p-3 rounded"
                                            rows="3"
                                            value={soapNote.drugsHistory}
                                            onChange={(e) => setSoapNote({ ...soapNote, drugsHistory: e.target.value })}
                                            placeholder={t('Current and past medications...')}
                                        ></textarea>
                                    </div>

                                    <div>
                                        <label className="block text-gray-700 mb-2 font-semibold">{t('07. Functional Cognitive Status')}</label>
                                        <textarea
                                            className="w-full border p-3 rounded"
                                            rows="3"
                                            value={soapNote.functionalCognitiveStatus}
                                            onChange={(e) => setSoapNote({ ...soapNote, functionalCognitiveStatus: e.target.value })}
                                            placeholder={t('Functional and cognitive assessment...')}
                                        ></textarea>
                                    </div>

                                    <div>
                                        <label className="block text-gray-700 mb-2 font-semibold">{t('08. Menstruation / Gynecological / Obstetrics History')}</label>
                                        <textarea
                                            className="w-full border p-3 rounded"
                                            rows="3"
                                            value={soapNote.menstruationGynecologicalObstetricsHistory}
                                            onChange={(e) => setSoapNote({ ...soapNote, menstruationGynecologicalObstetricsHistory: e.target.value })}
                                            placeholder={t('Menstrual, gynecological, and obstetric history...')}
                                        ></textarea>
                                    </div>

                                    <div>
                                        <label className="block text-gray-700 mb-2 font-semibold">{t('09. Pregnancy History')}</label>
                                        <textarea
                                            className="w-full border p-3 rounded"
                                            rows="3"
                                            value={soapNote.pregnancyHistory}
                                            onChange={(e) => setSoapNote({ ...soapNote, pregnancyHistory: e.target.value })}
                                            placeholder={t('Pregnancy history...')}
                                        ></textarea>
                                    </div>

                                    <div>
                                        <label className="block text-gray-700 mb-2 font-semibold">{t('10. Immunization')}</label>
                                        <textarea
                                            className="w-full border p-3 rounded"
                                            rows="3"
                                            value={soapNote.immunization}
                                            onChange={(e) => setSoapNote({ ...soapNote, immunization: e.target.value })}
                                            placeholder={t('Immunization history...')}
                                        ></textarea>
                                    </div>

                                    <div>
                                        <label className="block text-gray-700 mb-2 font-semibold">{t('11. Nutritional')}</label>
                                        <textarea
                                            className="w-full border p-3 rounded"
                                            rows="3"
                                            value={soapNote.nutritional}
                                            onChange={(e) => setSoapNote({ ...soapNote, nutritional: e.target.value })}
                                            placeholder={t('Nutritional assessment...')}
                                        ></textarea>
                                    </div>

                                    <div>
                                        <label className="block text-gray-700 mb-2 font-semibold">{t('12. Developmental Milestones')}</label>
                                        <textarea
                                            className="w-full border p-3 rounded"
                                            rows="3"
                                            value={soapNote.developmentalMilestones}
                                            onChange={(e) => setSoapNote({ ...soapNote, developmentalMilestones: e.target.value })}
                                            placeholder={t('Developmental milestones (for pediatric patients)...')}
                                        ></textarea>
                                    </div>
                                </div>

                                {isEyeVisit ? (
                                    <div className="border-t-2 border-teal-500 pt-4 mt-4 space-y-4">
                                        {/* Eye Exam Header & Quick Tools */}
                                        <div className="bg-gradient-to-r from-teal-700 to-emerald-700 text-white p-3 rounded-lg flex flex-col md:flex-row md:items-center justify-between gap-3 shadow">
                                            <div>
                                                <h4 className="font-bold text-base flex items-center gap-2">
                                                    <FaEye className="text-teal-200 text-lg" /> {t('Eye Examination (Nigerian Standard Ophthalmic Assessment)')}
                                                </h4>
                                                <p className="text-xs text-teal-100">{t('OSN & WACS Clinical Clerking Standard — Right Eye (OD) & Left Eye (OS)')}</p>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => setSoapNote(prev => ({ ...prev, ...normalEyeExamPreset }))}
                                                    className="bg-white/20 hover:bg-white/30 text-white text-xs font-semibold px-2.5 py-1.5 rounded transition shadow-sm border border-white/30 flex items-center gap-1"
                                                    title={t('Pre-fills standard bilateral normal eye examination findings')}
                                                >
                                                    ⚡ {t('Pre-fill Normal Exam')}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setSoapNote(prev => ({ ...prev, ...blankEyeExamFields }))}
                                                    className="bg-red-500/30 hover:bg-red-500/40 text-white text-xs font-semibold px-2.5 py-1.5 rounded transition shadow-sm border border-red-300/40"
                                                    title={t('Clear eye examination fields')}
                                                >
                                                    🧹 {t('Clear Exam')}
                                                </button>
                                            </div>
                                        </div>

                                        {/* Datalists for standard dropdown suggestions */}
                                        <datalist id="eye-va-options">
                                            <option value="6/4" />
                                            <option value="6/5" />
                                            <option value="6/6" />
                                            <option value="6/9" />
                                            <option value="6/12" />
                                            <option value="6/18" />
                                            <option value="6/24" />
                                            <option value="6/36" />
                                            <option value="6/60" />
                                            <option value="CF @ 3m" />
                                            <option value="CF @ 1m" />
                                            <option value="CF @ 0.5m" />
                                            <option value="HM" />
                                            <option value="PL" />
                                            <option value="NPL" />
                                        </datalist>
                                        <datalist id="eye-ph-options">
                                            <option value="NI" />
                                            <option value="6/6" />
                                            <option value="6/9" />
                                            <option value="6/12" />
                                            <option value="6/18" />
                                            <option value="6/24" />
                                            <option value="6/36" />
                                            <option value="6/60" />
                                        </datalist>
                                        <datalist id="eye-near-options">
                                            <option value="N5" />
                                            <option value="N6" />
                                            <option value="N8" />
                                            <option value="N10" />
                                            <option value="N12" />
                                            <option value="N14" />
                                            <option value="N18" />
                                            <option value="<N18" />
                                        </datalist>

                                        {/* 1. Visual Acuity & Refraction */}
                                        <div className="border rounded-lg p-3.5 bg-slate-50/70 border-slate-200">
                                            <h5 className="font-bold text-sm text-teal-800 mb-2 flex items-center gap-1.5">
                                                <FaEye className="text-teal-600" /> 1. {t('Visual Acuity (VA) & Refraction')}
                                            </h5>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                {/* OD */}
                                                <div className="bg-blue-50/50 border border-blue-200 rounded-lg p-3 space-y-2.5">
                                                    <div className="flex items-center justify-between border-b border-blue-200 pb-1">
                                                        <span className="font-bold text-xs uppercase tracking-wider text-blue-900">{t('Right Eye (OD / RE)')}</span>
                                                        <span className="text-[10px] bg-blue-200/60 text-blue-800 px-1.5 py-0.5 rounded font-semibold">Oculus Dexter</span>
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-2 text-xs">
                                                        <div>
                                                            <label className="block text-gray-700 font-semibold mb-1">{t('Distance VA (Unaided)')}:</label>
                                                            <input
                                                                list="eye-va-options"
                                                                className="w-full border rounded px-2 py-1 bg-white focus:ring-1 focus:ring-blue-400"
                                                                placeholder={t('e.g. 6/6, 6/18, CF')}
                                                                value={soapNote.vaDistanceUnaidedOD}
                                                                onChange={(e) => setSoapNote({ ...soapNote, vaDistanceUnaidedOD: e.target.value })}
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-gray-700 font-semibold mb-1">{t('Pinhole VA (PH)')}:</label>
                                                            <input
                                                                list="eye-ph-options"
                                                                className="w-full border rounded px-2 py-1 bg-white focus:ring-1 focus:ring-blue-400"
                                                                placeholder={t('e.g. 6/6, NI')}
                                                                value={soapNote.vaDistancePinholeOD}
                                                                onChange={(e) => setSoapNote({ ...soapNote, vaDistancePinholeOD: e.target.value })}
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-gray-700 font-semibold mb-1">{t('Aided / BCVA')}:</label>
                                                            <input
                                                                className="w-full border rounded px-2 py-1 bg-white focus:ring-1 focus:ring-blue-400"
                                                                placeholder={t('e.g. 6/6 with gls')}
                                                                value={soapNote.vaDistanceAidedOD}
                                                                onChange={(e) => setSoapNote({ ...soapNote, vaDistanceAidedOD: e.target.value })}
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-gray-700 font-semibold mb-1">{t('Near Vision')}:</label>
                                                            <input
                                                                list="eye-near-options"
                                                                className="w-full border rounded px-2 py-1 bg-white focus:ring-1 focus:ring-blue-400"
                                                                placeholder={t('e.g. N5, N8')}
                                                                value={soapNote.vaNearOD}
                                                                onChange={(e) => setSoapNote({ ...soapNote, vaNearOD: e.target.value })}
                                                            />
                                                        </div>
                                                    </div>
                                                    <div>
                                                        <label className="block text-gray-700 font-semibold mb-1 text-xs">{t('Refraction (OD)')}:</label>
                                                        <input
                                                            className="w-full border rounded px-2 py-1 bg-white text-xs focus:ring-1 focus:ring-blue-400"
                                                            placeholder="e.g. -1.50DS / -0.50DC x 90 -> 6/6"
                                                            value={soapNote.refractionOD}
                                                            onChange={(e) => setSoapNote({ ...soapNote, refractionOD: e.target.value })}
                                                        />
                                                    </div>
                                                </div>

                                                {/* OS */}
                                                <div className="bg-emerald-50/50 border border-emerald-200 rounded-lg p-3 space-y-2.5">
                                                    <div className="flex items-center justify-between border-b border-emerald-200 pb-1">
                                                        <span className="font-bold text-xs uppercase tracking-wider text-emerald-900">{t('Left Eye (OS / LE)')}</span>
                                                        <span className="text-[10px] bg-emerald-200/60 text-emerald-800 px-1.5 py-0.5 rounded font-semibold">Oculus Sinister</span>
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-2 text-xs">
                                                        <div>
                                                            <label className="block text-gray-700 font-semibold mb-1">{t('Distance VA (Unaided)')}:</label>
                                                            <input
                                                                list="eye-va-options"
                                                                className="w-full border rounded px-2 py-1 bg-white focus:ring-1 focus:ring-emerald-400"
                                                                placeholder={t('e.g. 6/6, 6/18, CF')}
                                                                value={soapNote.vaDistanceUnaidedOS}
                                                                onChange={(e) => setSoapNote({ ...soapNote, vaDistanceUnaidedOS: e.target.value })}
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-gray-700 font-semibold mb-1">{t('Pinhole VA (PH)')}:</label>
                                                            <input
                                                                list="eye-ph-options"
                                                                className="w-full border rounded px-2 py-1 bg-white focus:ring-1 focus:ring-emerald-400"
                                                                placeholder={t('e.g. 6/6, NI')}
                                                                value={soapNote.vaDistancePinholeOS}
                                                                onChange={(e) => setSoapNote({ ...soapNote, vaDistancePinholeOS: e.target.value })}
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-gray-700 font-semibold mb-1">{t('Aided / BCVA')}:</label>
                                                            <input
                                                                className="w-full border rounded px-2 py-1 bg-white focus:ring-1 focus:ring-emerald-400"
                                                                placeholder={t('e.g. 6/6 with gls')}
                                                                value={soapNote.vaDistanceAidedOS}
                                                                onChange={(e) => setSoapNote({ ...soapNote, vaDistanceAidedOS: e.target.value })}
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-gray-700 font-semibold mb-1">{t('Near Vision')}:</label>
                                                            <input
                                                                list="eye-near-options"
                                                                className="w-full border rounded px-2 py-1 bg-white focus:ring-1 focus:ring-emerald-400"
                                                                placeholder={t('e.g. N5, N8')}
                                                                value={soapNote.vaNearOS}
                                                                onChange={(e) => setSoapNote({ ...soapNote, vaNearOS: e.target.value })}
                                                            />
                                                        </div>
                                                    </div>
                                                    <div>
                                                        <label className="block text-gray-700 font-semibold mb-1 text-xs">{t('Refraction (OS)')}:</label>
                                                        <input
                                                            className="w-full border rounded px-2 py-1 bg-white text-xs focus:ring-1 focus:ring-emerald-400"
                                                            placeholder="e.g. Plano / -0.25DC x 180 -> 6/6"
                                                            value={soapNote.refractionOS}
                                                            onChange={(e) => setSoapNote({ ...soapNote, refractionOS: e.target.value })}
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* 2. Tonometry / Intraocular Pressure (IOP) */}
                                        <div className="border rounded-lg p-3.5 bg-slate-50/70 border-slate-200">
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                                                <h5 className="font-bold text-sm text-teal-800 flex items-center gap-1.5">
                                                    <span>⏱️ 2. {t('Tonometry / Intraocular Pressure (IOP)')}</span>
                                                </h5>
                                                <div className="flex items-center gap-2 text-xs">
                                                    <label className="font-semibold text-gray-600">{t('Method')}:</label>
                                                    <select
                                                        className="border rounded px-2 py-1 text-xs bg-white"
                                                        value={soapNote.iopMethod}
                                                        onChange={(e) => setSoapNote({ ...soapNote, iopMethod: e.target.value })}
                                                    >
                                                        <option value="">{t('Select Method')}</option>
                                                        <option value="Goldmann Applanation Tonometry (GAT)">Goldmann Applanation (GAT)</option>
                                                        <option value="Non-contact Tonometry (NCT / Air-puff)">Non-contact (NCT / Air-puff)</option>
                                                        <option value="Perkins Tonometer">Perkins Tonometer</option>
                                                        <option value="Icare Rebound Tonometer">Icare Rebound</option>
                                                        <option value="Schiøtz Indentation Tonometer">Schiøtz Tonometer</option>
                                                        <option value="Digital Palpation (tactile)">{t('Digital Palpation')}</option>
                                                    </select>
                                                    <label className="font-semibold text-gray-600 ml-2">{t('Time')}:</label>
                                                    <input
                                                        type="text"
                                                        className="border rounded px-1.5 py-1 text-xs w-20 bg-white"
                                                        placeholder="e.g. 10:30 AM"
                                                        value={soapNote.iopTime}
                                                        onChange={(e) => setSoapNote({ ...soapNote, iopTime: e.target.value })}
                                                    />
                                                </div>
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                                                <div className="flex items-center gap-3 bg-blue-50/50 border border-blue-200 rounded p-2.5">
                                                    <span className="font-bold text-blue-900 w-28">{t('IOP Right (OD)')}:</span>
                                                    <div className="flex items-center gap-1.5 flex-1">
                                                        <input
                                                            type="text"
                                                            className="border rounded px-2 py-1 text-sm font-semibold w-24 bg-white focus:ring-1 focus:ring-blue-400"
                                                            placeholder="e.g. 14"
                                                            value={soapNote.iopOD}
                                                            onChange={(e) => setSoapNote({ ...soapNote, iopOD: e.target.value })}
                                                        />
                                                        <span className="text-gray-600 font-medium">mmHg</span>
                                                        <span className="text-[11px] text-gray-400 ml-2">({t('Normal')}: 10 - 21 mmHg)</span>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-3 bg-emerald-50/50 border border-emerald-200 rounded p-2.5">
                                                    <span className="font-bold text-emerald-900 w-28">{t('IOP Left (OS)')}:</span>
                                                    <div className="flex items-center gap-1.5 flex-1">
                                                        <input
                                                            type="text"
                                                            className="border rounded px-2 py-1 text-sm font-semibold w-24 bg-white focus:ring-1 focus:ring-emerald-400"
                                                            placeholder="e.g. 15"
                                                            value={soapNote.iopOS}
                                                            onChange={(e) => setSoapNote({ ...soapNote, iopOS: e.target.value })}
                                                        />
                                                        <span className="text-gray-600 font-medium">mmHg</span>
                                                        <span className="text-[11px] text-gray-400 ml-2">({t('Normal')}: 10 - 21 mmHg)</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* 3. Anterior Segment Examination */}
                                        <div className="border rounded-lg p-3.5 bg-white space-y-3">
                                            <h5 className="font-bold text-sm text-teal-800 flex items-center gap-1.5 border-b pb-1.5">
                                                <span>🔍 3. {t('Anterior Segment Examination (Slit Lamp Biomicroscopy)')}</span>
                                            </h5>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                {/* OD Anterior */}
                                                <div className="bg-blue-50/30 border border-blue-200 rounded-lg p-3 space-y-2.5 text-xs">
                                                    <p className="font-bold text-blue-900 border-b border-blue-200 pb-1 text-xs uppercase">{t('Right Eye (OD / RE)')}</p>
                                                    <div>
                                                        <label className="block text-gray-700 font-semibold mb-0.5">{t('Adnexa & Lids')}:</label>
                                                        <textarea className="w-full border p-1.5 rounded bg-white" rows="2" placeholder={t('Eyelids, lashes, trichiasis, ptosis, lid lag, lacrimal apparatus...')} value={soapNote.adnexaOD} onChange={(e) => setSoapNote({ ...soapNote, adnexaOD: e.target.value })} />
                                                    </div>
                                                    <div>
                                                        <label className="block text-gray-700 font-semibold mb-0.5">{t('Conjunctiva & Sclera')}:</label>
                                                        <textarea className="w-full border p-1.5 rounded bg-white" rows="2" placeholder={t('Bulbar, palpebral, injection, follicles, papillae, pterygium, pinguecula...')} value={soapNote.conjunctivaScleraOD} onChange={(e) => setSoapNote({ ...soapNote, conjunctivaScleraOD: e.target.value })} />
                                                    </div>
                                                    <div>
                                                        <label className="block text-gray-700 font-semibold mb-0.5">{t('Cornea')}:</label>
                                                        <textarea className="w-full border p-1.5 rounded bg-white" rows="2" placeholder={t('Clarity, ulcer, epithelial defect, KP, sensation, arcus...')} value={soapNote.corneaOD} onChange={(e) => setSoapNote({ ...soapNote, corneaOD: e.target.value })} />
                                                    </div>
                                                    <div>
                                                        <label className="block text-gray-700 font-semibold mb-0.5">{t('Anterior Chamber')}:</label>
                                                        <textarea className="w-full border p-1.5 rounded bg-white" rows="2" placeholder={t('Depth (Van Herick), cells, flare, hyphema, hypopyon...')} value={soapNote.anteriorChamberOD} onChange={(e) => setSoapNote({ ...soapNote, anteriorChamberOD: e.target.value })} />
                                                    </div>
                                                    <div>
                                                        <label className="block text-gray-700 font-semibold mb-0.5">{t('Iris & Pupil')}:</label>
                                                        <textarea className="w-full border p-1.5 rounded bg-white" rows="2" placeholder={t('Pattern, synechiae; Pupil size, shape, direct/consensual reflex, RAPD...')} value={soapNote.irisPupilOD} onChange={(e) => setSoapNote({ ...soapNote, irisPupilOD: e.target.value })} />
                                                    </div>
                                                    <div>
                                                        <label className="block text-gray-700 font-semibold mb-0.5">{t('Lens')}:</label>
                                                        <textarea className="w-full border p-1.5 rounded bg-white" rows="2" placeholder={t('Clear, nuclear sclerosis, cortical, PSC, mature cataract, pseudophakic IOL...')} value={soapNote.lensOD} onChange={(e) => setSoapNote({ ...soapNote, lensOD: e.target.value })} />
                                                    </div>
                                                </div>

                                                {/* OS Anterior */}
                                                <div className="bg-emerald-50/30 border border-emerald-200 rounded-lg p-3 space-y-2.5 text-xs">
                                                    <p className="font-bold text-emerald-900 border-b border-emerald-200 pb-1 text-xs uppercase">{t('Left Eye (OS / LE)')}</p>
                                                    <div>
                                                        <label className="block text-gray-700 font-semibold mb-0.5">{t('Adnexa & Lids')}:</label>
                                                        <textarea className="w-full border p-1.5 rounded bg-white" rows="2" placeholder={t('Eyelids, lashes, trichiasis, ptosis, lid lag, lacrimal apparatus...')} value={soapNote.adnexaOS} onChange={(e) => setSoapNote({ ...soapNote, adnexaOS: e.target.value })} />
                                                    </div>
                                                    <div>
                                                        <label className="block text-gray-700 font-semibold mb-0.5">{t('Conjunctiva & Sclera')}:</label>
                                                        <textarea className="w-full border p-1.5 rounded bg-white" rows="2" placeholder={t('Bulbar, palpebral, injection, follicles, papillae, pterygium, pinguecula...')} value={soapNote.conjunctivaScleraOS} onChange={(e) => setSoapNote({ ...soapNote, conjunctivaScleraOS: e.target.value })} />
                                                    </div>
                                                    <div>
                                                        <label className="block text-gray-700 font-semibold mb-0.5">{t('Cornea')}:</label>
                                                        <textarea className="w-full border p-1.5 rounded bg-white" rows="2" placeholder={t('Clarity, ulcer, epithelial defect, KP, sensation, arcus...')} value={soapNote.corneaOS} onChange={(e) => setSoapNote({ ...soapNote, corneaOS: e.target.value })} />
                                                    </div>
                                                    <div>
                                                        <label className="block text-gray-700 font-semibold mb-0.5">{t('Anterior Chamber')}:</label>
                                                        <textarea className="w-full border p-1.5 rounded bg-white" rows="2" placeholder={t('Depth (Van Herick), cells, flare, hyphema, hypopyon...')} value={soapNote.anteriorChamberOS} onChange={(e) => setSoapNote({ ...soapNote, anteriorChamberOS: e.target.value })} />
                                                    </div>
                                                    <div>
                                                        <label className="block text-gray-700 font-semibold mb-0.5">{t('Iris & Pupil')}:</label>
                                                        <textarea className="w-full border p-1.5 rounded bg-white" rows="2" placeholder={t('Pattern, synechiae; Pupil size, shape, direct/consensual reflex, RAPD...')} value={soapNote.irisPupilOS} onChange={(e) => setSoapNote({ ...soapNote, irisPupilOS: e.target.value })} />
                                                    </div>
                                                    <div>
                                                        <label className="block text-gray-700 font-semibold mb-0.5">{t('Lens')}:</label>
                                                        <textarea className="w-full border p-1.5 rounded bg-white" rows="2" placeholder={t('Clear, nuclear sclerosis, cortical, PSC, mature cataract, pseudophakic IOL...')} value={soapNote.lensOS} onChange={(e) => setSoapNote({ ...soapNote, lensOS: e.target.value })} />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* 4. Posterior Segment / Fundus Examination */}
                                        <div className="border rounded-lg p-3.5 bg-white space-y-3">
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-2">
                                                <h5 className="font-bold text-sm text-teal-800 flex items-center gap-1.5">
                                                    <span>👁️ 4. {t('Posterior Segment / Funduscopy')}</span>
                                                </h5>
                                                <div className="flex items-center gap-2 text-xs">
                                                    <label className="font-semibold text-gray-700">{t('Dilating Drops')}:</label>
                                                    <input
                                                        type="text"
                                                        className="border rounded px-2 py-1 text-xs w-60 bg-amber-50/60 border-amber-300"
                                                        placeholder="e.g. Tropicamide 1% + Phenylephrine 2.5%"
                                                        value={soapNote.dilatingDrops}
                                                        onChange={(e) => setSoapNote({ ...soapNote, dilatingDrops: e.target.value })}
                                                    />
                                                </div>
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                {/* OD Posterior */}
                                                <div className="bg-blue-50/30 border border-blue-200 rounded-lg p-3 space-y-2.5 text-xs">
                                                    <p className="font-bold text-blue-900 border-b border-blue-200 pb-1 text-xs uppercase">{t('Right Eye (OD / RE)')}</p>
                                                    <div>
                                                        <label className="block text-gray-700 font-semibold mb-0.5">{t('Optic Disc & Cup-to-Disc Ratio (CDR)')}:</label>
                                                        <textarea className="w-full border p-1.5 rounded bg-white" rows="2" placeholder={t('CDR (e.g. 0.3), margins sharp/blurred, rim pallor, notch, ISNT rule...')} value={soapNote.opticDiscOD} onChange={(e) => setSoapNote({ ...soapNote, opticDiscOD: e.target.value })} />
                                                    </div>
                                                    <div>
                                                        <label className="block text-gray-700 font-semibold mb-0.5">{t('Macula & Fovea')}:</label>
                                                        <textarea className="w-full border p-1.5 rounded bg-white" rows="2" placeholder={t('Foveal reflex present/dull, macular edema, drusen, scars...')} value={soapNote.maculaOD} onChange={(e) => setSoapNote({ ...soapNote, maculaOD: e.target.value })} />
                                                    </div>
                                                    <div>
                                                        <label className="block text-gray-700 font-semibold mb-0.5">{t('Retinal Blood Vessels')}:</label>
                                                        <textarea className="w-full border p-1.5 rounded bg-white" rows="2" placeholder={t('A:V ratio 2:3, caliber, attenuation, AV nipping, neovascularization...')} value={soapNote.retinaVesselsOD} onChange={(e) => setSoapNote({ ...soapNote, retinaVesselsOD: e.target.value })} />
                                                    </div>
                                                    <div>
                                                        <label className="block text-gray-700 font-semibold mb-0.5">{t('Peripheral Retina / Background')}:</label>
                                                        <textarea className="w-full border p-1.5 rounded bg-white" rows="2" placeholder={t('Hemorrhages, microaneurysms, hard exudates, cotton wool spots, tears...')} value={soapNote.retinaBackgroundOD} onChange={(e) => setSoapNote({ ...soapNote, retinaBackgroundOD: e.target.value })} />
                                                    </div>
                                                    <div>
                                                        <label className="block text-gray-700 font-semibold mb-0.5">{t('Vitreous')}:</label>
                                                        <textarea className="w-full border p-1.5 rounded bg-white" rows="1" placeholder={t('Clear, floaters, vitreous hemorrhage, PVD...')} value={soapNote.vitreousOD} onChange={(e) => setSoapNote({ ...soapNote, vitreousOD: e.target.value })} />
                                                    </div>
                                                </div>

                                                {/* OS Posterior */}
                                                <div className="bg-emerald-50/30 border border-emerald-200 rounded-lg p-3 space-y-2.5 text-xs">
                                                    <p className="font-bold text-emerald-900 border-b border-emerald-200 pb-1 text-xs uppercase">{t('Left Eye (OS / LE)')}</p>
                                                    <div>
                                                        <label className="block text-gray-700 font-semibold mb-0.5">{t('Optic Disc & Cup-to-Disc Ratio (CDR)')}:</label>
                                                        <textarea className="w-full border p-1.5 rounded bg-white" rows="2" placeholder={t('CDR (e.g. 0.3), margins sharp/blurred, rim pallor, notch, ISNT rule...')} value={soapNote.opticDiscOS} onChange={(e) => setSoapNote({ ...soapNote, opticDiscOS: e.target.value })} />
                                                    </div>
                                                    <div>
                                                        <label className="block text-gray-700 font-semibold mb-0.5">{t('Macula & Fovea')}:</label>
                                                        <textarea className="w-full border p-1.5 rounded bg-white" rows="2" placeholder={t('Foveal reflex present/dull, macular edema, drusen, scars...')} value={soapNote.maculaOS} onChange={(e) => setSoapNote({ ...soapNote, maculaOS: e.target.value })} />
                                                    </div>
                                                    <div>
                                                        <label className="block text-gray-700 font-semibold mb-0.5">{t('Retinal Blood Vessels')}:</label>
                                                        <textarea className="w-full border p-1.5 rounded bg-white" rows="2" placeholder={t('A:V ratio 2:3, caliber, attenuation, AV nipping, neovascularization...')} value={soapNote.retinaVesselsOS} onChange={(e) => setSoapNote({ ...soapNote, retinaVesselsOS: e.target.value })} />
                                                    </div>
                                                    <div>
                                                        <label className="block text-gray-700 font-semibold mb-0.5">{t('Peripheral Retina / Background')}:</label>
                                                        <textarea className="w-full border p-1.5 rounded bg-white" rows="2" placeholder={t('Hemorrhages, microaneurysms, hard exudates, cotton wool spots, tears...')} value={soapNote.retinaBackgroundOS} onChange={(e) => setSoapNote({ ...soapNote, retinaBackgroundOS: e.target.value })} />
                                                    </div>
                                                    <div>
                                                        <label className="block text-gray-700 font-semibold mb-0.5">{t('Vitreous')}:</label>
                                                        <textarea className="w-full border p-1.5 rounded bg-white" rows="1" placeholder={t('Clear, floaters, vitreous hemorrhage, PVD...')} value={soapNote.vitreousOS} onChange={(e) => setSoapNote({ ...soapNote, vitreousOS: e.target.value })} />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* 5. Motility, Alignment, Special Tests & Systemic */}
                                        <div className="border rounded-lg p-3.5 bg-slate-50/70 space-y-3 text-xs">
                                            <h5 className="font-bold text-sm text-teal-800 flex items-center gap-1.5">
                                                <span>⚙️ 5. {t('Motility, Special Investigations & Systemic Status')}</span>
                                            </h5>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                <div>
                                                    <label className="block text-gray-700 font-semibold mb-1">{t('Ocular Motility & Alignment (9 Gazes)')}:</label>
                                                    <textarea
                                                        className="w-full border p-2 rounded bg-white"
                                                        rows="2"
                                                        placeholder={t('Full & free in all 9 cardinal positions of gaze, orthophoric / strabismus / nystagmus...')}
                                                        value={soapNote.ocularMotility}
                                                        onChange={(e) => setSoapNote({ ...soapNote, ocularMotility: e.target.value })}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-gray-700 font-semibold mb-1">{t('Past Ocular History / Traditional Eye Medicine (TEM)')}:</label>
                                                    <textarea
                                                        className="w-full border p-2 rounded bg-white"
                                                        rows="2"
                                                        placeholder={t('Ocular trauma, surgeries, glasses, traditional eye medications used (breast milk, herbal drops, kerosene, battery water)...')}
                                                        value={soapNote.ocularHistoryNotes}
                                                        onChange={(e) => setSoapNote({ ...soapNote, ocularHistoryNotes: e.target.value })}
                                                    />
                                                </div>
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                <div>
                                                    <label className="block text-blue-900 font-semibold mb-1">{t('Gonioscopy & Special Tests (OD)')}:</label>
                                                    <textarea
                                                        className="w-full border p-2 rounded bg-white"
                                                        rows="2"
                                                        placeholder={t('OD Shaffer angle grade (I-IV), visual field confrontation, pachymetry...')}
                                                        value={soapNote.gonioscopySpecialOD}
                                                        onChange={(e) => setSoapNote({ ...soapNote, gonioscopySpecialOD: e.target.value })}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-emerald-900 font-semibold mb-1">{t('Gonioscopy & Special Tests (OS)')}:</label>
                                                    <textarea
                                                        className="w-full border p-2 rounded bg-white"
                                                        rows="2"
                                                        placeholder={t('OS Shaffer angle grade (I-IV), visual field confrontation, pachymetry...')}
                                                        value={soapNote.gonioscopySpecialOS}
                                                        onChange={(e) => setSoapNote({ ...soapNote, gonioscopySpecialOS: e.target.value })}
                                                    />
                                                </div>
                                            </div>
                                            <div>
                                                <label className="block text-gray-700 font-semibold mb-1">{t('General Appearance & Systemic Findings (BP, DM/Sickle cell status)')}:</label>
                                                <textarea
                                                    className="w-full border p-2 rounded bg-white"
                                                    rows="2"
                                                    placeholder={t('Patient general condition, blood pressure, pulse, systemic comorbidities (hypertension, diabetes mellitus, sickle cell disease)...')}
                                                    value={soapNote.generalPhysicalExam || soapNote.generalAppearance}
                                                    onChange={(e) => setSoapNote({ ...soapNote, generalPhysicalExam: e.target.value, generalAppearance: e.target.value })}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    /* Physical Examination Section in Modal for Standard Visits */
                                    <div className="border-t pt-4 mt-4">
                                        <h4 className="font-bold text-lg mb-3 text-teal-700">{t('Physical Examination')}</h4>

                                        <div className="mb-3">
                                            <p className="font-semibold text-gray-700 mb-2">{t('A. General Appearance')}</p>
                                            <label className="block text-gray-600 text-sm mb-1">{t('General')}:</label>
                                            <textarea
                                                className="w-full border p-3 rounded"
                                                rows="2"
                                                value={soapNote.generalAppearance}
                                                onChange={(e) => setSoapNote({ ...soapNote, generalAppearance: e.target.value })}
                                                placeholder={t('General appearance of patient...')}
                                            ></textarea>
                                        </div>

                                        <div>
                                            <p className="font-semibold text-gray-700 mb-2">{t('B. Systemic Examination')}</p>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                <div>
                                                    <label className="block text-gray-600 text-sm mb-1">{t('HEENT')}:</label>
                                                    <textarea className="w-full border p-2 rounded text-sm" rows="2" placeholder={t('No pallor, no jaundice. Pupils PERRLA.')} value={soapNote.heent} onChange={(e) => setSoapNote({ ...soapNote, heent: e.target.value })} />
                                                </div>
                                                <div>
                                                    <label className="block text-gray-600 text-sm mb-1">{t('Neck')}:</label>
                                                    <textarea className="w-full border p-2 rounded text-sm" rows="2" placeholder={t('No lymphadenopathy, no JVD.')} value={soapNote.neck} onChange={(e) => setSoapNote({ ...soapNote, neck: e.target.value })} />
                                                </div>
                                                <div>
                                                    <label className="block text-gray-600 text-sm mb-1">{t('CVS')}:</label>
                                                    <textarea className="w-full border p-2 rounded text-sm" rows="2" placeholder={t('S1, S2 normal, no murmurs.')} value={soapNote.cvs} onChange={(e) => setSoapNote({ ...soapNote, cvs: e.target.value })} />
                                                </div>
                                                <div>
                                                    <label className="block text-gray-600 text-sm mb-1">{t('Resp')}:</label>
                                                    <textarea className="w-full border p-2 rounded text-sm" rows="2" placeholder={t('Clear breath sounds bilaterally.')} value={soapNote.resp} onChange={(e) => setSoapNote({ ...soapNote, resp: e.target.value })} />
                                                </div>
                                                <div>
                                                    <label className="block text-gray-600 text-sm mb-1">{t('Abd')}:</label>
                                                    <textarea className="w-full border p-2 rounded text-sm" rows="2" placeholder={t('Soft, non-tender, no organomegaly.')} value={soapNote.abd} onChange={(e) => setSoapNote({ ...soapNote, abd: e.target.value })} />
                                                </div>
                                                <div>
                                                    <label className="block text-gray-600 text-sm mb-1">{t('Neuro')}:</label>
                                                    <textarea className="w-full border p-2 rounded text-sm" rows="2" placeholder={t('Grossly intact.')} value={soapNote.neuro} onChange={(e) => setSoapNote({ ...soapNote, neuro: e.target.value })} />
                                                </div>
                                                <div>
                                                    <label className="block text-gray-600 text-sm mb-1">{t('MSK')}:</label>
                                                    <textarea className="w-full border p-2 rounded text-sm" rows="2" placeholder={t('Full ROM, no deformities.')} value={soapNote.msk} onChange={(e) => setSoapNote({ ...soapNote, msk: e.target.value })} />
                                                </div>
                                                <div>
                                                    <label className="block text-gray-600 text-sm mb-1">{t('Skin')}:</label>
                                                    <textarea className="w-full border p-2 rounded text-sm" rows="2" placeholder={t('Intact, no rashes.')} value={soapNote.skin} onChange={(e) => setSoapNote({ ...soapNote, skin: e.target.value })} />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <div className="border-t pt-4 mt-4">
                                    <h4 className="font-bold text-lg mb-3 text-gray-800">{t('Assessment & Plan')}</h4>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-gray-700 mb-2 font-semibold">
                                                {t('A - Assessment (Diagnosis)')} <span className="text-red-500">*</span>
                                            </label>

                                            {/* ICD11 Search and Add */}
                                            <div className={`space-y-3 p-3 border rounded mb-3 ${soapNote.diagnosis.length === 0 ? 'bg-red-50 border-red-300' : 'bg-gray-50'}`}>
                                                <div className="relative">
                                                    <div className="flex gap-2">
                                                        <div className="relative flex-1">
                                                            <FaSearch className="absolute left-3 top-3 text-gray-400" />
                                                            <input
                                                                type="text"
                                                                className="w-full border p-2 pl-10 rounded text-sm shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                                                placeholder={t('Search ICD-11 by code or diagnosis name...')}
                                                                value={diagSearchTerm}
                                                                onChange={(e) => {
                                                                    setDiagSearchTerm(e.target.value);
                                                                    setShowDiagDropdown(true);
                                                                }}
                                                                onFocus={() => setShowDiagDropdown(true)}
                                                            />
                                                        </div>
                                                    </div>

                                                    {showDiagDropdown && diagSearchTerm && (
                                                        <div className="absolute z-20 w-full bg-white border rounded shadow-xl max-h-60 overflow-y-auto mt-1 border-gray-200">
                                                            {(() => {
                                                                const customCodes = JSON.parse(localStorage.getItem('kuntau_customIcdCodes') || '[]');
                                                                const allDiagData = [...icd11Data, ...customCodes];
                                                                const filtered = allDiagData.filter(d =>
                                                                    d.code.toLowerCase().includes(diagSearchTerm.toLowerCase()) ||
                                                                    d.description.toLowerCase().includes(diagSearchTerm.toLowerCase())
                                                                );

                                                                if (filtered.length > 0) {
                                                                    return filtered.map((diag, idx) => (
                                                                        <div
                                                                            key={idx}
                                                                            className="p-3 hover:bg-blue-50 cursor-pointer text-sm border-b last:border-0 flex justify-between items-center transition-colors"
                                                                            onClick={() => {
                                                                                if (!soapNote.diagnosis.find(d => d.code === diag.code)) {
                                                                                    setSoapNote({
                                                                                        ...soapNote,
                                                                                        diagnosis: [...soapNote.diagnosis, diag]
                                                                                    });
                                                                                }
                                                                                setDiagSearchTerm('');
                                                                                setShowDiagDropdown(false);
                                                                            }}
                                                                        >
                                                                            <div>
                                                                                <span className={`font-bold mr-2 ${diag.code.startsWith('CUST-') ? 'text-orange-600' : 'text-blue-700'}`}>{diag.code}</span>
                                                                                <span className="text-gray-700">{diag.description}</span>
                                                                                {diag.code.startsWith('CUST-') && (
                                                                                    <span className="ml-2 text-xs bg-orange-100 text-orange-600 px-1 rounded">{t('Custom')}</span>
                                                                                )}
                                                                            </div>
                                                                            <FaPlus className="text-blue-500" />
                                                                        </div>
                                                                    ));
                                                                }

                                                                return (
                                                                    <div className="p-3">
                                                                        <p className="text-gray-400 text-xs text-center mb-2">{t('No matching ICD-11 codes found for')} "<strong>{diagSearchTerm}</strong>"</p>
                                                                        <button
                                                                            className="w-full bg-orange-500 text-white text-sm px-3 py-2 rounded hover:bg-orange-600 flex items-center justify-center gap-2 transition-colors font-semibold"
                                                                            onClick={() => {
                                                                                const stored = JSON.parse(localStorage.getItem('kuntau_customIcdCodes') || '[]');
                                                                                const nextNum = stored.length + 1;
                                                                                const newEntry = {
                                                                                    code: `CUST-${String(nextNum).padStart(3, '0')}`,
                                                                                    description: diagSearchTerm.trim()
                                                                                };
                                                                                // Avoid duplicates
                                                                                const alreadyExists = stored.find(c => c.description.toLowerCase() === newEntry.description.toLowerCase());
                                                                                const entryToAdd = alreadyExists || newEntry;
                                                                                if (!alreadyExists) {
                                                                                    localStorage.setItem('kuntau_customIcdCodes', JSON.stringify([...stored, newEntry]));
                                                                                }
                                                                                if (!soapNote.diagnosis.find(d => d.description.toLowerCase() === entryToAdd.description.toLowerCase())) {
                                                                                    setSoapNote({ ...soapNote, diagnosis: [...soapNote.diagnosis, entryToAdd] });
                                                                                }
                                                                                setDiagSearchTerm('');
                                                                                setShowDiagDropdown(false);
                                                                            }}
                                                                        >
                                                                            <FaPlus /> {t('Add')} "{diagSearchTerm}" {t('as custom diagnosis')}
                                                                        </button>
                                                                    </div>
                                                                );
                                                            })()}
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Selected Diagnoses Tokens */}
                                                {soapNote.diagnosis.length > 0 && (
                                                    <div className="flex flex-wrap gap-2 mt-2">
                                                        {soapNote.diagnosis.map((diag, i) => (
                                                            <span key={i} className="bg-blue-600 text-white px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-2 shadow-sm">
                                                                <span>{diag.code}: {diag.description}</span>
                                                                <button
                                                                    onClick={() => setSoapNote({
                                                                        ...soapNote,
                                                                        diagnosis: soapNote.diagnosis.filter((_, idx) => idx !== i)
                                                                    })}
                                                                    className="hover:text-red-200 transition-colors"
                                                                >
                                                                    <FaTimes />
                                                                </button>
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                            {soapNote.diagnosis.length === 0 && (
                                                <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                                                    <span className="font-bold">âš </span> {t('At least one ICD-11 diagnosis is required before saving.')}
                                                </p>
                                            )}
                                        </div>
                                        <div>
                                            <label className="block text-gray-700 mb-2 font-semibold">{t('P - Plan (Treatment Plan)')}</label>
                                            <textarea
                                                className="w-full border p-3 rounded"
                                                rows="4"
                                                value={soapNote.plan}
                                                onChange={(e) => setSoapNote({ ...soapNote, plan: e.target.value })}
                                                placeholder={t('Treatment plan, follow-up instructions...')}
                                            ></textarea>
                                        </div>
                                    </div>
                                </div>
                                {/* End of Assessment & Plan section */}

                                <div className="flex gap-2">
                                    <button
                                        onClick={handleSaveSOAP}
                                        disabled={soapNote.diagnosis.length === 0}
                                        className={`px-6 py-2 rounded font-semibold transition-colors ${soapNote.diagnosis.length === 0 ? 'bg-gray-300 text-gray-500 cursor-not-allowed' : 'bg-green-600 text-white hover:bg-green-700'}`}
                                    >
                                        {editingNoteId ? t('Update Clinical Note') : t('Save Clinical Note')}
                                    </button>
                                    <button
                                        onClick={() => { setShowSoapModal(false); setEditingNoteId(null); }}
                                        className="bg-gray-400 text-white px-6 py-2 rounded hover:bg-gray-500"
                                    >
                                        {t('Cancel')}
                                    </button>
                                    {soapNote.diagnosis.length === 0 && (
                                        <span className="text-red-500 text-sm font-medium">⚠ {t('Diagnosis required to save')}</span>
                                    )}
                                </div>
                                </div>
                            )}
                        </div>
                    </div>
                    );
                })()
            }

            {/* Send Investigation Modal (Unified Lab, Ophthalmology, Radiology) */}
            {
                showInvestigationModal && (
                    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                        <div className="bg-white rounded-lg p-6 w-full max-w-md">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-xl font-bold">{t('Send Investigation')}</h3>
                                <button onClick={() => setShowInvestigationModal(false)} className="text-gray-500 hover:text-gray-700">
                                    <FaTimes size={24} />
                                </button>
                            </div>
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-gray-700 mb-2 font-semibold">
                                        {t('Investigation Type')} <span className="text-red-500">*</span>
                                    </label>
                                    <select
                                        className="w-full border p-2 rounded"
                                        value={investigationType}
                                        onChange={(e) => {
                                            setInvestigationType(e.target.value);
                                            setSelectedInvestigationTest('');
                                            setInvestigationSearchTerm('');
                                            setShowInvestigationDropdown(false);
                                        }}
                                    >
                                        <option value="">{t('-- Select Investigation Type --')}</option>
                                        <option value="lab">{t('Laboratory')}</option>
                                        <option value="ophthalmology">{t('Ophthalmology')}</option>
                                        <option value="radiology">{t('Radiology')}</option>
                                    </select>
                                </div>

                                <div className="flex gap-2 items-end">
                                    <div className="flex-1 relative">
                                        <label className="block text-gray-700 mb-2 font-semibold">{t('Search Investigation')}</label>
                                        <input
                                            type="text"
                                            className="w-full border p-2 rounded disabled:bg-gray-100 disabled:text-gray-400"
                                            placeholder={!investigationType ? t('Select investigation type first...') : t('Type to search investigation...')}
                                            disabled={!investigationType}
                                            value={investigationSearchTerm}
                                            onChange={(e) => {
                                                setInvestigationSearchTerm(e.target.value);
                                                setShowInvestigationDropdown(true);
                                                setSelectedInvestigationTest('');
                                            }}
                                            onFocus={() => investigationType && setShowInvestigationDropdown(true)}
                                        />
                                        {showInvestigationDropdown && investigationType && investigationSearchTerm && (
                                            <div className="absolute z-10 w-full bg-white border rounded shadow-lg max-h-40 overflow-y-auto mt-1">
                                                {getChargesByInvestigationType(investigationType).filter(c => c.name.toLowerCase().includes(investigationSearchTerm.toLowerCase())).length > 0 ? (
                                                    getChargesByInvestigationType(investigationType).filter(c => c.name.toLowerCase().includes(investigationSearchTerm.toLowerCase())).map(charge => (
                                                        <div
                                                            key={charge._id}
                                                            className="p-2 hover:bg-purple-50 cursor-pointer text-sm"
                                                            onClick={() => {
                                                                setSelectedInvestigationTest(charge._id);
                                                                setInvestigationSearchTerm(charge.name);
                                                                setShowInvestigationDropdown(false);
                                                            }}
                                                        >
                                                            <div className="font-semibold">{charge.name}</div>
                                                            <div className="text-xs text-gray-500">₦{charge.basePrice}</div>
                                                        </div>
                                                    ))
                                                ) : (
                                                    <div className="p-2 text-gray-500 text-sm">{t('No matches found')}</div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                    <button
                                        onClick={handleAddInvestigationToQueue}
                                        disabled={!selectedInvestigationTest}
                                        className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:bg-gray-300 h-[42px]"
                                    >
                                        {t('Add')}
                                    </button>
                                </div>

                                {/* List of selected investigations */}
                                {tempInvestigationOrders.length > 0 && (
                                    <div className="border rounded max-h-40 overflow-y-auto">
                                        <table className="w-full text-sm text-left">
                                            <thead className="bg-gray-100">
                                                <tr>
                                                    <th className="p-2">{t('Type')}</th>
                                                    <th className="p-2">{t('Investigation')}</th>
                                                    <th className="p-2">{t('Price')}</th>
                                                    <th className="p-2">{t('Action')}</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {tempInvestigationOrders.map(item => (
                                                    <tr key={`${item.investigationType}-${item._id}`} className="border-b">
                                                        <td className="p-2 capitalize text-xs font-semibold text-purple-700">{t(item.investigationType === 'lab' ? 'Laboratory' : item.investigationType === 'ophthalmology' ? 'Ophthalmology' : 'Radiology')}</td>
                                                        <td className="p-2">{item.name}</td>
                                                        <td className="p-2">₦{item.basePrice}</td>
                                                        <td className="p-2">
                                                            <button
                                                                onClick={() => handleRemoveInvestigationFromQueue(item._id, item.investigationType)}
                                                                className="text-red-600 hover:text-red-800"
                                                            >
                                                                <FaTrash />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}

                                <div>
                                    <label className="block text-gray-700 mb-2 font-semibold">{t('Clinical Detail')}</label>
                                    <textarea
                                        className="w-full border p-2 rounded"
                                        rows="3"
                                        placeholder={t('Add clinical details for the lab scientist...')}
                                        value={investigationClinicalDetails}
                                        onChange={(e) => setInvestigationClinicalDetails(e.target.value)}
                                    ></textarea>
                                </div>

                                <div className="flex gap-2 justify-end mt-4">
                                    <button
                                        onClick={() => setShowInvestigationModal(false)}
                                        className="bg-gray-400 text-white px-6 py-2 rounded hover:bg-gray-500"
                                    >
                                        {t('Cancel')}
                                    </button>
                                    <button
                                        onClick={handlePlaceInvestigationOrder}
                                        disabled={tempInvestigationOrders.length === 0 && !selectedInvestigationTest}
                                        className="bg-purple-600 text-white px-6 py-2 rounded hover:bg-purple-700 disabled:bg-gray-400 font-semibold"
                                    >
                                        {t('Place Order(s)')}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )
            }





            {/* Prescription Modal */}
            {
                showRxModal && (
                    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                        <div className="bg-white rounded-lg p-6 w-full max-w-5xl">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-xl font-bold">{t('Add Prescription')}</h3>
                                <button onClick={() => setShowRxModal(false)} className="text-gray-500 hover:text-gray-700">
                                    <FaTimes size={24} />
                                </button>
                            </div>
                            <div className="space-y-4">
                                <div className="space-y-4">
                                    {/* Drug Search & Add Form */}
                                    <div className="bg-gray-50 p-4 rounded border">
                                        <h4 className="font-semibold text-sm text-gray-700 mb-3">{t('Add Drug to List')}</h4>
                                        <div className="mb-3 relative">
                                            <label className="block text-xs text-gray-600 mb-1">{t('Search Drug')}</label>
                                            <input
                                                type="text"
                                                className="w-full border p-2 rounded"
                                                placeholder={t('Type to search...')}
                                                value={drugSearchTerm}
                                                onChange={(e) => setDrugSearchTerm(e.target.value)}
                                            />
                                            {showDrugDropdown && filteredDrugs.length > 0 && (
                                                <div className="absolute z-10 w-full bg-white border rounded shadow-lg max-h-40 overflow-y-auto mt-1">
                                                    {filteredDrugs.map(drug => (
                                                        <div
                                                            key={drug._id}
                                                            className={`p-2 hover:bg-blue-50 cursor-pointer text-sm ${drug.quantity <= 0 || (drug.expiryDate && new Date(drug.expiryDate) < new Date()) ? 'bg-red-50' : ''}`}
                                                            onClick={() => handleSelectDrugFromSearch(drug)}
                                                        >
                                                            <div className="font-semibold flex justify-between">
                                                                <span>{drug.name}</span>
                                                                {drug.expiryDate && new Date(drug.expiryDate) < new Date() && (
                                                                    <span className="text-[10px] bg-red-600 text-white px-1 rounded">{t('EXPIRED')}</span>
                                                                )}
                                                                {drug.quantity <= 0 && (
                                                                    <span className="text-[10px] bg-gray-600 text-white px-1 rounded">{t('OUT OF STOCK')}</span>
                                                                )}
                                                            </div>
                                                            <div className="text-xs text-gray-500">
                                                                {t('Total Stock')}: {drug.quantity} {drug.batches.length > 1 && `(${drug.batches.length} ${t('batches')})`} | ₦{drug.price}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>

                                        {selectedDrug && (
                                            <div className="space-y-3 pt-1">
                                                <div className="grid grid-cols-1 md:grid-cols-5 gap-2 items-end">
                                                    <div>
                                                        <label className="block text-xs text-gray-600 mb-1 font-semibold">{t('Route')}</label>
                                                        <select
                                                            className="w-full border p-2 rounded text-sm"
                                                            value={drugRoute}
                                                            onChange={(e) => setDrugRoute(e.target.value)}
                                                        >
                                                            <option value="">{t('-- Route --')}</option>
                                                            {metadataOptions.route.map(m => (
                                                                <option key={m._id} value={m.value}>{m.value}</option>
                                                            ))}
                                                            {!metadataOptions.route.find(m => m.value === drugRoute) && drugRoute && (
                                                                <option value={drugRoute}>{drugRoute}</option>
                                                            )}
                                                        </select>
                                                    </div>
                                                    <div>
                                                        <label className="block text-xs text-gray-600 mb-1 font-semibold">{t('Strength')}</label>
                                                        <select
                                                            className="w-full border p-2 rounded text-sm"
                                                            value={drugStrength}
                                                            onChange={(e) => setDrugStrength(e.target.value)}
                                                        >
                                                            <option value="">{t('-- Strength --')}</option>
                                                            {metadataOptions.dosage.map(m => (
                                                                <option key={m._id} value={m.value}>{m.value}</option>
                                                            ))}
                                                            {!metadataOptions.dosage.find(m => m.value === drugStrength) && drugStrength && (
                                                                <option value={drugStrength}>{drugStrength}</option>
                                                            )}
                                                        </select>
                                                    </div>
                                                    <div>
                                                        <label className="block text-xs text-gray-600 mb-1 font-semibold">{t('Formulation')}</label>
                                                        <select
                                                            className="w-full border p-2 rounded text-sm"
                                                            value={drugFormulation}
                                                            onChange={(e) => setDrugFormulation(e.target.value)}
                                                        >
                                                            <option value="">{t('-- Formulation --')}</option>
                                                            {metadataOptions.form.map(m => (
                                                                <option key={m._id} value={m.value}>{m.value}</option>
                                                            ))}
                                                            {!metadataOptions.form.find(m => m.value === drugFormulation) && drugFormulation && (
                                                                <option value={drugFormulation}>{drugFormulation}</option>
                                                            )}
                                                        </select>
                                                    </div>
                                                    <div>
                                                        <label className="block text-xs text-gray-600 mb-1 font-semibold">{t('Dosage')}</label>
                                                        <input
                                                            type="text"
                                                            className="w-full border p-2 rounded text-sm"
                                                            value={drugDosageText}
                                                            onChange={(e) => setDrugDosageText(e.target.value)}
                                                            placeholder={t('e.g. 1 Tablet')}
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-xs text-gray-600 mb-1 font-semibold">{t('Frequency')}</label>
                                                        <select
                                                            className="w-full border p-2 rounded text-sm"
                                                            value={drugFrequency}
                                                            onChange={(e) => setDrugFrequency(e.target.value)}
                                                        >
                                                            <option value="">{t('-- Freq --')}</option>
                                                            {metadataOptions.frequency.map(m => (
                                                                <option key={m._id} value={m.value}>{m.value}</option>
                                                            ))}
                                                            {!metadataOptions.frequency.find(m => m.value === drugFrequency) && drugFrequency && (
                                                                <option value={drugFrequency}>{drugFrequency}</option>
                                                            )}
                                                        </select>
                                                    </div>
                                                </div>

                                                <div className="grid grid-cols-1 md:grid-cols-5 gap-2 items-end">
                                                    <div>
                                                        <label className="block text-xs text-gray-600 mb-1 font-semibold">{t('Duration')}</label>
                                                        <input
                                                            type="text"
                                                            className="w-full border p-2 rounded text-sm"
                                                            value={drugDuration}
                                                            onChange={(e) => setDrugDuration(e.target.value)}
                                                            placeholder={t('5 days')}
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-xs text-gray-600 mb-1 font-semibold">{t('Quantity')}</label>
                                                        <input
                                                            type="number"
                                                            className="w-full border p-2 rounded text-sm"
                                                            value={drugQuantity}
                                                            onChange={(e) => setDrugQuantity(parseInt(e.target.value) || 1)}
                                                            min="1"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-xs text-gray-600 mb-1 font-semibold">{t('Note')}</label>
                                                        <input
                                                            type="text"
                                                            className="w-full border p-2 rounded text-sm"
                                                            value={drugNote}
                                                            onChange={(e) => setDrugNote(e.target.value)}
                                                            placeholder={t('e.g. After meals')}
                                                        />
                                                    </div>
                                                    <div className="flex flex-col items-center justify-center h-full mb-1">
                                                        <label className="text-[10px] text-gray-600 mb-1 font-bold">{t('Buy Outside')}</label>
                                                        <input
                                                            type="checkbox"
                                                            className="w-5 h-5 cursor-pointer accent-red-600"
                                                            checked={buyOutside}
                                                            onChange={(e) => setBuyOutside(e.target.checked)}
                                                        />
                                                    </div>
                                                    <div>
                                                        <button
                                                            onClick={handleAddDrugToQueue}
                                                            className="w-full bg-blue-600 text-white p-2 rounded hover:bg-blue-700 text-sm font-semibold h-[38px]"
                                                        >
                                                            {t('Add')}
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* Temporary Drug List */}
                                    <div className={`border rounded overflow-x-auto ${tempDrugs.length >= 6 ? 'max-h-72 overflow-y-auto' : ''}`}>
                                        <table className="w-full text-sm text-left">
                                            <thead className="bg-gray-100 sticky top-0 z-10">
                                                <tr>
                                                    <th className="p-2">{t('Drug')}</th>
                                                    <th className="p-2">{t('Route')}</th>
                                                    <th className="p-2">{t('Strength')}</th>
                                                    <th className="p-2">{t('Formulation')}</th>
                                                    <th className="p-2">{t('Dosage')}</th>
                                                    <th className="p-2">{t('Freq')}</th>
                                                    <th className="p-2">{t('Dur')}</th>
                                                    <th className="p-2">{t('Qty')}</th>
                                                    <th className="p-2">{t('Note')}</th>
                                                    <th className="p-2">{t('Action')}</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {tempDrugs.length === 0 ? (
                                                    <tr>
                                                        <td colSpan="10" className="p-4 text-center text-gray-500">
                                                            {t('No drugs added yet. Search and add drugs above.')}
                                                        </td>
                                                    </tr>
                                                ) : (
                                                    tempDrugs.map(drug => (
                                                        <tr key={drug.id} className={`border-b ${drug.buyOutside ? 'bg-orange-50' : ''}`}>
                                                            <td className="p-2 font-semibold">
                                                                <div className="flex items-center gap-1">
                                                                    {drug.name}
                                                                    {drug.buyOutside && (
                                                                        <span className="text-[10px] bg-orange-200 text-orange-800 px-1 rounded border border-orange-300">{t('BUY OUTSIDE')}</span>
                                                                    )}
                                                                </div>
                                                            </td>
                                                            <td className="p-2">{drug.route || '-'}</td>
                                                            <td className="p-2">{drug.strength || '-'}</td>
                                                            <td className="p-2">{drug.formulation || '-'}</td>
                                                            <td className="p-2">{drug.dosage || '-'}</td>
                                                            <td className="p-2">{drug.frequency || '-'}</td>
                                                            <td className="p-2">{formatDurationText(drug.duration)}</td>
                                                            <td className="p-2">{drug.quantity}</td>
                                                            <td className="p-2 text-xs text-gray-600 max-w-[120px] truncate" title={drug.note}>{drug.note || '-'}</td>
                                                            <td className="p-2">
                                                                <button
                                                                    onClick={() => handleRemoveDrugFromQueue(drug.id)}
                                                                    className="text-red-600 hover:text-red-800"
                                                                >
                                                                    <FaTrash />
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </table>
                                    </div>

                                    <div className="flex gap-2 justify-end mt-4">
                                        <button
                                            onClick={() => setShowRxModal(false)}
                                            className="bg-gray-400 text-white px-6 py-2 rounded hover:bg-gray-500"
                                        >
                                            {t('Cancel')}
                                        </button>
                                        <button
                                            onClick={handlePrescribeAll}
                                            disabled={tempDrugs.length === 0}
                                            className="bg-pink-600 text-white px-6 py-2 rounded hover:bg-pink-700 disabled:bg-gray-400 font-semibold flex items-center gap-2"
                                        >
                                            <FaPills /> {t('Prescribe All')} ({tempDrugs.length})
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )
            }

            {/* Appointment Modal */}
            <AppointmentModal
                isOpen={showAppointmentModal}
                onClose={() => setShowAppointmentModal(false)}
                onSuccess={() => setShowAppointmentModal(false)}
                patientId={id}
                doctorId={user._id} // Pre-fill current doctor
                user={user}
            />

            {/* Convert to Inpatient Modal */}
            {showConvertModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg shadow-xl w-96 overflow-hidden border border-gray-100 font-sans">
                        <div className="bg-purple-700 text-white px-6 py-4 flex justify-between items-center">
                            <h3 className="text-lg font-bold flex items-center gap-2">
                                <FaProcedures /> {t('Admit Patient (Inpatient)')}
                            </h3>
                            <button
                                onClick={() => setShowConvertModal(false)}
                                className="text-white hover:text-gray-200 transition font-bold"
                            >
                                âœ•
                            </button>
                        </div>

                        <div className="p-6">
                            <div className="mb-4 bg-purple-50 p-3 rounded border border-purple-100 text-sm">
                                <p className="font-bold text-purple-900">{patient?.name}</p>
                                <p className="text-gray-600">{t('Converting outpatient encounter to Inpatient admission.')}</p>
                            </div>

                            {/* Deposit Balance status */}
                            <div className="mb-4">
                                <label className="block text-gray-700 font-bold text-sm mb-1">{t('Financial Deposit Balance')}</label>
                                {isRetainership ? (
                                    <div className="p-3 rounded border text-sm font-semibold flex flex-col gap-1 bg-blue-50 text-blue-800 border-blue-200">
                                        <div className="flex justify-between items-center">
                                            <span>{t('Retainership Account')}:</span>
                                            <span className="font-bold">{patient?.hmo || 'N/A'}</span>
                                        </div>
                                        <div className="flex justify-between items-center border-t border-dashed border-blue-300 pt-1 mt-1">
                                            <span>{t('Retainership Wallet Balance')}:</span>
                                            <span className={`font-bold ${(patient?.depositBalance || 0) >= 0 ? 'text-green-700' : 'text-orange-600'}`}>
                                                &#8358;{(patient?.depositBalance || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                            </span>
                                        </div>
                                    </div>
                                ) : (
                                    <div className={`p-3 rounded border text-sm font-semibold flex flex-col gap-1 ${isBlocked
                                        ? 'bg-red-50 text-red-800 border-red-200'
                                        : 'bg-green-50 text-green-800 border-green-200'
                                        }`}>
                                        <div className="flex justify-between items-center">
                                            <span>{t('Patient Deposit')}:</span>
                                            <span className="font-bold">&#8358;{patient?.depositBalance?.toLocaleString() || '0'}</span>
                                        </div>
                                    </div>
                                )}
                                {isRetainership && (
                                    <p className="text-xs text-blue-600 mt-1 font-semibold">
                                        &#x2139;&#xfe0f; {t('Retainership patient — charges will be billed to the Retainership account. Overdraft allowed.')}
                                    </p>
                                )}
                                {isBlocked && (
                                    <p className="text-xs text-red-600 mt-1 font-semibold">
                                        &#9888;&#65039; {t('Patient has no deposit balance. Admission is blocked until a deposit is paid.')}
                                    </p>
                                )}
                            </div>

                            <div className="mb-4">
                                <label className="block text-gray-700 font-bold text-sm mb-2">{t('Select Ward')}</label>
                                <select
                                    className="w-full border p-2 rounded focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm"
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

                            <div className="mb-4">
                                <label className="block text-gray-700 font-bold text-sm mb-2">{t('Select Bed')}</label>
                                <select
                                    className="w-full border p-2 rounded focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm"
                                    value={selectedBed}
                                    onChange={(e) => setSelectedBed(e.target.value)}
                                    disabled={!selectedWard || isBlocked}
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

                            {selectedWard && patient?.provider && (
                                <div className="mb-4 p-3 bg-blue-50 rounded text-xs text-blue-800 border border-blue-100">
                                    <p className="font-bold">{t('Provider')}: {patient.provider}</p>
                                    <p>
                                        {t('Rate')}: ₦{wards.find(w => w._id === selectedWard)?.rates?.[patient.provider] ||
                                            wards.find(w => w._id === selectedWard)?.rates?.Standard ||
                                            wards.find(w => w._id === selectedWard)?.dailyRate || 0}
                                    </p>
                                </div>
                            )}

                            <div className="flex justify-end gap-2 mt-6">
                                <button
                                    onClick={() => setShowConvertModal(false)}
                                    className="bg-gray-300 px-4 py-2 rounded hover:bg-gray-400 text-sm font-semibold transition"
                                >
                                    {t('Cancel')}
                                </button>
                                <button
                                    onClick={handleConvertToInpatient}
                                    disabled={!selectedWard || !selectedBed || isBlocked}
                                    className={`px-4 py-2 rounded text-white text-sm font-semibold transition ${!selectedWard || !selectedBed || isBlocked
                                        ? 'bg-purple-300 cursor-not-allowed'
                                        : 'bg-purple-600 hover:bg-purple-700 shadow-sm'
                                        }`}
                                >
                                    {t('Confirm Admission')}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
            {/* Referral Modal */}
            {
                showReferralModal && (
                    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                        <div className="bg-white rounded-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                            <div className="sticky top-0 bg-white border-b px-6 py-4">
                                <div className="flex justify-between items-center">
                                    <h3 className="text-lg font-bold">
                                        {editingReferral ? t('Edit Referral') : t('Create Referral')}
                                    </h3>
                                    <button
                                        onClick={handleCancelEdit}
                                        className="text-gray-500 hover:text-gray-700"
                                    >
                                        <FaTimes size={20} />
                                    </button>
                                </div>
                            </div>

                            <div className="p-6 space-y-4">
                                <div className="grid grid-cols-1 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            {t('Referred To')}
                                        </label>
                                        <input
                                            type="text"
                                            className="w-full border p-2 rounded text-sm"
                                            value={referralData.referredTo}
                                            onChange={(e) => setReferralData({ ...referralData, referredTo: e.target.value })}
                                            placeholder={t('Specialist/Facility')}
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            {t('Diagnosis')}
                                        </label>
                                        <input
                                            type="text"
                                            className="w-full border p-2 rounded text-sm"
                                            value={referralData.diagnosis}
                                            onChange={(e) => setReferralData({ ...referralData, diagnosis: e.target.value })}
                                            placeholder={t('Current diagnosis')}
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            {t('Reason for Referral')}
                                        </label>
                                        <textarea
                                            className="w-full border p-2 rounded text-sm h-20"
                                            value={referralData.reason}
                                            onChange={(e) => setReferralData({ ...referralData, reason: e.target.value })}
                                            placeholder={t('Detailed reason...')}
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            {t('Medical History')}
                                        </label>
                                        <textarea
                                            className="w-full border p-2 rounded text-sm h-20"
                                            value={referralData.medicalHistory}
                                            onChange={(e) => setReferralData({ ...referralData, medicalHistory: e.target.value })}
                                            placeholder={t('Patient medical history...')}
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            {t('Additional Notes')}
                                        </label>
                                        <textarea
                                            className="w-full border p-2 rounded text-sm h-20"
                                            value={referralData.notes}
                                            onChange={(e) => setReferralData({ ...referralData, notes: e.target.value })}
                                            placeholder={t('Other relevant information...')}
                                        />
                                    </div>
                                </div>

                                <div className="flex justify-end gap-3 pt-4">
                                    <button
                                        onClick={handleCancelEdit}
                                        className="px-4 py-2 text-sm bg-gray-300 rounded hover:bg-gray-400 text-gray-800"
                                    >
                                        {t('Cancel')}
                                    </button>
                                    <button
                                        onClick={handleCreateReferral}
                                        className="px-4 py-2 text-sm bg-purple-600 text-white rounded hover:bg-purple-700 font-medium"
                                    >
                                        {editingReferral ? t('Update') : t('Create')}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )
            }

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

            {/* Drug Administration Modal */}
            {showDrugAdminModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[9999] p-4 animate-fade-in">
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
                                className="px-5 py-2 bg-green-600 hover:bg-green-700 text-white rounded font-bold transition shadow"
                            >
                                {t('Record Administration')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Complete Doctor Order Task Modal */}
            {showCompleteTaskModal && taskToComplete && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[9999] p-4 animate-fade-in">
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
                                    <span className="font-bold text-indigo-900">{translateOrderType(taskToComplete.orderType)}</span>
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
        </Layout >
    );
};

export default PatientDetails;

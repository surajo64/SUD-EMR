import { useState, useEffect, useContext } from "react";
import axios from "axios";
import AuthContext from "../context/AuthContext";
import { AppContext } from "../context/AppContext";
import { useLanguage } from "../context/LanguageContext";
import Layout from "../components/Layout";
import LoadingOverlay from '../components/loadingOverlay';
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import { FaPlus, FaEdit, FaTrash, FaTimes, FaChartLine, FaPrint, FaDownload, FaUpload, FaRedo } from 'react-icons/fa';
import { toast } from 'react-toastify';

const Inventory = () => {
    const { user } = useContext(AuthContext);
    const { backendUrl } = useContext(AppContext);
    const { language, t } = useLanguage();

    // Authorization Check — only main pharmacy pharmacists (or admin/super_admin) can add/edit/import/export
    const isAdminOrMain = user?.role === 'admin' || user?.role === 'super_admin' ||
        (user?.role === 'pharmacist' && user?.assignedPharmacy?.isMainPharmacy === true);

    // States
    const [items, setItems] = useState([]);
    const [alerts, setAlerts] = useState({ lowStock: [], expiringSoon: [], expired: [], summary: {} });
    const [search, setSearch] = useState("");
    const [expiryFilter, setExpiryFilter] = useState("All");
    const [pharmacies, setPharmacies] = useState([]);
    const [selectedPharmacy, setSelectedPharmacy] = useState("");
    const [mainPharmacy, setMainPharmacy] = useState(null);

    // Metadata State
    const [metadata, setMetadata] = useState({
        routes: [],
        forms: [],
        dosages: [],
        frequencies: []
    });

    // Modal State
    const [showModal, setShowModal] = useState(false);
    const [isEditMode, setIsEditMode] = useState(false);
    const [loading, setLoading] = useState(false);
    const [currentItem, setCurrentItem] = useState({
        name: "",
        quantity: "",
        standardFee: "",
        retainershipFee: "",
        familyRetainershipFee: "",
        nhiaFee: "",
        kschmaFee: "",
        purchasingPrice: "",
        supplier: "",
        expiryDate: "",
        batchNumber: "",
        barcode: "",
        reorderLevel: "10",
        route: "",
        form: "",
        dosage: "",
        frequency: "",
        drugUnit: "unit",
        pharmacy: ""
    });

    // Report State
    const [showReportModal, setShowReportModal] = useState(false);
    const [reportDateRange, setReportDateRange] = useState({
        start: new Date().toISOString().split('T')[0],
        end: new Date().toISOString().split('T')[0]
    });
    const [reportData, setReportData] = useState(null);
    const [reportLoading, setReportLoading] = useState(false);

    // Pagination
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 30;

    // Fetch inventory on load
    useEffect(() => {
        fetchPharmacies();
        fetchMetadata();
    }, [user]);

    useEffect(() => {
        // Fetch inventory when pharmacy selection changes (including "All Pharmacies")
        // Only skip if user hasn't loaded yet
        if (user) {
            fetchInventory();
            fetchAlerts();
        }
    }, [selectedPharmacy, user]);

    const fetchPharmacies = async () => {
        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/pharmacies`, config);
            setPharmacies(data);

            // For pharmacists, default to their assigned pharmacy
            if (user.role === 'pharmacist' && user.assignedPharmacy) {
                setSelectedPharmacy(user.assignedPharmacy._id || user.assignedPharmacy);
            } else {
                // For admin and others, default to main pharmacy
                const main = data.find(p => p.isMainPharmacy);
                if (main) {
                    setMainPharmacy(main);
                    setSelectedPharmacy(main._id);
                }
            }
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const fetchInventory = async () => {
        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const url = selectedPharmacy
                ? `${backendUrl}/api/inventory?pharmacy=${selectedPharmacy}`
                : `${backendUrl}/api/inventory`;
            const { data } = await axios.get(url, config);
            setItems(data);
            // Small delay to ensure UI finishes rendering before hiding overlay
            setTimeout(() => setLoading(false), 300);
        } catch (error) {
            console.error(error);
            setLoading(false);
        }
    };

    const fetchAlerts = async () => {
        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            // For pharmacists, only get alerts for their pharmacy
            const pharmacyParam = user.role === 'pharmacist' && user.assignedPharmacy
                ? `?pharmacy=${user.assignedPharmacy._id || user.assignedPharmacy}`
                : selectedPharmacy ? `?pharmacy=${selectedPharmacy}` : '';

            const { data } = await axios.get(`${backendUrl}/api/inventory/alerts${pharmacyParam}`, config);
            setAlerts(data);
        } catch (error) {
            console.error(error);
        }
    };

    const fetchMetadata = async () => {
        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const [routes, forms, dosages, frequencies] = await Promise.all([
                axios.get(`${backendUrl}/api/drug-metadata?type=route`, config),
                axios.get(`${backendUrl}/api/drug-metadata?type=form`, config),
                axios.get(`${backendUrl}/api/drug-metadata?type=dosage`, config),
                axios.get(`${backendUrl}/api/drug-metadata?type=frequency`, config)
            ]);

            setMetadata({
                routes: routes.data,
                forms: forms.data,
                dosages: dosages.data,
                frequencies: frequencies.data
            });
        } catch (error) {
            console.error("Error fetching metadata:", error);
        }
    };

    const checkExpiry = (date) => {
        const today = new Date();
        const exp = new Date(date);
        const diffDays = (exp - today) / (1000 * 60 * 60 * 24);

        if (diffDays < 0) return "Expired";
        if (diffDays <= 30) return "Expiring Soon";
        return "Good";
    };

    const handleDownloadTemplate = () => {
        const templateData = [{
            'Drug Name': 'Paracetamol',
            'Form': 'Tablet',
            'Dosage': '500mg',
            'Route': 'Oral',
            'Quantity': 100,
            'Drug Unit': 'unit',
            'Standard Fee': 50,
            'Retainership Fee': 45,
            'Family Retainership Fee': 40,
            'NHIA Fee': 40,
            'KSCHMA Fee': 40,
            'Purchasing Price': 30,
            'Expiry Date': '2027-12-31',
            'Supplier': 'ABC Pharma',
            'Batch Number': 'BN123',
            'Reorder Level': 10,
            'Frequency': 'TDS'
        }];
        const ws = XLSX.utils.json_to_sheet(templateData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Template');
        XLSX.writeFile(wb, 'DrugInventory_Import_Template.xlsx');
        toast.success(t('Template downloaded'));
    };

    const handleImportExcel = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
            setLoading(true);
            const formData = new FormData();
            formData.append('file', file);
            const config = { headers: { Authorization: `Bearer ${user.token}`, 'Content-Type': 'multipart/form-data' } };

            const pharmacyParam = selectedPharmacy ? `?pharmacy=${selectedPharmacy}` : '';
            const { data } = await axios.post(`${backendUrl}/api/inventory/import-excel${pharmacyParam}`, formData, config);

            toast.success(data.message);
            if (data.results.failed.length > 0) {
                toast.warning(
                    language === 'fr'
                        ? `Échec de l’importation de ${data.results.failed.length} ligne(s).`
                        : `${data.results.failed.length} row(s) failed to import.`
                );
            }
            fetchInventory();
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || t('Error importing inventory'));
        } finally {
            setLoading(false);
            e.target.value = '';
        }
    };

    const exportExcel = () => {
        // Format data for export with pharmacy information
        const exportData = filteredItems.map(item => {
            const baseData = {
                'Drug Name': item.name,
                'Form': item.form,
                'Dosage': item.dosage,
                'Route': item.route,
                'Quantity': item.quantity,
                'Drug Unit': item.drugUnit,
                'Standard Fee': item.standardFee || item.price || 0,
                'Retainership Fee': item.retainershipFee || 0,
                'Family Retainership Fee': item.familyRetainershipFee || 0,
                'NHIA Fee': item.nhiaFee || 0,
                'KSCHMA Fee': item.kschmaFee || 0,
                'Purchasing Price': item.purchasingPrice || 0,
                'Expiry Date': new Date(item.expiryDate).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-GB'),
                'Supplier': item.supplier || '',
                'Batch Number': item.batchNumber || '',
                'Reorder Level': item.reorderLevel || 10
            };

            // Add pharmacy information
            if (!selectedPharmacy && item.pharmacies && item.pharmacies.length > 0) {
                // For aggregated items, show pharmacy breakdown
                baseData['Pharmacy'] = t('Multiple (See breakdown)');
                baseData['Pharmacy Breakdown'] = item.pharmacies.map(p => `${p.name === 'Unknown' ? t('Unknown') : p.name}: ${p.quantity}`).join('; ');
            } else {
                // For single pharmacy items
                baseData['Pharmacy'] = item.pharmacy?.name || t('Unknown');
            }

            return baseData;
        });

        const ws = XLSX.utils.json_to_sheet(exportData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Inventory");
        const buffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
        saveAs(new Blob([buffer], { type: "application/octet-stream" }), `inventory_${new Date().toISOString().split('T')[0]}.xlsx`);
        toast.success(t('Inventory exported successfully'));
    };

    const handleOpenAddModal = () => {
        setIsEditMode(false);

        // Set default pharmacy based on user role
        let defaultPharmacy = "";
        if (user.role === 'pharmacist' && user.assignedPharmacy) {
            // Branch pharmacist: default to their assigned pharmacy
            defaultPharmacy = user.assignedPharmacy._id || user.assignedPharmacy;
        } else if (user.role === 'admin' || user.role === 'super_admin' || (user.role === 'pharmacist' && user.assignedPharmacy?.isMainPharmacy)) {
            // Admin or main pharmacist: default to Main Pharmacy
            defaultPharmacy = mainPharmacy?._id || selectedPharmacy || "";
        } else {
            defaultPharmacy = selectedPharmacy || "";
        }

        setCurrentItem({
            name: "",
            quantity: "",
            standardFee: "",
            retainershipFee: "",
            familyRetainershipFee: "",
            nhiaFee: "",
            kschmaFee: "",
            purchasingPrice: "",
            supplier: "",
            expiryDate: "",
            batchNumber: "",
            barcode: "",
            reorderLevel: "10",
            route: "",
            form: "",
            dosage: "",
            frequency: "",
            drugUnit: "unit",
            pharmacy: defaultPharmacy
        });
        setShowModal(true);
    };

    const handleOpenEditModal = (item) => {
        setIsEditMode(true);
        setCurrentItem({
            ...item,
            standardFee: item.standardFee || item.price || "",
            retainershipFee: item.retainershipFee || "",
            familyRetainershipFee: item.familyRetainershipFee || "",
            nhiaFee: item.nhiaFee || "",
            kschmaFee: item.kschmaFee || "",
            expiryDate: item.expiryDate ? item.expiryDate.substring(0, 10) : "",
            pharmacy: item.pharmacy?._id || item.pharmacy || selectedPharmacy
        });
        setShowModal(true);
    };

    const handleReorder = (item) => {
        setIsEditMode(false); // Creating a NEW entry/batch
        setCurrentItem({
            name: item.name,
            quantity: "",
            standardFee: item.standardFee || item.price || "",
            retainershipFee: item.retainershipFee || "",
            familyRetainershipFee: item.familyRetainershipFee || "",
            nhiaFee: item.nhiaFee || "",
            kschmaFee: item.kschmaFee || "",
            purchasingPrice: item.purchasingPrice || "",
            supplier: item.supplier || "",
            expiryDate: "", // New batch needs new expiry
            batchNumber: "", // New batch needs new batch number
            barcode: item.barcode || "",
            reorderLevel: item.reorderLevel || "10",
            route: item.route || "",
            form: item.form || "",
            dosage: item.dosage || "",
            frequency: item.frequency || "",
            drugUnit: item.drugUnit || "unit",
            pharmacy: item.pharmacy?._id || item.pharmacy || selectedPharmacy || mainPharmacy?._id || ""
        });
        setShowModal(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            if (isEditMode) {
                await axios.put(`${backendUrl}/api/inventory/${currentItem._id}`, currentItem, config);
            } else {
                await axios.post(`${backendUrl}/api/inventory`, currentItem, config);
            }
            setShowModal(false);
            fetchInventory();
            fetchAlerts();
            toast.success(isEditMode ? t("Item updated successfully") : t("Item added successfully"));
        } catch (error) {
            toast.error(t("Error saving item"));
            console.error(error);
        }
    };

    const deleteItem = async (id) => {
        if (!window.confirm(t("Delete this item?"))) return;

        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            await axios.delete(`${backendUrl}/api/inventory/${id}`, config);
            toast.success(t("Item removed"));
            fetchInventory();
        } catch {
            toast.error(t("Error deleting item"));
        }
    };

    const fetchReport = async () => {
        if (!reportDateRange.start || !reportDateRange.end) {
            toast.warning(t('Please select both start and end dates'));
            return;
        }
        try {
            setReportLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            let url = `${backendUrl}/api/inventory/reports/profit-loss?startDate=${reportDateRange.start}&endDate=${reportDateRange.end}`;

            if (selectedPharmacy) {
                url += `&pharmacy=${selectedPharmacy}`;
            }

            const { data } = await axios.get(url, config);
            setReportData(data);
        } catch (error) {
            console.error(error);
            alert(t('Error fetching report'));
        } finally {
            setReportLoading(false);
        }
    };

    // Filtered & searched items with aggregation when viewing all pharmacies
    let filteredItems = items
        .filter((item) => item.name.toLowerCase().includes(search.toLowerCase()))
        .filter((item) => expiryFilter === "All" || checkExpiry(item.expiryDate) === expiryFilter);

    // Hide 0-quantity batches if there is at least one active batch (quantity > 0) of the same drug in the same pharmacy
    filteredItems = filteredItems.filter((item) => {
        if (item.quantity > 0) return true;
        
        const itemPharmacyId = item.pharmacy?._id || item.pharmacy || '';
        const itemPharmacyIdStr = typeof itemPharmacyId === 'object' ? itemPharmacyId.toString() : String(itemPharmacyId);
        
        const hasActiveBatch = filteredItems.some((other) => {
            const otherPharmacyId = other.pharmacy?._id || other.pharmacy || '';
            const otherPharmacyIdStr = typeof otherPharmacyId === 'object' ? otherPharmacyId.toString() : String(otherPharmacyId);
            return (
                other.name.toLowerCase() === item.name.toLowerCase() &&
                otherPharmacyIdStr === itemPharmacyIdStr &&
                other.quantity > 0 &&
                other._id !== item._id
            );
        });
        return !hasActiveBatch;
    });

    // If viewing all pharmacies, aggregate quantities by drug name - but still show batch details
    if (!selectedPharmacy) {
        const aggregated = {};
        filteredItems.forEach(item => {
            const key = item.name.toLowerCase();
            if (!aggregated[key]) {
                aggregated[key] = {
                    _id: `aggregated-${key}`,
                    name: item.name,
                    form: item.form,
                    dosage: item.dosage,
                    route: item.route,
                    drugUnit: item.drugUnit,
                    price: item.price,
                    standardFee: item.standardFee,
                    retainershipFee: item.retainershipFee,
                    familyRetainershipFee: item.familyRetainershipFee,
                    nhiaFee: item.nhiaFee,
                    kschmaFee: item.kschmaFee,
                    expiryDate: item.expiryDate,
                    reorderLevel: item.reorderLevel || 0,
                    quantity: 0,
                    pharmacies: [],
                    batches: []
                };
            }
            aggregated[key].quantity += item.quantity;
            // Track pharmacies (de-duplicate by name)
            const existingPharmacy = aggregated[key].pharmacies.find(p => p.name === (item.pharmacy?.name || 'Unknown'));
            if (existingPharmacy) {
                existingPharmacy.quantity += item.quantity;
            } else {
                aggregated[key].pharmacies.push({
                    name: item.pharmacy?.name || 'Unknown',
                    quantity: item.quantity
                });
            }
            // Track individual batches
            aggregated[key].batches.push({
                batchNumber: item.batchNumber || 'N/A',
                quantity: item.quantity,
                expiryDate: item.expiryDate,
                pharmacy: item.pharmacy?.name || 'Unknown'
            });
            // Keep the earliest expiry date
            if (new Date(item.expiryDate) < new Date(aggregated[key].expiryDate)) {
                aggregated[key].expiryDate = item.expiryDate;
            }
        });
        filteredItems = Object.values(aggregated);
    }

    // For single-pharmacy view: compute which drug names have multiple batches
    // so we can show FEFO labels on the table rows
    const multiBatchDrugs = selectedPharmacy
        ? filteredItems.reduce((acc, item) => {
            const key = item.name.toLowerCase();
            acc[key] = (acc[key] || 0) + 1;
            return acc;
        }, {})
        : {};

    // Pagination logic
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentItems = filteredItems.slice(indexOfFirstItem, indexOfLastItem);
    const totalPages = Math.ceil(filteredItems.length / itemsPerPage);

    // Handler for pharmacy selection with restriction
    const handlePharmacyChange = (e) => {
        const newPharmacyId = e.target.value;

        // Restrict pharmacists to their assigned pharmacy only (unless they are Main Pharmacy)
        if (user.role === 'pharmacist' && user.assignedPharmacy && !user.assignedPharmacy.isMainPharmacy) {
            const assignedId = user.assignedPharmacy._id || user.assignedPharmacy;
            if (newPharmacyId !== assignedId) {
                alert(t('⚠️ Access Denied: You do not have authorization to view this pharmacy inventory. You can only view your assigned pharmacy.'));
                return;
            }
        }

        setSelectedPharmacy(newPharmacyId);
    };

    const getDrugUnitLabel = (unit) => {
        switch ((unit || '').toLowerCase()) {
            case 'unit':
                return t('Unit');
            case 'sachet':
                return t('Sachet');
            case 'packet':
                return t('Packet');
            default:
                return unit;
        }
    };

    // Calculate Summary Stats - unique drug names regardless of batch
    const totalUniqueDrugs = selectedPharmacy
        ? [...new Set(filteredItems.map(i => i.name.toLowerCase()))].length
        : filteredItems.length;
    const totalItemsInStock = filteredItems.reduce((acc, item) => acc + (item.quantity || 0), 0);

    return (
        <Layout>
            {loading && <LoadingOverlay />}
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h2 className="text-2xl font-bold">{t('Pharmacy Inventory')}</h2>
                    <div className="mt-2">
                        <label className="text-sm text-gray-600 mr-2">{t('Pharmacy')}:</label>
                        <select
                            value={selectedPharmacy}
                            onChange={handlePharmacyChange}
                            className="border p-2 rounded text-sm"
                            disabled={user?.role === 'pharmacist' && !user?.assignedPharmacy?.isMainPharmacy}
                        >
                            <option value="">{t('-- All Pharmacies --')}</option>
                            {pharmacies.map(p => (
                                <option key={p._id} value={p._id}>
                                    {p.name} {p.isMainPharmacy && '⭐'}
                                </option>
                            ))}
                        </select>
                        {user?.role === 'pharmacist' && !user?.assignedPharmacy?.isMainPharmacy && (
                            <span className="ml-2 text-xs text-gray-500">{t('(Locked to your pharmacy)')}</span>
                        )}
                    </div>
                </div>
                {isAdminOrMain && (
                    <div className="flex gap-2 flex-wrap">
                        <button
                            onClick={handleDownloadTemplate}
                            className="bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700 flex items-center gap-2 text-sm"
                        >
                            <FaDownload /> {t('Template')}
                        </button>
                        <label className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 flex items-center gap-2 cursor-pointer text-sm">
                            <FaUpload /> {t('Import')}
                            <input type="file" accept=".xlsx,.xls" onChange={handleImportExcel} className="hidden" />
                        </label>
                        <button
                            onClick={exportExcel}
                            className="bg-purple-600 text-white px-4 py-2 rounded hover:bg-purple-700 flex items-center gap-2 text-sm"
                        >
                            <FaDownload /> {t('Export')}
                        </button>
                        <button
                            onClick={handleOpenAddModal}
                            className="bg-green-600 text-white px-4 py-2 rounded flex items-center gap-2 hover:bg-green-700"
                        >
                            <FaPlus /> {t('Add Drug')}
                        </button>
                    </div>
                )}
            </div>

            {/* Alerts Dashboard */}
            {(alerts.summary.lowStockCount > 0 || alerts.summary.expiringSoonCount > 0 || alerts.summary.expiredCount > 0) && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                    {alerts.summary.lowStockCount > 0 && (
                        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded shadow">
                            <p className="text-red-800 font-bold text-lg">
                                {language === 'fr'
                                    ? `${alerts.summary.lowStockCount} articles en stock faible`
                                    : `${alerts.summary.lowStockCount} Low Stock Items`}
                            </p>
                            <p className="text-sm text-red-600 mt-2">{t('Items below reorder level:')}</p>
                            <ul className="text-sm text-red-700 mt-1 max-h-32 overflow-y-auto">
                                {alerts.lowStock.slice(0, 5).map(item => (
                                    <li key={item._id}>
                                        {language === 'fr'
                                            ? `• ${item.name} (${item.quantity} restant(s), seuil à ${item.reorderLevel})`
                                            : `• ${item.name} (${item.quantity} left, reorder at ${item.reorderLevel})`}
                                    </li>
                                ))}
                                {alerts.lowStock.length > 5 && (
                                    <li className="font-semibold">
                                        {language === 'fr'
                                            ? `...et ${alerts.lowStock.length - 5} de plus`
                                            : `...and ${alerts.lowStock.length - 5} more`}
                                    </li>
                                )}
                            </ul>
                        </div>
                    )}
                    {alerts.summary.expiringSoonCount > 0 && (
                        <div className="bg-yellow-50 border-l-4 border-yellow-500 p-4 rounded shadow">
                            <p className="text-yellow-800 font-bold text-lg">
                                {language === 'fr'
                                    ? `${alerts.summary.expiringSoonCount} bientôt expirés`
                                    : `${alerts.summary.expiringSoonCount} Expiring Soon`}
                            </p>
                            <p className="text-sm text-yellow-600 mt-2">{t('Expires within 30 days:')}</p>
                            <ul className="text-sm text-yellow-700 mt-1 max-h-32 overflow-y-auto">
                                {alerts.expiringSoon.slice(0, 5).map(item => (
                                    <li key={item._id}>
                                        {language === 'fr'
                                            ? `• ${item.name} (Exp. : ${new Date(item.expiryDate).toLocaleDateString('fr-FR')})`
                                            : `• ${item.name} (Exp: ${new Date(item.expiryDate).toLocaleDateString('en-GB')})`}
                                    </li>
                                ))}
                                {alerts.expiringSoon.length > 5 && (
                                    <li className="font-semibold">
                                        {language === 'fr'
                                            ? `...et ${alerts.expiringSoon.length - 5} de plus`
                                            : `...and ${alerts.expiringSoon.length - 5} more`}
                                    </li>
                                )}
                            </ul>
                        </div>
                    )}
                    {alerts.summary.expiredCount > 0 && (
                        <div className="bg-gray-50 border-l-4 border-gray-500 p-4 rounded shadow">
                            <p className="text-gray-800 font-bold text-lg">
                                {language === 'fr'
                                    ? `${alerts.summary.expiredCount} articles expirés`
                                    : `${alerts.summary.expiredCount} Expired Items`}
                            </p>
                            <p className="text-sm text-gray-600 mt-2">{t('Remove from inventory:')}</p>
                            <ul className="text-sm text-gray-700 mt-1 max-h-32 overflow-y-auto">
                                {alerts.expired.slice(0, 5).map(item => (
                                    <li key={item._id}>
                                        {language === 'fr'
                                            ? `• ${item.name} (Expiré : ${new Date(item.expiryDate).toLocaleDateString('fr-FR')})`
                                            : `• ${item.name} (Expired: ${new Date(item.expiryDate).toLocaleDateString('en-GB')})`}
                                    </li>
                                ))}
                                {alerts.expired.length > 5 && (
                                    <li className="font-semibold">
                                        {language === 'fr'
                                            ? `...et ${alerts.expired.length - 5} de plus`
                                            : `...and ${alerts.expired.length - 5} more`}
                                    </li>
                                )}
                            </ul>
                        </div>
                    )}
                </div>
            )}

            {/* Inventory Summary Stats */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded shadow flex items-center justify-between">
                    <div>
                        <p className="text-blue-800 font-bold text-lg">{t('Total Unique Drugs')}</p>
                        <p className="text-3xl font-black text-blue-900 mt-1">{totalUniqueDrugs.toLocaleString()}</p>
                    </div>
                    <div className="text-blue-200">
                        <FaChartLine size={48} />
                    </div>
                </div>
                <div className="bg-green-50 border-l-4 border-green-500 p-4 rounded shadow flex items-center justify-between">
                    <div>
                        <p className="text-green-800 font-bold text-lg">{t('Total Items in Stock')}</p>
                        <p className="text-3xl font-black text-green-900 mt-1">{totalItemsInStock.toLocaleString()}</p>
                    </div>
                    <div className="text-green-200">
                        <FaPlus size={48} />
                    </div>
                </div>
            </div>

            {/* Search, Filter, Download */}
            <div className="flex flex-col md:flex-row md:items-center gap-4 mb-6">
                <input
                    type="text"
                    placeholder={t('Search drug...')}
                    className="border p-2 rounded w-full"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
                <select
                    value={expiryFilter}
                    onChange={(e) => setExpiryFilter(e.target.value)}
                    className="border p-2 rounded w-full md:w-40"
                >
                    <option value="All">{t('All')}</option>
                    <option value="Good">{t('Good')}</option>
                    <option value="Expiring Soon">{t('Expiring Soon')}</option>
                    <option value="Expired">{t('Expired')}</option>
                </select>
                {isAdminOrMain && (
                    <button
                        onClick={() => setShowReportModal(true)}
                        className="bg-blue-600 text-white px-4 py-2 rounded flex items-center gap-2 hover:bg-blue-700"
                    >
                        <FaChartLine /> {t('Profit & Loss')}
                    </button>
                )}
            </div>

            {/* Inventory Table */}
            <div className="bg-white rounded shadow overflow-hidden">
                <table className="w-full border-collapse">
                    <thead className="bg-gray-100">
                        <tr>
                            <th className="p-4 border-b text-left">{t('Name')}</th>
                            <th className="p-4 border-b text-left">{t('Batch #')}</th>
                            <th className="p-4 border-b">{t('Qty')}</th>
                            <th className="p-4 border-b">{t('Unit')}</th>
                            <th className="p-4 border-b">{t('Price')}</th>
                            <th className="p-4 border-b">{t('Expiry')}</th>
                            <th className="p-4 border-b">{t('Status')}</th>
                            <th className="p-4 border-b">{t('Pharmacy')}</th>
                            <th className="p-4 border-b">{t('Actions')}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {currentItems.map((item) => (
                            <tr key={item._id} className={`hover:bg-gray-50 ${item.quantity < item.reorderLevel ? 'bg-red-50' : ''}`}>
                                <td className="p-4 border-b">
                                    <div className="font-semibold">{item.name}</div>
                                    <div className="text-xs text-gray-500">
                                        {item.form} - {item.dosage} ({item.route})
                                    </div>
                                    {selectedPharmacy && multiBatchDrugs[item.name.toLowerCase()] > 1 && (() => {
                                        const sameDrugBatches = filteredItems
                                            .filter(i => i.name.toLowerCase() === item.name.toLowerCase())
                                            .sort((a, b) => new Date(a.expiryDate) - new Date(b.expiryDate));
                                        const isEarliest = sameDrugBatches[0]?._id === item._id;
                                        return isEarliest ? (
                                            <span className="inline-block mt-1 text-xs bg-amber-100 text-amber-700 border border-amber-300 px-2 py-0.5 rounded-full font-semibold">
                                                {t('⚡ Deducting First (FEFO)')}
                                            </span>
                                        ) : (
                                            <span className="inline-block mt-1 text-xs bg-blue-50 text-blue-600 border border-blue-200 px-2 py-0.5 rounded-full">
                                                {t('🔜 Next Batch')}
                                            </span>
                                        );
                                    })()}
                                    {!selectedPharmacy && item.batches && item.batches.length > 1 && (
                                        <div className="text-xs text-blue-600 mt-1 font-medium">
                                            {language === 'fr'
                                                ? `${item.batches.length} lots · Déduction par date d’expiration la plus proche`
                                                : `${item.batches.length} batches · Deducting from earliest expiry first`}
                                        </div>
                                    )}
                                </td>
                                {/* Batch Number column */}
                                <td className="p-4 border-b">
                                    {selectedPharmacy ? (
                                        <span className="text-xs font-mono bg-gray-100 px-2 py-1 rounded">
                                            {item.batchNumber || <span className="text-gray-400 italic">{t('No batch')}</span>}
                                        </span>
                                    ) : (
                                        item.batches && item.batches.length > 0 ? (
                                            <div className="space-y-1">
                                                {item.batches.map((b, idx) => (
                                                    <div key={idx} className="text-xs">
                                                        <span className="font-mono bg-gray-100 px-1 rounded">{b.batchNumber === 'N/A' ? t('N/A') : b.batchNumber}</span>
                                                        <span className="text-gray-500 ml-1">
                                                            {language === 'fr' ? `(${b.quantity} unités)` : `(${b.quantity} units)`}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : <span className="text-gray-400 text-xs italic">—</span>
                                    )}
                                </td>
                                <td className={`p-4 border-b ${item.quantity < item.reorderLevel ? "text-red-600 font-bold" : ""}`}>
                                    <div className="font-semibold">{item.quantity}</div>
                                    {!selectedPharmacy && item.pharmacies && item.pharmacies.length > 1 && (
                                        <div className="text-xs text-gray-500 mt-1">
                                            {item.pharmacies.map((p, idx) => (
                                                <div key={idx}>{p.name === 'Unknown' ? t('Unknown') : p.name}: {p.quantity}</div>
                                            ))}
                                        </div>
                                    )}
                                    {item.quantity < item.reorderLevel && <span className="ml-2 text-xs bg-red-600 text-white px-2 py-1 rounded">{t('LOW')}</span>}
                                </td>
                                <td className="p-4 border-b capitalize">{getDrugUnitLabel(item.drugUnit)}</td>
                                <td className="p-4 border-b">
                                    <div className="text-sm">
                                        <div className="flex justify-between gap-2 border-b border-gray-100 pb-1 mb-1">
                                            <span className="text-gray-500">{t('Standard')}:</span>
                                            <span className="font-semibold text-gray-800">₦{(item.standardFee || item.price || 0).toLocaleString()}</span>
                                        </div>
                                        {(item.standardFee > 0 || item.retainershipFee > 0 || item.familyRetainershipFee > 0 || item.nhiaFee > 0 || item.kschmaFee > 0) && (
                                            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                                                {item.standardFee > 0 && (
                                                    <div className="flex justify-between gap-1">
                                                        <span className="text-blue-600">{t('Std')}:</span>
                                                        <span>₦{item.standardFee.toLocaleString()}</span>
                                                    </div>
                                                )}
                                                {item.retainershipFee > 0 && (
                                                    <div className="flex justify-between gap-1">
                                                        <span className="text-purple-600">{t('Corp Ret')}:</span>
                                                        <span>₦{item.retainershipFee.toLocaleString()}</span>
                                                    </div>
                                                )}
                                                {item.familyRetainershipFee > 0 && (
                                                    <div className="flex justify-between gap-1">
                                                        <span className="text-pink-600">{t('Fam Ret')}:</span>
                                                        <span>₦{item.familyRetainershipFee.toLocaleString()}</span>
                                                    </div>
                                                )}
                                                {item.nhiaFee > 0 && (
                                                    <div className="flex justify-between gap-1">
                                                        <span className="text-green-600">NHIA:</span>
                                                        <span>₦{item.nhiaFee.toLocaleString()}</span>
                                                    </div>
                                                )}
                                                {item.kschmaFee > 0 && (
                                                    <div className="flex justify-between gap-1">
                                                        <span className="text-orange-600">KSC:</span>
                                                        <span>₦{item.kschmaFee.toLocaleString()}</span>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </td>
                                <td className="p-4 border-b">{new Date(item.expiryDate).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-GB')}</td>
                                <td className="p-4 border-b font-semibold">
                                    {checkExpiry(item.expiryDate) === "Expired" && <span className="text-red-600">{t('Expired')}</span>}
                                    {checkExpiry(item.expiryDate) === "Expiring Soon" && <span className="text-orange-500">{t('Expiring Soon')}</span>}
                                    {checkExpiry(item.expiryDate) === "Good" && <span className="text-green-600">{t('Good')}</span>}
                                </td>
                                <td className="p-4 border-b text-sm italic">
                                    {item.pharmacy?.name || (item.pharmacies ? item.pharmacies.map(p => p.name === 'Unknown' ? t('Unknown') : p.name).join(', ') : t('Unknown'))}
                                </td>
                                <td className="p-4 border-b space-x-2">
                                    {/* Only allow edit/delete for admin or main pharmacy pharmacists */}
                                    {isAdminOrMain ? (
                                        <>
                                            <button onClick={() => handleReorder(item)} className="text-green-600 hover:text-green-800" title={t('Reorder / Add Batch')}>
                                                <FaRedo />
                                            </button>
                                            <button onClick={() => handleOpenEditModal(item)} className="text-blue-600 hover:text-blue-800" title={t('Edit Item')}>
                                                <FaEdit />
                                            </button>
                                            <button onClick={() => deleteItem(item._id)} className="text-red-600 hover:text-red-800" title={t('Delete Item')}>
                                                <FaTrash />
                                            </button>
                                        </>
                                    ) : (
                                        <span className="text-xs text-gray-400 italic">{t('View Only')}</span>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                {/* Pagination */}
                {totalPages > 1 && (
                    <div className="flex justify-center gap-2 p-4">
                        {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                            <button
                                key={page}
                                className={`px-3 py-1 rounded ${currentPage === page ? "bg-blue-600 text-white" : "bg-gray-200"}`}
                                onClick={() => setCurrentPage(page)}
                            >
                                {page}
                            </button>
                        ))}
                    </div>
                )}

                {currentItems.length === 0 && <p className="p-4 text-center text-gray-500">{t('No matching items.')}</p>}
            </div>

            {/* Add/Edit Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 overflow-y-auto">
                    <div className="bg-white rounded-lg p-6 w-full max-w-5xl my-8">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-xl font-bold">{isEditMode ? t('Edit Drug') : t('Add New Drug')}</h3>
                            <button onClick={() => setShowModal(false)} className="text-gray-500 hover:text-gray-700">
                                <FaTimes size={24} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-5 gap-3">
                            <div className="md:col-span-3">
                                <label className="block text-sm font-medium text-gray-700 mb-1">{t('Drug Name')}</label>
                                <input
                                    className="w-full border p-2 rounded"
                                    value={currentItem.name}
                                    onChange={(e) => setCurrentItem({ ...currentItem, name: e.target.value })}
                                    required
                                />
                            </div>

                            <div className="md:col-span-2">
                                <label className="block text-sm font-medium text-gray-700 mb-1">{t('Pharmacy Location')}</label>
                                <select
                                    className="w-full border p-2 rounded"
                                    value={currentItem.pharmacy}
                                    onChange={(e) => setCurrentItem({ ...currentItem, pharmacy: e.target.value })}
                                    disabled={user.role === 'pharmacist'}
                                    required
                                >
                                    <option value="">{t('-- Select Pharmacy --')}</option>
                                    {pharmacies.map(p => (
                                        <option key={p._id} value={p._id}>
                                            {p.name} {p.isMainPharmacy && t('(Main)')}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="md:col-span-5">
                                <label className="block text-sm font-medium text-gray-700 mb-1">{t('Pricing Configuration')}</label>
                                <div className="grid grid-cols-3 md:grid-cols-6 gap-3 bg-gray-50 p-3 rounded border">
                                    <div>
                                        <label className="block text-xs font-semibold mb-1 text-blue-600">{t('Standard Fee')}</label>
                                        <input
                                            type="number"
                                            className="w-full border p-2 rounded text-sm border-blue-200 focus:border-blue-500"
                                            value={currentItem.standardFee}
                                            onChange={(e) => setCurrentItem({ ...currentItem, standardFee: e.target.value })}
                                            placeholder="0.00"
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold mb-1 text-purple-600">{t('Corp Retainership')}</label>
                                        <input
                                            type="number"
                                            className="w-full border p-2 rounded text-sm border-purple-200 focus:border-purple-500"
                                            value={currentItem.retainershipFee}
                                            onChange={(e) => setCurrentItem({ ...currentItem, retainershipFee: e.target.value })}
                                            placeholder="0.00"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold mb-1 text-pink-600">{t('Fam Retainership')}</label>
                                        <input
                                            type="number"
                                            className="w-full border p-2 rounded text-sm border-pink-200 focus:border-pink-500"
                                            value={currentItem.familyRetainershipFee}
                                            onChange={(e) => setCurrentItem({ ...currentItem, familyRetainershipFee: e.target.value })}
                                            placeholder="0.00"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold mb-1 text-green-600">{t('NHIA Fee')}</label>
                                        <input
                                            type="number"
                                            className="w-full border p-2 rounded text-sm border-green-200 focus:border-green-500"
                                            value={currentItem.nhiaFee}
                                            onChange={(e) => setCurrentItem({ ...currentItem, nhiaFee: e.target.value })}
                                            placeholder="0.00"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold mb-1 text-orange-600">{t('KSCHMA Fee')}</label>
                                        <input
                                            type="number"
                                            className="w-full border p-2 rounded text-sm border-orange-200 focus:border-orange-500"
                                            value={currentItem.kschmaFee}
                                            onChange={(e) => setCurrentItem({ ...currentItem, kschmaFee: e.target.value })}
                                            placeholder="0.00"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold mb-1 text-gray-600">{t('Purchasing Price')}</label>
                                        <input
                                            type="number"
                                            className="w-full border p-2 rounded text-sm"
                                            value={currentItem.purchasingPrice}
                                            onChange={(e) => setCurrentItem({ ...currentItem, purchasingPrice: e.target.value })}
                                            placeholder={t('Cost price')}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">{t('Quantity')}</label>
                                <input
                                    type="number"
                                    className="w-full border p-2 rounded"
                                    value={currentItem.quantity}
                                    onChange={(e) => setCurrentItem({ ...currentItem, quantity: e.target.value })}
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">{t('Drug Unit')}</label>
                                <select
                                    className="w-full border p-2 rounded"
                                    value={currentItem.drugUnit}
                                    onChange={(e) => setCurrentItem({ ...currentItem, drugUnit: e.target.value })}
                                >
                                    <option value="unit">{t('Unit')}</option>
                                    <option value="sachet">{t('Sachet')}</option>
                                    <option value="packet">{t('Packet')}</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">{t('Expiry Date')}</label>
                                <input
                                    type="date"
                                    className="w-full border p-2 rounded"
                                    value={currentItem.expiryDate}
                                    onChange={(e) => setCurrentItem({ ...currentItem, expiryDate: e.target.value })}
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">{t('Reorder Level')}</label>
                                <input
                                    type="number"
                                    className="w-full border p-2 rounded"
                                    value={currentItem.reorderLevel}
                                    onChange={(e) => setCurrentItem({ ...currentItem, reorderLevel: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">{t('Route')}</label>
                                <select
                                    className="w-full border p-2 rounded"
                                    value={currentItem.route}
                                    onChange={(e) => setCurrentItem({ ...currentItem, route: e.target.value })}
                                >
                                    <option value="">{t('-- Select Route --')}</option>
                                    {metadata.routes.map(item => (
                                        <option key={item._id} value={item.value}>{item.value}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">{t('Form')}</label>
                                <select
                                    className="w-full border p-2 rounded"
                                    value={currentItem.form}
                                    onChange={(e) => setCurrentItem({ ...currentItem, form: e.target.value })}
                                >
                                    <option value="">{t('-- Select Form --')}</option>
                                    {metadata.forms.map(item => (
                                        <option key={item._id} value={item.value}>{item.value}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">{t('Dosage')}</label>
                                <select
                                    className="w-full border p-2 rounded"
                                    value={currentItem.dosage}
                                    onChange={(e) => setCurrentItem({ ...currentItem, dosage: e.target.value })}
                                >
                                    <option value="">{t('-- Select Dosage --')}</option>
                                    {metadata.dosages.map(item => (
                                        <option key={item._id} value={item.value}>{item.value}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">{t('Frequency')}</label>
                                <select
                                    className="w-full border p-2 rounded"
                                    value={currentItem.frequency}
                                    onChange={(e) => setCurrentItem({ ...currentItem, frequency: e.target.value })}
                                >
                                    <option value="">{t('-- Select Frequency --')}</option>
                                    {metadata.frequencies.map(item => (
                                        <option key={item._id} value={item.value}>{item.value}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">{t('Supplier')}</label>
                                <input
                                    className="w-full border p-2 rounded"
                                    value={currentItem.supplier}
                                    onChange={(e) => setCurrentItem({ ...currentItem, supplier: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">{t('Batch Number')}</label>
                                <input
                                    className="w-full border p-2 rounded"
                                    value={currentItem.batchNumber}
                                    onChange={(e) => setCurrentItem({ ...currentItem, batchNumber: e.target.value })}
                                />
                            </div>

                            <div className="md:col-span-5 flex justify-end gap-3 mt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className="px-4 py-2 bg-gray-300 rounded hover:bg-gray-400 text-gray-800"
                                >
                                    {t('Cancel')}
                                </button>
                                <button
                                    type="submit"
                                    className="px-6 py-2 bg-green-600 text-white rounded hover:bg-green-700 font-bold"
                                >
                                    {isEditMode ? t('Update Drug') : t('Add Drug')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {/* Report Modal */}
            {showReportModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 overflow-y-auto">
                    <div className="bg-white rounded-lg p-6 w-full max-w-4xl my-8 max-h-[90vh] overflow-y-auto">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-xl font-bold">{t('Profit & Loss Report')}</h3>
                            <button onClick={() => setShowReportModal(false)} className="text-gray-500 hover:text-gray-700">
                                <FaTimes size={24} />
                            </button>
                        </div>

                        <div className="flex flex-wrap gap-4 items-end mb-6 bg-gray-50 p-4 rounded">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">{t('Start Date')}</label>
                                <input
                                    type="date"
                                    className="border p-2 rounded"
                                    value={reportDateRange.start}
                                    onChange={(e) => setReportDateRange({ ...reportDateRange, start: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">{t('End Date')}</label>
                                <input
                                    type="date"
                                    className="border p-2 rounded"
                                    value={reportDateRange.end}
                                    onChange={(e) => setReportDateRange({ ...reportDateRange, end: e.target.value })}
                                />
                            </div>

                            {/* Pharmacy Selector in Report Modal */}
                            {(user?.role === 'admin' || user?.role === 'super_admin' || (user?.role === 'pharmacist' && user?.assignedPharmacy?.isMainPharmacy)) && (
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('Pharmacy')}</label>
                                    <select
                                        value={selectedPharmacy}
                                        onChange={handlePharmacyChange}
                                        className="border p-2 rounded w-40"
                                    >
                                        <option value="">{t('All Pharmacies')}</option>
                                        {pharmacies.map(p => (
                                            <option key={p._id} value={p._id}>
                                                {p.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            <button
                                onClick={fetchReport}
                                disabled={reportLoading}
                                className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:bg-gray-400"
                            >
                                {reportLoading ? t('Generating...') : t('Generate Report')}
                            </button>

                            {reportData && (
                                <button
                                    onClick={() => window.print()}
                                    className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 flex items-center gap-2"
                                >
                                    <FaPrint /> {t('Print Report')}
                                </button>
                            )}
                        </div>

                        {reportData && (
                            <div className="space-y-6">
                                {/* Summary Cards */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div className="bg-green-50 p-4 rounded border border-green-200">
                                        <p className="text-sm text-green-600 font-semibold">{t('Total Revenue')}</p>
                                        <p className="text-2xl font-bold text-green-800">₦{reportData.summary.totalRevenue.toLocaleString()}</p>
                                    </div>
                                    <div className="bg-red-50 p-4 rounded border border-red-200">
                                        <p className="text-sm text-red-600 font-semibold">{t('Total Cost (COGS)')}</p>
                                        <p className="text-2xl font-bold text-red-800">₦{reportData.summary.totalCost.toLocaleString()}</p>
                                    </div>
                                    <div className={`p-4 rounded border ${reportData.summary.netProfit >= 0 ? 'bg-blue-50 border-blue-200' : 'bg-orange-50 border-orange-200'}`}>
                                        <p className={`text-sm font-semibold ${reportData.summary.netProfit >= 0 ? 'text-blue-600' : 'text-orange-600'}`}>{t('Net Profit')}</p>
                                        <p className={`text-2xl font-bold ${reportData.summary.netProfit >= 0 ? 'text-blue-800' : 'text-orange-800'}`}>
                                            ₦{reportData.summary.netProfit.toLocaleString()}
                                        </p>
                                    </div>
                                </div>

                                {/* Breakdown Table */}
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm text-left border">
                                        <thead className="bg-gray-100">
                                            <tr>
                                                <th className="p-2 border">{t('Date')}</th>
                                                <th className="p-2 border">{t('Item')}</th>
                                                <th className="p-2 border">{t('Qty')}</th>
                                                <th className="p-2 border">{t('Cost Price')}</th>
                                                <th className="p-2 border">{t('Selling Price')}</th>
                                                <th className="p-2 border">{t('Total Cost')}</th>
                                                <th className="p-2 border">{t('Revenue')}</th>
                                                <th className="p-2 border">{t('Profit')}</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {reportData.breakdown.map((item) => (
                                                <tr key={item._id} className="hover:bg-gray-50 border-b">
                                                    <td className="p-2 border">{new Date(item.date).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-GB')}</td>
                                                    <td className="p-2 border font-medium">{item.itemName}</td>
                                                    <td className="p-2 border">{item.quantity}</td>
                                                    <td className="p-2 border">₦{item.costPrice.toLocaleString()}</td>
                                                    <td className="p-2 border">₦{item.sellingPrice.toLocaleString()}</td>
                                                    <td className="p-2 border text-red-600">₦{item.totalCost.toLocaleString()}</td>
                                                    <td className="p-2 border text-green-600">₦{item.totalRevenue.toLocaleString()}</td>
                                                    <td className={`p-2 border font-bold ${item.profit >= 0 ? 'text-blue-600' : 'text-orange-600'}`}>
                                                        ₦{item.profit.toLocaleString()}
                                                    </td>
                                                </tr>
                                            ))}
                                            {reportData.breakdown.length === 0 && (
                                                <tr>
                                                    <td colSpan="8" className="p-4 text-center text-gray-500">{t('No sales found in this period.')}</td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </Layout>
    );
};

export default Inventory;

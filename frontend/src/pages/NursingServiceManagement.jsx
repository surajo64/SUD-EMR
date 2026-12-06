import { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import AuthContext from '../context/AuthContext';
import { AppContext } from '../context/AppContext';
import { useLanguage } from '../context/LanguageContext';
import Layout from '../components/Layout';
import { FaUserMd, FaPlus, FaEdit, FaSave, FaTimes, FaTrash, FaDownload, FaUpload } from 'react-icons/fa';
import { toast } from 'react-toastify';
import LoadingOverlay from '../components/loadingOverlay';
import * as XLSX from 'xlsx';

const NursingServiceManagement = () => {
    const { user } = useContext(AuthContext);
    const { backendUrl } = useContext(AppContext);
    const { language, t } = useLanguage();
    const [loading, setLoading] = useState(false);
    const [services, setServices] = useState([]);
    const [showForm, setShowForm] = useState(false);
    const [editingService, setEditingService] = useState(null);
    const [formData, setFormData] = useState({
        name: '',
        basePrice: '',
        standardFee: '',
        retainershipFee: '',
        familyRetainershipFee: '',
        nhiaFee: '',
        kschmaFee: '',
        description: '',
        code: ''
    });

    useEffect(() => {
        fetchServices();
    }, []);

    const fetchServices = async () => {
        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/charges?type=nursing`, config);
            setServices(data);
        } catch (error) {
            console.error(error);
            toast.error(t('Error fetching nursing services'));
        } finally {
            setLoading(false);
        }
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!formData.name || !formData.standardFee) {
            toast.error(t('Please fill in service name and price'));
            return;
        }

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const payload = {
                name: formData.name,
                type: 'nursing',
                basePrice: parseFloat(formData.standardFee) || 0, // Set basePrice to standardFee for schema compatibility
                standardFee: parseFloat(formData.standardFee) || 0,
                retainershipFee: parseFloat(formData.retainershipFee) || 0,
                familyRetainershipFee: parseFloat(formData.familyRetainershipFee) || 0,
                nhiaFee: parseFloat(formData.nhiaFee) || 0,
                kschmaFee: parseFloat(formData.kschmaFee) || 0,
                department: 'Nursing',
                description: formData.description,
                code: formData.code
            };

            if (editingService) {
                await axios.put(
                    `${backendUrl}/api/charges/${editingService._id}`,
                    payload,
                    config
                );
                toast.success(t('Service updated successfully!'));
            } else {
                await axios.post(`${backendUrl}/api/charges`, payload, config);
                toast.success(t('Service created successfully!'));
            }

            resetForm();
            fetchServices();
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || t('Error saving service'));
        } finally {
            setLoading(false);
        }
    };

    const handleEdit = (service) => {
        setEditingService(service);
        setFormData({
            name: service.name,
            basePrice: service.basePrice.toString(),
            standardFee: (service.standardFee || 0).toString(),
            retainershipFee: (service.retainershipFee || 0).toString(),
            familyRetainershipFee: (service.familyRetainershipFee || 0).toString(),
            nhiaFee: (service.nhiaFee || 0).toString(),
            kschmaFee: (service.kschmaFee || 0).toString(),
            description: service.description || '',
            code: service.code || ''
        });
        setShowForm(true);
    };

    const handleDeactivate = async (serviceId) => {
        if (!window.confirm(t('Are you sure you want to deactivate this service?'))) return;

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            await axios.delete(`${backendUrl}/api/charges/${serviceId}`, config);
            toast.success(t('Service deactivated'));
            fetchServices();
        } catch (error) {
            console.error(error);
            toast.error(t('Error deactivating service'));
        } finally {
            setLoading(false);
        }
    };

    const handleActivate = async (serviceId) => {
        if (!window.confirm(t('Are you sure you want to activate this service?'))) return;

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            await axios.put(`${backendUrl}/api/charges/${serviceId}`, { active: true }, config);
            toast.success(t('Service activated'));
            fetchServices();
        } catch (error) {
            console.error(error);
            toast.error(t('Error activating service'));
        } finally {
            setLoading(false);
        }
    };

    const resetForm = () => {
        setFormData({
            name: '',
            basePrice: '',
            standardFee: '',
            retainershipFee: '',
            familyRetainershipFee: '',
            nhiaFee: '',
            kschmaFee: '',
            description: '',
            code: ''
        });
        setEditingService(null);
        setShowForm(false);
    };

    const handleDownloadTemplate = () => {
        const templateData = [{
            'Service Name': 'Example Nursing Service',
            'Code': 'NUR001',
            'Description': 'Example description',
            'Standard Fee': 2000,
            'Retainership Fee': 1500,
            'Family Retainership Fee': 1200,
            'NHIA Fee': 1000,
            'KSCHMA Fee': 800
        }];
        const ws = XLSX.utils.json_to_sheet(templateData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Template');
        XLSX.writeFile(wb, 'NursingServices_Import_Template.xlsx');
        toast.success(t('Template downloaded'));
    };

    const handleExportToExcel = () => {
        const exportData = services.map(s => ({
            'Service Name': s.name,
            'Code': s.code || '',
            'Description': s.description || '',
            'Standard Fee': s.standardFee || 0,
            'Retainership Fee': s.retainershipFee || 0,
            'Family Retainership Fee': s.familyRetainershipFee || 0,
            'NHIA Fee': s.nhiaFee || 0,
            'KSCHMA Fee': s.kschmaFee || 0,
            'Status': s.active ? 'Active' : 'Inactive'
        }));
        const ws = XLSX.utils.json_to_sheet(exportData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Nursing Services');
        XLSX.writeFile(wb, `NursingServices_${new Date().toISOString().split('T')[0]}.xlsx`);
        toast.success(t('Nursing services exported successfully'));
    };

    const handleImportExcel = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
            setLoading(true);
            const formData = new FormData();
            formData.append('file', file);
            const config = { headers: { Authorization: `Bearer ${user.token}`, 'Content-Type': 'multipart/form-data' } };
            const { data } = await axios.post(`${backendUrl}/api/charges/import-excel?type=nursing&department=Nursing`, formData, config);
            toast.success(data.message);
            if (data.results.failed.length > 0) {
                toast.warning(
                    language === 'fr'
                        ? `${data.results.failed.length} ligne(s) n’ont pas pu être importées.`
                        : `${data.results.failed.length} row(s) failed to import.`
                );
            }
            fetchServices();
        } catch (error) {
            toast.error(error.response?.data?.message || t('Error importing nursing services'));
        } finally {
            setLoading(false);
            e.target.value = '';
        }
    };

    const activeServices = services.filter(s => s.active);
    const inactiveServices = services.filter(s => !s.active);

    return (
        <Layout>
            {loading && <LoadingOverlay />}
            <div className="mb-6 flex justify-between items-center flex-wrap gap-3">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                        <FaUserMd className="text-green-600" /> {t('Nursing Service Management')}
                    </h2>
                    <p className="text-gray-600 text-sm">{t('Manage nursing service catalog and prices')}</p>
                </div>
                {(user?.role === 'admin' || user?.role === 'super_admin') && (
                    <div className="flex gap-2 flex-wrap">
                        <button onClick={handleDownloadTemplate} className="bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700 flex items-center gap-2 text-sm">
                            <FaDownload /> {t('Template')}
                        </button>
                        <label className="bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600 flex items-center gap-2 cursor-pointer text-sm">
                            <FaUpload /> {t('Import')}
                            <input type="file" accept=".xlsx,.xls" onChange={handleImportExcel} className="hidden" />
                        </label>
                        <button onClick={handleExportToExcel} className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 flex items-center gap-2 text-sm">
                            <FaDownload /> {t('Export')}
                        </button>
                        <button onClick={() => setShowForm(!showForm)} className="bg-green-600 text-white px-6 py-2 rounded hover:bg-green-700 flex items-center gap-2">
                            {showForm ? <><FaTimes /> {t('Cancel')}</> : <><FaPlus /> {t('Add New Service')}</>}
                        </button>
                    </div>
                )}
                {user?.role === 'receptionist' && (
                    <div className="flex gap-2">
                        <span className="text-gray-500 bg-gray-100 px-3 py-1 rounded text-sm font-medium border border-gray-200">
                            {t('Read Only Access')}
                        </span>
                    </div>
                )}
            </div>

            {/* Form */}
            {showForm && (
                <div className="bg-white p-6 rounded shadow mb-6">
                    <h3 className="text-xl font-bold mb-4">
                        {editingService ? t('Edit Service') : t('Create New Service')}
                    </h3>
                    <form onSubmit={handleSubmit}>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                            <div>
                                <label className="block text-gray-700 mb-2 font-semibold">
                                    {t('Service Name')} <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    name="name"
                                    value={formData.name}
                                    onChange={handleInputChange}
                                    className="w-full border p-2 rounded"
                                    placeholder={t('e.g., Wound Dressing')}
                                    required
                                />
                            </div>
                        </div>

                        <div className="mb-4">
                            <label className="block text-gray-700 mb-2 font-semibold">{t('Pricing Configuration')}</label>
                            <div className="grid grid-cols-3 md:grid-cols-6 gap-4 bg-gray-50 p-4 rounded border">
                                <div>
                                    <label className="block text-xs font-semibold mb-1 text-blue-600">{t('Standard Fee')} <span className="text-red-500">*</span></label>
                                    <input
                                        type="number"
                                        name="standardFee"
                                        value={formData.standardFee}
                                        onChange={handleInputChange}
                                        className="w-full border p-2 rounded text-sm border-blue-200 focus:border-blue-500"
                                        placeholder="0.00"
                                        step="0.01"
                                        min="0"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold mb-1 text-purple-600">{t('Corp Retainership')}</label>
                                    <input
                                        type="number"
                                        name="retainershipFee"
                                        value={formData.retainershipFee}
                                        onChange={handleInputChange}
                                        className="w-full border p-2 rounded text-sm border-purple-200 focus:border-purple-500"
                                        placeholder="0.00"
                                        step="0.01"
                                        min="0"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold mb-1 text-pink-600">{t('Fam Retainership')}</label>
                                    <input
                                        type="number"
                                        name="familyRetainershipFee"
                                        value={formData.familyRetainershipFee}
                                        onChange={handleInputChange}
                                        className="w-full border p-2 rounded text-sm border-pink-200 focus:border-pink-500"
                                        placeholder="0.00"
                                        step="0.01"
                                        min="0"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold mb-1 text-green-600">{t('NHIA Fee')}</label>
                                    <input
                                        type="number"
                                        name="nhiaFee"
                                        value={formData.nhiaFee}
                                        onChange={handleInputChange}
                                        className="w-full border p-2 rounded text-sm border-green-200 focus:border-green-500"
                                        placeholder="0.00"
                                        step="0.01"
                                        min="0"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold mb-1 text-orange-600">{t('KSCHMA Fee')}</label>
                                    <input
                                        type="number"
                                        name="kschmaFee"
                                        value={formData.kschmaFee}
                                        onChange={handleInputChange}
                                        className="w-full border p-2 rounded text-sm border-orange-200 focus:border-orange-500"
                                        placeholder="0.00"
                                        step="0.01"
                                        min="0"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                            <div>
                                <label className="block text-gray-700 mb-2 font-semibold">
                                    {t('Service Code (Optional)')}
                                </label>
                                <input
                                    type="text"
                                    name="code"
                                    value={formData.code}
                                    onChange={handleInputChange}
                                    className="w-full border p-2 rounded"
                                    placeholder={t('e.g., NUR-WD-001')}
                                />
                            </div>
                            <div>
                                <label className="block text-gray-700 mb-2 font-semibold">
                                    {t('Description (Optional)')}
                                </label>
                                <input
                                    type="text"
                                    name="description"
                                    value={formData.description}
                                    onChange={handleInputChange}
                                    className="w-full border p-2 rounded"
                                    placeholder={t('Brief description of the service')}
                                />
                            </div>
                        </div>

                        <div className="flex gap-2">
                            <button
                                type="submit"
                                className="bg-green-600 text-white px-6 py-2 rounded hover:bg-green-700 flex items-center gap-2"
                            >
                                <FaSave /> {editingService ? t('Update Service') : t('Create Service')}
                            </button>
                            <button
                                type="button"
                                onClick={resetForm}
                                className="bg-gray-400 text-white px-6 py-2 rounded hover:bg-gray-500"
                            >
                                {t('Cancel')}
                            </button>
                        </div>
                    </form >
                </div >
            )}

            {/* Active Services List */}
            <div className="bg-white p-6 rounded shadow mb-6">
                <h3 className="text-xl font-bold mb-4">
                    {language === 'fr' ? `Services actifs (${activeServices.length})` : `Active Services (${activeServices.length})`}
                </h3>
                {activeServices.length === 0 ? (
                    <p className="text-gray-500">{t('No active services. Create one to get started.')}</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="text-left p-3 font-semibold">{t('Service Name')}</th>
                                    <th className="text-left p-3 font-semibold">{t('Code')}</th>
                                    <th className="text-left p-3 font-semibold">{t('Price')}</th>
                                    <th className="text-left p-3 font-semibold">{t('Actions')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {activeServices.map(service => (
                                    <tr key={service._id} className="border-b hover:bg-gray-50">
                                        <td className="p-3">
                                            <p className="font-semibold">{service.name}</p>
                                            {service.description && (
                                                <p className="text-xs text-gray-600">{service.description}</p>
                                            )}
                                        </td>
                                        <td className="p-3 text-sm text-gray-600">
                                            {service.code || '-'}
                                        </td>
                                        <td className="p-3">
                                            <div className="text-sm">
                                                <div className="flex justify-between gap-2 border-b border-gray-100 pb-1 mb-1">
                                                    <span className="text-gray-500">{t('Standard:')}</span>
                                                    <span className="font-semibold text-gray-800">₦{(service.standardFee || 0).toLocaleString()}</span>
                                                </div>
                                                {(service.standardFee > 0 || service.retainershipFee > 0 || service.familyRetainershipFee > 0 || service.nhiaFee > 0 || service.kschmaFee > 0) && (
                                                    <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                                                        {service.standardFee > 0 && (
                                                            <div className="flex justify-between gap-1">
                                                                <span className="text-blue-600">{t('Std:')}</span>
                                                                <span>₦{service.standardFee.toLocaleString()}</span>
                                                            </div>
                                                        )}
                                                        {service.retainershipFee > 0 && (
                                                            <div className="flex justify-between gap-1">
                                                                <span className="text-purple-600">{t('Corp:')}</span>
                                                                <span>₦{service.retainershipFee.toLocaleString()}</span>
                                                            </div>
                                                        )}
                                                        {service.familyRetainershipFee > 0 && (
                                                            <div className="flex justify-between gap-1">
                                                                <span className="text-pink-600">{t('Fam:')}</span>
                                                                <span>₦{service.familyRetainershipFee.toLocaleString()}</span>
                                                            </div>
                                                        )}
                                                        {service.nhiaFee > 0 && (
                                                            <div className="flex justify-between gap-1">
                                                                <span className="text-green-600">{t('NHIA:')}</span>
                                                                <span>₦{service.nhiaFee.toLocaleString()}</span>
                                                            </div>
                                                        )}
                                                        {service.kschmaFee > 0 && (
                                                            <div className="flex justify-between gap-1">
                                                                <span className="text-orange-600">{t('KSC:')}</span>
                                                                <span>₦{service.kschmaFee.toLocaleString()}</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </td>
                                        <td className="p-3">
                                            <div className="flex gap-2">
                                                {(user?.role === 'admin' || user?.role === 'super_admin') ? (
                                                    <>
                                                        <button onClick={() => handleEdit(service)} className="text-blue-600 hover:text-blue-800 flex items-center gap-1 text-sm">
                                                            <FaEdit /> {t('Edit')}
                                                        </button>
                                                        <button onClick={() => handleDeactivate(service._id)} className="text-red-600 hover:text-red-800 text-sm">
                                                            {t('Deactivate')}
                                                        </button>
                                                    </>
                                                ) : (
                                                    <span className="text-gray-400 text-xs italic">{t('No actions available')}</span>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Inactive Services */}
            {
                inactiveServices.length > 0 && (
                    <div className="bg-gray-50 p-6 rounded shadow">
                        <h3 className="text-xl font-bold mb-4 text-gray-600">
                            {language === 'fr' ? `Services inactifs (${inactiveServices.length})` : `Inactive Services (${inactiveServices.length})`}
                        </h3>
                        <div className="space-y-2">
                            {inactiveServices.map(service => (
                                <div key={service._id} className="bg-white p-3 rounded border flex justify-between items-center">
                                    <div>
                                        <p className="font-semibold text-gray-600">{service.name}</p>
                                        <p className="text-sm text-gray-500">₦{(service.basePrice || 0).toLocaleString()}</p>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <span className="text-xs bg-red-100 text-red-700 px-3 py-1 rounded">
                                            {t('Inactive')}
                                        </span>
                                        {(user?.role === 'admin' || user?.role === 'super_admin') && (
                                            <button
                                                onClick={() => handleActivate(service._id)}
                                                className="text-green-600 hover:text-green-800 text-sm font-semibold"
                                            >
                                                {t('Activate')}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )
            }
        </Layout >
    );
};

export default NursingServiceManagement;

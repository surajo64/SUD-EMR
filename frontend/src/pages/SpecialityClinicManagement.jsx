import { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import AuthContext from '../context/AuthContext';
import { AppContext } from '../context/AppContext';
import { useLanguage } from '../context/LanguageContext';
import Layout from '../components/Layout';
import { FaHospital, FaPlus, FaEdit, FaSave, FaTimes } from 'react-icons/fa';
import { toast } from 'react-toastify';

const SpecialityClinicManagement = () => {
    const { user } = useContext(AuthContext);
    const { backendUrl } = useContext(AppContext);
    const { language, t } = useLanguage();
    const [clinics, setClinics] = useState([]);
    const [standardClinics, setStandardClinics] = useState([]);
    const [showForm, setShowForm] = useState(false);
    const [editingClinic, setEditingClinic] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [formData, setFormData] = useState({
        name: '',
        description: '',
        department: ''
    });

    useEffect(() => {
        fetchClinics();
        fetchStandardClinics();
    }, []);

    const fetchClinics = async () => {
        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/speciality-clinics`, config);
            setClinics(data);
        } catch (error) {
            console.error(error);
            toast.error(t('Error fetching speciality clinics'));
        }
    };

    const fetchStandardClinics = async () => {
        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/clinics?active=true`, config);
            setStandardClinics(data);
        } catch (error) {
            console.error(error);
            toast.error(t('Error fetching clinics for departments'));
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

        if (!formData.name || !formData.department) {
            toast.error(t('Please fill in clinic name and department'));
            return;
        }

        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };

            if (editingClinic) {
                await axios.put(
                    `${backendUrl}/api/speciality-clinics/${editingClinic._id}`,
                    formData,
                    config
                );
                toast.success(t('Speciality clinic updated successfully!'));
            } else {
                await axios.post(`${backendUrl}/api/speciality-clinics`, formData, config);
                toast.success(t('Speciality clinic created successfully!'));
            }

            resetForm();
            fetchClinics();
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || t('Error saving clinic'));
        }
    };

    const handleEdit = (clinic) => {
        setEditingClinic(clinic);
        setFormData({
            name: clinic.name,
            description: clinic.description || '',
            department: clinic.department
        });
        setShowForm(true);
    };

    const handleDeactivate = async (clinicId) => {
        if (!window.confirm(t('Are you sure you want to deactivate this speciality clinic?'))) return;

        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            await axios.delete(`${backendUrl}/api/speciality-clinics/${clinicId}`, config);
            toast.success(t('Speciality clinic deactivated'));
            fetchClinics();
        } catch (error) {
            console.error(error);
            toast.error(t('Error deactivating speciality clinic'));
        }
    };

    const handleActivate = async (clinicId) => {
        if (!window.confirm(t('Are you sure you want to activate this speciality clinic?'))) return;

        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            await axios.put(`${backendUrl}/api/speciality-clinics/${clinicId}`, { active: true }, config);
            toast.success(t('Speciality clinic activated'));
            fetchClinics();
        } catch (error) {
            console.error(error);
            toast.error(t('Error activating speciality clinic'));
        }
    };

    const resetForm = () => {
        setFormData({
            name: '',
            description: '',
            department: ''
        });
        setEditingClinic(null);
        setShowForm(false);
    };

    const activeClinics = clinics
        .filter(c => c.active)
        .filter(c =>
            c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            c.department.toLowerCase().includes(searchTerm.toLowerCase())
        );

    const inactiveClinics = clinics
        .filter(c => !c.active)
        .filter(c =>
            c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            c.department.toLowerCase().includes(searchTerm.toLowerCase())
        );

    if (user?.role !== 'admin' && user?.role !== 'super_admin' && user?.role !== 'readonly_admin' && user?.role !== 'receptionist') {
        return (
            <Layout>
                <div className="bg-red-50 border border-red-200 p-6 rounded">
                    <h2 className="text-xl font-bold text-red-800">{t('Access Denied')}</h2>
                    <p className="text-red-600">{t('You do not have permission to access speciality clinic management.')}</p>
                </div>
            </Layout>
        );
    }

    return (
        <Layout>
            <div className="mb-6 flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                        <FaHospital className="text-blue-600" /> {t('Speciality Clinic Management')}
                    </h2>
                    <p className="text-gray-600 text-sm">{t('Manage hospital speciality clinics and departments')}</p>
                </div>
                {user?.role !== 'readonly_admin' && (
                    <button
                        onClick={() => setShowForm(!showForm)}
                        className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 flex items-center gap-2"
                    >
                        {showForm ? <><FaTimes /> {t('Cancel')}</> : <><FaPlus /> {t('Add New Speciality Clinic')}</>}
                    </button>
                )}
            </div>

            {/* Form */}
            {showForm && (
                <div className="bg-white p-6 rounded shadow mb-6">
                    <h3 className="text-xl font-bold mb-4">
                        {editingClinic ? t('Edit Speciality Clinic') : t('Create New Speciality Clinic')}
                    </h3>
                    <form onSubmit={handleSubmit}>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                            <div>
                                <label className="block text-gray-700 mb-2 font-semibold">
                                    {t('Clinic Name')} <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    name="name"
                                    value={formData.name}
                                    onChange={handleInputChange}
                                    className="w-full border p-2 rounded"
                                    placeholder={t('e.g., Cardiology, Neurology')}
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-gray-700 mb-2 font-semibold">
                                    {t('Department')} <span className="text-red-500">*</span>
                                </label>
                                <select
                                    name="department"
                                    value={formData.department}
                                    onChange={handleInputChange}
                                    className="w-full border p-2 rounded"
                                    required
                                >
                                    <option value="">{t('-- Select Department/Clinic --')}</option>
                                    {standardClinics.map(c => (
                                        <option key={c._id} value={c.name}>
                                            {c.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="mb-4">
                            <label className="block text-gray-700 mb-2 font-semibold">
                                {t('Description (Optional)')}
                            </label>
                            <textarea
                                name="description"
                                value={formData.description}
                                onChange={handleInputChange}
                                className="w-full border p-2 rounded"
                                rows="3"
                                placeholder={t('Brief description of the speciality clinic')}
                            ></textarea>
                        </div>

                        <div className="flex gap-2">
                            <button
                                type="submit"
                                className="bg-green-600 text-white px-6 py-2 rounded hover:bg-green-700 flex items-center gap-2"
                            >
                                <FaSave /> {editingClinic ? t('Update Clinic') : t('Create Clinic')}
                            </button>
                            <button
                                type="button"
                                onClick={resetForm}
                                className="bg-gray-400 text-white px-6 py-2 rounded hover:bg-gray-500"
                            >
                                {t('Cancel')}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Search */}
            <div className="mb-4">
                <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full border p-2 rounded"
                    placeholder={t('Search clinic by name or department...')}
                />
            </div>

            {/* Active Clinics List */}
            <div className="bg-white p-6 rounded shadow mb-6">
                <h3 className="text-xl font-bold mb-4">
                    {language === 'fr'
                        ? `Cliniques spécialisées actives (${activeClinics.length})`
                        : `Active Speciality Clinics (${activeClinics.length})`}
                </h3>
                {activeClinics.length === 0 ? (
                    <p className="text-gray-500">{t('No active speciality clinics. Create one to get started.')}</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="text-left p-3 font-semibold">{t('Clinic Name')}</th>
                                    <th className="text-left p-3 font-semibold">{t('Department')}</th>
                                    <th className="text-left p-3 font-semibold">{t('Description')}</th>
                                    <th className="text-left p-3 font-semibold">{t('Actions')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {activeClinics.map(clinic => (
                                    <tr key={clinic._id} className="border-b hover:bg-gray-50">
                                        <td className="p-3">
                                            <p className="font-semibold">{clinic.name}</p>
                                        </td>
                                        <td className="p-3">
                                            <span className="text-sm bg-blue-100 text-blue-700 px-2 py-1 rounded">
                                                {clinic.department}
                                            </span>
                                        </td>
                                        <td className="p-3 text-sm text-gray-600">
                                            {clinic.description || '-'}
                                        </td>
                                        <td className="p-3">
                                            {user?.role !== 'readonly_admin' ? (
                                                <div className="flex gap-2">
                                                    <button
                                                        onClick={() => handleEdit(clinic)}
                                                        className="text-blue-600 hover:text-blue-800 flex items-center gap-1 text-sm"
                                                    >
                                                        <FaEdit /> {t('Edit')}
                                                    </button>
                                                    <button
                                                        onClick={() => handleDeactivate(clinic._id)}
                                                        className="text-red-600 hover:text-red-800 text-sm"
                                                    >
                                                        {t('Deactivate')}
                                                    </button>
                                                </div>
                                            ) : (
                                                <span className="text-gray-400 text-xs font-semibold">{t('Read Only')}</span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Inactive Clinics */}
            {inactiveClinics.length > 0 && (
                <div className="bg-gray-50 p-6 rounded shadow">
                    <h3 className="text-xl font-bold mb-4 text-gray-600">
                        {language === 'fr'
                            ? `Cliniques spécialisées inactives (${inactiveClinics.length})`
                            : `Inactive Speciality Clinics (${inactiveClinics.length})`}
                    </h3>
                    <div className="space-y-2">
                        {inactiveClinics.map(clinic => (
                            <div key={clinic._id} className="bg-white p-3 rounded border flex justify-between items-center">
                                <div>
                                    <p className="font-semibold text-gray-600">{clinic.name}</p>
                                    <p className="text-sm text-gray-500">{clinic.department}</p>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className="text-xs bg-red-100 text-red-700 px-3 py-1 rounded">
                                        {t('Inactive')}
                                    </span>
                                    {user?.role !== 'readonly_admin' && (
                                        <button
                                            onClick={() => handleActivate(clinic._id)}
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
            )}
        </Layout>
    );
};

export default SpecialityClinicManagement;

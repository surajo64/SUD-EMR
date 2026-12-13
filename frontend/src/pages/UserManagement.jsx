import { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import AuthContext from '../context/AuthContext';
import { AppContext } from '../context/AppContext';
import Layout from '../components/Layout';
import { FaUsers, FaPlus, FaEdit, FaTrash, FaKey, FaSearch, FaTimes, FaCheckCircle, FaIdCard } from 'react-icons/fa';
import { toast } from 'react-toastify';
import StaffIDCard from '../components/StaffIDCard';
import useHospitalSettings from '../hooks/useHospitalSettings';
import { useLanguage } from '../context/LanguageContext';
import { getUserRoles, hasRole } from '../utils/roleUtils';

const UserManagement = () => {
    const [users, setUsers] = useState([]);
    const [filteredUsers, setFilteredUsers] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [roleFilter, setRoleFilter] = useState('all');
    const [showAddModal, setShowAddModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [showResetModal, setShowResetModal] = useState(false);
    const [selectedUser, setSelectedUser] = useState(null);
    const [newUser, setNewUser] = useState({
        name: '',
        email: '',
        password: '',
        role: '',
        roles: [],
        assignedPharmacy: '',
        labSpecialization: '',
        assignedSpecialityClinic: ''
    });
    const [newPassword, setNewPassword] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [pharmacies, setPharmacies] = useState([]);
    const [specialityClinics, setSpecialityClinics] = useState([]);
    const { user } = useContext(AuthContext);
    const { backendUrl } = useContext(AppContext);
    const { settings: hospitalSettings } = useHospitalSettings();
    const { language, t } = useLanguage();

    const getRoleLabel = (role) => {
        const roleLabels = {
            super_admin: t('Super Admin'),
            admin: t('Admin'),
            readonly_admin: t('Readonly Admin'),
            doctor: t('Doctor'),
            nurse: t('Nurse'),
            pharmacist: t('Pharmacist'),
            lab_technician: t('Lab Technician'),
            lab_scientist: t('Lab Scientist'),
            ophthalmology_technician: t('Ophthalmology Technician'),
            ophthalmologist: t('Ophthalmologist'),
            radiologist: t('Radiologist'),
            cashier: t('Cashier'),
            receptionist: t('Receptionist'),
            claim_officer: t('Claim Officer')
        };
        return roleLabels[role] || (role ? role.replace(/_/g, ' ') : '');
    };

    // Card Modal State
    const [showCardModal, setShowCardModal] = useState(false);
    const [cardStaff, setCardStaff] = useState(null);

    useEffect(() => {
        if (user) {
            fetchUsers();
            fetchPharmacies();
            fetchSpecialityClinics();
        }
    }, [user]);

    useEffect(() => {
        filterUsers();
    }, [searchTerm, roleFilter, users]);

    const fetchUsers = async () => {
        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/users/all`, config);
            setUsers(data);
            setFilteredUsers(data);
        } catch (error) {
            console.error(error);
            toast.error(t('Error fetching users'));
        }
    };

    const fetchPharmacies = async () => {
        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/pharmacies`, config);
            setPharmacies(data);
        } catch (error) {
            console.error(error);
        }
    };

    const fetchSpecialityClinics = async () => {
        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/speciality-clinics?active=true`, config);
            setSpecialityClinics(data);
        } catch (error) {
            console.error(error);
        }
    };

    const filterUsers = () => {
        let filtered = users;

        if (searchTerm) {
            filtered = filtered.filter(u =>
                u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                u.email.toLowerCase().includes(searchTerm.toLowerCase())
            );
        }

        if (roleFilter !== 'all') {
            filtered = filtered.filter(u => getUserRoles(u).includes(roleFilter));
        }

        setFilteredUsers(filtered);
    };

    const roleOptions = [
        ...(hasRole(user, 'super_admin') ? [{ value: 'super_admin', label: t('Super Admin') }] : []),
        { value: 'admin', label: t('Admin Level 1') },
        { value: 'readonly_admin', label: t('Admin Level 2') },
        { value: 'doctor', label: t('Doctor') },
        { value: 'nurse', label: t('Nurse') },
        { value: 'pharmacist', label: t('Pharmacist') },
        { value: 'lab_scientist', label: t('Lab Scientist') },
        { value: 'lab_technician', label: t('Lab Technician') },
        { value: 'ophthalmologist', label: t('Ophthalmologist') },
        { value: 'ophthalmology_technician', label: t('Ophthalmology Technician') },
        { value: 'radiologist', label: t('Radiologist') },
        { value: 'cashier', label: t('Cashier') },
        { value: 'receptionist', label: t('Receptionist') },
        { value: 'claim_officer', label: t('Claim Officer') },
    ];

    const toggleRoleSelection = (currentRoles, roleValue) => {
        const list = Array.isArray(currentRoles) ? [...currentRoles] : [];
        if (list.includes(roleValue)) {
            return list.filter(r => r !== roleValue);
        }
        return [...list, roleValue];
    };

    const getRoleBadgeClass = (role) => {
        if (role === 'super_admin') return 'bg-yellow-100 text-yellow-800';
        if (role === 'admin') return 'bg-red-100 text-red-800';
        if (role === 'doctor') return 'bg-blue-100 text-blue-800';
        if (role === 'nurse') return 'bg-green-100 text-green-800';
        if (role === 'pharmacist') return 'bg-purple-100 text-purple-800';
        if (role === 'ophthalmologist' || role === 'ophthalmology_technician') return 'bg-teal-100 text-teal-800';
        return 'bg-gray-100 text-gray-800';
    };

    const handleAddUser = async (e) => {
        e.preventDefault();
        const selectedRoles = newUser.roles && newUser.roles.length > 0 ? newUser.roles : (newUser.role ? [newUser.role] : []);
        if (selectedRoles.length === 0) {
            toast.error(t('Please select at least one role'));
            return;
        }
        try {
            setSubmitting(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            await axios.post(`${backendUrl}/api/users`, { ...newUser, role: selectedRoles[0], roles: selectedRoles }, config);
            toast.success(t('User created successfully!'));
            setShowAddModal(false);
            setNewUser({ name: '', email: '', password: '', role: '', roles: [], assignedPharmacy: '', labSpecialization: '', assignedSpecialityClinic: '' });
            fetchUsers();
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || t('Error creating user'));
        } finally {
            setSubmitting(false);
        }
    };

    const handleUpdateUser = async (e) => {
        e.preventDefault();
        const selectedRoles = getUserRoles(selectedUser);
        if (selectedRoles.length === 0) {
            toast.error(t('Please select at least one role'));
            return;
        }
        try {
            setSubmitting(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            await axios.put(`${backendUrl}/api/users/${selectedUser._id}`, { ...selectedUser, role: selectedRoles[0], roles: selectedRoles }, config);
            toast.success(t('User updated successfully!'));
            setShowEditModal(false);
            setSelectedUser(null);
            fetchUsers();
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || t('Error updating user'));
        } finally {
            setSubmitting(false);
        }
    };

    const handleDeleteUser = async (userId) => {
        if (!window.confirm(t('Are you sure you want to deactivate this user?'))) return;

        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            await axios.delete(`${backendUrl}/api/users/${userId}`, config);
            toast.success(t('User deactivated successfully!'));
            fetchUsers();
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || t('Error deactivating user'));
        }
    };

    const handleActivateUser = async (userId) => {
        if (!window.confirm(t('Are you sure you want to activate this user?'))) return;

        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            await axios.put(`${backendUrl}/api/users/${userId}/activate`, {}, config);
            toast.success(t('User activated successfully!'));
            fetchUsers();
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || t('Error activating user'));
        }
    };

    const handlePrintCard = () => {
        if (!cardStaff) return;
        const frontContent = document.getElementById(`staff-card-front-${cardStaff._id}`);
        const backContent = document.getElementById(`staff-card-back-${cardStaff._id}`);
        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <html>
                <head>
                    <title>${language === 'fr' ? `Carte d’identité du personnel - ${cardStaff.name}` : `Staff ID Card - ${cardStaff.name}`}</title>
                    <link rel="preconnect" href="https://fonts.googleapis.com">
                    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
                    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
                    <style>
                        body { 
                            margin: 0; 
                            padding: 20px; 
                            font-family: 'Inter', sans-serif; 
                            display: flex; 
                            flex-direction: column; 
                            align-items: center; 
                            gap: 20px; 
                        }
                        @media print {
                            @page { size: auto; margin: 0; }
                            body { margin: 20px; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                            .no-print { display: none; }
                            div[id^="staff-card"] { 
                                margin-bottom: 20px !important; 
                                box-shadow: none !important; 
                                break-inside: avoid;
                                -webkit-print-color-adjust: exact !important;
                                print-color-adjust: exact !important;
                            }
                        }
                    </style>
                </head>
                <body>
                    <div style="margin-bottom: 20px;">
                        ${frontContent.outerHTML}
                    </div>
                    <div style="margin-bottom: 20px;">
                        ${backContent.outerHTML}
                    </div>
                    <script>
                        window.onload = () => {
                            window.print();
                            window.onafterprint = () => window.close();
                        };
                    </script>
                </body>
            </html>
        `);
        printWindow.document.close();
    };

    if (!hasRole(user, 'admin', 'super_admin', 'readonly_admin')) {
        return (
            <Layout>
                <div className="bg-red-50 border border-red-200 p-6 rounded">
                    <h2 className="text-xl font-bold text-red-800">{t('Access Denied')}</h2>
                    <p className="text-red-600">{t('You do not have permission to access user management.')}</p>
                </div>
            </Layout>
        );
    }

    return (
        <Layout>
            <div className="space-y-6">
                {/* Header */}
                <div className="bg-gradient-to-r from-purple-600 to-blue-600 text-white p-6 rounded-lg shadow-lg">
                    <h1 className="text-3xl font-bold mb-2 flex items-center gap-3">
                        <FaUsers /> {t('User Management')}
                    </h1>
                    <p className="text-purple-100">{t('Manage system users and permissions')}</p>
                </div>

                {/* Search and Filters */}
                <div className="bg-white p-6 rounded-lg shadow">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="md:col-span-2">
                            <div className="relative">
                                <FaSearch className="absolute left-3 top-3 text-gray-400" />
                                <input
                                    type="text"
                                    placeholder={t('Search by name or email...')}
                                    className="w-full pl-10 pr-4 py-2 border rounded-lg"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                            </div>
                        </div>
                        <select
                            className="border p-2 rounded-lg"
                            value={roleFilter}
                            onChange={(e) => setRoleFilter(e.target.value)}
                        >
                            <option value="all">{t('All Roles')}</option>
                            <option value="super_admin">{t('Super Admins')}</option>
                            <option value="admin">{t('Admin Level 1')}</option>
                            <option value="readonly_admin">{t('Admin Level 2')}</option>
                            <option value="doctor">{t('Doctors')}</option>
                            <option value="nurse">{t('Nurses')}</option>
                            <option value="pharmacist">{t('Pharmacists')}</option>
                            <option value="lab_technician">{t('Lab Technicians')}</option>
                            <option value="lab_scientist">{t('Lab Scientist')}</option>
                            <option value="ophthalmology_technician">{t('Ophthalmology Technicians')}</option>
                            <option value="ophthalmologist">{t('Ophthalmologists')}</option>
                            <option value="radiologist">{t('Radiologists')}</option>
                            <option value="cashier">{t('Cashiers')}</option>
                            <option value="receptionist">{t('Receptionists')}</option>
                            <option value="claim_officer">{t('Claim Officers')}</option>
                        </select>
                    </div>
                    {user.role !== 'readonly_admin' && (
                        <button
                            onClick={() => setShowAddModal(true)}
                            className="mt-4 bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700 flex items-center gap-2"
                        >
                            <FaPlus /> {t('Add New User')}
                        </button>
                    )}
                </div>

                {/* Users Table */}
                <div className="bg-white rounded-lg shadow overflow-hidden">
                    <table className="w-full">
                        <thead className="bg-gray-100">
                            <tr>
                                <th className="p-4 text-left">{t('Name')}</th>
                                <th className="p-4 text-left">{t('Email')}</th>
                                <th className="p-4 text-left">{t('Role')}</th>
                                <th className="p-4 text-left">{t('Status')}</th>
                                <th className="p-4 text-left">{t('Created')}</th>
                                <th className="p-4 text-left">{t('Actions')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredUsers.map((u) => (
                                <tr key={u._id} className="border-b hover:bg-gray-50">
                                    <td className="p-4 font-semibold">{u.name}</td>
                                    <td className="p-4 text-gray-600">{u.email}</td>
                                    <td className="p-4">
                                        <div className="flex flex-wrap gap-1.5">
                                            {getUserRoles(u).map((r) => (
                                                <span key={r} className={`px-2.5 py-1 rounded-full text-xs font-semibold ${getRoleBadgeClass(r)}`}>
                                                    {getRoleLabel(r).toUpperCase()}
                                                    {(r === 'lab_technician' || r === 'lab_scientist') && u.labSpecialization && ` (${t(u.labSpecialization)})`}
                                                    {r === 'doctor' && u.assignedSpecialityClinic && ` (${u.assignedSpecialityClinic.name || u.assignedSpecialityClinic})`}
                                                </span>
                                            ))}
                                        </div>
                                    </td>
                                    <td className="p-4">
                                        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${u.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                                            }`}>
                                            {u.isActive ? t('Active') : t('Inactive')}
                                        </span>
                                    </td>
                                    <td className="p-4 text-sm text-gray-600">
                                        {new Date(u.createdAt).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-GB')}
                                    </td>
                                    <td className="p-4">
                                        {(!hasRole(user, 'readonly_admin') || hasRole(user, 'admin', 'super_admin')) ? (
                                            <div className="flex gap-2">
                                                <button
                                                    onClick={() => {
                                                        const existingRoles = getUserRoles(u);
                                                        setSelectedUser({ ...u, roles: existingRoles, role: existingRoles[0] || u.role });
                                                        setShowEditModal(true);
                                                    }}
                                                    className="text-blue-600 hover:text-blue-800"
                                                    title={t('Edit')}
                                                >
                                                    <FaEdit />
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        setSelectedUser(u);
                                                        setShowResetModal(true);
                                                    }}
                                                    className="text-orange-600 hover:text-orange-800"
                                                    title={t('Reset Password')}
                                                >
                                                    <FaKey />
                                                </button>
                                                {u.isActive ? (
                                                    <button
                                                        onClick={() => handleDeleteUser(u._id)}
                                                        className="text-red-600 hover:text-red-800"
                                                        title={t('Deactivate')}
                                                    >
                                                        <FaTrash />
                                                    </button>
                                                ) : (
                                                    <button
                                                        onClick={() => handleActivateUser(u._id)}
                                                        className="text-green-600 hover:text-green-800"
                                                        title={t('Activate')}
                                                    >
                                                        <FaCheckCircle />
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => {
                                                        setCardStaff(u);
                                                        setShowCardModal(true);
                                                    }}
                                                    className="text-orange-600 hover:text-orange-800"
                                                    title={t('Generate Staff ID')}
                                                >
                                                    <FaIdCard />
                                                </button>
                                            </div>
                                        ) : (
                                            <span className="text-gray-400 text-xs italic">{t('View Only')}</span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {filteredUsers.length === 0 && (
                        <div className="p-8 text-center text-gray-500">
                            {t('No users found')}
                        </div>
                    )}
                </div>

                {/* Summary */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="bg-white p-4 rounded-lg shadow text-center">
                        <p className="text-gray-600 text-sm">{t('Total Users')}</p>
                        <p className="text-3xl font-bold text-blue-600">{users.length}</p>
                    </div>
                    <div className="bg-white p-4 rounded-lg shadow text-center">
                        <p className="text-gray-600 text-sm">{t('Active Users')}</p>
                        <p className="text-3xl font-bold text-green-600">
                            {users.filter(u => u.isActive).length}
                        </p>
                    </div>
                    <div className="bg-white p-4 rounded-lg shadow text-center">
                        <p className="text-gray-600 text-sm">{t('Doctors')}</p>
                        <p className="text-3xl font-bold text-purple-600">
                            {users.filter(u => u.role === 'doctor').length}
                        </p>
                    </div>
                    <div className="bg-white p-4 rounded-lg shadow text-center">
                        <p className="text-gray-600 text-sm">{t('Nurses')}</p>
                        <p className="text-3xl font-bold text-pink-600">
                            {users.filter(u => u.role === 'nurse').length}
                        </p>
                    </div>
                </div>
            </div>

            {/* Add User Modal */}
            {showAddModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-xl font-bold">{t('Add New User')}</h3>
                            <button onClick={() => setShowAddModal(false)}>
                                <FaTimes className="text-gray-500 hover:text-gray-700" />
                            </button>
                        </div>
                        <form onSubmit={handleAddUser} className="space-y-4">
                            <div>
                                <label className="block text-sm font-semibold mb-1">{t('Name')}</label>
                                <input
                                    type="text"
                                    className="w-full border p-2 rounded"
                                    value={newUser.name}
                                    onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold mb-1">{t('Email')}</label>
                                <input
                                    type="email"
                                    className="w-full border p-2 rounded"
                                    value={newUser.email}
                                    onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold mb-1">{t('Password')}</label>
                                <input
                                    type="password"
                                    className="w-full border p-2 rounded"
                                    value={newUser.password}
                                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                                    required
                                    minLength="6"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold mb-1">
                                    {t('Roles')} <span className="text-xs font-normal text-gray-500">({t('Select one or more')})</span>
                                </label>
                                <div className="border rounded p-2.5 max-h-44 overflow-y-auto grid grid-cols-2 gap-2 bg-gray-50">
                                    {roleOptions.map((opt) => {
                                        const checked = (newUser.roles || []).includes(opt.value);
                                        return (
                                            <label
                                                key={opt.value}
                                                className={`flex items-center gap-2 p-1.5 rounded border text-xs cursor-pointer transition ${checked ? 'bg-green-50 border-green-500 text-green-800 font-semibold' : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-100'}`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={() => {
                                                        const updated = toggleRoleSelection(newUser.roles, opt.value);
                                                        setNewUser({ ...newUser, roles: updated, role: updated[0] || '' });
                                                    }}
                                                    className="rounded text-green-600 focus:ring-green-500"
                                                />
                                                <span>{opt.label}</span>
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>
                            {hasRole(newUser, 'lab_technician', 'lab_scientist') && (
                                <div>
                                    <label className="block text-sm font-semibold mb-1">{t('Lab Specialization')}</label>
                                    <select
                                        className="w-full border p-2 rounded"
                                        value={newUser.labSpecialization}
                                        onChange={(e) => setNewUser({ ...newUser, labSpecialization: e.target.value })}
                                        required
                                    >
                                        <option value="">{t('-- Select Specialization --')}</option>
                                        <option value="All Lab Test">{t('All Lab Test')}</option>
                                        <option value="Hematology">{t('Hematology')}</option>
                                        <option value="Chemical Pathology">{t('Chemical Pathology')}</option>
                                        <option value="Microbiology">{t('Microbiology')}</option>
                                        <option value="Histopathology">{t('Histopathology')}</option>
                                        <option value="Immunology / Serology">{t('Immunology / Serology')}</option>
                                        <option value="Blood Transfusion Science">{t('Blood Transfusion Science')}</option>
                                    </select>
                                </div>
                            )}
                            {hasRole(newUser, 'pharmacist', 'doctor') && (
                                <div>
                                    <label className="block text-sm font-semibold mb-1">{t('Assigned Pharmacy')}</label>
                                    <select
                                        className="w-full border p-2 rounded"
                                        value={newUser.assignedPharmacy}
                                        onChange={(e) => setNewUser({ ...newUser, assignedPharmacy: e.target.value })}
                                        required
                                    >
                                        <option value="">{t('-- Select Pharmacy --')}</option>
                                        {pharmacies.map(p => (
                                            <option key={p._id} value={p._id}>
                                                {p.name} {p.isMainPharmacy && `(${t('Main')})`}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}
                            {hasRole(newUser, 'doctor') && (
                                <div>
                                    <label className="block text-sm font-semibold mb-1">{t('Speciality Clinic')}</label>
                                    <select
                                        className="w-full border p-2 rounded"
                                        value={newUser.assignedSpecialityClinic}
                                        onChange={(e) => setNewUser({ ...newUser, assignedSpecialityClinic: e.target.value })}
                                        required
                                    >
                                        <option value="">{t('-- Select Speciality Clinic --')}</option>
                                        {specialityClinics.map(sc => (
                                            <option key={sc._id} value={sc._id}>
                                                {sc.name} ({sc.department})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}
                            <div className="flex gap-2">
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className={`flex-1 text-white py-2 rounded transition-all ${submitting ? 'bg-green-400 cursor-not-allowed' : 'bg-green-600 hover:bg-green-700'}`}
                                >
                                    {submitting ? t('Creating...') : t('Create User')}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowAddModal(false)}
                                    className="flex-1 bg-gray-400 text-white py-2 rounded hover:bg-gray-500"
                                >
                                    {t('Cancel')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit User Modal */}
            {showEditModal && selectedUser && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-xl font-bold">{t('Edit User')}</h3>
                            <button onClick={() => setShowEditModal(false)}>
                                <FaTimes className="text-gray-500 hover:text-gray-700" />
                            </button>
                        </div>
                        <form onSubmit={handleUpdateUser} className="space-y-4">
                            <div>
                                <label className="block text-sm font-semibold mb-1">{t('Name')}</label>
                                <input
                                    type="text"
                                    className="w-full border p-2 rounded"
                                    value={selectedUser.name}
                                    onChange={(e) => setSelectedUser({ ...selectedUser, name: e.target.value })}
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold mb-1">{t('Email')}</label>
                                <input
                                    type="email"
                                    className="w-full border p-2 rounded"
                                    value={selectedUser.email}
                                    onChange={(e) => setSelectedUser({ ...selectedUser, email: e.target.value })}
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold mb-1">
                                    {t('Roles')} <span className="text-xs font-normal text-gray-500">({t('Select one or more')})</span>
                                </label>
                                <div className="border rounded p-2.5 max-h-44 overflow-y-auto grid grid-cols-2 gap-2 bg-gray-50">
                                    {roleOptions.map((opt) => {
                                        const currentRoles = getUserRoles(selectedUser);
                                        const checked = currentRoles.includes(opt.value);
                                        return (
                                            <label
                                                key={opt.value}
                                                className={`flex items-center gap-2 p-1.5 rounded border text-xs cursor-pointer transition ${checked ? 'bg-green-50 border-green-500 text-green-800 font-semibold' : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-100'}`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={() => {
                                                        const updated = toggleRoleSelection(currentRoles, opt.value);
                                                        setSelectedUser({ ...selectedUser, roles: updated, role: updated[0] || '' });
                                                    }}
                                                    className="rounded text-green-600 focus:ring-green-500"
                                                />
                                                <span>{opt.label}</span>
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>
                            {hasRole(selectedUser, 'lab_technician', 'lab_scientist') && (
                                <div>
                                    <label className="block text-sm font-semibold mb-1">{t('Lab Specialization')}</label>
                                    <select
                                        className="w-full border p-2 rounded"
                                        value={selectedUser.labSpecialization || ''}
                                        onChange={(e) => setSelectedUser({ ...selectedUser, labSpecialization: e.target.value })}
                                        required
                                    >
                                        <option value="">{t('-- Select Specialization --')}</option>
                                        <option value="All Lab Test">{t('All Lab Test')}</option>
                                        <option value="Hematology">{t('Hematology')}</option>
                                        <option value="Chemical Pathology">{t('Chemical Pathology')}</option>
                                        <option value="Microbiology">{t('Microbiology')}</option>
                                        <option value="Histopathology">{t('Histopathology')}</option>
                                        <option value="Immunology / Serology">{t('Immunology / Serology')}</option>
                                        <option value="Blood Transfusion Science">{t('Blood Transfusion Science')}</option>
                                    </select>
                                </div>
                            )}
                            {hasRole(selectedUser, 'pharmacist', 'doctor') && (
                                <div>
                                    <label className="block text-sm font-semibold mb-1">{t('Assigned Pharmacy')}</label>
                                    <select
                                        className="w-full border p-2 rounded"
                                        value={selectedUser.assignedPharmacy?._id || selectedUser.assignedPharmacy || ''}
                                        onChange={(e) => setSelectedUser({ ...selectedUser, assignedPharmacy: e.target.value })}
                                    >
                                        <option value="">{t('-- No Pharmacy --')}</option>
                                        {pharmacies.map(p => (
                                            <option key={p._id} value={p._id}>
                                                {p.name} {p.isMainPharmacy && `(${t('Main')})`}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}
                            {hasRole(selectedUser, 'doctor') && (
                                <div>
                                    <label className="block text-sm font-semibold mb-1">{t('Speciality Clinic')}</label>
                                    <select
                                        className="w-full border p-2 rounded"
                                        value={selectedUser.assignedSpecialityClinic?._id || selectedUser.assignedSpecialityClinic || ''}
                                        onChange={(e) => setSelectedUser({ ...selectedUser, assignedSpecialityClinic: e.target.value })}
                                    >
                                        <option value="">{t('-- No Speciality Clinic --')}</option>
                                        {specialityClinics.map(sc => (
                                            <option key={sc._id} value={sc._id}>
                                                {sc.name} ({sc.department})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}
                            <div>
                                <label className="flex items-center gap-2">
                                    <input
                                        type="checkbox"
                                        checked={selectedUser.isActive}
                                        onChange={(e) => setSelectedUser({ ...selectedUser, isActive: e.target.checked })}
                                    />
                                    <span className="text-sm font-semibold">{t('Active')}</span>
                                </label>
                            </div>
                            <div className="flex gap-2">
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className={`flex-1 text-white py-2 rounded transition-all ${submitting ? 'bg-blue-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'}`}
                                >
                                    {submitting ? t('Updating...') : t('Update User')}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowEditModal(false)}
                                    className="flex-1 bg-gray-400 text-white py-2 rounded hover:bg-gray-500"
                                >
                                    {t('Cancel')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Reset Password Modal */}
            {showResetModal && selectedUser && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-lg p-6 w-full max-w-md">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-xl font-bold">{t('Reset Password')}</h3>
                            <button onClick={() => setShowResetModal(false)}>
                                <FaTimes className="text-gray-500 hover:text-gray-700" />
                            </button>
                        </div>
                        <p className="mb-4 text-gray-600">
                            {language === 'fr' ? (
                                <>Réinitialiser le mot de passe de <strong>{selectedUser.name}</strong></>
                            ) : (
                                <>Reset password for <strong>{selectedUser.name}</strong></>
                            )}
                        </p>
                        <form onSubmit={handleResetPassword} className="space-y-4">
                            <div>
                                <label className="block text-sm font-semibold mb-1">{t('New Password')}</label>
                                <input
                                    type="password"
                                    className="w-full border p-2 rounded"
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    required
                                    minLength="6"
                                    placeholder={t('Minimum 6 characters')}
                                />
                            </div>
                            <div className="flex gap-2">
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className={`flex-1 text-white py-2 rounded transition-all ${submitting ? 'bg-orange-400 cursor-not-allowed' : 'bg-orange-600 hover:bg-orange-700'}`}
                                >
                                    {submitting ? t('Resetting...') : t('Reset Password')}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowResetModal(false)}
                                    className="flex-1 bg-gray-400 text-white py-2 rounded hover:bg-gray-500"
                                >
                                    {t('Cancel')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {/* Staff ID Card Modal */}
            {showCardModal && cardStaff && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-xl font-bold">{t('Staff ID Card Preview')}</h3>
                            <button
                                onClick={() => {
                                    setShowCardModal(false);
                                    setCardStaff(null);
                                }}
                                className="text-gray-500 hover:text-gray-700 text-2xl"
                            >
                                ×
                            </button>
                        </div>

                        <div className="flex flex-col md:flex-row gap-8 justify-center items-center mb-8">
                            <div>
                                <p className="text-sm text-gray-500 mb-2 font-semibold">{t('Front Side')}</p>
                                <StaffIDCard staff={cardStaff} settings={hospitalSettings} side="front" />
                            </div>
                            <div>
                                <p className="text-sm text-gray-500 mb-2 font-semibold">{t('Back Side')}</p>
                                <StaffIDCard staff={cardStaff} settings={hospitalSettings} side="back" />
                            </div>
                        </div>

                        <div className="border-t pt-6 flex justify-end gap-3">
                            <button
                                onClick={() => {
                                    setShowCardModal(false);
                                    setCardStaff(null);
                                }}
                                className="px-6 py-2 border rounded-lg hover:bg-gray-50"
                            >
                                {t('Close')}
                            </button>
                            <button
                                onClick={handlePrintCard}
                                className="px-6 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 flex items-center gap-2"
                            >
                                <FaIdCard /> {t('Print ID Card')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </Layout>
    );
};

export default UserManagement;

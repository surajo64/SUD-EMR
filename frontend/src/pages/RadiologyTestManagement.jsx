import { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import AuthContext from '../context/AuthContext';
import { AppContext } from '../context/AppContext';
import { useLanguage } from '../context/LanguageContext';
import Layout from '../components/Layout';
import { FaXRay, FaPlus, FaEdit, FaSave, FaTimes, FaFileAlt, FaDownload, FaUpload } from 'react-icons/fa';
import { toast } from 'react-toastify';
import LoadingOverlay from '../components/loadingOverlay';
import * as XLSX from 'xlsx';

const RadiologyTestManagement = () => {
    const { user } = useContext(AuthContext);
    const { backendUrl } = useContext(AppContext);
    const { language, t } = useLanguage();
    const [loading, setLoading] = useState(false);
    const [radiologyTests, setRadiologyTests] = useState([]);
    const [showForm, setShowForm] = useState(false);
    const [editingTest, setEditingTest] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [formData, setFormData] = useState({
        name: '',
        standardFee: '',
        retainershipFee: '',
        familyRetainershipFee: '',
        nhiaFee: '',
        kschmaFee: '',
        description: '',
        code: '',
        resultTemplate: ''
    });

    useEffect(() => {
        fetchRadiologyTests();
    }, []);

    const fetchRadiologyTests = async () => {
        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/charges?type=radiology`, config);
            setRadiologyTests(data);
        } catch (error) {
            console.error(error);
            toast.error(t('Error fetching radiology tests'));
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
            toast.error(t('Please fill in test name and standard fee'));
            return;
        }

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const payload = {
                name: formData.name,
                type: 'radiology',
                basePrice: parseFloat(formData.standardFee), // For backward compatibility
                standardFee: parseFloat(formData.standardFee),
                retainershipFee: parseFloat(formData.retainershipFee) || 0,
                familyRetainershipFee: parseFloat(formData.familyRetainershipFee) || 0,
                nhiaFee: parseFloat(formData.nhiaFee) || 0,
                kschmaFee: parseFloat(formData.kschmaFee) || 0,
                department: 'Radiology',
                description: formData.description,
                code: formData.code,
                resultTemplate: formData.resultTemplate
            };

            if (editingTest) {
                await axios.put(
                    `${backendUrl}/api/charges/${editingTest._id}`,
                    payload,
                    config
                );
                toast.success(t('Radiology test updated successfully!'));
            } else {
                await axios.post(`${backendUrl}/api/charges`, payload, config);
                toast.success(t('Radiology test created successfully!'));
            }

            resetForm();
            fetchRadiologyTests();
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || t('Error saving radiology test'));
        } finally {
            setLoading(false);
        }
    };

    const handleEdit = (test) => {
        setEditingTest(test);
        setFormData({
            name: test.name,
            standardFee: (test.standardFee || test.basePrice || 0).toString(),
            retainershipFee: (test.retainershipFee || 0).toString(),
            familyRetainershipFee: (test.familyRetainershipFee || 0).toString(),
            nhiaFee: (test.nhiaFee || 0).toString(),
            kschmaFee: (test.kschmaFee || 0).toString(),
            description: test.description || '',
            code: test.code || '',
            resultTemplate: test.resultTemplate || ''
        });
        setShowForm(true);
    };

    const handleDeactivate = async (testId) => {
        if (!window.confirm(t('Are you sure you want to deactivate this test?'))) return;

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            await axios.delete(`${backendUrl}/api/charges/${testId}`, config);
            toast.success(t('Radiology test deactivated'));
            fetchRadiologyTests();
        } catch (error) {
            console.error(error);
            toast.error(t('Error deactivating test'));
        } finally {
            setLoading(false);
        }
    };

    const handleActivate = async (testId) => {
        if (!window.confirm(t('Are you sure you want to activate this test?'))) return;

        try {
            setLoading(true);
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            await axios.put(`${backendUrl}/api/charges/${testId}`, { active: true }, config);
            toast.success(t('Radiology test activated'));
            fetchRadiologyTests();
        } catch (error) {
            console.error(error);
            toast.error(t('Error activating test'));
        } finally {
            setLoading(false);
        }
    };

    const resetForm = () => {
        setFormData({
            name: '',
            standardFee: '',
            retainershipFee: '',
            familyRetainershipFee: '',
            nhiaFee: '',
            kschmaFee: '',
            description: '',
            code: '',
            resultTemplate: ''
        });
        setEditingTest(null);
        setShowForm(false);
    };

    const handleDownloadTemplate = () => {
        const templateData = [{
            'Service Name': 'Example Radiology Test',
            'Code': 'RAD001',
            'Description': 'Example description',
            'Standard Fee': 5000,
            'Retainership Fee': 4000,
            'Family Retainership Fee': 3000,
            'NHIA Fee': 3000,
            'KSCHMA Fee': 2500
        }];
        const ws = XLSX.utils.json_to_sheet(templateData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Template');
        XLSX.writeFile(wb, 'RadiologyTests_Import_Template.xlsx');
        toast.success(t('Template downloaded'));
    };

    const handleExportToExcel = () => {
        const exportData = radiologyTests.map(test => ({
            'Service Name': test.name,
            'Code': test.code || '',
            'Description': test.description || '',
            'Standard Fee': test.standardFee || 0,
            'Retainership Fee': test.retainershipFee || 0,
            'Family Retainership Fee': test.familyRetainershipFee || 0,
            'NHIA Fee': test.nhiaFee || 0,
            'KSCHMA Fee': test.kschmaFee || 0,
            'Status': test.active ? 'Active' : 'Inactive'
        }));
        const ws = XLSX.utils.json_to_sheet(exportData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Radiology Tests');
        XLSX.writeFile(wb, `RadiologyTests_${new Date().toISOString().split('T')[0]}.xlsx`);
        toast.success(t('Radiology tests exported successfully'));
    };

    const handleImportExcel = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
            setLoading(true);
            const formData = new FormData();
            formData.append('file', file);
            const config = { headers: { Authorization: `Bearer ${user.token}`, 'Content-Type': 'multipart/form-data' } };
            const { data } = await axios.post(`${backendUrl}/api/charges/import-excel?type=radiology&department=Radiology`, formData, config);
            toast.success(data.message);
            if (data.results.failed.length > 0) {
                toast.warning(
                    language === 'fr'
                        ? `${data.results.failed.length} ligne(s) n’ont pas pu être importées.`
                        : `${data.results.failed.length} row(s) failed to import.`
                );
            }
            fetchRadiologyTests();
        } catch (error) {
            toast.error(error.response?.data?.message || t('Error importing radiology tests'));
        } finally {
            setLoading(false);
            e.target.value = '';
        }
    };

    const defaultTemplates = {
        xray_chest: `CHEST X-RAY

TECHNIQUE:
- PA and Lateral views obtained

FINDINGS:
- Heart Size: _____ (Normal/Enlarged)
- Cardiac Silhouette: _____
- Lung Fields: _____ (Clear/Infiltrates/Consolidation)
- Pleural Spaces: _____ (Clear/Effusion)
- Mediastinum: _____ (Normal/Widened)
- Bony Thorax: _____ (Normal/Abnormal)
- Diaphragm: _____ (Normal/Elevated)

IMPRESSION:
_____________________________________
`,
        xray_abdomen: `ABDOMINAL X-RAY

TECHNIQUE:
- Supine and erect views obtained

FINDINGS:
- Bowel Gas Pattern: _____ (Normal/Dilated)
- Free Air: _____ (Present/Absent)
- Fluid Levels: _____ (Present/Absent)
- Soft Tissue: _____ (Normal/Abnormal)
- Bony Structures: _____ (Normal/Abnormal)
- Calcifications: _____ (Present/Absent)

IMPRESSION:
_____________________________________
`,
        ct_head: `CT SCAN - HEAD (NON-CONTRAST)

TECHNIQUE:
- Axial images obtained without contrast

FINDINGS:
- Brain Parenchyma: _____ (Normal/Abnormal)
- Ventricles: _____ (Normal size/Dilated)
- Midline Shift: _____ (Present/Absent)
- Hemorrhage: _____ (Present/Absent)
- Mass Effect: _____ (Present/Absent)
- Skull: _____ (Intact/Fracture)
- Sinuses: _____ (Clear/Opacified)

IMPRESSION:
_____________________________________
`,
        ultrasound_abdomen: `ULTRASOUND - ABDOMEN

TECHNIQUE:
- Real-time ultrasound examination

FINDINGS:
- Liver: _____ (Normal size and echogenicity/Abnormal)
- Gallbladder: _____ (Normal/Stones/Wall thickening)
- Pancreas: _____ (Normal/Abnormal)
- Spleen: _____ (Normal size/Enlarged)
- Kidneys: _____ (Normal/Abnormal)
  - Right: _____ cm
  - Left: _____ cm
- Bladder: _____ (Normal/Abnormal)
- Free Fluid: _____ (Present/Absent)

IMPRESSION:
_____________________________________
`,
        ultrasound_pelvis: `ULTRASOUND - PELVIS

TECHNIQUE:
- Transabdominal/Transvaginal ultrasound

FINDINGS:
- Uterus: _____ (Normal size and position/Abnormal)
  - Size: _____ cm
  - Endometrium: _____ mm
- Ovaries:
  - Right: _____ (Normal/Cyst/Mass)
  - Left: _____ (Normal/Cyst/Mass)
- Adnexa: _____ (Normal/Abnormal)
- Free Fluid: _____ (Present/Absent)
- Bladder: _____ (Normal/Abnormal)

IMPRESSION:
_____________________________________
`,
        mri_brain: `MRI - BRAIN

TECHNIQUE:
- T1, T2, FLAIR sequences obtained

FINDINGS:
- Brain Parenchyma: _____ (Normal/Abnormal)
- White Matter: _____ (Normal/Lesions)
- Gray Matter: _____ (Normal/Abnormal)
- Ventricles: _____ (Normal/Dilated)
- Cerebellum: _____ (Normal/Abnormal)
- Brainstem: _____ (Normal/Abnormal)
- Vascular Structures: _____ (Normal/Abnormal)
- Extra-axial Spaces: _____ (Normal/Abnormal)

IMPRESSION:
_____________________________________
`,
        mammography: `MAMMOGRAPHY

TECHNIQUE:
- Bilateral CC and MLO views obtained

FINDINGS:
- Breast Composition: _____ (Fatty/Scattered/Heterogeneous/Dense)
- Masses: _____ (Present/Absent)
- Calcifications: _____ (Present/Absent)
- Architectural Distortion: _____ (Present/Absent)
- Asymmetry: _____ (Present/Absent)
- Skin/Nipple Changes: _____ (Present/Absent)

BI-RADS Category: _____

IMPRESSION:
_____________________________________
`,
        xray_spine: `SPINE X-RAY

TECHNIQUE:
- AP and Lateral views of _____ spine

FINDINGS:
- Alignment: _____ (Normal/Scoliosis/Kyphosis/Lordosis)
- Vertebral Bodies: _____ (Normal height/Compression)
- Disc Spaces: _____ (Preserved/Narrowed)
- Facet Joints: _____ (Normal/Degenerative changes)
- Soft Tissues: _____ (Normal/Abnormal)
- Bone Density: _____ (Normal/Osteopenia/Osteoporosis)

IMPRESSION:
_____________________________________
`,
        ct_chest: `CT SCAN - CHEST

TECHNIQUE:
- Axial images with/without contrast

FINDINGS:
- Lungs: _____ (Clear/Nodules/Masses/Infiltrates)
- Pleura: _____ (Normal/Effusion/Thickening)
- Mediastinum: _____ (Normal/Lymphadenopathy/Mass)
- Heart: _____ (Normal size/Cardiomegaly)
- Great Vessels: _____ (Normal/Abnormal)
- Chest Wall: _____ (Normal/Abnormal)
- Bones: _____ (Normal/Lesions)

IMPRESSION:
_____________________________________
`,
        barium_swallow: `BARIUM SWALLOW STUDY

TECHNIQUE:
- Fluoroscopic examination with barium contrast

FINDINGS:
- Swallowing Mechanism: _____ (Normal/Abnormal)
- Esophagus: _____ (Normal caliber/Stricture/Dilatation)
- Mucosal Pattern: _____ (Normal/Irregular)
- Peristalsis: _____ (Normal/Abnormal)
- GE Junction: _____ (Normal/Hiatal hernia)
- Reflux: _____ (Present/Absent)

IMPRESSION:
_____________________________________
`
    };

    const insertTemplate = (templateKey) => {
        setFormData(prev => ({
            ...prev,
            resultTemplate: defaultTemplates[templateKey]
        }));
    };

    const activeTests = radiologyTests
        .filter(test => test.active)
        .filter(test =>
            test.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (test.code || '').toLowerCase().includes(searchTerm.toLowerCase())
        );

    const inactiveTests = radiologyTests
        .filter(test => !test.active)
        .filter(test =>
            test.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (test.code || '').toLowerCase().includes(searchTerm.toLowerCase())
        );

    return (
        <Layout>
            {loading && <LoadingOverlay />}
            <div className="mb-6 flex justify-between items-center flex-wrap gap-3">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                        <FaXRay className="text-blue-600" /> {t('Radiology Test Management')}
                    </h2>
                    <p className="text-gray-600 text-sm">{t('Manage radiology test catalog, prices, and result templates')}</p>
                </div>
                {(user?.role === 'admin' || user?.role === 'super_admin') && (
                    <div className="flex gap-2 flex-wrap">
                        <button
                            onClick={handleDownloadTemplate}
                            className="bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700 flex items-center gap-2 text-sm"
                        >
                            <FaDownload /> {t('Template')}
                        </button>
                        <label className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 flex items-center gap-2 cursor-pointer text-sm">
                            <FaUpload /> {t('Import')}
                            <input type="file" accept=".xlsx,.xls" onChange={handleImportExcel} className="hidden" />
                        </label>
                        <button
                            onClick={handleExportToExcel}
                            className="bg-purple-600 text-white px-4 py-2 rounded hover:bg-purple-700 flex items-center gap-2 text-sm"
                        >
                            <FaDownload /> {t('Export')}
                        </button>
                        <button
                            onClick={() => setShowForm(!showForm)}
                            className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 flex items-center gap-2"
                        >
                            {showForm ? <><FaTimes /> {t('Cancel')}</> : <><FaPlus /> {t('Add New Test')}</>}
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
                        {editingTest ? t('Edit Radiology Test') : t('Create New Radiology Test')}
                    </h3>
                    <form onSubmit={handleSubmit}>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                            <div>
                                <label className="block text-gray-700 mb-2 font-semibold">
                                    {t('Test Name')} <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    name="name"
                                    value={formData.name}
                                    onChange={handleInputChange}
                                    className="w-full border p-2 rounded"
                                    placeholder={t('e.g., Chest X-Ray (PA & Lateral)')}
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
                                    {t('Test Code (Optional)')}
                                </label>
                                <input
                                    type="text"
                                    name="code"
                                    value={formData.code}
                                    onChange={handleInputChange}
                                    className="w-full border p-2 rounded"
                                    placeholder={t('e.g., RAD-CXR-001')}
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
                                    placeholder={t('Brief description of the test')}
                                />
                            </div>
                        </div>

                        <div className="mb-4">
                            <div className="flex justify-between items-center mb-2">
                                <label className="block text-gray-700 font-semibold flex items-center gap-2">
                                    <FaFileAlt /> {t('Result Template (Optional)')}
                                </label>
                                <div className="flex gap-2 flex-wrap">
                                    <button type="button" onClick={() => insertTemplate('xray_chest')} className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded hover:bg-blue-200">{t('Chest X-Ray')}</button>
                                    <button type="button" onClick={() => insertTemplate('xray_abdomen')} className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded hover:bg-green-200">{t('Abdomen X-Ray')}</button>
                                    <button type="button" onClick={() => insertTemplate('ct_head')} className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded hover:bg-purple-200">{t('CT Head')}</button>
                                    <button type="button" onClick={() => insertTemplate('ct_chest')} className="text-xs bg-indigo-100 text-indigo-700 px-2 py-1 rounded hover:bg-indigo-200">{t('CT Chest')}</button>
                                    <button type="button" onClick={() => insertTemplate('ultrasound_abdomen')} className="text-xs bg-teal-100 text-teal-700 px-2 py-1 rounded hover:bg-teal-200">{t('US Abdomen')}</button>
                                    <button type="button" onClick={() => insertTemplate('ultrasound_pelvis')} className="text-xs bg-pink-100 text-pink-700 px-2 py-1 rounded hover:bg-pink-200">{t('US Pelvis')}</button>
                                    <button type="button" onClick={() => insertTemplate('mri_brain')} className="text-xs bg-yellow-100 text-yellow-700 px-2 py-1 rounded hover:bg-yellow-200">{t('MRI Brain')}</button>
                                    <button type="button" onClick={() => insertTemplate('mammography')} className="text-xs bg-rose-100 text-rose-700 px-2 py-1 rounded hover:bg-rose-200">{t('Mammography')}</button>
                                    <button type="button" onClick={() => insertTemplate('xray_spine')} className="text-xs bg-orange-100 text-orange-700 px-2 py-1 rounded hover:bg-orange-200">{t('Spine X-Ray')}</button>
                                    <button type="button" onClick={() => insertTemplate('barium_swallow')} className="text-xs bg-cyan-100 text-cyan-700 px-2 py-1 rounded hover:bg-cyan-200">{t('Barium Swallow')}</button>
                                </div>
                            </div>
                            <textarea
                                name="resultTemplate"
                                value={formData.resultTemplate}
                                onChange={handleInputChange}
                                className="w-full border p-3 rounded font-mono text-sm"
                                rows="12"
                                placeholder={t('Design how the result form will look. Use _____ for blank fields that radiologists will fill in.\n\nExample:\nCHEST X-RAY\n\nTECHNIQUE:\n- PA and Lateral views obtained\n\nFINDINGS:\n- Heart Size: _____ (Normal/Enlarged)\n- Lung Fields: _____ (Clear/Infiltrates)\n\nIMPRESSION:\n_____________________________________')}
                            ></textarea>
                            <p className="text-xs text-gray-500 mt-1">
                                {t('This template will be pre-filled when radiologists enter results for this test.')}
                            </p>
                        </div>

                        <div className="flex gap-2">
                            <button
                                type="submit"
                                className="bg-green-600 text-white px-6 py-2 rounded hover:bg-green-700 flex items-center gap-2"
                            >
                                <FaSave /> {editingTest ? t('Update Test') : t('Create Test')}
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

            {/* Active Tests List */}
            <div className="mb-4">
                <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full border p-2 rounded"
                    placeholder={t('Search test by name or code...')}
                />
            </div>

            <div className="bg-white p-6 rounded shadow mb-6">
                <h3 className="text-xl font-bold mb-4">
                    {language === 'fr' ? `Examens de radiologie actifs (${activeTests.length})` : `Active Radiology Tests (${activeTests.length})`}
                </h3>
                {activeTests.length === 0 ? (
                    <p className="text-gray-500">{t('No active radiology tests. Create one to get started.')}</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="text-left p-3 font-semibold">{t('Test Name')}</th>
                                    <th className="text-left p-3 font-semibold">{t('Code')}</th>
                                    <th className="text-left p-3 font-semibold">{t('Price')}</th>
                                    <th className="text-left p-3 font-semibold">{t('Template')}</th>
                                    <th className="text-left p-3 font-semibold">{t('Actions')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {activeTests.map(test => (
                                    <tr key={test._id} className="border-b hover:bg-gray-50">
                                        <td className="p-3">
                                            <p className="font-semibold">{test.name}</p>
                                            {test.description && (
                                                <p className="text-xs text-gray-600">{test.description}</p>
                                            )}
                                        </td>
                                        <td className="p-3 text-sm text-gray-600">
                                            {test.code || '-'}
                                        </td>
                                        <td className="p-3">
                                            <div className="text-sm">
                                                <div className="flex justify-between gap-2 border-b border-gray-100 pb-1 mb-1">
                                                    <span className="text-gray-500">{t('Standard:')}</span>
                                                    <span className="font-semibold text-gray-800">₦{(test.standardFee || test.basePrice || 0).toLocaleString()}</span>
                                                </div>
                                                {(test.standardFee > 0 || test.retainershipFee > 0 || test.familyRetainershipFee > 0 || test.nhiaFee > 0 || test.kschmaFee > 0) && (
                                                    <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                                                        {test.standardFee > 0 && (
                                                            <div className="flex justify-between gap-1">
                                                                <span className="text-blue-600">{t('Std:')}</span>
                                                                <span>₦{test.standardFee.toLocaleString()}</span>
                                                            </div>
                                                        )}
                                                        {test.retainershipFee > 0 && (
                                                            <div className="flex justify-between gap-1">
                                                                <span className="text-purple-600">{t('Corp:')}</span>
                                                                <span>₦{test.retainershipFee.toLocaleString()}</span>
                                                            </div>
                                                        )}
                                                        {test.familyRetainershipFee > 0 && (
                                                            <div className="flex justify-between gap-1">
                                                                <span className="text-pink-600">{t('Fam:')}</span>
                                                                <span>₦{test.familyRetainershipFee.toLocaleString()}</span>
                                                            </div>
                                                        )}
                                                        {test.nhiaFee > 0 && (
                                                            <div className="flex justify-between gap-1">
                                                                <span className="text-green-600">{t('NHIA:')}</span>
                                                                <span>₦{test.nhiaFee.toLocaleString()}</span>
                                                            </div>
                                                        )}
                                                        {test.kschmaFee > 0 && (
                                                            <div className="flex justify-between gap-1">
                                                                <span className="text-orange-600">{t('KSC:')}</span>
                                                                <span>₦{test.kschmaFee.toLocaleString()}</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </td>
                                        <td className="p-3">
                                            {test.resultTemplate ? (
                                                <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">
                                                    {t('✓ Template Set')}
                                                </span>
                                            ) : (
                                                <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded">
                                                    {t('No Template')}
                                                </span>
                                            )}
                                        </td>
                                        <td className="p-3">
                                            <div className="flex gap-2">
                                                {(user?.role === 'admin' || user?.role === 'super_admin') ? (
                                                    <>
                                                        <button
                                                            onClick={() => handleEdit(test)}
                                                            className="text-blue-600 hover:text-blue-800 flex items-center gap-1 text-sm"
                                                        >
                                                            <FaEdit /> {t('Edit')}
                                                        </button>
                                                        <button
                                                            onClick={() => handleDeactivate(test._id)}
                                                            className="text-red-600 hover:text-red-800 text-sm"
                                                        >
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

            {/* Inactive Tests */}
            {inactiveTests.length > 0 && (
                <div className="bg-gray-50 p-6 rounded shadow">
                    <h3 className="text-xl font-bold mb-4 text-gray-600">
                        {language === 'fr' ? `Examens de radiologie inactifs (${inactiveTests.length})` : `Inactive Radiology Tests (${inactiveTests.length})`}
                    </h3>
                    <div className="space-y-2">
                        {inactiveTests.map(test => (
                            <div key={test._id} className="bg-white p-3 rounded border flex justify-between items-center">
                                <div>
                                    <p className="font-semibold text-gray-600">{test.name}</p>
                                    <p className="text-sm text-gray-500">₦{(test.basePrice || 0).toLocaleString()}</p>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className="text-xs bg-red-100 text-red-700 px-3 py-1 rounded">
                                        {t('Inactive')}
                                    </span>
                                    {(user?.role === 'admin' || user?.role === 'super_admin') && (
                                        <button
                                            onClick={() => handleActivate(test._id)}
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

export default RadiologyTestManagement;

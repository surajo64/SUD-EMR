import { useState, useContext, useEffect, useRef } from 'react';
import axios from 'axios';
import { AppContext } from '../context/AppContext';
import AuthContext from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import Layout from '../components/Layout';
import {
    FaSearch, FaShoppingCart, FaPlus, FaMinus, FaTrash,
    FaCheckCircle, FaCashRegister, FaTimes, FaReceipt, FaPrint, FaImage
} from 'react-icons/fa';
import { toast } from 'react-toastify';

const RadiologyPOS = () => {
    const { backendUrl } = useContext(AppContext);
    const { user } = useContext(AuthContext);
    const { language, t } = useLanguage();
    const dateLocale = language === 'fr' ? 'fr-FR' : 'en-GB';

    const formatPaymentMethod = (method) => {
        if (!method) return '';
        const lower = method.toLowerCase();
        if (lower === 'cash') return t('Cash');
        if (lower === 'card') return t('Card / POS');
        if (lower === 'transfer') return t('Bank Transfer');
        if (lower === 'deposit') return t('Deposit');
        if (lower === 'retainership') return t('Retainership');
        return method;
    };

    const formatProvider = (provider) => {
        if (!provider) return '';
        if (provider === 'Retainership') return t('Retainership');
        if (provider === 'Corporate Retainership') return t('Corporate Retainership');
        if (provider === 'Family Retainership') return t('Family Retainership');
        if (provider === 'Private') return t('Private');
        if (provider === 'Self Pay') return t('Self Pay');
        return provider;
    };

    // Search
    const [scanSearch, setScanSearch] = useState('');
    const [allCharges, setAllCharges] = useState([]);
    const [filteredCharges, setFilteredCharges] = useState([]);
    const [showDropdown, setShowDropdown] = useState(false);

    // Cart
    const [cart, setCart] = useState([]);

    // Checkout form
    const [customerName, setCustomerName] = useState('');
    const [age, setAge] = useState('');
    const [gender, setGender] = useState('Male');
    const [paymentMethod, setPaymentMethod] = useState('cash');
    const [isManualPaymentMethod, setIsManualPaymentMethod] = useState(false);

    // Registered Patient state
    const [isRegisteredPatient, setIsRegisteredPatient] = useState(false);
    const [selectedPatient, setSelectedPatient] = useState(null);
    const [patientSearch, setPatientSearch] = useState('');
    const [patientSearchResults, setPatientSearchResults] = useState([]);
    const [showPatientDropdown, setShowPatientDropdown] = useState(false);
    const [searchingPatients, setSearchingPatients] = useState(false);

    // Sale state
    const [loading, setLoading] = useState(false);
    const [systemSettings, setSystemSettings] = useState(null);

    // Transaction History State
    const [receipts, setReceipts] = useState([]);
    const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);

    useEffect(() => {
        const fetchCharges = async () => {
            try {
                // Fetch all radiology charges
                const { data } = await axios.get(`${backendUrl}/api/charges?type=radiology&active=true`, {
                    headers: { Authorization: `Bearer ${user.token}` }
                });
                setAllCharges(data);
            } catch {
                toast.error(t('Failed to load radiology scans'));
            }
        };

        const fetchSystemSettings = async () => {
            try {
                const { data } = await axios.get(`${backendUrl}/api/settings`);
                setSystemSettings(data);
            } catch (error) {
                console.error('Error fetching system settings:', error);
            }
        };

        fetchCharges();
        fetchSystemSettings();
        fetchReceipts();
    }, [backendUrl, user.token]);

    const fetchReceipts = async () => {
        try {
            const config = { headers: { Authorization: `Bearer ${user.token}` } };
            const { data } = await axios.get(`${backendUrl}/api/receipts/with-claim-status`, config);
            // Filter receipts for Radiology
            const radiologyReceipts = data.filter(r =>
                r.validatedBy?.some(v => v.department === 'Radiology')
            );
            setReceipts(radiologyReceipts);
        } catch (error) {
            console.error('Error fetching receipts:', error);
        }
    };

    // Filter based on search
    useEffect(() => {
        if (scanSearch.trim()) {
            const q = scanSearch.toLowerCase();
            const results = allCharges.filter(c =>
                c.name.toLowerCase().includes(q)
            );
            setFilteredCharges(results);
            setShowDropdown(true);
        } else {
            setFilteredCharges([]);
            setShowDropdown(false);
        }
    }, [scanSearch, allCharges]);

    // Helper to get scan price based on patient's provider
    const getScanPriceForPatient = (charge, patient) => {
        if (!patient) return charge.standardFee || charge.basePrice || 0;
        const provider = patient.provider;
        let fee = 0;
        if (provider === 'Retainership' || provider === 'Corporate Retainership') fee = charge.retainershipFee || 0;
        else if (provider === 'Family Retainership') fee = charge.familyRetainershipFee || 0;
        else if (provider === 'NHIA') fee = charge.nhiaFee || 0;
        else if (provider === 'KSCHMA') fee = charge.kschmaFee || 0;
        else fee = charge.standardFee || charge.basePrice || 0;

        if (fee === 0) {
            fee = charge.standardFee || charge.basePrice || 0;
        }
        return fee;
    };

    // Debounced search for registered patients
    useEffect(() => {
        if (!isRegisteredPatient) return;

        if (patientSearch.trim().length >= 2) {
            setSearchingPatients(true);
        } else {
            setSearchingPatients(false);
            setPatientSearchResults([]);
            setShowPatientDropdown(false);
        }

        const delayDebounceFn = setTimeout(async () => {
            if (patientSearch.trim().length >= 2) {
                try {
                    const config = { headers: { Authorization: `Bearer ${user.token}` } };
                    const { data } = await axios.get(`${backendUrl}/api/patients?search=${patientSearch}`, config);
                    setPatientSearchResults(data);
                    setShowPatientDropdown(true);
                } catch (error) {
                    console.error('Error searching patients:', error);
                } finally {
                    setSearchingPatients(false);
                }
            }
        }, 300);

        return () => clearTimeout(delayDebounceFn);
    }, [patientSearch, isRegisteredPatient, backendUrl, user.token]);

    const handleAddToCart = (charge) => {
        setShowDropdown(false);
        setScanSearch('');

        const price = getScanPriceForPatient(charge, selectedPatient);

        const existing = cart.find(c => c.chargeId === charge._id);
        if (existing) {
            toast.info(
                language === 'fr'
                    ? `${charge.name} est déjà dans le panier`
                    : `${charge.name} is already in the cart`
            );
            return;
        }

        setCart([...cart, {
            chargeId: charge._id,
            name: charge.name,
            price,
            chargeObj: charge
        }]);
    };

    // Update cart item prices when selectedPatient changes
    useEffect(() => {
        setCart(prevCart => prevCart.map(item => {
            const charge = item.chargeObj || { standardFee: item.price, basePrice: item.price };
            const price = getScanPriceForPatient(charge, selectedPatient);
            return { ...item, price };
        }));
    }, [selectedPatient]);

    const handleRemoveFromCart = (chargeId) => {
        setCart(cart.filter(c => c.chargeId !== chargeId));
    };

    const total = cart.reduce((sum, c) => sum + c.price, 0);

    // Handle automated payment detection based on patient type and deposit balance
    useEffect(() => {
        if (isManualPaymentMethod) return;

        if (selectedPatient) {
            const isRetainershipPatient = ['Retainership', 'Corporate Retainership', 'Family Retainership'].includes(selectedPatient.provider);
            const hasSufficientBalance = selectedPatient.depositBalance >= total;

            if (isRetainershipPatient && hasSufficientBalance) {
                setPaymentMethod('retainership');
            } else if (!isRetainershipPatient && hasSufficientBalance) {
                setPaymentMethod('deposit');
            } else {
                setPaymentMethod('cash');
            }
        } else {
            setPaymentMethod('cash');
        }
    }, [selectedPatient, total, isManualPaymentMethod]);

    const handleCompleteSale = async () => {
        if (!selectedPatient && !customerName.trim()) {
            toast.error(t('Customer name is required'));
            return;
        }
        if (!selectedPatient && (!age || isNaN(age))) {
            toast.error(t('Valid age is required'));
            return;
        }
        if (!selectedPatient && !gender) {
            toast.error(t('Gender is required'));
            return;
        }
        if (cart.length === 0) {
            toast.error(t('Cart is empty'));
            return;
        }

        try {
            setLoading(true);
            const payload = {
                patientId: selectedPatient ? selectedPatient._id : null,
                customerName: selectedPatient ? selectedPatient.name : customerName.trim(),
                age: selectedPatient ? (selectedPatient.age || 0) : age,
                gender: selectedPatient ? (selectedPatient.gender || 'Unknown') : gender,
                items: cart.map(c => ({
                    chargeId: c.chargeId,
                    name: c.name,
                    price: c.price
                })),
                discount: 0,
                tax: 0,
                paymentMethod
            };

            const { data } = await axios.post(`${backendUrl}/api/radiology/pos-sale`, payload, {
                headers: { Authorization: `Bearer ${user.token}` }
            });
            const receipt = data.receipt || data;
            // Automatically trigger receipt print
            if (data.receipt) {
                handlePrintReceipt(data.receipt);
            }
            toast.success(
                language === 'fr'
                    ? `Vente terminée ! Reçu : ${receipt.receiptNumber}`
                    : `Sale completed! Receipt: ${receipt.receiptNumber}`
            );

            // Reset
            setCart([]);
            setCustomerName('');
            setAge('');
            setGender('Male');
            setPaymentMethod('cash');
            setIsManualPaymentMethod(false);
            setSelectedPatient(null);
            setIsRegisteredPatient(false);
            setPatientSearch('');
            setPatientSearchResults([]);
            fetchReceipts();

        } catch (error) {
            toast.error(error.response?.data?.message || t('Sale failed'));
        } finally {
            setLoading(false);
        }
    };

    const handlePrintReceipt = (receiptToPrint) => {
        const receipt = receiptToPrint;
        if (!receipt) return;

        const printWindow = window.open('', '', 'width=600,height=600');
        if (!printWindow) {
            toast.error(t('Browser blocked the popup. Please allow popups to print receipts.'));
            return;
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
                        <h2 style="margin: 0 0 5px 0;">${systemSettings?.reportHeader || 'ALJOUD HOSPITAL'}</h2>
                        <p style="margin: 5px 0; font-size: 12px;">${systemSettings?.address || ''}</p>
                        <h3 style="margin-top: 15px; border: 1px solid #000; display: inline-block; padding: 2px 10px;">${t('RADIOLOGY RECEIPT')}</h3>
                    </div>
                    <div class="info-row"><span>${t('Receipt #:')}</span> <strong>${receipt.receiptNumber}</strong></div>
                    <div class="info-row"><span>${t('Date:')}</span> <span>${new Date(receipt.createdAt || new Date()).toLocaleString(dateLocale)}</span></div>
                    <div class="info-row"><span>${t('Customer:')}</span> <strong>${receipt.patient?.name || t('Walk-in')}</strong></div>
                    <div class="info-row"><span>${t('MRN:')}</span> <strong>${receipt.patient?.mrn || ''}</strong></div>
                    <div class="info-row"><span>${t('Staff:')}</span> <strong>${receipt.cashier?.name || user.name}</strong></div>
                    <div class="info-row"><span>${t('Method:')}</span> <span style="text-transform: uppercase;">${formatPaymentMethod(receipt.paymentMethod)}</span></div>

                    <table class="items-table">
                        <thead>
                            <tr>
                                <th>${t('Scan Name')}</th>
                                <th style="text-align: right;">${t('Amount')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${receipt.charges?.map(c => `
                                <tr>
                                    <td>
                                        ${c.itemName || c.name || t('Drug')} 
                                        ${c.quantity > 1 ? `(x${c.quantity})` : ''}
                                    </td>
                                    <td style="text-align: right;">₦${(c.totalAmount || (c.unitPrice * (c.quantity || 1)) || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                </tr>
                            `).join('') || ''}
                        </tbody>
                    </table>

                    <div class="total-row">
                        <span>${t('TOTAL PAID:')}</span>
                        <span>₦${(receipt.amountPaid || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                    </div>

                    <div class="footer">
                        <p>${t('Thank you for choosing our radiology center!')}</p>
                    </div>
                </body>
            </html>
        `);
        printWindow.document.close();
        printWindow.print();
    };

    return (
        <Layout>
            <div className="mb-6 flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                        <FaImage className="text-blue-600" /> {t('Radiology Point of Sale')}
                    </h2>
                    <p className="text-gray-500 text-sm mt-1">
                        {t('Direct sales for walk-in radiology scans')}
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                <div className="lg:col-span-3 space-y-4">
                    <div className="bg-white rounded-lg shadow p-5">
                        <h3 className="text-lg font-bold text-gray-700 mb-3 flex items-center gap-2">
                            <FaSearch className="text-blue-500" /> {t('Search Scans')}
                        </h3>
                        <div className="relative">
                            <input
                                type="text"
                                placeholder={t('Search by scan name...')}
                                className="w-full border border-gray-300 rounded-lg p-3 pl-10 focus:ring-2 focus:ring-blue-400 text-sm"
                                value={scanSearch}
                                onChange={e => setScanSearch(e.target.value)}
                            />
                            <FaSearch className="absolute left-3 top-3.5 text-gray-400" />

                            {showDropdown && filteredCharges.length > 0 && (
                                <div className="absolute z-20 w-full bg-white border border-gray-200 rounded-lg shadow-lg mt-1 max-h-64 overflow-y-auto">
                                    {filteredCharges.map(charge => (
                                        <div
                                            key={charge._id}
                                            className="flex justify-between items-center p-3 hover:bg-blue-50 cursor-pointer border-b"
                                            onClick={() => handleAddToCart(charge)}
                                        >
                                            <div>
                                                <p className="font-semibold text-sm">{charge.name}</p>
                                                <p className="text-xs text-gray-500">{charge.department === 'Radiology' ? t('Radiology') : charge.department}</p>
                                            </div>
                                            <p className="font-bold text-green-600 text-sm">₦{(charge.standardFee || charge.basePrice || 0).toLocaleString()}</p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="bg-white rounded-lg shadow p-5">
                        <h3 className="text-lg font-bold text-gray-700 mb-3 flex items-center gap-2">
                            <FaShoppingCart className="text-indigo-500" /> {t('Cart')}
                        </h3>
                        {cart.length === 0 ? (
                            <p className="text-center py-10 text-gray-400 text-sm">{t('Cart is empty')}</p>
                        ) : (
                            <div className="space-y-3">
                                {cart.map(item => (
                                    <div key={item.chargeId} className="flex items-center justify-between border rounded-lg p-3 bg-gray-50">
                                        <div className="flex-1">
                                            <p className="font-semibold">{item.name}</p>
                                            <p className="text-xs text-gray-500">₦{item.price.toLocaleString()}</p>
                                        </div>
                                        <button onClick={() => handleRemoveFromCart(item.chargeId)} className="text-red-400 hover:text-red-600">
                                            <FaTrash />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                <div className="lg:col-span-2">
                    <div className="bg-white rounded-lg shadow p-5 sticky top-4">
                        <h3 className="text-lg font-bold text-gray-700 mb-4 flex items-center gap-2">
                            <FaReceipt className="text-green-600" /> {t('Checkout')}
                        </h3>
                        {/* Checkbox: Is Our Patient? */}
                        <div className="mb-4 flex items-center gap-2">
                            <input
                                type="checkbox"
                                id="isRegisteredPatient"
                                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-400 cursor-pointer"
                                checked={isRegisteredPatient}
                                onChange={e => {
                                    setIsRegisteredPatient(e.target.checked);
                                    setSelectedPatient(null);
                                    setCustomerName('');
                                    setAge('');
                                    setGender('Male');
                                    setPatientSearch('');
                                    setPatientSearchResults([]);
                                    setShowPatientDropdown(false);
                                    setIsManualPaymentMethod(false);
                                }}
                            />
                            <label htmlFor="isRegisteredPatient" className="text-sm font-semibold text-gray-700 cursor-pointer select-none">
                                {t('Registered Patient?')}
                            </label>
                        </div>

                        {/* Customer Name or Patient Search */}
                        {isRegisteredPatient ? (
                            <div className="mb-4 relative">
                                {selectedPatient ? (
                                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-3.5 relative">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSelectedPatient(null);
                                                setCustomerName('');
                                                setIsManualPaymentMethod(false);
                                            }}
                                            className="absolute top-2 right-2 text-gray-400 hover:text-red-500 transition"
                                        >
                                            <FaTimes />
                                        </button>
                                        <h4 className="font-bold text-gray-800 text-base">{selectedPatient.name}</h4>
                                        <div className="grid grid-cols-2 gap-2 text-xs mt-2 text-gray-600">
                                            <div>
                                                <span className="font-medium text-gray-500 text-[11px] block">{t('MRN')}</span>
                                                <span className="font-semibold text-gray-700 text-xs">{selectedPatient.mrn}</span>
                                            </div>
                                            <div>
                                                <span className="font-medium text-gray-500 text-[11px] block">{t('Phone')}</span>
                                                <span className="font-semibold text-gray-700 text-xs">{selectedPatient.contact || t('N/A')}</span>
                                            </div>
                                            <div>
                                                <span className="font-medium text-gray-500 text-[11px] block">{t('Provider')}</span>
                                                <span className={`font-bold uppercase tracking-wider text-[9px] px-1.5 py-0.5 rounded-full inline-block mt-0.5 ${
                                                    ['Retainership', 'Corporate Retainership', 'Family Retainership'].includes(selectedPatient.provider)
                                                        ? 'bg-purple-100 text-purple-800'
                                                        : ['NHIA', 'KSCHMA'].includes(selectedPatient.provider)
                                                        ? 'bg-blue-100 text-blue-800'
                                                        : 'bg-gray-100 text-gray-800'
                                                }`}>
                                                    {formatProvider(selectedPatient.provider)}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="font-medium text-gray-500 text-[11px] block">{t('Wallet Balance')}</span>
                                                <span className={`font-bold text-xs ${selectedPatient.depositBalance > 0 ? 'text-green-600' : 'text-gray-400'}`}>
                                                    ₦{(selectedPatient.depositBalance || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                </span>
                                            </div>
                                        </div>

                                        {/* System Detection Banner */}
                                        <div className="mt-3 pt-2.5 border-t border-blue-200 text-xs font-semibold text-gray-700">
                                            {['Retainership', 'Corporate Retainership', 'Family Retainership'].includes(selectedPatient.provider) ? (
                                                <div className="flex items-center gap-1.5 text-purple-700 bg-purple-100/50 p-2 rounded">
                                                    <span className="inline-block w-2.5 h-2.5 bg-purple-500 rounded-full animate-pulse" />
                                                    {language === 'fr'
                                                        ? `Convention détectée. Les frais seront facturés sur le compte conventionné (${selectedPatient.hmo}) — Solde : ₦${(selectedPatient.depositBalance || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}. Découvert autorisé.`
                                                        : `Retainership detected. Charges will be billed to Retainership account (${selectedPatient.hmo}) — Balance: ₦${(selectedPatient.depositBalance || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}. Overdraft allowed.`}
                                                </div>
                                            ) : selectedPatient.depositBalance >= total ? (
                                                <div className="flex items-center gap-1.5 text-blue-700 bg-blue-100/50 p-2 rounded">
                                                    <span className="inline-block w-2.5 h-2.5 bg-blue-500 rounded-full animate-pulse" />
                                                    {language === 'fr'
                                                        ? `Dépôt portefeuille détecté. ₦${total.toLocaleString(undefined, { minimumFractionDigits: 2 })} sera déduit du portefeuille.`
                                                        : `Wallet deposit detected. ₦${total.toLocaleString(undefined, { minimumFractionDigits: 2 })} will be deducted from wallet.`}
                                                </div>
                                            ) : (
                                                <div className="flex flex-col gap-1 text-orange-700 bg-orange-100/40 p-2 rounded">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="inline-block w-2.5 h-2.5 bg-orange-500 rounded-full" />
                                                        {language === 'fr'
                                                            ? `Aucune convention / Dépôt insuffisant (Portefeuille : ₦${(selectedPatient.depositBalance || 0).toLocaleString()}).`
                                                            : `No Retainership / Insufficient Deposit (Wallet: ₦${(selectedPatient.depositBalance || 0).toLocaleString()}).`}
                                                    </div>
                                                    <span className="font-normal text-[11px] text-orange-600 pl-4">
                                                        {language === 'fr'
                                                            ? `Le client doit payer ₦${total.toLocaleString(undefined, { minimumFractionDigits: 2 })} de sa poche.`
                                                            : `Customer must pay ₦${total.toLocaleString(undefined, { minimumFractionDigits: 2 })} out of pocket.`}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="relative">
                                        <label className="block text-sm font-semibold text-gray-700 mb-1">
                                            {t('Search Patient')} <span className="text-red-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <input
                                                type="text"
                                                placeholder={t('Search by MRN, phone, or name...')}
                                                className="w-full border rounded-lg p-2.5 pl-10 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 border-gray-300"
                                                value={patientSearch}
                                                onChange={e => setPatientSearch(e.target.value)}
                                                onFocus={() => patientSearch.trim().length >= 2 && setShowPatientDropdown(true)}
                                            />
                                            <FaSearch className="absolute left-3 top-3.5 text-gray-400 text-sm" />
                                            {searchingPatients && (
                                                <div className="absolute right-3 top-3.5">
                                                    <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                                                </div>
                                            )}
                                        </div>

                                        {showPatientDropdown && patientSearch.trim().length >= 2 && (
                                            searchingPatients ? (
                                                <div className="absolute z-30 w-full bg-white border border-gray-200 rounded-lg shadow-lg mt-1 p-4 text-center text-gray-500 text-sm flex items-center justify-center gap-2">
                                                    <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                                                    {t('Searching patients...')}
                                                </div>
                                            ) : (
                                                <>
                                                    {patientSearchResults.length > 0 && (
                                                        <div className="absolute z-30 w-full bg-white border border-gray-200 rounded-lg shadow-lg mt-1 max-h-60 overflow-y-auto">
                                                            {patientSearchResults.map(patient => (
                                                                <div
                                                                    key={patient._id}
                                                                    className="p-3 hover:bg-blue-50 cursor-pointer border-b last:border-b-0 text-sm"
                                                                    onClick={() => {
                                                                        setSelectedPatient(patient);
                                                                        setCustomerName(patient.name);
                                                                        setShowPatientDropdown(false);
                                                                        setPatientSearch('');
                                                                        setIsManualPaymentMethod(false);
                                                                    }}
                                                                >
                                                                    <p className="font-semibold text-gray-800">{patient.name}</p>
                                                                    <div className="flex justify-between text-xs text-gray-500 mt-1">
                                                                        <span>{t('MRN:')} <span className="font-semibold text-gray-700">{patient.mrn}</span></span>
                                                                        <span>{t('Phone:')} <span className="font-semibold text-gray-700">{patient.contact}</span></span>
                                                                    </div>
                                                                    <div className="flex justify-between text-xs text-gray-500 mt-0.5 font-medium">
                                                                        <span>{t('Provider:')} <span className="text-purple-600">{formatProvider(patient.provider)}</span></span>
                                                                        <span>{t('Wallet:')} <span className="text-green-600">₦{(patient.depositBalance || 0).toLocaleString()}</span></span>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                    {patientSearchResults.length === 0 && (
                                                        <div className="absolute z-30 w-full bg-white border border-gray-200 rounded-lg shadow-lg mt-1 p-4 text-center text-gray-500 text-sm">
                                                            {language === 'fr'
                                                                ? `Aucun patient enregistré trouvé pour « ${patientSearch} »`
                                                                : `No registered patient found with "${patientSearch}"`}
                                                        </div>
                                                    )}
                                                </>
                                            )
                                        )}
                                    </div>
                                )}
                            </div>
                        ) : (
                            <>
                                <div className="mb-4">
                                    <label className="block text-sm font-semibold text-gray-700 mb-1">{t('Customer Name')} *</label>
                                    <input
                                        type="text"
                                        placeholder={t("Patient's full name")}
                                        className="w-full border rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-400"
                                        value={customerName}
                                        onChange={e => setCustomerName(e.target.value)}
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-4 mb-4">
                                    <div>
                                        <label className="block text-sm font-semibold text-gray-700 mb-1">{t('Age')} *</label>
                                        <input
                                            type="number"
                                            placeholder={t('Age')}
                                            className="w-full border rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-400"
                                            value={age}
                                            onChange={e => setAge(e.target.value)}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold text-gray-700 mb-1">{t('Gender')} *</label>
                                        <select
                                            className="w-full border rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-400"
                                            value={gender}
                                            onChange={e => setGender(e.target.value)}
                                        >
                                            <option value="Male">{t('Male')}</option>
                                            <option value="Female">{t('Female')}</option>
                                            <option value="Other">{t('Other')}</option>
                                        </select>
                                    </div>
                                </div>
                            </>
                        )}

                        <div className="border-t pt-4 space-y-2 text-sm">
                            <div className="flex justify-between text-lg font-bold text-blue-600 pt-2">
                                <span>{t('Total')}</span>
                                <span>₦{total.toLocaleString()}</span>
                            </div>
                        </div>

                        <div className="mt-4">
                            <label className="block text-sm font-semibold mb-1">{t('Payment Method')}</label>
                            <select
                                className="w-full border rounded-lg p-2.5 text-sm"
                                value={paymentMethod}
                                onChange={e => {
                                    setPaymentMethod(e.target.value);
                                    setIsManualPaymentMethod(true);
                                }}
                            >
                                <option value="cash">{t('Cash')}</option>
                                <option value="card">{t('Card / POS')}</option>
                                <option value="transfer">{t('Bank Transfer')}</option>
                                {selectedPatient && (
                                    <>
                                        <option value="deposit">
                                            {language === 'fr'
                                                ? `Dépôt patient (Portefeuille : ₦${(selectedPatient.depositBalance || 0).toLocaleString()})`
                                                : `Patient Deposit (Wallet: ₦${(selectedPatient.depositBalance || 0).toLocaleString()})`}
                                        </option>
                                        {['Retainership', 'Corporate Retainership', 'Family Retainership'].includes(selectedPatient.provider) && (
                                            <option value="retainership">{t('Retainership Account (Company Deposit)')}</option>
                                        )}
                                    </>
                                )}
                            </select>
                        </div>

                        <button
                            onClick={handleCompleteSale}
                            disabled={loading || cart.length === 0 || (!selectedPatient && (!customerName.trim() || !age || !gender))}
                            className="w-full mt-6 bg-blue-600 text-white py-3 rounded-lg font-bold hover:bg-blue-700 disabled:bg-gray-300 transition flex items-center justify-center gap-2"
                        >
                            {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <FaCheckCircle />}
                            {t('Complete Sale')}
                        </button>
                    </div>
                </div>
            </div>

            {/* Transaction History Table */}
            <div className="mt-12 bg-white p-6 rounded-lg shadow-lg">
                <div className="flex justify-between items-center mb-6 border-b pb-4">
                    <h3 className="text-xl font-bold flex items-center gap-2 text-gray-800">
                        <FaReceipt className="text-blue-600" /> {t('Radiology Transaction History')}
                    </h3>
                    <div className="flex gap-4 items-center bg-gray-50 p-2 rounded-lg">
                        <div className="flex items-center gap-2">
                            <label className="text-xs font-bold text-gray-500 uppercase">{t('From:')}</label>
                            <input
                                type="date"
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                                className="border rounded p-1.5 text-sm focus:ring-2 focus:ring-blue-400"
                            />
                        </div>
                        <div className="flex items-center gap-2">
                            <label className="text-xs font-bold text-gray-500 uppercase">{t('To:')}</label>
                            <input
                                type="date"
                                value={endDate}
                                onChange={(e) => setEndDate(e.target.value)}
                                className="border rounded p-1.5 text-sm focus:ring-2 focus:ring-blue-400"
                            />
                        </div>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-gray-100 text-gray-600 text-xs uppercase font-bold">
                                <th className="p-3 border-b">{t('Receipt #')}</th>
                                <th className="p-3 border-b">{t('Customer')}</th>
                                <th className="p-3 border-b">{t('Amount')}</th>
                                <th className="p-3 border-b">{t('Method')}</th>
                                <th className="p-3 border-b">{t('Radiologist')}</th>
                                <th className="p-3 border-b">{t('Time')}</th>
                                <th className="p-3 border-b text-center">{t('Actions')}</th>
                            </tr>
                        </thead>
                        <tbody className="text-sm">
                            {receipts
                                .filter(r => {
                                    const receiptDate = new Date(r.createdAt).toISOString().split('T')[0];
                                    return receiptDate >= startDate && receiptDate <= endDate;
                                })
                                .length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="p-10 text-center text-gray-400 italic">
                                        {t('No transactions found for the selected period.')}
                                    </td>
                                </tr>
                            ) : (
                                receipts
                                    .filter(r => {
                                        const receiptDate = new Date(r.createdAt).toISOString().split('T')[0];
                                        return receiptDate >= startDate && receiptDate <= endDate;
                                    })
                                    .map((receipt) => (
                                        <tr key={receipt._id} className="hover:bg-blue-50 transition-colors border-b last:border-0 text-gray-700">
                                            <td className="p-3 font-mono font-bold text-blue-600">{receipt.receiptNumber}</td>
                                            <td className="p-3 font-semibold">
                                                {receipt.patient?.name || t('Walk-in')}
                                            </td>
                                            <td className="p-3 text-green-600 font-bold">
                                                ₦{(receipt.amountPaid || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                            </td>
                                            <td className="p-3">
                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${receipt.paymentMethod === 'cash' ? 'bg-green-100 text-green-800' :
                                                    receipt.paymentMethod === 'card' ? 'bg-blue-100 text-blue-800' :
                                                        'bg-purple-100 text-purple-800'
                                                    }`}>
                                                    {formatPaymentMethod(receipt.paymentMethod)}
                                                </span>
                                            </td>
                                            <td className="p-3 font-medium text-gray-600">{receipt.cashier?.name}</td>
                                            <td className="p-3 text-xs text-gray-400">{new Date(receipt.createdAt).toLocaleString(dateLocale)}</td>
                                            <td className="p-3 text-center">
                                                <button
                                                    onClick={() => handlePrintReceipt(receipt)}
                                                    className="text-blue-500 hover:text-blue-700 p-2 hover:bg-blue-100 rounded-full transition-all"
                                                    title={t('Print Receipt')}
                                                >
                                                    <FaPrint />
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                            )}
                        </tbody>
                        {receipts.filter(r => {
                            const receiptDate = new Date(r.createdAt).toISOString().split('T')[0];
                            return receiptDate >= startDate && receiptDate <= endDate;
                        }).length > 0 && (
                                <tfoot>
                                    <tr className="bg-gray-50 font-bold text-gray-800">
                                        <td colSpan="2" className="p-4 text-right uppercase text-xs tracking-wider">{t('Total Revenue:')}</td>
                                        <td className="p-4 text-green-700 text-lg">
                                            ₦{receipts
                                                .filter(r => {
                                                    const receiptDate = new Date(r.createdAt).toISOString().split('T')[0];
                                                    return receiptDate >= startDate && receiptDate <= endDate;
                                                })
                                                .reduce((sum, r) => sum + (r.amountPaid || 0), 0)
                                                .toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                        </td>
                                        <td colSpan="4"></td>
                                    </tr>
                                </tfoot>
                            )}
                    </table>
                </div>
            </div>
        </Layout>
    );
};

export default RadiologyPOS;

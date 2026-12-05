import { useLanguage } from '../context/LanguageContext';

const LanguageToggle = ({ className = '' }) => {
    const { language, setLanguage } = useLanguage();

    return (
        <div className={`inline-flex items-center rounded-full border border-gray-200 bg-white p-1 shadow-sm ${className}`} aria-label="Language">
            <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    language === 'en' ? 'bg-green-600 text-white' : 'text-gray-500 hover:text-green-700'
                }`}
                aria-pressed={language === 'en'}
            >
                EN
            </button>
            <button
                type="button"
                onClick={() => setLanguage('fr')}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    language === 'fr' ? 'bg-green-600 text-white' : 'text-gray-500 hover:text-green-700'
                }`}
                aria-pressed={language === 'fr'}
            >
                FR
            </button>
        </div>
    );
};

export default LanguageToggle;

export const formatAge = (age, language = 'en') => {
    const isFrench = language === 'fr';
    if (age === null || age === undefined || age === '') return isFrench ? 'N/D' : 'N/A';

    // If it's already a string that looks like "X years" or "Y months", return it (localized if needed)
    if (typeof age === 'string' && (age.includes('year') || age.includes('month'))) {
        if (!isFrench) return age;
        return age
            .replace(/\byears\b/gi, 'ans')
            .replace(/\byear\b/gi, 'an')
            .replace(/\bmonths?\b/gi, 'mois');
    }

    const numAge = Number(age);
    if (isNaN(numAge)) return age;

    if (numAge < 1) {
        const months = Math.round(numAge * 12);
        if (months === 0) return isFrench ? '0 mois' : '0 months';
        return isFrench ? `${months} mois` : `${months} month${months !== 1 ? 's' : ''}`;
    }
    const years = Math.floor(numAge);
    return isFrench
        ? `${years} ${years !== 1 ? 'ans' : 'an'}`
        : `${years} year${years !== 1 ? 's' : ''}`;
};

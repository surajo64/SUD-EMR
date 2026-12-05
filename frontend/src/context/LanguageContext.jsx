import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const translations = {
    'Welcome Back': 'Bienvenue',
    'Please sign in to your account': 'Veuillez vous connecter à votre compte',
    'Email Address': 'Adresse e-mail',
    'Enter your email': 'Saisissez votre adresse e-mail',
    'Password': 'Mot de passe',
    'Enter your password': 'Saisissez votre mot de passe',
    'Sign In': 'Se connecter',
    'Signing in': 'Connexion en cours',
    'Hide password': 'Masquer le mot de passe',
    'Show password': 'Afficher le mot de passe',
    'Connecting Every Point of Patient Care.': 'Relier chaque étape des soins aux patients.',
    'Empowering healthcare professionals with an intuitive, seamless, and secure digital experience.': 'Offrir aux professionnels de santé une expérience numérique intuitive, fluide et sécurisée.',
    'English': 'Anglais',
    'French': 'Français',
    'Language': 'Langue',
    'Dashboard': 'Tableau de bord',
    'Patients': 'Patients',
    'Appointments': 'Rendez-vous',
    'Inpatient Management': 'Gestion des patients hospitalisés',
    'Nursing Triage': 'Triage infirmier',
    'Ward Availability': 'Disponibilité des salles',
    'Manage Nurse Services': 'Gérer les services infirmiers',
    'Front Desk': 'Accueil',
    'Patient Management': 'Gestion des patients',
    'Family Files': 'Dossiers familiaux',
    'Investigation Results': 'Résultats des examens',
    'Speciality Clinics': 'Cliniques spécialisées',
    'HMO/Retainership': 'AMO / Convention',
    'Cashier': 'Caisse',
    'Billing': 'Facturation',
    'HMO Claims': 'Réclamations AMO',
    'Visit Reports': 'Rapports de visites',
    'Prescriptions': 'Prescriptions',
    'External Pharmacy POS': 'Caisse externe de pharmacie',
    'Inventory': 'Inventaire',
    'Transfer Requests': 'Demandes de transfert',
    'Drug Disposal': 'Élimination des médicaments',
    'Request Drug Transfer': 'Demander un transfert de médicaments',
    'Drug Metadata': 'Métadonnées des médicaments',
    'Lab Orders': 'Demandes de laboratoire',
    'External Test Orders': 'Demandes externes d’analyses',
    'Manage Lab Tests': 'Gérer les analyses de laboratoire',
    'Radiology Orders': 'Demandes de radiologie',
    'External Scan Orders': 'Demandes externes d’imagerie',
    'Manage Radiology Tests': 'Gérer les examens de radiologie',
    'General Management': 'Gestion générale',
    'Users': 'Utilisateurs',
    'Departments': 'Départements',
    'Wards': 'Salles',
    'Bank Management': 'Gestion bancaire',
    'System Settings': 'Paramètres système',
    'Services Price List': 'Liste des prix des services',
    'Service Management': 'Gestion des services',
    'Nurse Services': 'Services infirmiers',
    'Lab Services': 'Services de laboratoire',
    'Radiology Services': 'Services de radiologie',
    'Front Desk Charges': 'Frais d’accueil',
    'Manage Pharmacy': 'Gérer la pharmacie',
    'Pending Prescriptions': 'Prescriptions en attente',
    'Pharmacy Locations': 'Emplacements des pharmacies',
    'Drug Transfers': 'Transferts de médicaments',
    'Reports & Analytics': 'Rapports et analyses',
    'Revenue Reports': 'Rapports de revenus',
    'Clinical Reports': 'Rapports cliniques',
    'Financials': 'Finances',
    'Cashier Dashboard': 'Tableau de bord de caisse',
    'Patient Ledgers': 'Grand livre des patients',
    'Change Password': 'Modifier le mot de passe',
    'Logout': 'Déconnexion',
    'Doctor': 'Médecin',
    'Nurse': 'Infirmier',
    'Pharmacist': 'Pharmacien',
    'Receptionist': 'Réceptionniste',
    'Admin': 'Administrateur',
    'General Physician': 'Médecin généraliste',
    'CareFlow 360': 'CareFlow 360',
    'Save': 'Enregistrer',
    'Cancel': 'Annuler',
    'Close': 'Fermer',
    'Submit': 'Envoyer',
    'Search': 'Rechercher',
    'Filter': 'Filtrer',
    'Clear': 'Effacer',
    'Reset': 'Réinitialiser',
    'Refresh': 'Actualiser',
    'View': 'Afficher',
    'Edit': 'Modifier',
    'Delete': 'Supprimer',
    'Remove': 'Retirer',
    'Add': 'Ajouter',
    'Add New': 'Ajouter',
    'Create': 'Créer',
    'Update': 'Mettre à jour',
    'Continue': 'Continuer',
    'Back': 'Retour',
    'Next': 'Suivant',
    'Previous': 'Précédent',
    'Confirm': 'Confirmer',
    'Loading': 'Chargement',
    'Loading...': 'Chargement...',
    'Please wait': 'Veuillez patienter',
    'No results found': 'Aucun résultat trouvé',
    'No data available': 'Aucune donnée disponible',
    'Status': 'Statut',
    'Active': 'Actif',
    'Inactive': 'Inactif',
    'Pending': 'En attente',
    'Approved': 'Approuvé',
    'Rejected': 'Rejeté',
    'Completed': 'Terminé',
    'Cancelled': 'Annulé',
    'All': 'Tous',
    'Yes': 'Oui',
    'No': 'Non',
    'Name': 'Nom',
    'First Name': 'Prénom',
    'Last Name': 'Nom de famille',
    'Full Name': 'Nom complet',
    'Date': 'Date',
    'Time': 'Heure',
    'Age': 'Âge',
    'Gender': 'Sexe',
    'Male': 'Masculin',
    'Female': 'Féminin',
    'Phone': 'Téléphone',
    'Phone Number': 'Numéro de téléphone',
    'Address': 'Adresse',
    'Email': 'E-mail',
    'Role': 'Rôle',
    'User': 'Utilisateur',
    'Description': 'Description',
    'Details': 'Détails',
    'Actions': 'Actions',
    'Amount': 'Montant',
    'Quantity': 'Quantité',
    'Price': 'Prix',
    'Total': 'Total',
    'Subtotal': 'Sous-total',
    'Balance': 'Solde',
    'Payment': 'Paiement',
    'Paid': 'Payé',
    'Unpaid': 'Non payé',
    'Due': 'Échu',
    'Discount': 'Remise',
    'Tax': 'Taxe',
    'Notes': 'Notes',
    'Remarks': 'Remarques',
    'Date of Birth': 'Date de naissance',
    'Medical Record Number': 'Numéro de dossier médical',
    'Patient ID': 'Identifiant du patient',
    'Visit': 'Visite',
    'Encounter': 'Consultation',
    'Diagnosis': 'Diagnostic',
    'Treatment': 'Traitement',
    'Medications': 'Médicaments',
    'Medication': 'Médicament',
    'Dosage': 'Posologie',
    'Frequency': 'Fréquence',
    'Duration': 'Durée',
    'Department': 'Département',
    'Specialty': 'Spécialité',
    'Ward': 'Salle',
    'Bed': 'Lit',
    'Test': 'Analyse',
    'Tests': 'Analyses',
    'Test Type': 'Type d’analyse',
    'Result': 'Résultat',
    'Results': 'Résultats',
    'Normal': 'Normal',
    'Abnormal': 'Anormal',
    'Report': 'Rapport',
    'Reports': 'Rapports',
    'Print': 'Imprimer',
    'Download': 'Télécharger',
    'Upload': 'Téléverser',
    'Export': 'Exporter',
    'Import': 'Importer',
    'Today': 'Aujourd’hui',
    'Yesterday': 'Hier',
    'Tomorrow': 'Demain',
    'Start Date': 'Date de début',
    'End Date': 'Date de fin',
    'From': 'Du',
    'To': 'Au',
    'Selected': 'Sélectionné',
    'Required': 'Obligatoire',
    'Optional': 'Facultatif',
    'Success': 'Succès',
    'Error': 'Erreur',
    'Warning': 'Avertissement',
    'Information': 'Information',
    'Saved successfully': 'Enregistrement réussi',
    'Updated successfully': 'Modification réussie',
    'Deleted successfully': 'Suppression réussie',
    'Created successfully': 'Création réussie',
    'An error occurred': 'Une erreur est survenue',
    'Manage patients, encounters, and view patient history': 'Gérer les patients, les consultations et consulter l’historique des patients',
    'Search & Filter Patients': 'Rechercher et filtrer les patients',
    'Search by name, MRN, or phone...': 'Rechercher par nom, dossier médical ou téléphone...',
    'From Date': 'Date de début',
    'To Date': 'Date de fin',
    'Provider Type': 'Type de prestataire',
    'All Providers': 'Tous les prestataires',
    'Standard Patient': 'Patient standard',
    'Retainership': 'Convention',
    'State Insurance': 'Assurance de l’État',
    'HMO': 'AMO',
    'All HMOs': 'Toutes les AMO',
    'Register Patient': 'Inscrire un patient',
    'Export to Excel': 'Exporter vers Excel',
    'Clear Filters': 'Effacer les filtres',
    'Total Patients': 'Nombre total de patients',
    'Filtered Results': 'Résultats filtrés',
    'Male Patients': 'Patients masculins',
    'Female Patients': 'Patientes',
    'MRN': 'N° dossier',
    'Age/Gender': 'Âge/Sexe',
    'Provider': 'Prestataire',
    'Registered': 'Inscrit',
    'N/A': 'N/D',
    'Access Denied': 'Accès refusé',
    'You do not have permission to access patient management.': 'Vous n’avez pas l’autorisation d’accéder à la gestion des patients.',
};

export const LanguageContext = createContext({
    language: 'en',
    setLanguage: () => {},
    t: (text) => text,
});

export const useLanguage = () => useContext(LanguageContext);

const textNodeTranslations = translations;

export const LanguageProvider = ({ children }) => {
    const [language, setLanguageState] = useState(() => {
        const savedLanguage = localStorage.getItem('appLanguage');
        return savedLanguage === 'fr' ? 'fr' : 'en';
    });

    const setLanguage = (nextLanguage) => {
        const normalized = nextLanguage === 'fr' ? 'fr' : 'en';
        setLanguageState(normalized);
        localStorage.setItem('appLanguage', normalized);
        document.documentElement.lang = normalized;
    };

    const t = (text) => {
        if (language !== 'fr' || typeof text !== 'string') return text;
        return textNodeTranslations[text] || text;
    };

    useEffect(() => {
        document.documentElement.lang = language;
    }, [language]);

    useEffect(() => {
        let isApplying = false;
        const nodeRecords = new WeakMap();

        const applyTranslations = (root = document.body) => {
            if (isApplying) return;
            isApplying = true;
            const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
            const nodes = [];
            let node;
            while ((node = walker.nextNode())) {
                if (node.nodeType === Node.ELEMENT_NODE) {
                    for (const attribute of ['placeholder', 'title', 'aria-label']) {
                        if (node.hasAttribute(attribute)) {
                            const current = node.getAttribute(attribute);
                            let originals = nodeRecords.get(node);
                            if (!originals) {
                                originals = {};
                                nodeRecords.set(node, originals);
                            }
                            if (!originals[attribute]) {
                                const englishValue = Object.keys(textNodeTranslations).find(
                                    (englishText) => textNodeTranslations[englishText] === current
                                );
                                originals[attribute] = englishValue || current;
                            }
                            const original = originals[attribute];
                            const desired = language === 'fr'
                                ? (textNodeTranslations[original] || original)
                                : original;
                            if (current !== desired) {
                                node.setAttribute(attribute, desired);
                            }
                        }
                    }
                } else {
                    nodes.push(node);
                }
            }

            for (const textNode of nodes) {
                const current = textNode.nodeValue;
                let record = nodeRecords.get(textNode);
                if (!record) {
                    const trimmed = current.trim();
                    const englishText = Object.keys(textNodeTranslations).find(
                        (key) => textNodeTranslations[key] === trimmed
                    );
                    const original = englishText || current;
                    record = { original, desired: null };
                    nodeRecords.set(textNode, record);
                } else if (record.desired !== null && current !== record.desired) {
                    const isKnownTranslation = Object.values(textNodeTranslations).includes(current);
                    if (!isKnownTranslation) {
                        record.original = current;
                    }
                }

                const original = record.original;
                let desired = original;
                if (language === 'fr') {
                    const trimmed = original.trim();
                    if (textNodeTranslations[trimmed]) {
                        const leading = original.slice(0, original.indexOf(trimmed));
                        const trailing = original.slice(original.indexOf(trimmed) + trimmed.length);
                        desired = `${leading}${textNodeTranslations[trimmed]}${trailing}`;
                    }
                }
                record.desired = desired;
                if (textNode.nodeValue !== desired) {
                    textNode.nodeValue = desired;
                }
            }
            isApplying = false;
        };

        applyTranslations();
        const observer = new MutationObserver((mutations) => {
            if (mutations.some((mutation) => mutation.type === 'childList' || mutation.type === 'characterData')) {
                applyTranslations();
            }
        });
        observer.observe(document.body, { childList: true, subtree: true, characterData: true });
        return () => observer.disconnect();
    }, [language]);

    const value = useMemo(() => ({ language, setLanguage, t }), [language]);
    return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

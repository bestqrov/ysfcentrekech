'use client';

import SoutienInscriptionForm from '@/components/forms/SoutienInscriptionForm';

// Communication department (language courses), separate from Soutien scolaire
export default function SecretaryCommunicationInscriptionPage() {
    return <SoutienInscriptionForm department="COMMUNICATION" onSuccessRedirect="/secretary" />;
}

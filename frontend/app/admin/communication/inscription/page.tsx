'use client';

import SoutienInscriptionForm from '@/components/forms/SoutienInscriptionForm';

// Communication department (language courses), separate from Soutien scolaire
export default function CommunicationInscriptionPage() {
    return <SoutienInscriptionForm department="COMMUNICATION" onSuccessRedirect="/admin/students?dept=COMMUNICATION" />;
}

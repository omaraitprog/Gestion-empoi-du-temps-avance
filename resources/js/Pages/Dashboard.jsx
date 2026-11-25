import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, usePage } from '@inertiajs/react';

export default function Dashboard() {
    const { auth } = usePage().props;

    return (
        <AuthenticatedLayout
            header={
                <h2 className="text-xl font-semibold leading-tight text-gray-800">
                    Tableau de bord
                </h2>
            }
        >
            <Head title="Tableau de bord" />

            <div className="py-12">
                <div className="mx-auto max-w-7xl sm:px-6 lg:px-8">
                    <div className="overflow-hidden bg-white shadow-sm sm:rounded-lg">
                        <div className="space-y-2 p-6 text-gray-900">
                            <p>
                                Bienvenue, <strong>{auth.user.name}</strong>.
                            </p>
                            <p className="text-sm text-gray-600">
                                Vous êtes connecté sur une page protégée
                                (authentification Laravel Breeze + Sanctum).
                            </p>
                            <p className="text-sm text-gray-500">
                                Phase 0 prête — prochaine étape : données de
                                base (facultés, salles, modules…).
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}

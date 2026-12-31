import React, { useState, useEffect } from "react";
import { base44, supabase } from "@/api/apiClient";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Briefcase, Gavel, Wrench, Users, LogOut, DollarSign, Eye, AlertTriangle, ShieldOff, Gift, LayoutDashboard, ShieldCheck, CalendarCheck, Receipt, Star, MessageSquare, Tags, Trophy, FileSignature, XCircle, Target } from "lucide-react";
import AdminOverview from "@/components/admin/AdminOverview";
import AdminMfaGate from "@/components/admin/AdminMfaGate";

import UserManagement from "@/components/admin/UserManagement";
import VendorInvitations from "@/components/admin/VendorInvitations";
import LegalDashboard from "@/components/admin/LegalDashboard";
import SalesDashboard from "@/components/admin/SalesDashboard";
import TechDashboard from "@/components/admin/TechDashboard";
import AdminPayouts from "@/pages/AdminPayouts";
import VerificationRequests from "@/components/admin/VerificationRequests";
import PaymentProofValidation from "@/components/admin/PaymentProofValidation";
import AdminReservations from "@/components/admin/AdminReservations";
import LaunchOfferManager from "@/components/admin/LaunchOfferManager";
import ReviewModeration from "@/components/admin/ReviewModeration";
import RankingDashboard from "@/components/admin/RankingDashboard";
import LeadManagement from "@/components/admin/LeadManagement";
import ContractMonitoring from "@/components/admin/ContractMonitoring";
import AdminCancellationManager from "@/components/admin/AdminCancellationManager";
import DisputeManagement from "@/components/admin/DisputeManagement";
import ServiceModeration from "@/components/admin/ServiceModeration";
import PlatformReviewModeration from "@/components/admin/PlatformReviewModeration";
import ServiceTypeModeration from "@/components/admin/ServiceTypeModeration";

// Genere un UUID pour creer un ServiceType via le code
function generateServiceTypeId() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
        return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

const NEW_SERVICE_TYPES = [
    {
        name: "Agregateur de service",
        abbreviation: "AGR",
        description: "Plateforme ou intermediaire qui regroupe et met en relation plusieurs prestataires de services evenementiels.",
        code_service: "SRV_AGR",
        code_typeservice: "CAT_AGREGATEUR",
        status: "active"
    },
    {
        name: "Evenement Mariage",
        abbreviation: "MAR",
        description: "Organisation complete ou partielle d'evenements de mariage (ceremonie, reception, prestations associees).",
        code_service: "SRV_MAR",
        code_typeservice: "CAT_EVENEMENT_MARIAGE",
        status: "active"
    }
];

async function ensureNewServiceTypesExist() {
    try {
        const existing = await base44.entities.ServiceType.list();
        const existingNames = (existing || []).map(t => t.name);
        for (const type of NEW_SERVICE_TYPES) {
            if (!existingNames.includes(type.name)) {
                await base44.entities.ServiceType.create({ id: generateServiceTypeId(), ...type });
            }
        }
    } catch (e) {
        console.error("Echec de la creation des nouvelles categories de service", e);
    }
}
export default function AdminDashboard() {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [simulatedRole, setSimulatedRole] = useState(null);
    const [activeTab, setActiveTab] = useState("overview");

    // Ouvre automatiquement l'onglet indique dans l'URL (ex: ?tab=payment_proofs),
    // utilise par les liens de notification pour aller directement au bon endroit.
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const tabParam = params.get('tab');
        if (tabParam) {
            setActiveTab(tabParam);
        }
    }, []);

    useEffect(() => {
        const checkAuth = async () => {
            try {
                const { data: { session } } = await supabase.auth.getSession();
                if (!session) {
                    window.location.href = '/Login';
                    return;
                }

                const { data: appUser, error: appUserError } = await supabase
                    .from('app_user')
                    .select('*')
                    .eq('id', session.user.id)
                    .single();

                if (appUserError || !appUser) {
                    window.location.href = '/';
                    return;
                }

                const hasStaffRole = appUser.staff_role &&
                                     appUser.staff_role !== 'none' &&
                                     ['admin', 'legal', 'sales', 'tech'].includes(appUser.staff_role);

                if (appUser.role !== 'admin' && !hasStaffRole) {
                    window.location.href = '/';
                    return;
                }
                setUser({ ...session.user, ...appUser });
                if (appUser.role === 'admin') {
                    ensureNewServiceTypesExist();
                }
            } catch (e) {
                console.error('Auth error:', e);
                window.location.href = '/';
            } finally {
                setLoading(false);
            }
        };
        checkAuth();
    }, []);

    const realRole = user ? ((user.staff_role && user.staff_role !== 'none') ? user.staff_role : (user.role === 'admin' ? 'admin' : 'user')) : 'user';
    const activeRole = simulatedRole || realRole;
    const isRealAdmin = user ? (user.role === 'admin' && (!user.staff_role || user.staff_role === 'none')) : false;
    const isSuperAdmin = activeRole === 'admin';

    // Onglet assigne pour chaque role staff (un staff non-admin n'a droit qu'a celui-la)
    const assignedTab = {
        legal: 'legal',
        sales: 'sales',
        tech: 'tech',
    }[activeRole] || 'overview';

    // Redirection forcee : un staff non-admin ne peut jamais quitter son onglet assigne
    useEffect(() => {
        if (!user) return;
        if (!isSuperAdmin) {
            setActiveTab(assignedTab);
        } else {
            setActiveTab('overview');
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeRole, user]);

    const handleTabChange = (val) => {
        if (isSuperAdmin) {
            setActiveTab(val);
            return;
        }
        // Un staff non-admin ne peut naviguer que vers les onglets qui lui sont accessibles
        const isAllowed = menuItems.some(item => item.value === val);
        if (!isAllowed) return;
        setActiveTab(val);
    };

    if (loading) return null;
    if (!user) return null;

    const hasAccess = (r) => isSuperAdmin || activeRole === r;

    const menuItems = [
        { value: "overview", label: "Vue d'ensemble", icon: LayoutDashboard, show: isSuperAdmin },
        { value: "legal", label: "Juriste", icon: Gavel, show: hasAccess('legal') },
        { value: "sales", label: "Commercial", icon: Briefcase, show: hasAccess('sales') },
        { value: "tech", label: "Technique", icon: Wrench, show: hasAccess('tech') },
        { value: "users", label: "Utilisateurs et rôles", icon: Users, show: isSuperAdmin },
        { value: "verifications", label: "Vérifications", icon: ShieldCheck, show: isSuperAdmin },
        { value: "reservations", label: "Réservations", icon: CalendarCheck, show: isSuperAdmin },
        { value: "payment_proofs", label: "Preuves de paiement", icon: Receipt, show: isSuperAdmin },
        { value: "launch_offer", label: "Offre de lancement", icon: Gift, show: isSuperAdmin },
        { value: "payouts", label: "Versements", icon: DollarSign, show: isSuperAdmin },
        { value: "reviews", label: "Modération des avis", icon: Star, show: isSuperAdmin },
        { value: "platform_reviews", label: "Avis sur la plateforme", icon: MessageSquare, show: isSuperAdmin },
        { value: "services", label: "Modération des services", icon: ShieldOff, show: isSuperAdmin },
        { value: "service_types", label: "Types de service", icon: Tags, show: isSuperAdmin },
        { value: "ranking", label: "Classement", icon: Trophy, show: isSuperAdmin },
        { value: "disputes", label: "Litiges", icon: AlertTriangle, show: hasAccess('legal') },
        { value: "contracts", label: "Tour de contrôle", icon: FileSignature, show: isSuperAdmin },
        { value: "cancellations", label: "Annulations", icon: XCircle, show: isSuperAdmin },
        { value: "leads", label: "Leads", icon: Target, show: hasAccess('sales') },
    ].filter(item => item.show);

    const currentMenuItem = menuItems.find(item => item.value === activeTab) || menuItems[0];

    const brandLabel = isSuperAdmin ? "Administration" : {
        legal: "Espace juriste",
        sales: "Espace commercial",
        tech: "Espace technique",
    }[activeRole] || "Espace staff";

    return (
        <AdminMfaGate required={user.role === 'admin'}>
        <div className="min-h-screen bg-stone-50">
            <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
                <main className="mx-auto max-w-6xl px-4 py-8">
                    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                        <div>
                            <p className="text-sm font-medium text-orange-600">
                                {brandLabel}
                                {simulatedRole && <span className="text-stone-500"> · vue simulée</span>}
                            </p>
                            <h1 className="text-3xl font-bold text-stone-900">
                                {activeTab === "overview" ? "Tableau de bord" : currentMenuItem?.label}
                            </h1>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            {isRealAdmin && (
                                <Select value={simulatedRole || "admin"} onValueChange={(val) => setSimulatedRole(val === 'admin' ? null : val)}>
                                    <SelectTrigger className="h-9 w-44 bg-white text-xs" aria-label="Voir l'admin comme">
                                        <div className="flex items-center gap-1">
                                            <Eye className="h-3 w-3" />
                                            <SelectValue />
                                        </div>
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="admin">Vue administrateur</SelectItem>
                                        <SelectItem value="legal">Vue juriste</SelectItem>
                                        <SelectItem value="sales">Vue commercial</SelectItem>
                                        <SelectItem value="tech">Vue technicien</SelectItem>
                                    </SelectContent>
                                </Select>
                            )}
                            <Button variant="ghost" size="sm" className="text-stone-600" onClick={() => window.location.href = '/'}>
                                <LogOut className="mr-2 h-4 w-4" /> Retour au site
                            </Button>
                        </div>
                    </div>

                    {menuItems.length > 1 && (
                        <nav className="mb-6 flex flex-wrap gap-2" aria-label="Rubriques de l'administration">
                            {menuItems.map((item) => (
                                <Button
                                    key={item.value}
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleTabChange(item.value)}
                                    aria-current={activeTab === item.value ? "page" : undefined}
                                    className={activeTab === item.value ? "border-blue-600 bg-blue-50 text-blue-700 hover:bg-blue-50 hover:text-blue-700" : "bg-white"}
                                >
                                    <item.icon className="mr-1.5 h-4 w-4" />
                                    {item.label}
                                </Button>
                            ))}
                        </nav>
                    )}

                    {isSuperAdmin && (
                        <TabsContent value="overview" className="mt-0">
                            <AdminOverview onOpen={handleTabChange} />
                            {/* Comme sur LAND-TRADER : annonces (services) et utilisateurs directement sous les compteurs, composants existants réutilisés (tableaux larges : empilés). */}
                            <div className="mt-8 space-y-8">
                                <ServiceModeration />
                                <UserManagement />
                            </div>
                        </TabsContent>
                    )}

                    {hasAccess('legal') && (
                        <TabsContent value="legal" className="mt-0">
                            <LegalDashboard />
                        </TabsContent>
                    )}

                    {hasAccess('sales') && (
                        <TabsContent value="sales" className="mt-0">
                            <SalesDashboard />
                        </TabsContent>
                    )}

                    {hasAccess('tech') && (
                        <TabsContent value="tech" className="mt-0">
                            <TechDashboard />
                        </TabsContent>
                    )}

                    {isSuperAdmin && (
                        <>
                            <TabsContent value="users" className="mt-0">
                                <UserManagement />
                                <VendorInvitations />
                            </TabsContent>
                            <TabsContent value="verifications" className="mt-0">
                                <VerificationRequests />
                            </TabsContent>
                            <TabsContent value="reservations" className="mt-0">
                                <AdminReservations />
                            </TabsContent>
                            <TabsContent value="payment_proofs" className="mt-0">
                                <PaymentProofValidation />
                            </TabsContent>
                            <TabsContent value="launch_offer" className="mt-0">
                                <LaunchOfferManager />
                            </TabsContent>
                            <TabsContent value="payouts" className="mt-0">
                                <AdminPayouts />
                            </TabsContent>
                            <TabsContent value="reviews" className="mt-0">
                                <ReviewModeration />
                            </TabsContent>
                            <TabsContent value="platform_reviews" className="mt-0">
                                <PlatformReviewModeration />
                            </TabsContent>
                            <TabsContent value="service_types" className="mt-0">
                                <ServiceTypeModeration />
                            </TabsContent>
                            <TabsContent value="services" className="mt-0">
                                <ServiceModeration />
                            </TabsContent>
                            <TabsContent value="ranking" className="mt-0">
                                <RankingDashboard />
                            </TabsContent>
                            <TabsContent value="contracts" className="mt-0">
                                <ContractMonitoring />
                            </TabsContent>
                            <TabsContent value="cancellations" className="mt-0">
                                <AdminCancellationManager />
                            </TabsContent>
                        </>
                    )}

                    {hasAccess('legal') && (
                        <TabsContent value="disputes" className="mt-0">
                            <DisputeManagement />
                        </TabsContent>
                    )}

                    {hasAccess('sales') && (
                        <TabsContent value="leads" className="mt-0">
                            <LeadManagement />
                        </TabsContent>
                    )}
                </main>
            </Tabs>
        </div>
        </AdminMfaGate>
    );
}

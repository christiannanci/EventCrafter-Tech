import React, { useEffect, useState } from "react";
import { base44 } from "@/api/apiClient";
import { Users, Store, Package, ShieldOff, Receipt, ShieldCheck } from "lucide-react";

// Vue d'ensemble de l'administration : compteurs cliquables, au format du tableau de bord LAND-TRADER.
const CARDS = [
    { key: "users", label: "Utilisateurs", icon: Users, tab: "users" },
    { key: "vendors", label: "Prestataires", icon: Store, tab: "users" },
    { key: "services", label: "Services en ligne", icon: Package, tab: "services" },
    { key: "suspended", label: "Services suspendus", icon: ShieldOff, tab: "services" },
    { key: "proofs", label: "Preuves à vérifier", icon: Receipt, tab: "payment_proofs" },
    { key: "verifications", label: "Vérifications en attente", icon: ShieldCheck, tab: "verifications" },
];

const PENDING_VERIFICATION = ["pending", "documents_sent", "documents_received"];

export default function AdminOverview({ onOpen }) {
    const [stats, setStats] = useState(null);

    useEffect(() => {
        const safe = (p) => p.catch(() => []);
        Promise.all([
            safe(base44.entities.User.list()),
            safe(base44.entities.VendorProfile.list()),
            safe(base44.entities.Service.list()),
            safe(base44.entities.PaymentProof.list()),
            safe(base44.entities.VerificationRequest.list()),
        ]).then(([users, vendors, services, proofs, verifs]) => {
            setStats({
                users: users.length,
                vendors: vendors.length,
                services: services.filter((s) => !s.is_suspended).length,
                suspended: services.filter((s) => s.is_suspended).length,
                proofs: proofs.filter((p) => p.status === "pending").length,
                verifications: verifs.filter((v) => PENDING_VERIFICATION.includes(v.status)).length,
            });
        });
    }, []);

    return (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
            {CARDS.map(({ key, label, icon: Icon, tab }) => (
                <button
                    key={key}
                    type="button"
                    onClick={() => onOpen(tab)}
                    className="rounded-xl border bg-white p-4 text-left transition hover:border-blue-300 hover:shadow-sm"
                >
                    <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-full bg-blue-50 text-blue-700">
                        <Icon className="h-4 w-4" />
                    </div>
                    <p className="text-2xl font-bold text-stone-900">{stats ? stats[key] : "–"}</p>
                    <p className="text-sm text-stone-500">{label}</p>
                </button>
            ))}
        </div>
    );
}

import { useEffect } from 'react';
import { base44 } from '@/api/apiClient';

// /Dashboard : anciens liens (notifications, e-mails) -> tableau de bord selon le role.
export default function DashboardRedirect() {
  useEffect(() => {
    (async () => {
      try {
        const u = await base44.auth.me();
        let to = '/ClientDashboard';
        if (u.role === 'admin') to = '/AdminDashboard';
        else if ((await base44.entities.VendorProfile.filter({ user_id: u.id })).length) to = '/VendorDashboard';
        window.location.replace(to);
      } catch {
        base44.auth.redirectToLogin('/Dashboard');
      }
    })();
  }, []);
  return <div className="p-8 text-center text-stone-500">Redirection…</div>;
}

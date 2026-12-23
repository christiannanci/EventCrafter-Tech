import { useState, useEffect } from 'react';
import { base44, supabase } from "@/api/apiClient";

/**
 * Système de Récompenses à la Performance
 * Si un prestataire conclut 3 contrats en un mois:
 * - Reçoit un crédit de $2-$5
 * - Éligible à une mise en avant Featured 48h sur la page d'accueil
 */

const FEATURED_DURATION_HOURS = 48;

/**
 * Vérifie et accorde les récompenses de performance pour un vendor
 */
export const checkPerformanceReward = async (vendorUserId) => {
  try {
    // Eligibilite (3 contrats ce mois, une fois par mois) et credit : calcules et ecrits cote serveur.
    const { data: res, error } = await supabase.rpc('claim_performance_reward');
    if (error) throw error;
    if (!res) return null; // deja recompense ce mois
    if (!res.eligible) return res;

    // La mise en avant du service et la notification restent faites ici (aucun enjeu financier).
    const vendorServices = await base44.entities.Service.filter({ planner_id: vendorUserId });
    let featuredService = null;
    if (vendorServices && vendorServices.length > 0) {
      featuredService = vendorServices.reduce((prev, current) =>
        (current.views || 0) > (prev.views || 0) ? current : prev
      );
      await base44.entities.Service.update(featuredService.id, {
        is_featured: true,
        featured_until: new Date(Date.now() + FEATURED_DURATION_HOURS * 60 * 60 * 1000).toISOString()
      });
    }

    await base44.entities.Notification.create({
      user_id: vendorUserId,
      title: "🎉 Récompense Performance Débloquée !",
      message: `Félicitations ! Vous avez conclu ${res.contractsCount} contrats ce mois. Vous recevez +$${res.creditAwarded} en crédit et votre service "${featuredService?.title || 'top'}" est mis en avant pendant 48h !`,
      type: "system",
      link: "/VendorDashboard",
      is_read: false
    });

    return {
      eligible: true,
      contractsCount: res.contractsCount,
      creditAwarded: res.creditAwarded,
      featuredService: featuredService?.title,
      featuredDuration: FEATURED_DURATION_HOURS
    };
  } catch (error) {
    console.error('Performance reward check error:', error);
    return null;
  }
};

/**
 * Vérifie automatiquement les récompenses pour tous les vendors actifs
 * À appeler via un scheduled task mensuel
 */
export const checkAllVendorsPerformance = async () => {
  try {
    const allProfiles = await base44.entities.VendorProfile.list('-created_date', 1000);
    
    const results = [];
    for (const profile of allProfiles) {
      const result = await checkPerformanceReward(profile.user_id);
      if (result && result.eligible) {
        results.push(result);
      }
    }
    
    return results;
  } catch (error) {
    console.error('Bulk performance check error:', error);
    return [];
  }
};

/**
 * Hook React pour vérifier les récompenses au montage du composant
 */
export const usePerformanceReward = (vendorUserId) => {
  const [rewardInfo, setRewardInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    const check = async () => {
      if (!vendorUserId) return;
      const info = await checkPerformanceReward(vendorUserId);
      setRewardInfo(info);
      setLoading(false);
    };
    check();
  }, [vendorUserId]);
  
  return { rewardInfo, loading };
};
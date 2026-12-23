/**
 * RN4: Système de récompenses ($2-$5 ou 1 crédit lead gratuit)
 */

import { base44, supabase } from "@/api/apiClient";
import { NotificationService } from '@/components/NotificationService';

/**
 * Types de récompenses disponibles
 */
export const REWARD_TYPES = {
  FIRST_BOOKING: {
    amount: 2, // $2
    credits: 1,
    name: 'Première réservation'
  },
  VERIFIED_PROFILE: {
    amount: 3, // $3
    credits: 1,
    name: 'Profil vérifié'
  },
  FIRST_REVIEW: {
    amount: 2, // $2
    credits: 0,
    name: 'Premier avis reçu'
  },
  TEN_BOOKINGS: {
    amount: 5, // $5
    credits: 2,
    name: '10 réservations complétées'
  }
};

/**
 * Vérifie et attribue les récompenses automatiques
 */
export const checkAndGrantAutoRewards = async (vendorId) => {
  try {
    // L'eligibilite et l'attribution (solde + credits) sont calculees cote serveur, une seule fois par recompense.
    const { data: granted, error } = await supabase.rpc('claim_auto_rewards');
    if (error) throw error;
    for (const g of granted || []) {
      const reward = REWARD_TYPES[g.code];
      if (!reward) continue;
      await NotificationService.sendToVendor({
        vendorId,
        title: '🎉 Récompense Gagnée !',
        message: `Félicitations ! Vous avez gagné ${reward.amount > 0 ? `$${reward.amount}` : ''} ${reward.credits > 0 ? `+ ${reward.credits} crédit${reward.credits > 1 ? 's' : ''} lead` : ''} pour "${reward.name}".`,
        type: 'system',
        link: '/VendorDashboard'
      });
    }
  } catch (error) {
    console.error('Auto rewards check error:', error);
  }
};

/**
 * Utilise un crédit reward pour débloquer un lead
 */
export const useRewardCredit = async (vendorId) => {
  try {
    const profiles = await base44.entities.VendorProfile.filter({ user_id: vendorId });
    if (profiles.length === 0) {
      throw new Error('Vendor profile not found');
    }

    const vendorProfile = profiles[0];

    if ((vendorProfile.reward_credits || 0) < 1) {
      throw new Error('Pas assez de crédits reward');
    }

    // Déduire 1 crédit
    await base44.entities.VendorProfile.update(vendorProfile.id, {
      reward_credits: vendorProfile.reward_credits - 1
    });

    return { success: true, remainingCredits: vendorProfile.reward_credits - 1 };
  } catch (error) {
    console.error('Use reward credit error:', error);
    return { success: false, error: error.message };
  }
};
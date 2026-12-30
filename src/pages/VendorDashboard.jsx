import React, { useState, useEffect } from 'react';
import { SecureLink } from '@/components/SecureFile';
import { base44, supabase } from "@/api/apiClient";
import { UploadFile } from "@/api/integrations";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Plus, 
  Trash2,
  CheckCircle2,
  AlertCircle,
  Crown,
  Eye,
  EyeOff,
  Copy,
  TrendingUp,
  ShieldCheck,
  FileSignature,
  Pencil,
  Share2,
  Package,
  Wallet,
  Clock,
  XCircle,
  Send
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import ShareServiceDialog from "@/components/ShareServiceDialog";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";
import VendorProfileForm from "@/components/dashboard/VendorProfileForm";
import VendorBankAccountManager from "@/components/dashboard/VendorBankAccountManager";
import RateClientDialog from "@/components/dashboard/RateClientDialog";
import DisputeManager from "@/components/dashboard/DisputeManager";
import AvailabilityManager from "@/components/dashboard/AvailabilityManager";
import MembershipUpgradeDialog from "@/components/dashboard/MembershipUpgradeDialog";
import SubscriptionStatusCard from "@/components/dashboard/SubscriptionStatusCard";
import ContractFlow from '@/components/dashboard/ContractFlow';
import { useVendorData } from '@/components/dashboard/hooks/useVendorData';
import StatCard from '@/components/dashboard/StatCard';
import BookingTable from '@/components/dashboard/BookingTable';
import LeadsSection from '@/components/dashboard/LeadsSection';
import BookingFilters from '@/components/dashboard/BookingFilters';
import MesDossiers from '@/components/dashboard/MesDossiers';
import VendorPayments from '@/components/dashboard/VendorPayments';
import { NotificationService } from '@/components/NotificationService';
import { PermissionGuard } from '@/components/PermissionGuard';
import PlatformFeedbackPrompt from '@/components/PlatformFeedbackPrompt';
import UpgradePromptSystem from '@/components/UpgradePromptSystem';
import { checkAndGrantAutoRewards } from '@/components/RewardSystem';
import CulturalBadgeManager from '@/components/dashboard/CulturalBadgeManager';
import LeadCreditPacks from '@/components/dashboard/LeadCreditPacks';
import SmartMatchBoost from '@/components/dashboard/SmartMatchBoost';
import { checkPerformanceReward } from '@/components/PerformanceRewardSystem';
import DeleteAccountDialog from '@/components/DeleteAccountDialog';
import { withRateLimit } from '@/components/RateLimiter';
import { compressImage, isImage } from '@/components/ImageCompressor';
import { generateEntityCode, generateSlug } from '@/components/SecurityUtils';
import { useLanguage } from '@/components/LanguageContext';
import ProfileCompletionCard from '@/components/ProfileCompletionCard';
import ServiceWizard from '@/components/dashboard/ServiceWizard';
import { buildPayload, withoutNewColumns, serviceStatus } from '@/components/dashboard/serviceCore';

const EMPTY_SERVICE = {
  title: "", description: "", description_details: "", description_terms: "",
  category: "", service_type_code: "", function_codes: [], supported_event_types: [],
  price_mode: "quote", price_min: "", price_max: "", price_unit: "",
  availability_level: "ville", availability_code: "", location: "", city: "", region: "",
  neighborhood_code: "", address_details: "", image_url: "", video_url: "", gallery_urls: [],
  deposit_note: "", lead_time: "", remote_service: false, zone_cities: [],
  cultural_zones: [], cultural_compliance_details: "", spoken_languages: [], religious_compatibility: [], diaspora_ready: false
};

export default function VendorDashboard() {
  const [user, setUser] = useState(null);
  const [isMembershipDialogOpen, setIsMembershipDialogOpen] = useState(false);
  const [membershipPromo, setMembershipPromo] = useState(false);
  const [isNewServiceOpen, setIsNewServiceOpen] = useState(false);
  // Arrivee juste apres l'inscription (?first=1) : on ouvre le catalogue et le formulaire du premier service
  const isFirstVisit = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('first') === '1';
  const [activeTab, setActiveTab] = useState(isFirstVisit ? 'listings' : 'overview');
  const [firstServicePrompted, setFirstServicePrompted] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [sharingService, setSharingService] = useState(null);
  const [justPublished, setJustPublished] = useState(false);
  const [availableFunctions, setAvailableFunctions] = useState([]);
  const { toast } = useToast();
  const { t, language } = useLanguage();
  
  const [selectedDisputeBooking, setSelectedDisputeBooking] = useState(null);
  const [selectedContractBooking, setSelectedContractBooking] = useState(null);
  const [isContractFlowOpen, setIsContractFlowOpen] = useState(false);
  const [leadsPage, setLeadsPage] = useState(1);
  const [bookingsPage, setBookingsPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const [bookingFilters, setBookingFilters] = useState({ 
    search: '', 
    status: 'all', 
    dateSort: 'newest', 
    amountSort: 'none' 
  });
  const ITEMS_PER_PAGE = 6;

  const {
    vendorProfile,
    myServices,
    bookings,
    leads,
    serviceTypes,
    allFunctions,
    membershipStatus,
    analytics,
    notificationCount,
    notificationLimit,
    loading,
    error,
    refetch,
    setMyServices,
    setBookings,
    setLeads
  } = useVendorData(user);

  // Le profil n'est visible des clients que s'il a au moins un service publie (non masque, non suspendu)
  const visibleServicesCount = (myServices || []).filter(sv => !sv.is_hidden && !sv.is_suspended).length;
  const profileNotVisible = !loading && !!vendorProfile && visibleServicesCount === 0;

  // Fenetre d'abonnement proposee aux prestataires du plan gratuit : une fois par jour au plus,
  // jamais si un paiement d'abonnement est deja en cours ; "Ne plus me le proposer" = 30 jours.
  const PROMO_KEY = 'eventcrafter.planPromo';
  const promoUntil = () => { try { return Number(localStorage.getItem(PROMO_KEY)) || 0; } catch { return 0; } };
  const setPromoUntil = (ms) => { try { localStorage.setItem(PROMO_KEY, String(Date.now() + ms)); } catch { /* stockage indisponible */ } };
  useEffect(() => {
    if (loading || !vendorProfile || !user?.id) return;
    const plan = vendorProfile.plan || 'free';
    const end = vendorProfile.subscription_end_date ? new Date(vendorProfile.subscription_end_date) : null;
    if (plan !== 'free' && (!end || end > new Date())) return;
    if (Date.now() < promoUntil()) return;
    base44.entities.Membership.filter({ user_id: user.id }).then((list) => {
      if ((list || []).some((m) => m.status === 'pending_validation')) return;
      setPromoUntil(86400000);
      setMembershipPromo(true);
      setIsMembershipDialogOpen(true);
    }).catch(() => {});
     
  }, [loading, vendorProfile?.id, user?.id]);

  useEffect(() => {
    if (isFirstVisit && !loading && vendorProfile && !firstServicePrompted) {
      setFirstServicePrompted(true);
      if ((myServices || []).length === 0) openNewService();
    }
  }, [isFirstVisit, loading, vendorProfile, myServices, firstServicePrompted]);

  const [newService, setNewService] = useState(EMPTY_SERVICE);
  const [savingService, setSavingService] = useState(false);

  const [verifMessage, setVerifMessage] = useState("");
  const [sendingVerif, setSendingVerif] = useState(false);

  const getVerifStatusInfo = (status) => {
    const info = {
      unverified: { icon: XCircle, color: "text-gray-500", bg: "bg-gray-100", text: t('vendor.unverified') },
      pending: { icon: Clock, color: "text-yellow-600", bg: "bg-yellow-100", text: t('vendor.pending') },
      verified: { icon: CheckCircle2, color: "text-green-600", bg: "bg-green-100", text: t('vendor.verified') },
      rejected: { icon: XCircle, color: "text-red-600", bg: "bg-red-100", text: t('vendor.rejected') }
    };
    return info[status] || info.unverified;
  };

  const handleSendVerifRequest = async () => {
    if (!verifMessage.trim()) {
      toast({ title: "Message requis", description: "Veuillez expliquer votre demande.", variant: "destructive" });
      return;
    }
    if (!vendorProfile?.verification_docs?.length) {
      toast({ title: "Documents requis", description: "Veuillez télécharger au moins un document.", variant: "destructive" });
      return;
    }
    setSendingVerif(true);
    try {
      const requestCode = `VER-VENDOR-${new Date().getFullYear()}-${Math.floor(Math.random() * 100000)}`;
      await base44.entities.VerificationRequest.create({
        request_code: requestCode,
        client_id: user.id,
        profile_id: vendorProfile.id,
        request_type: 'business',
        status: 'pending',
        client_message: verifMessage
      });
      await base44.entities.VendorProfile.update(vendorProfile.id, { verification_status: 'pending' });
      await NotificationService.sendToAdmins({
        title: "Nouvelle demande de vérification",
        message: `${vendorProfile.business_name || user.full_name} a demandé la vérification de son compte prestataire`,
        type: "system",
        link: "/AdminDashboard"
      });
      toast({ title: "Demande envoyée", description: "Un administrateur vous contactera sous peu." });
      setVerifMessage("");
      refetch();
    } catch (error) {
      console.error("Error sending verification request:", error);
      toast({ title: "Erreur", description: "Impossible d'envoyer la demande.", variant: "destructive" });
    } finally {
      setSendingVerif(false);
    }
  };

  useEffect(() => {
    const init = async () => {
      try {
        const currentUser = await base44.auth.me();
        setUser(currentUser);
        
        checkAndGrantAutoRewards(currentUser.id).catch(err => 
          console.warn('Auto rewards check failed:', err)
        );
        
        checkPerformanceReward(currentUser.id).catch(err =>
          console.warn('Performance reward check failed:', err)
        );
      } catch (e) {
        base44.auth.redirectToLogin();
      }
    };
    init();
  }, []);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    // Anciens noms d'onglets (liens deja envoyes) -> onglet actuel
    const tabParam = { bookings_received: 'dossiers', payments: 'dossiers' }[urlParams.get('tab')] || urlParams.get('tab');
    if (tabParam) {
      setTimeout(() => {
        const tabTrigger = document.querySelector(`[value="${tabParam}"]`);
        if (tabTrigger) {
          tabTrigger.click();
        }
      }, 100);
    }
  }, []);

  useEffect(() => {
    if (!user || !myServices) return;

    const leadChannel = supabase
      .channel('vendor-leads-changes')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'lead' }, (payload) => {
        const newLead = payload.new;
        if (newLead.status === 'open') {
          const categoryMatch = newLead.service_category === 'All' ||
                               myServices.some(s => s.category === newLead.service_category);
          if (categoryMatch) {
            if (membershipStatus === 'free') {
              const startOfMonth = new Date();
              startOfMonth.setDate(1);
              startOfMonth.setHours(0, 0, 0, 0);
              setLeads(prev => {
                const leadsThisMonth = prev.filter(lead =>
                  new Date(lead.created_date) >= startOfMonth
                );
                if (leadsThisMonth.length < 10) {
                  return [newLead, ...prev];
                }
                return prev;
              });
            } else {
              setLeads(prev => [newLead, ...prev]);
            }
          }
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(leadChannel);
    };
  }, [user, myServices, membershipStatus]);

  useEffect(() => {
    if (!user) return;

    const bookingChannel = supabase
      .channel('vendor-bookings-changes')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'booking' }, async (payload) => {
        const newBooking = payload.new;
        if (newBooking.planner_id === user.id) {
          setBookings(prev => [newBooking, ...prev]);
          await NotificationService.sendToVendor({
            vendorId: user.id,
            title: "Nouvelle Réservation",
            message: `Vous avez recu une nouvelle reservation de ${newBooking.client_name || 'un client'} pour le ${new Date(newBooking.event_date).toLocaleDateString('fr-FR')}. Montant: ${newBooking.total_amount?.toLocaleString() || 'a negocier'} FCFA`,
            type: "booking",
            link: `/VendorDashboard?tab=dossiers&booking=${newBooking.id}`
          });
          toast({ 
            title: "🎉 Nouvelle Réservation !",
            description: `${newBooking.client_name || 'Un client'} a reserve pour le ${new Date(newBooking.event_date).toLocaleDateString('fr-FR')}`
          });
        }
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'booking' }, (payload) => {
        const updatedBooking = payload.new;
        if (updatedBooking.planner_id === user.id) {
          setBookings(prev => prev.map(b => b.id === updatedBooking.id ? updatedBooking : b));
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(bookingChannel);
    };
  }, [user]);

  // Televerse une image (compressee) et renvoie son URL, ou null en cas d'echec.
  const uploadImageFile = async (file) => {
    try {
      return await withRateLimit('UPLOAD_FILE', user.id, async () => {
        const toSend = isImage(file) ? await compressImage(file, { maxWidth: 1920, maxHeight: 1080, quality: 0.85, outputFormat: 'webp' }) : file;
        const result = await UploadFile({ file: toSend });
        toast({ title: "Image telechargee avec succès" });
        return result.file_url;
      });
    } catch (error) {
      toast({
        title: error.message?.includes('Rate limit') ? "⚠️ Limite atteinte" : "Echec du telechargement",
        description: error.message?.includes('Rate limit') ? error.message : undefined,
        variant: "destructive"
      });
      return null;
    }
  };

  const uploadVideoFile = async (file) => {
    try {
      const result = await UploadFile({ file });
      toast({ title: "Video telechargee avec succès" });
      return result.file_url;
    } catch (error) {
      toast({ title: "Echec du telechargement", description: "La video n'a pas pu etre telechargee. Verifiez votre connexion.", variant: "destructive" });
      return null;
    }
  };

  // publish=false : brouillon (is_hidden), jamais visible des clients. Le garde "savingService" evite le double clic.
  const saveService = async (publish) => {
    if (savingService) return;
    setSavingService(true);
    try {
      const payload = buildPayload(newService, publish);
      const write = (data) => editingService
        ? base44.entities.Service.update(editingService.id, data)
        : base44.entities.Service.create({ ...data, service_code: generateEntityCode('SERVICE'), slug: generateSlug(newService.title), planner_id: user.id });
      let created;
      try {
        created = await write(payload);
      } catch (err) {
        // Base sans la migration 20270101 : on enregistre sans les nouveaux champs.
        if (!/column|schema cache/i.test(err?.message || '')) throw err;
        created = await write(withoutNewColumns(payload));
      }
      toast({ title: publish ? (editingService ? "Service enregistre et publie" : "Service publie") : "Brouillon enregistre" });
      setIsNewServiceOpen(false);
      setEditingService(null);
      setNewService(EMPTY_SERVICE);
      setActiveTab('listings');
      refetch();
      // Apres une mise en ligne, on propose tout de suite de partager le service (Facebook, Instagram...)
      if (publish && !editingService && created?.id) {
        setJustPublished(true);
        setSharingService(created);
      }
    } catch (error) {
      console.error("Error creating/updating service", error);
      toast({ title: "Erreur de sauvegarde", description: error.message || "Le service n'a pas pu etre sauvegarde.", variant: "destructive" });
    } finally {
      setSavingService(false);
    }
  };

  // Ouvre le parcours pour un nouveau service, avec la ville/region du profil reprises par defaut.
  const openNewService = () => {
    setEditingService(null);
    setNewService({ ...EMPTY_SERVICE, city: vendorProfile?.city || "", region: vendorProfile?.region || "" });
    setIsNewServiceOpen(true);
  };

  const openEditService = (service) => {
    setEditingService(service);
    setNewService({
      title: service.title || "",
      description: service.description || "",
      category: service.category || "",
      service_type_code: service.service_type_code || "",
      function_codes: service.function_codes || [],
      supported_event_types: service.supported_event_types || [],
      zone_cities: service.zone_cities || [],
      price_mode: service.price_mode || (service.price_max != null && service.price_max > (service.price_min || 0) ? 'range' : (Number(service.price_min) > 0 ? 'from' : 'quote')),
      price_min: service.price_min ?? "",
      price_max: service.price_max ?? "",
      price_unit: service.price_unit || (Number(service.price_min) > 0 ? 'event' : ''),
      video_url: service.video_url || "",
      gallery_urls: service.gallery_urls || [],
      deposit_note: service.deposit_note || "",
      lead_time: service.lead_time || "",
      remote_service: !!service.remote_service,
      availability_level: service.availability_level || "ville",
      availability_code: service.availability_code || "",
      location: service.location || "",
      city: service.city || "",
      region: service.region || "",
      neighborhood_code: service.neighborhood_code || "",
      address_details: service.address_details || "",
      image_url: service.image_url || "",
      description_details: service.description_details || "",
      description_terms: service.description_terms || "",
      cultural_zones: service.cultural_zones || [],
      cultural_compliance_details: service.cultural_compliance_details || "",
      spoken_languages: service.spoken_languages || [],
      religious_compatibility: service.religious_compatibility || [],
      diaspora_ready: service.diaspora_ready || false
    });
    
    const selectedType = serviceTypes.find(t => t.code_service === service.service_type_code);
    if (selectedType) {
      setAvailableFunctions(allFunctions.filter(f => f.service_type_code === selectedType.code_service));
    }
    
    setIsNewServiceOpen(true);
  };

  const duplicateService = (sv) => {
    openEditService(sv);
    setEditingService(null);
    setNewService((prev) => ({ ...prev, title: `${sv.title} (copie)` }));
  };

  // Masquer = repasser en brouillon (historique et references conserves) ; remettre en ligne = republier.
  const toggleServiceVisibility = async (sv) => {
    try {
      await base44.entities.Service.update(sv.id, { is_hidden: !sv.is_hidden });
      toast({ title: sv.is_hidden ? "Service remis en ligne" : "Service masque (brouillon)" });
      refetch();
    } catch (e) {
      toast({ title: "Erreur", description: e.message, variant: "destructive" });
    }
  };

  const updateBookingStatus = async (id, status) => {
    try {
      await base44.entities.Booking.update(id, { status });
      
      if (status === 'completed') {
          const txs = await base44.entities.Transaction.list();
          const tx = txs.find(t => t.reference_id === id && t.status === 'escrow_held');
          
          if (tx) {
              await base44.entities.Transaction.update(tx.id, { 
                  status: 'released',
                  description: tx.description + " (Released)" 
              });
              
              await NotificationService.sendToVendor({
                  vendorId: user.id,
                  title: "Fonds Liberes",
                  message: "L'evenement est termine. Les fonds ont ete liberees vers votre portefeuille.",
                  type: "payment",
                  link: "/VendorDashboard"
              });
          }
      }
      
      refetch();
      toast({ title: "Statut mis a jour" });
    } catch (e) {
      console.error(e);
      toast({ 
        title: "Erreur de mise a jour", 
        description: "Impossible de modifier le statut. Reessayez.",
        variant: "destructive" 
      });
    }
  };

  const deleteService = async (id) => {
    if(confirm("Etes-vous sur de vouloir supprimer ce service ?")) {
      try {
        const services = await base44.entities.Service.list();
        const service = services.find(s => s.id === id);
        
        if (!service) {
          throw new Error("Service introuvable");
        }

        const canDelete = await PermissionGuard.canDeleteService(service);
        if (!canDelete) {
          throw new Error("Vous n'avez pas la permission de supprimer ce service");
        }

        await base44.entities.Service.delete(id);
        toast({ title: "Service supprime avec succes" });
        refetch();
      } catch (error) {
        toast({ 
          title: "Echec de suppression", 
          description: error.message || "Le service n'a pas pu etre supprime.",
          variant: "destructive" 
        });
      }
    }
  };

  const StatusBadge = ({ status }) => {
    const styles = {
      pending: "bg-stone-100 text-stone-800",
      negotiating: "bg-blue-100 text-blue-800",
      offer_submitted: "bg-purple-100 text-purple-800",
      draft: "bg-gray-100 text-gray-800",
      contract_pending: "bg-amber-100 text-amber-800",
      awaiting_payment: "bg-orange-100 text-orange-800",
      confirmed: "bg-emerald-100 text-emerald-800",
      in_progress: "bg-indigo-100 text-indigo-800",
      warranty_period: "bg-teal-100 text-teal-800",
      completed: "bg-green-100 text-green-800",
      cancelled: "bg-red-100 text-red-800",
      disputed: "bg-rose-100 text-rose-800"
    };

    const labels = {
      contract_pending: "Waiting Signature",
      awaiting_payment: "Waiting Payment",
      in_progress: "In Progress",
      delivered: "Delivered (Wait Recept.)",
      warranty_period: "Warranty",
      disputed: "In Dispute"
    };

    return (
      <Badge className={styles[status] || "bg-gray-100"}>
        {labels[status] || status.charAt(0).toUpperCase() + status.slice(1)}
      </Badge>
    );
  };

  if (!user) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-rose-600"></div>
    </div>
  );

  if (error) return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="max-w-md">
        <CardContent className="p-8 text-center">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-stone-900 mb-2">Erreur de Chargement</h3>
          <p className="text-stone-600 mb-4">{error}</p>
          <Button onClick={refetch} className="bg-rose-600 hover:bg-rose-700">
            Ressayer
          </Button>
        </CardContent>
      </Card>
    </div>
  );

  if (isNewServiceOpen) return (
    <ServiceWizard
      value={newService}
      setValue={setNewService}
      serviceTypes={(serviceTypes || []).filter((t) => !t.status || t.status === 'active')}
      allFunctions={allFunctions || []}
      services={myServices || []}
      editingService={editingService}
      saving={savingService}
      onSave={saveService}
      onCancel={() => { setIsNewServiceOpen(false); setEditingService(null); setNewService(EMPTY_SERVICE); }}
      uploadImage={uploadImageFile}
      uploadVideo={uploadVideoFile}
    />
  );

  return (
    <div className="container mx-auto px-4 py-12">
      <PlatformFeedbackPrompt user={user} userRole="provider" />
      
      <UpgradePromptSystem 
        vendorProfile={vendorProfile}
        onUpgradeClick={() => setIsMembershipDialogOpen(true)}
      />

      {profileNotVisible && (
        <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <AlertCircle className="w-6 h-6 text-amber-600 shrink-0" />
          <div className="flex-1">
            <p className="font-semibold text-amber-900">Votre profil n'est pas encore visible par les clients.</p>
            <p className="text-sm text-amber-800">Un compte cree ne suffit pas : publiez votre premier service pour apparaitre dans les recherches.</p>
          </div>
          <Button
            className="bg-rose-600 hover:bg-rose-700 shrink-0"
            onClick={() => { setActiveTab('listings'); openNewService(); }}
          >
            Publier mon premier service
          </Button>
        </div>
      )}

      {vendorProfile && (
        <ProfileCompletionCard
          vendorProfile={vendorProfile}
          services={myServices}
          onAction={(tab, openNew) => { setActiveTab(tab); if (openNew) openNewService(); }}
        />
      )}

      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3 mb-6">
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-3xl font-bold text-stone-900">Espace prestataire</h1>
            <Badge 
              className={`cursor-pointer hover:opacity-80 transition-opacity shrink-0 ${
                membershipStatus === 'premium' ? 'bg-rose-600 text-white' :
                membershipStatus === 'gold' ? 'bg-stone-400 text-white' :
                'bg-green-600 text-white'
              }`}
              onClick={() => setIsMembershipDialogOpen(true)}
            >
              <Crown className="w-3 h-3 mr-1" />
              {membershipStatus.charAt(0).toUpperCase() + membershipStatus.slice(1)}
            </Badge>
          </div>
          <p className="text-stone-500 text-sm">Bienvenue, {user.first_name || user.email}</p>
          
          {membershipStatus === 'free' && (
            <div className="mt-4 max-w-md">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-stone-600">
                  Demandes prospects ce mois
                </span>
                <span className={`text-sm font-bold ${notificationCount >= 10 ? 'text-red-600' : 'text-green-600'}`}>
                  {notificationCount}/10
                </span>
              </div>
              <div className="h-2 bg-stone-200 rounded-full overflow-hidden">
                <div 
                  className={`h-full transition-all duration-300 ${
                    notificationCount >= 10 ? 'bg-red-500' :
                    notificationCount >= 7 ? 'bg-orange-500' :
                    'bg-green-500'
                  }`}
                  style={{ width: `${Math.min((notificationCount / 10) * 100, 100)}%` }}
                />
              </div>
              {notificationCount >= 7 && notificationCount < 10 && (
                <p className="text-xs text-orange-600 mt-1">
                  Plus que {10 - notificationCount} demande{10 - notificationCount > 1 ? 's' : ''} disponible{10 - notificationCount > 1 ? 's' : ''}
                </p>
              )}
              {notificationCount >= 10 && (
                <p className="text-xs text-red-600 mt-1">
                  Limite atteinte. Passez a Premium pour des demandes illimites.
                </p>
              )}
            </div>
          )}
        </div>
        <div className="flex gap-2 shrink-0">
          <Button 
            variant="outline" 
            size="sm"
            className="hidden md:flex"
            onClick={() => setIsMembershipDialogOpen(true)}
          >
            <Crown className="w-4 h-4 mr-2 text-amber-500" />
            {membershipStatus === 'premium' ? 'Plan Premium' : membershipStatus === 'gold' ? 'Plan Gold' : 'Gérer mon abonnement'}
          </Button>
          <Button size="sm" className="bg-[#C2410C] hover:bg-[#9A3412] min-h-[44px]" onClick={openNewService}>
            <Plus className="w-4 h-4 mr-2" />
            Ajouter un service
          </Button>
        </div>
      </div>

      {selectedDisputeBooking && (
        <DisputeManager 
            booking={selectedDisputeBooking} 
            currentUser={user}
            onClose={() => { setSelectedDisputeBooking(null); refetch(); }}
        />
      )}

      <MembershipUpgradeDialog 
        open={isMembershipDialogOpen}
        onOpenChange={(o) => { setIsMembershipDialogOpen(o); if (!o) setMembershipPromo(false); }}
        promo={membershipPromo}
        onSnooze={() => { setPromoUntil(30 * 86400000); setIsMembershipDialogOpen(false); setMembershipPromo(false); }}
        currentUser={user}
        onSuccess={refetch}
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="mb-6 overflow-x-auto -mx-4 px-4">
        <TabsList className="w-max min-w-full justify-start bg-stone-100 p-1 gap-0">
          {[['overview','tabOverview'],['listings','tabCatalogue'],['leads','tabProspects'],['dossiers','tabDossiers'],['availability','tabCalendrier'],['visibility','tabVisibility'],['wallet','tabWallet'],['growth','tabCroissance'],['settings','tabParametres'],['guide','tabGuide']].map(([v,k]) => (
            <TabsTrigger key={v} value={v} className="px-3 sm:px-5 min-h-[44px] text-xs sm:text-sm whitespace-nowrap">{t('vendor.'+k)}</TabsTrigger>
          ))}
        </TabsList>
        </div>

        <TabsContent value="overview">
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard icon={Package} label="Services publiés" value={myServices.filter(sv => serviceStatus(sv) === 'published').length} className="text-green-600" />
              <StatCard icon={Package} label="Brouillons" value={myServices.filter(sv => serviceStatus(sv) === 'draft').length} className="text-stone-500" />
              <StatCard icon={Eye} label="Vues totales" value={analytics.views} className="text-rose-400" />
              <StatCard icon={TrendingUp} label="Nouvelles demandes" value={(leads || []).length} className="text-green-600" />
            </div>
            <Card><CardContent className="p-5 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
              <div>
                <p className="font-semibold text-stone-900">{visibleServicesCount === 0 ? "Votre fiche n'est pas encore visible des clients." : "Vos demandes et vos dossiers"}</p>
                <p className="text-sm text-stone-600">{visibleServicesCount === 0 ? "Publiez un service pour apparaître dans les recherches (un brouillon n'est pas visible)." : "Consultez les nouvelles demandes, puis suivez vos dossiers jusqu'à la fin de la prestation."}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {visibleServicesCount === 0 && <Button className="bg-[#C2410C] hover:bg-[#9A3412] min-h-[44px]" onClick={openNewService}>Ajouter un service</Button>}
                <Button variant="outline" className="min-h-[44px]" onClick={() => setActiveTab('leads')}>Voir les demandes</Button>
                <Button variant="outline" className="min-h-[44px]" onClick={() => setActiveTab('dossiers')}>Mes dossiers</Button>
              </div>
            </CardContent></Card>
          </div>
        </TabsContent>

        <TabsContent value="visibility">
          <div className="space-y-6">
           <div className="grid grid-cols-2 md:grid-cols-2 gap-4 mb-0">
              <StatCard icon={Eye} label="Vues Totales" value={analytics.views} className="text-rose-400" />
              <StatCard icon={TrendingUp} label="Prospects Totaux" value={analytics.leads} className="text-green-400" />
           </div>
            <div className="grid md:grid-cols-2 gap-6">
              <CulturalBadgeManager vendorProfile={vendorProfile} onUpdate={refetch} />
              <SmartMatchBoost vendorProfile={vendorProfile} onUpdate={refetch} />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="guide">
          <Card><CardContent className="p-5 space-y-3">
            <h2 className="font-editorial text-xl font-bold">Comment publier mon premier service ?</h2>
            <p className="text-sm text-stone-600">Un compte créé ne suffit pas : publiez au moins un service pour apparaître dans les recherches. Le guide détaille les 12 étapes et propose une liste de vérification.</p>
            <div className="flex flex-wrap gap-2">
              <Button asChild className="bg-[#C2410C] hover:bg-[#9A3412] min-h-[44px]"><a href="/guide-prestataire">Ouvrir le guide du prestataire</a></Button>
              <Button asChild variant="outline" className="min-h-[44px]"><a href="https://wa.me/237670934378" target="_blank" rel="noopener noreferrer">Besoin d'aide ? WhatsApp</a></Button>
            </div>
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="leads">
          <LeadsSection 
            leads={leads}
            loading={loading.leads}
            page={leadsPage}
            itemsPerPage={ITEMS_PER_PAGE}
            onPageChange={setLeadsPage}
            membershipStatus={membershipStatus}
            notificationCount={notificationCount}
            user={user}
            onUpgradeClick={() => setIsMembershipDialogOpen(true)}
            vendorProfile={vendorProfile}
            onLeadsUpdate={refetch}
          />
        </TabsContent>

        <TabsContent value="wallet">
          <div className="space-y-6">
            <div className="grid sm:grid-cols-2 gap-4">
              <Card><CardContent className="p-4">
                <p className="text-sm text-stone-500">{language === 'en' ? 'Purchased credits' : 'Crédits achetés'}</p>
                <p className="text-2xl font-bold text-stone-900">{vendorProfile?.purchased_leads_allowance || 0}</p>
                <p className="text-xs text-stone-500 mt-1">{language === 'en' ? 'Bought with your own money to unlock requests.' : 'Achetés pour débloquer des demandes.'}</p>
              </CardContent></Card>
              <Card><CardContent className="p-4">
                <p className="text-sm text-stone-500">{language === 'en' ? 'Reward credits' : 'Crédits récompense'}</p>
                <p className="text-2xl font-bold text-stone-900">{vendorProfile?.reward_credits || 0}</p>
                <p className="text-xs text-stone-500 mt-1">{language === 'en' ? 'Earned from completed work; they are not cash.' : 'Gagnés grâce à vos prestations ; ils ne sont pas de l’argent.'}</p>
              </CardContent></Card>
            </div>
            <VendorPayments user={user} vendorProfile={vendorProfile} onUpdate={refetch} />
          </div>
        </TabsContent>

        <TabsContent value="growth">
          <div className="space-y-6">
           {membershipStatus === 'free' && (
             <Card className="mb-0 border-l-4 border-l-blue-500">
               <CardContent className="p-4">
                 <div className="flex items-start justify-between gap-4">
                   <div className="flex-1">
                     <h3 className="font-semibold text-stone-900 mb-2 flex items-center gap-2">
                       <TrendingUp className="w-4 h-4 text-blue-600" />
                       Credits Demandes Prospects
                     </h3>
                     <div className="space-y-2">
                       <div className="flex items-center justify-between text-sm">
                         <span className="text-stone-600">Ce mois</span>
                         <span className={`font-bold ${notificationCount >= 10 ? 'text-red-600' : 'text-stone-900'}`}>
                           {notificationCount}/10 notifications recues
                         </span>
                       </div>
                       <div className="h-2 bg-stone-100 rounded-full overflow-hidden">
                         <div 
                           className={`h-full transition-all ${
                             notificationCount >= 10 ? 'bg-red-500' :
                             notificationCount >= 7 ? 'bg-orange-500' :
                             'bg-blue-500'
                           }`}
                           style={{ width: `${Math.min((notificationCount / 10) * 100, 100)}%` }}
                         />
                       </div>
                       {notificationCount < 10 && (
                         <p className="text-xs text-stone-500">
                           Encore {10 - notificationCount} demande{10 - notificationCount > 1 ? 's' : ''} disponible{10 - notificationCount > 1 ? 's' : ''} ce mois
                         </p>
                       )}
                     </div>
                   </div>
                   {notificationCount >= 8 && (
                     <Button 
                       size="sm"
                       className="bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700"
                       onClick={() => setIsMembershipDialogOpen(true)}
                     >
                       <Crown className="w-3 h-3 mr-1" />
                       Passer Premium
                     </Button>
                   )}
                 </div>
               </CardContent>
             </Card>
           )}

           {membershipStatus === 'free' && notificationLimit && (
             <div className="bg-gradient-to-r from-amber-500 to-orange-600 rounded-xl p-6 text-white mb-0 shadow-lg">
               <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                 <div className="flex-1">
                   <h3 className="text-xl font-bold flex items-center gap-2 mb-2">
                     <AlertCircle className="w-6 h-6" /> 
                     Limite de Notifications Atteinte
                   </h3>
                   <p className="text-white/90 mb-2">
                     Vous avez reçu {notificationCount}/10 notifications ce mois. Vous ne recevrez plus de nouvelles demandes clients.
                   </p>
                   <p className="text-white font-semibold">
                     Passez à Premium ou Gold pour recevoir des notifications illimitées !
                   </p>
                 </div>
                 <Button 
                   className="bg-white text-orange-600 hover:bg-orange-50 font-bold whitespace-nowrap"
                   onClick={() => setIsMembershipDialogOpen(true)}
                 >
                   <Crown className="w-4 h-4 mr-2" />
                   Améliorer l'Abonnement
                 </Button>
               </div>
             </div>
           )}

           {membershipStatus === 'free' && !notificationLimit && (
             <div className="bg-gradient-to-r from-blue-500 to-indigo-600 rounded-xl p-6 text-white mb-0 shadow-lg">
               <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                 <div>
                   <h3 className="text-lg font-bold flex items-center gap-2">
                     <CheckCircle2 className="w-5 h-5" /> 
                     Plan Free: {notificationCount}/10 notifications utilisées ce mois
                   </h3>
                   <p className="text-blue-100 mt-1">
                     Passez à Premium ou Gold pour des notifications illimitées et plus d'avantages.
                   </p>
                 </div>
                 <Button 
                   className="bg-white text-indigo-600 hover:bg-indigo-50"
                   onClick={() => setIsMembershipDialogOpen(true)}
                 >
                   <Crown className="w-4 h-4 mr-2" />
                   Voir les Plans
                 </Button>
               </div>
             </div>
           )}

            <SubscriptionStatusCard vendorProfile={vendorProfile} userId={user?.id} onUpgrade={() => { setMembershipPromo(false); setIsMembershipDialogOpen(true); }} />
            
            <LeadCreditPacks
              vendorProfile={vendorProfile}
              currentUser={user}
              onUpdate={refetch}
            />
          </div>
        </TabsContent>

        <TabsContent value="dossiers">
          <MesDossiers 
            vendorId={user?.id}
            vendorProfile={vendorProfile}
            onUpgradeClick={() => setIsMembershipDialogOpen(true)}
          />
        </TabsContent>

        <TabsContent value="availability">
             <AvailabilityManager user={user} />
        </TabsContent>

        <TabsContent value="settings">
          <div className="max-w-xl space-y-6">
            <VendorProfileForm user={user} initialProfile={vendorProfile} onSave={refetch} />

            {vendorProfile && (() => {
              const statusInfo = getVerifStatusInfo(vendorProfile.verification_status || 'unverified');
              const StatusIcon = statusInfo.icon;
              const canRequest = !vendorProfile.verification_status || vendorProfile.verification_status === 'unverified' || vendorProfile.verification_status === 'rejected';
              return (
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <ShieldCheck className="w-5 h-5 text-amber-600" />
                          Documents de Verification
                        </CardTitle>
                      </div>
                      <Badge className={`${statusInfo.bg} ${statusInfo.color}`}>
                        <StatusIcon className="w-3 h-3 mr-1" />
                        {statusInfo.text}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {canRequest ? (
                      <>
                        <div className="space-y-2">
                          <label className="text-sm font-medium">Expliquez votre demande</label>
                          <Textarea
                            placeholder="Bonjour, je souhaite faire verifier mon entreprise..."
                            value={verifMessage}
                            onChange={(e) => setVerifMessage(e.target.value)}
                            rows={3}
                          />
                        </div>
                        <input
                          type="file"
                          id="settings-verification-docs"
                          multiple
                          accept=".pdf,.doc,.docx,audio/*,video/*,image/*"
                          onChange={async (e) => {
                            const files = Array.from(e.target.files || []);
                            if (files.length === 0) return;
                            try {
                              toast({ title: "Televersement en cours..." });
                              const results = await Promise.all(files.map(file => UploadFile({ file, private: true })));
                              const urls = results.map(r => r.file_url);
                              const currentDocs = vendorProfile.verification_docs || [];
                              await base44.entities.VendorProfile.update(vendorProfile.id, {
                                verification_docs: [...currentDocs, ...urls]
                              });
                              toast({ title: "Documents televerses" });
                              refetch();
                            } catch (error) {
                              toast({ title: "Echec du televersement", variant: "destructive" });
                            }
                          }}
                          className="hidden"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          className="w-full"
                          onClick={() => document.getElementById('settings-verification-docs').click()}
                        >
                          <FileSignature className="w-4 h-4 mr-2" />
                          Telecharger Document
                        </Button>
                        {vendorProfile.verification_docs?.length > 0 && (
                          <div className="space-y-1">
                            <p className="text-xs font-medium text-stone-500">Documents televerses :</p>
                            {vendorProfile.verification_docs.map((doc, i) => (
                              <SecureLink key={i} href={doc} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 p-2 bg-stone-50 rounded hover:bg-stone-100 text-sm">
                                <FileSignature className="w-4 h-4 text-rose-600" />
                                Document {i + 1}
                              </SecureLink>
                            ))}
                          </div>
                        )}
                        <Button
                          className="w-full bg-rose-600 hover:bg-rose-700"
                          disabled={sendingVerif}
                          onClick={handleSendVerifRequest}
                        >
                          {sendingVerif ? "Envoi en cours..." : (<><Send className="w-4 h-4 mr-2" />Envoyer la demande</>)}
                        </Button>
                      </>
                    ) : (
                      <div className="text-center py-6">
                        <div className={`inline-flex items-center justify-center w-16 h-16 rounded-full ${statusInfo.bg} mb-4`}>
                          <StatusIcon className={`w-8 h-8 ${statusInfo.color}`} />
                        </div>
                        <p className="text-sm text-stone-600">
                          {vendorProfile.verification_status === 'pending' && "Votre demande est en cours de traitement."}
                          {vendorProfile.verification_status === 'verified' && "Felicitations ! Votre entreprise est verifiee."}
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })()}

            <VendorBankAccountManager user={user} />
            <DeleteAccountDialog user={user} />
          </div>
        </TabsContent>

        <TabsContent value="listings">
           <div className="flex flex-wrap items-center gap-2 mb-6 text-sm" aria-live="polite">
             <Badge className="bg-green-700 text-white">{myServices.filter(sv => serviceStatus(sv) === 'published').length} publié(s)</Badge>
             <Badge variant="outline">{myServices.filter(sv => serviceStatus(sv) === 'draft').length} brouillon(s)</Badge>
             {myServices.some(sv => serviceStatus(sv) === 'suspended') && <Badge variant="destructive">{myServices.filter(sv => serviceStatus(sv) === 'suspended').length} suspendu(s)</Badge>}
           </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {myServices.length > 0 ? myServices.map(service => (
              <Card key={service.id} className="group relative">
                <div className="aspect-video bg-stone-100 relative overflow-hidden rounded-t-lg">
                  {service.image_url && (service.image_url.endsWith('.mp4') || service.image_url.endsWith('.webm') || service.image_url.includes('video')) ? (
                    <video src={service.image_url} className="object-cover w-full h-full opacity-90 group-hover:opacity-100 transition-opacity" muted loop playsInline />
                  ) : service.image_url ? (
                    <img 
                      src={service.image_url} 
                      alt={service.title} 
                      className="object-cover w-full h-full opacity-90 group-hover:opacity-100 transition-opacity"
                      onError={(e) => {
                        e.target.style.display = 'none';
                      }}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-stone-200">
                      <Package className="w-12 h-12 text-stone-400" />
                    </div>
                  )}
                  <div className="absolute top-2 right-2 bg-white/90 backdrop-blur px-2 py-1 rounded text-xs font-bold">
                    {Number(service.price_min) > 0 ? `${service.price_min.toLocaleString()} FCFA` : 'Sur devis'}
                  </div>
                  <div className="absolute bottom-2 left-2 bg-black/60 backdrop-blur px-2 py-1 rounded text-xs text-white flex items-center gap-1">
                    <Eye className="w-3 h-3" /> {service.views || 0}
                  </div>
                </div>
                <CardHeader>
                  <CardTitle className="flex justify-between items-start">
                    <span className="truncate">{service.title}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-stone-500 text-sm line-clamp-2 mb-4">{service.description}</p>
                  <div className="flex justify-between items-center mt-4">
                    <div className="flex flex-wrap gap-1">
                      <Badge variant="outline">{service.category}</Badge>
                      <Badge className={serviceStatus(service) === 'published' ? 'bg-green-700 text-white' : serviceStatus(service) === 'suspended' ? 'bg-red-700 text-white' : 'bg-stone-200 text-stone-800'}>
                        {{ published: 'Publié', draft: 'Brouillon', suspended: 'Suspendu' }[serviceStatus(service)]}
                      </Badge>
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" title="Dupliquer en brouillon" aria-label="Dupliquer en brouillon" onClick={() => duplicateService(service)}><Copy className="w-4 h-4" /></Button>
                      {!service.is_suspended && (
                        <Button variant="ghost" size="icon" title={service.is_hidden ? 'Mettre en ligne' : 'Masquer'} aria-label={service.is_hidden ? 'Mettre en ligne' : 'Masquer'} onClick={() => toggleServiceVisibility(service)}>
                          {service.is_hidden ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" className="text-[#1877F2] hover:text-[#1877F2] hover:bg-blue-50" title="Partager" aria-label="Partager ce service" onClick={() => setSharingService(service)}>
                        <Share2 className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="text-blue-600 hover:text-blue-700 hover:bg-blue-50" onClick={() => openEditService(service)}>
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="text-red-500 hover:text-red-600 hover:bg-red-50" onClick={() => deleteService(service.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )) : (
              <div className="col-span-full text-center py-20 bg-stone-50 rounded-xl border border-dashed border-stone-200">
                <Package className="w-12 h-12 text-stone-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-stone-900">Aucun service répertorié</h3>
                <p className="text-stone-500 mb-6">Commencez à gagner en listant vos services d'organisation d'événements.</p>
                <Button onClick={openNewService} variant="outline">Ajouter mon premier service</Button>
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="bookings_received">
             {selectedContractBooking && (
               <ContractFlow 
                 booking={selectedContractBooking}
                 currentUser={user}
                 open={isContractFlowOpen}
                 onOpenChange={setIsContractFlowOpen}
                 onComplete={() => {
                   setSelectedContractBooking(null);
                   setIsContractFlowOpen(false);
                   refetch();
                 }}
               />
             )}

             <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
               <StatCard 
                 icon={Wallet}
                 label="Gains en Attente"
                 value={`${bookings
                   .filter(b => b.status === 'confirmed' || b.status === 'completed')
                   .reduce((acc, curr) => acc + (curr.total_amount || 0), 0)
                   .toLocaleString()} FCFA`}
                 className="bg-white border border-stone-200 text-green-600"
               />
               <StatCard 
                 icon={Crown}
                 label="Commission plateforme"
                 value={`${bookings
                   .filter(b => b.status === 'confirmed' || b.status === 'completed')
                   .reduce((acc, curr) => acc + (curr.commission_amount || 0), 0)
                   .toLocaleString()} FCFA`}
                 className="bg-white border border-stone-200 text-rose-600"
               />
             </div>

            <BookingFilters 
              filters={bookingFilters}
              onFiltersChange={setBookingFilters}
              onClearFilters={() => setBookingFilters({ search: '', status: 'all', dateSort: 'newest', amountSort: 'none' })}
              showFilters={showFilters}
              onToggleFilters={() => setShowFilters(!showFilters)}
            />

            <div className="mt-6">
              <BookingTable 
                bookings={bookings}
                loading={loading.bookings}
                page={bookingsPage}
                itemsPerPage={ITEMS_PER_PAGE}
                onPageChange={setBookingsPage}
                onDiscussionClick={(booking) => window.location.href = `/Chat?userId=${booking.service_id ? booking.service_id.split('-')[0] : 'unknown'}`}
                onContractClick={(booking) => {
                  setSelectedContractBooking(booking);
                  setIsContractFlowOpen(true);
                }}
                onDisputeClick={(booking) => {
                  setSelectedDisputeBooking(booking);
                }}
                StatusBadge={StatusBadge}
                RateClientDialog={RateClientDialog}
                filters={bookingFilters}
              />
            </div>
        </TabsContent>

      </Tabs>
      <ShareServiceDialog service={sharingService} open={!!sharingService} justPublished={justPublished} onOpenChange={(o) => { if (!o) { setSharingService(null); setJustPublished(false); } }} />
    </div>
  );
}

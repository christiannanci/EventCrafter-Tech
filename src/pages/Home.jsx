import { PLAN_RANK, isBoostActive } from '@/config/plans';
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Button } from "@/components/ui/button";
import SEOHead from '@/components/SEOHead';
import { Input } from "@/components/ui/input";
import { Search, Calendar, Star, CheckCircle, ArrowRight, User, Quote, SlidersHorizontal } from "lucide-react";
import { Service, ServiceType, Fonction, PlatformFeedback, VendorProfile, ClientProfile } from '@/api/entities';
import ServiceCard from '@/components/ServiceCard';
import { createPageUrl } from '../utils';
import { useLanguage } from '@/components/LanguageContext';
import { useLocationContext } from '@/components/LocationContext';
import AnnouncementCarousel from '@/components/banners/AnnouncementCarousel';
import FamilyDirectory from '@/components/directory/FamilyDirectory';
import { DirImage, DirBadge } from '@/components/directory/directoryAssets';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

export default function Home() {
  useEffect(() => {
    const isSearchBot = /bot|crawler|spider|crawling/i.test(navigator.userAgent);
    if (isSearchBot && window.location.pathname === '/') {
      window.location.href = '/SEOCameroun';
    }
  }, []);

  const [featuredServices, setFeaturedServices] = useState([]);
  const [testimonials, setTestimonials] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [serviceTypes, setServiceTypes] = useState([]);
  const [functions, setFunctions] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedSubCategory, setSelectedSubCategory] = useState("all");
  
  const [loadState, setLoadState] = useState('loading'); // loading | ready | error
  const [reloadKey, setReloadKey] = useState(0);
  const [cities, setCities] = useState([]);
  const [selectedCity, setSelectedCity] = useState("all");

  const [showAdvanced, setShowAdvanced] = useState(false);
  const [filterCultural, setFilterCultural] = useState("all");
  const [filterLanguage, setFilterLanguage] = useState("all");
  const [filterReligion, setFilterReligion] = useState("all");
  const [filterDiaspora, setFilterDiaspora] = useState(false);

  const { t, language } = useLanguage();
  const { selectedCountry, countries } = useLocationContext();
  // Le contexte garde le code pays (CM) : on affiche le nom (Cameroun), pas le code.
  const countryLabel = (countries || []).find((c) => c.code === selectedCountry)?.name || (selectedCountry === 'CM' ? 'Cameroun' : selectedCountry);

  // Traduit a la volee une valeur stockee en base (categorie, culture, langue, religion)
  // en anglais si une correspondance existe dans dynamicLabels, sinon renvoie la valeur telle quelle.
  const tr = (val) => {
    if (!val) return val;
    const translated = t(`dynamicLabels.${val}`);
    return translated === `dynamicLabels.${val}` ? val : translated;
  };

  useEffect(() => {
    const fetchData = async () => {
      setLoadState('loading');
      try {
        const [servicesData, types, funcs, feedbacks, vendorsData] = await Promise.all([
          Service.list('-created_date', 100),
          ServiceType.list(),
          Fonction.list(),
          PlatformFeedback.list(),
          VendorProfile.list().catch(() => [])
        ]);
        const visibleServices = servicesData.filter(s => !s.is_hidden && !s.is_suspended);
        // Mise en avant automatique : les services Gold d'abord, puis les plus recents.
        // Sans prestataire Gold, l'ordre reste celui des plus recents.
        const planByVendor = new Map((vendorsData || []).map(v => [v.user_id, v.plan]));
        const boosted = new Set((vendorsData || []).filter(isBoostActive).map(v => v.user_id));
        // Publicite hebdomadaire active : mis en avant sur l'accueil (le plan Gold n'y donne plus droit)
        const rank = (s) => (PLAN_RANK[planByVendor.get(s.planner_id)] || (boosted.has(s.planner_id) ? 1 : 0));
        const sorted = visibleServices
          .map((s, i) => ({ s, i }))
          .sort((a, b) => (rank(b.s) - rank(a.s)) || (a.i - b.i))
          .map(x => x.s);
        setFeaturedServices(sorted.slice(0, 6));
        setCities([...new Set(visibleServices.flatMap(x => [x.city, ...(Array.isArray(x.zone_cities) ? x.zone_cities : [])]).filter(Boolean))].sort((a, b) => a.localeCompare(b)));
        setServiceTypes(types.filter(t => !t.status || t.status === 'active'));
        setFunctions(funcs.filter(f => f.status === 'active'));

        const approvedFeedbacks = feedbacks.filter(f => f.is_public === true && f.moderation_status === 'approved');
        if (approvedFeedbacks.length > 0) {
          const publicFeedbacks = approvedFeedbacks.slice(0, 3);
          const providerIds = publicFeedbacks.filter(f => f.user_role === 'provider').map(f => f.user_id);
          const clientIds = publicFeedbacks.filter(f => f.user_role !== 'provider').map(f => f.user_id);

          const [vendorProfiles, clientProfiles] = await Promise.all([
            providerIds.length > 0 ? VendorProfile.filter({ user_id: providerIds[0] }): Promise.resolve([]),
            clientIds.length > 0 ? ClientProfile.filter({ user_id: clientIds[0] }): Promise.resolve([])
          ]);

          const enrichedFeedbacks = publicFeedbacks.map(f => {
            let displayName = "Utilisateur", displayLocation = "", avatarUrl = null;
            if (f.user_role === 'provider') {
              const profile = vendorProfiles.find(p => p.user_id === f.user_id);
              if (profile) { displayName = profile.business_name || "Prestataire"; displayLocation = profile.city || ""; avatarUrl = profile.profile_image; }
            } else {
              const profile = clientProfiles.find(p => p.user_id === f.user_id);
              if (profile) { displayName = profile.pseudo || profile.first_name || "Client"; displayLocation = profile.city || ""; }
            }
            return { ...f, displayName, displayLocation, avatarUrl };
          });
          setTestimonials(enrichedFeedbacks);
        }
        setLoadState('ready');
      } catch (err) {
        console.error("Failed to fetch data", err);
        setLoadState('error');
      }
    };
    fetchData();
  }, [reloadKey]);

  const goSearch = () => {
    const params = new URLSearchParams();
    if (searchTerm) params.append('search', searchTerm);
    if (selectedCategory !== 'all') params.append('category', selectedCategory);
    if (selectedSubCategory !== 'all') params.append('subcategory', selectedSubCategory);
    if (selectedCity !== 'all') params.append('city', selectedCity);
    if (filterCultural !== 'all') params.append('cultural', filterCultural);
    if (filterLanguage !== 'all') params.append('language', filterLanguage);
    if (filterReligion !== 'all') params.append('religion', filterReligion);
    if (filterDiaspora) params.append('diaspora', 'true');
    window.location.href = `${createPageUrl('Marketplace')}?${params.toString()}`;
  };

  return (
    <div className="flex flex-col min-h-screen">
      <SEOHead />
      
      {/* Hero Section : fond ivoire, titre et recherche en HTML (aucun texte dans la photo) */}
      <section className="relative bg-[#F8F4EB] overflow-hidden">
        <div className="container mx-auto px-4 pt-8 sm:pt-12 lg:pt-16 pb-6 grid lg:grid-cols-2 gap-6 lg:gap-10 items-center">
          <div className="order-2 lg:order-1">
            <h1 className="font-editorial text-3xl sm:text-5xl lg:text-6xl font-bold text-[#14263C] leading-tight tracking-tight">
              {language === 'en' ? 'Every event deserves to be exceptional.' : 'Chaque événement mérite d’être exceptionnel.'}
            </h1>
            <div className="mt-4 h-0.5 w-14 bg-[#A96B26]" />
            <p className="mt-4 text-base sm:text-xl text-[#1F2937] max-w-lg">
              {language === 'en' ? 'Find the talents who will bring your celebrations to life.' : 'Trouvez les talents qui donneront vie à vos célébrations.'}
            </p>
          </div>
          <div className="order-1 lg:order-2">
            <div className="relative">
              <DirImage kind="home" code="ec-home-01-hero" priority sizes="(min-width:1024px) 50vw, 100vw" fallbackLabel="EventCrafter" className="w-full aspect-[3/2] object-cover rounded-3xl shadow-lg" />
              <DirBadge kind="home" code="ec-home-01-hero" />
            </div>
          </div>
        </div>
        <div className="container mx-auto px-4 pb-8 sm:pb-12 relative z-10">
          {/* Smart Search Box */}
          <div className="bg-white/95 backdrop-blur-sm p-3 sm:p-4 rounded-2xl sm:rounded-3xl shadow-2xl max-w-5xl mx-auto flex flex-col gap-3 sm:gap-4 animate-in fade-in slide-in-from-bottom-5 duration-700">
             <div className="flex flex-col sm:flex-row gap-2 sm:gap-4 items-stretch sm:items-center justify-between w-full">
             <div className="w-full sm:w-40 lg:w-48 flex-shrink-0">
                 <Select value={selectedCategory} onValueChange={(val) => {
                     setSelectedCategory(val);
                     setSelectedSubCategory("all");
                 }}>
                     <SelectTrigger className="h-12 border-stone-200 bg-stone-50 focus:bg-white">
                         <SelectValue placeholder={t('marketplace.subCategory')} />
                     </SelectTrigger>
                     <SelectContent>
                         <SelectItem value="all">{t('categories.All')}</SelectItem>
                         {serviceTypes.map(t2 => (
                             <SelectItem key={t2.id} value={t2.name}>{tr(t2.name)}</SelectItem>
                         ))}
                     </SelectContent>
                 </Select>
             </div>

             {selectedCategory !== 'all' && (
                 <div className="w-full sm:w-40 lg:w-48 flex-shrink-0 animate-in fade-in slide-in-from-left-2">
                     <Select value={selectedSubCategory} onValueChange={setSelectedSubCategory}>
                         <SelectTrigger className="h-12 border-stone-200 bg-stone-50 focus:bg-white">
                             <SelectValue placeholder={t('marketplace.subCategory')} />
                         </SelectTrigger>
                         <SelectContent>
                             <SelectItem value="all">{t('marketplace.allSubCategories')}</SelectItem>
                             {functions
                                 .filter(f => {
                                     const cat = serviceTypes.find(t2 => t2.name === selectedCategory);
                                     return cat && f.service_type_code === cat.code_service;
                                 })
                                 .map(f => (
                                     <SelectItem key={f.id} value={f.code}>{tr(f.name)}</SelectItem>
                                 ))
                             }
                         </SelectContent>
                     </Select>
                 </div>
             )}

             <div className="w-full sm:w-36 lg:w-44 flex-shrink-0">
                 <Select value={selectedCity} onValueChange={setSelectedCity}>
                     <SelectTrigger className="h-12 border-stone-200 bg-stone-50 focus:bg-white" aria-label={language === 'en' ? 'City' : 'Ville'}>
                         <SelectValue placeholder={language === 'en' ? 'City' : 'Ville'} />
                     </SelectTrigger>
                     <SelectContent>
                         <SelectItem value="all">{language === 'en' ? 'All cities' : 'Toutes les villes'}</SelectItem>
                         {cities.map(c => (<SelectItem key={c} value={c}>{c}</SelectItem>))}
                     </SelectContent>
                 </Select>
             </div>

             <div className="flex-grow w-full lg:w-auto relative group">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400 group-focus-within:text-rose-500 transition-colors" />
                    <Input 
                        type="text" 
                        placeholder={t('home.searchPlaceholder')} 
                        className="pl-9 h-12 border-stone-200 focus-visible:ring-rose-500 bg-stone-50 focus:bg-white transition-all"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') goSearch(); }}
                        />
                        </div>

                        <Button
                            variant="ghost"
                            size="icon"
                            className={`h-10 w-10 sm:h-12 sm:w-12 flex-shrink-0 ${showAdvanced ? 'bg-rose-50 text-rose-600' : 'text-stone-400'}`}
                            onClick={() => setShowAdvanced(!showAdvanced)}
                            title={t('marketplace.filters')}
                        >
                            <SlidersHorizontal className="w-5 h-5" />
                        </Button>

                        <Button 
                        className="w-full sm:w-auto h-10 sm:h-12 bg-rose-600 hover:bg-rose-700 text-white px-6 sm:px-8"
                        onClick={goSearch}
                        >
                        {t('nav.marketplace')}
                        </Button>
             </div>

             {showAdvanced && (
                 <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-4 w-full pt-3 border-t border-stone-100 animate-in slide-in-from-top-2">
                     <Select value={filterCultural} onValueChange={setFilterCultural}>
                        <SelectTrigger className="bg-stone-50 border-stone-200">
                            <SelectValue placeholder={t('marketplace.culturalAffinity')} />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">{t('marketplace.anyCulture')}</SelectItem>
                            {["Aire Sawa", "Aire Grassfields", "Aire Fang-Béti", "Grand Nord (Soudano-Sahélien)", "Bamiléké", "Bamoun", "Bakweri"].map(z => (
                                <SelectItem key={z} value={z}>{tr(z)}</SelectItem>
                            ))}
                        </SelectContent>
                     </Select>

                     <Select value={filterLanguage} onValueChange={setFilterLanguage}>
                        <SelectTrigger className="bg-stone-50 border-stone-200">
                            <SelectValue placeholder={t('marketplace.language')} />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">{t('marketplace.anyLanguage')}</SelectItem>
                            {["Français", "Anglais", "Pidgin", "Dialectes locaux"].map(l => (
                                <SelectItem key={l} value={l}>{tr(l)}</SelectItem>
                            ))}
                        </SelectContent>
                     </Select>

                     <Select value={filterReligion} onValueChange={setFilterReligion}>
                        <SelectTrigger className="bg-stone-50 border-stone-200">
                            <SelectValue placeholder={t('marketplace.religionTradition')} />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">{t('marketplace.anyPreference')}</SelectItem>
                            {["Chrétien", "Musulman", "Traditionnel/Ancestral", "Laïc"].map(r => (
                                <SelectItem key={r} value={r}>{tr(r)}</SelectItem>
                            ))}
                        </SelectContent>
                     </Select>

                     <div 
                        className={`flex items-center justify-between px-4 rounded-md border cursor-pointer transition-colors h-10 ${filterDiaspora ? 'bg-rose-50 border-rose-200' : 'bg-stone-50 border-stone-200'}`}
                        onClick={() => setFilterDiaspora(!filterDiaspora)}
                     >
                        <span className={`text-sm ${filterDiaspora ? 'text-rose-700 font-medium' : 'text-stone-600'}`}>{t('marketplace.diasporaReady')}</span>
                        <div className={`w-3 h-3 rounded-full ${filterDiaspora ? 'bg-rose-600' : 'bg-stone-300'}`} />
                     </div>
                 </div>
             )}
          </div>
          <div className="mt-6 md:hidden">
             <Link to={createPageUrl('PostRequest')}>
                <Button variant="secondary" className="w-full rounded-full bg-[#F4C542] text-[#2C2C2C] hover:bg-[#eac45f] border-0 font-bold">
                  {t('home.postRequestInstead')}
                </Button>
              </Link>
          </div>
        </div>
      </section>

      {/* Annonces (carrousel) */}
      <section className="bg-[#F9F7F3] pt-6 sm:pt-10 px-4 empty:hidden">
        <div className="max-w-6xl mx-auto">
          <AnnouncementCarousel />
        </div>
      </section>

      {/* Familles de prestataires (18 familles / specialites) ; ancien affichage conserve tant que les familles ne sont pas en base */}
      {serviceTypes.some((x) => /^F\d{2}$/.test(x.code_service || '')) ? (
        <section className="py-10 sm:py-16 bg-[#F8F4EB]">
          <div className="container mx-auto px-4">
            <FamilyDirectory
              serviceTypes={serviceTypes}
              functions={functions}
              services={featuredServices}
              title={language === 'en' ? 'Find your providers' : 'Trouvez vos prestataires'}
              subtitle={language === 'en' ? 'Browse by family of services, then by specialty.' : 'Parcourez par famille de services, puis par spécialité.'}
              onPick={({ familyName, specialtyCode }) => {
                const params = new URLSearchParams({ category: familyName });
                if (specialtyCode) params.append('subcategory', specialtyCode);
                window.location.href = `${createPageUrl('Marketplace')}?${params.toString()}`;
              }}
            />
          </div>
        </section>
      ) : (
      <section className="py-10 sm:py-20 bg-[#F9F7F3]">
        <div className="container mx-auto px-4">
          <div className="text-center mb-6 sm:mb-12">
            <h2 className="text-2xl sm:text-3xl font-['Poppins'] font-bold text-[#2C2C2C] mb-2 sm:mb-4">{t('home.browseCategory')}</h2>
            <p className="text-gray-500 font-['Inter']">{t('home.categorySubtitle')}</p>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-6">
            {[
              { name: t('categories.Caterer'), category: "Caterer", img: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80" },
              { name: t('categories.Photographer'), category: "Photographer", img: "https://images.unsplash.com/photo-1452587925148-ce544e77e70d?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80" },
              { name: t('categories.Florist'), category: "Florist", img: "https://images.unsplash.com/photo-1490750967868-88aa4486c946?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80" },
              { name: t('categories.Decorator'), category: "Decorator", img: "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80" }
            ].map((cat) => (
              <Link 
                to={`${createPageUrl('Marketplace')}?category=${cat.category}`} 
                key={cat.category}
                className="group relative rounded-2xl overflow-hidden aspect-[4/5] cursor-pointer"
              >
                <img 
                  src={cat.img} 
                  alt={`${cat.name} pour événements au Cameroun`}
                  loading="lazy"
                  decoding="async"
                  width={400}
                  height={500}
                  className="w-full h-full object-cover transform-gpu group-hover:scale-110 transition-transform duration-700 will-change-transform"
                />
              </Link>
            ))}
          </div>
        </div>
      </section>
      )}

      {/* Pour chaque occasion / Trouvez vos prestataires : images de public/directory/manifest.json */}
      <section className="py-10 sm:py-14 bg-[#F8F4EB]">
        <div className="container mx-auto px-4 space-y-12">
          {[
            { id: 'occ', fr: 'Pour chaque occasion', en: 'For every occasion', cols: 'sm:grid-cols-3', items: [['ec-home-02-weddings', 'Mariages', 'Weddings', 'mariage'], ['ec-home-03-family-celebrations', 'Fêtes privées', 'Private parties', 'fête'], ['ec-home-04-corporate-events', 'Événements professionnels', 'Corporate events', 'conférence'], ['ec-home-05-traditional-ceremonies', 'Cérémonies traditionnelles', 'Traditional ceremonies', 'cérémonie'], ['ec-home-06-commemorations', 'Funérailles et commémorations', 'Funerals and remembrance', 'commémoration']] },
            { id: 'prov', fr: 'Trouvez vos prestataires', en: 'Find your providers', cols: 'sm:grid-cols-2 lg:grid-cols-4', items: [['ec-home-07-catering', 'Traiteurs', 'Caterers', 'traiteur'], ['ec-home-08-decorators', 'Décorateurs', 'Decorators', 'décor'], ['ec-home-09-photography', 'Photographes', 'Photographers', 'photo'], ['ec-home-10-venues', 'Lieux de réception', 'Venues', 'salle']] },
          ].map((g) => (
            <div key={g.id}>
              <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#14263C]">{language === 'en' ? g.en : g.fr}</h2>
              <div className="mt-2 mb-6 h-0.5 w-12 bg-[#A96B26]" />
              <div className={`grid grid-cols-2 ${g.cols} gap-3 sm:gap-4`}>
                {g.items.map(([code, fr, en, q]) => (
                  <Link key={code} to={`${createPageUrl('Marketplace')}?search=${encodeURIComponent(q)}`} className="group relative block rounded-2xl overflow-hidden bg-white border border-stone-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#14263C]">
                    <div className="relative overflow-hidden">
                      <DirImage kind="home" code={code} fallbackLabel={language === 'en' ? en : fr} sizes="(min-width:1024px) 25vw, 50vw" className="w-full aspect-[3/2] object-cover motion-safe:group-hover:scale-105 transition-transform duration-500" />
                      <DirBadge kind="home" code={code} />
                    </div>
                    <div className="p-3 font-semibold text-[#14263C]">{language === 'en' ? en : fr}</div>
                  </Link>
                ))}
              </div>
            </div>
          ))}
          <p className="text-xs text-stone-500">{language === 'en' ? 'Illustrations are generated for EventCrafter or come from the Kemayou Events portfolio; they do not represent a specific listed provider.' : 'Illustrations générées pour EventCrafter ou issues du portfolio Kemayou Events ; elles ne représentent pas un prestataire référencé précis.'}</p>
        </div>
      </section>

      {/* L'art de celebrer au Cameroun : acces a Inspiration */}
      <section className="bg-[#14263C] text-white">
        <div className="container mx-auto px-4 py-10 sm:py-14 grid md:grid-cols-2 gap-6 items-center">
          <div className="relative">
            <DirImage kind="home" code="ec-home-11-culture" fallbackLabel="" sizes="(min-width:768px) 50vw, 100vw" className="w-full aspect-[3/2] object-cover rounded-2xl" />
            <DirBadge kind="home" code="ec-home-11-culture" />
          </div>
          <div>
            <h2 className="font-editorial text-2xl sm:text-4xl font-bold">{language === 'en' ? 'The art of celebrating in Cameroon' : 'L’art de célébrer au Cameroun'}</h2>
            <div className="mt-3 h-0.5 w-12 bg-[#A96B26]" />
            <p className="mt-4 text-[#F8F4EB]/90 max-w-lg">{language === 'en' ? 'From weddings to family celebrations, discover the traditions that make every event unique.' : 'Des mariages aux fêtes familiales, découvrez la richesse des traditions camerounaises qui rendent chaque événement unique.'}</p>
            <Link to={createPageUrl('Inspiration')} className="mt-6 inline-flex items-center min-h-[44px] px-6 rounded-full bg-[#A96B26] text-white font-medium hover:bg-[#8f5a1f] focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
              {language === 'en' ? 'Discover the traditions' : 'Découvrir les traditions'}
            </Link>
          </div>
        </div>
      </section>

      {/* Featured Services (Geo-Targeted) */}
      <section className="py-10 sm:py-20 bg-white">
        <div className="container mx-auto px-4">
          <div className="flex justify-between items-end mb-6 sm:mb-12">
            <div>
              <h2 className="text-xl sm:text-3xl font-bold text-stone-900 mb-1 sm:mb-2">
                  {selectedCountry ? `${t('home.recommendedIn')} ${countryLabel}` : t('home.featuredPlanners')}
              </h2>
              <p className="text-stone-500">
                  {t('home.featuredSubtitle')}
              </p>
            </div>
            <Link to={createPageUrl('Marketplace')}>
              <Button variant="outline" className="hidden md:flex">
                {t('home.viewAll')} <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-8">
            {loadState === 'loading' ? (
              [1, 2, 3].map((i) => (<div key={i} className="h-[400px] bg-stone-100 rounded-xl animate-pulse" aria-hidden="true" />))
            ) : loadState === 'error' ? (
              <div role="alert" className="col-span-full text-center py-10">
                <p className="text-stone-700 mb-4">{language === 'en' ? 'We could not load the providers.' : 'Impossible de charger les prestataires.'}</p>
                <Button variant="outline" onClick={() => setReloadKey(k => k + 1)}>{language === 'en' ? 'Try again' : 'Réessayer'}</Button>
              </div>
            ) : featuredServices.length === 0 ? (
              <div className="col-span-full text-center py-10 text-stone-600">
                <p className="mb-4">{language === 'en' ? 'No service is published yet.' : 'Aucun service n’est encore publié.'}</p>
                <Link to="/devenir-prestataire"><Button variant="outline">{language === 'en' ? 'Become a provider' : 'Devenir prestataire'}</Button></Link>
              </div>
            ) : (
              featuredServices.map(service => (<ServiceCard key={service.id} service={service} />))
            )}
          </div>

          <div className="mt-8 text-center md:hidden">
            <Link to={createPageUrl('Marketplace')}>
              <Button variant="outline" className="w-full">
                {t('home.viewAllServices')}
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Vendor Success Section (Stage 2: Interest) */}
      <section className="py-10 sm:py-20 bg-stone-900 text-white" style={{contentVisibility: 'auto', containIntrinsicSize: '0 600px'}}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 sm:gap-12 items-center max-w-5xl mx-auto">
            <div className="relative order-last md:order-none">
              <DirImage kind="home" code="ec-home-12-vendor-recruitment" fallbackLabel="" sizes="(min-width:768px) 40vw, 100vw" className="w-full aspect-[3/2] object-cover rounded-2xl" />
              <DirBadge kind="home" code="ec-home-12-vendor-recruitment" />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold mb-4 sm:mb-6">{t('home.growBusiness')}</h2>
              <p className="text-stone-300 text-lg mb-8">
                {t('home.growSubtitle')}
              </p>
              
              <div className="space-y-6">
                <div className="flex gap-4">
                  <div className="w-12 h-12 bg-rose-600 rounded-full flex items-center justify-center flex-shrink-0">
                    <User className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h4 className="font-bold text-lg">{t('home.createProfile')}</h4>
                    <p className="text-stone-400">{t('home.createProfileDesc')}</p>
                  </div>
                </div>
                <div className="flex gap-4">
                  <div className="w-12 h-12 bg-rose-600 rounded-full flex items-center justify-center flex-shrink-0">
                    <Search className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h4 className="font-bold text-lg">{t('home.getDiscovered')}</h4>
                    <p className="text-stone-400">{t('home.getDiscoveredDesc')}</p>
                  </div>
                </div>
              </div>

              <div className="mt-10">
                <Button 
                  size="lg" 
                  className="bg-white text-stone-900 hover:bg-stone-100 px-8 h-12 text-lg"
                  asChild
                >
                  <Link to="/devenir-prestataire">{t('home.joinFree')}</Link>
                </Button>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      {testimonials.length > 0 && (
        <section className="py-10 sm:py-20 bg-white">
            <div className="container mx-auto px-4">
                <div className="text-center mb-6 sm:mb-12">
                    <h2 className="text-2xl sm:text-3xl font-bold text-stone-900 mb-2 sm:mb-4">{t('home.communityReviews')}</h2>
                    <p className="text-stone-500">{t('home.communitySubtitle')}</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-8">
                    {testimonials.map((review, idx) => (
                        <div key={review.id || idx} className="bg-stone-50 p-5 sm:p-8 rounded-2xl relative border border-stone-100 hover:shadow-lg transition-shadow">
                            <Quote className="absolute top-6 left-6 w-8 h-8 text-rose-200" />
                            <div className="relative z-10">
                                <p className="text-stone-600 italic mb-6 leading-relaxed pt-6">
                                    "{review.comment}"
                                </p>
                                {review.benefits_experienced && (
                                    <div className="mb-6 p-3 bg-rose-50/50 rounded-lg text-sm text-rose-800">
                                        <span className="font-bold block text-rose-600 mb-1">{t('home.keyBenefit')}</span>
                                        {review.benefits_experienced}
                                    </div>
                                )}
                                <div className="flex items-center gap-4">
                                    {review.avatarUrl ? (
                                        <img src={review.avatarUrl} alt={review.displayName} className="w-12 h-12 rounded-full object-cover" />
                                    ) : (
                                        <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white font-bold ${review.user_role === 'provider' ? 'bg-stone-900' : 'bg-rose-500'}`}>
                                            {review.displayName.charAt(0)}
                                        </div>
                                    )}
                                    <div>
                                        <div className="font-bold text-stone-900">{review.displayName}</div>
                                        <div className="text-xs font-medium text-stone-400">
                                            {review.displayLocation && (
                                                <span className="mr-1">{review.displayLocation} •</span>
                                            )}
                                            <span className="uppercase tracking-wider">{review.user_role}</span>
                                        </div>
                                    </div>
                                    <div className="ml-auto flex">
                                        {[...Array(review.rating || 5)].map((_, i) => (
                                            <Star key={i} className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </section>
      )}

      {/* Trust Section */}
      <section className="py-10 sm:py-20 bg-rose-50/50" style={{contentVisibility: 'auto', containIntrinsicSize: '0 400px'}}>
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-12 text-center">
            <div className="flex flex-col items-center">
              <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mb-6">
                <CheckCircle className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-stone-900 mb-3">{t('home.verified')}</h3>
              <p className="text-stone-500 leading-relaxed">{t('home.verifiedDesc')}</p>
            </div>
            <div className="flex flex-col items-center">
              <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mb-6">
                <Calendar className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-stone-900 mb-3">{t('home.seamless')}</h3>
              <p className="text-stone-500 leading-relaxed">{t('home.seamlessDesc')}</p>
            </div>
            <div className="flex flex-col items-center">
              <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mb-6">
                <Star className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-stone-900 mb-3">{t('home.topRated')}</h3>
              <p className="text-stone-500 leading-relaxed">{t('home.topRatedDesc')}</p>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
}

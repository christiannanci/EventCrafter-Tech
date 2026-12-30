import React, { useState } from 'react';
import { Badge } from "@/components/ui/badge";
import { useLanguage } from '@/components/LanguageContext';
import ArticleCards from '@/components/articles/ArticleCards';
import AnnouncementCarousel from '@/components/banners/AnnouncementCarousel';

export default function Inspiration() {
  const { t } = useLanguage();

  // L'ancien bloc de cartes (entite Inspiration) n'est plus affiche ; les donnees restent en base.
  const [filter, setFilter] = useState("All");

  const categories = ["All", "Tradition", "Attire", "Ceremony", "Food", "Decor"];

  const categoryLabels = {
    All: t('inspiration.categoryAll'),
    Tradition: t('inspiration.categoryTradition'),
    Attire: t('inspiration.categoryAttire'),
    Ceremony: t('inspiration.categoryCeremony'),
    Food: t('inspiration.categoryFood'),
    Decor: t('inspiration.categoryDecor')
  };

  return (
    <div className="bg-stone-50 min-h-screen pb-20">
      {/* Header */}
      <div className="bg-stone-900 text-white py-20 px-4 text-center relative overflow-hidden">
        <div className="absolute inset-0 opacity-20">
           <img src="https://images.unsplash.com/photo-1544391784-9db2e2e718b9?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80" alt="" aria-hidden="true" loading="lazy" decoding="async" className="w-full h-full object-cover" />
        </div>
        <div className="relative z-10 max-w-3xl mx-auto">
          <Badge className="bg-rose-500 hover:bg-rose-600 mb-4 border-0">{t('inspiration.badge')}</Badge>
          <h1 className="text-4xl md:text-5xl font-bold mb-6">{t('inspiration.heroTitle')}</h1>
          <p className="text-xl text-stone-300">
            {t('inspiration.heroSubtitle')}
          </p>
        </div>
      </div>

      <div className="container mx-auto px-4 py-12">
        {/* Annonces (carrousel) */}
        <div className="max-w-6xl mx-auto mb-10 empty:hidden">
          <AnnouncementCarousel />
        </div>

        {/* Filters */}
        <div className="flex justify-center mb-12 overflow-x-auto pb-4">
          <div className="flex gap-2 p-1 bg-white rounded-full border border-stone-200 shadow-sm">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setFilter(cat)}
                className={`px-6 py-2 rounded-full text-sm font-medium transition-all ${
                  filter === cat
                    ? "bg-stone-900 text-white shadow-md"
                    : "text-stone-500 hover:text-stone-900 hover:bg-stone-50"
                }`}
              >
                {categoryLabels[cat]}
              </button>
            ))}
          </div>
        </div>

        {/* Les 25 articles : chaque carte ouvre /articles/article-NN */}
        <ArticleCards filter={filter} />
      </div>
    </div>
  );
}

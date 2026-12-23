// supabase/functions/send-push/index.ts
//
// Edge Function appelee par le declencheur de la base (public.notify_push) a chaque nouvelle ligne
// de public.notification : envoie une VRAIE notification push (bandeau/son sur le telephone, meme app
// fermee) aux abonnements enregistres dans la table push_subscriptions.
// Deployer avec la verification JWT desactivee (supabase/config.toml) : l'appel est protege par le secret Vault.
//
// Body attendu (JSON) :
// {
//   "user_id": "uuid-du-destinataire",
//   "title": "Nouvelle reservation",
//   "body": "Jean a reserve votre service Traiteur",
//   "url": "/VendorDashboard"   // page a ouvrir au clic (optionnel, defaut "/")
// }

import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY")!;
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY")!;
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") || "mailto:support@eventcraftercm.com";

webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Securite : seul le declencheur de la base (public.notify_push) connait le secret partage (Vault).
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data: authorized } = await supabase.rpc("check_push_secret", { p_secret: req.headers.get("x-push-secret") || "" });
    if (authorized !== true) {
      return new Response(JSON.stringify({ error: "Non autorise" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const input = await req.json();
    const user_id = input.user_id;
    const title = String(input.title ?? "").slice(0, 120);
    const body = String(input.body ?? "").slice(0, 300);
    // Le lien doit rester un chemin interne du site (pas d'adresse externe).
    const rawUrl = String(input.url ?? "/");
    const url = /^\/(?!\/)/.test(rawUrl) ? rawUrl.slice(0, 300) : "/";

    if (!user_id || !title) {
      return new Response(
        JSON.stringify({ error: "user_id et title sont requis" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: subscriptions, error: fetchError } = await supabase
      .from("push_subscriptions")
      .select("*")
      .eq("user_id", user_id);

    if (fetchError) throw fetchError;

    if (!subscriptions || subscriptions.length === 0) {
      return new Response(
        JSON.stringify({ sent: 0, message: "Aucun abonnement push pour cet utilisateur" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const payload = JSON.stringify({
      title,
      body: body || "",
      url: url || "/",
    });

    const results = await Promise.allSettled(
      subscriptions.map((sub) =>
        webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          payload
        )
      )
    );

    // Nettoyage : un abonnement expire/invalide renvoie 404 ou 410 -> on le supprime
    const expiredEndpoints: string[] = [];
    results.forEach((result, i) => {
      if (result.status === "rejected") {
        const statusCode = result.reason?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          expiredEndpoints.push(subscriptions[i].endpoint);
        }
      }
    });

    if (expiredEndpoints.length > 0) {
      await supabase.from("push_subscriptions").delete().in("endpoint", expiredEndpoints);
    }

    const sent = results.filter((r) => r.status === "fulfilled").length;

    return new Response(
      JSON.stringify({ sent, total: subscriptions.length, expiredRemoved: expiredEndpoints.length }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    console.error("Erreur send-push:", e);
    return new Response(
      JSON.stringify({ error: e.message || "Erreur inconnue" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

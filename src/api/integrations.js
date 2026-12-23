// src/api/integrations.js
import { supabase } from './apiClient';

// Upload de fichiers -> implemente via Supabase Storage (bucket "uploads")
// private: true -> bucket prive "private-uploads" (preuves de paiement, pieces de verification) ;
// l'URL enregistree est alors "private:<dossier>/<fichier>", affichee via un lien signe (src/lib/signedUrl.js).
export const UploadFile = async ({ file, private: isPrivate = false }) => {
  if (!file) throw new Error('Aucun fichier fourni');
  // Securite : formats et taille limites (le bucket doit aussi les imposer cote Supabase).
  const ALLOWED = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', pdf: 'application/pdf', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime' };
  const MIME_EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'application/pdf': 'pdf', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' };
  let fileExt = String(String(file.name || '').split('.').pop() || '').toLowerCase();
  if (!ALLOWED[fileExt]) fileExt = MIME_EXT[file.type] || fileExt;
  if (!ALLOWED[fileExt]) throw new Error('Format de fichier non autorise (JPG, PNG, WEBP, PDF, MP4 uniquement)');
  if (file.size > 60 * 1024 * 1024) throw new Error('Fichier trop volumineux (60 Mo maximum)');
  if (isPrivate) {
    const { data: sess } = await supabase.auth.getSession();
    const uid = sess?.session?.user?.id;
    if (!uid) throw new Error('Connexion requise pour envoyer ce document');
    const privatePath = `${uid}/${crypto.randomUUID()}.${fileExt}`;
    const { error: privateError } = await supabase.storage.from('private-uploads').upload(privatePath, file, { contentType: ALLOWED[fileExt] });
    if (privateError) throw privateError;
    return { file_url: `private:${privatePath}` };
  }
  const fileName = `${crypto.randomUUID()}.${fileExt}`;
  const { error } = await supabase.storage.from('uploads').upload(fileName, file, { contentType: ALLOWED[fileExt] });
  if (error) throw error;
  const { data } = supabase.storage.from('uploads').getPublicUrl(fileName);
  return { file_url: data.publicUrl };
};

// Envoi d'email reel via la fonction serverless Vercel (api/send-email.js -> Resend)
export const SendEmail = async ({ to, subject, body, attachments }) => {
  try {
    const { data: sess } = await supabase.auth.getSession();
    const headers = { 'Content-Type': 'application/json' };
    if (sess?.session?.access_token) headers.Authorization = `Bearer ${sess.session.access_token}`;
    const response = await fetch('/api/send-email', {
      method: 'POST',
      headers,
      body: JSON.stringify({ to, subject, body, attachments }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('SendEmail failed:', data);
      return { success: false, error: data };
    }

    return { success: true, id: data.id };
  } catch (error) {
    console.error('SendEmail error:', error);
    return { success: false, error: error.message };
  }
};

// Les integrations suivantes n'ont pas d'equivalent Supabase configure pour l'instant.
export const InvokeLLM = async () => {
  throw new Error('InvokeLLM n\'est pas encore disponible sur Supabase');
};

export const GenerateImage = async () => {
  throw new Error('GenerateImage n\'est pas encore disponible sur Supabase');
};

export const ExtractDataFromUploadedFile = async () => {
  throw new Error('ExtractDataFromUploadedFile n\'est pas encore disponible sur Supabase');
};

export const SendSMS = async () => {
  throw new Error('SendSMS n\'est pas disponible');
};

// Contrat signe -> PDF (jsPDF) en base64, pour l'envoi automatique aux deux parties.
const clean = (t) => String(t ?? "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/–|—/g, "-").replace(/ | /g, " ");

export async function buildContractPdfBase64({ contract, providerName, clientName }) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210, M = 15, maxW = W - 2 * M;
  let y = M;
  const ensure = (h) => { if (y + h > 285) { doc.addPage(); y = M; } };
  const line = (text, { size = 10, bold = false, gap = 5 } = {}) => {
    doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(size);
    for (const l of doc.splitTextToSize(clean(text), maxW)) { ensure(gap); doc.text(l, M, y); y += gap; }
  };
  line("CONTRAT POUR SERVICES", { size: 16, bold: true, gap: 8 });
  line(`Entre ${providerName} (Prestataire) et ${clientName} (Client)`, { size: 11, gap: 7 });
  line(`Contrat n° ${contract.contract_number || "N/A"}`, { bold: true });
  line(`Date de prestation : ${contract.delivery_date || "N/A"} - Lieu : ${contract.delivery_address || "N/A"}`);
  line(`Montant total : ${Math.round(Number(contract.contract_amount) || 0).toLocaleString("fr-FR")} FCFA`, { bold: true, gap: 7 });
  if (contract.payment_terms) line(contract.payment_terms, { gap: 6 });
  y += 3;
  line("Conditions du contrat (articles 1 a 10 et annexe)", { size: 12, bold: true, gap: 7 });
  for (const block of String(contract.cancellation_terms || "").split(/\n\n+/)) { line(block, { size: 9, gap: 4.4 }); y += 2; }
  y += 4; ensure(30);
  line("Signatures electroniques", { size: 12, bold: true, gap: 7 });
  const sig = (who, name, at) => at ? `${who} : ${name} - signe le ${new Date(at).toLocaleString("fr-FR")}` : `${who} : non signe`;
  line(sig("Prestataire", contract.provider_signature_name || providerName, contract.provider_signed_at));
  line(sig("Client", contract.client_signature_name || clientName, contract.client_signed_at));
  y += 4;
  line("Document genere par EventCrafter - valeur contractuelle selon les conditions d'utilisation.", { size: 8 });
  const dataUri = doc.output("datauristring");
  return dataUri.split(",")[1];
}

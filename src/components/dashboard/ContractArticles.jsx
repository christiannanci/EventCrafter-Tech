import React from "react";
import { buildContractArticles, ANNEX_NOTE } from "@/components/utils/contractClauses";

export default function ContractArticles({ contract, providerName, clientName }) {
  const { articles, annex } = buildContractArticles(contract, providerName, clientName);
  return (
    <div className="space-y-3 text-sm">
      {articles.map((a, i) => (
        <div key={i}>
          <p className="font-semibold text-stone-700">{a.title}</p>
          <p className="text-stone-600 text-xs whitespace-pre-line">{a.body}</p>
        </div>
      ))}
      {annex.length > 0 && (
        <div>
          <p className="font-semibold text-stone-700">Annexe — Grille d'évaluation (10 points)</p>
          <ul className="text-stone-600 text-xs space-y-1 mt-1">
            {annex.map((line) => <li key={line}>{line}</li>)}
          </ul>
          <p className="text-stone-500 text-xs mt-1">{ANNEX_NOTE}</p>
        </div>
      )}
    </div>
  );
}

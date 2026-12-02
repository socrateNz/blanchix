"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { api } from "@/lib/axios";
import { formatFCFA } from "@/lib/utils";
import Field, { inputClasses } from "@/components/ui/Field";
import Button from "@/components/ui/Button";

interface Article {
  id: string;
  nom: string;
  prixUnitaire: number;
  categorie?: string;
  actif: boolean;
  ordreAffichage: number;
}

const FORM_VIDE = { nom: "", prixUnitaire: "", categorie: "" };

const comparerNoms = (a: Article, b: Article) => a.nom.localeCompare(b.nom, "fr", { sensitivity: "base", numeric: true });

// Tri de l'affichage admin uniquement — le catalogue client, lui, est toujours alphabétique.
const TRIS = {
  "nom-asc": { label: "Nom (A → Z)", comparer: comparerNoms },
  "nom-desc": { label: "Nom (Z → A)", comparer: (a: Article, b: Article) => comparerNoms(b, a) },
  "prix-asc": { label: "Prix croissant", comparer: (a: Article, b: Article) => a.prixUnitaire - b.prixUnitaire || comparerNoms(a, b) },
  "prix-desc": { label: "Prix décroissant", comparer: (a: Article, b: Article) => b.prixUnitaire - a.prixUnitaire || comparerNoms(a, b) },
  categorie: {
    label: "Catégorie",
    comparer: (a: Article, b: Article) =>
      (a.categorie || "~").localeCompare(b.categorie || "~", "fr", { sensitivity: "base" }) || comparerNoms(a, b),
  },
  statut: { label: "Actifs d'abord", comparer: (a: Article, b: Article) => Number(b.actif) - Number(a.actif) || comparerNoms(a, b) },
} as const;
type Tri = keyof typeof TRIS;
const CLE_TRI = "blanchix-admin-tri-catalogue";

export default function AdminCataloguePage() {
  const queryClient = useQueryClient();
  const [nouveau, setNouveau] = useState(FORM_VIDE);
  const [editionId, setEditionId] = useState<string | null>(null);
  const [editionForm, setEditionForm] = useState(FORM_VIDE);
  const [tri, setTri] = useState<Tri>("nom-asc");

  // Dernier tri choisi, mémorisé sur cet appareil (confort uniquement : sans stockage, tri par nom).
  useEffect(() => {
    try {
      const memorise = localStorage.getItem(CLE_TRI);
      if (memorise && memorise in TRIS) Promise.resolve().then(() => setTri(memorise as Tri));
    } catch {
      // Stockage indisponible (navigation privée…) : tri par défaut.
    }
  }, []);

  function changerTri(valeur: Tri) {
    setTri(valeur);
    try {
      localStorage.setItem(CLE_TRI, valeur);
    } catch {
      // idem
    }
  }

  const { data: reglages } = useQuery({
    queryKey: ["admin-reglages"],
    queryFn: async () => {
      const { data } = await api.get<{ prixUniqueActif: boolean; prixUnique: number }>("/admin/settings");
      return data;
    },
  });

  const { data, isLoading } = useQuery({
    queryKey: ["admin-catalogue"],
    queryFn: async () => {
      const { data } = await api.get<Article[]>("/admin/catalog");
      return data;
    },
  });

  const invalider = () => queryClient.invalidateQueries({ queryKey: ["admin-catalogue"] });

  const creation = useMutation({
    mutationFn: async () => {
      await api.post("/admin/catalog", {
        nom: nouveau.nom,
        prixUnitaire: Number(nouveau.prixUnitaire),
        categorie: nouveau.categorie || undefined,
      });
    },
    onSuccess: () => {
      setNouveau(FORM_VIDE);
      invalider();
    },
  });

  const modification = useMutation({
    mutationFn: async (id: string) => {
      await api.patch(`/admin/catalog/${id}`, {
        nom: editionForm.nom,
        prixUnitaire: Number(editionForm.prixUnitaire),
        categorie: editionForm.categorie || undefined,
      });
    },
    onSuccess: () => {
      setEditionId(null);
      invalider();
    },
  });

  const bascule = useMutation({
    mutationFn: async ({ id, actif }: { id: string; actif: boolean }) => {
      await api.patch(`/admin/catalog/${id}`, { actif });
    },
    onSuccess: invalider,
  });

  const suppression = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/admin/catalog/${id}`);
    },
    onSuccess: invalider,
  });

  function demarrerEdition(a: Article) {
    setEditionId(a.id);
    setEditionForm({
      nom: a.nom,
      prixUnitaire: String(a.prixUnitaire),
      categorie: a.categorie ?? "",
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-2xl font-bold text-marine">Catalogue</h1>

      <form
        className="flex flex-wrap items-end gap-3 rounded-2xl border border-marine/12 bg-white p-4 shadow-sm"
        onSubmit={(e) => {
          e.preventDefault();
          creation.mutate();
        }}
      >
        <Field label="Nom">
          <input
            className={`${inputClasses} w-40`}
            value={nouveau.nom}
            onChange={(e) => setNouveau({ ...nouveau, nom: e.target.value })}
            required
          />
        </Field>
        <Field label="Prix (FCFA)">
          <input
            className={`${inputClasses} w-32`}
            type="number"
            min={0}
            value={nouveau.prixUnitaire}
            onChange={(e) => setNouveau({ ...nouveau, prixUnitaire: e.target.value })}
            required
          />
        </Field>
        <Field label="Catégorie" optional>
          <input
            className={`${inputClasses} w-36`}
            value={nouveau.categorie}
            onChange={(e) => setNouveau({ ...nouveau, categorie: e.target.value })}
          />
        </Field>
        <Button type="submit" disabled={creation.isPending}>
          Ajouter
        </Button>
        {creation.isError && (
          <p className="w-full font-body text-sm text-alerte">
            {isAxiosError(creation.error) && creation.error.response?.data?.error
              ? JSON.stringify(creation.error.response.data.error)
              : "Impossible d'ajouter l'article."}
          </p>
        )}
      </form>

      {reglages?.prixUniqueActif && (
        <p className="rounded-xl border border-attente/40 bg-attente/10 px-4 py-3 font-body text-sm text-marine">
          <strong>Prix unique actif :</strong> tous les articles sont actuellement vendus{" "}
          {formatFCFA(reglages.prixUnique)} la pièce. Les prix ci-dessous sont conservés et reviendront à la
          désactivation (
          <Link href="/admin/reglages" className="font-semibold text-bleu hover:underline">
            Réglages
          </Link>
          ).
        </p>
      )}

      {isLoading && <p className="font-body text-sm text-ardoise">Chargement…</p>}

      {data && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-body text-sm text-ardoise">
            {data.length} article{data.length > 1 ? "s" : ""} · {data.filter((a) => a.actif).length} actif
            {data.filter((a) => a.actif).length > 1 ? "s" : ""} · affichés côté client par ordre alphabétique
          </p>
          <label className="flex items-center gap-2 whitespace-nowrap font-body text-sm text-ardoise">
            Trier par
            <select
              className={`${inputClasses} w-auto`}
              value={tri}
              onChange={(e) => changerTri(e.target.value as Tri)}
            >
              {(Object.keys(TRIS) as Tri[]).map((t) => (
                <option key={t} value={t}>
                  {TRIS[t].label}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {data && (
        <div className="overflow-x-auto rounded-2xl border border-marine/12 bg-white shadow-sm">
          <table className="w-full font-body text-sm">
            <thead className="border-b border-ardoise/10 text-left text-xs font-semibold text-ardoise">
              <tr>
                <th className="px-4 py-3">Nom</th>
                <th className="px-4 py-3">Catégorie</th>
                <th className="px-4 py-3 text-right">Prix</th>
                <th className="px-4 py-3">Statut</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {[...data].sort(TRIS[tri].comparer).map((a) =>
                editionId === a.id ? (
                  <tr key={a.id} className="border-b border-ardoise/5 bg-brume/50">
                    <td className="px-4 py-2">
                      <input
                        className={inputClasses}
                        value={editionForm.nom}
                        onChange={(e) => setEditionForm({ ...editionForm, nom: e.target.value })}
                      />
                    </td>
                    <td className="px-4 py-2">
                      <input
                        className={inputClasses}
                        value={editionForm.categorie}
                        onChange={(e) => setEditionForm({ ...editionForm, categorie: e.target.value })}
                      />
                    </td>
                    <td className="px-4 py-2">
                      <input
                        className={`${inputClasses} text-right`}
                        type="number"
                        min={0}
                        value={editionForm.prixUnitaire}
                        onChange={(e) => setEditionForm({ ...editionForm, prixUnitaire: e.target.value })}
                      />
                    </td>
                    <td className="px-4 py-2" colSpan={2}>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          onClick={() => modification.mutate(a.id)}
                          disabled={modification.isPending}
                        >
                          Enregistrer
                        </Button>
                        <Button type="button" variant="ghost" onClick={() => setEditionId(null)}>
                          Annuler
                        </Button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  <tr key={a.id} className="border-b border-ardoise/5 last:border-0 hover:bg-brume">
                    <td className="px-4 py-3 text-encre">{a.nom}</td>
                    <td className="px-4 py-3 text-ardoise">{a.categorie || "—"}</td>
                    <td className="px-4 py-3 text-right font-mono">{formatFCFA(a.prixUnitaire)}</td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => bascule.mutate({ id: a.id, actif: !a.actif })}
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          a.actif ? "bg-succes/15 text-succes" : "bg-ardoise/10 text-ardoise"
                        }`}
                      >
                        {a.actif ? "Actif" : "Inactif"}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-3">
                        <button
                          type="button"
                          onClick={() => demarrerEdition(a)}
                          className="font-body text-xs font-semibold text-bleu hover:underline"
                        >
                          Modifier
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Supprimer « ${a.nom} » du catalogue ?`)) suppression.mutate(a.id);
                          }}
                          className="font-body text-xs font-semibold text-alerte hover:underline"
                        >
                          Supprimer
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

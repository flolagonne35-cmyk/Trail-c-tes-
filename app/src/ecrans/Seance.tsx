// Programme → Séance : on écrit la séance du coach (« 8 × 400 m à 10 % », « 6 × 2 min à 8 % r 1'30 »)
// et l'appli dit ce qu'elle travaille et comment la courir, puis propose les trois endroits les plus
// proches qui collent, avec départ, arrivée, échauffement, durée totale, export GPX et minuteur.

import { useMemo, useState } from "react";

import type { Modele } from "../calcul/allure.ts";
import { Pressable, Text, TextInput, View } from "react-native";

import { kmLisibles, type Cote, type CoteProche, type Filtres, type Sens } from "../calcul/cotes.ts";
import type { Position } from "../calcul/geo.ts";
import { ecrireGpx } from "../calcul/gpx.ts";
import { allureMinetti, chercherSeance, EXEMPLES_SEANCES, lireSeance, longueurAMonAllure, natureSeance, pointA, type Proposition, type Seance } from "../calcul/seances.ts";
import { dureeLisible } from "../calcul/trajets.ts";
import { centreDe, zoomAjuste } from "../calcul/tuiles.ts";
import { Carte, couleurPente } from "../composants/Carte.tsx";
import { nombre, Puce, Segments } from "../composants/communs.tsx";
import { Minuteur } from "../composants/Minuteur.tsx";
import { partagerFichier } from "../fichiers.ts";
import { C, S } from "../theme.ts";

function tracePortion(p: Proposition): Position[] {
  const pts: Position[] = [];
  for (let s = p.debutM; s < p.finM; s += 20) pts.push(pointA(p.cote, s));
  pts.push(p.arrivee);
  return pts;
}

function exporterSeance(p: Proposition, reps: number) {
  const nom = `${reps} × ${nombre(p.finM - p.debutM)} m à ${p.sens === "descente" ? "−" : ""}${nombre(p.pente, 1)} %`;
  return partagerFichier(`seance-${p.cote.id}.gpx`, ecrireGpx(nom, tracePortion(p)));
}

function CarteProposition({ p, rang, reps, allurePlat, onOuvrir }: { p: Proposition; rang: number; reps: number; allurePlat: number; onOuvrir: () => void }) {
  const trace = tracePortion(p);
  const descente = p.sens === "descente";
  return (
    <View style={[S.carte, { gap: 10 }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: rang === 1 ? C.encre : C.sable,
                       alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontWeight: "800", color: rang === 1 ? C.fond : C.encre }}>{rang}</Text>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={S.fort}>{nombre(p.finM - p.debutM)} m à {descente ? "−" : ""}{nombre(p.pente, 1)} %</Text>
          <Text style={S.petit} numberOfLines={1}>{p.cote.adresse || p.cote.nom || p.cote.type_voie} · à {kmLisibles(p.distance_m)}</Text>
        </View>
      </View>
      {(p.ecartPente > 1.5 || p.courte) && (
        <Text style={{ fontSize: 12, color: C.monteeFonce, fontWeight: "600" }}>
          {p.courte ? `Côte un peu courte (${nombre(p.cote.longueur_m)} m). ` : ""}
          {p.ecartPente > 1.5 ? `Pente la plus proche trouvée, à ${nombre(p.ecartPente, 1)} point${p.ecartPente >= 2 ? "s" : ""} de la cible.` : ""}
        </Text>
      )}
      <Carte hauteur={170} cle={`seance-${p.cote.id}-${p.debutM}`} centre={centreDe(trace)} zoom={zoomAjuste(trace, 340, 170, 13, 17)}
             traces={[{ id: p.cote.id, points: trace, couleur: couleurPente(p.pente), epaisseur: 6 }]}
             marqueurs={[
               { id: "d", position: p.depart, texte: "D", couleur: C.descente, label: "Départ de la répétition" },
               { id: "a", position: p.arrivee, texte: "A", couleur: C.marqueur, label: "Fin de la répétition" },
             ]} />
      <Text style={[S.petit, { color: C.encre }]}>
        Départ {p.debutM > 0 ? `à ${nombre(p.debutM)} m du ${descente ? "sommet" : "pied"}` : `au ${descente ? "sommet" : "pied"}`} ·
        {" "}{descente ? "−" : "+"}{nombre(p.dplusM)} m par répétition · {reps} × ≈ {dureeLisible(p.minutesEffort)} d'effort
      </Text>
      <Text style={S.petit}>
        Répétitions ≈ {dureeLisible(p.minutesTotal)} avec les récupérations · {descente ? "D−" : "D+"} total {nombre(reps * p.dplusM)} m
      </Text>
      <Text style={[S.petit, { color: C.encre }]}>
        {p.distance_m <= 4000
          ? `Échauffement : rejoins-la en footing (${kmLisibles(p.distance_m)}, ≈ ${dureeLisible(p.distance_m / 1000 * allurePlat)})${p.distance_m / 1000 * allurePlat < 15 ? " et complète jusqu'à 15 min" : ""}, puis 3 lignes droites. `
          : "Échauffement : 15 à 20 min de footing sur place, puis 3 lignes droites. "}
        Séance complète ≈ {dureeLisible(Math.max(15, p.distance_m <= 4000 ? p.distance_m / 1000 * allurePlat : 18) + p.minutesTotal + 10)} avec 10 min de retour au calme.
      </Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Pressable onPress={onOuvrir} accessibilityRole="button" style={[S.boutonClair, { flex: 1 }]}>
          <Text style={S.boutonClairTexte}>Voir {descente ? "la descente" : "la côte"}</Text>
        </Pressable>
        <Pressable onPress={() => exporterSeance(p, reps)} accessibilityRole="button" style={[S.bouton, { flex: 1 }]}>
          <Text style={S.boutonTexte}>GPX montre</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** « 6 × 2 min à 8 % » ou « 8 × 400 m à 10 % », avec la récupération du coach. */
function titreSeance(s: Seance, sens: "montee" | "descente"): string {
  const corps = s.dureeS ? (s.dureeS >= 60 ? `${Math.floor(s.dureeS / 60)} min${s.dureeS % 60 ? ` ${s.dureeS % 60}` : ""}` : `${s.dureeS} s`) : `${nombre(s.longueurM)} m`;
  const pente = s.pente !== null ? `à ${sens === "descente" ? "−" : ""}${nombre(s.pente, 1)} %` : "le plus raide possible";
  return `${s.repetitions} × ${corps} ${pente}${s.recupS ? `, récup ${s.recupS >= 60 ? `${Math.floor(s.recupS / 60)} min${s.recupS % 60 ? ` ${s.recupS % 60}` : ""}` : `${s.recupS} s`}` : ""}`;
}

export function VueSeance({ toutes, position, filtres, allurePlat, modele, onChoisir, texteInitial }: {
  toutes: Cote[]; position: Position; filtres: Filtres; allurePlat: number; modele?: Modele | null; onChoisir: (c: CoteProche, rang: number) => void;
  texteInitial?: string;
}) {
  const [texte, setTexte] = useState(texteInitial ?? "8 × 400 m à 10 %");
  const [sens, setSens] = useState<Sens>("montee");
  // ton allure selon la pente : mesurée sur tes sorties GPX, sinon estimée (Minetti) depuis l'allure du plat
  const allure = useMemo(() => modele ? modele.secondesParMetre : allureMinetti(allurePlat), [modele, allurePlat]);
  const allurePlatPerso = modele ? (modele.secondesParMetre(0) * 1000) / 60 : allurePlat;
  const lue = lireSeance(texte);
  const seance = lue && longueurAMonAllure(lue, allure);
  const propositions = useMemo(
    () => (seance ? chercherSeance(toutes, position, seance, sens, filtres, allurePlatPerso, 3, 1.5, allure) : []),
    [toutes, position, seance?.repetitions, seance?.longueurM, seance?.pente, seance?.dureeS, seance?.recupS, sens, filtres, allure], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const dureeRep = seance ? (seance.dureeS ?? (propositions[0]?.minutesEffort ?? seance.longueurM * allure(seance.pente ?? 8) * 0.85 / 60) * 60) : 0;
  const nature = seance ? natureSeance(dureeRep, sens) : null;
  // minuteur : la récupération du coach, sinon le temps estimé pour redescendre en trottinant (au quart de minute)
  const recupMinuteur = seance?.recupS ?? (seance ? Math.max(30, Math.round((seance.longueurM * allure(0) * 1.3) / 15) * 15) : 90);
  return (
    <View style={{ marginTop: 14, gap: 10 }}>
      <Text style={S.petit}>Écris la séance de ton coach : nombre de répétitions, longueur ou durée, pente visée, et la récup si elle est donnée.</Text>
      <TextInput value={texte} onChangeText={setTexte} placeholder="ex. 8 × 400 m à 10 %, 6 × 2 min à 8 % r 1'30" accessibilityLabel="Séance"
                 autoCorrect={false}
                 style={{ backgroundColor: C.blanc, borderRadius: 14, paddingHorizontal: 14, minHeight: 52, fontSize: 18,
                          fontWeight: "700", color: C.encre, borderWidth: 2, borderColor: seance ? C.encre : C.montee }} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {EXEMPLES_SEANCES.map((e) => <Puce key={e} texte={e} actif={e === texte} onPress={() => setTexte(e)} />)}
      </View>
      <Segments options={[["montee", "En montée"], ["descente", "En descente"]]} valeur={sens} onChange={setSens} />
      {!seance ? (
        <Text style={{ color: C.monteeFonce, fontWeight: "600" }}>
          Format attendu : « 8 × 400 m à 10 % », « 6 × 2 min à 8 % », « 10 × 30 s » (sans pente : la plus raide), et si tu veux la récup : « r 1'30 ».
        </Text>
      ) : (
        <>
          <Text style={S.fort}>
            {titreSeance(seance, sens)} :
            {" "}{propositions.length ? `${propositions.length} endroit${propositions.length > 1 ? "s" : ""}` : "aucun endroit assez long"}
          </Text>
          {seance.dureeS && (
            <Text style={S.petit}>
              ≈ {nombre(seance.longueurM)} m par répétition à ton allure d'effort{modele ? " (mesurée sur tes sorties GPX)" : " (estimée : ajoute des sorties GPX pour qu'elle soit la tienne)"}.
            </Text>
          )}
          {nature && (
            <View style={[S.carte, { gap: 6, marginTop: 0 }]} accessibilityLabel={`Ce que travaille la séance : ${nature.nom}`}>
              <Text style={S.fort}>{nature.nom}</Text>
              <Text style={S.petit}><Text style={{ fontWeight: "700", color: C.encre }}>Pourquoi : </Text>{nature.but}</Text>
              <Text style={S.petit}><Text style={{ fontWeight: "700", color: C.encre }}>Intensité : </Text>{nature.intensite}</Text>
              <Text style={S.petit}><Text style={{ fontWeight: "700", color: C.encre }}>Récupération : </Text>{seance.recupS ? `celle de ton coach (${titreSeance(seance, sens).split("récup ")[1]}) : redescends en trottinant ou en marchant pendant ce temps.` : nature.recup}</Text>
            </View>
          )}
        </>
      )}
      {seance && propositions.map((p, i) => (
        <CarteProposition key={`${p.cote.id}-${p.debutM}`} p={p} rang={i + 1} reps={seance.repetitions} allurePlat={allurePlatPerso}
                          onOuvrir={() => onChoisir({ ...p.cote, distance_m: p.distance_m }, i + 1)} />
      ))}
      <Text style={S.petit}>
        On cherche dans chaque {sens === "descente" ? "descente" : "côte"} la portion de la bonne longueur dont la pente est la plus
        proche de la cible (± 1,5 point), puis la plus proche de toi. Les filtres de voie, de sol et de trafic de la recherche d'Explorer s'appliquent.
        Repères : Barnes et al. 2013 (côtes et économie de course), Ferley et al. 2013 (répétitions en pente).
      </Text>
      <Minuteur key={`${seance?.repetitions ?? 8}-${recupMinuteur}`} repetitionsInitiales={seance?.repetitions ?? 8} recupInitiale={recupMinuteur} />
    </View>
  );
}

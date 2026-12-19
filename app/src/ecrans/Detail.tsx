// Écran « Détail d'une côte » : chiffres, profil, pente tous les 50 m, itinéraire et export GPX.

import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

import { dureeMontee, kmLisibles, murDe, NOMS_TRAFIC, type CoteProche } from "../calcul/cotes.ts";
import type { Position } from "../calcul/geo.ts";
import { adresseDe, itineraire } from "../calcul/geoservices.ts";
import { ecrireGpx } from "../calcul/gpx.ts";
import { dureeLisible, NOMS_MODES, tempsTrajets, type TempsTrajet } from "../calcul/trajets.ts";
import { coutMinetti } from "../calcul/nutrition.ts";
import { BAREME, pointsRepetition, vitesseAscensionnelle, type PassageDate } from "../calcul/points.ts";
import { Ajusteur, EnTete, nombre, Tuiles } from "../composants/communs.tsx";
import { BarresPentes, ProfilCote } from "../composants/graphiques.tsx";
import { Carte, couleurPente } from "../composants/Carte.tsx";
import { centreDe, zoomAjuste } from "../calcul/tuiles.ts";
import { YAller } from "../composants/YAller.tsx";
import { partagerFichier } from "../fichiers.ts";
import { C, S } from "../theme.ts";

const SEUIL_RAIDE = 12;


function MesPassages({ passages, dplus }: { passages: PassageDate[]; dplus: number }) {
  const chrono = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const avecTemps = passages.filter((p) => p.temps_s);
  const record = avecTemps.length ? Math.min(...avecTemps.map((p) => p.temps_s!)) : null;
  return (
    <View style={[S.carte, { marginTop: 10, gap: 8 }]}>
      <Text style={[S.surtitre, { fontSize: 12 }]}>Mes passages</Text>
      {passages.length === 0 ? (
        <Text style={S.petit}>
          Importe le GPX d'une sortie où tu montes cette côte (Mon monde → Mon coureur → Ajouter une sortie) : chaque montée est chronométrée
          du pied au sommet, avec ta fréquence cardiaque si ta montre l'enregistre. Tu pourras comparer tes passages mois après mois.
        </Text>
      ) : (
        <>
          {record !== null && (
            <Text style={S.fort}>Record : {chrono(record)} · {nombre(vitesseAscensionnelle(dplus, record))} m/h</Text>
          )}
          {passages.slice(0, 12).map((p, i) => (
            <View key={`${p.activite}-${i}`} style={{ flexDirection: "row", gap: 8, paddingVertical: 4, borderTopWidth: i ? 1 : 0, borderTopColor: C.aire }}>
              <Text style={[S.petit, { width: 86, color: C.encre }]}>{new Date(p.date).toLocaleDateString("fr-FR")}</Text>
              <Text style={[S.fort, { width: 56, color: p.temps_s === record ? C.montee : C.encre }]}>{p.temps_s ? chrono(p.temps_s) : "—"}</Text>
              <Text style={[S.petit, { flex: 1, color: C.encre }]}>
                {p.temps_s ? `${nombre(vitesseAscensionnelle(dplus, p.temps_s))} m/h` : ""}{p.fc ? ` · ${p.fc} bpm` : ""}
              </Text>
            </View>
          ))}
          <Text style={S.petit}>Vitesse ascensionnelle : mètres de dénivelé gagnés par heure, pour comparer des côtes différentes.</Text>
        </>
      )}
    </View>
  );
}

export function EcranDetail({ cote, rang, allurePlat, depart, nomDepart, retour, passages = [] }: {
  cote: CoteProche; rang: number; allurePlat: number; depart: Position; nomDepart: string; retour: () => void;
  passages?: PassageDate[];
}) {
  const pied = { lat: cote.lat, lon: cote.lon };
  const trace = cote.geometrie.length ? cote.geometrie.map(([lon, lat]) => ({ lat, lon })) : [pied];
  const sommet = trace[trace.length - 1];
  const [adresse, setAdresse] = useState<string | null | undefined>(cote.adresse || undefined);
  const [adresseFin, setAdresseFin] = useState<string | null | undefined>(undefined);
  const z = cote.profil.z;
  const [trajets, setTrajets] = useState<TempsTrajet[]>(() => tempsTrajets(depart, pied, allurePlat));
  const [calcul, setCalcul] = useState(true);
  useEffect(() => {
    let actif = true;
    if (!cote.adresse) adresseDe(pied).then((a) => actif && setAdresse(a));
    adresseDe(sommet).then((a) => actif && setAdresseFin(a));
    Promise.all([itineraire(depart, pied, "car"), itineraire(depart, pied, "pedestrian")])
      .then(([voiture, pieton]) => { if (actif) setTrajets(tempsTrajets(depart, pied, allurePlat, voiture, pieton)); })
      .finally(() => actif && setCalcul(false));
    return () => { actif = false; };
  }, [cote.id, depart.lat, depart.lon]); // eslint-disable-line react-hooks/exhaustive-deps

  const descente = cote.sens === "descente";
  const signe = descente ? "−" : "";
  // en descente, le coût de Minetti est pris sur la pente négative
  const minutes = dureeMontee(cote, allurePlat, descente ? (i) => coutMinetti(-i) : coutMinetti);
  // séance de répétitions : environ 1,5 km de montées au total, retour en trottinant
  const [reps, setReps] = useState(Math.min(15, Math.max(4, Math.round(1500 / Math.max(cote.longueur_m, 100)))));
  const dureeSeance = reps * (minutes + (cote.longueur_m / 1000) * allurePlat * 1.3);
  const pointsSeance = Math.round(reps * pointsRepetition(cote) + (2 * reps * cote.longueur_m / 1000) * BAREME.parKm
                                  + (reps * cote.dplus_m / 10) * BAREME.parDplus10m);
  const exporter = () => {
    const z = cote.profil.z;
    const n = cote.geometrie.length;
    const gpx = ecrireGpx(`${descente ? "Descente" : "Côte"} ${nombre(cote.longueur_m)} m à ${signe}${nombre(cote.pente_moy_pct, 1)} %${cote.nom ? ` — ${cote.nom}` : ""}`,
      cote.geometrie.map(([lon, lat], i) => ({ lat, lon, ele: z.length ? z[Math.round((i / Math.max(n - 1, 1)) * (z.length - 1))] : undefined })));
    return partagerFichier(`cote-${cote.id}.gpx`, gpx);
  };
  return (
    <ScrollView style={S.ecran} contentContainerStyle={S.contenu}>
      <EnTete retour={retour} surtitre={`${descente ? "Descente" : "Côte"} n°${rang} · à ${kmLisibles(cote.distance_m)}`}
              titre={`${nombre(Math.round(cote.longueur_m / 10) * 10)} m à ${signe}${nombre(cote.pente_moy_pct, 1)} %`}
              sousTitre={[cote.nom, cote.revetement, cote.technicite, "altitudes IGN au mètre"].filter(Boolean).join(" · ")} />
      {cote.trafic ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10, padding: 10, borderRadius: 12,
                       backgroundColor: cote.trafic === "passant" ? C.monteeClair : cote.trafic === "modéré" ? C.descenteClair : C.platClair }}>
          <Text style={{ fontSize: 14, fontWeight: "700", color: cote.trafic === "passant" ? C.monteeFonce : C.encre }}>
            {cote.trafic === "passant" ? "⚠ " : ""}{NOMS_TRAFIC[cote.trafic]}
          </Text>
          <Text style={[S.petit, { flex: 1 }]}>
            {cote.trafic === "passant" ? "Grand axe ou route rapide : gilet visible, bas-côté, à éviter de nuit."
              : cote.trafic === "modéré" ? "Route de quartier ou départementale calme : reste visible."
              : "Chemin, sentier, voie verte ou petite rue."}
          </Text>
        </View>
      ) : null}
      {/* la pente max ne s'affiche que si c'est un vrai « mur » : sinon elle doublonne la pente moyenne */}
      <Tuiles valeurs={[[descente ? "D−" : "D+", `${nombre(cote.dplus_m)} m`],
                        ...(murDe(cote) ? [["Mur sur 50 m", `${signe}${murDe(cote)} %`] as [string, string]] : []),
                        ["Rythme*", `≈ ${nombre(Math.max(1, Math.round(minutes)))} min`]]} />

      <View style={{ marginTop: 14 }}>
        <Carte hauteur={240} cle={`cote-${cote.id}`} centre={centreDe(trace)} zoom={zoomAjuste(trace, 360, 240, 12, 17)}
               position={depart} traces={[{ id: cote.id, points: trace, couleur: couleurPente(cote.pente_moy_pct), epaisseur: 6 }]}
               marqueurs={[
                 { id: "d", position: trace[0], texte: "D", couleur: C.descente, label: descente ? "Départ, en haut" : "Départ, pied de la côte" },
                 { id: "a", position: trace[trace.length - 1], texte: "A", couleur: C.marqueur, label: descente ? "Arrivée, en bas" : "Arrivée, sommet" },
               ]} />
      </View>

      {/* retour du 24/11 : « j'ai du mal à savoir où je dois me rendre » : départ et arrivée, chacun avec
          sa rue, son altitude et ses coordonnées, et la lettre de la carte */}
      <View style={[S.carte, { gap: 12 }]}>
        {[["D", C.descente, descente ? "Départ, en haut" : "Départ, au pied", adresse, trace[0], z[0]],
          ["A", C.marqueur, descente ? "Arrivée, en bas" : "Arrivée, au sommet", adresseFin, sommet, z[z.length - 1]]].map(([lettre, couleur, titre, adr, p, alt]) => (
          <View key={lettre as string} style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
            <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: couleur as string, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ color: C.pur, fontWeight: "900" }}>{lettre as string}</Text>
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text style={[S.surtitre, { fontSize: 12 }]}>{titre as string}{typeof alt === "number" ? ` · ${nombre(Math.round(alt))} m d'altitude` : ""}</Text>
              <Text style={S.fort} selectable>{adr === undefined ? "Recherche de l'adresse…" : (adr as string | null) ?? "Adresse introuvable"}</Text>
              <Text style={S.petit} selectable>GPS : {(p as { lat: number }).lat.toFixed(5)}, {(p as { lon: number }).lon.toFixed(5)}</Text>
            </View>
          </View>
        ))}
        <YAller destination={pied} libelle={descente ? "Aller au départ (en haut)" : "Aller au pied de la côte"} />
        <Text style={[S.surtitre, { fontSize: 12, marginTop: 8 }]}>Pour y aller depuis {nomDepart}</Text>
        {trajets.map((t) => (
          <View key={t.mode} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 }}>
            <Text style={S.fort}>{NOMS_MODES[t.mode][0].toUpperCase() + NOMS_MODES[t.mode].slice(1)}</Text>
            <Text style={S.fort}>{t.estime ? "≈ " : ""}{dureeLisible(t.minutes)}
              <Text style={S.petit}> · {kmLisibles(t.distance_m)}</Text></Text>
          </View>
        ))}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          {calcul && <ActivityIndicator size="small" color={C.gris} />}
          <Text style={S.petit}>
            {calcul ? "Calcul des itinéraires IGN…" : trajets.some((t) => t.mode !== "velo" && !t.estime)
              ? `Itinéraires IGN ; en courant à ${Math.floor(allurePlat)}:${String(Math.round((allurePlat % 1) * 60)).padStart(2, "0")} /km ; vélo estimé à 16 km/h.`
              : "Itinéraires indisponibles : temps estimés (≈) d'après la distance."}
          </Text>
        </View>
      </View>

      <View style={S.carte}>
        <Text style={[S.surtitre, { fontSize: 12, paddingBottom: 6 }]}>Profil</Text>
        <ProfilCote cote={cote} seuilRaide={SEUIL_RAIDE} />
        <View style={{ flexDirection: "row", gap: 14, marginTop: 4, flexWrap: "wrap" }}>
          {[[C.montee, `Pente ≤ ${SEUIL_RAIDE} %`], [C.monteeFonce, `Pente > ${SEUIL_RAIDE} %`]].map(([couleur, texte]) => (
            <View key={texte} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <View style={{ width: 14, height: 4, borderRadius: 2, backgroundColor: couleur }} />
              <Text style={S.petit}>{texte}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={[S.carte, { marginTop: 10 }]}>
        <Text style={[S.surtitre, { fontSize: 12, paddingBottom: 6 }]}>Pente tous les 50 m</Text>
        <BarresPentes pentes={cote.pentes_50m} longueur={cote.longueur_m} seuilRaide={SEUIL_RAIDE} />
      </View>

      {!descente && <MesPassages passages={passages} dplus={cote.dplus_m} />}

      <View style={[S.carte, { marginTop: 10, gap: 8 }]}>
        <Text style={[S.surtitre, { fontSize: 12 }]}>{descente ? "Séance de descentes" : "Séance de côtes"}</Text>
        <Ajusteur etiquette="Répétitions" valeur={reps} unite="×" pas={1} min={1} max={30} onChange={setReps} />
        <Text style={S.petit}>{descente ? "Descente rapide en relâchant, remontée en marchant ou trottinant." : "Montée à allure soutenue, retour en trottinant."} ≈ {nombre(Math.round(dureeSeance))} min,
          +{nombre(Math.round(reps * cote.dplus_m))} m de D+, ≈ {nombre(pointsSeance)} points avec le GPX de la séance
          (sans l'échauffement).</Text>
      </View>

      <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
        <Pressable onPress={exporter} accessibilityRole="button" style={[S.boutonClair, { flex: 1 }]}>
          <Text style={S.boutonClairTexte}>Export GPX</Text>
        </Pressable>
      </View>
      <Text style={[S.petit, { marginTop: 8 }]}>
        * Pour une allure de {Math.floor(allurePlat)}:{String(Math.round((allurePlat % 1) * 60)).padStart(2, "0")} /km sur
        le plat, corrigée par le coût énergétique de la pente. Le GPX s'importe dans l'application de la montre
        (Garmin Connect, Coros, Suunto…).
      </Text>
    </ScrollView>
  );
}

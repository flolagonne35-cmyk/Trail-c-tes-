// « Courses à venir » : les courses à pied près de chez moi, d'après les données ouvertes des offices
// de tourisme (DATAtourisme) et des agendas publics (OpenAgenda), en Licence Ouverte. Filtres
// (distance de chez moi, période, trail ou route, format), tri, puis : site officiel, ajout à mes
// courses, ou préparation directe (plan d'entraînement) sur le format choisi.

import { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";

import {
  coursesAVenir, departementDe, dplusDuFormat, FILTRES_AGENDA, grouperCourses, nomZone, prochainsMois, RAYON_VILLE_KM,
  type CourseAVenir, type CourseProche, type FiltresAgenda, type Zone,
} from "../calcul/agenda.ts";
import { departementPres, indexCommunes } from "../calcul/communes.ts";
import { REGIONS, regionDe } from "../calcul/regions.ts";
import { centreDe, zoomAjuste } from "../calcul/tuiles.ts";
import { Carte } from "../composants/Carte.tsx";
import type { CourseInscrite } from "../calcul/calendrier.ts";
import type { CourseCible } from "../calcul/plan.ts";
import { BarreDepart, type Localisation, type PointDepart } from "../composants/BarreDepart.tsx";
import { Icone, Segments } from "../composants/communs.tsx";
import { indiceDe, Plage } from "../composants/Plage.tsx";
import { C, RUBRIQUES, S } from "../theme.ts";
import agendaBrut from "../../assets/data/courses.json";
import { champ, ChoixDepartement, jour, LigneCourse } from "./FicheCourse.tsx";
import { VueVoyage } from "./Voyage.tsx";

export const AGENDA = (agendaBrut as { courses: CourseAVenir[]; date_utc: string }).courses;
const MAJ = new Date((agendaBrut as { date_utc: string }).date_utc).toLocaleDateString("fr-FR");

const ECH_RAYON = [5, 10, 15, 20, 30, 40, 50, 75, 100, 150, 200, 300, Infinity];
const ECH_KM = [0, 4, 5, 6, 8, 9, 10, 12, 15, 20, 21, 25, 30, 40, 42, 50, 60, 80, 100, 120, 160, Infinity];
const PAR_PAGE = 30;

// département de chaque course (code postal, sinon commune la plus proche), calculé une fois
const DEPS = new Map<string, string>();
function depDe(c: CourseAVenir): string {
  let d = DEPS.get(c.id);
  if (d === undefined) {
    d = departementDe(c, (p) => departementPres(indexCommunes(), p));
    DEPS.set(c.id, d);
  }
  return d;
}

const CARTE_MAX = 40;
const couleurType = (c: CourseAVenir) => (c.type === "trail" ? C.montee : C.plat);

export function EcranAgenda({ depart, localisation, onRecherche, onLocaliser, mesCourses, setMesCourses, onPreparer }: {
  depart: PointDepart; localisation: Localisation; onRecherche: () => void; onLocaliser: () => void;
  mesCourses: CourseInscrite[]; setMesCourses: (c: CourseInscrite[]) => void;
  onPreparer: (cible: CourseCible | null, nom: string) => void;
}) {
  const [f, setF] = useState<FiltresAgenda>({ ...FILTRES_AGENDA, rayonKm: 30, moisMax: 12 });
  const [zone, setZone] = useState<Zone>({ mode: "autour" });
  const [vue, setVue] = useState<"liste" | "carte">("liste");
  const [filtresOuverts, setFiltresOuverts] = useState(false);
  const [pages, setPages] = useState<Record<string, number>>({});
  const [choisie, setChoisie] = useState<string | null>(null);
  const [voyage, setVoyage] = useState<CourseProche | null>(null);
  const maj = (g: Partial<FiltresAgenda>) => { setF({ ...f, ...g }); setPages({}); setChoisie(null); };
  const changerZone = (z: Zone) => { setZone(z); setPages({}); setChoisie(null); };

  // département du lieu : celui de la ville choisie (« 35000 · département 35 »), sinon la commune la plus proche
  const depLieu = useMemo(() => depart.detail.match(/département (\w+)/)?.[1] ?? departementPres(indexCommunes(), depart.position),
                          [depart]);
  const lieu = { position: depart.position, nom: depart.nom, dep: depLieu };
  const groupes = useMemo(() => grouperCourses(AGENDA, zone, lieu, f, depDe), [zone, depart, depLieu, f]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = groupes.reduce((n, g) => n + g.courses.length, 0);
  // nombre de courses par région avec les filtres actuels, pour le choix de la région
  const parRegion = useMemo(() => {
    const n: Record<string, number> = {};
    for (const c of coursesAVenir(AGENDA, depart.position, { ...f, rayonKm: Infinity })) {
      const r = regionDe(depDe(c));
      n[r] = (n[r] ?? 0) + 1;
    }
    return n;
  }, [f, depart.position]);
  const numeros = new Map(groupes.flatMap((g) => g.courses).map((c, i) => [c.id, i + 1]));

  const bR = indiceDe(ECH_RAYON, f.rayonKm, ECH_RAYON.length - 1);
  const bMin = indiceDe(ECH_KM, f.kmMin, 0);
  const bMax = indiceDe(ECH_KM, f.kmMax, ECH_KM.length - 1);
  const km = (v: number) => (Number.isFinite(v) ? `${v} km` : "160 km et +");
  const resumeFormat = bMin === 0 && bMax === ECH_KM.length - 1 ? "tous formats" : bMin === 0 ? `≤ ${ECH_KM[bMax]} km` : bMax === ECH_KM.length - 1 ? `≥ ${ECH_KM[bMin]} km` : `${ECH_KM[bMin]} à ${ECH_KM[bMax]} km`;
  const resumeFiltres = [f.type === "toutes" ? "trail et route" : f.type, f.moisMax === 12 ? "1 an" : `${f.moisMax} mois`, resumeFormat,
                         { date: "par date", distance: "par proximité", longueur: "plus longues d'abord" }[f.tri], f.texte ? `« ${f.texte} »` : ""]
    .filter(Boolean).join(" · ");
  const nbFiltres = Number(f.type !== "toutes") + Number(f.moisMax !== 12) + Number(resumeFormat !== "tous formats") + Number(f.tri !== "date") + Number(!!f.texte);

  const ajouter = (c: CourseProche) => setMesCourses([...mesCourses, {
    id: `agenda-${c.id}`, nom: c.nom, date: c.date, lieu: c.commune, distance_km: c.distances_km.at(-1) ?? 0, dplus_m: dplusDuFormat(c, c.distances_km.at(-1) ?? null)?.dplus ?? 0,
    dossard_eur: 0, logement_eur: 0, lien: c.site, statut: "envisagee", objectif: "", temps: "",
  }]);
  const ligne = (c: CourseProche) => (
    <LigneCourse key={c.id} c={c} numero={numeros.get(c.id)}
                 deja={mesCourses.some((m) => m.id === `agenda-${c.id}` || (m.nom === c.nom && m.date === c.date))}
                 onAjouter={() => ajouter(c)}
                 onPreparer={(k) => onPreparer(k ? { nom: c.distances_km.length > 1 ? `${c.nom} (${String(k).replace(".", ",")} km)` : c.nom,
                                                    distance_km: k, dplus_m: c.dplus_m ?? 0, date: c.date, site: c.site || undefined } : null, c.nom)}
                 onVoyage={() => setVoyage(c)} />
  );

  const surCarte = groupes.flatMap((g) => g.courses).slice(0, CARTE_MAX);
  const pointsCarte = surCarte.map((c) => ({ lat: c.lat, lon: c.lon }));
  const centreCarte = zone.mode === "autour" || !pointsCarte.length ? depart.position : centreDe(pointsCarte);
  const selection = surCarte.find((c) => c.id === choisie);

  if (voyage) return <VueVoyage course={voyage} depart={depart} onRetour={() => setVoyage(null)} />;
  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={S.ecran} contentContainerStyle={S.contenu} keyboardShouldPersistTaps="handled">
        <Text style={[S.titre, { marginTop: 8 }]} accessibilityRole="header">Où veux-tu courir ?</Text>
        <View style={{ marginTop: 10 }}>
          <Segments options={[["autour", "Ville"], ["departement", "Département"], ["region", "Région"]]} valeur={zone.mode}
                    onChange={(m) => changerZone(m === "autour" ? { mode: "autour" }
                      : m === "departement" ? { mode: "departement", code: depLieu || "35" }
                      : { mode: "region", code: regionDe(depLieu) || "BRE" })} />
        </View>

        {zone.mode === "autour" && (
          <View style={{ gap: 12 }}>
            <BarreDepart titre="Autour de (ville, adresse ou ta position)" depart={depart} localisation={localisation}
                         onRecherche={onRecherche} onLocaliser={onLocaliser} />
            <Plage accent={RUBRIQUES.courses.accent} etiquette="Jusqu'à" valeurs={ECH_RAYON} unique bas={0} haut={bR}
                   format={(v) => (Number.isFinite(v) ? `${v} km` : "France")} resume={Number.isFinite(f.rayonKm) ? `${f.rayonKm} km` : "Toute la France"}
                   onChange={(_, h) => maj({ rayonKm: ECH_RAYON[h] })}
                   raccourcis={[{ nom: "15 km", bas: 0, haut: 15 }, { nom: "30 km", bas: 0, haut: 30 }, { nom: "50 km", bas: 0, haut: 50 },
                                { nom: "100 km", bas: 0, haut: 100 }]}
                   aide={`Les courses de la ville (moins de ${RAYON_VILLE_KM} km du centre) d'abord, puis celles des alentours, puis le reste de la région.`} />
          </View>
        )}
        {zone.mode === "departement" && (
          <View style={{ marginTop: 12 }}>
            <ChoixDepartement actuel={zone.code} depLieu={depLieu} onChoisir={(code) => changerZone({ mode: "departement", code })} />
          </View>
        )}
        {zone.mode === "region" && (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
            {REGIONS.map((r) => {
              const actif = r.code === zone.code;
              return (
                <Pressable key={r.code} onPress={() => changerZone({ mode: "region", code: r.code })} accessibilityRole="button" aria-selected={actif}
                           accessibilityLabel={`Région ${r.nom}, ${parRegion[r.code] ?? 0} courses`}
                           style={{ minHeight: 36, paddingHorizontal: 12, borderRadius: 18, justifyContent: "center",
                                    backgroundColor: actif ? C.encre : C.blanc, borderWidth: 1, borderColor: actif ? C.encre : C.sable }}>
                  <Text style={{ fontSize: 13, fontWeight: "700", color: actif ? C.fond : C.encre }}>{r.nom} · {parRegion[r.code] ?? 0}</Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* filtres repliés en une ligne : les résultats restent en haut de l'écran */}
        <View style={{ marginTop: 14, backgroundColor: C.blanc, borderRadius: 14, padding: 12, gap: 14 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Text style={[S.petit, { flex: 1, color: C.encre }]} numberOfLines={2}>{resumeFiltres}</Text>
            <Pressable onPress={() => setFiltresOuverts(!filtresOuverts)} accessibilityRole="button" aria-expanded={filtresOuverts}
                       accessibilityLabel={filtresOuverts ? "Fermer les filtres" : `Filtres : période, trail ou route, format, tri${nbFiltres ? `, ${nbFiltres} actifs` : ""}`}
                       style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: C.sable }}>
              <Icone nom="filtres" couleur={C.encre} taille={16} />
              <Text style={{ fontSize: 13, fontWeight: "700", color: C.encre }}>{filtresOuverts ? "Fermer" : `Filtres${nbFiltres ? ` (${nbFiltres})` : ""}`}</Text>
            </Pressable>
          </View>
          {filtresOuverts && (
            <View style={{ gap: 16 }}>
              <TextInput value={f.texte ?? ""} onChangeText={(texte) => maj({ texte })} placeholder="Nom de la course ou commune" autoCorrect={false}
                         accessibilityLabel="Chercher une course par son nom ou sa commune" style={[champ, { backgroundColor: C.fond }]} />
              <Segments options={[["toutes", "Trail et route"], ["trail", "Trail"], ["route", "Route"]]} valeur={f.type} onChange={(type) => maj({ type })} />
              <View style={{ gap: 8 }}>
                <Text style={S.fort}>Quand ?</Text>
                <Segments options={[["1", "1 mois"], ["3", "3 mois"], ["6", "6 mois"], ["12", "1 an"]]} valeur={String(f.moisMax)}
                          onChange={(v) => maj({ moisMax: Number(v) })} />
              </View>
              <Plage accent={RUBRIQUES.courses.accent} etiquette="Format (distance de course)" valeurs={ECH_KM} bas={bMin} haut={bMax} format={km}
                     resume={resumeFormat === "tous formats" ? "Tous" : resumeFormat}
                     onChange={(b, h) => maj({ kmMin: b ? ECH_KM[b] : undefined, kmMax: h < ECH_KM.length - 1 ? ECH_KM[h] : undefined })}
                     raccourcis={[{ nom: "Tous", bas: 0, haut: Infinity }, { nom: "5 km", bas: 4, haut: 6 }, { nom: "10 km", bas: 9, haut: 12 },
                                  { nom: "15–20 km", bas: 15, haut: 20 }, { nom: "Semi", bas: 21, haut: 25 }, { nom: "30–40 km", bas: 30, haut: 40 },
                                  { nom: "Marathon", bas: 42, haut: 50 }, { nom: "Ultra ≥ 60 km", bas: 60, haut: Infinity }]}
                     aide="Une course est retenue si l'un de ses formats est dans la plage. Sans format connu, elle n'apparaît que sans filtre de format." />
              <View style={{ gap: 8 }}>
                <Text style={S.fort}>Trier par</Text>
                <Segments options={[["date", "Date"], ["distance", "Proximité"], ["longueur", "Plus longue"]]} valeur={f.tri}
                          onChange={(tri) => maj({ tri })} />
              </View>
            </View>
          )}
        </View>

        {/* un mois en un appui : la façon la plus simple de chercher « une course en mars » */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12, marginHorizontal: -20 }}
                    contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
          {[{ cle: "", nom: "Tous les mois" }, ...prochainsMois()].map((m) => {
            const actif = (f.mois ?? "") === m.cle;
            return (
              <Pressable key={m.cle || "tous"} onPress={() => maj({ mois: m.cle || undefined })} accessibilityRole="tab" aria-selected={actif}
                         style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, justifyContent: "center",
                                  backgroundColor: actif ? C.encre : C.blanc, borderWidth: 1, borderColor: actif ? C.encre : C.sable }}>
                <Text style={{ fontSize: 15, fontWeight: "700", color: actif ? C.fond : C.encre }}>{m.nom}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 18 }}>
          <Text style={[S.h2, { flex: 1 }]} accessibilityRole="header">
            {total ? `${total} course${total > 1 ? "s" : ""} · ${nomZone(zone, depart)}` : `Aucune course · ${nomZone(zone, depart)}`}
          </Text>
        </View>
        {!total && (
          <Text style={[S.petit, { marginTop: 6 }]}>
            {f.mois ? "Aucune course connue ce mois-ci pour l'instant : beaucoup d'organisateurs publient leur date quelques mois avant. Le calendrier se met à jour chaque jour. "
              : ""}{zone.mode === "autour" ? "Élargis la distance, choisis une région, ou ouvre les filtres (période, format)." : "Choisis une autre zone ou ouvre les filtres (période, format)."}
          </Text>
        )}
        {total > 0 && (
          <View style={{ marginTop: 10 }}>
            <Segments options={[["liste", "Liste"], ["carte", "Carte"]]} valeur={vue} onChange={setVue} />
          </View>
        )}

        {vue === "carte" && total > 0 ? (
          <View style={{ gap: 10, marginTop: 12 }}>
            <Carte hauteur={380} centre={centreCarte} position={zone.mode === "autour" ? depart.position : undefined}
                   rayonM={zone.mode === "autour" && Number.isFinite(f.rayonKm) ? f.rayonKm * 1000 : undefined}
                   zoom={zoomAjuste([...(zone.mode === "autour" ? [depart.position] : []), ...pointsCarte], 360, 380, 6, 13)}
                   cle={`${zone.mode}-${JSON.stringify(zone)}-${surCarte.map((c) => c.id).join(",")}`}
                   marqueurs={surCarte.map((c) => ({
                     id: c.id, position: { lat: c.lat, lon: c.lon }, texte: String(numeros.get(c.id)), couleur: c.id === choisie ? C.encre : couleurType(c),
                     label: `${numeros.get(c.id)}. ${c.nom}, ${c.commune}, le ${jour(c.date).toLocaleDateString("fr-FR")}`,
                     onPress: () => setChoisie(c.id),
                   }))} />
            <Text style={S.petit}>
              Orange : trail · gris : route. {total > CARTE_MAX ? `Les ${CARTE_MAX} premières de la liste. ` : ""}Touche un numéro pour voir la course.
            </Text>
            {selection && ligne(selection)}
          </View>
        ) : (
          groupes.map((g) => {
            const n = (pages[g.titre] ?? 1) * PAR_PAGE;
            return (
              <View key={g.titre} style={{ gap: 10, marginTop: 16 }}>
                <Text style={[S.surtitre, { fontSize: 13 }]} accessibilityRole="header">{g.titre} · {g.courses.length}</Text>
                {g.courses.slice(0, n).map(ligne)}
                {g.courses.length > n && (
                  <Pressable onPress={() => setPages({ ...pages, [g.titre]: (pages[g.titre] ?? 1) + 1 })} accessibilityRole="button" style={S.boutonClair}>
                    <Text style={S.boutonClairTexte}>Voir {Math.min(PAR_PAGE, g.courses.length - n)} courses de plus</Text>
                  </Pressable>
                )}
              </View>
            );
          })
        )}

        <Text style={[S.petit, { marginTop: 18 }]}>
          Courses publiées par les offices de tourisme (DATAtourisme) et les agendas publics (OpenAgenda), en Licence Ouverte 2.0 ;
          liste mise à jour le {MAJ}. Distances et D+ lus dans l'annonce : vérifie toujours le site officiel avant de t'inscrire.
          Toutes les courses n'y sont pas : ajoute la tienne dans « Ma saison ».
        </Text>
      </ScrollView>
    </View>
  );
}

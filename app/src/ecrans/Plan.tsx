// Programme → Mon programme (et Courses → Ma course) : choisir sa course (par son nom, par son format ou par le GPX), répondre à un mini
// questionnaire, puis suivre un plan d'entraînement semaine par semaine. Chaque séance du plan
// ouvre directement l'endroit où la faire (Programme → Séance ou Parcours).

import { useMemo, useState } from "react";
import { Linking, Pressable, Text, TextInput, View } from "react-native";

import {
  allures, allureTexte, capaciteSemaine, conseilVolume, dureeConseillee, faisabilite, genererPlan, JOURS, kmEffort, meilleurVdot,
  NIVEAUX, pointeVisee, RECORDS, semainesAffutage, semainesAvant,
  type CleRecord, type CourseCible, type Questionnaire, type Seance, type Semaine,
} from "../calcul/plan.ts";
import { lireTemps, tempsLisible } from "../calcul/allures.ts";
import { joursAvant } from "../calcul/calendrier.ts";
import { ChampDateLibre, ChampNombre, Raccourcis } from "../composants/Champs.tsx";
import { Ajusteur, Icone, nombre, Segments } from "../composants/communs.tsx";
import { C, S } from "../theme.ts";
import { partagerFichier } from "../fichiers.ts";
import { exporterPdf, pageHtml, tableau } from "../pdf.ts";
import { Repli } from "./RechercheCotes.tsx";

const champ = { backgroundColor: C.blanc, borderRadius: 12, paddingHorizontal: 14, minHeight: 48, fontSize: 16, color: C.encre } as const;

export type PresetSortie = NonNullable<Seance["sortie"]>;

/** Puce à cocher (jours de la semaine). */
function Puce({ texte, actif, onPress, label }: { texte: string; actif: boolean; onPress: () => void; label?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="checkbox" aria-checked={actif} accessibilityLabel={label ?? texte}
               style={{ minWidth: 44, minHeight: 44, paddingHorizontal: 10, borderRadius: 22, alignItems: "center", justifyContent: "center",
                        backgroundColor: actif ? C.encre : C.fond, borderWidth: 1, borderColor: actif ? C.encre : C.sable }}>
      <Text style={{ fontSize: 15, fontWeight: "700", color: actif ? C.fond : C.encre }}>{texte}</Text>
    </Pressable>
  );
}

/**
 * Questionnaire du programme : niveau, séances, volume, plus longue sortie, objectif ; puis, facultatif,
 * records (allures personnelles), jours disponibles, jour de la sortie longue, relief, blessure.
 */
export function FormulaireQuestionnaire({ initial, course, onValider, allureMinKm = 6 }: {
  initial: Questionnaire | null; course: CourseCible; onValider: (q: Questionnaire, date?: string) => void; allureMinKm?: number;
}) {
  const [q, setQ] = useState<Questionnaire>(initial ?? { niveau: "intermediaire", seances: 4, volume_km: 25, plus_longue_km: 12, objectif: "finir" });
  const [date, setDate] = useState(course.date ?? "");
  const maj = (p: Partial<Questionnaire>) => setQ({ ...q, ...p });
  const niveau = NIVEAUX.find((n) => n[0] === q.niveau)!;
  // records saisis en texte (« 45:30 ») ; seuls les temps lisibles vont dans le questionnaire
  const [textes, setTextes] = useState<Record<CleRecord, string>>(() => Object.fromEntries(RECORDS.map(([k]) => {
    const m = initial?.records?.[k];
    return [k, m ? tempsLisible(m) : ""];
  })) as Record<CleRecord, string>);
  const majRecord = (k: CleRecord, t: string) => {
    setTextes({ ...textes, [k]: t });
    const m = lireTemps(t);
    const records = { ...q.records };
    if (Number.isFinite(m) && m > 0) records[k] = m; else delete records[k];
    maj({ records: Object.keys(records).length ? records : undefined });
  };
  const al = useMemo(() => { const v = meilleurVdot(q.records); return v ? allures(v) : null; }, [q.records]);
  const conseil = useMemo(() => dureeConseillee(course, q), [course, q]);
  const duree = q.duree_semaines ?? conseil.semaines;
  const avecDate = { ...course, date: date || undefined };
  const reste = date ? semainesAvant(date) : null;
  const debutPlan = reste !== null && reste > duree
    ? new Date(Date.now() + (reste - duree) * 7 * 86400000).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : "";
  const qAvecDuree = { ...q, duree_semaines: duree };
  const avis = conseilVolume(avecDate, qAvecDuree);
  const capacite = capaciteSemaine(course, q, allureMinKm);
  const pointeTropHaute = pointeVisee(course, q) > capacite * 0.95;
  return (
    <View style={[S.carte, { gap: 14 }]}>
      <Text style={S.h2}>Pour un plan à ta mesure</Text>
      <View style={{ gap: 6 }}>
        <Text style={S.fort}>Ton niveau</Text>
        <Segments options={NIVEAUX.map(([v, n]) => [v, n] as [Questionnaire["niveau"], string])} valeur={q.niveau} onChange={(niveau) => maj({ niveau })} />
        <Text style={S.petit}>{niveau[2]}.</Text>
      </View>
      <Ajusteur etiquette="Séances par semaine" valeur={q.seances} unite="" pas={1} min={2} max={6} onChange={(seances) => maj({ seances })} />
      <Ajusteur etiquette="Km par semaine aujourd'hui" valeur={q.volume_km} unite="km" pas={5} min={0} max={400} onChange={(volume_km) => maj({ volume_km })} />
      <Ajusteur etiquette="Plus longue sortie récente" valeur={q.plus_longue_km} unite="km" pas={1} min={0} max={250} onChange={(plus_longue_km) => maj({ plus_longue_km })} />
      <View style={{ gap: 6 }}>
        <Text style={S.fort}>Ton objectif</Text>
        <Segments options={[["finir", "Finir bien"], ["performance", "Un chrono"]]} valeur={q.objectif}
                  onChange={(objectif) => maj({ objectif })} />
      </View>
      <View style={{ gap: 6 }}>
        <Text style={S.fort}>Date de la course</Text>
        <ChampDateLibre valeur={date} onChange={setDate} etiquette="Date de la course" placeholder="ex. 28/08/2027 (facultatif)" />
      </View>
      <View style={{ gap: 8, padding: 12, borderRadius: 14, backgroundColor: C.fond }}>
        <Text style={S.fort}>Ton plan en combien de semaines ?</Text>
        <Raccourcis options={[[`Conseillé : ${conseil.semaines}`, conseil.semaines], ...[8, 10, 12, 16, 20, 24].filter((n) => n !== conseil.semaines).map((n) => [`${n} semaines`, n] as [string, number])]}
                    actif={duree === conseil.semaines ? `Conseillé : ${conseil.semaines}` : `${duree} semaines`}
                    onChoisir={(n) => maj({ duree_semaines: n })} />
        <Ajusteur etiquette="Ou ton nombre" valeur={duree} unite="sem." pas={1} min={4} max={30} onChange={(duree_semaines) => maj({ duree_semaines })} />
        <Text style={[S.petit, { color: C.encre }]}>Pourquoi {conseil.semaines} semaines conseillées :</Text>
        {conseil.raisons.map((r) => <Text key={r} style={S.petit}>• {r}.</Text>)}
        {reste !== null && reste < duree && (
          <Text style={{ fontSize: 13, color: C.monteeFonce }}>
            Ta course est dans {Math.max(reste, 0)} semaine{reste > 1 ? "s" : ""} : le plan durera {Math.max(2, reste)} semaines{reste < conseil.semaines ? ", moins que conseillé (le plan te dira ce que ça change)" : ""}.
          </Text>
        )}
        {reste !== null && reste > duree && (
          <Text style={S.petit}>Ta course est dans {reste} semaines : le plan commencera la semaine du {debutPlan}, {duree} semaines avant ; d'ici là, garde ton rythme habituel.</Text>
        )}
      </View>
      <View style={{ gap: 8, padding: 12, borderRadius: 14, backgroundColor: C.fond }}>
        <Text style={S.fort}>Combien de km par semaine veux-tu atteindre ? (facultatif)</Text>
        <Text style={S.petit}>Le volume de ta semaine la plus chargée, juste avant l'affûtage. Laisse vide : l'appli le choisit pour toi.</Text>
        <View style={{ flexDirection: "row" }}>
          <View style={{ width: 160 }}>
            <ChampNombre valeur={q.volume_vise_km} onChange={(volume_vise_km) => maj({ volume_vise_km })} unite="km / sem." etiquette="Volume visé par semaine en km" />
          </View>
        </View>
        <Text style={[S.petit, { color: avis.avis === "trop_vite" || avis.avis === "trop_haut" ? C.monteeFonce : C.encre, fontSize: 14, lineHeight: 20 }]}>
          {avis.texte}
        </Text>
        {pointeTropHaute && (
          <Text style={S.petit}>
            Avec {q.seances} séances par semaine, ton plan plafonne vers {Math.round(capacite * 0.95)} km-effort : pour aller plus haut, ajoute une séance.
          </Text>
        )}
      </View>
      <View style={{ gap: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.aire }}>
        <Text style={S.h2}>Pour aller plus loin (facultatif)</Text>
        <Text style={S.petit}>Chaque réponse rend le programme plus juste. Tu peux les ajouter plus tard.</Text>
      </View>
      <View style={{ gap: 8 }}>
        <Text style={S.fort}>Tes meilleurs temps de l'année</Text>
        <Text style={S.petit}>
          Un seul suffit (le plus récent). L'appli en tire tes allures d'entraînement (facile, seuil, fractionné) avec les
          tables VDOT de Jack Daniels. Format : 22:30 ou 1:45:00.
        </Text>
        {RECORDS.map(([k, nom]) => (
          <View key={k} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Text style={[S.fort, { flex: 1, fontWeight: "600" }]}>{nom}</Text>
            <TextInput value={textes[k]} onChangeText={(t) => majRecord(k, t)} placeholder="—" autoCorrect={false}
                       accessibilityLabel={`Mon temps sur ${nom}`}
                       style={[champ, { width: 120, textAlign: "center", backgroundColor: C.fond, fontWeight: "700" }]} />
          </View>
        ))}
        {al && (
          <Text style={[S.petit, { fontSize: 14, color: C.encre }]}>
            Tes allures : facile {allureTexte(al.facile[0])}–{allureTexte(al.facile[1])} · marathon {allureTexte(al.marathon)} ·
            seuil {allureTexte(al.seuil)} · fractionné {allureTexte(al.vma)} (min/km).
          </Text>
        )}
      </View>
      <View style={{ gap: 8 }}>
        <Text style={S.fort}>Tes jours pour courir</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {JOURS.map((nom, j) => (
            <Puce key={nom} texte={nom.slice(0, 3)} label={nom} actif={!!q.jours?.includes(j)}
                  onPress={() => {
                    const jours = q.jours?.includes(j) ? q.jours.filter((x) => x !== j) : [...(q.jours ?? []), j].sort();
                    maj({ jours: jours.length ? jours : undefined, seances: jours.length >= 2 ? Math.min(6, jours.length) : q.seances,
                          jourLongue: q.jourLongue !== undefined && jours.includes(q.jourLongue) ? q.jourLongue : undefined });
                  }} />
          ))}
        </View>
        <Text style={S.petit}>
          {q.jours?.length ? `${q.jours.length} jours : une séance par jour coché, les séances dures espacées. L'accueil te dit chaque jour quoi faire.`
            : "Sans jours cochés, l'appli propose les séances dans l'ordre, au fil de la semaine."}
        </Text>
        {q.jours && q.jours.length >= 2 && (
          <>
            <Text style={[S.fort, { fontWeight: "600" }]}>Jour de la sortie longue</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {q.jours.map((j) => (
                <Puce key={j} texte={JOURS[j].slice(0, 3)} label={`Sortie longue le ${JOURS[j].toLowerCase()}`}
                      actif={(q.jourLongue ?? (q.jours!.includes(6) ? 6 : q.jours!.includes(5) ? 5 : q.jours!.at(-1))) === j}
                      onPress={() => maj({ jourLongue: j })} />
              ))}
            </View>
          </>
        )}
      </View>
      <View style={{ gap: 6 }}>
        <Text style={S.fort}>Le relief près de chez toi</Text>
        <Segments options={[["plat", "Plat"], ["cotes", "Des côtes"], ["montagne", "Montagne"]]} valeur={q.terrain ?? "cotes"}
                  onChange={(terrain) => maj({ terrain })} />
        <Text style={S.petit}>
          {(q.terrain ?? "cotes") === "plat" ? "Sans côte, les séances de côtes passent au tapis incliné, aux escaliers ou aux rampes."
            : (q.terrain ?? "cotes") === "montagne" ? "Montagne à moins d'une heure : les sorties longues peuvent s'y faire, avec le D+ de la course."
            : "Les séances de côtes t'ouvrent directement les meilleures côtes autour de toi."}
        </Text>
      </View>
      <View style={{ gap: 6 }}>
        <Text style={S.fort}>Blessure ou longue coupure ces 6 derniers mois ?</Text>
        <Segments options={[["non", "Non"], ["oui", "Oui"]]} valeur={q.blessure ? "oui" : "non"} onChange={(v) => maj({ blessure: v === "oui" })} />
        <Text style={S.petit}>
          {q.blessure ? "Le programme repart 15 % plus bas et monte de 5 % par semaine au plus. Si une douleur revient, arrête et consulte."
            : "Le volume monte de 10 % par semaine au plus, avec une semaine allégée sur 4."}
        </Text>
      </View>
      {q.plus_longue_km < course.distance_km * 0.25 && course.distance_km > 30 && (
        <Text style={{ fontSize: 13, color: C.monteeFonce }}>
          Ta plus longue sortie est loin de la distance de la course : le plan monte progressivement ; prévois assez de semaines.
        </Text>
      )}
      <Pressable onPress={() => onValider(qAvecDuree, date || undefined)} accessibilityRole="button" style={S.bouton}>
        <Text style={S.boutonTexte}>Créer mon plan</Text>
      </Pressable>
    </View>
  );
}

const COULEUR_PHASE = { "Base": C.platClair, "Spécifique": C.monteeClair, "Affûtage": C.descenteClair, "Course": C.encre } as const;

function heuresMin(min: number) {
  const h = Math.floor(min / 60);
  return h ? `${h} h ${String(min % 60).padStart(2, "0")}` : `${min} min`;
}

/** Comment le plan est construit (retour du 24/11 : « tu te bases par rapport à quoi ? quelle source ? »). */
const METHODE: [string, string, string][] = [
  ["1. Ta course fixe la cible", "La distance et le D+ de la course donnent le volume de pointe à atteindre, mesuré en km-effort (km + D+ / 100), selon ton niveau et ton objectif (finir ou performer).",
   "km-effort de l'ITRA (International Trail Running Association)"],
  ["2. Tes réponses fixent le départ", "Ton volume actuel, ta plus longue sortie récente, tes séances par semaine et tes jours disponibles : le plan part de là où tu es, pas d'un modèle tout fait.",
   "principe de progressivité de la charge (ACSM, recommandations sur l'entraînement)"],
  ["3. On monte de 10 % par semaine au plus", "Volume et sortie longue progressent doucement, avec une semaine allégée (− 30 %) toutes les 4 pour assimiler. Une hausse brutale (plus de 30 % en deux semaines) augmente le risque de blessure.",
   "Nielsen et al. 2014, Journal of Orthopaedic & Sports Physical Therapy"],
  ["4. La sortie longue ne dépasse jamais de plus de 10 % la plus longue récente", "Au-delà, le risque de blessure augmente nettement : c'est pour ça que ta plus longue sortie récente compte.",
   "Schuster Frandsen, Nielsen et al. 2025, British Journal of Sports Medicine (5 200 coureurs)"],
  ["5. 80 % facile, 20 % intense", "La plupart du temps en endurance facile ; les séances dures (côtes, seuil, VMA) sont dosées et espacées.",
   "Seiler 2010, International Journal of Sports Physiology and Performance"],
  ["6. Les allures viennent de tes chronos", "Si tu as donné un record (5 km, 10 km, semi, marathon), tes allures facile, seuil et VMA sont calculées avec la méthode VDOT.",
   "Daniels, « Daniels' Running Formula » (tables VDOT)"],
  ["7. Base, spécifique, affûtage", "D'abord l'endurance et la force en côte, puis le terrain de la course (D+, descentes), puis 1 à 3 semaines où le volume baisse progressivement (de 30 à 50 %, davantage la semaine de course) en gardant un peu d'intensité.",
   "Bosquet et al. 2007 (Medicine & Science in Sports & Exercise) ; Wang et al. 2023, méta-analyses sur l'affûtage"],
  ["8. Renforcement deux fois par semaine", "Deux courtes séances (gainage, squats, mollets) : elles réduisent de près de moitié les blessures de surcharge.",
   "Lauersen et al. 2014, British Journal of Sports Medicine (méta-analyse)"],
  ["9. Durée du plan", "8 semaines pour un format court, 12 pour un semi ou un trail moyen, 16 pour un marathon ou un trail long, 20 à 24 pour un ultra ; plus quand ton volume actuel est loin de celui de la course. Tu choisis la durée : l'appli te dit ce que ça change.",
   "Pfitzinger et Douglas, « Advanced Marathoning » ; Koop, « Training Essentials for Ultrarunning »"],
  ["10. Semaine la plus chargée", "Le volume monte par paliers jusqu'à un sommet placé juste avant l'affûtage (2 à 5 semaines avant la course), puis redescend : pas de longue suite de semaines identiques.",
   "principe de périodisation (Bompa et Haff, « Periodization ») ; Bosquet et al. 2007 pour l'affûtage"],
  ["11. Ultra : deux sorties longues enchaînées", "En phase spécifique, une 2e sortie longue la veille de la grande : courir avec de la fatigue dans les jambes, sans une sortie unique trop longue.",
   "Koop, « Training Essentials for Ultrarunning »"],
];

const heuresTexte = (m: number) => `${Math.floor(m / 60) ? `${Math.floor(m / 60)} h ` : ""}${String(Math.round(m % 60)).padStart(2, "0")} min`;

/** Plan en tableau pour Excel (CSV avec séparateur « ; » et accents lisibles par Excel). */
function exporterPlanCsv(course: CourseCible, plan: Semaine[]) {
  const lignes = [["Semaine", "Début", "Phase", "Km", "D+ (m)", "Km-effort", "Jour", "Séance", "Détail", "Durée"]];
  for (const s of plan) {
    for (const x of s.seances) {
      lignes.push([String(s.n), s.debut, s.phase + (s.allegee ? " (allégée)" : ""), String(s.km), String(s.dplus_m), String(s.km_effort),
                   x.jour !== undefined ? JOURS[x.jour] : "", x.titre + (x.seance ? ` : ${x.seance}` : ""), x.detail, heuresTexte(x.minutes)]);
    }
    lignes.push([String(s.n), s.debut, s.phase, "", "", "", "", "Renforcement", s.complement, ""]);
  }
  const csv = "\uFEFF" + lignes.map((l) => l.map((c) => `"${c.replace(/"/g, '""')}"`).join(";")).join("\r\n");
  partagerFichier(`plan-${course.nom.replace(/[^\w-]+/g, "-").slice(0, 40)}.csv`, csv, "text/csv");
}

function exporterPlanPdf(course: CourseCible, q: Questionnaire, plan: Semaine[]) {
  const corps = `<div class="chiffres"><div>Course<b>${course.distance_km} km · ${course.dplus_m} m D+</b></div>`
    + `<div>Semaines<b>${plan.length}</b></div><div>Séances / semaine<b>${q.seances}</b></div></div>`
    + plan.map((s) => `<h2>Semaine ${s.n} · ${s.phase}${s.allegee ? " (allégée)" : ""} · dès le ${new Date(`${s.debut}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })} — ${s.km} km, ${s.dplus_m} m D+</h2>`
      + tableau(["Jour", "Séance", "Détail", "Durée"], s.seances.map((x) => [x.jour !== undefined ? JOURS[x.jour] : "", x.titre + (x.seance ? ` : ${x.seance}` : ""), x.detail, heuresTexte(x.minutes)]))
      + `<p>💪 ${s.complement}</p>`).join("")
    + `<h2>Comment ce plan est construit</h2>${tableau(["Règle", "Source"], METHODE.map(([t, , src]) => [t, src]))}`;
  exporterPdf(pageHtml(`Mon plan : ${course.nom}`, course.date ? `Jour J le ${new Date(`${course.date}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}` : "", corps),
              "plan.pdf");
}

export function VuePlan({ course, questionnaire, allureMinKm, onModifier, onSeance, onSortie }: {
  course: CourseCible; questionnaire: Questionnaire; allureMinKm: number; onModifier: () => void;
  onSeance: (texte: string) => void; onSortie: (p: PresetSortie) => void;
}) {
  const plan = useMemo(() => genererPlan(course, questionnaire, allureMinKm), [course, questionnaire, allureMinKm]);
  // semaine en cours ouverte d'office
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const enCours = Math.max(0, plan.findLastIndex((s) => s.debut <= aujourdhui));
  const [ouverte, setOuverte] = useState(enCours);
  const commencePlusTard = plan[0].debut > aujourdhui;
  const pointe = Math.max(...plan.map((s) => s.km_effort));
  const alerte = useMemo(() => faisabilite(course, questionnaire, plan, allureMinKm), [course, questionnaire, plan, allureMinKm]);
  const longue = Math.max(...plan.flatMap((s) => s.seances.filter((x) => x.type === "longue").map((x) => x.minutes)));
  const [methodeOuverte, setMethodeOuverte] = useState(false);
  const sommet = plan.find((s) => s.pointe);
  const conseil = useMemo(() => dureeConseillee(course, questionnaire), [course, questionnaire]);
  return (
    <View style={{ marginTop: 12, gap: 10 }}>
      <View style={[S.carte, { marginTop: 0, gap: 6 }]}>
        <Text style={S.h2}>{plan.length} semaines de préparation</Text>
        {commencePlusTard && (
          <Text style={[S.fort, { color: C.montee }]}>
            Ton plan commence le {new Date(`${plan[0].debut}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })} :
            d'ici là, garde ton rythme habituel.
          </Text>
        )}
        {alerte && <Text style={[S.fort, { color: C.monteeFonce }]} accessibilityRole="alert">⚠ {alerte}</Text>}
        {plan.length < 4 && (
          <Text style={[S.fort, { color: C.montee }]}>Course très proche : plus le temps de construire, on arrive frais.</Text>
        )}
        <Text style={[S.petit, { fontSize: 13, lineHeight: 19, color: C.encre }]}>
          Base (endurance, force en côte) → Spécifique (terrain et efforts de la course) → Affûtage ({semainesAffutage(course)} sem.) → Course.
        </Text>
        {sommet && (
          <View style={{ backgroundColor: C.monteeClair, borderRadius: 12, padding: 10, gap: 2 }}>
            <Text style={[S.fort, { color: C.monteeFonce }]}>Semaine la plus chargée : la semaine {sommet.n}</Text>
            <Text style={[S.petit, { color: C.encre }]}>
              {sommet.km} km et {nombre(sommet.dplus_m)} m D+ ({pointe} km-effort), sortie la plus longue {heuresMin(longue)}. Les semaines montent par
              paliers (3 semaines de hausse, 1 allégée) jusqu'à ce sommet, {plan.length - sommet.n} semaines avant la course ; puis l'affûtage fait
              baisser le volume pour arriver frais.
            </Text>
          </View>
        )}
        <Text style={S.petit}>{plan.length} semaines : {questionnaire.duree_semaines ? `la durée que tu as choisie${plan.length < questionnaire.duree_semaines ? ", raccourcie au temps qui reste avant la course" : ""}` : "jusqu'à la course, 24 semaines au plus"}. Conseillé pour toi : {conseil.semaines} semaines.</Text>
        <Text style={S.petit}>
          Repères : + 10 % par semaine au plus (volume et sortie longue), une semaine allégée sur 4, 80 % du temps en endurance facile, affûtage en réduisant le
          volume de 30 à 50 %. km-effort = km + D+/100. Ce plan ne remplace ni un coach ni un avis médical.
        </Text>
        <Pressable onPress={onModifier} accessibilityRole="button" hitSlop={8}>
          <Text style={{ fontSize: 14, fontWeight: "700", color: C.montee }}>Modifier mes réponses</Text>
        </Pressable>
        <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
          <Pressable onPress={() => exporterPlanCsv(course, plan)} accessibilityRole="button" style={[S.boutonClair, { flex: 1, minHeight: 46 }]}>
            <Text style={S.boutonClairTexte}>Excel</Text>
          </Pressable>
          <Pressable onPress={() => exporterPlanPdf(course, questionnaire, plan)} accessibilityRole="button" style={[S.boutonClair, { flex: 1, minHeight: 46 }]}>
            <Text style={S.boutonClairTexte}>PDF</Text>
          </Pressable>
        </View>
      </View>
      <Repli titre="Comment ce plan est construit" resume="Les règles et les études sur lesquelles il repose"
             ouvert={methodeOuverte} onBasculer={() => setMethodeOuverte(!methodeOuverte)}>
        {METHODE.map(([titre, texte, source]) => (
          <View key={titre} style={{ gap: 2 }}>
            <Text style={S.fort}>{titre}</Text>
            <Text style={S.petit}>{texte}</Text>
            <Text style={[S.petit, { fontStyle: "italic" }]}>Source : {source}</Text>
          </View>
        ))}
        <Text style={S.petit}>Ce plan est un cadre construit sur ces repères, pas un avis médical : en cas de douleur qui dure, de blessure ou de doute, un coach ou un médecin du sport.</Text>
      </Repli>
      {plan.map((s, i) => {
        const ouverteIci = ouverte === i;
        const fonce = s.phase === "Course";
        return (
          <View key={s.n} style={{ backgroundColor: C.blanc, borderRadius: 16, overflow: "hidden" }}>
            <Pressable onPress={() => setOuverte(ouverteIci ? -1 : i)} accessibilityRole="button" aria-expanded={ouverteIci}
                       style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12 }}>
              <View style={{ width: 44, alignItems: "center" }}>
                <Text style={S.petit}>Sem.</Text>
                <Text style={[S.fort, { fontSize: 18 }]}>{s.n}</Text>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
                  <Text style={{ fontSize: 11, fontWeight: "800", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: "hidden",
                                 backgroundColor: COULEUR_PHASE[s.phase], color: fonce ? C.fond : C.encre }}>{s.phase}</Text>
                  {s.allegee && <Text style={S.petit}>semaine allégée</Text>}
                  {s.pointe && <Text style={{ fontSize: 11, fontWeight: "800", color: C.monteeFonce }}>▲ la plus chargée</Text>}
                </View>
                <Text style={[S.petit, { marginTop: 2 }]}>
                  À partir du {new Date(`${s.debut}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}
                  {" "}· {s.km} km · {nombre(s.dplus_m)} m D+
                </Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={S.fort}>{s.km_effort}</Text>
                <Text style={{ fontSize: 10, color: C.gris }}>km-effort</Text>
              </View>
              <Icone nom="fleche" couleur={C.gris} taille={16} />
            </Pressable>
            {ouverteIci && (
              <View style={{ paddingHorizontal: 12, paddingBottom: 12, gap: 8 }}>
                {s.seances.map((x, k) => (
                  <View key={k} style={{ backgroundColor: C.fond, borderRadius: 12, padding: 10, gap: 4 }}>
                    <Text style={S.fort}>{x.jour !== undefined ? `${JOURS[x.jour]} · ` : ""}{x.titre}{x.seance ? ` : ${x.seance}` : ""}</Text>
                    <Text style={S.petit}>{x.detail} · ≈ {heuresMin(x.minutes)}</Text>
                    {x.seance && (
                      <Pressable onPress={() => onSeance(x.seance!)} accessibilityRole="button" hitSlop={6}>
                        <Text style={{ fontSize: 13, fontWeight: "700", color: C.montee }}>Trouver où la faire →</Text>
                      </Pressable>
                    )}
                    {!x.seance && x.sortie && (
                      <Pressable onPress={() => onSortie(x.sortie!)} accessibilityRole="button" hitSlop={6}>
                        <Text style={{ fontSize: 13, fontWeight: "700", color: C.montee }}>Préparer cette sortie ({x.sortie.km} km) →</Text>
                      </Pressable>
                    )}
                  </View>
                ))}
                <Text style={[S.petit, { color: C.encre }]}>💪 {s.complement}</Text>
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

/** En-tête de la course choisie : chiffres, compte à rebours, site officiel. */
export function EnTeteCourse({ course, onChanger }: { course: CourseCible; onChanger: () => void }) {
  const j = course.date ? joursAvant(course.date) : null;
  // supprimer demande une confirmation (le plan et les réponses partent avec la course)
  const [confirmer, setConfirmer] = useState(false);
  return (
    <View style={{ marginTop: 8, gap: 4 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <Text style={[S.surtitre, { flex: 1 }]}>Ma course{j !== null && j >= 0 ? ` · J-${j}` : ""}</Text>
        <Pressable onPress={() => setConfirmer(true)} accessibilityRole="button" hitSlop={10}>
          <Text style={{ fontSize: 14, fontWeight: "700", color: C.montee }}>Changer ou supprimer</Text>
        </Pressable>
      </View>
      {confirmer && (
        <View style={{ backgroundColor: C.blanc, borderRadius: 14, padding: 12, gap: 10, borderWidth: 1, borderColor: C.sable }}>
          <Text style={S.fort}>Supprimer « {course.nom} » ?</Text>
          <Text style={S.petit}>La course, son plan et tes réponses sont effacés ; tu pourras en choisir ou en écrire une autre. Tes courses de l'année restent.</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable onPress={() => setConfirmer(false)} accessibilityRole="button" style={[S.boutonClair, { flex: 1, minHeight: 44 }]}>
              <Text style={S.boutonClairTexte}>Garder</Text>
            </Pressable>
            <Pressable onPress={() => { setConfirmer(false); onChanger(); }} accessibilityRole="button"
                       style={[S.bouton, { flex: 1, minHeight: 44, backgroundColor: C.monteeFonce }]}>
              <Text style={[S.boutonTexte, { color: C.blanc }]}>Supprimer</Text>
            </Pressable>
          </View>
        </View>
      )}
      <Text style={S.titre} accessibilityRole="header">{course.nom}</Text>
      <Text style={S.sousTitre}>
        {nombre(course.distance_km, course.distance_km % 1 ? 1 : 0)} km · {nombre(course.dplus_m)} m D+ · {nombre(kmEffort(course.distance_km, course.dplus_m))} km-effort
        {course.date ? ` · ${new Date(`${course.date}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}` : ""}
      </Text>
      {course.site && (
        <Pressable onPress={() => Linking.openURL(course.site!)} accessibilityRole="link" hitSlop={6}>
          <Text style={{ fontSize: 14, fontWeight: "700", color: C.montee }}>Site officiel : dates et inscriptions →</Text>
        </Pressable>
      )}
    </View>
  );
}

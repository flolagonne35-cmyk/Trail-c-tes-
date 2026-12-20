// Ma course : la course écrite directement (« je l'ai déjà en tête ») et l'écran « pas encore de course » de
// Mon plan et du Jour J, qui renvoie vers « Trouver », le seul endroit où l'on choisit sa course.

import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import type { CourseCible } from "../calcul/plan.ts";
import { ChampDateLibre, ChampNombre } from "./Champs.tsx";
import { Illustration } from "./Illustration.tsx";
import { C, S } from "../theme.ts";

const champ = { backgroundColor: C.fond, borderRadius: 14, paddingHorizontal: 16, minHeight: 52, fontSize: 16, color: C.encre } as const;

/**
 * « J'ai déjà ma course en tête » (retour du 01/12) : nom, date, distance, D+ écrits directement,
 * sans passer par la recherche. La date s'écrit comme on veut (15/06/2027, 15-06-27, 15 juin…).
 */
export function MaCourseDirecte({ onValider, titre = "Tu connais déjà ta course ?", texte, bouton = "Préparer ma course" }: {
  onValider: (c: CourseCible) => void; titre?: string; texte?: string; bouton?: string;
}) {
  const [nom, setNom] = useState("");
  const [date, setDate] = useState("");
  const [km, setKm] = useState<number | undefined>(undefined);
  const [dplus, setDplus] = useState<number | undefined>(undefined);
  const ok = !!km && km > 0 && km < 500;
  return (
    <View style={[S.carte, { gap: 14 }]}>
      <View style={{ gap: 4 }}>
        <Text style={S.h2}>{titre}</Text>
        <Text style={S.petit}>{texte ?? "Écris-la directement : ton plan se construit dessus, sans chercher dans le calendrier."}</Text>
      </View>
      <View style={{ gap: 6 }}>
        <Text style={[S.petit, { color: C.encre, fontWeight: "700" }]}>Nom (facultatif)</Text>
        <TextInput value={nom} onChangeText={setNom} placeholder="ex. UTMB, Trail du coin" autoCorrect={false}
                   accessibilityLabel="Nom de la course" style={champ} />
      </View>
      <View style={{ gap: 6 }}>
        <Text style={[S.petit, { color: C.encre, fontWeight: "700" }]}>Date</Text>
        <ChampDateLibre valeur={date} onChange={setDate} etiquette="Date de la course" placeholder="ex. 28/08/2027 ou 28 août 2027" />
      </View>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={[S.petit, { color: C.encre, fontWeight: "700" }]}>Distance</Text>
          <ChampNombre valeur={km} onChange={setKm} unite="km" etiquette="Distance de la course en km" />
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={[S.petit, { color: C.encre, fontWeight: "700" }]}>Dénivelé positif</Text>
          <ChampNombre valeur={dplus} onChange={setDplus} unite="m D+" etiquette="Dénivelé positif en mètres" indice="0" />
        </View>
      </View>
      <Pressable disabled={!ok} accessibilityRole="button" style={[S.bouton, { opacity: ok ? 1 : 0.45 }]}
                 onPress={() => ok && onValider({
                   nom: nom.trim() || `Course de ${String(km).replace(".", ",")} km`, distance_km: km!, dplus_m: Math.round(dplus ?? 0),
                   date: date || undefined })}>
        <Text style={S.boutonTexte}>{ok ? bouton : "Écris au moins la distance"}</Text>
      </Pressable>
      {!date && ok && <Text style={S.petit}>Sans date, le plan dure le temps que tu choisiras à l'étape suivante.</Text>}
    </View>
  );
}

/**
 * Plan ou jour J sans course choisie : une phrase et un bouton vers « Trouver », rien d'autre
 * (le choix de la course ne se fait qu'à un seul endroit).
 */
export function SansCourse({ titre, texte, onTrouver, onImporter, onExemple, etatImport, onCapture, onDirecte }: {
  titre: string; texte: string; onTrouver: () => void;
  /** course écrite directement (nom, date, distance, D+), sans passer par « Trouver » */
  onDirecte?: (c: CourseCible) => void;
  onImporter?: () => void; onExemple?: () => void; etatImport?: React.ReactNode;
  /** capture d'écran du profil de la course, lue par l'IA (quand on n'a pas le GPX) */
  onCapture?: () => void;
}) {
  return (
    <View style={{ gap: 24, paddingTop: 20 }}>
      <View style={{ gap: 10 }}>
        <Illustration scene="course" hauteur={110} />
        <Text style={S.titre} accessibilityRole="header">{titre}</Text>
        <Text style={S.sousTitre}>{texte}</Text>
      </View>
      {onDirecte && <MaCourseDirecte onValider={onDirecte} />}
      <Pressable onPress={onTrouver} accessibilityRole="button"
                 style={({ pressed }) => (onDirecte
                   ? { minHeight: 52, borderRadius: 16, borderWidth: 1.5, borderColor: C.montee, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.85 : 1 }
                   : { minHeight: 58, borderRadius: 18, backgroundColor: C.montee, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.85 : 1 })}>
        <Text style={{ color: onDirecte ? C.montee : C.pur, fontSize: 17, fontWeight: "800" }}>{onDirecte ? "Ou chercher une course dans le calendrier" : "Choisir ma course"}</Text>
      </Pressable>
      {onImporter && (
        <View style={{ gap: 10 }}>
          <Pressable onPress={onImporter} accessibilityRole="button" style={S.boutonClair}>
            <Text style={S.boutonClairTexte}>J'ai le GPX de ma course</Text>
          </Pressable>
          {onCapture && (
            <Pressable onPress={onCapture} accessibilityRole="button" style={S.boutonClair}>
              <Text style={S.boutonClairTexte}>J'ai une capture d'écran du profil</Text>
            </Pressable>
          )}
          {onExemple && (
            <Pressable onPress={onExemple} accessibilityRole="button" hitSlop={8} style={{ alignItems: "center", minHeight: 44, justifyContent: "center" }}>
              <Text style={{ color: C.gris, fontWeight: "700", fontSize: 15 }}>Voir avec un exemple (montée de l'Alpe d'Huez)</Text>
            </Pressable>
          )}
          {etatImport}
        </View>
      )}
    </View>
  );
}

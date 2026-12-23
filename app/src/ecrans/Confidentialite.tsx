// Politique de confidentialité et mentions légales, dans l'appli (même texte que la page publique
// /confidentialite exigée par les stores : src/calcul/confidentialite.ts).

import { Linking, Pressable, ScrollView, Text, View } from "react-native";

import { ADRESSE_PUBLIQUE, DATE_POLITIQUE, MENTIONS, POLITIQUE, RESUME, type Bloc } from "../calcul/confidentialite.ts";
import { C, S } from "../theme.ts";

function Partie({ b }: { b: Bloc }) {
  return (
    <View style={{ gap: 8, marginTop: 22 }}>
      <Text style={S.h2} accessibilityRole="header">{b.titre}</Text>
      {(b.paragraphes ?? []).map((p) => <Text key={p} style={[S.petit, { color: C.encre, fontSize: 15, lineHeight: 22 }]}>{p}</Text>)}
      {(b.liste ?? []).map((l) => (
        <View key={l} style={{ flexDirection: "row", gap: 8 }}>
          <Text style={[S.petit, { color: C.montee, fontSize: 15 }]}>•</Text>
          <Text style={[S.petit, { flex: 1, color: C.encre, fontSize: 15, lineHeight: 22 }]}>{l}</Text>
        </View>
      ))}
      {/* tableau en fiches : lisible sur un écran de téléphone */}
      {b.tableau?.lignes.map((l) => (
        <View key={l[0]} style={[S.carte, { marginTop: 0, padding: 14, gap: 4 }]}>
          <Text style={S.fort}>{l[0]}</Text>
          {l.slice(1).map((c, i) => (
            <Text key={i} style={[S.petit, { fontSize: 14 }]}>
              <Text style={{ fontWeight: "700", color: C.encre }}>{b.tableau!.entetes[i + 1]} : </Text>{c}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

/** Le texte complet ; `onFermer` ajoute un bouton de retour (premier écran, avant le profil). */
export function EcranConfidentialite({ onFermer }: { onFermer?: () => void }) {
  return (
    <ScrollView style={S.ecran} contentContainerStyle={S.contenu}>
      {onFermer && (
        <Pressable onPress={onFermer} accessibilityRole="button" style={[S.boutonClair, { alignSelf: "flex-start", paddingHorizontal: 18, marginTop: 12 }]}>
          <Text style={S.boutonClairTexte}>‹ Retour</Text>
        </Pressable>
      )}
      <Text style={[S.titre, { marginTop: 16 }]} accessibilityRole="header">Politique de confidentialité</Text>
      <Text style={S.petit}>Mise à jour : {DATE_POLITIQUE}</Text>
      <View style={[S.carte, { gap: 6 }]}>
        <Text style={[S.fort, { fontSize: 16, lineHeight: 23 }]}>{RESUME}</Text>
      </View>
      {POLITIQUE.map((b) => <Partie key={b.titre} b={b} />)}
      {MENTIONS.map((b) => <Partie key={b.titre} b={b} />)}
      <Pressable onPress={() => Linking.openURL(ADRESSE_PUBLIQUE).catch(() => undefined)} accessibilityRole="link" style={{ marginTop: 22 }}>
        <Text style={{ color: C.monteeFonce, fontWeight: "700" }}>Version en ligne : {ADRESSE_PUBLIQUE.replace("https://", "")} ↗</Text>
      </Pressable>
    </ScrollView>
  );
}

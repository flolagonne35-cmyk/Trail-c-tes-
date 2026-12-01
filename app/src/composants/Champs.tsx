// Champs de saisie libres (retour du 24/11 : « la distance, tu pourrais la choisir toi-même, mettre
// ton chiffre ») : un nombre avec son unité, une date avec le calendrier du téléphone ou de l'ordinateur.

import { createElement, useEffect, useState } from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";

import { lireDate } from "../calcul/calendrier.ts";
import { C, S } from "../theme.ts";

const champ = { minHeight: 48, borderRadius: 12, backgroundColor: C.fond, paddingHorizontal: 12, fontSize: 16, color: C.encre, fontWeight: "700" as const };

/** Un nombre libre (vide = pas de limite), avec son unité à droite. */
export function ChampNombre({ valeur, onChange, unite, etiquette, indice = "—" }: {
  valeur: number | undefined; onChange: (v: number | undefined) => void; unite: string; etiquette: string; indice?: string;
}) {
  return (
    <View style={{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 6 }}>
      <TextInput value={valeur === undefined ? "" : String(valeur).replace(".", ",")} placeholder={indice} placeholderTextColor={C.gris}
                 onChangeText={(t) => {
                   const v = parseFloat(t.replace(",", ".").replace(/[^\d.]/g, ""));
                   onChange(Number.isFinite(v) ? v : undefined);
                 }}
                 keyboardType="decimal-pad" accessibilityLabel={etiquette} style={[champ, { flex: 1, minWidth: 0, textAlign: "center" }]} />
      <Text style={[S.petit, { color: C.encre }]}>{unite}</Text>
    </View>
  );
}

const dateCourte = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });

/**
 * Une date « AAAA-MM-JJ » (vide = pas de limite), affichée comme les autres champs (« 15 juin 2027 »,
 * même encre, même graisse : retour du 01/12, « des chiffres en vert »). Sur le web, un appui ouvre
 * le calendrier du navigateur ; sur le téléphone, on l'écrit comme on veut (voir ChampDateLibre).
 */
export function ChampDate({ valeur, onChange, etiquette, min }: {
  valeur: string; onChange: (v: string) => void; etiquette: string; min?: string;
}) {
  if (Platform.OS !== "web") return <ChampDateLibre valeur={valeur} onChange={onChange} etiquette={etiquette} compact />;
  return (
    <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: "auto", minWidth: 0, height: 48, borderRadius: 12, backgroundColor: C.fond, justifyContent: "center", paddingHorizontal: 12 }}>
      <Text style={{ fontSize: 16, fontWeight: "700", color: valeur ? C.encre : C.gris }} numberOfLines={1}>
        {valeur ? dateCourte(valeur) : "Choisir"}
      </Text>
      {/* le vrai champ, invisible par-dessus : il ouvre le calendrier du navigateur */}
      {createElement("input", {
        type: "date", value: valeur, min, "aria-label": etiquette,
        onChange: (e: { target: { value: string } }) => onChange(e.target.value),
        onClick: (e: { target: { showPicker?: () => void } }) => { try { e.target.showPicker?.(); } catch { /* navigateur sans showPicker */ } },
        style: { position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, cursor: "pointer", border: "none", fontSize: 16 },
      })}
    </View>
  );
}

/**
 * Une date écrite librement : 15/06/2027, 15-06-27, 15.6.2027, « 15 juin 2027 », « 15 juin »…
 * (retour du 01/12 : « que j'ai mis un tiret, un slash ou quoi que ce soit »). La date comprise
 * s'affiche dessous en toutes lettres ; rien n'est refusé à cause du format.
 */
export function ChampDateLibre({ valeur, onChange, etiquette, compact, placeholder = "ex. 15/06/2027" }: {
  valeur: string; onChange: (v: string) => void; etiquette: string; compact?: boolean; placeholder?: string;
}) {
  const [texte, setTexte] = useState(valeur ? dateCourte(valeur) : "");
  const lue = lireDate(texte);
  // valeur changée de l'extérieur (raccourci « 3 prochains mois ») : le texte suit
  useEffect(() => {
    if (valeur && valeur !== lireDate(texte)) setTexte(dateCourte(valeur));
    else if (!valeur && lireDate(texte)) setTexte("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valeur]);
  return (
    <View style={compact ? { flexGrow: 1, flexShrink: 1, flexBasis: "auto", minWidth: 0 } : { alignSelf: "stretch", gap: 4 }}>
      <TextInput value={texte} placeholder={placeholder} placeholderTextColor={C.gris} autoCorrect={false}
                 onChangeText={(t) => { setTexte(t); const d = lireDate(t); onChange(d ?? ""); }}
                 keyboardType="default" accessibilityLabel={etiquette} style={[champ, { minWidth: 0 }]} />
      {!compact && texte.trim() !== "" && (
        <Text style={{ fontSize: 13, color: lue ? C.gris : C.monteeFonce }}>
          {lue ? new Date(`${lue}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
            : "Je ne reconnais pas encore cette date : jour, mois et année suffisent."}
        </Text>
      )}
    </View>
  );
}

/** Raccourcis sous un champ : « Moins de 15 km », « 3 prochains mois »… */
export function Raccourcis<T>({ options, actif, onChoisir }: { options: [string, T][]; actif?: string; onChoisir: (v: T, nom: string) => void }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
      {options.map(([nom, v]) => {
        const sel = nom === actif;
        return (
          <Pressable key={nom} onPress={() => onChoisir(v, nom)} accessibilityRole="button" aria-selected={sel}
                     style={{ minHeight: 34, paddingHorizontal: 11, borderRadius: 17, justifyContent: "center",
                              backgroundColor: sel ? C.encre : C.blanc, borderWidth: 1, borderColor: sel ? C.encre : C.sable }}>
            <Text style={{ fontSize: 13, fontWeight: "700", color: sel ? C.fond : C.encre }}>{nom}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

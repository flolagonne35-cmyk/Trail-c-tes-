// « En cas de problème » pendant la sortie (chute, blessure, perdu) : envoyer sa position exacte en
// un geste, la lire aux secours, appeler le 112 ou écrire au 114. Rien ne part sans toi : le message
// s'ouvre prêt à envoyer, tu choisis le contact.
//
// Le SMS d'abord : il passe avec une barre de réseau, là où WhatsApp ou une page web n'arrivent plus.
// Le GPS du téléphone marche sans réseau ; seul l'envoi du message en a besoin.
// Numéros : 112, numéro d'urgence européen, gratuit ; 114, par SMS, pour qui ne peut pas parler ou
// entendre (https://www.justice.fr/fiche/numeros-cas-urgence-samu-pompiers-numeros-ecoute,
// https://www.service-public.gouv.fr/particuliers/vosdroits/F33954).

import * as Location from "expo-location";
import { useState } from "react";
import { Linking, Platform, Pressable, Text, View } from "react-native";

import { coordonneesLisibles, messageAide } from "../calcul/jour.ts";
import { partagerTexte } from "../fichiers.ts";
import { C, S } from "../theme.ts";

type Releve = { lat: number; lon: number; precisionM: number | null; quand: Date };

// sms:?&body= : forme comprise à la fois par l'iPhone et par Android
const sms = (numero: string, texte: string) => `sms:${numero}?&body=${encodeURIComponent(texte)}`;
// web : tel: et sms: dans la page elle-même (« _self »), comme un lien ; un nouvel onglet peut
// s'ouvrir vide dans l'appli installée sur l'écran d'accueil au lieu de lancer l'appel
const ouvrir = (url: string) => {
  (Platform.OS === "web" ? (Linking.openURL as (u: string, cible?: string) => Promise<void>)(url, "_self") : Linking.openURL(url)).catch(() => undefined);
};

export function EnCasDeProbleme() {
  const [ici, setIci] = useState<Releve | null>(null);
  const [cherche, setCherche] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const localiser = async (): Promise<Releve | null> => {
    setErreur(null);
    setCherche(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") { setErreur("Position refusée : autorise-la dans les réglages du téléphone. Tu peux quand même appeler le 112."); return null; }
      const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const r = { lat: p.coords.latitude, lon: p.coords.longitude, precisionM: p.coords.accuracy ?? null, quand: new Date() };
      setIci(r);
      return r;
    } catch {
      setErreur("Position introuvable : mets-toi à découvert (hors forêt dense) et réessaie. Tu peux quand même appeler le 112.");
      return null;
    } finally {
      setCherche(false);
    }
  };
  // le relevé sert 2 minutes ; au-delà on reprend la position (on a pu bouger)
  const releveFrais = async () => (ici && Date.now() - ici.quand.getTime() < 120000 ? ici : localiser());
  const envoyerSms = async () => { const r = await releveFrais(); if (r) ouvrir(sms("", messageAide(r, r.quand))); };
  const partager = async () => { const r = await releveFrais(); if (r) await partagerTexte("Ma position", messageAide(r, r.quand)); };

  return (
    <View style={[S.carte, { gap: 10, padding: 16 }]}>
      <Text style={[S.surtitre, { fontSize: 12 }]} accessibilityRole="header">En cas de problème</Text>
      <Text style={S.fort}>Envoyer ma position maintenant</Text>
      <Text style={S.petit}>
        Chute, blessure, perdu : ta position exacte part en un message, avec un lien de carte et les coordonnées
        en clair. Le GPS marche sans réseau ; le SMS passe souvent avec une seule barre, là où internet ne passe plus.
      </Text>
      <Pressable onPress={envoyerSms} accessibilityRole="button" style={[S.bouton, { opacity: cherche ? 0.6 : 1 }]} disabled={cherche}>
        <Text style={S.boutonTexte}>{cherche ? "Recherche de ta position…" : "Envoyer ma position par SMS"}</Text>
      </Pressable>
      <Pressable onPress={partager} accessibilityRole="button" style={S.boutonClair} disabled={cherche}>
        <Text style={S.boutonClairTexte}>Partager autrement (WhatsApp…)</Text>
      </Pressable>
      {ici && (
        <View accessibilityLabel={`Ta position : ${coordonneesLisibles(ici.lat, ici.lon)}`}
              style={{ backgroundColor: C.aire, borderRadius: 10, padding: 12, gap: 4 }}>
          <Text style={S.petit}>À lire aux secours s'ils te demandent où tu es :</Text>
          <Text style={[S.fort, { fontSize: 18 }]} selectable>{coordonneesLisibles(ici.lat, ici.lon)}</Text>
          <Text style={S.petit}>
            {ici.precisionM != null ? `Précision ≈ ${Math.max(1, Math.round(ici.precisionM))} m · ` : ""}
            relevée à {ici.quand.getHours()} h {String(ici.quand.getMinutes()).padStart(2, "0")}
          </Text>
        </View>
      )}
      {erreur && <Text style={[S.petit, { color: C.monteeFonce }]}>{erreur}</Text>}

      <View style={{ gap: 8, marginTop: 6, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.aire }}>
        <Text style={S.fort}>Urgence</Text>
        <Text style={S.petit}>
          112 : numéro d'urgence européen, gratuit, depuis n'importe quel téléphone. 114 : par SMS, si tu ne peux
          pas parler ou entendre ; donne ta position et ce qui se passe. Si tu es blessé, reste où tu es, couvre-toi
          et garde de la batterie (écran éteint entre deux messages).
        </Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Pressable onPress={() => ouvrir("tel:112")} accessibilityRole="button" accessibilityLabel="Appeler le 112"
                     style={[S.bouton, { flex: 1, backgroundColor: C.monteeFonce }]}>
            <Text style={S.boutonTexte}>Appeler le 112</Text>
          </Pressable>
          <Pressable onPress={async () => { const r = await releveFrais(); ouvrir(sms("114", r ? messageAide(r, r.quand) : "Urgence pendant une sortie de course à pied.")); }}
                     accessibilityRole="button" accessibilityLabel="SMS au 114" style={[S.boutonClair, { flex: 1 }]}>
            <Text style={S.boutonClairTexte}>SMS au 114</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

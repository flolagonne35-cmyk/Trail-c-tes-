// « Données et confidentialité » : d'où viennent les chiffres de l'appli, et ce qui reste sur le téléphone.

import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { lireSauvegarde, resumer, texteResume, type Sauvegarde } from "../calcul/sauvegarde.ts";
import { Section } from "../composants/communs.tsx";
import { vibrer } from "../retour.ts";
import { RESUME } from "../calcul/confidentialite.ts";
import { choisirFichierSauvegarde, effacerMesDonnees, exporterMesDonnees, restaurerMesDonnees } from "../sauvegarde.ts";
import { oublierZones } from "../zoneHorsLigne.ts";
// sans extension : l'assembleur prend zoneNative.native.ts dans l'appli installée
import { oublierZonesNatives, ZONE_NATIVE_POSSIBLE } from "../zoneNative";
import { C, S } from "../theme.ts";

const SOURCES: [string, string][] = [
  ["Altitudes", "IGN RGE ALTI (modèle numérique de terrain au mètre), lissé avant le calcul des pentes. Les ponts et tunnels sont exclus : le terrain n'y est pas la voie."],
  ["Voies et trafic", "IGN BD TOPO : routes, chemins, sentiers, accès piéton, importance, vitesse et nombre de voies (pour signaler les routes passantes)."],
  ["Carte", "Plan IGN (Géoplateforme, © IGN, Licence Ouverte Etalab 2.0) : version vectorielle redessinée à nos couleurs (MapLibre GL JS sur le web, MapLibre Native dans l'appli, licences BSD), images Plan IGN v2 en repli."],
  ["Adresses et itinéraires", "Géocodage IGN (Base Adresse Nationale) et calcul d'itinéraire IGN (voiture, piéton)."],
  ["Communes", "geo.api.gouv.fr : les 35 000 communes, cherchables sans réseau."],
  ["Revêtement", "© contributeurs OpenStreetMap (ODbL), quand la BD TOPO ne le précise pas."],
  ["Points d'eau", "© contributeurs OpenStreetMap (ODbL) : fontaines et robinets d'eau potable publics, mis à jour chaque mois. À vérifier sur place (coupures l'hiver)."],
  ["Prix des trains", "SNCF Voyageurs, données ouvertes (ODbL) : tarifs TGV INOUI, OUIGO et Intercités (plein tarif 2de classe), gares de voyageurs ; mis à jour chaque mois. Pas de TER : leurs prix ne sont pas publiés."],
  ["Horaires des trains", "SNCF Voyageurs, horaires théoriques au format GTFS (ODbL), TGV INOUI, OUIGO, Intercités, TER et cars TER, pour les 5 mois à venir ; mis à jour chaque jour."],
  ["Coureur 3D", "Corps humain, squelette, vêtements, chaussures et coiffures issus de MakeHuman (licence CC0, makehumancommunity.org), affichés avec three.js (licence MIT). Foulée d'après Novacheck 1998 (biomécanique de la course)."],
  ["Courses à venir", "DATAtourisme (événements des offices de tourisme, ADN Tourisme) et OpenAgenda (agendas publics), sous Licence Ouverte 2.0 ; le producteur et la date de mise à jour sont indiqués sur chaque course."],
  ["Effort selon la pente", "Minetti et al. 2002 (coût énergétique de la course), recalé sur tes sorties ; km-effort de l'ITRA (100 m de D+ ≈ 1 km)."],
  ["Séances variées", "Daniels, « Daniels' Running Formula » (2014) : intervalles et seuil ; Pfitzinger et Douglas, « Advanced Marathoning » (2019) : sorties longues à allure marathon, montées courtes ; Koop, « Training Essentials for Ultrarunning » (2021) : montées longues, marche en côte, descentes ; Seiler 2010 : 80 % facile, 20 % dur."],
  ["Crampes et ventre", "Schwellnus et al. 2011 (Br J Sports Med) : crampes liées à la fatigue et à l'allure, pas à la déshydratation ; Schwellnus 2009 : l'étirement les arrête ; Miller et al. 2010 (Med Sci Sports Exerc) : réflexe de la bouche (jus de cornichon) ; Jeukendrup 2017 (Sports Med) : entraîner l'intestin ; ISSN, Tiller et al. 2019 : ultra."],
  ["Météo", "Open-Meteo (open-meteo.com), qui combine pour la France les modèles de Météo-France (AROME, ARPEGE), sous licence CC BY 4.0. Seule la position arrondie (≈ 5 km) est envoyée, sans identifiant. Conseils : Ely et al. 2007 et El Helou et al. 2012 (chaleur et performance), ACSM 2007 (chaleur, hydratation), Météo-France (orages), ONF (vent en forêt), OMS (indice UV)."],
  ["Nutrition", "ACSM / Thomas et al. 2016, Jeukendrup 2014 (glucides) ; ISSN, Tiller et al. 2019 (eau et sodium en ultra)."],  ["Police", "Barlow Condensed, de Jeremy Tribby (github.com/jpt/barlow), sous licence SIL Open Font License 1.1 : titres et gros chiffres."],
];

/**
 * Changer de téléphone sans compte : un fichier de sauvegarde que le coureur garde lui-même
 * (Fichiers, Drive, mail à soi-même), puis « Restaurer » sur le nouveau téléphone ou navigateur.
 */
function SauvegardeDonnees() {
  const [message, setMessage] = useState<{ texte: string; erreur?: boolean } | null>(null);
  const [aRestaurer, setARestaurer] = useState<Sauvegarde | null>(null);
  const [occupe, setOccupe] = useState(false);

  const sauvegarder = async () => {
    setOccupe(true); setMessage(null); setARestaurer(null);
    try {
      const s = await exporterMesDonnees();
      vibrer("succes");
      setMessage({ texte: `Fichier créé : ${texteResume(resumer(s))}. Range-le dans tes fichiers, ton Drive ou envoie-le-toi par mail.` });
    } catch {
      setMessage({ texte: "Le fichier n'a pas pu être créé. Réessaie.", erreur: true });
    }
    setOccupe(false);
  };
  const choisir = async () => {
    setMessage(null); setARestaurer(null);
    try {
      const texte = await choisirFichierSauvegarde();
      if (texte == null) return;
      const r = lireSauvegarde(texte);
      if (r.ok) setARestaurer(r.sauvegarde); else setMessage({ texte: r.erreur, erreur: true });
    } catch {
      setMessage({ texte: "Ce fichier n'a pas pu être lu.", erreur: true });
    }
  };
  const restaurer = async () => {
    if (!aRestaurer) return;
    setOccupe(true);
    try {
      await restaurerMesDonnees(aRestaurer);
      vibrer("succes");
      setARestaurer(null);
      setMessage({ texte: "Tes données sont restaurées." });
    } catch {
      setMessage({ texte: "La restauration a échoué : rien n'a été perdu de la sauvegarde, réessaie.", erreur: true });
    }
    setOccupe(false);
  };

  return (
    <View style={[S.carte, { marginTop: 0, gap: 12 }]}>
      <Text style={[S.petit, { fontSize: 13, lineHeight: 18 }]}>
        Sans compte, tes données ne vivent que sur ce téléphone (ou ce navigateur). Avant d'en changer, ou de vider le navigateur,
        crée un fichier de sauvegarde : profil et avatar, sorties importées, courses, plan, tests de pesée, lieux et réglages.
        Sur le nouveau téléphone, « Restaurer » le relit. La météo et les zones gardées hors réseau se rechargent toutes seules.
      </Text>
      <Text style={[S.petit, { fontSize: 13, lineHeight: 18 }]}>
        Ce fichier contient tes données personnelles (traces GPS, fréquence cardiaque, poids) : garde-le pour toi.
      </Text>
      <Pressable onPress={sauvegarder} disabled={occupe} accessibilityRole="button" style={[S.bouton, { opacity: occupe ? 0.6 : 1 }]}>
        <Text style={S.boutonTexte}>Sauvegarder mes données</Text>
      </Pressable>
      <Pressable onPress={choisir} disabled={occupe} accessibilityRole="button" style={S.boutonClair}>
        <Text style={S.boutonClairTexte}>Restaurer une sauvegarde</Text>
      </Pressable>
      {aRestaurer && (
        <View style={{ gap: 10, padding: 14, borderRadius: 16, backgroundColor: C.monteeClair }}>
          <Text style={S.fort}>Restaurer cette sauvegarde ?</Text>
          <Text style={[S.petit, { color: C.encre }]}>{texteResume(resumer(aRestaurer))}</Text>
          <Text style={[S.petit, { color: C.encre }]}>Elle remplace toutes les données de ce téléphone.</Text>
          <Pressable onPress={restaurer} disabled={occupe} accessibilityRole="button" style={[S.bouton, { opacity: occupe ? 0.6 : 1 }]}>
            <Text style={S.boutonTexte}>Remplacer par cette sauvegarde</Text>
          </Pressable>
          <Pressable onPress={() => setARestaurer(null)} accessibilityRole="button" style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
            <Text style={[S.fort, { fontSize: 15, color: C.gris }]}>Annuler</Text>
          </Pressable>
        </View>
      )}
      {message && (
        <Text accessibilityLiveRegion="polite" style={[S.petit, { color: message.erreur ? C.monteeFonce : C.encre, fontWeight: "600" }]}>
          {message.texte}
        </Text>
      )}
    </View>
  );
}

/** Résumé, politique complète, et tout effacer (droit à l'effacement), avec confirmation. */
function Confidentialite({ onLire }: { onLire: () => void }) {
  const [confirmer, setConfirmer] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const effacer = async () => {
    setOccupe(true);
    await effacerMesDonnees(ZONE_NATIVE_POSSIBLE ? oublierZonesNatives : oublierZones).catch(() => undefined);
    setOccupe(false); setConfirmer(false);
  };
  return (
    <View style={[S.carte, { marginTop: 0, gap: 12 }]}>
      <Text style={[S.petit, { fontSize: 14, lineHeight: 20, color: C.encre }]}>{RESUME}</Text>
      <Pressable onPress={onLire} accessibilityRole="button" style={S.boutonClair}>
        <Text style={S.boutonClairTexte}>Lire la politique de confidentialité</Text>
      </Pressable>
      {!confirmer ? (
        <Pressable onPress={() => setConfirmer(true)} accessibilityRole="button" style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
          <Text style={[S.fort, { fontSize: 15, color: C.monteeFonce }]}>Effacer toutes mes données</Text>
        </Pressable>
      ) : (
        <View style={{ gap: 10, padding: 14, borderRadius: 16, backgroundColor: C.monteeClair }}>
          <Text style={S.fort}>Tout effacer de ce téléphone ?</Text>
          <Text style={[S.petit, { color: C.encre }]}>
            Profil, avatar, sorties, courses, plan, pesées, lieux, réglages et zones gardées. Impossible à annuler : sauvegarde
            d'abord si tu veux les retrouver.
          </Text>
          <Pressable onPress={effacer} disabled={occupe} accessibilityRole="button" style={[S.bouton, { opacity: occupe ? 0.6 : 1 }]}>
            <Text style={S.boutonTexte}>Oui, tout effacer</Text>
          </Pressable>
          <Pressable onPress={() => setConfirmer(false)} accessibilityRole="button" style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
            <Text style={[S.fort, { fontSize: 15, color: C.gris }]}>Annuler</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

export function EcranSources({ onConfidentialite }: { onConfidentialite: () => void }) {
  return (
    <ScrollView style={S.ecran} contentContainerStyle={S.contenu}>
      <Section titre="Changer de téléphone">
        <SauvegardeDonnees />
      </Section>
      <Section titre="Confidentialité">
        <Confidentialite onLire={onConfidentialite} />
      </Section>
      <Section titre="D'où viennent les chiffres">
        <View style={[S.carte, { marginTop: 0, gap: 12 }]}>
          {SOURCES.map(([t, d]) => (
            <View key={t} style={{ gap: 2 }}>
              <Text style={S.fort}>{t}</Text>
              <Text style={[S.petit, { fontSize: 13, lineHeight: 18 }]}>{d}</Text>
            </View>
          ))}
          <Text style={S.petit}>Données IGN, geo.api.gouv.fr, DATAtourisme et OpenAgenda sous Licence Ouverte (Etalab 2.0).</Text>
        </View>
      </Section>
    </ScrollView>
  );
}

// Hors connexion : « Garder cette zone » met côtes, réseau des boucles, points d'eau, altitudes et
// carte de la zone sur le téléphone. Version web (PWA) : dans le navigateur (src/zoneHorsLigne.ts) ;
// appli installée : dans le dossier de l'appli et un pack de carte MapLibre (src/zoneNative.native.ts).

import { useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";

import type { Position } from "../calcul/geo.ts";
import { BOUCLE_MAX_KM, RAYON_COTES_KM, tailleLisible } from "../calcul/horsLigne.ts";
import { C, S } from "../theme.ts";
import { vibrer } from "../retour.ts";
import { garderZone, oublierZones, ZONE_WEB_POSSIBLE, zonesGardees, type ZoneGardee } from "../zoneHorsLigne.ts";
// sans extension : l'assembleur prend zoneNative.native.ts dans l'appli installée
import { garderZoneNative, oublierZonesNatives, ZONE_NATIVE_POSSIBLE, zonesGardeesNatives } from "../zoneNative";

// mêmes gestes sur le web et dans l'appli installée, rangement différent
const garder = ZONE_NATIVE_POSSIBLE ? garderZoneNative : garderZone;
const oublier = ZONE_NATIVE_POSSIBLE ? oublierZonesNatives : oublierZones;
const lister = ZONE_NATIVE_POSSIBLE ? zonesGardeesNatives : zonesGardees;

/** Garder la zone du départ (côtes, boucles, points d'eau, altitudes, carte) pour courir sans réseau. */
function ZoneHorsLigne({ centre, nom }: { centre: Position; nom: string }) {
  const [etat, setEtat] = useState<{ faites: number; total: number } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [gardees, setGardees] = useState<ZoneGardee[]>(lister);
  const annule = useRef(false);
  const lancer = async () => {
    annule.current = false;
    setMessage(null);
    setEtat({ faites: 0, total: 1 });
    const r = await garder(centre, nom, (faites, total) => setEtat({ faites, total }), () => annule.current);
    setEtat(null);
    setGardees(lister());
    if (!annule.current && !r.echecs) vibrer("succes");
    setMessage(annule.current ? "Arrêté : relance pour finir (ce qui est fait est gardé)."
      : r.echecs ? `${r.echecs} fichiers de données non gardés (réseau ?) : relance pour finir.`
        : `Zone gardée sur ce téléphone autour de ${nom} (${tailleLisible(r.octets)}) : côtes, boucles avec leur profil d'altitude et points d'eau marchent sans réseau`
          + (r.echecsCarte ? `, mais ${r.echecsCarte} morceaux de carte n'ont pas pu être gardés (relance pour réessayer).` : ", carte comprise."));
  };
  const effacer = async () => { await oublier(); setGardees([]); setMessage("Zones effacées du téléphone."); };
  return (
    <View style={[S.carte, { marginTop: 10, gap: 8 }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={S.fort}>Garder cette zone hors connexion</Text>
          <Text style={S.petit}>
            {etat ? `${Math.round((100 * etat.faites) / etat.total)} % (${etat.faites} / ${etat.total} fichiers)`
              : message ?? `Autour de ${nom} : côtes à ${RAYON_COTES_KM} km, boucles jusqu'à ${BOUCLE_MAX_KM} km avec leur profil d'altitude, points d'eau et carte détaillée à 5 km. Quelques dizaines de Mo (dont ≈ 25 Mo d'altitudes), à faire en wifi.`}
          </Text>
        </View>
        <Pressable onPress={etat ? () => { annule.current = true; } : lancer} accessibilityRole="button"
                   style={[etat ? S.boutonClair : S.bouton, { minHeight: 40 }]}>
          <Text style={etat ? S.boutonClairTexte : S.boutonTexte}>{etat ? "Arrêter" : "Garder"}</Text>
        </Pressable>
      </View>
      {gardees.length > 0 && !etat && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Text style={[S.petit, { flex: 1 }]}>
            Gardé : {gardees.map((z) => `${z.nom} (${tailleLisible(z.octets)})`).join(", ")}. Les zones où tu as déjà cherché restent aussi, en partie.
          </Text>
          <Pressable onPress={effacer} accessibilityRole="button" style={[S.boutonClair, { minHeight: 40 }]}>
            <Text style={[S.boutonClairTexte, { color: C.monteeFonce }]}>Effacer</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

export function CarteHorsLigne({ centre, nom }: { centre: Position; nom: string }) {
  if (!ZONE_WEB_POSSIBLE && !ZONE_NATIVE_POSSIBLE) return null;
  return <ZoneHorsLigne centre={centre} nom={nom} />;
}

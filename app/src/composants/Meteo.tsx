// Météo dans l'appli : « Météo » de l'accueil (maintenant, les prochaines heures, le meilleur
// moment pour courir aujourd'hui et quoi prévoir) et « Météo du jour J » (au départ et au sommet,
// à l'heure où tu y passes, avec la température pour l'eau et le sel du plan de nutrition).
// Calculs et sources des conseils : src/calcul/meteo.ts.

import { ScrollView, Pressable, Text, View } from "react-native";

import { type Position } from "../calcul/geo.ts";
import { ciel, conseils, heuresEntre, meilleurCreneau, resume, temperatureMoyenne, type Conseil, type HeureMeteo } from "../calcul/meteo.ts";
import { tempsCumules } from "../calcul/nutrition.ts";
import type { Parcours } from "../calcul/profil.ts";
import { heureLisible, soleil } from "../calcul/soleil.ts";
import { useMeteo, type EtatMeteo } from "../meteo.ts";
import { C, S } from "../theme.ts";
import { Squelette } from "./Mouvement.tsx";

const H = 3600000;
const heureCourte = (t: number) => `${new Date(t).getHours()} h`;

export function Source({ e }: { e: EtatMeteo }) {
  if (e.etat !== "ok") return null;
  return (
    <Text style={[S.petit, { fontSize: 12 }]}>
      {e.ancienne ? `Sans connexion : prévision du ${new Date(e.date).toLocaleDateString("fr-FR")} à ${heureLisible(new Date(e.date))}. ` : ""}
      Prévisions Open-Meteo (modèles Météo-France), licence CC BY 4.0.
    </Text>
  );
}

const COULEURS: Record<Conseil["niveau"], [string, string]> = {
  danger: [C.monteeClair, C.monteeFonce], attention: ["#FBF0D9", "#7A4B00"], info: [C.platClair, C.platFonce],
};

export function ListeConseils({ liste }: { liste: Conseil[] }) {
  if (!liste.length) return <Text style={[S.petit, { color: C.encre }]}>Conditions idéales pour courir : rien de spécial à prévoir.</Text>;
  return (
    <View style={{ gap: 6 }}>
      {liste.map((c) => (
        <View key={c.texte} style={{ backgroundColor: COULEURS[c.niveau][0], borderRadius: 12, padding: 10 }}>
          <Text style={{ color: COULEURS[c.niveau][1], fontSize: 14, lineHeight: 20, fontWeight: c.niveau === "info" ? "400" : "600" }}>{c.texte}</Text>
        </View>
      ))}
    </View>
  );
}

/** Créneau de jour le plus agréable d'aujourd'hui (sinon de demain s'il fait déjà nuit). */
function creneauDuJour(heures: HeureMeteo[], position: Position, maintenant: number, dureeH: number) {
  for (const decalage of [0, 1]) {
    const jour = new Date(maintenant + decalage * 24 * H);
    const s = soleil(jour, position);
    const lever = s ? s.lever.getTime() : new Date(jour).setHours(7, 0, 0, 0);
    const coucher = s ? s.coucher.getTime() : new Date(jour).setHours(19, 0, 0, 0);
    const c = meilleurCreneau(heures, Math.max(maintenant, lever - H), coucher, dureeH, { lever: lever - H / 2, coucher: coucher + H / 2 });
    if (c) return { ...c, demain: decalage === 1 };
  }
  return null;
}

/** Accueil : le temps qu'il fait, les prochaines heures, le meilleur moment et quoi prévoir. */
export function MeteoDuJour({ position, dureeH = 1 }: { position: Position; dureeH?: number }) {
  const e = useMeteo(position.lat, position.lon, 2);
  if (e.etat === "chargement") {
    return (
      <View style={{ gap: 8 }}>
        <Squelette hauteur={34} largeur="60%" label="Prévisions en cours de chargement" />
        <Squelette hauteur={64} />
        <Squelette hauteur={16} largeur="80%" />
      </View>
    );
  }
  if (e.etat === "indisponible") return <Text style={S.petit}>Météo indisponible sans connexion. Elle revient dès que le réseau est là.</Text>;
  const maintenant = Date.now();
  const suite = e.heures.filter((h) => h.t + H > maintenant);
  const ici = suite[0];
  if (!ici) return <Text style={S.petit}>Prévision trop ancienne : reconnecte-toi pour la mettre à jour.</Text>;
  const prochaines = suite.slice(0, 12);
  const creneau = creneauDuJour(e.heures, position, maintenant, dureeH);
  const c = ciel(ici.code);
  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}
            accessibilityLabel={`Maintenant : ${Math.round(ici.temp)} degrés, ${c.texte}, ressenti ${Math.round(ici.ressenti)}, vent ${Math.round(ici.vent)} kilomètres heure`}>
        <Text style={{ fontSize: 40 }}>{c.icone}</Text>
        <View style={{ flex: 1 }}>
          <Text style={[S.fort, { fontSize: 26 }]}>{Math.round(ici.temp)} °C <Text style={[S.petit, { fontSize: 15 }]}>{c.texte}</Text></Text>
          <Text style={S.petit}>Ressenti {Math.round(ici.ressenti)} °C · vent {Math.round(ici.vent)} km/h, rafales {Math.round(ici.rafales)}</Text>
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {prochaines.map((h) => (
          <View key={h.t} style={{ alignItems: "center", minWidth: 48, paddingVertical: 8, borderRadius: 12, backgroundColor: C.fond }}
                accessibilityLabel={`${heureCourte(h.t)} : ${Math.round(h.temp)} degrés, ${ciel(h.code).texte}${h.probaPluie ? `, pluie ${h.probaPluie} %` : ""}`}>
            <Text style={[S.petit, { fontSize: 12 }]}>{heureCourte(h.t)}</Text>
            <Text style={{ fontSize: 20 }}>{ciel(h.code).icone}</Text>
            <Text style={[S.fort, { fontSize: 15 }]}>{Math.round(h.temp)}°</Text>
            <Text style={{ fontSize: 11, color: C.descente, minHeight: 14 }}>{h.probaPluie ? `${h.probaPluie} %` : ""}</Text>
          </View>
        ))}
      </ScrollView>
      {creneau && (
        <View style={{ gap: 2 }}>
          <Text style={S.fort}>
            Meilleur moment {creneau.demain ? `demain : ${heureCourte(creneau.debut)}`
              : creneau.debut <= maintenant + 10 * 60000 ? "aujourd'hui : maintenant" : `aujourd'hui : ${heureCourte(creneau.debut)}`}
          </Text>
          <Text style={S.petit}>
            {resume(creneau.heures)}. Choisi de jour, au plus sec et au plus près de 5 à 12 °C, la plage où l'on court le mieux.
          </Text>
        </View>
      )}
      <View style={{ gap: 6 }}>
        <Text style={[S.fort, { fontSize: 15 }]}>Si tu pars maintenant ({dureeH > 1 ? `${dureeH} h` : "1 h"})</Text>
        <ListeConseils liste={conseils(heuresEntre(e.heures, maintenant, dureeH))} />
      </View>
      <Source e={e} />
    </View>
  );
}

/** Point du tracé le plus haut : position et kilomètre (pour la météo au sommet). */
export function sommet(p: Parcours): { lat: number; lon: number; z: number; km: number } | null {
  const t = p.trace;
  if (!t?.lat.length || !p.profil.z_m.length) return null;
  let i = 0;
  p.profil.z_m.forEach((z, k) => { if (z > p.profil.z_m[i]) i = k; });
  const km = p.profil.d_km[i];
  let j = 0;
  t.d_km.forEach((d, k) => { if (Math.abs(d - km) < Math.abs(t.d_km[j] - km)) j = k; });
  return { lat: t.lat[j], lon: t.lon[j], z: p.profil.z_m[i], km };
}

/** Jour J : météo au départ et au sommet, aux heures de passage, dès J-16. */
export function MeteoCourse({ parcours, dateCourse, departMin, heures, onTemperature }: {
  parcours: Parcours; dateCourse?: string; departMin: number | null; heures: number | null; onTemperature?: (t: number) => void;
}) {
  const t = parcours.trace;
  const debutJour = dateCourse ? new Date(`${dateCourse}T00:00:00`).getTime() : NaN;
  const jours = Number.isFinite(debutJour) ? Math.ceil((debutJour - new Date().setHours(0, 0, 0, 0)) / (24 * H)) : NaN;
  const dansLaFenetre = Number.isFinite(jours) && jours >= 0 && jours <= 15 && !!t?.lat.length;
  const haut = sommet(parcours);
  const memePoint = !haut || haut.z - parcours.profil.z_m[0] < 300; // sommet utile au-delà de 300 m plus haut
  const depart = useMeteo(t?.lat[0], t?.lon[0], jours + 1, parcours.profil.z_m[0], dansLaFenetre);
  const auSommet = useMeteo(haut?.lat, haut?.lon, jours + 1, haut?.z, dansLaFenetre && !memePoint);

  if (!dateCourse || !t?.lat.length) return null;
  if (!Number.isFinite(jours) || jours < 0) return null;
  if (jours > 15) {
    const ouvre = new Date(debutJour - 15 * 24 * H).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
    return <Text style={S.petit}>Météo du jour J : prévisions disponibles à partir du {ouvre} (16 jours avant). Fiables surtout à moins de 5 jours.</Text>;
  }
  if (departMin === null || heures === null) return <Text style={S.petit}>Indique ton heure de départ et ton objectif pour voir la météo à ton passage.</Text>;
  if (depart.etat === "chargement") return <Squelette hauteur={90} label="Prévisions du jour J en cours de chargement" />;
  if (depart.etat === "indisponible") return <Text style={S.petit}>Météo du jour J indisponible sans connexion.</Text>;

  const t0 = debutJour + departMin * 60000;
  const auDepart = heuresEntre(depart.heures, t0, Math.min(heures, 2));
  // heure de passage au sommet : temps de course jusqu'au point le plus haut, à l'objectif choisi
  let passageSommet = t0;
  if (haut && !memePoint) {
    const tc = tempsCumules(parcours, heures);
    const k = tc.d.findIndex((d) => d >= haut.km * 1000);
    passageSommet = t0 + (tc.t[Math.max(0, k)] ?? 0) * H;
  }
  const enHaut = auSommet.etat === "ok" ? heuresEntre(auSommet.heures, passageSommet, 1) : [];
  const toute = heuresEntre(depart.heures, t0, heures);
  const moyenne = temperatureMoyenne(toute.length ? toute : auDepart);
  const loin = jours > 5;
  return (
    <View style={{ gap: 10 }}>
      {loin && <Text style={[S.petit, { color: C.monteeFonce }]}>À {jours} jours, la prévision reste indicative : regarde à nouveau la veille.</Text>}
      {auDepart.length ? (
        <View>
          <Text style={S.fort}>{ciel(auDepart[0].code).icone} Au départ, {heureLisible(new Date(t0))}</Text>
          <Text style={S.petit}>{resume(auDepart)} · ressenti {Math.round(auDepart[0].ressenti)} °C</Text>
        </View>
      ) : <Text style={S.petit}>Heure de départ hors des prévisions.</Text>}
      {!memePoint && haut && (
        enHaut.length ? (
          <View>
            <Text style={S.fort}>{ciel(enHaut[0].code).icone} Au sommet ({Math.round(haut.z)} m, km {Math.round(haut.km)}), vers {heureLisible(new Date(passageSommet))}</Text>
            <Text style={S.petit}>{resume(enHaut)} · ressenti {Math.round(enHaut[0].ressenti)} °C</Text>
          </View>
        ) : <Text style={S.petit}>Météo au sommet : {auSommet.etat === "chargement" ? "en cours de chargement…" : "indisponible."}</Text>
      )}
      <ListeConseils liste={conseils([...auDepart, ...enHaut, ...toute])} />
      {moyenne !== null && onTemperature && (
        <Pressable onPress={() => onTemperature(moyenne)} accessibilityRole="button" style={S.boutonClair}>
          <Text style={S.boutonClairTexte}>Régler la nutrition sur {moyenne} °C</Text>
        </Pressable>
      )}
      {moyenne !== null && (
        <Text style={[S.petit, { fontSize: 12 }]}>
          {moyenne} °C en moyenne pendant ta course : l'eau et le sel du plan augmentent de 10 % par 5 °C au-dessus de 15 °C.
        </Text>
      )}
      <Source e={depart} />
    </View>
  );
}

// Vraie carte en tuiles (Plan IGN) : glisser pour se déplacer, + / − pour zoomer, côtes tracées
// et numérotées, position de l'utilisateur. Fond vectoriel (textes nets, style Trail-côtes) : MapLibre
// GL JS sur le web (FondVectoriel.tsx), MapLibre Native dans l'appli installée (FondNatif.native.tsx) ;
// sans WebGL, ou si le style ne se charge pas, ce sont les images Plan IGN.

import { useEffect, useMemo, useRef, useState } from "react";
import { Image, PanResponder, Platform, Pressable, Text, View, type LayoutChangeEvent } from "react-native";
import Svg, { Circle, Polyline } from "react-native-svg";

import type { Position } from "../calcul/geo.ts";
import {
  metresParPixel, SOURCE_IGN, surEcran, tuilesVisibles, versPixel, versPosition,
} from "../calcul/tuiles.ts";
import { tuileLocale } from "../cartesHorsLigne.ts";
// sans extension : l'assembleur prend FondNatif.native.tsx dans l'appli installée
import { FOND_NATIF_POSSIBLE, FondNatif } from "./FondNatif";
import { FondVectoriel, VECTEUR_POSSIBLE } from "./FondVectoriel.tsx";
import { C, SOMBRE } from "../theme.ts";

const SOURCE = SOURCE_IGN;
const Z_MAX = 18;

export type Trace = { id: number; points: Position[]; couleur: string; epaisseur?: number };
export type Marqueur = { id: string; position: Position; texte: string; couleur: string; label: string; onPress?: () => void };

/**
 * Carte plein écran : bandes couvertes par d'autres éléments posés dessus (barre de recherche en
 * haut, panneau de la liste en bas), en pixels. Aucun numéro n'y est posé (on ne pourrait pas le
 * toucher), les boutons et la légende se placent sous la barre, et le point demandé est centré dans
 * la partie visible (`basCentrage` : hauteur du panneau replié, pour ne pas bouger la carte quand on
 * tire le panneau).
 */
export type Marges = { haut: number; bas: number; basCentrage?: number };

export function Carte({ hauteur = 300, centre: centreDemande, zoom: zoomInitial, traces = [], marqueurs = [],
                        position, rayonM, cle, legende, marges, pleinEcran = false }: {
  hauteur?: number; centre: Position; zoom: number; traces?: Trace[]; marqueurs?: Marqueur[];
  position?: Position; rayonM?: number; cle: string; // une nouvelle clé recentre la carte
  legende?: [string, string][]; // [couleur, texte], posée dans la carte plutôt qu'en dessous
  marges?: Marges; pleinEcran?: boolean;
}) {
  // au-delà de zMax + 1, les tuiles agrandies deviennent floues
  zoomInitial = Math.min(zoomInitial, SOURCE.zMax + 1);
  const mHaut = marges?.haut ?? 0;
  const mBas = marges?.bas ?? 0;
  // centre de la carte placé sous le point demandé pour qu'il tombe au milieu de la partie visible
  const decalageY = ((marges?.basCentrage ?? mBas) - mHaut) / 2;
  const centreInitial = useMemo(() => {
    if (!decalageY) return centreDemande;
    const [x, y] = versPixel(centreDemande, zoomInitial);
    return versPosition(x, y + decalageY, zoomInitial);
  }, [centreDemande.lat, centreDemande.lon, zoomInitial, decalageY]); // eslint-disable-line react-hooks/exhaustive-deps
  const [largeur, setLargeur] = useState(0);
  const [centre, setCentre] = useState(centreInitial);
  const [zoom, setZoom] = useState(zoomInitial);
  const [glisse, setGlisse] = useState({ dx: 0, dy: 0 });
  // fond vectoriel (web) : images Plan IGN tant qu'il n'est pas prêt, et pour toujours s'il échoue
  const [fond, setFond] = useState<"attente" | "pret" | "echec">(VECTEUR_POSSIBLE || FOND_NATIF_POSSIBLE ? "attente" : "echec");
  const etat = useRef({ centre, zoom });
  etat.current = { centre, zoom };

  useEffect(() => {
    setCentre(centreInitial);
    setZoom(zoomInitial);
  }, [cle, mHaut]); // eslint-disable-line react-hooks/exhaustive-deps -- mHaut : barre mesurée après l'affichage

  const glissement = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) + Math.abs(g.dy) > 4,
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, g) => setGlisse({ dx: g.dx, dy: g.dy }),
    onPanResponderRelease: (_, g) => {
      const { centre: c, zoom: z } = etat.current;
      const [cx, cy] = versPixel(c, z);
      setCentre(versPosition(cx - g.dx, cy - g.dy, z));
      setGlisse({ dx: 0, dy: 0 });
    },
    onPanResponderTerminate: () => setGlisse({ dx: 0, dy: 0 }),
  }), []);

  const zoomer = (pas: number) => setZoom((z) => Math.min(Z_MAX, Math.max(SOURCE.zMin, z + pas)));
  const ecran = (p: Position) => surEcran(p, centre, zoom, largeur, hauteur);
  const tuiles = largeur ? tuilesVisibles(centre, zoom, largeur, hauteur, SOURCE) : [];
  // numéros touchables : entièrement visibles, hors de la colonne des boutons, sans en recouvrir un
  // autre plus haut dans la liste (sinon on ne pourrait pas le toucher)
  const visibles: { m: Marqueur; x: number; y: number }[] = [];
  for (const m of largeur ? marqueurs : []) {
    const [x, y] = ecran(m.position);
    if (x < 15 || y < mHaut + 15 || x > largeur - 15 || y > hauteur - mBas - 15 || (x > largeur - 62 && y < mHaut + 150)) continue;
    if (legende?.length && x < 240 && y < mHaut + 50) continue; // sous la légende
    if (visibles.some((v) => Math.hypot(v.x - x, v.y - y) < 28)) continue;
    visibles.push({ m, x, y });
  }
  const decalage = { transform: [{ translateX: glisse.dx }, { translateY: glisse.dy }] };
  const bouton = (texte: string, label: string, action: () => void, inactif = false) => (
    <Pressable onPress={action} disabled={inactif} accessibilityRole="button" accessibilityLabel={label}
               aria-disabled={inactif}
               style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: C.blanc, alignItems: "center", opacity: inactif ? 0.45 : 1,
                        justifyContent: "center", shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 3,
                        shadowOffset: { width: 0, height: 1 }, elevation: 2 }}>
      <Text style={{ fontSize: 20, fontWeight: "700", color: C.encre }}>{texte}</Text>
    </Pressable>
  );

  return (
    <View onLayout={(e: LayoutChangeEvent) => setLargeur(e.nativeEvent.layout.width)}
          style={[{ height: hauteur, overflow: "hidden", backgroundColor: C.carte, borderRadius: pleinEcran ? 0 : 16 },
                  Platform.OS === "web" ? ({ touchAction: "none", cursor: "grab" } as object) : null]}
          accessibilityLabel={`Carte : ${traces.length} côte${traces.length > 1 ? "s" : ""}`}>
      <View style={[{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }, decalage]} {...glissement.panHandlers}>
        {fond !== "pret" && tuiles.map((t) => (
          <Image key={t.cle} source={{ uri: tuileLocale(...t.zxy) ?? t.url }} accessibilityIgnoresInvertColors
                 style={{ position: "absolute", left: t.gauche, top: t.haut, width: t.taille, height: t.taille }} />
        ))}
        {fond !== "echec" && largeur > 0 && (
          FOND_NATIF_POSSIBLE
            ? <FondNatif centre={centre} zoom={zoom} largeur={largeur} hauteur={hauteur} onEtat={setFond} />
            : <FondVectoriel centre={centre} zoom={zoom} largeur={largeur} hauteur={hauteur} onEtat={setFond} />
        )}
        {/* voile clair sur le Plan IGN en images : le fond s'efface, les côtes ressortent (le style vectoriel est déjà doux) */}
        {fond !== "pret" && (
          <View pointerEvents="none" style={{ position: "absolute", left: -2000, right: -2000, top: -2000, bottom: -2000,
                                              backgroundColor: SOMBRE ? "rgba(16,23,19,0.5)" : "rgba(244,241,234,0.38)" }} />
        )}
        {largeur > 0 && (
          <Svg width={largeur} height={hauteur} style={{ position: "absolute", left: 0, top: 0 }} pointerEvents="none">
            {rayonM && position ? (
              <Circle cx={ecran(position)[0]} cy={ecran(position)[1]} r={rayonM / metresParPixel(position.lat, zoom)}
                      fill="rgba(47,111,159,0.06)" stroke={C.descente} strokeWidth={1.5} strokeDasharray="6 5" />
            ) : null}
            {traces.map((t) => (
              <Polyline key={`f${t.id}`} points={t.points.map((p) => ecran(p).join(",")).join(" ")} fill="none"
                        stroke={C.blanc} strokeWidth={(t.epaisseur ?? 5) + 3} strokeLinecap="round" strokeLinejoin="round" />
            ))}
            {traces.map((t) => (
              <Polyline key={t.id} points={t.points.map((p) => ecran(p).join(",")).join(" ")} fill="none"
                        stroke={t.couleur} strokeWidth={t.epaisseur ?? 5} strokeLinecap="round" strokeLinejoin="round" />
            ))}
            {position && (
              <>
                <Circle cx={ecran(position)[0]} cy={ecran(position)[1]} r={14} fill="rgba(47,111,159,0.2)" />
                <Circle cx={ecran(position)[0]} cy={ecran(position)[1]} r={7} fill={C.descente} stroke={C.blanc} strokeWidth={3} />
              </>
            )}
          </Svg>
        )}
        {visibles.map(({ m, x, y }) => (
          <Pressable key={m.id} onPress={m.onPress} accessibilityRole={m.onPress ? "button" : "image"} accessibilityLabel={m.label}
                     hitSlop={8}
                     style={{ position: "absolute", left: x - 15, top: y - 15, width: 30, height: 30, borderRadius: 15,
                              backgroundColor: m.couleur, borderWidth: 2.5, borderColor: C.pur, alignItems: "center",
                              justifyContent: "center", shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 4,
                              shadowOffset: { width: 0, height: 2 }, elevation: 3 }}>
            <Text style={{ color: texteSur(m.couleur), fontSize: 13, fontWeight: "800" }}>{m.texte}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ position: "absolute", right: 8, top: mHaut + 8, gap: 6 }}>
        {bouton("+", "Zoomer", () => zoomer(1), zoom >= Z_MAX)}
        {bouton("−", "Dézoomer", () => zoomer(-1), zoom <= SOURCE.zMin)}
        {bouton("◎", "Recentrer", () => { setCentre(centreInitial); setZoom(zoomInitial); },
                centre.lat === centreInitial.lat && centre.lon === centreInitial.lon && zoom === zoomInitial)}
      </View>
      {legende?.length ? (
        <View pointerEvents="none"
              style={{ position: "absolute", left: 8, top: mHaut + 8, flexDirection: "row", gap: 10, paddingHorizontal: 10, paddingVertical: 6,
                       borderRadius: 12, backgroundColor: `${C.blanc}EB` }}>
          {legende.map(([couleur, texte]) => (
            <View key={texte} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
              <View style={{ width: 14, height: 5, borderRadius: 3, backgroundColor: couleur }} />
              <Text style={{ fontSize: 12, fontWeight: "600", color: C.encre }}>{texte}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <Text style={{ position: "absolute", left: 6, bottom: mBas + 4, fontSize: 10, color: C.encre, backgroundColor: `${C.blanc}BF`,
                     paddingHorizontal: 4, borderRadius: 3 }}>Plan IGN © IGN</Text>
    </View>
  );
}

/**
 * Texte lisible posé sur une pastille de couleur : blanc sur les couleurs foncées, encre très foncée sur
 * les claires (l'orange doux des côtes < 7 % : blanc dessus n'atteint que 2,2 de contraste).
 */
export function texteSur(fond: string): string {
  const m = /^#([0-9a-f]{6})/i.exec(fond);
  if (!m) return C.pur;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return (1.05 / (l + 0.05)) >= 3 ? C.pur : "#14231B";
}

/** Couleur d'une côte selon sa pente moyenne. */
export function couleurPente(pente: number): string {
  return pente >= 10 ? C.penteForte : pente >= 7 ? C.montee : C.monteeDouce;
}

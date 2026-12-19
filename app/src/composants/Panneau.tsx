// Panneau posé sur la carte plein écran, qu'on tire vers le haut pour la liste (le geste des applis
// de cartes). Trois crans (src/calcul/panneau.ts). On le tire par sa poignée et son en-tête ; un toucher
// sur la poignée monte d'un cran. Pour l'accessibilité, la poignée est un bouton qui dit ce qu'il fait.

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Animated, PanResponder, Platform, Pressable, ScrollView, View } from "react-native";

import { cranAuLacher, cranSuivant, hauteursCrans, type Cran } from "../calcul/panneau.ts";
import { C, S } from "../theme.ts";
import { vibrer } from "../retour.ts";

export function Panneau({ hauteurEcran, haut, entete, children, onCran, cranDemande }: {
  hauteurEcran: number; haut: number; entete: ReactNode; children: ReactNode;
  /** appelé quand le panneau se pose (cran et hauteur en px) : la carte cache ce qui est dessous */
  onCran?: (c: Cran, hauteur: number) => void;
  /** un nouveau cran demandé de l'extérieur (ex. après « Modifier » ou un tri) */
  cranDemande?: Cran;
}) {
  const crans = useMemo(() => hauteursCrans(hauteurEcran, haut), [hauteurEcran, haut]);
  const [cran, setCran] = useState<Cran>(cranDemande ?? "replie");
  const h = useRef(new Animated.Value(crans[cran])).current;
  const etat = useRef({ cran, crans, depart: crans[cran] });
  etat.current.cran = cran;
  etat.current.crans = crans;

  const poser = (c: Cran, anime = true) => {
    if (anime && c !== etat.current.cran) vibrer("cran");
    setCran(c);
    onCran?.(c, etat.current.crans[c]);
    if (anime) Animated.spring(h, { toValue: etat.current.crans[c], useNativeDriver: false, bounciness: 0, speed: 16 }).start();
    else h.setValue(etat.current.crans[c]);
  };
  // écran redimensionné (rotation, barre mesurée) : on reste au même cran
  useEffect(() => { poser(etat.current.cran, false); }, [crans]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (cranDemande) poser(cranDemande); }, [cranDemande]); // eslint-disable-line react-hooks/exhaustive-deps

  const glissement = useMemo(() => PanResponder.create({
    // un simple toucher reste un toucher (boutons de l'en-tête) ; on ne prend la main qu'en glissant
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
    onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderGrant: () => { etat.current.depart = etat.current.crans[etat.current.cran]; },
    onPanResponderMove: (_, g) => {
      const { crans: k, depart } = etat.current;
      h.setValue(Math.min(k.deplie, Math.max(k.replie, depart - g.dy)));
    },
    onPanResponderRelease: (_, g) => {
      const { crans: k, depart, cran: c } = etat.current;
      poser(cranAuLacher(Math.min(k.deplie, Math.max(k.replie, depart - g.dy)), g.vy, k, c));
    },
    onPanResponderTerminate: () => poser(etat.current.cran),
  }), []); // eslint-disable-line react-hooks/exhaustive-deps

  const libelle = cran === "replie" ? "Agrandir la liste" : cran === "moitie" ? "Liste en grand" : "Réduire la liste";
  return (
    <Animated.View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: h, backgroundColor: C.fond,
                            borderTopLeftRadius: 22, borderTopRightRadius: 22, shadowColor: "#000", shadowOpacity: 0.18,
                            shadowRadius: 12, shadowOffset: { width: 0, height: -3 }, elevation: 8 }}>
      <View {...glissement.panHandlers}
            style={Platform.OS === "web" ? ({ touchAction: "none", cursor: "grab" } as object) : undefined}>
        <Pressable onPress={() => poser(cranSuivant(cran))} accessibilityRole="button" accessibilityLabel={libelle}
                   style={{ alignItems: "center", paddingTop: 8, paddingBottom: 6 }} hitSlop={{ left: 80, right: 80 }}>
          <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: C.sable }} />
        </Pressable>
        <View style={[S.contenu, { paddingBottom: 8 }]}>{entete}</View>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={[S.contenu, { paddingTop: 0 }]} keyboardShouldPersistTaps="handled"
                  scrollEnabled={cran !== "replie"}>
        {children}
      </ScrollView>
    </Animated.View>
  );
}

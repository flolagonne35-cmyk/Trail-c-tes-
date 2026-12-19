// Mouvements discrets : l'écran apparaît en fondu (180 ms, comme les transitions courtes de Material
// Design 3) et les zones en chargement montrent leur forme qui pulse (« squelette ») au lieu d'une page
// vide. Rien ne bouge si le téléphone demande de réduire les animations (réglage d'accessibilité).

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, View, type DimensionValue } from "react-native";

import { C } from "../theme.ts";

function useMouvementReduit() {
  const [reduit, setReduit] = useState(false);
  useEffect(() => {
    let actif = true;
    AccessibilityInfo.isReduceMotionEnabled?.().then((v) => { if (actif) setReduit(v); }).catch(() => {});
    const abo = AccessibilityInfo.addEventListener?.("reduceMotionChanged", setReduit);
    return () => { actif = false; abo?.remove?.(); };
  }, []);
  return reduit;
}

/** Fondu et légère montée à l'apparition (changement d'écran). */
export function Apparition({ children }: { children: ReactNode }) {
  const reduit = useMouvementReduit();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: reduit ? 0 : 180, useNativeDriver: false }).start();
  }, [v, reduit]);
  return (
    <Animated.View style={{ flex: 1, opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [reduit ? 0 : 6, 0] }) }] }}>
      {children}
    </Animated.View>
  );
}

/** Bloc gris qui pulse, à la forme de ce qui va s'afficher. `label` : lu par les lecteurs d'écran. */
export function Squelette({ hauteur, largeur = "100%", rayon = 10, label }: { hauteur: number; largeur?: DimensionValue; rayon?: number; label?: string }) {
  const reduit = useMouvementReduit();
  const v = useRef(new Animated.Value(0.55)).current;
  useEffect(() => {
    if (reduit) return;
    const boucle = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 700, useNativeDriver: false }),
      Animated.timing(v, { toValue: 0.55, duration: 700, useNativeDriver: false }),
    ]));
    boucle.start();
    return () => boucle.stop();
  }, [v, reduit]);
  return (
    <View accessible={!!label} accessibilityLabel={label} accessibilityRole={label ? "progressbar" : undefined}>
      <Animated.View style={{ height: hauteur, width: largeur, borderRadius: rayon, backgroundColor: C.aire, opacity: v }} />
    </View>
  );
}

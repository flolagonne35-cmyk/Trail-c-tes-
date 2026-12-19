// Retours tactiles (vibrations légères) : un petit « clic » quand un choix est pris, un « succès »
// quand une action longue aboutit (zone gardée, parcours trouvés, GPX envoyé). Jamais en continu,
// jamais pour une simple navigation : le retour tactile doit confirmer, pas déranger (Apple, « Human
// Interface Guidelines : Playing haptics » ; Material Design 3, « Haptics »).
//
// expo-haptics : moteur haptique sur iPhone, vibreur sur Android (permission VIBRATE ajoutée seule),
// API Vibration du navigateur sur le web (Android Chrome ; Safari iOS l'ignore).
// Réglage « Vibrations » dans Mon monde → Mon coureur → Affichage ; activé par défaut.

import * as Haptics from "expo-haptics";
import { AccessibilityInfo, Platform } from "react-native";

const CLE = "trail-cotes.vibrations";

export function vibrationsActives(): boolean {
  try { return globalThis.localStorage?.getItem(CLE) !== "non"; } catch { return true; }
}

export function reglerVibrations(oui: boolean) {
  try { globalThis.localStorage?.setItem(CLE, oui ? "oui" : "non"); } catch { /* stockage refusé */ }
}

// mouvements réduits demandés par le téléphone : pas de vibration non plus (réglage d'accessibilité)
let reduit = false;
AccessibilityInfo.isReduceMotionEnabled?.().then((v) => { reduit = v; }).catch(() => {});

/** « choix » : un sélecteur change ; « cran » : un panneau se pose ; « succes » : une action aboutit. */
export function vibrer(type: "choix" | "cran" | "succes") {
  if (reduit || !vibrationsActives()) return;
  if (Platform.OS === "web" && !(typeof navigator !== "undefined" && "vibrate" in navigator)) return;
  const p = type === "succes" ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    : type === "cran" ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
      : Haptics.selectionAsync();
  p.catch(() => { /* pas de vibreur : rien à faire */ });
}

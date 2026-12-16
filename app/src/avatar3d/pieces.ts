// Vrais vêtements, chaussures et cheveux de l'avatar : objets de la bibliothèque MakeHuman (CC0),
// préparés par scripts/avatar_tenues.py (un fichier par pièce, chargé seulement si le coureur la porte).
//
// Chaque sommet d'une pièce est accroché à 3 sommets du corps (poids + petit décalage), comme dans
// MakeHuman : la pièce suit la morphologie (taille, poids, musculature) et la pose. Pour la pose, le
// sommet prend les os de ses accroches (même skinning linéaire que le corps). La texture est en
// niveaux de gris : multipliée par la couleur choisie, elle garde plis, coutures et mèches.

import type * as THREE from "three";

import type { Corps, DonneesCorps } from "./corps.ts";

export type Piece = {
  nom: string; sommets: number; triangles: number; trianglesFixes: number;
  ancres: Uint16Array; poids: Float32Array; decalages: Float32Array; uv: Float32Array; indices: Uint16Array;
  /** sommets du corps cachés sous la pièce (on ne dessine pas leurs triangles) */
  caches: Uint16Array;
  /** échelle du décalage par axe : distance entre deux sommets repères, rapportée à celle du corps de base */
  echelles: ([number, number, number] | null)[];
  texture: { cote: number; canaux: number; donnees: Uint8Array };
};

/** Lit un fichier de pièce (format décrit dans scripts/avatar_tenues.py). */
export function lirePiece(tampon: ArrayBuffer): Piece {
  const l = new DataView(tampon).getUint32(0, true);
  const e = JSON.parse(new TextDecoder().decode(new Uint8Array(tampon, 4, l))) as {
    nom: string; sommets: number; triangles: number; trianglesFixes: number; caches: number;
    echelles: ([number, number, number] | null)[]; texture: { cote: number; canaux: number };
  };
  let o = 4 + l;
  const lire = <T>(Type: { new (b: ArrayBuffer): T; BYTES_PER_ELEMENT: number }, nb: number): T => {
    o += (4 - (o % 4)) % 4;
    const t = new Type(tampon.slice(o, o + nb * Type.BYTES_PER_ELEMENT));
    o += nb * Type.BYTES_PER_ELEMENT;
    return t;
  };
  const n = e.sommets;
  const ancres = lire(Uint16Array, n * 3), poids = lire(Float32Array, n * 3), decalages = lire(Float32Array, n * 3);
  const uv = lire(Float32Array, n * 2), indices = lire(Uint16Array, e.triangles * 3), caches = lire(Uint16Array, e.caches);
  const donnees = lire(Uint8Array, e.texture.cote * e.texture.cote * e.texture.canaux);
  return { nom: e.nom, sommets: n, triangles: e.triangles, trianglesFixes: e.trianglesFixes, ancres, poids, decalages, uv, indices,
           caches, echelles: e.echelles, texture: { ...e.texture, donnees } };
}

/** Pièces portées : haut, bas, chaussures, coiffure, sourcils et cils. */
export function piecesDe(c: Corps): string[] {
  const res = [c.haut, c.bas, "chaussures", "sourcils", "cils"];
  if (c.coupe !== "rases") res.push(`cheveux-${c.coupe}`);
  return res;
}

/** Les cheveux (et sourcils, cils) sont des mèches découpées dans la texture : on les dessine avec leur transparence. */
export const estCheveux = (nom: string) => nom.startsWith("cheveux") || nom === "sourcils" || nom === "cils";

/**
 * Sommets de la pièce sur le corps réglé (`repos`, au repos) puis posé (`matrices` des os, ou rien
 * au repos). Résultat en décimètres dans `sortie` (n×3).
 */
export function placerPiece(d: DonneesCorps, repos: Float32Array, p: Piece, matrices: THREE.Matrix4[] | null, sortie: Float32Array,
                            corrections: Float32Array | null = null): Float32Array {
  // échelle par axe : le décalage grandit ou rétrécit avec le corps (MakeHuman, x_scale / y_scale / z_scale)
  const s = [0, 1, 2].map((k) => {
    const e = p.echelles[k];
    if (!e || e[2] < 1e-6) return 1;
    const v = Math.abs(repos[e[0] * 3 + k] - repos[e[1] * 3 + k]) / e[2];
    return Number.isFinite(v) && v > 0.3 && v < 3 ? v : 1;
  });
  const m = matrices?.map((x) => x.elements);
  for (let i = 0; i < p.sommets; i++) {
    let x = p.decalages[i * 3] * s[0], y = p.decalages[i * 3 + 1] * s[1], z = p.decalages[i * 3 + 2] * s[2];
    for (let k = 0; k < 3; k++) {
      const a = p.ancres[i * 3 + k], w = p.poids[i * 3 + k];
      x += w * repos[a * 3]; y += w * repos[a * 3 + 1]; z += w * repos[a * 3 + 2];
    }
    if (corrections) { x += corrections[i * 3]; y += corrections[i * 3 + 1]; z += corrections[i * 3 + 2]; }
    if (!m) { sortie[i * 3] = x; sortie[i * 3 + 1] = y; sortie[i * 3 + 2] = z; continue; }
    // os du sommet : ceux de ses accroches, pondérés
    let sx = 0, sy = 0, sz = 0;
    for (let k = 0; k < 3; k++) {
      const a = p.ancres[i * 3 + k], w = p.poids[i * 3 + k];
      if (!w) continue;
      for (let j = 0; j < 4; j++) {
        const f = (w * d.poidsOs[a * 4 + j]) / 255;
        if (!f) continue;
        const e = m[d.osDe[a * 4 + j]];
        sx += f * (e[0] * x + e[4] * y + e[8] * z + e[12]);
        sy += f * (e[1] * x + e[5] * y + e[9] * z + e[13]);
        sz += f * (e[2] * x + e[6] * y + e[10] * z + e[14]);
      }
    }
    // les poids d'accroche ne somment pas toujours à 1 (MakeHuman) : on garde la proportion
    const total = p.poids[i * 3] + p.poids[i * 3 + 1] + p.poids[i * 3 + 2];
    const k = total > 1e-6 ? 1 / total : 1;
    sortie[i * 3] = sx * k; sortie[i * 3 + 1] = sy * k; sortie[i * 3 + 2] = sz * k;
  }
  return sortie;
}

/** Triangles du corps encore visibles : ceux dont aucun sommet n'est caché par une pièce portée. */
export function trianglesVisibles(d: DonneesCorps, pieces: Piece[]): Uint16Array {
  const cache = new Uint8Array(d.sommets);
  for (const p of pieces) for (const i of p.caches) cache[i] = 1;
  const res: number[] = [];
  for (let t = 0; t < d.indices.length; t += 3) {
    const a = d.indices[t], b = d.indices[t + 1], c = d.indices[t + 2];
    if (!cache[a] && !cache[b] && !cache[c]) res.push(a, b, c);
  }
  return Uint16Array.from(res);
}

/** Pixels RGBA de la texture (luminance répétée, opacité si présente). */
export function pixelsRGBA(t: Piece["texture"]): Uint8Array {
  const n = t.cote * t.cote;
  const res = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const l = t.donnees[i * t.canaux];
    res[i * 4] = l; res[i * 4 + 1] = l; res[i * 4 + 2] = l;
    res[i * 4 + 3] = t.canaux > 1 ? t.donnees[i * t.canaux + 1] : 255;
  }
  return res;
}

// Casquette sur de vrais cheveux : sous la calotte, les cheveux sont plaqués par le tissu. Les
// sommets au-dessus du bord sont ramenés à l'intérieur de la calotte (sinon ils la traversent) ; une
// mèche qui part du crâne garde donc toute sa partie qui pend sous le bord (nuque, queue de cheval,
// cheveux longs), comme en vrai.
/** Bord de la calotte : hauteur sous le sommet du crâne, en rayons de tête (voir scene.ts). */
export const BORD_CASQUETTE = 0.74;
export type Calotte = { cx: number; cy: number; cz: number; rayon: number; elargi: number; yBord: number };
/**
 * Décalages (au repos, n×3) qui ramènent dans la calotte (ellipsoïde : `rayon`, × `elargi` à
 * l'horizontale, 95 % pour rester sous le tissu) les sommets situés au-dessus du bord.
 */
export function plaquerSousCasquette(pos: Float32Array, k: Calotte): Float32Array {
  const corr = new Float32Array(pos.length);
  const max = 0.95 * k.rayon;
  for (let i = 0; i < pos.length; i += 3) {
    if (pos[i + 1] <= k.yBord) continue;
    const dx = pos[i] - k.cx, dy = pos[i + 1] - k.cy, dz = pos[i + 2] - k.cz;
    const l = Math.hypot(dx / k.elargi, dy, dz / k.elargi);
    if (l <= max) continue;
    const f = max / l - 1;
    corr[i] = dx * f; corr[i + 1] = dy * f; corr[i + 2] = dz * f;
  }
  return corr;
}
/** Plus grande distance horizontale à l'axe (cx, cz) des sommets entre les hauteurs y0 et y1. */
export function rayonHorizontal(pos: Float32Array, cx: number, cz: number, y0: number, y1: number): number {
  let r = 0;
  for (let i = 0; i < pos.length; i += 3) {
    if (pos[i + 1] < y0 || pos[i + 1] > y1) continue;
    r = Math.max(r, Math.hypot(pos[i] - cx, pos[i + 2] - cz));
  }
  return r;
}

// Casquette sur de vrais cheveux, avec le vrai corps : rien ne traverse la calotte, et les cheveux
// qui pendent sous le bord (longs, queue de cheval) restent en place.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { corpsPour, lireCorps, morphoser, poidsCibles } from "./corps.ts";
import { lirePiece, placerPiece, plaquerSousCasquette } from "./pieces.ts";
import { calotteSurCheveux, reperes } from "./scene.ts";

const lire = (f: string) => { const b = readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const d = lireCorps(lire("public/avatar/corps.bin"));

test("casquette : calotte à l'échelle des cheveux, mèches sous le bord gardées", () => {
  for (const qui of ["femme", "homme"] as const) {
    const repos = morphoser(d, poidsCibles(corpsPour(qui), d.nomsCibles));
    const r = reperes(repos, d);
    for (const [nom, pendentMin] of [["cheveux-longs", 0.4], ["cheveux-attaches", 0.3], ["cheveux-courts", 0], ["cheveux-afro", 0]] as const) {
      const p = lirePiece(lire(`public/avatar/pieces/${nom}.bin`));
      const pos = placerPiece(d, repos, p, null, new Float32Array(p.sommets * 3));
      const k = calotteSurCheveux(r, pos);
      // le bord passe dans les cheveux (pas au-dessus, pas sous le menton) : erreur d'unités sinon
      let dessus = 0;
      for (let i = 1; i < pos.length; i += 3) if (pos[i] > k.yBord) dessus++;
      const n = pos.length / 3;
      assert.ok(dessus > 0.05 * n, `${qui} ${nom} : aucun cheveu sous la calotte (${dessus}/${n})`);
      assert.ok(n - dessus >= pendentMin * n, `${qui} ${nom} : ${n - dessus}/${n} sous le bord`);
      assert.ok(k.elargi >= 1 && k.elargi <= 1.3);
      const apres = placerPiece(d, repos, p, null, new Float32Array(p.sommets * 3), plaquerSousCasquette(pos, k));
      for (let i = 0; i < apres.length; i += 3) {
        if (pos[i + 1] <= k.yBord) continue;
        const l = Math.hypot((apres[i] - k.cx) / k.elargi, apres[i + 1] - k.cy, (apres[i + 2] - k.cz) / k.elargi);
        assert.ok(l <= k.rayon * 0.951, `${qui} ${nom} : un cheveu traverse la calotte`);
      }
    }
  }
});

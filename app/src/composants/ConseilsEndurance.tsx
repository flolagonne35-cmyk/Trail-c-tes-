// Crampes et ventre en course longue (idée de Théo, 19/12) : ce que dit la recherche, en clair.
//
// Sources :
// - Schwellnus et al. 2011, Br J Sports Med 45 (8) : 210 triathlètes d'Ironman suivis ; les crampes ne
//   sont liées ni à la déshydratation ni au sodium du sang, mais à une allure plus rapide que prévu et à
//   des crampes passées → théorie « neuromusculaire » (muscle fatigué, contrôle nerveux déréglé).
// - Schwellnus 2009, Br J Sports Med 43 (6) : revue, l'étirement doux du muscle arrête la crampe.
// - Miller et al. 2010, Med Sci Sports Exerc 42 (5) : jus de cornichon, crampe soulagée en ≈ 85 s contre
//   ≈ 134 s avec de l'eau, trop vite pour une absorption : réflexe venu de la bouche.
// - Tiller et al. 2019 (ISSN, position sur l'ultra) : troubles digestifs très fréquents en ultra ; ne pas
//   boire au-delà de la soif (hyponatrémie), sodium surtout utile aux gros transpirants, à la chaleur.
// - Jeukendrup 2017, Sports Med 47 (S1) « Training the Gut for Athletes » : l'intestin s'entraîne ;
//   monter les glucides peu à peu sur plusieurs semaines, à l'allure et avec les produits du jour J.

import { Text, View } from "react-native";

import { S, C } from "../theme.ts";

function Bloc({ titre, lignes }: { titre: string; lignes: string[] }) {
  return (
    <View style={[S.carte, { gap: 8 }]}>
      <Text style={S.fort}>{titre}</Text>
      {lignes.map((l) => (
        <Text key={l} style={[S.petit, { color: C.encre }]}>• {l}</Text>
      ))}
    </View>
  );
}

/** `dureeH` : durée prévue ; les conseils de ventre ne s'affichent qu'au-delà de 2 h 30 (là où l'on mange beaucoup). */
export function ConseilsEndurance({ dureeH }: { dureeH: number }) {
  return (
    <>
      {dureeH > 2.5 && (
        <Bloc titre="Entraîner ton ventre (course longue)" lignes={[
          "L'intestin s'entraîne comme les jambes : à chaque sortie longue, mange et bois comme le jour J, avec les mêmes gels, barres et boissons.",
          "Monte peu à peu : par exemple 40 g de glucides par heure, puis 60, puis 80 au fil des semaines. Ne découvre jamais un produit le jour de la course.",
          "Fais une ou deux sorties longues à l'allure de course en mangeant : le ventre digère moins bien quand on court vite que quand on trottine.",
          "En ultra, les maux de ventre sont très fréquents. Le salé (bouillon, chips, pain) et le solide aident après 4 à 5 h de gels.",
          "Bois selon ta soif, sans te forcer : trop boire dilue le sodium du sang (hyponatrémie), un vrai danger sur les longues courses.",
        ]} />
      )}
      <Bloc titre="Crampes : ce qui marche vraiment" lignes={[
        "Pendant une crampe : arrête-toi et étire doucement le muscle (mollet : talon vers le sol ; cuisse : genou plié, pied vers les fesses). Elle passe en général en une à deux minutes.",
        "Le jus de cornichon ou une gorgée très salée ou acide peut la couper plus vite : c'est un réflexe de la bouche, pas le sel qui arrive dans le muscle.",
        "La cause principale est la fatigue du muscle, pas le manque d'eau ou de sel : les crampes viennent surtout quand on part plus vite que prévu, ou sur un terrain que les jambes n'ont pas préparé.",
        "Pour les éviter : pars à ton allure, entraîne-toi sur le même relief que la course (côtes, descentes), et fais du renforcement (mollets, cuisses).",
        "Le sel reste utile si tu transpires beaucoup ou s'il fait chaud (traces blanches sur la casquette) : c'est déjà compté dans ton plan, avec le réglage du sodium.",
        "Crampes fréquentes, au repos ou la nuit : parles-en à un médecin.",
      ]} />
    </>
  );
}

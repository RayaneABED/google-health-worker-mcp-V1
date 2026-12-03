// Les sources du programme : ce qu'on a pris à chaque tradition et à chaque étude, et pourquoi.
// C'est la colonne vertébrale du programme : rien ici n'est décoratif.

const SCIENCE = [
  { o: '🇯🇵', w: 'Japon, Tohoku', take: '10 jours à l’eau, vitamines, puis 5 jours de reprise', why: 'Le protocole de référence de ton premier jeûne.', apply: 'Jeûne 1 : du 2 déc. à 22 h au 12 déc. à 22 h, reprise du 13 au 17.' },
  { o: '🇨🇳', w: 'Chine, jeûne de 10 jours', take: 'Du sel tous les jours pendant le jeûne', why: 'Les chercheurs le recommandent. La cétose devient stable entre le 3e et le 6e jour.', apply: 'Environ 1 cuillère à café de sel par jour, réparti comme tu veux.' },
  { o: '🇩🇪', w: 'Buchinger, 1 422 sujets', take: 'Une reprise par paliers, sans brusquer', why: 'C’est ce qui protège les résultats du jeûne (Wilhelmi de Toledo, 2019).', apply: 'Rupture à l’eau puis au bouillon, 5 jours de paliers avant les repas fixes.' },
  { o: '🇬🇧', w: 'Pietzner, 2024', take: 'Des jeûnes de 5 jours ou plus', why: 'Les effets du jeûne n’apparaissent qu’après 3 jours, et le muscle perdu revient à la reprise.', apply: 'Ne romps jamais avant 72 h : le vrai travail commence là.' },
  { o: '🇯🇵', w: 'Kondo, 2009', take: '1 à 2 cuillères à soupe de vinaigre de cidre par jour', why: 'Chez des Japonais obèses, il a fait baisser le poids et la graisse viscérale en 12 semaines.', apply: 'Dans le repas 1 (concombre au vinaigre), les jours où tu manges.' },
  { o: '🇯🇵', w: 'Nagao, 2005', take: 'Thé vert tous les jours', why: 'Ses catéchines font baisser la graisse corporelle.', apply: 'Autorisé pendant le jeûne, chaque matin le reste du temps.' },
  { o: '☕', w: 'Café noir', take: 'Le matin, à jeun', why: 'Il fait monter les cétones (Vandenberghe, 2017).', apply: 'Autorisé pendant le jeûne, sans sucre ni lait.' },
  { o: '🫚', w: 'Gingembre', take: 'Un croc ou une tisane', why: 'Il augmente la dépense d’énergie après le repas et réduit la faim (Mansour, 2012).', apply: 'Tisane pendant le jeûne, cru dans les repas ensuite.' },
  { o: '🌶️', w: 'Piment', take: 'Dans chaque plat', why: 'Ses capsinoïdes activent la graisse brune (Yoneshiro, 2012).', apply: 'Dans le repas 2, dès la reprise complète.' },
  { o: '🇰🇷', w: 'Corée', take: 'Kimchi, si tu en trouves', why: 'Il a réduit la masse grasse dans un essai (Kim, 2011).', apply: 'Une portion avec le repas 2, en sèche.' },
  { o: '🏜️', w: 'Touaregs', take: 'Atay sans sucre (3 verres), frugalité, longues marches', why: 'La sobriété et l’effort long, chaque jour, sans excuse.', apply: 'Atay autorisé pendant le jeûne ; la marche commando lestée du soir.' },
  { o: '🕌', w: 'Sunna', take: 'Jeûnes du lundi et du jeudi, jours blancs, jeûne de Dāwūd, rupture à l’eau', why: 'La rupture à l’eau est une sunna quand il n’y a pas de dattes, et elle respecte ton zéro sucre (Abū Dāwūd, at-Tirmidhī).', apply: 'Sèche 1 : lundi, jeudi et jours blancs ; sèche 2 : un jour sur deux.' },
  { o: '🇯🇵', w: 'Musculation japonaise', take: 'KAATSU (flux sanguin restreint) et Tabata', why: 'Du muscle avec des charges légères, et le protocole 20 s / 10 s qui a fait monter la VO₂max en 6 semaines (Tabata, 1996).', apply: 'KAATSU à la salle, Tabata le soir en sèche.' },
];

// Pendant le jeûne à l'eau : ce que tu as le droit de prendre. Tu choisis quand.
const FAST_OK = [
  { n: 'Eau', d: 'Plate ou gazeuse, à volonté.' },
  { n: 'Sel', d: 'Environ 1 cuillère à café par jour au total (🇨🇳). Il évite maux de tête, crampes et vertiges ; une pincée avant l’effort tient ta tension.' },
  { n: 'Café noir', d: 'Le matin, à jeun (☕) : il fait monter les cétones. 2 tasses au plus, pas après 16 h.' },
  { n: 'Thé vert ou atay sans sucre', d: 'Catéchines (🇯🇵 Nagao) ; l’atay à la menthe des Touaregs, 3 verres (🏜️).' },
  { n: 'Tisane de gingembre', d: 'Contre les vagues de faim (🫚).' },
  { n: 'Créatine', d: '5 g par jour dans de l’eau : zéro calorie, elle protège ta force.' },
  { n: 'Vitamines du protocole', d: 'B1, potassium, magnésium : uniquement selon ton médecin (🇯🇵 Tohoku).' },
];
const FAST_NO = ['Sucre, miel, sirop', 'Édulcorants, boissons zéro, chewing-gum : ils entretiennent l’envie de sucre', 'Lait, jus, smoothie, bouillon avant la rupture', 'Compléments qui ont des calories (protéines, BCAA)'];

// Les multiplicateurs : ce qui rend chaque heure de jeûne plus puissante.
const FAST_AMP = [
  { t: 'Passe le cap des 72 h', d: 'Les effets du jeûne sur les protéines du corps n’apparaissent qu’après 3 jours (🇬🇧 Pietzner, 2024), et la cétose devient stable entre le 3e et le 6e jour (🇨🇳). Rompre avant, c’est avoir souffert pour rien.' },
  { t: 'Café noir au réveil', d: 'La caféine fait monter les cétones dans le sang (Vandenberghe, 2017). Le matin seulement : après 16 h, elle te vole ta nuit.' },
  { t: 'Bouge à jeun, longtemps', d: 'L’effort long et modéré brûle le gras directement et pousse le foie à fabriquer plus de cétones. C’est la marche des Touaregs, version lestée.' },
  { t: 'Soulève lourd, même à jeun', d: 'Le muscle sollicité est le muscle gardé. Pietzner a mesuré que la masse maigre perdue revient à la reprise : ta séance du matin garde le signal allumé.' },
  { t: 'Le sel, tous les jours', d: 'En cétose, les reins évacuent beaucoup de sodium. Sans sel : maux de tête, vertiges, force en chute. C’est la recommandation des chercheurs chinois.' },
  { t: 'Le froid', d: 'Une douche froide de 2 à 3 minutes fait monter la noradrénaline et réveille la graisse brune. La noradrénaline est aussi ce qui garde ton métabolisme haut pendant le jeûne (Zauner, 2000).' },
  { t: 'Tes nuits', d: 'Le jeûne multiplie la sécrétion d’hormone de croissance (environ 5 fois en 2 jours, Ho, 1988), et ses pics arrivent pendant le sommeil profond. Elle protège ton muscle.' },
  { t: 'Thé vert et gingembre', d: 'Les catéchines du thé vert (Nagao) et le gingembre (Mansour) : moins de faim, plus de gras utilisé, sans une calorie.' },
  { t: 'Chaque vague de faim = un dhikr', d: 'Une vague de faim dure 20 à 30 minutes. Dis « subḥāna Llāh wa bi-ḥamdih » jusqu’à ce qu’elle passe : la faim devient un rappel au lieu d’une faiblesse.' },
  { t: 'Prépare la sortie', d: 'Les résultats se perdent à la reprise, pas pendant le jeûne : paliers stricts, comme chez Buchinger (1 422 sujets) et à Tohoku. Le bouillon se prépare la veille.' },
];

// Le programme du 2 décembre au 31 janvier, phase par phase.
const PHASES = [
  {
    id: 'fast1', k: 'water', name: 'Jeûne à l’eau', from: '2026-12-02', to: '2026-12-12', color: 'var(--p-water)',
    goal: `10 jours à l’eau façon Tohoku : vider les réserves de sucre, basculer le corps sur les graisses, casser l’habitude du sucre et remettre l’appétit à zéro.`,
    food: [`Rien à manger. Tu as le droit à : eau, sel (environ 1 c. à café par jour), café noir le matin, thé vert ou atay sans sucre, tisane de gingembre, créatine`, `Vitamine B1, potassium, magnésium : selon ton médecin`, `Rupture le 12 déc. à 22 h : à l’eau, puis 300 ml de bouillon`],
    train: [`Salle chaque matin en mode jeûne : séance complète, charges à 85 %, jamais à l’échec`, `Le soir : épreuve le 3 déc., puis marche commando lestée et endurance, calculées sur tes résultats`],
    expect: `Les 3 premiers jours sont les plus durs : faim par vagues, parfois mal de tête (souvent le sel). Ensuite la faim baisse nettement. Sur la balance, la perte est rapide : beaucoup d’eau et de glycogène au début, puis environ 0,25 à 0,35 kg de gras par jour.`,
    watch: `Arrête et appelle ton médecin si : palpitations, malaise, vertiges qui ne passent pas en t’asseyant, confusion, vomissements, douleur dans la poitrine. Pas d’effort maximal après le 2e jour.`,
  },
  {
    id: 're1', k: 'refeed', name: 'Reprise progressive', from: '2026-12-13', to: '2026-12-17', color: 'var(--p-refeed)',
    goal: `Réveiller la digestion par paliers (Buchinger, Tohoku) et refaire les réserves sans reprendre de gras.`,
    food: [`J1 : bouillon de poulet salé, 2 à 3 bols`, `J2 : bouillon et 2 œufs`, `J3 : 4 œufs, fromage blanc, légumes bien cuits`, `J4 : demi-portion de poulet et légumes, 4 œufs`, `J5 : repas fixe complet`],
    train: [`Salle en mode jeûne les 3 premiers jours, puis en construction`, `Le soir : marche commando lestée et endurance`],
    expect: `La balance remonte de 1 à 3 kg : c’est l’eau et le glycogène qui reviennent. Le gras perdu, lui, ne revient pas. Mange lentement, mâche longtemps.`,
    watch: `Après un jeûne de 10 jours, remanger trop vite peut provoquer un déséquilibre grave des minéraux (syndrome de renutrition). Respecte les paliers et parles-en à ton médecin.`,
  },
  {
    id: 's1', k: 'seat', name: 'Sèche 1', from: '2026-12-18', to: '2027-01-02', color: 'var(--p-cut)',
    goal: `Perdre du gras chaque semaine en gardant tout ton muscle : repas fixes, jeûnes de sunna, et le soir le plus dur du programme.`,
    food: [`Repas 1 : 6 œufs durs, 250 g de fromage blanc 0 %, concombre et vinaigre de cidre (🇯🇵 Kondo), gingembre, créatine`, `Repas 2 : 500 g de poulet, une boîte de sardines ou de maquereau, 400 g de légumes verts, piment (capsinoïdes), kimchi si tu en trouves, 250 g de fromage blanc`, `Environ 1 825 kcal et 263 g de protéines par jour`, `Jeûne le lundi, le jeudi et les jours blancs de Rajab (23, 24 et 25 déc.) : suḥūr avant le fajr, ifṭār à l’eau au maghrib`, `Zéro sucre, zéro féculent`],
    train: [`Salle le matin : puissance, force, muscle, KAATSU`, `Jusqu’au 22 déc. : t’arrêter 2 répétitions avant l’échec ; à partir du 23 : échec sur la dernière série`, `Le soir : épreuve le 18 déc., puis Tabata, 30/30, côtes, circuit guerrier, marche du Touareg lestée`],
    expect: `Une perte régulière d’environ 0,6 à 1,1 kg par semaine. La force doit tenir ou monter : si elle baisse plusieurs séances de suite, il te manque du sel ou du repos.`,
    watch: `Douleur articulaire qui dure plus de 48 h : on adapte la séance du soir, on ne la saute pas.`,
  },
  {
    id: 'fast2', k: 'water', name: 'Jeûne à l’eau 2', from: '2027-01-03', to: '2027-01-07', color: 'var(--p-water)',
    goal: `5 jours à l’eau (🇬🇧 Pietzner : 5 jours ou plus), du 2 janv. à 22 h au 7 janv. à 22 h, pour relancer la perte.`,
    food: [`Les mêmes règles que le premier jeûne : eau, sel, café noir, thé vert ou atay, gingembre, créatine`],
    train: [`Salle en mode jeûne`, `Le soir : marche commando lestée et endurance`],
    expect: `Ton corps connaît déjà le chemin : la bascule vers les graisses est en général plus rapide la deuxième fois.`,
    watch: `Les mêmes signaux d’arrêt. Note ta pesée chaque matin pour suivre l’eau qui part.`,
  },
  {
    id: 're2', k: 'refeedS', name: 'Reprise courte', from: '2027-01-08', to: '2027-01-09', color: 'var(--p-refeed)',
    goal: `Revenir aux repas fixes en deux jours.`,
    food: [`J1 : bouillon et 2 à 4 œufs`, `J2 : repas fixe complet`],
    train: [`Salle en mode jeûne le premier jour`, `Le soir : marche commando lestée`],
    expect: `Remontée d’eau normale sur la balance.`,
    watch: `Mange lentement.`,
  },
  {
    id: 's2', k: 'seat', name: 'Sèche 2', from: '2027-01-10', to: '2027-01-31', color: 'var(--p-cut)',
    goal: `Finir la transformation en plein Shaʿbān : défini, sec, et prêt pour le Ramadan.`,
    food: [`Repas fixes, vinaigre, piment, gingembre, thé vert`, `Jeûne de Dāwūd : un jour sur deux (le jeûne le plus aimé d’Allah, selon le hadith rapporté par al-Bukhārī et Muslim)`],
    train: [`Salle à l’échec sur la dernière série`, `Le soir : Tabata, 30/30, côtes, circuit guerrier ; épreuves les 17 et 31 janv.`],
    expect: `Une perte plus lente mais plus visible : les muscles se dessinent. Le point de contrôle du 31 janvier mesure tout le chemin.`,
    watch: `Garde la régularité : c’est elle qui permet de tenir un jour sur deux de jeûne.`,
  },
];

const CHECKS_INFO = `À chaque point de contrôle : poids, tour de taille, tractions au maximum, squat 5 répétitions maximum, saut, rameur 500 m, et trois photos (face, profil, dos) avec la même lumière. Le soir : l’épreuve (Cooper 12 min, pompes, gainage).`;

// Les paliers du jeûne à l'eau, en heures depuis le dernier repas (le 2 déc. à 22 h pour le premier).
const FAST_PHASES = [
  { h: 0, name: 'Fin de digestion', body: `Ton sucre sanguin et ton insuline redescendent. Le foie commence à puiser dans ses réserves de sucre (glycogène).`, feel: `Rien de spécial : c’est une nuit normale.` },
  { h: 12, name: 'Réserves de sucre en baisse', body: `Le foie vide son glycogène. Les graisses deviennent le carburant principal de tes muscles. Le café noir du matin accélère la bascule.`, feel: `La faim arrive par vagues aux heures habituelles de tes repas. Chaque vague passe en 20 à 30 minutes.` },
  { h: 24, name: 'Entrée en cétose', body: `Le foie fabrique des corps cétoniques à partir de tes graisses. Le cerveau commence à les utiliser à la place du sucre. Tu perds beaucoup d’eau, et du sodium avec elle : c’est là que le sel devient obligatoire (🇨🇳).`, feel: `Mal de tête possible : c’est souvent le sel qui manque. Fatigue en fin de journée.` },
  { h: 48, name: 'Cétose installée', body: `Les corps cétoniques montent nettement. L’hormone de croissance est sécrétée environ 5 fois plus qu’en temps normal (Ho, 1988) : c’est elle qui protège tes muscles.`, feel: `Pour beaucoup, la faim baisse nettement et l’esprit devient plus clair.` },
  { h: 72, name: 'Le vrai jeûne commence', body: `Les effets du jeûne sur les protéines du corps n’apparaissent qu’à partir d’ici (🇬🇧 Pietzner, 2024). La dégradation des protéines diminue : le corps protège le muscle. La cétose se stabilise entre le 3e et le 6e jour (🇨🇳).`, feel: `Attention aux vertiges en te levant : lève-toi lentement, garde le sel.` },
  { h: 84, name: 'Métabolisme en alerte', body: `La noradrénaline a plus que doublé et ta dépense au repos est plus haute qu’au premier jour (Zauner, 2000) : le corps ne ralentit pas, il chasse.`, feel: `Énergie stable, esprit vif. C’est le moment où beaucoup se sentent les plus forts.` },
  { h: 120, name: 'Jeûne prolongé', body: `Perte de gras régulière, autour de 0,25 à 0,35 kg par jour pour ton gabarit. C’est la durée minimale qui compte selon Pietzner : 5 jours.`, feel: `Moins de force explosive : reste sur des charges modérées, tiens la technique.` },
  { h: 168, name: 'Une semaine', body: `Ce que Pietzner a mesuré chez des volontaires à 7 jours : des changements profonds dans près d’un tiers des protéines du sang. Tu es au-delà.`, feel: `Le jeûne devient une routine : protège ta tension, garde le sel.` },
  { h: 216, name: 'Préparer la reprise', body: `Les derniers jours. La reprise doit être très progressive pour éviter le syndrome de renutrition : paliers stricts (🇩🇪 Buchinger, 🇯🇵 Tohoku).`, feel: `Prépare ton bouillon la veille de la rupture.` },
  { h: 240, name: 'Rupture', body: `10 jours, comme à Tohoku. Romps à l’eau, comme le Prophète ﷺ quand il n’avait pas de dattes, puis un bol de bouillon chaud, bu lentement.`, feel: `Mâche, attends, écoute ton ventre. Le programme continue demain matin.` },
];

const FAST_ALERT = `Arrête le jeûne et appelle ton médecin (ou le 15) si tu as des palpitations, un malaise, une confusion, une perte de connaissance, des vomissements ou une douleur dans la poitrine.`;

// Comment l'app décide « feu vert » ou « allège » sans score.
const SIGNALS_INFO = `Pas de score inventé : l’app compare quatre mesures de ta nuit à ta propre normale. La VFC (au-dessus de ta normale = reposé, plus de 12 % en dessous = sous tension), le cœur au repos (plus de 4 bpm au-dessus = alerte), la durée de sommeil (moins de 6 h = court) et la respiration (une respiration par minute de plus = alerte). Aucun signal d’alerte : feu vert. Un signal : séance normale, à l’écoute. Deux ou plus : allège la séance et soigne ta nuit.`;

// Le programme du 2 décembre au 31 janvier, phase par phase.
const PHASES = [
  {
    id: 'fast1', k: 'water', name: 'Jeûne à l’eau', from: '2026-12-02', to: '2026-12-11', color: 'var(--p-water)',
    goal: `Vider les réserves de sucre, basculer le corps sur les graisses, casser l’habitude du sucre et remettre l’appétit à zéro.`,
    food: [`Eau : environ 3,5 L par jour, et 1/4 de cuillère à café de sel 4 fois dans la journée`, `Café noir, thé vert, tisane de gingembre, sans sucre`, `Créatine 5 g`, `Vitamine B1, potassium, magnésium : selon ton médecin`],
    train: [`Dès le 3 déc. : bloc force seulement, 2 séries, charge modérée`, `Marche 60 minutes le soir, allure facile`],
    expect: `Les 3 premiers jours sont les plus durs : faim par vagues, parfois mal de tête (souvent le sel). Ensuite la faim baisse nettement. Sur la balance, la perte est rapide : beaucoup d’eau et de glycogène au début, puis environ 0,25 à 0,35 kg de gras par jour.`,
    watch: `Arrête et appelle ton médecin si : palpitations, malaise, vertiges qui ne passent pas en t’asseyant, confusion, vomissements, douleur dans la poitrine. Pas d’effort maximal pendant cette phase.`,
  },
  {
    id: 're1', k: 'refeed', name: 'Reprise progressive', from: '2026-12-12', to: '2026-12-16', color: 'var(--p-refeed)',
    goal: `Réveiller la digestion sans brusquer le corps, et refaire les réserves sans reprendre de gras.`,
    food: [`J1 : bouillon de poulet salé, 2 à 3 bols`, `J2 : bouillon et 2 œufs`, `J3 : 4 œufs, fromage blanc, légumes bien cuits`, `J4 : demi-portion de poulet et légumes, 4 œufs`, `J5 : repas fixe complet`],
    train: [`Bloc force, 2 séries, charge modérée`, `Marche 60 minutes`],
    expect: `La balance remonte de 1 à 3 kg : c’est l’eau et le glycogène qui reviennent. Le gras perdu, lui, ne revient pas. Mange lentement, mâche longtemps.`,
    watch: `Après un jeûne de 10 jours, remanger trop vite peut provoquer un déséquilibre grave des minéraux (syndrome de renutrition). Respecte les paliers et parles-en à ton médecin.`,
  },
  {
    id: 's1', k: 'seat', name: 'Sèche 1', from: '2026-12-17', to: '2027-01-02', color: 'var(--p-cut)',
    goal: `Perdre du gras régulièrement en gardant tout ton muscle, avec deux repas fixes et des jeûnes de sunna.`,
    food: [`Repas 1 : 6 œufs durs, 250 g de fromage blanc 0 %, concombre et vinaigre de cidre, gingembre, créatine`, `Repas 2 : 500 g de poulet, une boîte de sardines ou de maquereau, 400 g de légumes verts, 250 g de fromage blanc`, `Environ 1 870 kcal et 250 g de protéines par jour`, `Jeûne le lundi, le jeudi et les jours blancs (23, 24 et 25 déc.) : suḥūr avant le fajr, ifṭār au maghrib`, `Zéro sucre, zéro féculent`],
    train: [`Salle le matin : puissance, force, muscle, KAATSU`, `Jusqu’au 22 déc. : t’arrêter 2 répétitions avant l’échec`, `À partir du 23 déc. : échec sur la dernière série, rest-pause`, `Cardio du soir : 2 Tabata, marche en pente le mercredi et le samedi, marche lestée le dimanche`],
    expect: `Une perte régulière d’environ 0,6 à 1,1 kg par semaine. La force doit tenir ou monter : si elle baisse plusieurs séances de suite, il te manque du sommeil ou du sel.`,
    watch: `Le sommeil : 6 h au lit, c’est trop peu pour protéger le muscle en déficit. Vise un coucher à 23:00.`,
  },
  {
    id: 'fast2', k: 'water', name: 'Jeûne à l’eau 2', from: '2027-01-03', to: '2027-01-07', color: 'var(--p-water)',
    goal: `Un deuxième passage en cétose, plus court, pour relancer la perte et entretenir la discipline.`,
    food: [`Les mêmes règles que le premier jeûne : eau, sel, café, thé, gingembre, créatine`],
    train: [`Bloc force léger, 2 séries`, `Marche 60 minutes`],
    expect: `Ton corps connaît déjà le chemin : la bascule vers les graisses est en général plus rapide la deuxième fois.`,
    watch: `Les mêmes signaux d’arrêt. Note ta pesée chaque matin pour suivre l’eau qui part.`,
  },
  {
    id: 're2', k: 'refeedS', name: 'Reprise courte', from: '2027-01-08', to: '2027-01-09', color: 'var(--p-refeed)',
    goal: `Revenir aux repas fixes en deux jours.`,
    food: [`J1 : bouillon et 2 à 4 œufs`, `J2 : repas fixe complet`],
    train: [`Bloc force léger`, `Marche 60 minutes`],
    expect: `Remontée d’eau normale sur la balance.`,
    watch: `Mange lentement.`,
  },
  {
    id: 's2', k: 'seat', name: 'Sèche 2', from: '2027-01-10', to: '2027-01-31', color: 'var(--p-cut)',
    goal: `Finir la transformation : défini, sec, et prêt pour le Ramadan.`,
    food: [`Repas fixes`, `Jeûne de Dāwūd : un jour sur deux (le jeûne le plus aimé d’Allah, selon le hadith rapporté par al-Bukhārī et Muslim)`],
    train: [`Salle à l’échec sur la dernière série`, `Cardio du soir`],
    expect: `Une perte plus lente mais plus visible : les muscles se dessinent. Le point de contrôle du 31 janvier mesure tout le chemin.`,
    watch: `Garde la régularité du sommeil : c’est elle qui permet de tenir un jour sur deux de jeûne.`,
  },
];

const CHECKS_INFO = `À chaque point de contrôle : poids, tour de taille, pompes et tractions au maximum, squat 5 répétitions maximum, saut, rameur 500 m, et trois photos (face, profil, dos) avec la même lumière.`;

// Les paliers du jeûne à l'eau, en heures depuis le dernier repas.
const FAST_PHASES = [
  { h: 0, name: 'Fin de digestion', body: `Ton sucre sanguin et ton insuline redescendent. Le foie commence à puiser dans ses réserves de sucre (glycogène).`, feel: `Rien de spécial : c’est une nuit normale.` },
  { h: 12, name: 'Réserves de sucre en baisse', body: `Le foie vide son glycogène. Les graisses deviennent le carburant principal de tes muscles.`, feel: `La faim arrive par vagues aux heures habituelles de tes repas. Chaque vague passe en 20 à 30 minutes : bois un grand verre d’eau salée.` },
  { h: 24, name: 'Entrée en cétose', body: `Le foie fabrique des corps cétoniques à partir de tes graisses. Le cerveau commence à les utiliser à la place du sucre. Tu perds beaucoup d’eau.`, feel: `Mal de tête possible : c’est souvent le sel qui manque. Fatigue en fin de journée.` },
  { h: 48, name: 'Cétose installée', body: `Les corps cétoniques montent nettement. L’hormone de croissance augmente, ce qui aide à protéger tes muscles.`, feel: `Pour beaucoup, la faim baisse nettement et l’esprit devient plus clair.` },
  { h: 72, name: 'Adaptation', body: `Ton corps tourne surtout aux graisses et aux cétones. La dégradation des protéines diminue : le corps protège le muscle.`, feel: `Attention aux vertiges en te levant : lève-toi lentement, garde le sel et le magnésium.` },
  { h: 120, name: 'Jeûne prolongé', body: `Perte de gras régulière, autour de 0,25 à 0,35 kg par jour pour ton gabarit. Le métabolisme reste en grande partie préservé.`, feel: `Énergie stable mais moins de force explosive : reste sur des charges modérées.` },
  { h: 216, name: 'Préparer la reprise', body: `Les derniers jours. La reprise doit être très progressive pour éviter le syndrome de renutrition.`, feel: `Prépare tes bouillons à l’avance.` },
];

const FAST_ALERT = `Arrête le jeûne et appelle ton médecin (ou le 15) si tu as des palpitations, un malaise, une confusion, une perte de connaissance, des vomissements ou une douleur dans la poitrine.`;

// Comment l'app décide « feu vert » ou « allège » sans score.
const SIGNALS_INFO = `Pas de score inventé : l’app compare quatre mesures de ta nuit à ta propre normale. La VFC (au-dessus de ta normale = reposé, plus de 12 % en dessous = sous tension), le cœur au repos (plus de 4 bpm au-dessus = alerte), la durée de sommeil (moins de 6 h = court) et la respiration (une respiration par minute de plus = alerte). Aucun signal d’alerte : feu vert. Un signal : séance normale, à l’écoute. Deux ou plus : allège la séance et soigne ta nuit.`;

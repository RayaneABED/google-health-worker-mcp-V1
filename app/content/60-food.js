// Manger et boire : les recettes du programme, les boissons de chaque type de
// journée et ce qu'il faut acheter (la veille, pour les 3 jours suivants).

const RECIPES = {
  r1: {
    n: 'Assiette du matin', meal: 'Repas 1', time: '5 min (œufs cuits à l’avance)', kcal: 565, prot: 58, plate: 'r1',
    ing: [['Œufs durs', '6'], ['Fromage blanc 0 %', '250 g'], ['Concombre', '1'], ['Vinaigre de cidre', '1 c. à soupe'], ['Gingembre frais', '2 cm'], ['Sel, poivre', '1 pincée'], ['Créatine', '5 g']],
    steps: ['Sors 6 œufs durs du frigo (cuits à l’avance) et écale-les.', 'Coupe le concombre en rondelles, arrose de vinaigre de cidre, sale et poivre.', 'Râpe le gingembre sur le concombre, ou croque-le à part.', 'Verse le fromage blanc dans un bol.', 'Mélange la créatine dans un verre d’eau et bois-le avec le repas.'],
    tips: ['Mange les œufs en premier : les protéines calent mieux.', 'Mâche lentement : 15 minutes au moins.'],
  },
  r2: {
    n: 'Poulet, sardines et légumes verts', meal: 'Repas 2', time: '15 min (poulet cuit à l’avance)', kcal: 1260, prot: 205, plate: 'r2',
    ing: [['Poulet cuit (filets ou hauts de cuisse)', '500 g'], ['Sardines ou maquereau en boîte', '1 boîte'], ['Légumes verts (haricots, brocoli, courgettes, épinards)', '400 g'], ['Ail', '2 gousses'], ['Gingembre frais', '2 cm'], ['Piment', 'au goût'], ['Vinaigre de cidre', '1 c. à soupe'], ['Kimchi, si tu en trouves', '100 g'], ['Fromage blanc 0 %', '250 g'], ['Cannelle', '1 c. à café']],
    steps: ['Fais cuire les légumes : 8 minutes à la vapeur pour le brocoli et les haricots, ou 6 minutes à la poêle pour les courgettes. Sale.', 'Hache l’ail et le gingembre.', 'Réchauffe le poulet 2 à 3 minutes à la poêle avec l’ail, le gingembre et le piment.', 'Égoutte les sardines et dispose-les à côté.', 'Arrose les légumes de vinaigre, poivre.', 'Ajoute 100 g de kimchi froid à côté, si tu en as (🇰🇷).', 'Dessert : fromage blanc saupoudré de cannelle.'],
    tips: ['Commence par les légumes : ils remplissent l’estomac et ralentissent le repas.', 'Les sardines apportent les oméga-3 qui manquent au reste du programme.'],
  },
  r2s: {
    n: 'Poulet et légumes verts', meal: 'Repas 2 (jour de jeûne)', time: '15 min (poulet cuit à l’avance)', kcal: 1060, prot: 185, plate: 'r2s',
    ing: [['Poulet cuit', '500 g'], ['Légumes verts', '400 g'], ['Ail', '2 gousses'], ['Gingembre frais', '2 cm'], ['Piment', 'au goût'], ['Vinaigre de cidre', '1 c. à soupe'], ['Kimchi, si tu en trouves', '100 g'], ['Fromage blanc 0 %', '250 g'], ['Cannelle', '1 c. à café']],
    steps: ['Même préparation que le repas 2, sans les sardines : tu les as mangées à l’ifṭār.', 'Légumes à la vapeur ou à la poêle, poulet réchauffé avec ail, gingembre et piment.', 'Kimchi froid à côté, si tu en as.', 'Dessert : fromage blanc et cannelle.'],
    tips: ['Bois 1,5 L d’eau entre l’ifṭār et le coucher : tu n’as rien bu de la journée.'],
  },
  broth: {
    n: 'Bouillon de poulet maison', meal: 'Reprise', time: '15 min de préparation, 3 h de cuisson', kcal: 120, prot: 10, plate: 'broth',
    ing: [['Ailes ou carcasses de poulet', '1,5 kg'], ['Oignon', '1'], ['Carottes', '2'], ['Céleri', '2 branches'], ['Ail', '3 gousses'], ['Gingembre frais', '3 cm'], ['Laurier', '1 feuille'], ['Sel', '1 c. à café'], ['Poivre en grains', '1 c. à café'], ['Eau', '3,5 L']],
    steps: ['Mets le poulet dans une grande marmite et couvre d’eau froide (3,5 L).', 'Porte à ébullition, puis retire la mousse grise à la cuillère pendant 5 minutes.', 'Ajoute l’oignon coupé en deux, les carottes, le céleri, l’ail écrasé, le gingembre, le laurier et le poivre.', 'Laisse frémir à feu très doux 3 heures, couvercle entrouvert.', 'Filtre, sale, laisse refroidir puis mets au frigo dans des bocaux.', 'Le lendemain, retire la couche de graisse figée en surface.'],
    tips: ['Environ 2,5 L de bouillon : de quoi tenir les 2 premiers jours de reprise.', 'Se garde 4 jours au frigo.', 'À la reprise : un bol chaud de 300 ml, bu lentement, toutes les 3 heures.'],
  },
  rf2: {
    n: 'Bouillon et œufs pochés', meal: 'Reprise, jour 2', time: '10 min', kcal: 270, prot: 22, plate: 'rf2',
    ing: [['Bouillon de poulet maison', '300 ml'], ['Œufs', '2'], ['Sel, poivre', '1 pincée']],
    steps: ['Fais chauffer le bouillon jusqu’à petits frémissements.', 'Casse les œufs un par un dans le bouillon.', 'Laisse pocher 3 minutes sans remuer.', 'Mange lentement, en 15 minutes au moins.'],
    tips: ['Arrête-toi à la première sensation de satiété : l’estomac a rétréci pendant le jeûne.'],
  },
  rf3: {
    n: 'Œufs brouillés et courgettes fondantes', meal: 'Reprise, jour 3', time: '15 min', kcal: 460, prot: 48, plate: 'rf3',
    ing: [['Œufs', '4'], ['Courgettes', '200 g'], ['Fromage blanc 0 %', '250 g'], ['Sel, poivre', '1 pincée']],
    steps: ['Coupe les courgettes en rondelles et cuis-les 12 minutes à la vapeur : elles doivent être fondantes.', 'Bats les œufs avec une pincée de sel.', 'Fais-les cuire à feu très doux dans une poêle antiadhésive en remuant sans arrêt, 3 à 4 minutes, jusqu’à ce qu’ils soient crémeux.', 'Sers avec le fromage blanc à part.'],
    tips: ['Légumes bien cuits pendant la reprise : les crudités arrivent au jour 5.'],
  },
  rf4: {
    n: 'Demi-portion de poulet aux légumes', meal: 'Reprise, jour 4', time: '10 min', kcal: 750, prot: 106, plate: 'rf4',
    ing: [['Poulet cuit', '250 g'], ['Légumes verts cuits', '200 g'], ['Œufs durs', '4'], ['Sel, poivre, ail', 'au goût']],
    steps: ['Réchauffe le poulet à la poêle avec un peu d’ail.', 'Légumes à la vapeur 10 minutes.', 'Ajoute les 4 œufs durs écalés.'],
    tips: ['Si tu te sens lourd après le repas, garde les œufs pour plus tard.'],
  },
  rfs1: {
    n: 'Bouillon et œufs', meal: 'Reprise courte, jour 1', time: '10 min', kcal: 340, prot: 28, plate: 'rf2',
    ing: [['Bouillon de poulet maison', '400 ml'], ['Œufs', '2 à 4'], ['Sel, poivre', '1 pincée']],
    steps: ['Chauffe le bouillon.', 'Poche 2 à 4 œufs dedans 3 minutes.', 'Mange lentement.'],
    tips: ['Après 5 jours de jeûne, une reprise courte suffit : repas complets dès demain.'],
  },
  prepEggs: {
    n: 'Œufs durs pour 3 jours', meal: 'Préparation', time: '20 min', kcal: 0, prot: 0, plate: 'eggs',
    ing: [['Œufs', '18'], ['Eau', 'une grande casserole']],
    steps: ['Porte une grande casserole d’eau à ébullition.', 'Plonge les œufs délicatement avec une louche.', 'Compte 10 minutes.', 'Refroidis-les dans de l’eau très froide 5 minutes.', 'Range-les non écalés dans une boîte au frigo : 5 jours maximum.'],
    tips: ['Écale-les seulement au moment de manger : ils se gardent mieux.'],
  },
  prepChicken: {
    n: 'Poulet pour 3 jours', meal: 'Préparation', time: '10 min + 30 min au four', kcal: 0, prot: 0, plate: 'chicken',
    ing: [['Filets ou hauts de cuisse désossés (cru)', '2 kg'], ['Ail', '4 gousses'], ['Gingembre frais', '4 cm'], ['Piment ou paprika', '1 c. à café'], ['Vinaigre de cidre', '2 c. à soupe'], ['Sel, poivre', '2 c. à café']],
    steps: ['Préchauffe le four à 200 °C.', 'Mélange l’ail et le gingembre râpés, le piment, le vinaigre, le sel et le poivre.', 'Frotte le poulet avec ce mélange et étale-le sur une plaque.', 'Enfourne 22 à 25 minutes pour les filets, 35 minutes pour les hauts de cuisse.', 'Vérifie : le jus doit être clair, sans rose au centre.', 'Laisse refroidir, coupe en 3 portions de 500 g dans 3 boîtes, au frigo.'],
    tips: ['2 kg de poulet cru donnent environ 1,5 kg cuit : 3 repas 2.', 'Au-delà de 3 jours, congèle les portions.'],
  },
};

// Ce qu'il faut acheter pour une journée, selon ce qu'on y mange.
const BUY = {
  seat: [['eggs', 6], ['fb', 500], ['cuc', 1], ['chicken', 650], ['sard', 1], ['veg', 400], ['garlic', 2], ['ginger', 20], ['kimchi', 100]],
  sfast: [['eggs', 6], ['fb', 500], ['cuc', 1], ['chicken', 650], ['sard', 1], ['veg', 400], ['garlic', 2], ['ginger', 20], ['kimchi', 100]],
  rf1: [], rf2: [['eggs', 4]], rf3: [['eggs', 8], ['fb', 500], ['courg', 400]], rf4: [['chicken', 650], ['veg', 400], ['eggs', 8], ['garlic', 1]],
  rfs1: [['eggs', 8]],
  broth: [['wings', 1500], ['onion', 1], ['carrot', 2], ['celery', 2], ['garlic', 3], ['ginger', 30]],
};
const ITEM = {
  eggs: ['Œufs', ''], fb: ['Fromage blanc 0 %', 'g'], cuc: ['Concombres', ''], chicken: ['Poulet cru (filets ou hauts de cuisse)', 'g'], sard: ['Sardines ou maquereau en boîte', 'boîtes'],
  veg: ['Légumes verts (haricots, brocoli, courgettes, épinards)', 'g'], garlic: ['Gousses d’ail', ''], ginger: ['Gingembre frais', 'g'], courg: ['Courgettes', 'g'],
  wings: ['Ailes ou carcasses de poulet', 'g'], onion: ['Oignon', ''], carrot: ['Carottes', ''], celery: ['Branches de céleri', ''], kimchi: ['Kimchi, si tu en trouves (épicerie asiatique)', 'g'],
};
const STAPLES = ['Sel', 'Poivre', 'Vinaigre de cidre', 'Cannelle', 'Piment', 'Thé vert', 'Café', 'Créatine'];


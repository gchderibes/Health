/* ==========================================================================
   Estimation des calories et protéines à partir d'une phrase
   (« deux œufs, un avocat et deux tranches de pain de mie »).
   Valeurs nutritionnelles moyennes (ordres de grandeur type table Ciqual),
   pour 100 g ou 100 ml, avec une portion habituelle en g.
   k = kcal / 100 g, p = protéines g / 100 g, g = portion habituelle (g),
   v = taille d'un verre / contenant si différente, a = boisson alcoolisée.
   ========================================================================== */
window.ALIMENTS = [
  // Petit-déjeuner, pains, viennoiseries
  {n: ['oeuf', 'oeuf dur', 'oeuf au plat', 'oeuf brouille', 'oeuf coque', 'oeuf poche'], l: 'œuf', k: 143, p: 12.6, g: 55},
  {n: ['blanc d oeuf', 'blanc oeuf'], l: 'blanc d’œuf', k: 52, p: 10.9, g: 33},
  {n: ['omelette'], l: 'omelette', k: 155, p: 11, g: 130},
  {n: ['pain de mie', 'harry', 'pain de mie complet'], l: 'pain de mie', k: 270, p: 8.5, g: 25},
  {n: ['pain complet', 'pain aux cereale', 'pain de seigle'], l: 'pain complet', k: 245, p: 9, g: 35},
  {n: ['pain', 'tartine', 'pain blanc', 'pain de campagne'], l: 'pain', k: 270, p: 9, g: 35},
  {n: ['baguette'], l: 'baguette', k: 270, p: 9, g: 250},
  {n: ['biscotte', 'pain grille', 'wasa'], l: 'biscotte', k: 410, p: 11, g: 10},
  {n: ['croissant'], l: 'croissant', k: 406, p: 8, g: 60},
  {n: ['pain au chocolat', 'chocolatine'], l: 'pain au chocolat', k: 414, p: 7, g: 65},
  {n: ['pain au raisin'], l: 'pain aux raisins', k: 330, p: 6, g: 100},
  {n: ['brioche'], l: 'brioche', k: 360, p: 8, g: 35},
  {n: ['beurre'], l: 'beurre', k: 717, p: 0.9, g: 10},
  {n: ['confiture'], l: 'confiture', k: 250, p: 0.4, g: 20},
  {n: ['miel'], l: 'miel', k: 304, p: 0.3, g: 15},
  {n: ['nutella', 'pate a tartiner'], l: 'pâte à tartiner', k: 540, p: 6, g: 20},
  {n: ['beurre de cacahuete', 'beurre d arachide', 'beurre de cacahouete'], l: 'beurre de cacahuète', k: 588, p: 25, g: 16},
  {n: ['flocon d avoine', 'flocon avoine', 'avoine', 'porridge'], l: 'flocons d’avoine', k: 372, p: 13.5, g: 50},
  {n: ['muesli'], l: 'muesli', k: 370, p: 10, g: 50},
  {n: ['granola'], l: 'granola', k: 450, p: 9, g: 50},
  {n: ['cereale', 'corn flake', 'special k'], l: 'céréales', k: 380, p: 7, g: 40},
  {n: ['pancake'], l: 'pancake', k: 230, p: 6, g: 50},
  {n: ['crepe'], l: 'crêpe', k: 220, p: 6, g: 60},
  {n: ['galette complete', 'galette de sarrasin', 'galette'], l: 'galette complète', k: 200, p: 11, g: 250},
  {n: ['gaufre'], l: 'gaufre', k: 300, p: 6, g: 60},
  // Produits laitiers
  {n: ['yaourt nature', 'yaourt', 'yogourt', 'yoghourt'], l: 'yaourt', k: 60, p: 4, g: 125},
  {n: ['yaourt grec', 'yaourt a la grecque'], l: 'yaourt grec', k: 115, p: 5, g: 150},
  {n: ['skyr'], l: 'skyr', k: 63, p: 10.5, g: 150},
  {n: ['fromage blanc', 'faisselle'], l: 'fromage blanc', k: 75, p: 7.5, g: 100},
  {n: ['petit suisse'], l: 'petit-suisse', k: 110, p: 9, g: 60},
  {n: ['lait', 'lait demi ecreme'], l: 'lait', k: 46, p: 3.3, g: 200},
  {n: ['lait d amande', 'lait d avoine', 'lait vegetal', 'boisson vegetale'], l: 'lait végétal', k: 30, p: 0.8, g: 200},
  {n: ['fromage', 'comte', 'emmental', 'gruyere', 'cheddar', 'beaufort', 'tomme'], l: 'fromage', k: 400, p: 28, g: 30},
  {n: ['camembert', 'brie', 'coulommier'], l: 'camembert', k: 300, p: 20, g: 30},
  {n: ['chevre', 'fromage de chevre'], l: 'chèvre', k: 300, p: 20, g: 40},
  {n: ['mozzarella'], l: 'mozzarella', k: 250, p: 18, g: 125},
  {n: ['burrata'], l: 'burrata', k: 240, p: 13, g: 125},
  {n: ['parmesan'], l: 'parmesan', k: 400, p: 35, g: 15},
  {n: ['feta'], l: 'feta', k: 265, p: 14, g: 50},
  {n: ['raclette'], l: 'raclette (fromage)', k: 340, p: 23, g: 200},
  // Boissons sans alcool
  {n: ['cafe', 'expresso', 'espresso', 'cafe noir'], l: 'café', k: 2, p: 0.1, g: 100},
  {n: ['cappuccino', 'cafe au lait', 'latte', 'cafe latte', 'flat white'], l: 'café au lait', k: 45, p: 2.5, g: 250},
  {n: ['the', 'infusion', 'tisane'], l: 'thé', k: 1, p: 0, g: 250},
  {n: ['jus d orange', 'jus de fruit', 'jus de pomme', 'jus'], l: 'jus de fruits', k: 45, p: 0.6, g: 200},
  {n: ['smoothie'], l: 'smoothie', k: 55, p: 0.8, g: 250},
  {n: ['coca', 'soda', 'coca cola', 'orangina', 'fanta', 'ice tea', 'sprite'], l: 'soda', k: 42, p: 0, g: 330},
  {n: ['coca zero', 'coca light', 'pepsi max', 'soda zero', 'soda light'], l: 'soda zéro', k: 0.5, p: 0, g: 330},
  {n: ['eau', 'eau gazeuse', 'perrier'], l: 'eau', k: 0, p: 0, g: 500},
  {n: ['whey', 'shaker', 'proteine en poudre', 'shake proteine', 'dose de whey'], l: 'whey', k: 380, p: 78, g: 30},
  {n: ['boisson energisante', 'red bull', 'monster'], l: 'boisson énergisante', k: 45, p: 0, g: 250},
  // Alcools (1 portion = 1 verre)
  {n: ['biere', 'blonde', 'ipa', 'heineken', 'leffe'], l: 'bière', k: 43, p: 0.5, g: 250, a: 1},
  {n: ['demi', 'pinte'], l: 'bière', k: 43, p: 0.5, g: 250, a: 1, seul: true},
  {n: ['vin', 'vin rouge', 'vin blanc', 'rose', 'verre de vin'], l: 'vin', k: 85, p: 0.1, g: 125, a: 1},
  {n: ['champagne', 'cremant', 'prosecco'], l: 'champagne', k: 80, p: 0.2, g: 120, a: 1},
  {n: ['spritz', 'apero spritz'], l: 'spritz', k: 75, p: 0, g: 200, a: 1},
  {n: ['cocktail', 'mojito', 'margarita', 'pina colada', 'gin tonic', 'moscow mule'], l: 'cocktail', k: 100, p: 0, g: 200, a: 1},
  {n: ['whisky', 'vodka', 'rhum', 'gin', 'tequila', 'cognac', 'pastis', 'ricard', 'digestif', 'shot'], l: 'alcool fort', k: 230, p: 0, g: 40, a: 1},
  // Fruits
  {n: ['banane'], l: 'banane', k: 90, p: 1.1, g: 120},
  {n: ['pomme'], l: 'pomme', k: 52, p: 0.3, g: 150},
  {n: ['poire'], l: 'poire', k: 57, p: 0.4, g: 160},
  {n: ['orange'], l: 'orange', k: 47, p: 0.9, g: 150},
  {n: ['clementine', 'mandarine'], l: 'clémentine', k: 47, p: 0.8, g: 60},
  {n: ['kiwi'], l: 'kiwi', k: 61, p: 1.1, g: 75},
  {n: ['fraise'], l: 'fraises', k: 32, p: 0.7, g: 150},
  {n: ['myrtille', 'framboise', 'fruit rouge', 'mure'], l: 'fruits rouges', k: 50, p: 0.9, g: 100},
  {n: ['raisin'], l: 'raisin', k: 69, p: 0.7, g: 150},
  {n: ['ananas'], l: 'ananas', k: 50, p: 0.5, g: 150},
  {n: ['mangue'], l: 'mangue', k: 60, p: 0.8, g: 150},
  {n: ['peche', 'nectarine', 'brugnon'], l: 'pêche', k: 39, p: 0.9, g: 150},
  {n: ['abricot'], l: 'abricot', k: 48, p: 1.4, g: 40},
  {n: ['melon', 'pasteque'], l: 'melon', k: 34, p: 0.8, g: 200},
  {n: ['compote'], l: 'compote', k: 70, p: 0.3, g: 100},
  {n: ['datte', 'fruit sec', 'abricot sec', 'pruneau'], l: 'fruits secs', k: 280, p: 2.5, g: 30},
  {n: ['avocat'], l: 'avocat', k: 160, p: 2, g: 150},
  // Oléagineux, snacks
  {n: ['amande'], l: 'amandes', k: 579, p: 21, g: 30},
  {n: ['noix'], l: 'noix', k: 654, p: 15, g: 30},
  {n: ['noix de cajou', 'cajou'], l: 'noix de cajou', k: 553, p: 18, g: 30},
  {n: ['cacahuete', 'cacahouete', 'arachide'], l: 'cacahuètes', k: 567, p: 26, g: 30},
  {n: ['noisette'], l: 'noisettes', k: 628, p: 15, g: 30},
  {n: ['pistache'], l: 'pistaches', k: 560, p: 20, g: 30},
  {n: ['chips'], l: 'chips', k: 536, p: 6, g: 45},
  {n: ['barre proteinee', 'barre de proteine', 'barre protein'], l: 'barre protéinée', k: 340, p: 33, g: 60},
  {n: ['barre de cereale', 'barre cereale'], l: 'barre de céréales', k: 400, p: 6, g: 25},
  {n: ['barre chocolatee', 'snicker', 'twix', 'kinder bueno', 'bounty'], l: 'barre chocolatée', k: 490, p: 7, g: 50},
  {n: ['chocolat', 'chocolat noir', 'chocolat au lait'], l: 'chocolat', k: 545, p: 7, g: 10},
  {n: ['biscuit', 'gateau sec', 'petit beurre', 'prince', 'speculoo'], l: 'biscuit', k: 480, p: 6, g: 10},
  {n: ['cookie'], l: 'cookie', k: 480, p: 5, g: 30},
  // Viandes, poissons, œufs
  {n: ['poulet', 'blanc de poulet', 'filet de poulet', 'escalope de poulet', 'aiguillette de poulet'], l: 'poulet', k: 165, p: 31, g: 150},
  {n: ['cuisse de poulet', 'poulet roti', 'pilon de poulet'], l: 'poulet rôti', k: 210, p: 26, g: 150},
  {n: ['nugget', 'poulet pane', 'tender'], l: 'poulet pané', k: 270, p: 15, g: 120},
  {n: ['dinde', 'escalope de dinde', 'blanc de dinde'], l: 'dinde', k: 135, p: 29, g: 150},
  {n: ['steak hache', 'hache', 'boeuf hache'], l: 'steak haché', k: 170, p: 25, g: 100},
  {n: ['steak', 'boeuf', 'bavette', 'rumsteck', 'faux filet', 'onglet', 'tartare'], l: 'bœuf', k: 190, p: 28, g: 170},
  {n: ['entrecote', 'cote de boeuf'], l: 'entrecôte', k: 250, p: 24, g: 220},
  {n: ['porc', 'cote de porc', 'filet mignon', 'roti de porc'], l: 'porc', k: 200, p: 27, g: 150},
  {n: ['agneau', 'gigot', 'cotelette'], l: 'agneau', k: 250, p: 25, g: 150},
  {n: ['veau', 'escalope de veau'], l: 'veau', k: 150, p: 25, g: 150},
  {n: ['canard', 'magret', 'magret de canard'], l: 'magret', k: 230, p: 25, g: 160},
  {n: ['jambon', 'jambon blanc', 'tranche de jambon'], l: 'jambon', k: 115, p: 21, g: 45},
  {n: ['jambon cru', 'jambon de bayonne', 'prosciutto', 'serrano'], l: 'jambon cru', k: 250, p: 27, g: 20},
  {n: ['bacon', 'lardon'], l: 'bacon', k: 400, p: 30, g: 30},
  {n: ['saucisse', 'merguez', 'chipolata'], l: 'saucisse', k: 290, p: 14, g: 80},
  {n: ['saucisson', 'chorizo', 'charcuterie', 'rosette'], l: 'charcuterie', k: 420, p: 25, g: 30},
  {n: ['saumon', 'pave de saumon', 'saumon fume'], l: 'saumon', k: 208, p: 20, g: 130},
  {n: ['thon', 'thon au naturel', 'boite de thon'], l: 'thon', k: 116, p: 26, g: 100},
  {n: ['cabillaud', 'colin', 'merlu', 'poisson blanc', 'dorade', 'sole', 'poisson'], l: 'poisson blanc', k: 90, p: 19, g: 150},
  {n: ['crevette', 'gambas'], l: 'crevettes', k: 99, p: 24, g: 100},
  {n: ['moule'], l: 'moules', k: 120, p: 18, g: 150},
  {n: ['sardine', 'maquereau'], l: 'sardines', k: 220, p: 22, g: 100},
  {n: ['tofu'], l: 'tofu', k: 120, p: 13, g: 125},
  // Féculents
  {n: ['riz', 'riz blanc', 'riz basmati', 'riz complet', 'riz cantonais'], l: 'riz', k: 130, p: 2.7, g: 180},
  {n: ['pate', 'spaghetti', 'penne', 'tagliatelle', 'coquillette', 'fusilli', 'linguine'], l: 'pâtes', k: 157, p: 5.8, g: 200},
  {n: ['quinoa'], l: 'quinoa', k: 120, p: 4.4, g: 180},
  {n: ['semoule', 'boulgour', 'ebly', 'ble'], l: 'semoule', k: 112, p: 3.8, g: 180},
  {n: ['pomme de terre', 'patate', 'pomme vapeur'], l: 'pommes de terre', k: 87, p: 1.9, g: 200},
  {n: ['puree'], l: 'purée', k: 100, p: 2, g: 200},
  {n: ['frite'], l: 'frites', k: 312, p: 3.4, g: 150},
  {n: ['patate douce'], l: 'patate douce', k: 86, p: 1.6, g: 150},
  {n: ['lentille'], l: 'lentilles', k: 116, p: 9, g: 180},
  {n: ['pois chiche', 'houmous', 'hummus'], l: 'pois chiches', k: 164, p: 8.9, g: 150},
  {n: ['haricot rouge', 'haricot blanc', 'flageolet'], l: 'haricots secs', k: 127, p: 8.7, g: 150},
  {n: ['petit poi'], l: 'petits pois', k: 81, p: 5.4, g: 150},
  // Légumes
  {n: ['brocoli', 'chou fleur', 'chou'], l: 'brocoli', k: 35, p: 2.8, g: 150},
  {n: ['haricot vert'], l: 'haricots verts', k: 31, p: 1.8, g: 150},
  {n: ['salade', 'salade verte', 'laitue', 'roquette', 'mache', 'mesclun'], l: 'salade verte', k: 15, p: 1.4, g: 80},
  {n: ['tomate', 'tomate cerise'], l: 'tomate', k: 18, p: 0.9, g: 120},
  {n: ['concombre'], l: 'concombre', k: 15, p: 0.7, g: 150},
  {n: ['carotte'], l: 'carottes', k: 41, p: 0.9, g: 100},
  {n: ['courgette', 'aubergine'], l: 'courgette', k: 20, p: 1.2, g: 150},
  {n: ['epinard'], l: 'épinards', k: 23, p: 2.9, g: 150},
  {n: ['champignon'], l: 'champignons', k: 22, p: 3.1, g: 100},
  {n: ['poivron'], l: 'poivron', k: 31, p: 1, g: 120},
  {n: ['oignon', 'echalote'], l: 'oignon', k: 40, p: 1.1, g: 60},
  {n: ['legume', 'poelee de legume', 'legume vapeur', 'legume grille'], l: 'légumes', k: 45, p: 2, g: 200},
  {n: ['ratatouille'], l: 'ratatouille', k: 70, p: 1.2, g: 200},
  {n: ['soupe', 'veloute', 'potage'], l: 'soupe', k: 45, p: 1.5, g: 300},
  {n: ['asperge'], l: 'asperges', k: 20, p: 2.2, g: 150},
  // Sauces et matières grasses
  {n: ['huile', 'huile d olive'], l: 'huile', k: 884, p: 0, g: 13},
  {n: ['vinaigrette'], l: 'vinaigrette', k: 450, p: 0.5, g: 15},
  {n: ['mayonnaise', 'mayo'], l: 'mayonnaise', k: 700, p: 1.1, g: 15},
  {n: ['ketchup'], l: 'ketchup', k: 112, p: 1.2, g: 15},
  {n: ['moutarde'], l: 'moutarde', k: 66, p: 4.4, g: 5},
  {n: ['creme fraiche', 'creme'], l: 'crème fraîche', k: 300, p: 2.4, g: 30},
  {n: ['sauce tomate'], l: 'sauce tomate', k: 50, p: 1.5, g: 100},
  {n: ['pesto'], l: 'pesto', k: 450, p: 5, g: 20},
  {n: ['guacamole'], l: 'guacamole', k: 160, p: 2, g: 60},
  // Plats
  {n: ['pizza'], l: 'pizza', k: 250, p: 11, g: 330},
  {n: ['part de pizza'], l: 'part de pizza', k: 250, p: 11, g: 110},
  {n: ['burger', 'hamburger', 'cheeseburger', 'big mac'], l: 'burger', k: 250, p: 13, g: 230},
  {n: ['kebab', 'tacos', 'doner'], l: 'kebab', k: 215, p: 12, g: 400},
  {n: ['sandwich jambon beurre', 'jambon beurre'], l: 'jambon-beurre', k: 240, p: 12, g: 200},
  {n: ['sandwich', 'club sandwich', 'baguette garnie'], l: 'sandwich', k: 230, p: 11, g: 250},
  {n: ['panini', 'croque monsieur', 'croque'], l: 'croque-monsieur', k: 260, p: 14, g: 200},
  {n: ['wrap', 'burrito', 'fajita'], l: 'wrap', k: 210, p: 11, g: 250},
  {n: ['hot dog'], l: 'hot-dog', k: 250, p: 10, g: 150},
  {n: ['sushi', 'nigiri'], l: 'sushi', k: 150, p: 7, g: 28},
  {n: ['maki', 'california', 'california roll', 'spring roll'], l: 'maki', k: 145, p: 4.5, g: 22},
  {n: ['sashimi'], l: 'sashimi', k: 130, p: 21, g: 15},
  {n: ['poke', 'poke bowl', 'bowl'], l: 'poke bowl', k: 150, p: 8, g: 450},
  {n: ['pad thai', 'nouille sautee', 'wok'], l: 'pad thaï', k: 160, p: 7, g: 350},
  {n: ['salade cesar'], l: 'salade César', k: 170, p: 9, g: 300},
  {n: ['salade composee', 'salade nicoise', 'salade de pate', 'salade de riz'], l: 'salade composée', k: 130, p: 6, g: 350},
  {n: ['taboule'], l: 'taboulé', k: 160, p: 4, g: 200},
  {n: ['quiche', 'tarte salee', 'quiche lorraine'], l: 'quiche', k: 260, p: 9, g: 150},
  {n: ['lasagne'], l: 'lasagnes', k: 140, p: 8, g: 350},
  {n: ['pate bolognaise', 'spaghetti bolognaise', 'bolognaise'], l: 'pâtes bolognaise', k: 150, p: 7.5, g: 350},
  {n: ['pate carbonara', 'carbonara'], l: 'pâtes carbonara', k: 200, p: 8, g: 350},
  {n: ['chili', 'chili con carne'], l: 'chili con carne', k: 120, p: 9, g: 350},
  {n: ['couscous'], l: 'couscous', k: 140, p: 8, g: 450},
  {n: ['tajine', 'tagine'], l: 'tajine', k: 120, p: 9, g: 400},
  {n: ['hachi parmentier', 'parmentier'], l: 'hachis parmentier', k: 130, p: 7, g: 350},
  {n: ['gratin', 'gratin dauphinoi'], l: 'gratin', k: 150, p: 4, g: 200},
  {n: ['blanquette', 'boeuf bourguignon', 'bourguignon', 'pot au feu', 'daube'], l: 'plat mijoté', k: 135, p: 12, g: 350},
  {n: ['paella'], l: 'paella', k: 160, p: 9, g: 400},
  {n: ['curry', 'poulet curry', 'poulet au curry', 'tikka masala'], l: 'curry', k: 140, p: 11, g: 300},
  {n: ['risotto'], l: 'risotto', k: 150, p: 4, g: 300},
  {n: ['raclette complete', 'tartiflette', 'fondue'], l: 'tartiflette', k: 200, p: 9, g: 400},
  // Desserts
  {n: ['gateau', 'cake', 'fondant', 'brownie', 'moelleux'], l: 'gâteau', k: 400, p: 5, g: 90},
  {n: ['tarte', 'tarte au pomme', 'tarte au fruit'], l: 'tarte', k: 300, p: 4, g: 120},
  {n: ['tiramisu'], l: 'tiramisu', k: 280, p: 6, g: 120},
  {n: ['mousse au chocolat'], l: 'mousse au chocolat', k: 230, p: 5, g: 100},
  {n: ['glace', 'boule de glace', 'sorbet'], l: 'glace', k: 200, p: 3.5, g: 50},
  {n: ['creme dessert', 'flan', 'creme brulee', 'panna cotta'], l: 'crème dessert', k: 150, p: 3.5, g: 125},
  {n: ['madeleine'], l: 'madeleine', k: 450, p: 6, g: 25},
  {n: ['donut', 'beignet'], l: 'beignet', k: 400, p: 5, g: 70}
];

(function () {
  // ---------- Normalisation ----------
  const sing = (w) => (w.length > 3 && /[sx]$/.test(w) ? w.slice(0, -1) : w);
  const norm = (t) => String(t || '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/(\d),(\d)/g, '$1.$2').replace(/[’'`´-]/g, ' ').replace(/[^a-z0-9./ ]/g, ' ')
    .split(/\s+/).filter(Boolean).map(sing).join(' ');

  const INDEX = [];
  ALIMENTS.forEach((a) => a.n.forEach((nom) => INDEX.push({nom: norm(nom), a})));
  INDEX.sort((x, y) => y.nom.length - x.nom.length);

  const NOMBRES = {un: 1, une: 1, deu: 2, troi: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10,
    onze: 11, douze: 12, quinze: 15, vingt: 20, quelque: 3, plusieur: 3};
  // Contenants à taille fixe (en g ou ml) ; les autres valent une portion de l'aliment
  const FIXES = {'cuillere a soupe': 15, 'c a soupe': 15, 'cuillere a cafe': 5, 'c a cafe': 5, cuillere: 15, cuilleree: 15,
    cs: 15, cac: 5, poignee: 30, canette: 330, tasse: 200, mug: 300};
  const PORTIONS = ['tranche', 'pot', 'bol', 'assiette', 'part', 'portion', 'morceau', 'piece', 'boule', 'carre', 'filet', 'pave',
    'dose', 'sachet', 'barquette', 'paquet', 'boite', 'verre', 'bouteille', 'pinte', 'shot', 'barre', 'tablette', 'rondelle', 'gousse', 'feuille'];

  const PARASITES = /\b(?:j ai mange|j ai bu|j ai pri|j ai eu|mange|bu|pri|repa|au petit dejeuner|petit dejeuner|petit dej|au dejeuner|dejeuner|au diner|diner|ce midi|ce soir|ce matin|midi|soir|matin|hier|avant hier|aujourd hui|en snack|snack|collation|gouter|en ca|encas|pour le|pour la|comme)\b/g;
  const VIDES = new Set(['de', 'd', 'du', 'de', 'la', 'le', 'l', 'un', 'une', 'a', 'au', 'aux', 'en', 'avec', 'mon', 'ma', 'me', 'quelque', 'grand', 'grande',
    'gro', 'grosse', 'petit', 'petite', 'demi', 'moitie', 'bien', 'peu', 'un peu', 'et', 'nature', 'maison', 'fait', 'cuit', 'cru', 'frai', 'chaud', 'froid', 'x', 'environ']);

  function quantite(txt, a) {
    // txt : texte normalisé autour de l'aliment (avant, puis après)
    let g = null, n = null, facteur = 1, unite = null, explicite = false;
    let m = txt.match(/(\d+(?:\.\d+)?) ?(kg|g|gr|gramme|ml|cl|l)\b/);
    if (m) {
      const v = Number(m[1]);
      g = m[2] === 'kg' || m[2] === 'l' ? v * 1000 : m[2] === 'cl' ? v * 10 : v;
      explicite = true;
      txt = txt.replace(m[0], ' ');
    }
    m = txt.match(/(\d+)\s*\/\s*(\d+)/);
    if (m && Number(m[2])) { n = Number(m[1]) / Number(m[2]); txt = txt.replace(m[0], ' '); }
    if (n == null) { const d = txt.match(/(?:^|\s|x)(\d+(?:\.\d+)?)(?=\s|$)/); if (d) n = Number(d[1]); }
    if (n == null) {
      const mots = txt.split(' ');
      for (const w of mots) if (NOMBRES[w] != null) { n = NOMBRES[w]; break; }
    }
    const demi = /\b(?:demi|moitie)\b/.test(txt);
    if (demi && !(a.l === 'bière' && /\bdemi\b/.test(txt))) facteur *= 0.5;
    if (/\b(?:grand|grande|gro|grosse|copieu|copieuse|enorme)\b/.test(txt)) facteur *= 1.4;
    else if (/\b(?:petit|petite|mini)\b/.test(txt)) facteur *= 0.7;
    for (const u of Object.keys(FIXES).sort((x, y) => y.length - x.length)) if (new RegExp('\\b' + u + '\\b').test(txt)) { unite = u; break; }
    if (!unite) for (const u of PORTIONS) if (new RegExp('\\b' + u + '\\b').test(txt)) { unite = u; break; }
    if (n == null) n = 1;
    if (g == null) {
      if (unite && FIXES[unite]) g = n * FIXES[unite];
      else if (unite === 'pinte') g = n * 500;
      else if (unite === 'verre' && a.a) g = n * a.g;
      else if (unite === 'verre') g = n * 200;
      else g = n * a.g;
      g *= facteur;
    }
    return {g, n: n * facteur, unite, explicite};
  }

  window.scNettoieLibelle = (t) => {
    let x = String(t).trim();
    for (let i = 0; i < 3; i++) {
      x = x.replace(/^(?:j['’]ai\s+(?:mangé|bu|pris|eu)|(?:(?:au|pour le|ce|en)\s+)?(?:petit[- ]d[ée]j(?:euner)?|d[ée]jeuner|d[îi]ner|midi|soir|matin|snack|go[ûu]ter)|hier|ce midi|ce soir|ce matin)\s*[,:]?\s*/i, '');
    }
    return x.charAt(0).toUpperCase() + x.slice(1);
  };

  // Analyse d'une phrase complète
  window.scEstimerRepas = function (texte) {
    const morceaux = String(texte || '').split(/,|;|\+|\bet\b|\bavec\b|\bplus\b|\bpuis\b|\bainsi que\b|\bsur\b|\baccompagn[ée]e?s? de\b/i)
      .map((s) => s.trim()).filter(Boolean);
    const items = [], inconnus = [];
    morceaux.forEach((orig) => {
      let t = ' ' + norm(orig).replace(/cuillere a cafe|c a cafe/g, 'cac').replace(/cuillere a soupe|c a soupe/g, 'cs')
        .replace(PARASITES, ' ').replace(/\s+/g, ' ').trim() + ' ';
      if (!t.trim()) return;
      const trouves = [];
      const chercher = (avecSeuls) => {
      let encore = true;
      while (encore) {
        encore = false;
        for (const e of INDEX) {
          if (e.a.seul && !avecSeuls) continue;
          const re = new RegExp('(^|\\s)' + e.nom.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=\\s|$)');
          const m = re.exec(t);
          if (m) {
            const debut = m.index + m[1].length;
            trouves.push({debut, fin: debut + e.nom.length, a: e.a});
            t = t.slice(0, debut) + '#'.repeat(e.nom.length) + t.slice(debut + e.nom.length);
            encore = true;
            break;
          }
        }
      }
      };
      chercher(false);
      if (!trouves.length) chercher(true); // « un demi », « deux pintes » sans autre précision
      // « omelette de 3 œufs » : on compte les œufs, pas l'omelette en plus
      if (trouves.some((f) => f.a.l === 'œuf') && trouves.some((f) => f.a.l === 'omelette')) {
        trouves.splice(trouves.findIndex((f) => f.a.l === 'omelette'), 1);
      }
      trouves.sort((x, y) => x.debut - y.debut);
      // Restes non reconnus
      const reste = t.replace(/#+/g, ' ').split(' ').filter((w) => w && !VIDES.has(w) && !/^\d/.test(w) && NOMBRES[w] == null
        && !PORTIONS.includes(w) && !Object.keys(FIXES).some((u) => u.split(' ').includes(w)) && !/^(kg|g|gr|gramme|ml|cl|l|soupe|cafe)$/.test(w));
      if (!trouves.length) { if (reste.length) inconnus.push(orig); return; }
      trouves.forEach((f, i) => {
        const avant = t.slice(i ? trouves[i - 1].fin : 0, f.debut).replace(/#/g, ' ');
        const apres = t.slice(f.fin, i + 1 < trouves.length ? trouves[i + 1].debut : t.length).replace(/#/g, ' ');
        const q = quantite((avant + ' ' + (/\d|x\d/.test(avant) ? '' : apres)).replace(/\s+/g, ' ').trim(), f.a);
        const kcal = q.g * f.a.k / 100, prot = q.g * f.a.p / 100;
        items.push({libelle: trouves.length === 1 ? scNettoieLibelle(orig) || f.a.l : f.a.l,
          g: Math.round(q.g), kcal, prot, alcool: f.a.a ? (q.explicite ? Math.round(q.g / f.a.g * 10) / 10 : q.n) : 0});
      });
      if (reste.length && trouves.length) {
        // mots en trop dans un morceau reconnu : souvent un adjectif ; on ne les signale pas
      }
    });
    const total = items.reduce((s, x) => ({kcal: s.kcal + x.kcal, prot: s.prot + x.prot, alcool: s.alcool + x.alcool}), {kcal: 0, prot: 0, alcool: 0});
    return {items, inconnus, kcal: Math.round(total.kcal), proteines: Math.round(total.prot * 10) / 10, alcool: Math.round(total.alcool * 10) / 10};
  };
})();

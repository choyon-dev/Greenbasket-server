import type { CategoryColour } from '../../modules/categories/category-colour.js';

interface DemoProduct {
  name: string;
  unit: string;
  /** One or two sentences for the top of the product page. */
  shortDescription: string;
  /** Formatted text: paragraphs, bold words and lists. */
  description: string;
  /** Prices are in taka here, for readability. */
  regularPrice: number;
  sellingPrice?: number;
  stock: number;
}

interface DemoCategory {
  colour: CategoryColour;
  description: string;
  headline: string;
  /** Plain text. An empty line starts a new paragraph. */
  about: string;
  seoDescription: string;
  products: DemoProduct[];
}

/** Sample content for development. Names, prices and stock do not describe real offers. */
export const DEMO_CATALOGUE: Record<string, DemoCategory> = {
  'Rice & Grains': {
    colour: 'leaf',
    description:
      'Everyday and aromatic rice, whole wheat atta and oats, packed in sizes that suit a family kitchen.',
    headline: 'Every grain for every pot',
    about:
      'Rice is the centre of almost every meal, so we keep the varieties that Bangladeshi kitchens use most: slim Miniket for daily bhaat, Nazirshail for a softer plate, and small, fragrant Chinigura for polao, khichuri and payesh.\n\nAll rice and flour arrives in sealed bags from millers we buy from every week, so what reaches you is from a recent milling. Keep grains in an airtight container in a cool, dry place, and they stay at their best for months.',
    seoDescription:
      'Miniket, Nazirshail, Chinigura and brown rice, atta flour and oats, delivered to your door.',
    products: [
      {
        name: 'Miniket Rice',
        unit: '5 kg',
        shortDescription:
          'Slim, polished grains that cook up separate and soft. The everyday rice of most Bangladeshi homes.',
        description:
          'Miniket is a long, slim rice that stays fluffy and separate after cooking. It has a mild taste that sits well next to any curry, bhaji or dal.\n\n**Good for:** daily bhaat, fried rice and plain rice for guests.\n\n**How to cook:** rinse twice, then cook with about 1½ cups of water for every cup of rice, or boil in plenty of water and drain.\n\n**Keep it:** in an airtight container in a cool, dry place.',
        regularPrice: 450,
        sellingPrice: 420,
        stock: 60,
      },
      {
        name: 'Nazirshail Rice',
        unit: '5 kg',
        shortDescription:
          'A light, fine-grained rice with a soft bite, loved for everyday meals and simple polao.',
        description:
          'Nazirshail is a medium-fine rice with a soft texture and a gentle sweetness. It absorbs flavour well, which makes it a good choice for both plain rice and lightly spiced dishes.\n\n**Good for:** everyday meals, simple polao and tehari.\n\n**How to cook:** rinse until the water runs almost clear, soak for 15 minutes, then cook with about 1¾ cups of water for every cup of rice.\n\n**Keep it:** sealed and away from damp.',
        regularPrice: 480,
        stock: 45,
      },
      {
        name: 'Chinigura Rice',
        unit: '1 kg',
        shortDescription:
          'Small, fragrant grains for polao, khichuri and payesh. A little goes a long way.',
        description:
          'Chinigura is a short-grain aromatic rice from northern Bangladesh. The grains are tiny, the scent is sweet and buttery, and the rice turns soft and rich when cooked with ghee or milk.\n\n**Good for:**\n\n- polao and morog polao\n- bhuna khichuri\n- payesh and firni\n\n**How to cook:** wash gently, drain well and fry in ghee for a minute before you add water. This keeps the grains whole.\n\n**Keep it:** in a closed jar, so the fragrance stays.',
        regularPrice: 160,
        stock: 50,
      },
      {
        name: 'Atta Flour',
        unit: '2 kg',
        shortDescription:
          'Stone-ground whole wheat flour for soft ruti, flaky paratha and everyday baking.',
        description:
          'Our atta is ground from whole wheat, bran and all, so it has more fibre and a nuttier taste than white flour. It makes a smooth, easy-to-roll dough.\n\n**Good for:** ruti, paratha, puri and homemade bread.\n\n**Tip:** knead with lukewarm water and rest the dough for 20 minutes, covered. Rested dough rolls thinner and puffs better.\n\n**Keep it:** in an airtight container. Use within two months of opening.',
        regularPrice: 130,
        sellingPrice: 120,
        stock: 70,
      },
      {
        name: 'Rolled Oats',
        unit: '500 g',
        shortDescription: 'Whole rolled oats for a warm breakfast in five minutes.',
        description:
          'These oats are whole grains, steamed and rolled flat. They cook quickly and keep a pleasant bite.\n\n**Good for:** porridge, overnight oats, oat pancakes and a spoonful in smoothies.\n\n**Quick porridge:** simmer ½ cup of oats in 1 cup of milk or water for five minutes. Top with banana and a little honey.\n\n**Keep it:** in a closed jar after opening.',
        regularPrice: 220,
        stock: 25,
      },
      {
        name: 'Brown Rice',
        unit: '1 kg',
        shortDescription:
          'Wholegrain rice with the bran left on, for a nutty taste and more fibre.',
        description:
          'Brown rice keeps its outer bran layer, which gives it a chewier bite, a nutty flavour and more fibre than polished rice.\n\n**Good for:** everyday meals, rice bowls and salads.\n\n**How to cook:** soak for 30 minutes, then cook with about 2 cups of water for every cup of rice. It needs around 35 minutes.\n\n**Keep it:** in a cool place and use within three months, because the bran contains natural oils.',
        regularPrice: 190,
        stock: 22,
      },
    ],
  },
  'Lentils & Spices': {
    colour: 'aubergine',
    description:
      'Masoor, toor and chickpeas for daily dal, with the ground and whole spices that give every curry its warmth.',
    headline: 'Colour and warmth for every curry',
    about:
      'A pot of dal and a good masala make an ordinary meal feel like home. This aisle holds the lentils you cook most often and the spices you reach for every day.\n\nSpices lose their aroma faster than they spoil, so we keep small packs and refill the shelf often. Store them in closed jars away from the stove, and buy whole spices when you want them to last longest.',
    seoDescription:
      'Masoor dal, toor dal, chickpeas, turmeric, chilli, cumin, cinnamon and cardamom, delivered.',
    products: [
      {
        name: 'Red Lentils (Masoor Dal)',
        unit: '1 kg',
        shortDescription:
          'Split red lentils that cook soft in 20 minutes. The base of a simple, comforting dal.',
        description:
          'Masoor dal is the quickest lentil in the kitchen. It needs no soaking and breaks down into a smooth, golden dal.\n\n**Good for:** daily dal, khichuri and lentil soup.\n\n**Simple dal:** boil 1 cup of dal with 3 cups of water, turmeric and salt. Finish with a tadka of onion, garlic and dried chilli fried in oil.\n\n**Keep it:** in an airtight container.',
        regularPrice: 140,
        stock: 80,
      },
      {
        name: 'Chickpeas',
        unit: '1 kg',
        shortDescription: 'Whole dried chickpeas for chola, ghugni and hearty curries.',
        description:
          'These are kabuli chickpeas: large, pale and creamy once cooked. Dried chickpeas taste better and cost less than tinned ones.\n\n**Good for:** chola for iftar, ghugni, curries and salads.\n\n**How to cook:** soak overnight, then pressure-cook for about 15 minutes, or simmer for an hour, until soft.\n\n**Keep it:** dry and sealed. Older chickpeas take longer to cook.',
        regularPrice: 120,
        stock: 55,
      },
      {
        name: 'Turmeric Powder',
        unit: '200 g',
        shortDescription: 'Bright, earthy ground turmeric for colour and warmth in every curry.',
        description:
          'Ground from dried turmeric root, this powder gives dal, fish and vegetables their familiar golden colour and a mild, earthy taste.\n\n**Good for:** almost every curry, dal and bhaji, and a pinch in warm milk.\n\n**Tip:** add turmeric early with the oil or onions, so its raw taste cooks away.\n\n**Keep it:** in a closed jar away from light. It stains, so use a dry spoon.',
        regularPrice: 95,
        stock: 65,
      },
      {
        name: 'Chilli Powder',
        unit: '200 g',
        shortDescription: 'Hot ground red chilli for heat and a deep red colour.',
        description:
          'Made from sun-dried red chillies, this powder is properly hot. Start with a little and add more to taste.\n\n**Good for:** meat and fish curries, bhuna dishes and marinades.\n\n**Tip:** fry it in oil for a few seconds to bring out the colour, but take care, because it burns quickly.\n\n**Keep it:** in a closed jar away from heat and light.',
        regularPrice: 120,
        stock: 4,
      },
      {
        name: 'Toor Dal',
        unit: '1 kg',
        shortDescription:
          'Split pigeon peas that cook into a thick, golden dal with a nutty taste.',
        description:
          'Toor dal, also called arhar, holds its shape a little more than masoor and gives a thicker, nuttier dal.\n\n**Good for:** thick dal, sambar-style stews and dal with vegetables.\n\n**How to cook:** rinse well and soak for 30 minutes. Pressure-cook with turmeric for 3 to 4 whistles, then whisk until smooth.\n\n**Keep it:** in an airtight container.',
        regularPrice: 180,
        sellingPrice: 165,
        stock: 40,
      },
      {
        name: 'Cumin Powder',
        unit: '100 g',
        shortDescription: 'Ground roasted cumin with a warm, smoky aroma.',
        description:
          'Cumin seeds are roasted before grinding, which gives this powder a deeper, smokier flavour than raw cumin.\n\n**Good for:** curries, bhorta, raita and borhani, and a pinch over fruit chaat.\n\n**Tip:** add it towards the end of cooking, so the aroma stays bright.\n\n**Keep it:** in a small closed jar. Ground spices are best within three months.',
        regularPrice: 110,
        stock: 48,
      },
      {
        name: 'Cinnamon Sticks',
        unit: '50 g',
        shortDescription: 'Whole cinnamon bark for polao, biryani, korma and spiced tea.',
        description:
          'Whole sticks keep their sweet, woody aroma far longer than ground cinnamon. One small piece is enough for a pot.\n\n**Good for:** polao, biryani, korma, rezala and masala tea.\n\n**Tip:** fry a piece in hot oil or ghee with bay leaves and cardamom before you add onions.\n\n**Keep it:** in a closed jar. Whole sticks stay fragrant for a year.',
        regularPrice: 60,
        stock: 70,
      },
      {
        name: 'Cardamom',
        unit: '50 g',
        shortDescription:
          'Green cardamom pods with a sweet, floral scent for desserts, rice and tea.',
        description:
          'Green cardamom is one of the most fragrant spices in the kitchen. Crush a pod lightly before use to release the seeds inside.\n\n**Good for:** payesh, firni, biryani, korma and tea.\n\n**Tip:** grind the seeds with a little sugar for sweets. Keep the empty pods for your tea tin.\n\n**Keep it:** whole, in a closed jar.',
        regularPrice: 260,
        stock: 24,
      },
    ],
  },
  Vegetables: {
    colour: 'tomato',
    description:
      'Fresh vegetables, herbs, onions, garlic and ginger, picked each morning for the curry, the salad and everything in between.',
    headline: 'Picked this morning, cooked tonight',
    about:
      'Our vegetables come from wholesale markets and partner farms early each morning, and we pack them on the day your order leaves. Leafy greens and herbs travel in separate bags, so nothing heavy sits on top of them.\n\nSome vegetables vary in size from day to day. When we sell by weight, we pack as close to the weight you ordered as we can, and we never charge for more than you receive.',
    seoDescription:
      'Fresh potatoes, onions, tomatoes, spinach, chillies and seasonal vegetables, delivered daily.',
    products: [
      {
        name: 'Potatoes',
        unit: '1 kg',
        shortDescription: 'All-purpose potatoes for curries, bhorta, bhaji and fries.',
        description:
          'Firm, medium-sized potatoes with a thin skin. They hold together in a curry and mash smoothly for bhorta.\n\n**Good for:** aloo bhorta, aloo bhaji, curries, fries and chop.\n\n**Keep it:** in a cool, dark and airy place, away from onions. Do not refrigerate, because the cold makes them taste sweet.',
        regularPrice: 35,
        stock: 150,
      },
      {
        name: 'Onions',
        unit: '1 kg',
        shortDescription: 'Local red onions with a strong flavour. The base of almost every curry.',
        description:
          'Local onions are smaller and stronger than imported ones, with a deep flavour that sweetens when fried slowly.\n\n**Good for:** curry bases, beresta for biryani, salads and pickles.\n\n**Keep it:** in a basket in a dry, airy place. Keep them away from potatoes, so both last longer.',
        regularPrice: 70,
        sellingPrice: 60,
        stock: 120,
      },
      {
        name: 'Tomatoes',
        unit: '500 g',
        shortDescription: 'Ripe, red tomatoes for salad, chutney and cooking.',
        description:
          'Juicy tomatoes picked ripe, with a good balance of sweet and sour.\n\n**Good for:** salads, tomato chutney, curries and fish dishes.\n\n**Keep it:** at room temperature until fully ripe, then in the fridge for up to five days.',
        regularPrice: 40,
        stock: 60,
      },
      {
        name: 'Spinach',
        unit: '1 bunch',
        shortDescription: 'Tender leafy spinach for shak, dal and soups.',
        description:
          'A generous bunch of fresh palong shak with soft leaves and thin stems.\n\n**Good for:** palong shak bhaji, spinach dal, soups and pakora.\n\n**Tip:** wash well in a bowl of water, lift the leaves out and leave the soil behind.\n\n**Keep it:** unwashed, wrapped in a dry cloth in the fridge. Use within two days.',
        regularPrice: 25,
        stock: 30,
      },
      {
        name: 'Green Chillies',
        unit: '250 g',
        shortDescription: 'Fresh, hot green chillies for curries, bhorta and salads.',
        description:
          'Glossy green chillies with a sharp, fresh heat.\n\n**Good for:** bhorta, dal, curries and a side of fresh salad.\n\n**Keep it:** remove the stalks and store in a closed box in the fridge. They stay fresh for a week.',
        regularPrice: 40,
        stock: 0,
      },
      {
        name: 'Carrots',
        unit: '500 g',
        shortDescription: 'Sweet, crunchy carrots for salad, curry and gajar halwa.',
        description:
          'Bright orange winter carrots with a natural sweetness.\n\n**Good for:** salads, mixed vegetable curry, fried rice and gajar halwa.\n\n**Keep it:** in the fridge in a bag. Cut off any green tops first, so the carrots stay firm.',
        regularPrice: 50,
        stock: 45,
      },
      {
        name: 'Cucumbers',
        unit: '500 g',
        shortDescription: 'Cool, crisp cucumbers for salad and raita.',
        description:
          'Fresh cucumbers with thin skin and small seeds.\n\n**Good for:** salads, raita, sandwiches and a cold snack with salt and chilli.\n\n**Keep it:** in the fridge and use within four days.',
        regularPrice: 40,
        stock: 55,
      },
      {
        name: 'Aubergines',
        unit: '500 g',
        shortDescription: 'Glossy aubergines for begun bhaja, bhorta and curries.',
        description:
          'Firm, round aubergines with few seeds and a creamy flesh once cooked.\n\n**Good for:** begun bhaja, begun bhorta, and with fish or dal.\n\n**Tip:** for bhorta, roast them whole over a flame until the skin chars, then peel and mash with onion, chilli and mustard oil.\n\n**Keep it:** in a cool place and use within three days.',
        regularPrice: 45,
        stock: 38,
      },
      {
        name: 'Cabbage',
        unit: '1 piece',
        shortDescription: 'A firm, fresh head of cabbage for bhaji, curry and coleslaw.',
        description:
          'A tightly packed head of about one kilogram, with crisp leaves.\n\n**Good for:** bandhakopi bhaji, cabbage with shrimp, noodles and coleslaw.\n\n**Keep it:** whole in the fridge for up to two weeks. Once cut, wrap it and use within a few days.',
        regularPrice: 45,
        stock: 26,
      },
      {
        name: 'Pumpkin',
        unit: '1 kg',
        shortDescription: 'Sweet, golden pumpkin for curry, bhaji and bhorta.',
        description:
          'Misti kumra with a sweet, dense flesh that turns soft and velvety when cooked.\n\n**Good for:** pumpkin bhaji, chhokka, bhorta and soup.\n\n**Keep it:** a cut piece stays fresh for about five days in the fridge, wrapped and with the seeds removed.',
        regularPrice: 70,
        sellingPrice: 60,
        stock: 18,
      },
      {
        name: 'Garlic',
        unit: '250 g',
        shortDescription: 'Whole local garlic bulbs with a strong, sharp flavour.',
        description:
          'Local garlic has small cloves and a stronger taste than imported garlic, so you need less of it.\n\n**Good for:** curry pastes, tadka for dal, bhorta and pickles.\n\n**Keep it:** in an airy basket at room temperature. Whole bulbs keep for weeks.',
        regularPrice: 55,
        stock: 80,
      },
      {
        name: 'Ginger',
        unit: '250 g',
        shortDescription: 'Fresh ginger root for curry pastes, marinades and tea.',
        description:
          'Plump ginger with a thin skin and a warm, peppery bite.\n\n**Good for:** ginger-garlic paste, meat marinades, stir-fries and ginger tea.\n\n**Tip:** scrape the skin off with the edge of a spoon. It is quicker than a peeler.\n\n**Keep it:** unpeeled in the fridge, or grated and frozen in small portions.',
        regularPrice: 70,
        stock: 64,
      },
      {
        name: 'Coriander Leaves',
        unit: '1 bunch',
        shortDescription: 'Fragrant fresh dhonepata to finish curries, bhorta and chutney.',
        description:
          'A fresh bunch of coriander with tender leaves and a bright, citrusy scent.\n\n**Good for:** finishing curries and dal, bhorta, chutney and salads.\n\n**Keep it:** stand the stems in a glass of water in the fridge, or wrap the bunch in a damp paper towel. It keeps for about five days.',
        regularPrice: 15,
        stock: 40,
      },
    ],
  },
  Fruits: {
    colour: 'mango',
    description:
      'Seasonal and everyday fruit, from bananas and lemons to mangoes and winter strawberries, ripe and ready to enjoy.',
    headline: 'Sweet, ripe and ready today',
    about:
      'We choose fruit to eat this week, not next month. Mangoes, papaya and bananas arrive close to ripe, and we check each box before it goes into your bag.\n\nWhat we stock follows the seasons: mangoes and lychees in summer, oranges and strawberries in winter. When a fruit is out of season, we would rather leave it off the shelf than sell you one without taste.',
    seoDescription:
      'Fresh bananas, mangoes, apples, oranges, papaya, pineapple and seasonal fruit, delivered.',
    products: [
      {
        name: 'Bananas',
        unit: '12 pieces',
        shortDescription: 'A dozen sweet sagor bananas for breakfast and snacks.',
        description:
          'Medium-sized sagor bananas, delivered just yellow, so they ripen nicely over the next few days.\n\n**Good for:** breakfast, oats, smoothies, banana pancakes and lunch boxes.\n\n**Keep it:** at room temperature and away from other fruit. Bananas speed up ripening around them.',
        regularPrice: 100,
        stock: 50,
      },
      {
        name: 'Apples',
        unit: '1 kg',
        shortDescription: 'Crisp, sweet red apples, about six to eight in a kilogram.',
        description:
          'Firm red apples with a crisp bite and a sweet, slightly tart taste.\n\n**Good for:** snacks, lunch boxes, fruit salads and baking.\n\n**Keep it:** in the fridge, where apples stay crisp for two weeks or more.',
        regularPrice: 280,
        sellingPrice: 250,
        stock: 35,
      },
      {
        name: 'Lemons',
        unit: '4 pieces',
        shortDescription: 'Juicy lemons for dal, drinks and salads.',
        description:
          'Thin-skinned lemons full of juice.\n\n**Good for:** a squeeze over dal and rice, lemonade, salads and marinades.\n\n**Tip:** roll a lemon firmly on the table before cutting. It gives more juice.\n\n**Keep it:** in the fridge in a closed bag for up to two weeks.',
        regularPrice: 40,
        stock: 75,
      },
      {
        name: 'Papaya',
        unit: '1 piece',
        shortDescription: 'A ripe papaya of about one kilogram, sweet and soft.',
        description:
          'A ripe papaya with orange flesh and a mild, honeyed sweetness.\n\n**Good for:** breakfast, fruit salad and smoothies.\n\n**Tip:** halve it, scoop out the seeds, and add a squeeze of lemon.\n\n**Keep it:** at room temperature until it gives slightly when pressed, then in the fridge.',
        regularPrice: 110,
        stock: 3,
      },
      {
        name: 'Mangoes',
        unit: '1 kg',
        shortDescription: 'Sweet, ripe mangoes, ready to eat. Usually three or four in a kilogram.',
        description:
          'Seasonal mangoes, picked mature and ripened naturally, without carbide.\n\n**Good for:** eating fresh, mango lassi, milkshakes and desserts.\n\n**Keep it:** at room temperature until fragrant and slightly soft. Chill for an hour before serving.',
        regularPrice: 180,
        stock: 42,
      },
      {
        name: 'Oranges',
        unit: '1 kg',
        shortDescription: 'Juicy, easy-to-peel oranges for snacks and fresh juice.',
        description:
          'Sweet oranges with loose skin that peels easily, which makes them perfect for lunch boxes.\n\n**Good for:** snacking, fresh juice and fruit salad.\n\n**Keep it:** in a cool place for a week, or in the fridge for longer.',
        regularPrice: 280,
        sellingPrice: 260,
        stock: 36,
      },
      {
        name: 'Pineapple',
        unit: '1 piece',
        shortDescription: 'A whole pineapple of about one kilogram, sweet with a little tang.',
        description:
          'A ripe, golden pineapple with juicy, fragrant flesh.\n\n**Good for:** fresh slices with salt and chilli, juice, salads and chutney.\n\n**Tip:** a leaf that pulls out easily from the crown means the fruit is ripe.\n\n**Keep it:** whole at room temperature for two days, or cut in a closed box in the fridge.',
        regularPrice: 60,
        stock: 28,
      },
      {
        name: 'Pomegranates',
        unit: '1 kg',
        shortDescription: 'Deep red pomegranates with crisp, juicy seeds.',
        description:
          'Heavy pomegranates full of sweet, ruby-red seeds.\n\n**Good for:** eating fresh, fruit salad, raita and juice.\n\n**Tip:** cut in half and tap the back with a wooden spoon over a bowl. The seeds fall out.\n\n**Keep it:** whole in the fridge for up to a month.',
        regularPrice: 420,
        stock: 16,
      },
      {
        name: 'Strawberries',
        unit: '250 g',
        shortDescription: 'Small, sweet winter strawberries from local farms.',
        description:
          'Bright red strawberries grown locally in the cool months. They are small but full of flavour.\n\n**Good for:** eating fresh, with yoghurt, in milkshakes and on pancakes.\n\n**Keep it:** unwashed in the fridge and eat within two days. Wash just before serving.',
        regularPrice: 320,
        stock: 12,
      },
    ],
  },
  'Fish & Meat': {
    colour: 'lagoon',
    description:
      'River fish, shrimp, chicken, beef and mutton, cleaned and cut the way your recipe needs.',
    headline: 'Cleaned, cut and kept cold',
    about:
      'Fish and meat leave our cold room in insulated bags with ice packs, and they are the last thing we pack, so they stay cold all the way to your door.\n\nFish is cleaned and cut into curry pieces unless the product says otherwise. Meat is weighed with the bone where the name says so. Please put everything in the fridge or freezer as soon as it arrives.',
    seoDescription:
      'Rui, hilsa, shrimp, broiler chicken, beef and mutton, cleaned, cut and delivered cold.',
    products: [
      {
        name: 'Rui Fish',
        unit: '1 kg',
        shortDescription: 'Fresh rui, cleaned and cut into curry pieces.',
        description:
          'Rui is the everyday river fish of Bangladesh: mild, firm and easy to cook. Ours is scaled, cleaned and cut into medium curry pieces, with the head packed separately.\n\n**Good for:** jhol, kalia and fried fish.\n\n**Tip:** rub the pieces with turmeric and salt and fry them lightly before you add them to the curry. They hold together better.\n\n**Keep it:** in the fridge and cook within a day, or freeze.',
        regularPrice: 380,
        stock: 20,
      },
      {
        name: 'Hilsa Fish',
        unit: '1 kg',
        shortDescription: 'Whole hilsa of about one kilogram, for bhapa, fry or shorshe ilish.',
        description:
          'Ilish is the national fish of Bangladesh, prized for its rich, delicate flesh. This is a whole fish of around one kilogram, scaled and cleaned.\n\n**Good for:** shorshe ilish, ilish bhapa, fried ilish and ilish polao.\n\n**Tip:** cook hilsa gently and briefly. Mustard oil, green chillies and a little turmeric are all it needs.\n\n**Keep it:** cook within a day, or freeze for up to a month.',
        regularPrice: 1500,
        sellingPrice: 1400,
        stock: 8,
      },
      {
        name: 'Shrimp',
        unit: '500 g',
        shortDescription: 'Medium shrimp, peeled and deveined, for malai curry and bhuna.',
        description:
          'Medium-sized golda and bagda shrimp, peeled and deveined with the tails on.\n\n**Good for:** chingri malai curry, shrimp bhuna, with vegetables and fried rice.\n\n**Tip:** shrimp cook in two to three minutes. Add them at the end, so they stay tender.\n\n**Keep it:** in the coldest part of the fridge and cook the same day, or freeze.',
        regularPrice: 450,
        stock: 15,
      },
      {
        name: 'Broiler Chicken',
        unit: '1 kg',
        shortDescription: 'Skinless broiler chicken, cut into curry pieces.',
        description:
          'Fresh broiler chicken, skinned and cut into about 12 curry pieces.\n\n**Good for:** chicken curry, roast, biryani and grilled chicken.\n\n**Tip:** marinate with yoghurt, ginger-garlic paste and spices for at least an hour for a softer curry.\n\n**Keep it:** in the fridge and cook within a day, or freeze for up to three months.',
        regularPrice: 230,
        stock: 40,
      },
      {
        name: 'Beef',
        unit: '1 kg',
        shortDescription: 'Fresh beef with bone, cut into curry pieces.',
        description:
          'Beef from the shoulder and leg, cut into medium pieces with some bone for a richer curry.\n\n**Good for:** kala bhuna, beef curry and tehari.\n\n**Tip:** cook it slowly. Beef becomes tender after about 1½ hours on a low flame, or 25 minutes in a pressure cooker.\n\n**Keep it:** in the fridge for up to two days, or freeze.',
        regularPrice: 780,
        stock: 18,
      },
      {
        name: 'Mutton',
        unit: '1 kg',
        shortDescription: 'Tender goat meat with bone for rezala, kacchi and curry.',
        description:
          'Khashi meat from young goats, cut into curry pieces with bone.\n\n**Good for:** rezala, kacchi biryani and mutton curry.\n\n**Tip:** marinate overnight with yoghurt and raw papaya paste for very soft meat.\n\n**Keep it:** in the fridge for up to two days, or freeze.',
        regularPrice: 1150,
        stock: 14,
      },
    ],
  },
  'Dairy & Eggs': {
    colour: 'blueberry',
    description:
      'Milk, yoghurt, butter, paneer, cheese and fresh eggs, kept cold from the dairy to your door.',
    headline: 'For tea, payesh and breakfast',
    about:
      'Dairy travels in the same cold bags as fish and meat, so milk and yoghurt arrive chilled. Every pack carries a use-by date, and we only send packs with plenty of days left.\n\nEggs are checked for cracks before packing and travel in sturdy trays. If one arrives broken, tell us and we will refund it.',
    seoDescription:
      'Fresh milk, eggs, yoghurt, butter, paneer and cheese, delivered chilled to your door.',
    products: [
      {
        name: 'Chicken Eggs',
        unit: '12 pieces',
        shortDescription: 'A dozen fresh brown eggs from farm hens.',
        description:
          'Medium brown eggs, collected within the last few days and checked for cracks.\n\n**Good for:** omelettes, egg curry, baking and boiled eggs for breakfast.\n\n**Tip:** to check freshness, place an egg in water. A fresh egg lies flat on the bottom.\n\n**Keep it:** in the fridge, in the tray, pointed end down.',
        regularPrice: 150,
        sellingPrice: 140,
        stock: 90,
      },
      {
        name: 'Liquid Milk',
        unit: '1 litre',
        shortDescription: 'Pasteurised full-cream milk for tea, payesh and cereal.',
        description:
          'Creamy, full-fat milk, pasteurised and packed in a resealable bottle.\n\n**Good for:** tea, coffee, payesh, cereal and homemade yoghurt.\n\n**Keep it:** in the fridge. Once opened, use within three days.',
        regularPrice: 100,
        stock: 60,
      },
      {
        name: 'Plain Yoghurt',
        unit: '500 g',
        shortDescription: 'Thick, unsweetened yoghurt for borhani, raita and marinades.',
        description:
          'Tok doi set from whole milk, thick and pleasantly sour.\n\n**Good for:** borhani, raita, meat marinades and a cool bowl with rice.\n\n**Keep it:** in the fridge and use within five days of opening.',
        regularPrice: 110,
        stock: 25,
      },
      {
        name: 'Butter',
        unit: '200 g',
        shortDescription: 'Creamy salted butter for toast, baking and cooking.',
        description:
          'Smooth salted butter made from fresh cream.\n\n**Good for:** toast and paratha, cakes and cookies, and finishing a pot of rice or vegetables.\n\n**Tip:** take it out of the fridge ten minutes before breakfast. It spreads without tearing the bread.\n\n**Keep it:** in the fridge, well wrapped.',
        regularPrice: 230,
        stock: 20,
      },
      {
        name: 'Paneer',
        unit: '200 g',
        shortDescription: 'Fresh, firm cottage cheese for curries, kebabs and stir-fries.',
        description:
          'Soft but firm fresh cheese that holds its shape when cooked and soaks up spices well.\n\n**Good for:** paneer curry, palak paneer, tikka and stir-fries.\n\n**Tip:** soak the cubes in warm salted water for ten minutes before cooking. They turn softer.\n\n**Keep it:** in the fridge in water, changed daily, and use within three days.',
        regularPrice: 220,
        stock: 17,
      },
      {
        name: 'Cheese',
        unit: '250 g',
        shortDescription: 'Mild cheddar-style cheese that slices and melts well.',
        description:
          'A mild, creamy cheese for everyday use.\n\n**Good for:** sandwiches, pasta, omelettes and homemade pizza.\n\n**Keep it:** wrapped in the fridge. Use within two weeks of opening.',
        regularPrice: 340,
        sellingPrice: 310,
        stock: 21,
      },
    ],
  },
  'Oil & Essentials': {
    colour: 'cocoa',
    description:
      'Cooking oils, salt, sugar, ghee, honey and the other basics every kitchen runs out of.',
    headline: 'What every kitchen needs',
    about:
      'These are the basics you notice only when they run out. Add them to your regular order and you will never be left without oil on a busy evening.\n\nWe keep the sizes most families use in a month, and we buy sealed packs from distributors, never loose or decanted oil.',
    seoDescription:
      'Soybean and mustard oil, salt, sugar, ghee, honey and kitchen essentials, delivered.',
    products: [
      {
        name: 'Soybean Oil',
        unit: '2 litre',
        shortDescription: 'Refined, fortified soybean oil for everyday cooking and frying.',
        description:
          'A light, neutral oil fortified with vitamin A, in a sealed 2-litre bottle.\n\n**Good for:** everyday curries, bhaji, deep frying and baking.\n\n**Keep it:** closed, away from the stove and out of sunlight.',
        regularPrice: 380,
        sellingPrice: 365,
        stock: 55,
      },
      {
        name: 'Mustard Oil',
        unit: '1 litre',
        shortDescription: 'Pungent cold-pressed mustard oil for bhorta, fish and pickles.',
        description:
          'Shorisher tel pressed from mustard seeds, with the sharp, nose-tingling flavour that Bangladeshi bhorta needs.\n\n**Good for:** bhorta, fish curries, pickles and a drizzle over hot rice.\n\n**Tip:** for cooking, heat it until it just smokes, then let it cool a little. This mellows the sharpness.\n\n**Keep it:** closed, in a cool, dark place.',
        regularPrice: 290,
        stock: 35,
      },
      {
        name: 'Salt',
        unit: '1 kg',
        shortDescription: 'Fine iodised table salt.',
        description:
          'Free-flowing iodised salt for cooking and the table.\n\n**Good for:** everything.\n\n**Keep it:** in a dry, closed container. A few grains of rice in the jar keep it from clumping.',
        regularPrice: 42,
        stock: 100,
      },
      {
        name: 'Sugar',
        unit: '1 kg',
        shortDescription: 'Fine white sugar for tea, sweets and baking.',
        description:
          'Refined white sugar with fine crystals that dissolve quickly.\n\n**Good for:** tea and coffee, payesh, sweets, cakes and lemonade.\n\n**Keep it:** in a dry, closed container, away from ants.',
        regularPrice: 130,
        stock: 85,
      },
      {
        name: 'Ghee',
        unit: '400 g',
        shortDescription: 'Pure cow ghee with a rich, nutty aroma for polao and sweets.',
        description:
          'Clarified butter, slowly simmered for a golden colour and a deep, nutty fragrance.\n\n**Good for:** polao, biryani, halwa, a spoonful over dal and hot rice.\n\n**Keep it:** at room temperature with a clean, dry spoon. It keeps for months.',
        regularPrice: 620,
        stock: 14,
      },
      {
        name: 'Honey',
        unit: '500 g',
        shortDescription: 'Golden natural honey for tea, toast and desserts.',
        description:
          'Pure honey from Sundarbans-area beekeepers, with a floral, slightly smoky taste.\n\n**Good for:** tea, warm lemon water, toast, oats and desserts.\n\n**Tip:** honey that turns cloudy or thick is still good. Stand the jar in warm water to make it runny again.\n\n**Keep it:** closed at room temperature. Never in the fridge.',
        regularPrice: 450,
        stock: 32,
      },
      {
        name: 'Tomato Ketchup',
        unit: '340 g',
        shortDescription: 'Thick, sweet and tangy ketchup for snacks and noodles.',
        description:
          'A rich tomato ketchup with a balance of sweet and sour.\n\n**Good for:** singara, samosa, fries, noodles and sandwiches.\n\n**Keep it:** in the fridge after opening.',
        regularPrice: 140,
        stock: 44,
      },
    ],
  },
  'Snacks & Drinks': {
    colour: 'rose',
    description:
      'Tea, coffee, bread, biscuits, nuts and quick bites for tea time, lunch boxes and late-night hunger.',
    headline: 'Something for tea time',
    about:
      'Four o’clock tea is a ritual in most homes, and this aisle keeps it going: strong black tea, biscuits to dip, and something salty on the side.\n\nYou will also find bread for breakfast, noodles for a quick dinner and nuts for long afternoons. Check the dates on bread and juice when they arrive, and we will replace anything that is not right.',
    seoDescription:
      'Black tea, coffee, bread, biscuits, noodles, nuts and drinks, delivered to your door.',
    products: [
      {
        name: 'Black Tea',
        unit: '400 g',
        shortDescription: 'Strong, malty black tea from Sylhet gardens.',
        description:
          'A bold CTC black tea that brews dark and strong, perfect with milk and sugar.\n\n**Good for:** milk tea, red tea with lemon and masala tea.\n\n**Tip:** for masala tea, boil the leaves with a crushed cardamom pod, a slice of ginger and a small piece of cinnamon.\n\n**Keep it:** in an airtight tin away from strong smells.',
        regularPrice: 240,
        stock: 40,
      },
      {
        name: 'Instant Noodles',
        unit: '8 pack',
        shortDescription: 'Quick noodles with a masala sachet. Ready in two minutes.',
        description:
          'A family pack of eight instant noodles, each with its own masala sachet.\n\n**Good for:** a quick snack, lunch boxes and late-night hunger.\n\n**Tip:** add an egg, chopped vegetables or leftover chicken for a fuller meal.\n\n**Keep it:** in a dry cupboard.',
        regularPrice: 160,
        stock: 60,
      },
      {
        name: 'Coffee',
        unit: '100 g',
        shortDescription:
          'Ground coffee with a rich aroma, for filter, French press or a moka pot.',
        description:
          'Medium-roast ground coffee with notes of chocolate and caramel.\n\n**Good for:** filter coffee, French press, moka pot and iced coffee.\n\n**Tip:** use one heaped tablespoon for every cup of water.\n\n**Keep it:** in an airtight container away from heat. Do not refrigerate.',
        regularPrice: 290,
        stock: 27,
      },
      {
        name: 'White Bread',
        unit: '400 g',
        shortDescription: 'Soft sliced bread, baked fresh for toast and sandwiches.',
        description:
          'A soft white sandwich loaf, sliced and baked by a local bakery the day before delivery.\n\n**Good for:** toast, sandwiches, French toast and bread pudding.\n\n**Keep it:** in its bag at room temperature for three days, or freeze slices and toast them straight from frozen.',
        regularPrice: 70,
        stock: 30,
      },
      {
        name: 'Digestive Biscuits',
        unit: '400 g',
        shortDescription: 'Crisp, lightly sweet wheat biscuits for dipping in tea.',
        description:
          'Wholewheat biscuits with a crumbly texture and a gentle sweetness.\n\n**Good for:** tea time, lunch boxes and cheesecake bases.\n\n**Keep it:** in an airtight tin after opening, so they stay crisp.',
        regularPrice: 180,
        sellingPrice: 160,
        stock: 52,
      },
      {
        name: 'Peanuts',
        unit: '500 g',
        shortDescription: 'Whole peanuts in the shell, ready to roast.',
        description:
          'Raw peanuts in their shells, a winter favourite for roasting at home.\n\n**Good for:** roasting with sand or salt, chanachur mixes and chutneys.\n\n**Keep it:** in a dry, airy place. Shelled peanuts keep best in the fridge.',
        regularPrice: 130,
        stock: 46,
      },
      {
        name: 'Cashew Nuts',
        unit: '250 g',
        shortDescription: 'Whole, creamy cashews for snacks, korma and desserts.',
        description:
          'Large whole cashews with a buttery taste.\n\n**Good for:** snacking, korma and rezala, polao, firni and halwa.\n\n**Tip:** soak them in warm water for 20 minutes and blend into a paste for rich, creamy gravies.\n\n**Keep it:** in an airtight jar in the fridge, so the oils stay fresh.',
        regularPrice: 420,
        stock: 19,
      },
      {
        name: 'Orange Juice',
        unit: '1 litre',
        shortDescription: 'Pure orange juice without added sugar.',
        description:
          'Juice from ripe oranges, with nothing added.\n\n**Good for:** breakfast, iftar and smoothies.\n\n**Keep it:** in the fridge. Once opened, finish within four days.',
        regularPrice: 260,
        stock: 0,
      },
    ],
  },
};

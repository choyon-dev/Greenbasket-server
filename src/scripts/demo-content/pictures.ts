import { CategoryModel } from '../../modules/categories/category.model.js';
import { updateProduct } from '../../modules/products/product-admin.service.js';
import { ProductModel } from '../../modules/products/product.model.js';

/**
 * Placeholders from TheMealDB, linked and never copied, because some show real brands. Every product
 * of the demo catalogue has one.
 */
const PICTURES: Record<string, string> = {
  'Miniket Rice': 'Basmati Rice',
  'Nazirshail Rice': 'Jasmine Rice',
  'Chinigura Rice': 'Arabic Rice',
  'Atta Flour': 'Flour',
  'Rolled Oats': 'Oats',
  'Brown Rice': 'Brown Rice',
  'Red Lentils (Masoor Dal)': 'Red Lentils',
  Chickpeas: 'Chickpeas',
  'Turmeric Powder': 'Turmeric Powder',
  'Chilli Powder': 'Chilli Powder',
  'Toor Dal': 'Toor Dal',
  'Cumin Powder': 'Cumin Seeds',
  'Cinnamon Sticks': 'Cinnamon Stick',
  Cardamom: 'Cardamom',
  Potatoes: 'Potatoes',
  Onions: 'Red Onions',
  Tomatoes: 'Tomatoes',
  Spinach: 'Spinach',
  'Green Chillies': 'Green Chilli',
  Carrots: 'Carrots',
  Cucumbers: 'Cucumber',
  Aubergines: 'Aubergine',
  Cabbage: 'Cabbage',
  Pumpkin: 'Pumpkin',
  Garlic: 'Garlic',
  Ginger: 'Ginger',
  'Coriander Leaves': 'Coriander',
  Bananas: 'Banana',
  Apples: 'Apples',
  Lemons: 'Lemon',
  Papaya: 'Papaya',
  Mangoes: 'Mango',
  Oranges: 'Orange',
  Pineapple: 'Pineapple',
  Pomegranates: 'Pomegranate',
  Strawberries: 'Strawberries',
  'Rui Fish': 'White Fish',
  'Hilsa Fish': 'Herring',
  Shrimp: 'Prawns',
  'Broiler Chicken': 'Chicken Legs',
  Beef: 'Beef',
  Mutton: 'Goat Meat',
  'Chicken Eggs': 'Eggs',
  'Liquid Milk': 'Milk',
  'Plain Yoghurt': 'Yogurt',
  Butter: 'Butter',
  Paneer: 'Paneer',
  Cheese: 'Cheese',
  'Soybean Oil': 'Vegetable Oil',
  'Mustard Oil': 'Rapeseed Oil',
  Salt: 'Salt',
  Sugar: 'Sugar',
  Ghee: 'Ghee',
  Honey: 'Honey',
  'Tomato Ketchup': 'Tomato Ketchup',
  'Black Tea': 'Tea',
  'Instant Noodles': 'Noodles',
  Coffee: 'Coffee',
  'White Bread': 'Bread',
  'Digestive Biscuits': 'Digestive Biscuits',
  Peanuts: 'Peanuts',
  'Cashew Nuts': 'Cashew Nuts',
  'Orange Juice': 'Orange Juice',
};

/** The aisles of the demo shop: a category, its large product and words about it. */
export const SAMPLE_AISLES = [
  ['Fruits', 'Mangoes', 'Mangoes', 'Sweet, ripe and ready to eat today.'],
  ['Vegetables', 'Tomatoes', 'Tomatoes', 'For the curry, the salad and everything in between.'],
  ['Fish & Meat', 'Shrimp', 'Shrimp', 'For malai curry tonight, or a quick bhuna.'],
  ['Dairy & Eggs', 'Liquid Milk', 'Milk', 'For tea, payesh and breakfast.'],
  ['Rice & Grains', 'Miniket Rice', 'Rice', 'Slim grains for every day of the week.'],
  ['Lentils & Spices', 'Chilli Powder', 'Spices', 'Colour and warmth for every curry.'],
  ['Oil & Essentials', 'Honey', 'Honey', 'One spoon in your tea, one on your bread.'],
  ['Snacks & Drinks', 'Black Tea', 'Tea time', 'Strong black tea, and something to dip in it.'],
] as const;

/** Things that run out every week. */
export const SAMPLE_EVERYDAY = [
  'Chicken Eggs',
  'Liquid Milk',
  'White Bread',
  'Onions',
  'Potatoes',
  'Red Lentils (Masoor Dal)',
  'Soybean Oil',
  'Black Tea',
];

const getPictureUrl = (picture: string, size = '-medium') =>
  `https://www.themealdb.com/images/ingredients/${encodeURIComponent(picture)}${size}.png`;

/** Gives a picture to each demo product and aisle that has none. Pictures chosen in the dashboard stay. */
export async function addSamplePictures(): Promise<number> {
  let added = 0;
  for (const [name, picture] of Object.entries(PICTURES)) {
    const product = await ProductModel.findOne({ name });
    if (!product || product.images.length > 0 || product.cutoutUrl) continue;
    const isLarge = SAMPLE_AISLES.some(([, aisleProduct]) => aisleProduct === name);
    const url = getPictureUrl(picture, isLarge ? '' : undefined);
    await updateProduct(product.id, { images: [{ url, alt: name }], cutoutUrl: url });
    added += 1;
  }
  for (const [name, product] of SAMPLE_AISLES) {
    const imageUrl = getPictureUrl(PICTURES[product] ?? product);
    await CategoryModel.updateOne({ name, imageUrl: null }, { imageUrl });
  }
  return added;
}

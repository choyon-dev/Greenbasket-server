export interface SampleShelf {
  name: string;
  description: string;
  headline: string;
  about: string;
  /** Its picture is the first of these. */
  products: string[];
  shelves?: SampleShelf[];
}

/** Shelves inside some aisles, so the tree of categories and its pages can be seen. */
export const SAMPLE_SHELVES: Record<string, SampleShelf[]> = {
  'Rice & Grains': [
    {
      name: 'Rice',
      description: 'Everyday rice for daily bhaat, and fragrant rice for special days.',
      headline: 'From daily bhaat to Friday polao',
      about:
        'Slim Miniket for everyday meals, softer Nazirshail for a lighter plate, and wholegrain brown rice for more fibre.\n\nRinse rice two or three times before cooking to remove extra starch, and the grains stay separate.',
      products: ['Miniket Rice', 'Nazirshail Rice', 'Brown Rice'],
      shelves: [
        {
          name: 'Aromatic Rice',
          description: 'Small, fragrant grains for polao, khichuri and payesh.',
          headline: 'A little goes a long way',
          about:
            'Aromatic rice such as Chinigura is short, fragrant and rich. It is the rice for polao, bhuna khichuri and payesh.\n\nFry the washed grains in a spoon of ghee before adding water, and they keep their shape and scent.',
          products: ['Chinigura Rice'],
        },
      ],
    },
    {
      name: 'Flour & Oats',
      description: 'Whole wheat atta for ruti and paratha, and oats for a quick breakfast.',
      headline: 'For ruti, paratha and breakfast',
      about:
        'Our atta is ground from whole wheat, so ruti stays soft and paratha turns flaky. Rolled oats make a warm breakfast in five minutes.\n\nKeep flour in an airtight container and use it within two months of opening.',
      products: ['Atta Flour', 'Rolled Oats'],
    },
  ],
  'Lentils & Spices': [
    {
      name: 'Lentils & Pulses',
      description: 'Masoor, toor and chickpeas for daily dal, chola and curries.',
      headline: 'A pot of dal for every day',
      about:
        'Red masoor cooks in twenty minutes without soaking. Toor dal gives a thicker, nuttier dal, and chickpeas make chola and ghugni.\n\nStore lentils in airtight jars. Older lentils take longer to cook, so buy what you use in a month.',
      products: ['Red Lentils (Masoor Dal)', 'Toor Dal', 'Chickpeas'],
    },
    {
      name: 'Spices',
      description: 'Ground and whole spices that give every curry its colour and warmth.',
      headline: 'The masala box, refilled',
      about:
        'Turmeric for colour, chilli for heat, roasted cumin for depth, and whole cinnamon and cardamom for rice and desserts.\n\nGround spices are best within three months. Keep them in closed jars away from the stove.',
      products: ['Chilli Powder', 'Turmeric Powder', 'Cumin Powder', 'Cinnamon Sticks', 'Cardamom'],
    },
  ],
  'Fish & Meat': [
    {
      name: 'Fish & Seafood',
      description: 'Rui, hilsa and shrimp, cleaned and cut for the curry pot.',
      headline: 'From the river to your table',
      about:
        'Our buyers choose fish at the wholesale market each morning. Rui is cut into curry pieces, hilsa comes whole and cleaned, and shrimp are peeled and deveined.\n\nPut fish in the fridge as soon as it arrives, and cook it within a day.',
      products: ['Shrimp', 'Rui Fish', 'Hilsa Fish'],
    },
    {
      name: 'Meat & Poultry',
      description: 'Broiler chicken, beef and mutton, cut into curry pieces.',
      headline: 'For curries, roasts and biryani',
      about:
        'Chicken comes skinless in about twelve pieces. Beef and mutton are cut with bone, which gives a richer curry.\n\nMarinate meat for at least an hour for a softer result, or overnight for kacchi.',
      products: ['Broiler Chicken', 'Beef', 'Mutton'],
    },
  ],
};

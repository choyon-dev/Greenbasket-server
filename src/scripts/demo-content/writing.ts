/**
 * Pages and blog posts of the demo shop. The store, its address and its promises are invented, so
 * reviewers see a shop that reads like a real one. Pictures are linked from TheMealDB.
 */

interface SamplePage {
  title: string;
  body: string;
  isPublished: boolean;
  showInFooter?: boolean;
}

interface SamplePost {
  title: string;
  excerpt: string;
  body: string;
  coverImageUrl: string | null;
  /** Days from today: negative is in the past. Null leaves the post as a draft. */
  publishedInDays: number | null;
}

const MEAL_PHOTOS = 'https://www.themealdb.com/images/media/meals';

export const SAMPLE_PAGES: SamplePage[] = [
  {
    title: 'Delivery',
    isPublished: true,
    showInFooter: true,
    body: `GreenBasket delivers across Dhaka every day of the week, including Fridays and public holidays.

## Delivery times

- **Order before 12:00** and we deliver the same evening, between 17:00 and 21:00.
- **Order after 12:00** and we deliver the next morning, between 9:00 and 13:00.

During Eid and other busy weeks, deliveries can take a little longer. We send you a message if your order will be late.

## Delivery charge

Every order has a flat delivery charge of ৳60. **Orders of ৳1,000 or more are delivered free.** The charge is shown in your cart before you check out, so there are no surprises.

## Areas we cover

Dhanmondi, Mohammadpur, Lalmatia, Gulshan, Banani, Baridhara, Bashundhara, Mirpur, Uttara, Mohakhali and Tejgaon. The full list is in the checkout. If your area is not there yet, write to us and we will tell you when we arrive.

## When your order arrives

Our delivery rider calls you about 15 minutes before arrival. Please check your bag at the door. Fish, meat and dairy come in a separate cold bag with ice packs; put them in the fridge straight away.`,
  },
  {
    title: 'Returns and refunds',
    isPublished: true,
    showInFooter: true,
    body: `We want every bag to be right. If something is not, we fix it.

## Fresh food

If a fruit, vegetable, fish, meat or dairy product is damaged, spoiled or not what you ordered, tell us **within 24 hours of delivery**. Email us a photo or call us, and we refund the item or replace it with your next order. You do not need to send fresh food back.

## Packaged food

Unopened packaged items with a broken seal, a dent that reaches the contents or a passed use-by date can be returned within 3 days. Our rider collects them with your next delivery.

## Cancelling an order

You can cancel an order yourself from **My orders** until we start preparing it. After that, please call us and we will do our best.

## How refunds are paid

- **Card payments** go back to the same card. Your bank usually shows the refund within 5 to 7 working days.
- **Cash on delivery** refunds are paid in cash by the rider or by mobile wallet, whichever you prefer.`,
  },
  {
    title: 'About us',
    isPublished: true,
    showInFooter: true,
    body: `GreenBasket is a neighbourhood grocery shop that happens to live online.

We started with a simple idea: the daily bazar takes time that most families in Dhaka no longer have, but the food should still be as fresh as the market's. So we go to the wholesale markets early each morning, choose the vegetables, fish and fruit ourselves, and pack them the same day.

## What we care about

- **Freshness over range.** We would rather stock fewer products and sell them fresh.
- **Honest prices.** The price you see is the price you pay. Offers show the regular price next to the sale price.
- **People, not tickets.** When something goes wrong, a real person answers the phone.

## Who we are

A small team of buyers, packers and riders working from a warehouse in Tejgaon. Most of us grew up cooking with our mothers, and we shop for your kitchen the way we shop for our own.`,
  },
  {
    title: 'Frequently asked questions',
    isPublished: true,
    showInFooter: true,
    body: `## Do I need an account to order?

You can browse and fill your cart without an account. To place an order, create a free account, so you can follow your order and see your order history.

## How can I pay?

Cash on delivery, or by card online. Card payments are processed securely by our payment provider; we never see or store your card number.

## Why is the weight of my vegetables slightly different?

Fresh produce varies in size. We pack as close to the ordered weight as we can, and we never charge for more than you receive.

## Can I change my order after placing it?

Until we start preparing your order, you can cancel it from **My orders** and order again. After that, call us and we will try to help.

## Do you have a minimum order?

No. Orders below ৳1,000 have a ৳60 delivery charge; orders above are delivered free.

## Who answers the shopping assistant?

The assistant is an AI model that knows our current products. Its answers are suggestions and can be wrong. The shop pages always show the correct price and stock.`,
  },
  {
    title: 'Privacy policy',
    isPublished: true,
    showInFooter: true,
    body: `This page explains what we collect when you shop with GreenBasket, and why.

## What we keep

- Your **name, email and phone number**, so we can reach you about your orders.
- Your **delivery address**, so our riders can find you.
- Your **orders and reviews**, so you can see your history and other customers can read what you wrote.

We do not store card numbers. Card payments go directly to our payment provider.

## What we do not do

We do not sell your details, and we do not share them with anyone except the services we need to run the shop: our payment provider, our email service and our delivery riders, who see only your name, phone number and address.

## Questions to the shopping assistant

Before a question reaches the AI model, we remove phone numbers and email addresses from it. Please do not type other personal details into the assistant.

## Your choices

You can update your details in your account at any time. To delete your account, write to us and we will remove your personal details within 30 days, keeping only what the law requires for invoices.`,
  },
  {
    title: 'Terms of service',
    isPublished: false,
    body: `A draft for the store to finish. It is not published, so shoppers do not see it yet.

## Orders

An order is accepted when we confirm it. If an item is out of stock after you order, we remove it and refund its price.

## Prices

Prices include VAT. Offer prices are valid only between the dates shown on the product.`,
  },
];

export const SAMPLE_POSTS: SamplePost[] = [
  {
    title: 'How to keep leafy greens fresh for a whole week',
    excerpt:
      'Spinach, lal shak and coriander wilt fast in Dhaka’s heat. Three simple habits keep them crisp until the last leaf.',
    coverImageUrl: `${MEAL_PHOTOS}/bqx8mc1782684286.jpg`,
    publishedInDays: -2,
    body: `Leafy greens lose water through their leaves, and in a warm kitchen they can go limp in a single afternoon. The good news: a few small habits make them last days longer.

## 1. Do not wash them until you cook

Water left on the leaves makes them rot faster. Brush off loose soil, and save the proper wash for just before cooking.

## 2. Wrap them in a dry cloth

Wrap the bunch loosely in a clean cotton cloth or a paper towel, then put it in a bag or a box. The cloth catches extra moisture, and the bag keeps the leaves from drying out.

## 3. Keep herbs like flowers

Coriander and mint last longest standing in a glass of water, stems down, with a loose bag over the leaves. Change the water every two days.

## A quick rescue

Greens that have already gone a little limp come back to life in a bowl of ice-cold water. Leave them for 15 minutes, then dry them well.

With these steps, spinach keeps for 4 to 5 days and coriander for about a week.`,
  },
  {
    title: 'Five weeknight dals from one bag of masoor',
    excerpt:
      'Red lentils cook in twenty minutes and change character with every tadka. Here are five ways we cook them at home.',
    coverImageUrl: `${MEAL_PHOTOS}/wuxrtu1483564410.jpg`,
    publishedInDays: -6,
    body: `Masoor dal needs no soaking, costs little and is ready before the rice. Start every version the same way: boil **1 cup of dal** with **3 cups of water**, half a teaspoon of turmeric and salt until soft, then whisk it smooth. The tadka makes the difference.

## 1. Everyday patla dal

Fry sliced onion and two dried red chillies in a spoon of oil until golden. Pour over thin dal and finish with chopped coriander.

## 2. Garlic dal

Fry six crushed garlic cloves in mustard oil until just brown. The smell alone brings everyone to the table.

## 3. Dal with spinach

Stir a bunch of chopped spinach into the boiling dal for the last five minutes. Finish with a cumin and garlic tadka.

## 4. Lemony dal

Keep the dal thick, add a squeeze of lemon and a pinch of sugar, and temper with mustard seeds and curry leaves.

## 5. Mango dal

In summer, add a few slices of green mango while the dal cooks. It turns sour, fresh and perfect with hot rice.

**Shopping list:** red lentils, onions, garlic, dried chillies, turmeric, mustard oil, coriander leaves and lemons.`,
  },
  {
    title: 'A family biryani without the fuss',
    excerpt:
      'Kacchi takes a whole day. This one-pot mutton biryani takes two hours and still tastes like a celebration.',
    coverImageUrl: `${MEAL_PHOTOS}/xrttsx1487339558.jpg`,
    publishedInDays: -11,
    body: `Biryani does not have to wait for a wedding. This version cooks the meat and rice in one pot and serves six.

## You need

- 1 kg mutton with bone
- 500 g Chinigura or other aromatic rice
- 250 g plain yoghurt
- 3 large onions, thinly sliced
- 2 tablespoons ginger-garlic paste
- Cinnamon, cardamom, bay leaves and cloves
- 4 tablespoons ghee and a little oil
- Salt, chilli powder and a few potatoes

## Method

1. Marinate the mutton with yoghurt, ginger-garlic paste, chilli and salt for at least an hour.
2. Fry the onions in oil until deep golden. Keep half aside for the top.
3. Add the whole spices and the meat, and cook on low heat, covered, for about an hour, until tender. Add the potatoes for the last 20 minutes.
4. Wash and drain the rice, then spread it over the meat. Add hot water to cover the rice by one finger.
5. Drizzle with ghee, scatter the fried onions, and cook on the lowest heat with a tight lid for 25 minutes.

Leave it closed for ten minutes before serving. Borhani on the side makes it complete.`,
  },
  {
    title: 'Mango season: which variety, and when',
    excerpt:
      'From the first Gopalbhog in May to the last Fazli in August, a short guide to Bangladesh’s mango calendar.',
    coverImageUrl: `${MEAL_PHOTOS}/u1gisz1784732667.jpg`,
    publishedInDays: -190,
    body: `Every mango has its moment. Buying the right variety at the right time is the difference between good and unforgettable.

## Late May: Gopalbhog

The first good mango of the year. Small, fibre-free and very sweet.

## June: Himsagar and Khirsapat

For many people, the best of all. Smooth, fragrant and with a thin skin. Eat them fresh and cold.

## Late June to July: Langra

Green even when ripe, with a sharp, refreshing sweetness. Perfect for mango lassi.

## July: Amrapali

Deep orange flesh, rich and sweet, and small enough for one person.

## August: Fazli

The giant that closes the season. Great for eating, pickles and amsotto.

## How to choose

Smell the stem end: a ripe mango smells sweet. It should give a little when pressed. Avoid mangoes with black spots that are soft to the touch.

We stock each variety only in its season, so the mangoes in our shop are always the ones at their best right now.`,
  },
  {
    title: 'Prawn malai curry in thirty minutes',
    excerpt:
      'Coconut milk, a little sugar and prawns that cook in three minutes: a dinner that tastes like a weekend.',
    coverImageUrl: `${MEAL_PHOTOS}/qqlwv91763501559.jpg`,
    publishedInDays: -24,
    body: `Chingri malai curry sounds festive, but it is one of the quickest curries you can make.

## You need

- 500 g shrimp, peeled and deveined
- 1 cup coconut milk
- 1 onion, grated
- 1 tablespoon ginger paste
- Turmeric, chilli powder, a pinch of sugar
- 2 cardamom pods, a small piece of cinnamon, a bay leaf
- Ghee and oil

## Method

1. Rub the shrimp with turmeric and salt, and fry them for one minute on each side. Take them out.
2. In the same pan, fry the whole spices, then the grated onion until soft and light brown.
3. Add ginger, chilli and a splash of water, and cook until the oil separates.
4. Pour in the coconut milk and add the sugar. Simmer for five minutes.
5. Return the shrimp and cook for two to three minutes, no more.

Finish with a teaspoon of ghee and serve with plain rice.`,
  },
  {
    title: 'A week of groceries for a family of four',
    excerpt:
      'How we plan a week of meals with one order, less waste and no last-minute trips to the shop.',
    coverImageUrl: `${MEAL_PHOTOS}/wyxwsp1486979827.jpg`,
    publishedInDays: -31,
    body: `Planning once a week saves time, money and a lot of wilted coriander. Here is the list we use as a starting point for four people.

## The base

- Miniket rice, 5 kg
- Red lentils, 1 kg
- Atta flour, 2 kg
- Soybean oil, 2 litres
- Onions, 2 kg, potatoes, 2 kg, garlic and ginger

## Fresh for the week

- Two kinds of leafy greens, for the first three days
- Tomatoes, cucumbers and green chillies
- Carrots, cabbage and pumpkin, which keep longer
- Rui fish, 1 kg, and broiler chicken, 1 kg
- A dozen eggs and two litres of milk

## Fruit and snacks

- Bananas and a seasonal fruit
- Bread, biscuits and tea

## Tips that help

1. **Cook the most fragile things first.** Greens and fish on day one or two; cabbage and pumpkin at the end of the week.
2. **Cook dal in a larger batch.** It keeps for two days in the fridge and makes a quick lunch.
3. **Keep one meal flexible.** Khichuri or fried rice uses whatever is left on Friday.

An order like this is usually above ৳1,000, so delivery is free.`,
  },
  {
    title: 'How your order is picked, packed and delivered',
    excerpt:
      'What happens between the moment you place an order and the moment the rider rings your bell.',
    coverImageUrl: `${MEAL_PHOTOS}/7ytdtz1784833420.jpg`,
    publishedInDays: -45,
    body: `We often get asked how we keep things fresh. Here is a day in our warehouse.

## 5:00: the market

Our buyers are at the wholesale markets before sunrise. They choose vegetables, fruit and fish by hand and reject what is not good enough.

## 8:00: checking and sorting

Everything is weighed, checked again and stored: dry goods on shelves, fresh produce in a cool room, and fish, meat and dairy in the cold room.

## Through the day: picking

When your order is confirmed, a picker collects it item by item. Heavy things go in first, eggs and soft fruit on top, and cold items into an insulated bag with ice packs.

## A second look

Before the bag is closed, another team member checks it against your order. If an item is not good enough to send, we leave it out and refund it, rather than sending something we would not buy ourselves.

## On the road

Riders leave in small groups by area, so your bag spends as little time on the road as possible. The rider calls you before arriving.

You can follow each step in **My orders**: pending, confirmed, processing, ready for delivery, out for delivery and delivered.`,
  },
  {
    title: 'Keep your spices fragrant for longer',
    excerpt:
      'Spices rarely spoil, but they quietly lose their aroma. Four habits that keep your masala box lively.',
    coverImageUrl: `${MEAL_PHOTOS}/sywrsu1511463066.jpg`,
    publishedInDays: -60,
    body: `A spice that has lost its smell has lost its taste. Here is how to keep them at their best.

## Buy small, buy often

Ground spices are best within three months of opening. A small pack you finish beats a big one that fades.

## Keep them away from the stove

Heat and steam are the enemies of aroma. Store spices in a drawer or cupboard, not on a shelf above the hob.

## Use a dry spoon

A wet spoon brings moisture into the jar, and the powder clumps. Keep a dry spoon in your masala box.

## Choose whole when you can

Whole cumin, cinnamon and cardamom keep their aroma for a year or more. Dry-roast and grind a little when you need it, and the difference is clear in every dish.

**Quick test:** rub a pinch between your fingers. If you can barely smell it, it is time for a fresh pack.`,
  },
  {
    title: 'Pitha season: winter mornings with rice flour and date molasses',
    excerpt:
      'Bhapa pitha, chitoi and patishapta. A preview of our winter pitha guide, with shopping lists for each.',
    coverImageUrl: `${MEAL_PHOTOS}/sywswr1511383814.jpg`,
    publishedInDays: 14,
    body: `Scheduled post: it appears in the blog by itself on its date.

Winter in Bangladesh smells of khejur gur and steaming rice flour. In this guide, we share three family recipes for bhapa pitha, chitoi pitha and patishapta, with a shopping list for each.`,
  },
  {
    title: 'Ramadan pantry checklist',
    excerpt: 'Everything for iftar and sehri, in one list.',
    coverImageUrl: null,
    publishedInDays: null,
    body: `Draft: chickpeas, dates, flour for piyaju and beguni, oil, sugar, lemons, milk and yoghurt.`,
  },
];

/** Reviews read as customers write them: short, mostly happy, and sometimes not. */
export const SAMPLE_REVIEWS = [
  { rating: 5, text: 'Very fresh and well packed. The delivery came on time too.' },
  { rating: 4, text: 'Good quality. I wish there was a larger pack for big families.' },
  { rating: 5, text: '' },
  { rating: 5, text: 'Exactly as described. I order this every week now.' },
  { rating: 2, text: 'One packet was torn when it arrived. Support refunded it quickly.' },
  { rating: 4, text: 'Tastes good and the price is fair compared with the local market.' },
  { rating: 3, text: 'Fine, but a little smaller than I expected.' },
  { rating: 5, text: 'Better than what I find at the bazar. Highly recommended.' },
];
